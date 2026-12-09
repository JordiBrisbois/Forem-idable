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
