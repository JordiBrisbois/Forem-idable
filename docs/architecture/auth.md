# Authentification et autorisation

Better Auth gère l'identité et les sessions ; l'application garde les rôles, les
permissions et l'audit.

## Tables

| Table | Contenu |
|---|---|
| `users` | identité métier : rôle, prénom/nom, objectif, `two_factor_enabled`, `name` Better Auth |
| `auth_accounts` | credential (`provider_id = 'credential'`) et hash du mot de passe |
| `auth_sessions` | une ligne par appareil : token, IP, user-agent, expiration |
| `auth_verifications` | jetons courts (reset, OTP email) |
| `auth_two_factor` | secret TOTP, codes de secours, compteur d'échecs, verrouillage |
| `auth_passkeys` | clés WebAuthn : clé publique, credential, appareil, sauvegarde |

`users.password_hash` n'est plus lu par le code applicatif : il ne sert qu'à la
migration et sera supprimé. Les anciennes tables `sessions` et
`password_reset_tokens` ont été supprimées par la migration
`0033_drop_legacy_auth_tables.sql` (déjà vides côté API).

`verifyPasswordCompat` conserve un repli scrypt `r=8` pour les comptes dont le
hash a été copié depuis `users.password_hash` lors de la migration et qui n'ont
pas encore changé de mot de passe. Ce repli est transitoire : il pourra être
retiré une fois tous les comptes réinitialisés.

## Flux

```
POST /api/auth/login (wrapper audité)
  → Better Auth signInEmail
  → 2FA active ?  twoFactorRedirect + cookie de challenge (pas de session)
  → sinon session ; si staff sans 2FA : requiresTwoFactorSetup
  → audit auth_login_succeeded / auth_login_failed

POST /api/auth/two-factor/verify-totp | verify-otp | verify-backup-code
  → Better Auth vérifie, crée la session, cookie de session

POST /two-factor/enable (session + mot de passe)
  → secret TOTP + codes de secours, vérification par code
POST /two-factor/disable
  → hook serveur : refusé pour coach/admin
```

Les wrappers `login`, `register`, `forgot-password`, `reset-password`, `setup`,
`logout`, `me` conservent la limitation de débit Redis, le contrôle d'origine et
les traces d'audit. Les routes Better Auth restent disponibles pour le challenge
2FA et la gestion des sessions.

## Rôles et permissions

Matrice dans `src/lib/auth/permissions.ts` :

| Permission | user | coach | admin |
|---|---|---|---|
| `offers:read`, `applications:manage`, `messages:send` | oui | oui | oui |
| `coach:read-groups`, `coach:manage-beneficiaries` | non | oui | oui |
| `admin:users`, `admin:audit`, `admin:api-keys`, `admin:settings`, `admin:stats` | non | non | oui |

`withSessionHandler({ access, permission })` vérifie le rôle puis la permission.
Les routes admin déclarent explicitement leur permission (audit, clés API,
utilisateurs, statistiques, synchronisation, fonctionnalités).

## 2FA

- **Obligatoire** pour `coach` et `admin` : page dédiée dans les espaces
  privilégiés, garde API (`withSessionHandler`) et refus serveur de désactivation.
- **Optionnelle** pour `user`, depuis `/account#securite`.
- Méthodes : TOTP (défaut), code email via Resend, codes de secours.
- Récupération : codes de secours, ou admin via
  `POST /api/admin/users/:id/two-factor` (supprime le secret, révoque les
  sessions, remet `two_factor_enabled = false`), avec audit.

## Passkeys

Le plugin `@better-auth/passkey` ajoute l'enregistrement et la connexion par
WebAuthn. `rpID` est le hostname de `BETTER_AUTH_URL`, l'origine la même URL :
changer de domaine invalide les clés existantes. Une passkey est proposée aux
utilisateurs comme aux rôles élevés, mais elle ne dispense pas coach/admin de la
2FA obligatoire : les gardes vérifient toujours `two_factor_enabled`.

## Politique MFA et appareils de confiance

La règle est « MFA obligatoire », pas « TOTP obligatoire ». Le mode
d'authentification est enregistré **par session** dans `auth_sessions.mfa_method` :
`password`, `passkey`, `totp`, `otp`, `backup` ou `trusted`. Une session staff
doit avoir une méthode autre que `password`.

- Une **passkey** n'est acceptée que si l'authentificateur a vérifié
  l'utilisateur (`userVerification: required`) ; le plugin refuse sinon.
- Avoir une passkey enregistrée ne suffit pas : c'est l'usage de la passkey
  pendant la connexion qui satisfait la MFA. Un mot de passe seul reste bloqué.
- La **2FA** (TOTP ou code email) reste la méthode de secours et suffit seule.
- « Se souvenir de cet appareil » coche un cookie signé, valable **14 jours**.
  Il est opt-in, à éviter sur un poste partagé, et révoqué par le bouton
  « Oublier les appareils de confiance », un changement de mot de passe, une
  réinitialisation 2FA ou une désactivation/activation de la 2FA.

## Journalisation

Actions dans `audit_logs` : `auth_login_succeeded`, `auth_login_failed`,
`auth_logout`, `auth_two_factor_enabled`, `auth_two_factor_disabled`,
`auth_password_reset_requested`, `auth_password_changed`,
`auth_setup_completed`. Chaque entrée contient l'acteur, la cible, l'IP et le
user-agent, jamais un secret. Les échecs sont aussi émis dans les logs
structurés (`category: "security"`).

## Exploitation

**Variables d'environnement**

```
BETTER_AUTH_SECRET=<48 octets aléatoires, base64>
BETTER_AUTH_URL=https://forem.brisbois.dev
```

Sans secret en production, l'application refuse de démarrer l'authentification
(erreur explicite). En développement, un secret de secours est utilisé.

**Premier administrateur** : `/api/setup` reste la seule porte, refusée dès qu'un
utilisateur existe. Il crée l'admin, son compte credential et ouvre la session.

**Rotation du secret** : générer un nouveau secret, mettre à jour l'environnement,
redéployer. Toutes les sessions et challenges 2FA en cours sont invalidés.

**Perte de 2FA staff** : un autre admin appelle la route de réinitialisation ;
sinon, en dernier recours, supprimer la ligne `auth_two_factor` et remettre
`two_factor_enabled = false` en base, puis redémarrer la session de l'utilisateur.

**Après la migration** : les anciennes sessions sont supprimées, tout le monde se
reconnecte. Les hash historiques restent valides (repli scrypt de
`verifyPasswordCompat`). Les tables `sessions` et `password_reset_tokens` sont
supprimées par la migration `0033` ; `users.password_hash` reste à retirer dans
un lot ultérieur.

## Tests

- `src/lib/auth/permissions.test.ts` : matrice.
- `src/lib/server/auth/password.test.ts` : compatibilité des deux formats scrypt.
- `src/lib/server/auth.integration.test.ts` : création de compte, connexion,
  hash legacy, activation TOTP.
- E2E : connexion, challenge 2FA simulé, espaces privilégiés.
## Expérience de connexion

Un seul composant, `AuthFlow`, sert le dialogue de la barre latérale et le panneau
des réglages du compte, pour éviter deux formulaires divergents.

- Si le navigateur expose WebAuthn, la **clé d’accès est l’action principale**,
  le mot de passe passe en second avec un séparateur explicite.
- Le bouton passkey est accompagné d’une aide (« Touch ID, Windows Hello… ») et
  d’un renvoi vers le mot de passe, pour ne pas bloquer un compte sans clé.
- La 2FA remplace le formulaire après le mot de passe, avec code TOTP, email ou
  code de secours.
- Les erreurs sont affichées en ligne, avec un message générique (pas
  d’énumération de comptes), et le mot de passe peut être affiché/masqué.
- Après succès, l’état React et les composants serveur sont rafraîchis sans
  rechargement complet ; un staff sans 2FA est envoyé vers les réglages.