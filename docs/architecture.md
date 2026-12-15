# Architecture

## Vue d'ensemble

```mermaid
flowchart TB
  subgraph Navigateur
    UI["features/* — composants, hooks, clients API"]
    RC["config/runtime.ts — configuration injectée au SSR"]
  end

  UI -->|"fetch same-origin + cookie httpOnly"| PX["src/proxy.ts — présence de session, gating des modules"]
  RC --> UI
  PX --> RT["src/app/api/**/route.ts — handler mince"]

  RT --> W["withSessionHandler / withExternalHandler<br/>auth · CSRF · validation Zod · contexte de logs"]
  W --> DOM["src/lib/server/* — domaine"]
  W --> SVC["src/services/* — intégrations externes"]

  DOM --> PG[("PostgreSQL · Drizzle")]
  DOM -.->|"optionnel"| RD[("Redis")]
  SVC -->|"HTTP"| EXT["ODWB · Adzuna · Nominatim / Overpass"]
```

Le produit est **mono-tenant** : une instance sert un établissement, avec sa
propre base et son propre branding injecté par variables d'environnement.

## Les couches

| Dossier | Rôle | Règle |
|---|---|---|
| `src/app/` | Routes App Router, pages serveur, handlers HTTP | **Mince** : lire la requête, appeler le domaine, répondre. Pas de règle métier. |
| `src/features/` | Découpage par fonctionnalité (UI + hooks + client API + tests) | Une feature n'importe pas les internes d'une autre feature ; elle passe par le client API ou un utilitaire partagé. |
| `src/services/` | Intégrations externes (offres, géocodage, providers) | Aucun accès à la base ni au cookie de session : testable sans Next. |
| `src/lib/server/` | Domaine serveur : auth, sessions, RBAC, messagerie, conformité, audit, rate limiting | Seul endroit qui touche PostgreSQL, Redis et la crypto. |
| `src/lib/` (racine) | Règles pures et partagées (`authz.ts`, `utils.ts`) | Sans effet de bord, sans I/O. |
| `src/components/` | Primitives shadcn/ui (`ui/`) et composants transverses | Présentation ; pas de règle métier. |
| `src/config/` | Configuration runtime (`runtime.ts` client, `runtime.server.ts` serveur, `env.ts`) | Toute lecture d'environnement passe par ici. |
| `src/types/` | Types partagés client/serveur | Aucune logique. |

## Cycle d'une requête API

1. **`src/proxy.ts`** — vérifie la présence du cookie de session (nom configuré
   et forme préfixée `__Secure-` en production) et applique le gating des modules
   optionnels (par exemple `FEATURE_JOB_SEARCH`) avant d'atteindre la route. Il
   génère aussi la CSP à nonce par requête.
2. **`src/app/api/**/route.ts`** — handler mince : il choisit le wrapper, décrit
   le schéma du corps et délègue.
3. **`withSessionHandler`** (`src/lib/server/apiHandler.ts`) :
   - résolution de l'accès (`user` | `coach` | `admin`) via `getCurrentUser`,
     `requireCoachAccess`, `requireAdminAccess` ;
   - rejet des requêtes cross-origin (`rejectCrossOriginRequest`, basé sur
     `APP_BASE_URL` ou `x-forwarded-proto` / `x-forwarded-host`) ;
   - validation du corps par schéma Zod (`readValidatedJson`) ;
   - ouverture du contexte de logs (`withRequestContext`, `requestId`).
   `withExternalHandler` remplace l'étape d'authentification par une clé d'API
   pour les endpoints de reporting.
4. **Domaine** (`src/lib/server/*`) — règles métier, requêtes Drizzle ou SQL
   paramétré pour les cas complexes (CTE, `LATERAL`).
5. **Erreurs** — le domaine lève une hiérarchie typée (`AppError` et ses
   sous-classes `NotFoundError`, `ForbiddenError`, `ConflictError`,
   `ValidationError`) qui porte le statut HTTP et le message public ;
   `handleApiError` la traduit en réponse via `instanceof`, sans plus analyser le
   texte du message. Seule l'unicité de `users_email_unique` (code `23505`) est
   traduite en « compte existe déjà ». Un handler ne construit pas de réponse
   d'erreur à la main.
6. **Observabilité** — `logServerEvent({ category, action, level, meta })` écrit
   une ligne structurée, corrélée au `requestId`. Pas de `console.log` dans le
   code applicatif.

## Conventions transverses

- **Validation** : un schéma Zod par domaine (`requestSchemas.ts`,
  `messagingSchemas.ts`, `applicationSchemas.ts`, `scoutSchemas.ts`), réutilisé
  par le client et le serveur plutôt que dupliqué.
- **Configuration** : jamais `process.env` dans un composant. La configuration
  publique est sérialisée au SSR dans `window.__APP_RUNTIME_CONFIG__` et lue via
  `config/runtime.ts` ; la configuration serveur passe par `runtime.server.ts`.
  Conséquence : changer le branding ne demande **aucun rebuild**.
- **Redis est optionnel** : le rate limiting, le cache d'offres et le pub/sub de
  messagerie dégradent vers un repli en mémoire quand `REDIS_URL` est absent ou
  injoignable (`lib/server/redisConnection.ts` porte ce contrat).
- **Migrations** : versionnées dans `drizzle/`, générées avec
  `npm run db:generate`, jamais écrites à la main dans la base.

## Temps réel et cache client

Les pages `"use client"` ne lisent plus leurs données une seule fois au montage :
elles passent par **TanStack Query** (`src/components/providers/AppQueryProvider.tsx`).
Les clés sont centralisées dans `src/lib/queryKeys.ts` ; deux écrans qui ne
partagent pas le même préfixe ne peuvent pas s'invalider mutuellement.

Le serveur pousse des événements métier sur `GET /api/realtime/stream` (SSE,
Node runtime). `RealtimeProvider` (`src/components/realtime/RealtimeProvider.tsx`)
ouvre ce flux une fois par session authentifiée et traduit chaque `RealtimeEvent`
en `invalidateQueries` ciblé (debounce 400 ms) ou en `router.refresh()` pour les
pages serveur. Au reconnect, il invalide les clés socle pour rattraper les
événements manqués (le bus ne rejoue rien).

Le transport est un bus générique par utilisateur
(`src/lib/server/userEventBus.ts`) : registre en mémoire + pub/sub Redis si
`REDIS_URL` est configuré. Le bus messagerie l'utilise sur
`messages:user:{id}` ; le bus métier sur `realtime:user:{id}`. Les destinataires
sont résolus côté serveur (`realtimeRecipients.ts`) : coachs d'une cohorte,
staff d'un bénéficiaire, admins, tous les utilisateurs pour une entreprise Scout.

**Règle de publication** : depuis la fonction domaine, **après le commit**, en
`void notify…()` best-effort. Une panne du bus ne doit jamais faire échouer une
mutation, et une écriture de l'API externe doit déclencher les mêmes événements
qu'une écriture depuis l'UI. Voir [ADR-0016](adr/0016-temps-reel-et-cache-client.md).

## Observabilité (optionnelle)

L'application peut envoyer ses erreurs à une instance **GlitchTip** compatible
Sentry, hébergée séparément (`https://glitch.brisbois.dev`) et partagée entre
projets. Elle est **désactivée par défaut** : sans `SENTRY_DSN`, aucun SDK n'est
initialisé, la CSP ne change pas et aucune source map n'est uploadée.

- Le DSN passe par la configuration runtime injectée au SSR : activer/désactiver
  demande un restart, pas un rebuild.
- `instrumentation-client.ts` initialise le client si un DSN valide existe ;
  `sentry.server.config.ts` / `sentry.edge.config.ts` font de même côté serveur.
- `onRequestError` capture les erreurs non attrapées ; les erreurs attrapées des
  API et des workers passent par `captureServerException`.
- Les 4xx métier attendues ne sont pas envoyées. Les données personnelles sont
  scrubées (`dataCollection` + `beforeSend`) et l'utilisateur est identifié par
  le HMAC déjà utilisé dans les logs.
- Les source maps sont optionnelles et ne s'uploadent que si un token de build
  est fourni.

Voir [ADR-0017](adr/0017-observabilite-glitchtip.md),
[architecture/observability.md](architecture/observability.md) et
[observability/glitchtip-platform.md](observability/glitchtip-platform.md).

## Ajouter une fonctionnalité

1. Écrire le schéma Zod de l'entrée (fichier `*Schemas.ts` du domaine).
2. Implémenter la règle dans `src/lib/server/` (et le client HTTP dans
   `src/services/` si une API tierce est concernée).
3. Exposer une route avec le bon wrapper (`withSessionHandler` + `access`).
4. Construire l'UI dans `src/features/<domaine>/` avec les primitives
   `src/components/ui/`, et un hook portant l'état de la page.
5. Ajouter les tests : unitaires pour la logique et les utilitaires, E2E si le
   parcours est utilisateur-visible.
6. Documenter : un ADR si la décision est structurante, sinon une ligne dans le
   document concerné de `docs/`.

## Décisions structurantes

Les arbitrages sont documentés en ADR :

- [0001 — authentification maison (historique)](adr/0001-auth-maison.md)
- [0002 — wrappers d'API](adr/0002-wrappers-api.md)
- [0003 — configuration runtime](adr/0003-config-runtime.md)
- [0004 — vocabulaire « classe » (UI remplacée par 0014)](adr/0004-vocabulaire-classe.md)
- [0005 — tables mortes](adr/0005-tables-mortes.md)
- [0006 — cache et budget d'offres](adr/0006-cache-budget-offres.md)
- [0007 — miroir d'offres dans PostgreSQL](adr/0007-miroir-offres-postgres.md)
- [0008 — alertes email et conformité RGPD](adr/0008-alertes-email-rgpd.md)
- [0009 — panneau d'offre et page publique](adr/0009-panneau-offre-et-page-publique.md)
- [0010 — cohérence mobile des vues d'offre](adr/0010-coherence-vues-offre-mobile.md)
- [0011 — statistiques des offres](adr/0011-statistiques-offres.md)
- [0012 — offres similaires](adr/0012-offres-similaires.md)
- [0013 — Better Auth, 2FA et passkeys](adr/0013-better-auth.md)
- [0014 — gestion des cohortes (renommage, programme, manager)](adr/0014-gestion-cohortes.md)
- [0015 — admin : navigation, supervision des cohortes, « responsable »](adr/0015-admin-navigation-et-cohortes.md)
- [0016 — temps réel et cache client](adr/0016-temps-reel-et-cache-client.md)
- [0017 — observabilité optionnelle via GlitchTip](adr/0017-observabilite-glitchtip.md)
- [0018 — request id et access log](adr/0018-request-id-access-log.md)

## Limites connues

- **Mono-tenant** : pas de partition multi-établissements dans une même base.
- **Authentification Better Auth** : sessions, 2FA (TOTP/email/codes de secours) et
  passkeys gérées par la bibliothèque (ADR-0013) ; l'autorisation reste isolée
  dans `src/lib/authz.ts` et `src/lib/auth/permissions.ts`, donc un futur SSO
  resterait localisé.
- **Couverture unitaire partielle** : les pages et handlers App Router sont
  couverts par les tests E2E plutôt que par des tests unitaires, ce qui explique
  le chiffre global (voir [testing.md](testing.md)).
