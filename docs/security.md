# Sécurité

Document de référence des contrôles en place et de leurs limites. Il décrit le
code, pas une intention : si une règle ci-dessous n'est plus vraie, c'est un bug.

## Modèle de menace

Le produit est **auto-hébergé, mono-tenant** : chaque établissement déploie son
instance, avec sa base et ses secrets. Les actifs à protéger sont :

- les **données des bénéficiaires** (identité, parcours, candidatures) ;
- les **sessions** et les comptes (admin ⊇ coach ⊇ bénéficiaire) ;
- les **clés d'API externes** (reporting) et les secrets d'instance (SMTP, clés
  fournisseurs) ;
- la **traçabilité** (journal d'audit, conformité).

Les adversaires considérés : un visiteur non authentifié, un compte légitime qui
tente d'élargir ses droits, un attaquant réseau qui rejoue ou falsifie des
requêtes, et une dépendance compromise en amont.

## Authentification et sessions

L'authentification repose sur **Better Auth 1.7**, auto-hébergé dans le Postgres
existant (adaptateur Drizzle, IDs numériques conservés) — voir
[ADR-0013](adr/0013-better-auth.md). L'autorisation, elle, reste dans
l'application. Configuration : `src/lib/server/auth/betterAuth.ts`.

- **Mots de passe** : hachage Better Auth (`scrypt`, asynchrone). Le vérificateur
  `src/lib/server/auth/password.ts` accepte en plus les anciens hash maison
  (`salt:hex`, `r=8`) le temps de la rotation ; les nouveaux mots de passe sont
  écrits au format Better Auth et les sessions sont révoquées à chaque
  réinitialisation (`revokeSessionsOnPasswordReset`).
- **Sessions** : stockées en base dans `auth_sessions` (jeton, IP, user-agent,
  expiration), durée de vie **7 jours** avec renouvellement glissant
  (`updateAge: 24 h`). La révocation est une suppression de ligne, donc immédiate.
- **Cookie de session** : nom configurable (`APP_SESSION_COOKIE_NAME`, préfixé par
  l'espace de noms de l'instance). Better Auth émet le cookie avec `httpOnly`,
  `secure` et `sameSite=lax`. En production, le navigateur le préfixe
  **`__Secure-`** ; `src/proxy.ts` lit donc les deux formes. Un cookie volé par
  script ne peut pas être lu, et un cookie d'une instance ne vaut pas pour une
  autre.
- **Création de compte** : désactivée sur l'endpoint public de la bibliothèque
  (`disableSignUp`) ; les comptes sont créés par les wrappers audités, qui
  conservent la maîtrise des IDs et de l'attribution des rôles.
- **Réinitialisation** : gérée par Better Auth (`auth_verifications`), avec
  révocation des sessions à l'usage.
- **Déconnexion** : `signOut` supprime la session côté serveur, pas seulement le
  cookie.

### Double authentification (2FA) et passkeys

- **Obligatoire pour `coach` et `admin`**, optionnelle pour les `user`. Appliquée
  à trois endroits : interface, garde des routes API
  (`withSessionHandler` renvoie `403 2FA_REQUIRED`) et hook serveur Better Auth
  qui **refuse la désactivation** de la 2FA aux rôles élevés.
- **Méthodes** : TOTP (par défaut), code à usage unique par email (repli via
  Resend), codes de secours, appareils de confiance (2 semaines au plus). La
  méthode réellement utilisée est enregistrée par session dans `mfaMethod`
  (`passkey`, `totp`, `otp`, `backup`, `trusted`, `password`) — un mot de passe
  seul ne satisfait jamais la règle, même si le compte possède une passkey.
- **Passkeys (WebAuthn)** : disponibles pour tous. Une passkey ne satisfait la
  MFA que si l'authentificateur a **vérifié l'utilisateur** (biométrie ou PIN,
  `userVerification: required`).
- La logique de décision vit dans `src/lib/auth/permissions.ts` :
  `requiresTwoFactor`, `isMfaSatisfied`, `hasMfaFactor`.
- La récupération (activation/désactivation d'urgence) passe par un administrateur
  (`POST /api/admin/users/:id/two-factor`) et est tracée dans l'audit ;
  l'activation ou le retrait d'un TOTP révoque aussi les appareils de confiance
  (`src/lib/server/auth/trustedDevices.ts`).

## CSRF et contrôle d'origine

Les mutations passent par `withSessionHandler`, qui rejette toute requête dont
l'origine ne correspond pas à l'instance (`rejectCrossOriginRequest`,
`src/lib/server/requestOrigin.ts`). L'origine attendue est `APP_BASE_URL` si elle
est configurée, sinon reconstruite depuis `x-forwarded-proto` /
`x-forwarded-host` (cas du reverse proxy). En l'absence d'en-tête `Origin`, le
contrôle s'appuie sur `Referer` puis sur `Sec-Fetch-Site` : une requête
`cross-site` ou sans indication est refusée. Le cookie `sameSite=lax` est la
seconde barrière, pas la seule. Les endpoints Better Auth (`/api/auth/*`)
appliquent le même contrôle d'origine et la limitation de débit de la
bibliothèque.

## Temps réel (SSE)

Deux flux `text/event-stream` sont exposés : `GET /api/messages/stream` et
`GET /api/realtime/stream`.

- **Authentification** : `getCurrentUser()` est appelé directement dans le handler
  (ces routes ne passent pas par `withSessionHandler`, comme documenté dans
  l'ADR-0002) ; sans session, la réponse est `403`.
- **Limitation de débit** : 60 connexions/min **par utilisateur**, pas par IP,
  pour ne pas pénaliser plusieurs personnes derrière un NAT.
- **Pas de CSRF** : ce sont des `GET` en lecture seule, sans mutation d'état ;
  le cookie `sameSite=lax` et le contrôle d'origine des routes mutantes restent
  en place.
- **Contenu** : les événements ne transportent que des **signaux d'invalidation**
  (type d'événement, identifiant de conversation ou de bénéficiaire). Aucune
  donnée métier, aucun secret, aucune donnée personnelle. Le client refait un GET
  authentifié pour obtenir les données, qui repasse donc par les contrôles
  d'accès habituels.
- **Destinataires** : résolus côté serveur (`realtimeRecipients.ts`) — staff
  d'une cohorte, coachs d'un bénéficiaire, admins, ou tous les utilisateurs pour
  une entreprise Scout. Un client ne peut pas s'abonner au canal d'un autre.
- **Transport** : registre en mémoire en mono-instance ; Redis pub/sub si
  `REDIS_URL` est configuré. La CSP autorise ces flux via `connect-src 'self'`
  (même origine).

## Observabilité (GlitchTip)

L’envoi d’erreurs vers GlitchTip est **optionnel** et désactivé sans
`SENTRY_DSN`.

- **Données** : `dataCollection` coupe userInfo, cookies, headers, bodies, query
  params, données DB et variables de stack. `beforeSend` retire aussi les champs
  résiduels et la query string de l’URL. L’acteur est identifié par le **HMAC**
  déjà utilisé dans les logs, jamais par l’id brut ou l’email.
- **Portée** : seules les erreurs inattendues (5xx, workers, erreurs de rendu)
  sont envoyées. Les `AppError` 400/403/404/409 attendues restent locales.
- **DSN public** : c’est normal pour Sentry ; l’ingestion n’est pas authentifiée.
  Un DSN exposé peut recevoir du spam. Surveiller le volume, garder une rétention
  courte, et ajouter tunnel + rate limit applicatif si abus.
- **CSP** : l’origine du DSN est ajoutée à `connect-src` uniquement quand
  l’observabilité est active. Aucun script distant n’est chargé.
- **Token source maps** : `SENTRY_AUTH_TOKEN` est un secret de build. Il n’est
  jamais exposé au runtime ni au client.
- **Instance GlitchTip** : service de plateforme séparé. Inscription et création
  d’organisation fermées après le premier compte, HTTPS/HSTS, `ALLOWED_HOSTS` et
  `TRUSTED_PROXIES` corrects, sauvegardes Postgres + `uploads`, rétention bornée.
  Voir [la plateforme](observability/glitchtip-platform.md).

## Autorisation

- Les rôles sont **fixes** : `admin`, `coach`, `user`. Les raccourcis de rôle
  (`isAdmin`, `isCoach`, `canCoach`, `isBeneficiary`) vivent dans
  `src/lib/authz.ts` — aucun handler ne compare un rôle à la main.
- La **matrice de permissions typée** (`src/lib/auth/permissions.ts`) accorde des
  capacités (`offers:read`, `coach:manage-beneficiaries`, `admin:users`, …) ;
  Better Auth authentifie, l'application décide qui peut administrer.
- Les wrappers exposent `access: "user" | "coach" | "admin"` et une `permission`
  fine optionnelle ; le type de l'utilisateur reçu est affiné en conséquence (le
  compilateur refuse un accès admin sur un handler coach).
- La règle **« dernier administrateur »** empêche de supprimer ou rétrograder le
  dernier compte admin de l'instance.
- **Annuaire Scout partagé** : `scout_companies` et `scout_company_contacts` sont
  volontairement globaux à l'instance (une entreprise découverte par un utilisateur
  profite aux autres). Les routes `scrape`/`refresh` restent protégées par une
  session staff et un rate-limit par utilisateur ; elles ne modifient que les
  coordonnées publiques de l'entreprise.

## Limitation de débit

`src/lib/server/rateLimit.ts` applique une fenêtre glissante par portée
(`scope`) et par identifiant (IP via `x-forwarded-for`, `x-real-ip`,
`cf-connecting-ip`, ou email pour la connexion). Avec Redis, l'incrément et
l'expiration sont atomiques (script Lua `INCR` + `PEXPIRE`) ; sans Redis, un
compteur mémoire prend le relais — le service fonctionne donc sans Redis, avec
une protection moindre entre instances. La connexion est plafonnée à 8
tentatives / 10 min par identifiant ; Better Auth applique en plus sa propre
limite (`120 req / 60 s`).

## En-têtes HTTP et CSP

Les en-têtes de sécurité de base sont posés dans `next.config.ts` pour toutes les
réponses :

| En-tête | Valeur |
|---|---|
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), browsing-topics=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `X-DNS-Prefetch-Control` / `X-Permitted-Cross-Domain-Policies` | `off` / `none` |

La **Content-Security-Policy est construite par requête dans `src/proxy.ts`**
(`src/lib/security/csp.ts`), avec un **nonce aléatoire par requête** injecté dans
`script-src` et `script-src-attr 'none'`. Next.js estampille ses propres scripts
avec ce nonce, et **`strict-dynamic`** permet à l'amorçage autorisé de charger le
reste sans liste de hash. Autres directives notables : `default-src 'self'`,
`frame-ancestors 'none'`, `frame-src 'none'`, `object-src 'none'`,
`base-uri 'self'`, `form-action 'self'`, `style-src 'self' 'unsafe-inline'`,
`connect-src` limité aux API réellement appelées (ODWB, Le Forem, Adzuna), et
`upgrade-insecure-requests`. Le script de mesure d'audience n'est ajouté à
`script-src`/`connect-src` que s'il est explicitement activé, servi en HTTPS et
hébergé sur un domaine de `ANALYTICS_ALLOWED_HOSTS` (alias `UMAMI_ALLOWED_HOSTS`).

## API externe

Les endpoints de reporting utilisent `withExternalHandler` : authentification par
**clé d'API** (`src/lib/server/apiKeys.ts`), clés créées et révoquées depuis
l'administration, jamais dans le client. Ces routes ne partagent pas le chemin
d'authentification par session et ne donnent pas accès aux mutations.

## Journalisation et audit

- Les lignes de log sont structurées (`logServerEvent`) avec `category`,
  `action`, `requestId` et un `meta` sans secret.
- L'identifiant utilisateur n'apparaît **jamais en clair** dans les logs : il est
  remplacé par un HMAC-SHA256 tronqué calculé avec `AUDIT_HASH_SECRET`, ce qui
  garde les lignes corrélables sans exposer l'identité.
- Le **journal d'audit** (`src/lib/server/auditLog.ts`) enregistre les actions
  sensibles —connexions, activations/désactivations de 2FA, changements de rôle,
  sessions révoquées, reset de mot de passe — avec acteur, cible, IP et
  user-agent, sans jamais contenir de mot de passe, de code TOTP, de code de
  secours ni de jeton de session (`src/lib/server/auth/audit.ts`).
- Les messages d'erreur renvoyés au client sont génériques : la cause détaillée
  reste dans les logs, jamais dans la réponse HTTP.

## Conformité et rétention

Voir [COMPLIANCE.md](../COMPLIANCE.md) pour le détail RGPD. Côté technique :

- **purge** des données au-delà de la durée de conservation
  (`npm run maintenance:purge`), y compris les sessions (`auth_sessions`) et
  jetons (`auth_verifications`) Better Auth expirés ;
- **legal hold** : un compte sous obligation de conservation est exclu des
  purges et des suppressions, et l'interface l'indique ;
- export et suppression de compte côté bénéficiaire, tracés dans l'audit.

## Chaîne de dépendances

- `npm run audit:prod` est **bloquant en CI** pour les avis `high`/`critical` sur
  les dépendances de production. La liste d'exceptions de
  `scripts/check-audit.mjs` est **vide** : aucune vulnérabilité connue n'est
  acceptée aujourd'hui.
- Dependabot groupe les mises à jour mineures/patch et traite les avis de
  sécurité hors de la fenêtre hebdomadaire (`.github/dependabot.yml`).
- Une dépendance non maintenue est remplacée, pas exemptée : c'est ainsi que
  SheetJS (`xlsx`) a été retiré du projet.

## Signalement d'une vulnérabilité

Voir [`SECURITY.md`](../SECURITY.md) à la racine : signalement privé via les
avis de sécurité GitHub, pas d'issue publique.

## Hors périmètre / limites assumées

- **Pas de SSO** : Better Auth gère l'authentification locale, pas de fédération
  d'identité (SAML, OIDC d'entreprise). Si un SSO devenait nécessaire,
  l'autorisation étant isolée, la migration resterait localisée.
- **Pas de protection anti-abus distribuée** sans Redis : la limitation de débit
  mémoire est locale au processus.
- **Fan-out temps réel multi-instance** : sans Redis, le bus d'événements est
  local au processus (suffisant en mono-instance). Plusieurs instances exigent
  `REDIS_URL` pour que tous les clients reçoivent les signaux.
- **Pas de chiffrement applicatif au repos** : la protection repose sur le
  chiffrement disque et les sauvegardes de l'hébergeur.
- **Hash historiques en base** : les comptes qui n'ont pas encore réinitialisé
  leur mot de passe conservent un hash `r=8` lisible par le vérificateur de
  compatibilité ; il disparaît à la prochaine rotation.
