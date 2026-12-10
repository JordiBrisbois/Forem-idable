# Observabilité applicative

L’application peut envoyer ses erreurs à une instance GlitchTip (protocole
Sentry). C’est **optionnel et désactivé par défaut** : sans `SENTRY_DSN`, le SDK
n’est pas initialisé, aucun événement n’est envoyé et la CSP ne change pas.

Voir [ADR-0017](../adr/0017-observabilite-glitchtip.md) pour la décision et
[la plateforme GlitchTip](glitchtip-platform.md) pour l’instance partagée.

## Activation runtime

Le DSN n’est pas compilé dans le bundle : il passe par la configuration runtime
déjà injectée au SSR.

1. `src/config/runtime.ts` construit `observability` à partir de `SENTRY_DSN`,
   `SENTRY_ENABLED`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` (ou
   `SOURCE_COMMIT`/`COOLIFY_COMMIT`/`GIT_SHA`) et `SENTRY_TRACES_SAMPLE_RATE`.
2. `src/app/layout.tsx` injecte `window.__APP_RUNTIME_CONFIG__` puis émet
   `app-runtime-config-ready`.
3. `src/instrumentation-client.ts` appelle `initClientObservability()`.
4. `src/lib/client/observability.ts` attend la config si nécessaire, importe
   dynamiquement `@sentry/nextjs` et initialise le SDK.

Conséquence : changer `SENTRY_DSN` ou `SENTRY_ENABLED` demande un **restart** du
conteneur, pas un rebuild d’image.

## Initialisation serveur

- `src/sentry.server.config.ts` (Node) et `src/sentry.edge.config.ts` (Edge)
  appellent `Sentry.init` seulement si `runtimeConfig.observability.enabled`.
- `src/instrumentation.ts` importe ces configs hors build et exporte
  `onRequestError = Sentry.captureRequestError` pour les composants serveur, le
  proxy et les erreurs non attrapées.
- Les erreurs **attrapées** par l’application passent par
  `captureServerException()` (`src/lib/server/observability/sentry.ts`) :
  - `withSessionHandler` / `withExternalHandler` pour les 5xx non métier ;
  - migration au boot (`instrumentation.ts`) ;
  - workers offres, alertes et Scout, y compris les échecs par destinataire
    du digest ;
  - routes publiques qui dégradent leur réponse (recherche/offres, lieux, PDF,
    calendrier, mise en avant) ;
  - authentification (`login`, `logout`, mot de passe, inscription) et `setup` ;
  - conseil CV quand le fournisseur IA échoue (`CvAiError`) ;
  - erreur du pool Postgres (perte de connexion).
  Les `AppError` 400/403/404/409 attendues ne sont pas envoyées.
  Les erreurs de credentials et de demande de reset (qui peuvent contenir
  l’adresse email) ne sont volontairement pas remontées. `/api/health` (sonde
  liveness) et `/api/auth/me` (appelé en boucle) ne le sont pas non plus, pour
  éviter de saturer le tracker quand la base est momentanément indisponible.

## Client

- `src/components/errors/SegmentErrorState.tsx` capture les erreurs des
  boundaries `app/error.tsx`, admin, coach et messages.
- `src/app/global-error.tsx` capture les erreurs globales.
- Le SDK client est chargé **uniquement** si un DSN valide est présent, ce qui
  évite de payer le bundle quand l’observabilité est coupée.

## Request ID aller-retour

- `src/proxy.ts` est la source unique de `x-request-id` : un identifiant entrant
  valide (charset sûr, ≤ 128 caractères) est conservé, sinon un UUID est généré
  (`resolveRequestId`, `src/lib/observability/requestId.ts`, partagé edge/node).
  Le header est posé en **request header** (reprise par `createRequestContext`)
  et en **response header sur toutes les sorties du proxy**, y compris les routes
  hors wrapper et les réponses précoces 403/404.
- Les wrappers `withSessionHandler` / `withExternalHandler` ré-émettent le même
  header et incluent `requestId` dans le **body JSON des erreurs** qu’ils
  construisent (`{ error, requestId }`, via `handleApiError` et `errorBody`).
  Les réponses d’erreur retournées telles quelles par un handler (ex. export
  data-export) portent le header mais pas le champ body : le header reste le
  contrat primaire.
- Deux clés de corrélation distinctes, assumées : `requestId` pour les erreurs
  API (il mène à la ligne de log et au tag GlitchTip des 5xx attrapées) ;
  `digest` Next pour les erreurs de rendu RSC/segment (affiché dans
  `SegmentErrorState`, il mène à l’événement `onRequestError` correspondant).
  Un composant client d’erreur ne reçoit pas les headers de la réponse, donc on
  ne fabrique pas de `requestId` côté rendu.

## Access log applicatif

- Une ligne JSON par requête **wrappée** (les routes publiques/manuel­les,
  streams et pages sont exclues) : `category: "http"`, `action:
  "request_completed"`, `requestId`, `method`, `route`, `status`,
  `durationMs`, `userIdHash`, `ipHash`. Émise depuis le point de sortie unique
  des wrappers (`finalizeApiResponse`), sur succès comme sur erreurs précoces
  et 5xx.
- La `route` est un **template redacté** (`toLogRoute`) : les segments égaux à
  un param de route (ids, token d’abonnement calendrier `frmcal_…`, catch-all),
  les UUID et les segments opaques longs deviennent `[param]`. Jamais d’URL
  brute ni de query string : les URLs contiennent des secrets
  (`/api/calendar/subscriptions/<token>`, `?token=`…), c’est précisément pour
  cela qu’on préfère ce log applicatif aux access logs Traefik bruts.
- `userIdHash` / `ipHash` sont des HMAC `AUDIT_HASH_SECRET` tronqués (16 hex) ;
  sans secret, le champ est omis — jamais la valeur brute. Les logs d’événements
  (`logServerEvent`) appliquent la même redaction : le champ `ip` en clair a été
  remplacé par `ipHash`, et `path`/`route` portent le template redacté.
- Piloté par `SERVER_ACCESS_LOGS` (activé sauf `"false"`, redémarrage requis,
  pas de rebuild). Le header `x-request-id` est émis indépendamment du flag.
- Limite connue : sur un flux SSE, `durationMs` mesure le temps jusqu’aux
  headers. Les routes stream connues sont hors wrapper ; si une route wrappée
  streamait un jour, prévoir une option dédiée dans le wrapper.

## Données personnelles

- `dataCollection` désactive `userInfo`, cookies, headers, bodies, query params,
  données de requêtes DB et variables de stack.
- `scrubSentryEvent` supprime aussi email/username/name/ip du bloc `user`, les
  cookies/headers/body/query de `request`, et la query string de l’URL.
- L’identifiant utilisateur attaché est le **HMAC** déjà utilisé par les logs
  (`AUDIT_HASH_SECRET`), jamais l’id brut ni l’email.
- Les messages d’erreur métier restent génériques côté client.

## CSP

`getSentryOrigin()` (`src/lib/security/csp.ts`) lit `SENTRY_DSN` et
`SENTRY_ENABLED`, valide HTTPS en production, et ajoute l’origine à
`connect-src`. Sans DSN, la CSP est identique à avant. `script-src` n’est pas
modifié : le SDK est bundlé, aucun script distant n’est chargé.

## Source maps

L’upload est optionnel et ne bloque jamais le build par défaut :

- `src/instrumentation` n’intervient pas dans l’upload ;
- `next.config.ts` n’active `withSentryConfig` que si `SENTRY_AUTH_TOKEN`,
  `SENTRY_ORG` et `SENTRY_PROJECT` sont présents ;
- les mêmes valeurs passent en `ARG` Docker (jamais en `ENV` runner) ;
- `SENTRY_RELEASE` doit être identique au build et au runtime.

Sans token, les stack traces restent minifiées mais les erreurs sont bien
envoyées.

## Désactivation et vérification

- Retirer `SENTRY_DSN` ou poser `SENTRY_ENABLED=false`, puis redémarrer.
- Vérifier qu’aucune requête vers `glitch.brisbois.dev` n’est émise et que la CSP
  ne contient plus l’origine.
- Test actif : `page.evaluate(() => { throw new Error("Sentry smoke"); })` pour
  le client, `glitchtip-cli send-event -m "smoke"` pour l’ingestion.
