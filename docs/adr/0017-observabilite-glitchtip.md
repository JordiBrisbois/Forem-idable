# ADR-0017 — Observabilité optionnelle via GlitchTip

## Contexte

L’application n’avait que des logs structurés sur stdout et des error boundaries
qui affichaient `console.error`. Une erreur en production n’était visible qu’en
lisant les logs du conteneur, sans regroupement, sans stack trace symbolisée et
sans alerte.

Le besoin est réel mais ne doit pas imposer un service payant ni une dépendance
de déploiement à chaque instance auto-hébergée. GlitchTip est compatible avec le
protocole Sentry, s’auto-héberge avec Postgres, et peut servir plusieurs projets.

## Décision

### 1. Instance séparée, pas dans la stack de l’application

GlitchTip vit dans un projet Coolify dédié (`VoxSake/Observability`) et un
service `GlitchTip/Stack`, avec son Postgres et ses volumes. L’application ne
déploie aucun conteneur GlitchTip : elle ne consomme qu’un **DSN** et des
variables `SENTRY_*`. La convention de nommage et l’onboarding multi-app sont
documentés dans `docs/observability/glitchtip-platform.md`.

### 2. SDK officiel `@sentry/nextjs`

On utilise le SDK Sentry/Next.js, pas une intégration maison. Il couvre le
client, le serveur, l’Edge, les error boundaries et `onRequestError`. GlitchTip
parle le protocole Sentry ; le DSN pointe simplement vers l’instance
`glitch.brisbois.dev`.

### 3. Activation runtime, désactivée par défaut

Le DSN passe par `window.__APP_RUNTIME_CONFIG__`, comme le branding. Un restart
suffit pour activer/désactiver ; aucun rebuild n’est nécessaire. Sans
`SENTRY_DSN`, le SDK n’est pas initialisé, la CSP ne change pas et aucune source
map n’est uploadée.

Le SDK client est importé dynamiquement, uniquement quand un DSN valide existe,
pour ne pas charger le bundle quand la fonctionnalité est coupée.

### 4. Erreurs uniquement

`tracesSampleRate` vaut 0 par défaut. Performance, replay, logs, uptime et
feedback sont désactivés. Les variables et le point d’extension restent prévus
pour ouvrir la performance plus tard.

### 5. Minimisation des données

`dataCollection` coupe userInfo, cookies, headers, bodies, query params, données
DB et variables de stack. `scrubSentryEvent` retire les champs restants et la
query string. L’identifiant utilisateur attaché est le HMAC existant, jamais
l’id brut ou l’email. Les `AppError` 4xx attendues ne sont pas envoyées.

### 6. Source maps optionnelles

`withSentryConfig` n’est activé que si `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` et
`SENTRY_PROJECT` sont fournis au build. Sinon le build est identique à avant et
les traces restent minifiées. Le token est un secret de build, jamais exposé au
runtime.

## Alternatives écartées

- **Sentry SaaS** : coût et dépendance externe pour une instance auto-hébergée.
- **Sentry self-hosted** : beaucoup plus lourd (Kafka, ClickHouse, Redis,
  plusieurs services) que GlitchTip pour un besoin d’erreurs.
- **Logs uniquement** : pas de regroupement, pas d’alerte, pas de stack trace
  symbolisée.
- **Intégration GlitchTip dans le compose de l’app** : un service par instance,
  duplication des bases/volumes et impossible à réutiliser pour les autres
  projets.
- **DSN injecté au build** : aurait imposé un rebuild pour activer/désactiver,
  contraire à la convention runtime du projet.

## Conséquences

**Positives** : erreurs visibles et regroupées, sans service payant ; une seule
instance pour plusieurs apps ; activation par variable d’environnement ; pas de
PII dans les événements ; build strictement inchangé quand c’est désactivé.

**Négatives** : un service de plus à exploiter (Postgres, sauvegardes, mises à
jour, disque) ; une dépendance `@sentry/nextjs` ; les source maps exigent un
token de build ; le DSN est public et peut recevoir du spam d’ingestion (retenir
le volume, tunnel + rate limit si nécessaire) ; sans Redis, l’instance GlitchTip
reste mono-processus pour sa file de tâches (Postgres la porte).

## Vérification

- Build sans variable Sentry : vert, aucun upload, CSP inchangée.
- Build avec DSN factice : vert, aucune requête d’upload sans token.
- Tests : `runtime.test.ts`, `csp.test.ts`, `observability/sentry.test.ts`,
  `apiHandler.test.ts`, `SegmentErrorState.test.tsx`.
- Recette : événement client via `page.evaluate`, événement serveur contrôlé,
  vérification dans GlitchTip, puis désactivation et absence de requêtes.
