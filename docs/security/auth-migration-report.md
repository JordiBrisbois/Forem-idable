# Rapport — faut-il sortir l'authentification maison ?

**Date :** 29 novembre 2026
**Périmètre :** authentification, sessions, mots de passe, clés API, MFA, gestion des utilisateurs
**Verdict court :** l'existant est au-dessus de la moyenne d'un projet maison, mais il lui manque les briques qu'on attend d'un « vrai » moteur : MFA, vérification d'email, gestion des appareils/sessions, et des tests d'intégration dédiés. Passer à **Better Auth** est réaliste — environ **1 semaine à temps partiel** pour le socle + 2FA, 2 semaines pour tout — et reste self-hosted, sans coût par utilisateur. Keycloak/Authentik ne se justifient que si le besoin devient du SSO multi-applications.

---

## 1. Ce qui existe aujourd'hui (audit)

### Points solides

| Élément | État | Référence |
|---|---|---|
| Mots de passe | scrypt + sel aléatoire, comparaison à temps constant | `src/lib/server/auth.ts` |
| Sessions | jeton 256 bits, stocké **haché** (SHA-256), 7 jours glissants | idem |
| Cookie | `httpOnly`, `secure`, `sameSite=lax` | idem |
| Réinitialisation | jeton haché, usage unique, 1 h, **révoque toutes les sessions** | `resetPasswordWithToken` |
| Inscription/connexion | validation Zod, limitation de débit par email, contrôle d'origine (CSRF) | `src/app/api/auth/*` |
| Rôles | `user` / `coach` / `admin`, vérifiés côté serveur | `src/lib/authz.ts` |
| Clés API | hachées, préfixe + 4 derniers, expiration, révocation, `lastUsedAt`, réservées coach/admin, Bearer | `src/lib/server/apiKeys.ts` |
| Audit | table `audit_logs` déjà utilisée pour les actions sensibles | `schema.ts` |
| RGPD | export et suppression de compte existants | `src/app/api/account/*` |

C'est nettement mieux que ce qu'on voit souvent : pas de mot de passe en clair, pas de jeton de session en clair, reset à usage unique, révocation des sessions au reset, clés API limitées aux rôles élevés.

### Manques et risques

| Risque | Gravité | Détail |
|---|---|---|
| **Aucune MFA** | **Élevée** | Un admin ou un coach compromis donne accès aux données des bénéficiaires. Pas de TOTP, pas de codes de secours, pas de passkeys. |
| **Aucune vérification d'email** | **Élevée** | On peut s'inscrire avec l'adresse d'autrui. Le reset prouve la possession, mais l'inscription ne la prouve pas. |
| **Pas de gestion des sessions** | Moyenne | Impossible de lister/fermer les autres appareils. Un mot de passe changé ne révoque pas les sessions existantes (`setUserPassword` ne touche pas `sessions`). |
| **scrypt synchrone** | Moyenne | `scryptSync` bloque la boucle Node à chaque connexion (~50–100 ms). Un attaquant qui fait varier les emails peut saturer le CPU malgré la limite par email. |
| **Politique de mot de passe faible** | Moyenne | Minimum 8 caractères seulement ; pas de contrôle des mots de passe compromis (Have I Been Pwned), pas de force mètre. |
| **Pas de tests d'intégration auth** | Moyenne | Aucun test Postgres sur login/register/reset/sessions ; seuls `authz` et l'UI sont testés. Difficile à défendre en entretien. |
| **Pas de notification de connexion** | Basse | Aucun email « nouvelle connexion » ni journal utilisateur. |
| **Pas de rotation de session** | Basse | Le jeton ne change pas à la connexion suivante ; le vol de cookie reste valable jusqu'à expiration. |
| **Pas de MFA sur les clés API** | Basse | Une clé API coach/admin contourne la MFA (elle n'existe pas), mais aussi la session. À documenter. |

### Couplage réel (pour estimer l'effort)

- `getCurrentUser` : **30** usages dans le code.
- `passwordHash` : **19** références.
- `createSession` : **7** usages.
- 6 routes d'authentification, `auth.ts` fait 339 lignes.
- Aucun test d'intégration auth ; les tests E2E couvrent la connexion via l'UI.

Le couplage est concentré dans `auth.ts` : c'est une bonne nouvelle pour une migration, à condition de garder les mêmes fonctions (`getCurrentUser`, `createSession`, `requireExternalApiActor`) comme façade.

---

## 2. Les options

| Option | MFA | Passkeys | Clés API | Self-hosted / RGPD | Migration | Coût | Verdict |
|---|---|---|---|---|---|---|---|
| **Better Auth** | Oui (TOTP, OTP email, codes de secours, appareils de confiance) | Oui (plugin) | Oui (plugin) | Oui, même Postgres | Moyenne : hash legacy vérifiable + rehash à la connexion | 0 | **Recommandé** |
| Auth.js (NextAuth) | Non natif ; à coder | Expérimental, non recommandé en prod | Non | Oui | Moyenne | 0 | À éviter pour du neuf : Auth.js a rejoint Better Auth |
| Keycloak | Oui | Oui | Oui (via OIDC) | Oui, mais service séparé | Élevée : store séparé, hash scrypt non importable sans SPI | Ops + infra | Seulement si SSO multi-apps |
| Authentik | Oui | Oui | Oui (OIDC) | Oui | Élevée | Ops + infra | Idem |
| Clerk / Auth0 | Oui | Oui | Oui | **Non** (sous-traitant, données hors du VPS) | Faible | Par MAU | Contredit le positionnement self-hosted |
| Durcir la maison | À coder (TOTP + codes) | À coder (@simplewebauthn) | Déjà là | Oui | Faible | 4–6 j | Viable, mais on garde la charge de sécurité |

### Pourquoi Better Auth plutôt qu'Auth.js

La page officielle d'Auth.js indique que **le projet a rejoint Better Auth**, et son support WebAuthn est explicitement **expérimental et déconseillé en production** ([Auth.js WebAuthn](https://authjs.dev/getting-started/authentication/webauthn)). Better Auth fournit nativement les plugins dont on a besoin : [2FA](https://better-auth.com/docs/plugins/2fa) (TOTP, OTP, codes de secours, appareils de confiance), [clés API](https://better-auth.com/docs/plugins/api-key) (expiration, quotas, permissions, rate limit) et passkeys. Il s'installe dans le Postgres existant via Drizzle ([base de données](https://better-auth.com/docs/concepts/database)).

### Pourquoi pas Keycloak/Authentik

Ce sont d'excellents produits, mais ils ajoutent un service à opérer, un second store d'utilisateurs, et ne savent pas vérifier les hash scrypt maison sans SPI personnalisé : il faudrait forcer une réinitialisation générale ou écrire du code Java. Pertinent le jour où il y aura plusieurs applications à mettre derrière un SSO, pas pour une seule app Next.js.

---

## 3. Recommandation

**Better Auth, self-hosted, dans le Postgres actuel**, avec :

1. **2FA TOTP obligatoire pour `admin` et `coach`**, optionnelle pour les utilisateurs, codes de secours à l'activation, appareils de confiance 30 jours.
2. **Vérification d'email** à l'inscription (Resend), avec une période de grâce pour les comptes existants (ne pas inventer `emailVerified: true`).
3. **Gestion des sessions** : liste des appareils, révocation unitaire et globale, rotation à la connexion, révocation après changement de mot de passe.
4. **Conserver** les rôles, l'audit, les clés API maison (elles fonctionnent, sont hachées, expirantes, limitées coach/admin) et le rate limiting Redis.
5. **Passkeys en phase 2** (optionnel) une fois le socle stabilisé.

### Architecture cible

```
Better Auth (user, account, session, verification, two_factor)
        │  adaptateur Drizzle
        ▼
Postgres existant
        │
        ├── users (identité + champs métier : role, firstName, lastName, searchGoal…)
        ├── account (hash du mot de passe, provider credential)
        ├── session (appareils, révocation)
        ├── two_factor (secret TOTP, codes de secours)
        └── tables métier inchangées (applications, coach_groups, audit_logs…)
```

Les tables métier continuent de référencer `users.id`. On garde les **IDs numériques** avec `advanced.database.useNumberId: true` ; Better Auth renvoie des IDs en chaîne, à convertir aux frontières (caveat connu sur certains plugins, [issue #3282](https://github.com/better-auth/better-auth/issues/3282)).

---

## 4. Plan de migration

| Phase | Contenu | Effort |
|---|---|---|
| 0 | ADR + décision (2FA obligatoire qui, passkeys maintenant ou plus tard, politique email) | 0,5 j |
| 1 | Better Auth + schéma Drizzle, monté derrière un drapeau, sans toucher l'UI | 1 j |
| 2 | Backfill `user` + `account` depuis `users` (hash scrypt conservé), `password.verify` legacy + rehash à la connexion, essai sur copie de prod | 1,5 j |
| 3 | Bascule login/register/reset/session, façade `getCurrentUser` conservée, shim cookie ou reconnexion unique, E2E | 2 j |
| 4 | 2FA TOTP + codes de secours + application aux rôles admin/coach + UI compte | 2 j |
| 5 | Vérification d'email, liste/révocation des sessions, révocation après changement de mot de passe, audit | 1,5 j |
| 6 | Passkeys (optionnel) + suppression du code legacy | 1,5 j |
| **Total** | **socle + 2FA sans passkeys ≈ 8 j ; avec passkeys ≈ 9,5 j** | |

À temps partiel : **2 à 3 semaines**. Un MVP « juste remplacer l'auth + 2FA admin » tient en **4 à 5 jours**.

### Pièges à anticiper

- **Hash scrypt** : configurer `emailAndPassword.password.verify` pour accepter l'ancien format `sel:hash`, et laisser Better Auth rehasher à la connexion. Garder le vérificateur 6 à 12 mois.
- **Sessions** : elles ne migrent pas. Soit on force une reconnexion (simple), soit on ajoute un shim d'une release qui valide l'ancien cookie une dernière fois et crée une session Better Auth (0,5 j, plus élégant).
- **IDs** : ne pas générer de nouveaux IDs, cela casserait toutes les clés étrangères.
- **`emailVerified`** : ne pas marquer les comptes existants comme vérifiés. Prévoir une période de grâce et un bandeau.
- **2FA perdue** : codes de secours + procédure admin de réinitialisation. Sans ça, un admin se verrouille dehors.
- **Resend** : 100 emails/jour en gratuit. La vérification d'email peut consommer ce quota ; à envoyer à l'inscription et à la demande, pas en boucle.
- **Secrets TOTP** : stockés en base ; chiffrer la colonne ou la base au repos, et documenter la rotation.
- **Tests** : la migration est l'occasion d'ajouter les tests d'intégration auth manquants (login, reset, révocation, 2FA, codes de secours).
- **Dépendance** : Better Auth est jeune (1.6.x), très actif, mais ce n'est pas un projet de 15 ans. Garder l'autorisation (rôles) dans le code applicatif, pas dans la lib, réduit le lock-in.

---

## 5. Ce que je ne ferais pas

- **Clerk/Auth0** : rapides, mais les données d'identité sortent du VPS et le coût devient récurrent ; cela contredit l'argument self-hosted et RGPD du projet.
- **Keycloak/Authentik maintenant** : surdimensionné pour une application unique. À réévaluer si un jour il y a un back-office séparé ou plusieurs apps.
- **Réécrire l'auth maison from scratch** : le code actuel est sain ; le remplacer par un moteur maintenu est plus défendable que de réimplémenter TOTP, WebAuthn et la gestion des sessions.

---

## 6. Décisions à prendre avant de commencer

1. **2FA obligatoire pour qui ?** Recommandation : admin + coach, optionnelle pour les utilisateurs.
2. **Passkeys maintenant ou phase 2 ?** Recommandation : phase 2, après stabilisation du socle.
3. **Comptes existants : vérification d'email douce ou forcée ?** Recommandation : douce (bandeau + vérification à la prochaine action sensible).
4. **Clés API : garder le système maison ou passer au plugin Better Auth ?** Recommandation : garder, il est déjà bon et limité aux rôles élevés ; réévaluer plus tard.
5. **Shim de session ou reconnexion unique ?** Recommandation : shim si l'audience est active, sinon reconnexion.

---

## Sources

- [Better Auth — 2FA](https://better-auth.com/docs/plugins/2fa)
- [Better Auth — API Key](https://better-auth.com/docs/plugins/api-key)
- [Better Auth — Database](https://better-auth.com/docs/concepts/database)
- [Auth.js — WebAuthn (expérimental)](https://authjs.dev/getting-started/authentication/webauthn)
- [Migrer une table users existante vers Better Auth](https://agenticboilerplate.com/cookbook/better-auth/migrating-an-existing-user-table)
- [useNumberId et plugins](https://github.com/better-auth/better-auth/issues/3282)
