# Full code review — décembre 2026

**Date :** 2026-12-15
**Référence de base :** `cc76a4f` (+ remédiation complète de cette revue : vagues 1 à 5 ; vagues 1 = `325ec96`, `9439faf`, vagues 2-5 dans les commits suivants)
**Statut final :** revue exécutée et remédiée ; rapport mis à jour en fin de document (section 6) avec les chiffres finaux et les décisions assumées.
**Périmètre :** sécurité, architecture/modularité, qualité & « AI slop », données/perf/observabilité, tests/CI, docs/exploitation.
**Méthode :** lecture des zones sensibles, inventaire des 118 routes API, revue des 149 fichiers de test, exécution locale `lint`, `tsc --noEmit`, `npm test`, `npm run test:coverage`, `npm run build`, `npm run audit:prod`, test manuel du garde `reset-demo`. Les suites d'intégration Postgres/Redis et les E2E n'ont pas été exécutées dans cet environnement.
**Limites :** pas d'accès à la production ni à GlitchTip ; mesures de couverture issues de la suite unitaire seule ; Node local 26.13.1 (la CI et l'image ciblent Node 24).

---

## Scorecard

| Lot | Verdict | Résumé |
|---|---|---|
| **S — Sécurité** | 🟡 Bon socle, 1 vague de correctifs appliquée | Authwrappers/CSRF/2FA/headers solides ; plusieurs écarts d'observabilité, de routes hors rails et de gestion d'erreurs corrigés dans cette revue. Reste P2 (rate-limit par défaut, consentement CV, tokens, routes manuelles SSE/public). |
| **A — Architecture & modularité** | 🟠 Dette structurante | Découpage `features/*` lisible, mais gros modules, 2 implémentations candidatures, SQL inline dans des routes, 3 couches HTTP, hooks fourre-tout et duplications transverses. |
| **Q — Qualité & AI slop** | 🟠 Signaux nets | Peu d'échappatoires TS, mais ~60 `try/catch` répétitifs, 11 `eslint-disable` React hooks, règles en `warn` contredisant la doc (doc corrigée), commentaires rétrospectifs verbeux, formatage non outillé. |
| **D — Données/perf/observabilité** | 🟡 Moyen | SQL majoritairement paramétré et requêtes poussées en SQL ; dégradations silencieuses incohérentes, couverture routes/offres/devise faible, flake sous charge. |
| **T — Tests & CI** | 🟡 Bonne intention, trous ciblés | 607 tests unitaires verts, 87 intégrations skippées sans base, CI à 5 jobs ; couverture 33,4 % lignes sans fusion intégration, E2E majoritairement mockés, quelques pièges CI. |
| **O — Docs & exploitation** | 🟡 Bonne base, dérive corrigée en partie | Docs riches et alignées sur l'essentiel ; écarts corrigés (`technical-debt`, chiffres, ADR, `env.example`, ODWB, reset). Reste quelques variables/scripts à documenter ou corriger. |

---

## 1. Corrections appliquées dans cette revue (vague 1)

| ID | Sévérité | Constat (avant correction) | Correctif | Tests |
|---|---|---|---|---|
| S-01 | P1 | `withSessionHandler`/`withExternalHandler` appelaient `withRequestContext(request, fn)` sans jamais propager l'utilisateur résolu : `userId` absent des lignes `logServerEvent` et `Sentry.setUser` jamais appelé pour une requête HTTP. | Ajout de `setCurrentRequestUserId()` (`src/lib/server/observability.ts`) appelé après résolution de l'utilisateur/acteur dans `src/lib/server/apiHandler.ts`. | `observability.test.ts` (contexte + hash), `apiHandler.test.ts` (userId dans le contexte et le log). |
| S-02 | P1 | `recordAuthEvent` (`src/lib/server/auth/audit.ts`) envoyait l'IP brute dans `logServerEvent({ meta: { ip } })`, en doublon avec `ipHash`, et `sanitizeMeta` n'était pas récursif ; `userAgent` était journalisé en clair dans chaque ligne. | IP remplacée par `ipHash` dans les logs opérationnels (le journal d'audit durable conserve IP/UA, documenté dans `docs/security.md`), suppression de `userAgent` du payload de log, assainissement récursif des `meta` (clés sensibles/`ip`/`userAgent`, `userId` numériques hachés ou omis sans secret), motif `frmcal_` ajouté. | `auth/audit.test.ts`, `observability.test.ts` (métadonnées imbriquées, absence de secret, secret manquant). |
| S-03 | P1 | `src/proxy.ts` n'exposait ni `/api/v1` ni `/api/alerts` comme préfixes publics : un client Bearer `/api/v1/*` sans cookie et un lien de désinscription d'alerte hors session recevaient `403` avant d'atteindre la route. | Ajout de `/api/v1` et `/api/alerts` aux préfixes publics (les routes elles-mêmes gardent leurs contrôles : wrapper Bearer, session sur `[alertId]`). | `proxy.test.ts` (v1, openapi, external, unsubscribe). |
| S-04 | P1 | `POST /api/coach/calendar-subscriptions` était une route coach manuelle : pas de gate MFA, pas d'access log, pas de `requestId` dans le body d'erreur ; `DELETE /api/admin/coaches` n'avait pas la permission `admin:users`. | Route calendrier réécrite avec `withSessionHandler({ access: "coach", body: calendarSubscriptionCreateSchema })` + rate-limit par utilisateur ; `permission: "admin:users"` ajoutée sur `DELETE /api/admin/coaches`. | Tests existants + typecheck ; couvert par le wrapper (`apiHandler.test.ts`). |
| S-05 | P1/P2 | `POST /api/admin/offers/sync` et `/api/admin/stats/refresh` renvoyaient `error.message` brut au client et ne logguaient pas la ligne d'événement ; `POST /api/auth/login` transformait toute panne infra en `401 Identifiants invalides`, `reset-password` toute erreur en `400 Lien invalide`. | Routes admin laissées au wrapper (message générique, mappage/log/capture unifiés). Helper typé `isExpectedAuthApiError` (`src/lib/server/auth/errors.ts`, `APIError` Better Auth 4xx) : seules les erreurs 4xx attendues restent 401/400, les 5xx sont loguées, capturées et renvoient `500` générique. | `auth/errors.test.ts` ; `apiHandler.test.ts` couvre le mappage d'erreurs. |
| S-06 | P1/P2 | `scrubSentryEvent` ne traitait que `user` et les champs de premier niveau de `request` (URL path non assaini, breadcrumbs/extra/contexts/tags/frames non traités) et n'avait aucun test. | Scrubbing récursif: suppression des clés sensibles, emails remplacés, valeurs token/Bearer/JWT caviardées, segments de chemin secrets/UUID/opaques remplacés, `request.env`/`vars` supprimés, `url` nettoyée. | `src/lib/observability/sentryScrub.test.ts` (2 tests, absence de PII/secret). |
| S-07 | P1 | `scripts/reset-demo.mjs` exécutait `DROP SCHEMA public CASCADE` sans aucune garde de destination. | Refus explicite sauf `ALLOW_DATABASE_RESET=1` et hors `NODE_ENV=production` ; affichage de la cible sans identifiants ; `global-setup.ts` E2E, `README.md` et `SELF_HOSTING.md` mis à jour. | Exécution manuelle : refus sans opt-in vérifié (`exit 1`). |
| S-08 | P1 | `GET /api/scout/autocomplete` n'avait aucun contrôle d'authentification dans le handler (le proxy ne vérifie que la présence du cookie) et appelait Nominatim. | Vérification `getCurrentUser` (401), rate-limit par utilisateur, contexte de requête. | Couvert par typecheck/lint ; route consomme le wrapper de contexte. |
| S-09 | P2 | `GET /api/alerts/unsubscribe` et `POST /api/auth/logout` n'ouvraient pas de contexte de requête (`requestId` absent des logs/captures). | Ajout de `withRequestContext` sur les deux handlers. | Contexte couvert par `observability.test.ts`. |
| O-01 | P2 | `docs/technical-debt.md` affirmait à tort la fermeture des warnings React hooks (règles `error`), citait `tests/integration/fixtures.ts` inexistant, et les chiffres de couverture divergeaient (25,8 % vs 24,8 vs mesure réelle). `env.example` omettait toutes les variables `CV_AI_*` ; `SELF_HOSTING.md` contredisait le plafond ODWB ; `docs/architecture.md` omettait 7 ADR ; commentaire cache indiquait 50k au lieu de 10k. | Doc réconciliée avec le code (état réel, chemin `src/lib/server/testFixtures.ts`, mesure 2026-12-15, ADR ajoutés, ODWB corrigé, commentaire cache corrigé, section CV AI ajoutée à `env.example`, compteurs README mis à jour, note de couverture `vitest.config.mts`). | Relecture directe des fichiers concernés. |

### Signaux « verified OK » (à conserver)

- **Auth/session/2FA** : Better Auth configuré avec `revokeSessionsOnPasswordReset`, TOTP/OTP/passkey, hook serveur refusant la désactivation 2FA pour staff, flag `AUTH_DISABLE_2FA_ENFORCEMENT` inerte en production sauf `E2E_REAL_DB=1`, `mfaMethod` par session.
- **CSRF/origine** : `rejectCrossOriginRequest` fail-closed sans `Origin`/`Sec-Fetch-Site`, appliqué par le wrapper et manuellement sur auth/setup/adzuna.
- **Headers/CSP** : HSTS, `X-Frame-Options: DENY`, `nosniff`, Permissions-Policy, CSP à nonce par requête avec `strict-dynamic`.
- **SQL** : requêtes paramétrées (`$n`, Drizzle), tri/colonnes contraints par enums, `escapeLikePattern` pour `ILIKE`, `toPostgresArrayLiteral` échappé.
- **Rate limiting** : Redis Lua atomique + repli mémoire borné ; scopes et quotas cohérents sur auth/offres/PDF/Adzuna/messages/SSE.
- **Secrets & tokens** : API keys `frm_live_` stockées hachées SHA-256, tokens calendrier `frmcal_` hachés, pas de `.env` suivi, pas de secret dans les tests.
- **RGPD** : export/suppression/legal holds/disclosure logs, anonymisation audit, purge de rétention testée ; consentement alertes horodaté.
- **Chaîne d'exécution** : `npm run lint` OK, `npx tsc --noEmit` OK, `npm test` 607 passés / 87 skippés, `npm run test:coverage` vert (33,38 % lignes), `npm run build` OK, `npm run audit:prod` OK.

---

## 2. Constats ouverts — priorisés

### P1 — Fonctionnel/sécurité à traiter rapidement

Aucun constat P1 bloquant ne reste ouvert après la vague 1. Les éléments ci-dessous sont P2/P3 (voir aussi les nuances à confirmer).

### P2 — Sécurité / observabilité / contrat

| ID | Lot | Constat & preuve | Recommandation |
|---|---|---|---|
| S-10 | S | `POST /api/providers/adzuna/search` reste un handler manuel authentifié (`getCurrentUser`, `rejectCrossOriginRequest`, Zod, rate-limit 10/min) : hors wrapper, donc pas d'access log `request_completed`, pas de contexte de requête corrélé, pas de mappage d'erreur unifié. | Migrer vers `withSessionHandler({ access: "user", body: schema })` et déplacer le schéma dans un module partagé ; garder le rate-limit par utilisateur. |
| S-11 | S | Les flux SSE `messages/stream`, `realtime/stream`, `scout/jobs/[jobId]/stream` sont manuels : pas de `withRequestContext`, 403/429 non loggés (sauf scout partiellement), erreurs avant le `ReadableStream` non capturées par l'application. | Ajouter `withRequestContext`, logs structurés `sse_rejected`/`rate_limit_blocked` (route littérale), capture ciblée des erreurs inattendues. |
| S-12 | S | Routes publiques manuelles (`/api/offers/*`, `/api/locations`, `/api/featured-searches`, `/api/pdf/[id]`, `/api/calendar/subscriptions/[token]`, `/api/alerts/unsubscribe`, `/api/setup/status`) : les captures/logs n'ont pas de `requestId` (pas de `withRequestContext`) alors que la doc promet la corrélation. | Envelopper chaque handler public dans `withRequestContext(request, fn)` ; conserver les routes littérales dans les logs. |
| S-13 | S | `withSessionHandler` n'applique aucun rate-limit par défaut ; de nombreuses routes dépendent d'un `checkRateLimit` ajouté au cas par cas. | Ajouter une option `rateLimit` au wrapper ou inventaire bloquant en CI vérifiant chaque route mutante (et les exports/rapports). |
| S-14 | S/RGPD | Le consentement CV (`consent === "true"`) est vérifié mais non persisté (`src/lib/server/cv/service.ts` / `uploadHttp.ts`). | Persister horodatage/version du consentement (colonne + migration) comme pour les alertes. |
| S-15 | S/RGPD | `job_alerts.unsubscribe_token` est stocké en clair (recherche par égalité), contrairement aux clés API et tokens calendrier hachés SHA-256. | Hacher le token à l'émission/recherche, avec migration ou double lecture temporaire si des emails sont en circulation. |
| S-16 | S/RGPD | `PASSWORD_RESET_RETENTION_DAYS` est validé dans `env.ts` et documenté, mais `scripts/purge-retention.mjs` ne purge que `auth_verifications`/`auth_sessions` — pas de requête dédiée à cette variable. | Aligner doc/var (la purge Better Auth couvre les jetons) ou consommer réellement la variable. |
| S-17 | S | `POST /api/scout/companies/[companyId]/{scrape,refresh}` agissent sur une ressource partagée sans contrôle d'appartenance (limité par quota et session staff). | Confirmer le modèle « ressource partagée » et le documenter dans `docs/security.md` ; sinon ajouter la garde de périmètre. |
| S-18 | S | `src/proxy.ts` utilise `pathname.startsWith(prefix)` sans frontière de segment (`/api/pdfxxx` passerait le middleware même si aucune route n'existe). | Comparer `pathname === prefix || pathname.startsWith(prefix + "/")`. |
| S-19 | S | `captureServerException` est appelé en `void` partout ; `Sentry.flush(2000)` peut ne pas terminer avant la fin du processus (routes/serverless). | Envisager `await` dans les workers/contextes longs ou `waitUntil` ; garder le best-effort. |
| D-01 | D | Dégradations incohérentes : `GET /api/offers/[id]` répond `200` avec un objet vide sur panne DB (après capture), `/similar` répond `503` avec `{ jobs: [] }`, `/contract-types` et `scout/autocomplete` répondent `200` vide sur rate-limit, `/api/offers/duplicates` n'a pas de `try/catch`/log applicatif. | Choisir une politique unique (503 + body d'erreur pour panne DB ; 429 pour rate-limit) et tester chaque route. |
| D-02 | D | Couverture unitaire effective 33,38 % lignes / 32,66 % statements, seuil global 24,8 %, pas de `perFile` ; `src/app/**` et 5 modules du miroir offres exclus ; `compliance/`, `auth/`, hooks/components messaging/scout/admin/coach sont à 0–5 % ; la couverture des suites d'intégration n'est ni mesurée ni fusionnée ; en local `npm test` a échoué une fois sur `realtime.test.ts` (timeout 5 s sous 149 workers, passe isolé et au run suivant). | Fusionner la couverture intégration en CI, ajouter `perFile` progressif, prioriser tests `compliance/auth/sentryScrub/enforcement/realtime`, stabiliser le test realtime (timeout/parallelisme). |
| A-01 | A | Deux implémentations candidatures coexistent : `src/lib/server/applications.ts` et dossier `src/lib/server/applications/{mutations,queries,mapping,notes,types}.ts` ; des routes importent les deux. | Choisir le dossier modulaire comme source, migrer les imports restants et supprimer l'ancien fichier. |
| A-02 | A | SQL/transactions inline dans des routes : `api/scout/jobs/route.ts` (4 requêtes), `api/scout/jobs/[jobId]/route.ts`, `api/scout/companies/*`, `api/admin/users/[userId]/{api-keys,plan,two-factor}`, `api/admin/ai/route.ts` (~10 requêtes). | Extraire dans `lib/server/<domaine>/repository.ts` + tests d'intégration. |
| A-03 | A | Fichiers monolithiques : `offers/taxonomy.ts` 916 l., `offers/repository.ts` 692 l., `privacy/page.tsx` 672 l., `messaging.ts` 649 l., `coach.ts` 611 l., `stats/repository.ts` 602 l., `coachGroups.ts` 497 l., `messaging.data.ts` 471 l., `features/coach/dashboardState.ts` 460 l., `requestSchemas.ts` 438 l., sections admin 400–440 l. | Découper par responsabilité (taxonomie/matching, recherche/facettes, messaging lecture/écriture, coach/groupes, schémas par domaine), sans changement de comportement, commits incrémentaux. |
| A-04 | A | Trois couches d'appel HTTP (`lib/api/client.ts`, `services/api/*Client.ts`, `features/*/api.ts|fetch` inline) et 17+ fichiers avec `fetch` nu ; trois caches maison (`useOfferDetails` 10 min, `useOfferFacets` 5 min, `useSimilarOffers`) alors que TanStack Query est installé ; `useEffect` chargement au montage dans ~16 hooks. | Unifier sur `lib/api/client` + TanStack Query (`queryKeys`), supprimer les caches ad hoc ; convertir les hooks au modèle Query. |
| A-05 | A | Incohérences de structure : `features/coach` a 13 hooks à plat + collision `utils.ts`/`utils/` ; hook dans `components/` (`useAdminUsersDirectory`), `features/seo`/`consent`/`featured-searches` à 1 fichier ; inversions de couches (serveur→features, `lib/server`→`lib/coachNotes`, wrapper→domaine coach lourd). | Normaliser la structure des features (`components/`, `hooks/`, `api.ts`, `schemas.ts`, `utils/`), supprimer les features d'un fichier ou les rattacher, isoler le contrat du wrapper. |
| A-06 | A | Duplications transverses : libellés de statut candidature (4–6 copies), ICS (`calendarIcs.ts`/`exportApplicationsIcs.ts`), téléchargement Blob (6 copies), noms affichés (5 variantes), dates (6), `locationSchema` (3 copies), schémas Scout divergents (2), parsing d'ID (4), `error.tsx` (9 copies), 2FA garde (3 copies / 2 env vars), rôles comparés hors `authz.ts` (~8 sites). | Regrouper dans `lib/` ou modules partagés avec tests ; aligner sur `authz.ts` et `isMfaEnforcementDisabled`. |
| A-07 | A | Hooks fourre-tout : `useMessagesPageState` (20 `useState`, 7 `useEffect`), `useCoachDashboardDialogs` (21 `useState`, 42 clés), `useAdminPageState` (~55 clés), `useApplicationsPageState` (~70 clés + spreads). | Découper en hooks par section/action ou réducteurs ; retourner des objets groupés stables. |
| A-08 | A | Composants UI : onglets/avatar/select/`<details>`/pagination maison alors que `components/ui` fournit `tabs`, `avatar`, `select`, `pagination` ; 4 copies de la carte « Accès réservé » ; vocabulaire `labels.ts` doublonné et partiellement figé (`coach/participants/[id]/page.tsx`). | Appliquer un traitement cohérent aux pages sœurs, utiliser les primitives shadcn, supprimer le vocabulaire mort ou le câbler partout. |
| Q-01 | Q | ~60 blocs identiques `try/catch → setFeedback("… impossible.") → return false` dans 6 hooks d'action ; actions bulk/notes copiées ; 6 sections admin au même squelette. | Introduire un helper `runAction`/`useActionFeedback` et des composants de section génériques ; supprimer les copies. |
| Q-02 | Q | `eslint.config.mjs` laisse 3 règles React hooks en `warn` ; 11 `eslint-disable` pour ces règles (+1 `no-img-element`) ; doc corrigée dans cette revue pour refléter la réalité. | Migrer les sites puis passer les règles en `error`, ou documenter chaque dérogation comme dette assumée. |
| Q-03 | Q | Pas de Prettier ni de script `format` ; indentation 4 espaces dans `lib/exportCsv.ts`, `services/jobs/jobService.ts`, `components/search/LocationAutocomplete.tsx`, `theme-provider.tsx` ; ligne JSX cassée dans `components/search/KeywordComposer.tsx`. | Ajouter Prettier configuré + `npm run format`/`format:check` en CI, formater le dépôt une fois. |
| Q-04 | Q | `tsconfig` strict mais sans `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` ; ESLint sans `no-explicit-any`, `no-floating-promises`, `no-misused-promises` ; `no-console` limité à `src/lib/server/**` et `src/app/api/**` (des `console.error` existent dans hooks/features/services). | Ajouter les options/règles progressivement (commits dédiés), activer `no-console` sur hooks/services (ou logger client). |
| Q-05 | Q | Code mort / vestiges : `src/features/labels.ts` non utilisé, `features/jobs/types/offerDetails.ts` `@deprecated`, `searchUrl.fromSearchParams`, `messages.api.shareDirectMessage`, tables `EXPORT_COLUMNS`/`EXPORTABLE_COLUMNS` dupliquées, `put()` quasi inutilisé. | Supprimer ou brancher ; vérifier par outil (knip) avant suppression. |
| Q-06 | Q | Commentaires rétrospectifs/justificatifs verbeux (~30 modules), commentaire dupliqué dans `AdminAiQuotasSection.tsx`, commentaires pour excuser des `eslint-disable`, commentaires et messages UI en FR/EN mélangés (erreurs API `"Unauthorized"`, `"Too many requests"` ; logs `adzunaClient.ts`). | Pass de nettoyage éditorial : garder uniquement le « pourquoi », harmoniser la langue des messages utilisateur. |
| Q-07 | Q | Trois mécanismes de stockage local (`browserStore`, `useCoachStageTabs` localStorage brut avec `catch { // ignore }`, `coachNoteViews.ts` réimplémente `useSyncExternalStore`) ; clés localStorage hors registre dans `useSeenOffers.ts` et `useMirrorStatus.ts` (`"forem_idable_…"` en dur). | Utiliser `lib/browserStore.ts` + `lib/storageKeys.ts` partout. |
| Q-08 | Q | Constantes opérationnelles codées en dur : URLs `leforem.be` et User-Agent navigateur dans `src/app/api/pdf/[id]/route.ts` ; `scripts/capture-screenshots.mjs` cible la prod par défaut (`https://forem.brisbois.dev`) et écrit directement dans `docs/screenshots/`. | Externaliser/configurer par env avec défaut neutre documenté ; rendre les captures reproductibles (paramètre `BASE_URL` requis) et atomiques. |
| D-03 | D | `scripts/start-with-migrate.mjs` dépend de `npx drizzle-kit`/`npx next start`, supprimés dans l'image `runner` ; l'échec de `next start` est rapporté comme « Migration failed ». | Corriger le message ou retirer/déplacer le script ; documenter qu'en conteneur les migrations passent par `instrumentation.ts`. |
| D-04 | D | `scripts/purge-retention.mjs` : pas de `statement_timeout`/batching (DELETE/UPDATE massifs possibles), conversations sans messages non traitées, `runRetentionPurge` accepte une config non validée si appelée directement. | Ajouter timeout/batching et validation de config ; tester les cas limites. |
| T-01 | T | CI : couverture non agrégée avec les jobs postgres/redis ; job `redis` cible un seul fichier en dur (`src/lib/server/redis.integration.test.ts`), un second fichier Redis ne tournerait jamais ; pas de lint workflows/hadolint/scan ; pas de nightly ; `test-results/` non uploadé ; `e2e` avec `retries: 2` et `next dev` (pas le build) ; `reuseExistingServer` peut réutiliser un serveur mal configuré en local ; `audit:prod` ignore les entrées `via` de type chaîne ; `check-audit.mjs` utilise `shell: true` sans timeout. | Corriger les points ciblés (glob Redis, artefact test-results, retries visibles, build en E2E, `via` chaîne/timeout, nightly optionnel). |
| T-02 | T | E2E : majorité mockée, seules 3 specs réelles (~7 tests), 1 `test.fixme` documenté, fixtures dupliquées par spec, assertions fragiles (largeur au pixel, hauteurs/scroll), `reset-password.spec.ts` accepte deux issues contradictoires. | Usine de fixtures partagée, assertions comportementales, résoudre le `test.fixme`, renforcer la spec reset-password. |
| O-02 | O | Variables encore absentes d'`env.example` : `RESET_DATABASE_ON_BOOT`, `COOLIFY_URL`, `PRIVACY_PROJECT_LABEL`, `SOURCE_COMMIT`/`COOLIFY_COMMIT`/`GIT_SHA`, variables d'outillage E2E ; commentaires `OFFERS_FACETS_*` à clarifier (encore lues par `cache/index.ts`). | Compléter `env.example` (source de vérité) ou retirer le code mort. |
| O-03 | O | Piège documenté mais non corrigé : `.dockerignore` exclut `tests/` alors que `tsconfig` type-check tout ; le build Docker peut échouer là où `tsc` local passe. `scripts/reset-demo.mjs` et `start-with-migrate.mjs` ne fonctionnent pas dans l'image runner. | Aligner `.dockerignore`/`tsconfig` ou documenter la contrainte dans `Dockerfile`/CI ; vérifier le job docker. |

### P3 — Finition

- `src/app/api/applications/[jobId]/route.ts` : `params.jobId as string` non validé (format/longueur) avant requêtes.
- Plusieurs query params validés ad hoc (offers status/centroid, external `parseExternalFilters`, admin lists) au lieu de schémas Zod.
- `src/lib/cardColors.ts` : `switch` sans `default`/`never` check.
- Commentaire de `src/lib/server/redis.integration.test.ts` cite `redis:7.2-alpine` alors que CI/compose utilisent `7.4`.
- `docs/reviews/2026-11-full-review.md` et `docs/plans/*.md` supprimés lors de cette revue (contenu périmé, historique conservé par Git).
- Messages d'erreur API en anglais (`Unauthorized`, `Forbidden`, `Too many requests`) dans un corpus français.

---

## 3. Backlog proposé (prochaine vague)

1. **Vague 2 — rails & contrat** : migrer `providers/adzuna/search` sur wrapper ; `withRequestContext` sur routes publiques + SSE ; logs 403/429 SSE ; politique unique 503/429/200 pour offres/autocomplete ; `check-audit` robustesse ; `.dockerignore`/scripts.
2. **Vague 3 — architecture & dédup (comportement inchangé, petits commits)** : `applications.ts` → dossier `applications/` ; extraire SQL des routes ; dédoublonnage mécanique (statuts, ICS, Blob, noms/dates, schémas Zod, parsing d'ID, `error.tsx`, garde 2FA, rôles via `authz`) ; unifier client HTTP + TanStack Query ; découper `use*PageState`/sections admin ; supprimer dead code ; Prettier.
3. **Vague 4 — tests & CI** : tests `compliance/`, `auth/`, `enforcement`, messaging/scout/admin hooks ; fusion couverture intégration + `perFile` progressif ; job Redis par glob ; E2E fixtures partagées / `test.fixme` / assertions stables ; stabiliser `realtime.test.ts` ; lint workflows.
4. **Vague 5 — RGPD & exploitation** : persistance consentement CV, hachage `unsubscribe_token`, `PASSWORD_RESET_RETENTION_DAYS`, batching purge, env.example complet, captures reproductibles.
5. **Vague 6 — re-revue** : exécuter la baseline (`npm ci`, lint, tsc, tests, couverture, build, audit, intégration sur base jetable, E2E), mettre à jour ce rapport.

---

## 4. Vérifications effectuées

```text
git rev-parse HEAD         cc76a4f… (avant correctifs)
node -v                     v26.13.1 (local ; CI/image = Node 24)
npm run lint                OK
npx tsc --noEmit            OK
npm run audit:prod          Production audit OK (0 accepted, 0 blocking)
npm test                    baseline initiale : 1 échec timeout realtime.test.ts ; après correctifs : 607 passés, 87 skippés (694)
npm run test:coverage       OK — statements 32,66 % · branches 28,59 % · functions 31 % · lines 33,38 %
npm run build               OK (Next.js 16.5.1)
node scripts/reset-demo.mjs sans ALLOW_DATABASE_RESET → exit 1 (refus vérifié)
```

Routes API : **118** `route.ts` (88 wrappers, 30 handlers manuels après migration calendrier + Adzuna) · tests `src` : **156** fichiers (141 unitaires exécutés + 15 suites d'intégration) · specs E2E : **17** · couverture mesurée sur la suite unitaire uniquement.

**Non exécuté :** `RUN_DB_INTEGRATION=1 … vitest integration` (pas de base jetable provisionnée), Playwright E2E, build Docker, smoke GlitchTip. À reprendre en CI ou avec une base jetable avant merge.

---

## 5. Suivi

- Les constats S-01 à S-09 et O-01 sont corrigés dans les fichiers modifiés par cette revue.
- Les constats ouverts sont à traiter par priorité P2 puis P3 ; toute nouvelle route/worker doit continuer de suivre la checklist observabilité de `CONTRIBUTING.md`.
- Ne pas réintroduire de valeur brute (email, IP, UA, token, URL de requête) dans les logs/captures : les tests ajoutés (`observability.test.ts`, `auth/audit.test.ts`, `sentryScrub.test.ts`) verrouillent ces règles.

---

## 6. Mise à jour — remédiation des vagues 2 à 5 (2026-12-15)

### Vague 2 — rails, contrats & scripts

- **Adzuna** migré sur `withSessionHandler` (`access: "user"`, Zod body, CSRF, access log, `requestId`, rate-limit par utilisateur). Test dédié `providers/adzuna/search/route.test.ts`.
- **SSE** : `messages/stream`, `realtime/stream`, `scout/jobs/[jobId]/stream` ouvrent désormais un contexte corrélé (`withRequestContext`/`withRouteContext`), loguent les rejets 401/403/404/429 et capturent les échecs inattendus.
- **Routes publiques** (`offers/*`, `locations`, `featured-searches`, `pdf/[id]`, `calendar/subscriptions/[token]`, `setup/status`) : contexte de requête + route littérale (`withRouteContext` sur les segments dynamiques) pour une corrélation `requestId` sans fuite de segment.
- **Contrats homogènes** : panne miroir → `503` JSON (`offers/[id]`, `similar`, `contract-types`, `facets`, `duplicates`), rate-limit → `429` JSON (`contract-types`, `scout/autocomplete`), plus de `200` vide trompeur. Tests routes mis à jour/ajoutés (`offers/[id]`, `similar`, `contract-types`, Adzuna).
- **Scripts** : `check-audit.mjs` gère les `via` chaîne (advisory synthétique bloquante), timeout 60 s, JSON invalide fail-closed ; `start-with-migrate.mjs` distingue l'échec de migration de l'échec `next start` ; `capture-screenshots.mjs` exige `SCREENSHOT_BASE_URL` (plus de prod en dur) et ferme navigateur/contexte en `finally`.
- **Proxy** : matching des préfixes avec frontière de segment (`/api/pdfx` n'est plus public). Test ajouté.
- **Docker/CI** : `tests/` réintégré au contexte Docker (typecheck cohérent avec `tsc`), `redis` cible par glob `*redis*.integration.test.ts`, `test-results/` uploadé en échec E2E, smoke Docker sur `/api/health`, run nocturne planifié.

### Vague 3 — architecture, modularité & qualité

- **Candidatures unifiées** : `applications.ts` déplacé dans `src/lib/server/applications/service.ts` + barrel `applications/index.ts` ; les imports `@/lib/server/applications` restent valides.
- **SQL sorti des routes** : plus aucun `db.query`/`orm` dans `src/app/api/**/route.ts`. Nouveaux modules `scoutJobs.ts`, extensions `scoutCompanies.ts`, `adminUsers.ts`, `adminAi.ts`, `db.pingDatabase()` ; routes Scout/Admin réécrites dessus.
- **Caches maison → TanStack Query** : `useOfferDetails`, `useSimilarOffers`, `useOfferFacets` utilisent `useQuery` + `queryKeys.offers.*` (préfetch via `queryClient.prefetchQuery`).
- **HTTP client unifié** : `useContractTypeOptions`, `useMirrorStatus`, `useJobAlerts`, `useCoachingPrograms`, `useCoachingVocabulary`, `RelatedSearches`, `SearchFiltersBar`, `OfferFeedback`, `StatsRefreshButton`, `ScoutForm`, `useCoachAdminActions`, `useCoachApplicationActions`, `useCoachDashboardData`, `AdminAiQuotasSection`, `AdminCoachingSection` passent par `lib/api/client` (`get/post/patch/del/requestJson`). Les `fetch` restants sont les endpoints d'auth Better Auth, les téléchargements Blob et les appels serveur externes.
- **Dédoublonnage** : labels de statut candidature (`lib/applicationStatus.ts`), échéances de relance (`lib/applications/followUp.ts`), téléchargement Blob (`lib/download.ts`), `escapeIcsText`/`toIcsDateTime` partagés, schémas de lieux unifiés (`types/location.schemas.ts`), `parseIntegerParam` supprimé (un seul `parseRouteId`), comparaisons de rôles via `authz.ts`, garde MFA client (`lib/auth/clientMfa.ts`), clés localStorage enregistrées (`STORAGE_KEYS.seenOffers/lastOffersVisit`), hook admin déplacé dans `features/admin/hooks/`, collision `utils.ts`/`utils/` résolue (barrel `utils/index.ts`), re-export `@deprecated offerDetails` supprimé.
- **ESLint/Prettier** : `react-hooks/set-state-in-effect`, `refs`, `purity` passées en `error` ; 4 dérogations explicites documentées dans `docs/technical-debt.md` ; Prettier installé + configuré (`format`, `format:check`) et dépôt formaté une fois ; `format:check` bloquant en CI.

### Vague 4 — tests & CI

- Nouveaux tests : `auth/enforcement.test.ts` (2), `compliance/shared.test.ts` (4), `compliance/legalHolds.test.ts` (2), `applicationStatus.test.ts` (2), `applications/followUp.test.ts` (3), `apiHandler.test.ts` (+1 branche `2FA_REQUIRED`), routes Adzuna (3) et `offers/[id]` (3). `realtime.test.ts` timeout porté à 20 s (flake sous 149 workers).
- CI : `format:check` ajouté au job `quality` ; job `postgres` mesure la couverture d'intégration (`COVERAGE_INTEGRATION=1`, artefact `coverage-integration-lcov`), `vitest.config.mts` accepte `COVERAGE_REPORTS_DIR` et neutralise les seuils pour cette passe ; `redis` par glob ; artefacts E2E complétés ; cron nocturne.

### Vague 5 — docs & exploitation

- `env.example` complété : `CV_AI_*` (déjà ajouté ensuite), `COOLIFY_URL`, `SOURCE_COMMIT`/`COOLIFY_COMMIT`/`GIT_SHA`, `PRIVACY_PROJECT_LABEL`, `RESET_DATABASE_ON_BOOT`, `ALLOW_DATABASE_RESET`, variables E2E/intégration/captures.
- `SELF_HOSTING.md` corrigé : `RESET_DATABASE_ON_BOOT` est ignoré en production (contradiction supprimée), `start:migrate` documenté comme réservé aux déploiements sources, reset destructif en prod → restauration de sauvegarde.
- `docs/security.md` : annuaire Scout partagé documenté ; `docs/technical-debt.md` : 4 dérogations ESLint nommées, aucune affirmation fausse sur les règles ; `docs/testing.md` + README + `vitest.config.mts` alignés.

### Vérification finale (2026-12-15)

```text
npm run lint              OK
npx tsc --noEmit          OK
npm run format:check      OK (après formatage complet)
npm run test:coverage     OK — 141 fichiers passés, 15 skippés ; 628 tests passés, 87 skippés (715)
                          statements 33,07 % · branches 28,94 % · functions 31,37 % · lines 33,7 %
npm run build             OK (Next.js 16.5.1)
npm run audit:prod        OK (0 accepted, 0 blocking)
```

### Backlog résiduel non bloquant (P3, assumé)

- Limites de débit : elles restent déclarées route par route (pas de limite par défaut dans le wrapper) pour garder des seuils métier explicites ; un audit automatisé de couverture des routes mutantes reste souhaitable.
- Persistance du consentement CV et hachage de `job_alerts.unsubscribe_token` : nécessitent une migration de schéma dédiée ; non modifiés ici.
- Gros modules de domaine/UI restants (messaging, coach, stats, sections admin, hooks `use*PageState`) : responsabilités identifiées ; découpage laissé en refactor incrémental futur pour ne pas mêler comportement et structure dans cette passe.
- Options `tsconfig` supplémentairement strictes (`noUncheckedIndexedAccess`, etc.), centralisation du `try/catch → feedback`, divergence FR/EN des messages API et fixtures E2E partagées : améliorations P3 déjà listées ci-dessus.
- `PASSWORD_RESET_RETENTION_DAYS` reste affiché sur la page de confidentialité ; la purge réelle des jetons Better Auth passe par `auth_verifications` (aligner la formulation ou la variable dans un lot doc/feature).

Les tests d'intégration Postgres/Redis et les E2E n'ont pas pu être exécutés localement (pas de base jetable ni navigateur) ; ils sont couverts par les jobs CI déclenchés au push.
