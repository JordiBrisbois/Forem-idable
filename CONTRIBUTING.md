# Contributing to the Platform

## Conventions de code

### TypeScript

- Strict mode obligatoire — zero `any` autorisé
- Types explicites sur les signatures de fonctions exportées
- Interfaces > Types pour les objets publics (extensibilité)

### Zod

- Toute entrée utilisateur (POST/PATCH body, query params) passe par un schema Zod
- Les schemas partagés vont dans `src/lib/server/requestSchemas.ts`
- Les schemas spécifiques à un domaine restent dans leur feature module
- Utiliser `readValidatedJson()` pour wrapper le parsing JSON + Zod dans les routes API

### Composants React

- `"use client"` uniquement sur les composants qui utilisent des hooks React
- Extraction de la logique métier dans des hooks `use*PageState` / `use*Actions`
- Composants shadcn/ui : suivre le pattern shadcn standard (copier depuis le registry)
- `cn()` pour toutes les classes Tailwind conditionnelles

### Données client et temps réel

- Les pages client lisent leurs données via **TanStack Query**, pas par un
  `useEffect` qui ne se déclenche qu'au montage. Une requête a une clé dans
  `src/lib/queryKeys.ts` : producteur et consommateur doivent partager le même
  préfixe pour que l'invalidation fonctionne.
- Une mutation optimiste garde son état local via `queryClient.setQueryData` ;
  ne pas mélanger un `useState` de données serveur avec le cache de requête.
- Une mutation qui doit être vue par **un autre utilisateur** publie un
  `RealtimeEvent` depuis la **fonction domaine**, **après le commit**, en
  `void notify…()` (best-effort). Jamais dans une transaction : une publication
  ne doit pas faire échouer une écriture.
- Les événements transportent un **signal d'invalidation** (clé de requête,
  identifiant), jamais les données métier : le client refait un GET authentifié.
- Tout nouvel événement se déclare dans `src/types/realtime.ts`, se branche dans
  `RealtimeProvider` et se documente dans l'ADR-0016. Un test unitaire vérifie
  au minimum le contrat de livraison par utilisateur.
- Le flux `GET /api/realtime/stream` est authentifié et limité par utilisateur ;
  ne pas y ajouter de données sensibles, seulement des signaux.

### Observabilité — procédure obligatoire pour toute nouvelle fonction

Toute nouvelle route API, tout nouveau worker/job et toute nouvelle intégration
externe (IA incluse) suivent cette checklist **dans le même PR** que la
fonctionnalité. Détail complet : `docs/architecture/observability.md` (+ ADR-0017,
ADR-0018).

**Câblage (choisir le bon rail, ne pas improviser)**

- Route authentifiée ou Bearer externe → `withSessionHandler` /
  `withExternalHandler` (`src/lib/server/apiHandler.ts`). Ne jamais réécrire
  manuellement le header `x-request-id`, le body d'erreur ou le log d'accès : le
  wrapper les fournit (header toujours émis, access log toutes issues,
  `requestId` dans le body des erreurs construites par le wrapper).
- Route **manuelle** (publique, stream, auth, health) → template de route
  **littéral** dans les logs/captures (`"/api/calendar/subscriptions/[token]"`,
  jamais le pathname concret) ; appeler `captureServerException(..., { route })`
  uniquement pour une erreur **inattendue attrapée**. Le header `x-request-id`
  (naissance au proxy) couvre la corrélation sans access log.
- Erreur de rendu RSC/segment → ne rien inventer : c'est le `digest` Next
  (affiché par `SegmentErrorState`, capté par `onRequestError`), pas un
  `requestId`. Ne pas tenter de fabriquer un id côté client.
- Worker/job → `logServerEvent` pour l'info (`started`, `done`, `failed`) et
  `captureServerException(..., { worker })` pour les échecs inattendus. Un échec
  **attendu/récupérable** (quota 429 amont, retry planifié, skip sans clé) se
  loggue en `warn` et ne part **pas** dans GlitchTip.

**Taxonomie d'erreurs (ne pas mélanger les rails)**

- Erreur métier **attendue** (`AppError` 400/403/404/409) → réponse HTTP propre
  via `handleApiError`, message générique côté client, **aucune capture**
  GlitchTip. Jamais de classification par sous-chaîne du message : typer l'erreur
  (`instanceof`, contrainte PG exacte) comme dans `errors.ts`.
- Erreur **inattendue** (5xx, crash worker, appel externe qui lève) →
  `captureServerException` + log serveur. Le message client reste générique
  (`fallbackMessage`).
- Erreur **nouvelle** jamais vue → soit `AppError` typée (si métier), soit
  capture best-effort (si défaut). La trancher explicitement dans le PR.

**Interdictions (logs comme GlitchTip)**

- Jamais : email, cookie, header, body de requête, query string, URL brute,
  pathname concret avec segment secret, IP brute, userId brut, prompt/réponse IA,
  contenu CV/message, token (reset, calendrier, API), DSN, clé fournisseur.
- Identifiants uniquement via les helpers existants : `getHashedUserId`,
  `getHashedIp`, `toLogRoute` (template redacté). Sans `AUDIT_HASH_SECRET`, le
  champ est **omis**, jamais remplacé par la valeur brute.
- Un message d'erreur métier ne doit jamais contenir de donnée interne (SQL,
  stack, URL amont) ; il peut contenir le `requestId` de corrélation.

**Config opt-in (défaut sûr, zéro casse si non configuré)**

- Tout nouveau réglage observabilité/intégration via **env var** documentée dans
  `env.example` dès le PR (`SERVER_ACCESS_LOGS`, `SENTRY_*`, clés fournisseur…),
  jamais en dur. Préciser si restart suffit ou rebuild requis (DSN = runtime,
  source maps = build).
- Aucun nouveau secret dans le code, les tests ou les fixtures ; les tests
  tournent sans DSN/clés réelles (observabilité no-op = chemin par défaut testé).
- L'observabilité ne doit jamais changer l'issue HTTP : capture et logs sont
  best-effort, jamais de `throw` depuis un hook d'observabilité.

**Tests obligatoires**

- Wrapper/route : statut, header `x-request-id`, body d'erreur
  (`{ error, requestId }`), et une ligne `request_completed` avec route redactée
  (sauf route manuelle exclue explicitement).
- Capture : no-op quand désactivé, capture quand activé (mock), **absence de
  PII/secret** dans le payload capturé/loggé (rechercher email, token, IP brute,
  id brut dans la sortie sérialisée).
- Erreur 4xx métier : vérifier qu'elle n'est **pas** capturée.
- Refuser un PR qui ajoute une surface de capture sans test, ou un log contenant
  une valeur brute interdite.

**Vérification (avant merge)**

- `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` verts.
- Smoke si GlitchTip actif : déclencher l'erreur, retrouver l'événement avec le
  bon `requestId`, et la ligne `request_completed` dans
  `docker compose logs app | grep request_completed`.
- Doc du même PR : `docs/architecture/observability.md` si le comportement change,
  nouvel ADR si décision structurante, `env.example` si nouvelle variable,
  `SELF_HOSTING.md` si impact déploiement.

### Base de données

- Drizzle ORM pour le CRUD standard et les queries simples
- SQL brut accepté pour les requêtes complexes (CTE, LATERAL, agrégations)
- Documenter le pourquoi du SQL brut en commentaire dans le fichier
- Toujours utiliser des requêtes paramétrées (`$1`, `$2`) — jamais d'interpolation

### Dépendances et lockfile

- **Générer `package-lock.json` avec le npm de la CI** (Node 24 → npm 11). Un lock
  écrit par une version plus récente peut être refusé par `npm ci` côté CI avec
  un `Missing: … from lock file` alors que tout fonctionne en local.
- `npm ci` est la commande de référence, pas `npm install` : elle installe
  exactement le lock et échoue si `package.json` et le lock divergent. La lancer
  avant de pousser évite les échecs de CI les plus courants.
- Ne pas utiliser `npm audit fix --force` : les mises à jour majeures se font
  dans un commit dédié, avec les tests au vert.
- `npm run audit:prod` doit rester vert ; la liste d'exceptions de
  `scripts/check-audit.mjs` est vide et le reste par défaut.

### Tests

- **Vitest** : logique métier, hooks React, utilitaires serveur
- **Playwright** : flux utilisateur critiques (auth, suivi, messagerie, admin, compliance)
- Nommer les fichiers `*.test.ts` / `*.test.tsx` pour qu'ils soient automatiquement inclus
- Mocker les dépendances externes (DB, Redis, fetch) avec `vi.mock`
- Un hook qui utilise TanStack Query doit être rendu dans un
  `QueryClientProvider` (`retry: false`, `refetchOnWindowFocus: false`)
- Les hooks SSE se testent avec un `EventSource` mocké et des fake timers
  (voir `src/hooks/useEventSource.test.tsx`)
- Pas de snapshot tests

### E2E (Playwright)

- **Session** : le middleware ne vérifie que la _présence_ du cookie de session ; les specs
  reçoivent donc un `storageState` (cookie `e2e_session`, cf. `playwright.config.ts`). Les
  specs « déconnectées » le désactivent via `test.use({ storageState: emptyStorageState() })`.
- **Local (mocks, sans base)** : `npm run test:e2e`.
- **Réel (base jetable)** : `E2E_REAL_DB=1 E2E_DATABASE_URL=postgres://… npx playwright test`.
  `tests/e2e/setup/global-setup.ts` réinitialise la base, crée l'admin via `/api/setup` et
  écrit la session dans `tests/e2e/.auth/`.
- **Secrets** : ne jamais committer de cookie, token ou identifiant de session
  (`tests/e2e/.auth/` est gitignoré). Cibler une base **jetable**, jamais la prod.

### Documentation

- Toute décision structurante → un **ADR** dans `docs/adr/` (format _Contexte · Décision · Alternatives · Conséquences_).
- Garder alignés : `README.md`, `SELF_HOSTING.md`, `DOCAPI.md`, `COMPLIANCE.md` et `env.example`
  (source de vérité des variables d'environnement).
- **Ne jamais committer de secret** (cookie de session, clé API, identifiant) — voir la section E2E.

### Commits

Format : `<type>(<scope>): <description>`

| Type       | Usage                                       |
| ---------- | ------------------------------------------- |
| `feat`     | Nouvelle fonctionnalité                     |
| `fix`      | Correction de bug                           |
| `refactor` | Restructuration sans changement fonctionnel |
| `security` | Correctif de sécurité                       |
| `test`     | Ajout/modification de tests                 |
| `docs`     | Documentation                               |
| `chore`    | Maintenance, dépendances, config            |

Exemples :

```
feat(scout): add company discovery via Overpass API
fix(auth): prevent session fixation on login
refactor(api-client): migrate messages to shared HTTP client
security: hash userIds in audit logs
```

## Pull Requests

1. Créer une branche depuis `main`
2. Faire les changements en respectant les conventions ci-dessus
3. S'assurer que `npm ci` passe (et pas seulement `npm install`)
4. S'assurer que `npm run build` passe
5. S'assurer que `npm test` ne régresse pas
6. Pour les features UI, vérifier le rendu mobile et desktop
7. Squash merge sur `main`

## Signalement de bugs

Ouvrir une issue avec :

- Description du comportement attendu vs observé
- Étapes pour reproduire
- Navigateur/OS (si pertinent)
- Logs serveur si disponibles
