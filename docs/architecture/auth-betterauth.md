# Plan — passage à Better Auth, rôles, permissions, 2FA et journalisation

**Objectif :** remplacer l'authentification maison par Better Auth, avec 2FA
obligatoire pour coach/admin (TOTP ou code par email), optionnelle pour les
utilisateurs depuis les réglages du compte, une matrice de permissions explicite
et des traces d'audit exploitables.

**Décisions de départ :**

- Better Auth 1.7.x, self-hosted, dans le Postgres existant (adaptateur Drizzle).
- Les comptes existants sont **conservés** : les hash scrypt maison restent
  vérifiables (`scrypt` r=8) en plus du format Better Auth (r=16), ce qui évite
  une réinitialisation générale. Les sessions, elles, ne migrent pas.
- Les IDs numériques (`users.id`) sont conservés (`advanced.database.useNumberId`) :
  toutes les clés étrangères métier restent valides.
- L'autorisation reste dans le code applicatif, pas dans la lib : rôles,
  permissions et gardes nous appartiennent.

## 1. Schéma

Tables Better Auth, préfixées pour cohabiter avec l'existant :

| Table | Rôle |
|---|---|
| `users` | identité + champs métier (role, prénom, nom, objectif, 2FA activée) |
| `auth_accounts` | identifiants : provider `credential` + hash du mot de passe |
| `auth_sessions` | sessions (token haché par Better Auth, IP, user-agent, expiration) |
| `auth_verifications` | jetons courts : reset de mot de passe, OTP email |
| `auth_two_factor` | secret TOTP, codes de secours, compteur d'échecs, verrouillage |

Colonnes ajoutées à `users` : `name`, `email_verified`, `image`,
`two_factor_enabled`, `updated_at`. `password_hash` reste le temps de la
migration, puis devient inutilisé (suppression dans une migration ultérieure).

## 2. Flux d'authentification

**Connexion email/mot de passe** → wrapper `/api/auth/login` :
1. limitation de débit Redis (conservée) ;
2. `auth.api.signInEmail` ;
3. si 2FA active : réponse `twoFactorRedirect` + méthodes, aucune session ;
4. si rôle coach/admin et 2FA **non** active : session créée mais
   `requiresTwoFactorSetup: true`, l'UI redirige vers les réglages et les gardes
   privilégiées refusent l'accès tant que la 2FA n'est pas activée ;
5. audit : succès, échec, IP, user-agent (jamais le mot de passe).

**Vérification 2FA** → endpoints Better Auth `/two-factor/verify-totp`,
`/two-factor/verify-otp`, `/two-factor/verify-backup-code`. L'UI affiche le
formulaire adapté aux méthodes disponibles. Code email via Resend (TOTP reste la
méthode par défaut, pour ne pas dépendre du quota).

**Activation 2FA** → `/two-factor/enable` (mot de passe requis) : URI TOTP +
QR + codes de secours affichés une fois. Désactivation interdite aux coach/admin
(application côté serveur), possible aux utilisateurs avec mot de passe.

**Inscription** → `/api/auth/register` : Better Auth `signUpEmail`, rôle `user`,
puis audit.

**Réinitialisation** → Better Auth gère le jeton et l'expiration ; les sessions
sont révoquées (`revokeSessionsOnPasswordReset: true`).

**Bootstrap** → `/api/setup` crée le premier admin via Better Auth puis passe le
rôle à `admin` ; refusé dès qu'un utilisateur existe. `/api/setup/status` lit le
nombre d'utilisateurs.

## 3. Rôles et permissions

Matrice centrale `src/lib/auth/permissions.ts` :

| Ressource | user | coach | admin |
|---|---|---|---|
| `offers:read` | oui | oui | oui |
| `applications:manage` | ses candidatures | ses candidatures | toutes |
| `messages:send` | oui | oui | oui |
| `coach:read-groups` | non | ses groupes | tous |
| `coach:manage-beneficiaries` | non | ses bénéficiaires | tous |
| `admin:users` | non | non | oui |
| `admin:audit` | non | non | oui |
| `admin:api-keys` | non | non | oui |
| `admin:settings` | non | non | oui |
| `admin:stats` | non | non | oui |

API : `can(role, permission)`, `assertPermission`, `requirePermission` pour les
routes. Les gardes existantes (`access: "admin" | "coach" | "user"`) s'appuient
dessus ; `isAdmin`/`isCoach` restent des raccourcis compatibles.

## 4. Journalisation

Table `audit_logs` existante, enrichie d'actions d'authentification :

- `auth.login_succeeded`, `auth.login_failed`, `auth.logout`
- `auth.two_factor_enabled`, `auth.two_factor_disabled`, `auth.two_factor_failed`
- `auth.password_reset_requested`, `auth.password_changed`
- `auth.session_revoked`, `auth.all_sessions_revoked`
- `auth.setup_completed`, `auth.role_changed`

Chaque entrée : acteur (si connu), cible, IP, user-agent, résultat, horodatage.
Aucun secret, mot de passe, code TOTP ni jeton n'est journalisé. Les échecs sont
aussi émis dans les logs structurés (`observability`) avec catégorie `security`.

## 5. Interface

- **Connexion** : formulaire existant + étape 2FA (TOTP / email / code de secours).
- **Réglages compte → Sécurité** : activer/désactiver la 2FA, QR TOTP, codes de
  secours, appareils connectés (liste + révocation), changement de mot de passe.
- **Bandeau** pour coach/admin sans 2FA : « La double authentification est
  obligatoire pour votre rôle » avec lien direct.
- **Admin** : colonne 2FA dans la liste des utilisateurs, action « réinitialiser
  la 2FA » (avec audit), conservation des rôles.

## 6. Migration et déploiement

1. Migration Drizzle : colonnes `users`, tables `auth_*`.
2. Backfill : `name` depuis prénom/nom, `email_verified = false`,
   `auth_accounts` depuis `users.password_hash` (provider `credential`).
3. Wipe des sessions existantes (elles ne sont pas compatibles).
4. Variables : `BETTER_AUTH_SECRET` (≥ 32 caractères), `BETTER_AUTH_URL`.
5. Mise en ligne, vérification : connexion admin existante, activation 2FA,
   déconnexion des autres appareils, reset de mot de passe.
6. Nettoyage : les anciennes tables `sessions` et `password_reset_tokens` sont
   supprimées par la migration `0033_drop_legacy_auth_tables.sql` ;
   `users.password_hash` reste à retirer dans un lot ultérieur.

## 7. Tests

- Unitaires : matrice de permissions, vérificateur de mot de passe compatible.
- Intégration Postgres : inscription, connexion, hash legacy accepté, activation
  et vérification TOTP, code de secours, révocation de session, audit écrit.
- E2E : connexion admin, obligation 2FA, activation, reconnexion avec code,
  utilisateur sans 2FA, déconnexion.
- Non-régression : `/api/setup`, export/suppression de compte, clés API.

## 8. Fichiers

```
src/lib/server/auth/betterAuth.ts      configuration Better Auth
src/lib/server/auth/password.ts        vérification legacy + Better Auth
src/lib/server/auth/audit.ts           journalisation d'authentification
src/lib/auth/permissions.ts            matrice et gardes
src/app/api/auth/[...all]/route.ts     handler Better Auth
src/app/api/auth/{login,register,...}  wrappers audit/rate-limit
src/app/account/securite/…             UI 2FA et sessions
src/components/auth/…                  étape 2FA, formulaires
docs/adr/0013-better-auth.md           décision
docs/architecture/auth.md              architecture et runbook
```
