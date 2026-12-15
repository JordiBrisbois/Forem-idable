# Dette technique suivie

Ce fichier liste ce qui est **sciemment** laissé en l'état, avec la raison et la
condition de sortie. Une dette non écrite est un oubli ; une dette écrite avec un
critère de sortie est une décision.

Règle : chaque entrée a un **impact** (ce que ça coûte aujourd'hui) et une
**sortie** (ce qui permet de la fermer). Quand la sortie est atteinte, l'entrée
disparaît du fichier en même temps que le code change.

## 1. Dérogations ESLint explicitement assumées (fermé, 4 lignes documentées)

**Constat initial.** 17 appels à `setState` synchrones dans un `useEffect`, plus
quelques thrown-away synchronisations d'état serveur vers des formulaires.

**Traité.** Les synchronisations serveur→formulaire passent par le pattern React
d'état dérivé au rendu (`AdminAiQuotasSection`, `AdminCoachingSection`), les
chargements asynchrones sont différés (`queueMicrotask` dans les sections compte
et les hooks CV), les appels réseau passent par `lib/api/client`, et les trois
règles `react-hooks/set-state-in-effect`, `react-hooks/refs` et
`react-hooks/purity` sont désormais en **`error`** dans `eslint.config.mjs`.

**Dérogations restantes (inline, justifiées) :**
- `src/components/branding/AppLogo.tsx` — `@next/next/no-img-element` : logo
  white-label fourni par `APP_LOGO_URL`, dimensions inconnues à l'avance ;
- `src/features/admin/hooks/useAdminApiKeysActions.ts` — `react-hooks/purity` :
  `Date.now()` dans un `useMemo` de compteurs d'affichage uniquement ;
- `src/features/applications/hooks/useApplicationsForms.ts` —
  `react-hooks/exhaustive-deps` : pré-remplissage one-shot du formulaire depuis
  l'URL au montage ;
- `src/app/account/page.tsx` — `react-hooks/set-state-in-effect` : deep-link
  `?section=` lu une seule fois au montage côté client (pas de lecture pendant le
  rendu SSR).

**Sortie.** Chaque dérogation disparaît si le besoin réel correspondant évolue
(logo via configuration d'image, horloge partagée pour les compteurs, formulaire
piloté par la query). Vérifié : `npm run lint` passe avec les règles en `error`.

**Tests.** `src/lib/browserStore.test.ts` (snapshot stable, écriture, événement
inter-onglets, JSON corrompu), `src/hooks/useSettings.test.tsx` et
`src/features/jobs/hooks/useSeenOffers.test.tsx` (persistance, déduplication,
relecture après montage).

## 2. Couverture des modules de données restants

**Constat.** Le harnais d'intégration Postgres existe désormais (job `postgres`,
suites `*.integration.test.ts`, fixtures partagées) et couvre les trois modules
les plus sensibles : `applicationStore`, `messaging` et `coachGroups`. Mesure du
2026-12-15 : **33,7 % de lignes / 33,1 % de statements** sur la suite unitaire
(715 tests : 628 passés sans base, 87 intégrations), seuils du cliquet dans
`vitest.config.mts` à 24,1/22,5/24,5/24,8. La couverture d'intégration est
désormais mesurée et archivée dans le job `postgres` (`COVERAGE_INTEGRATION=1`).

**Preuve que ça paye.** Ces suites ont trouvé, dès leur premier run, un vrai
défaut : `canManageCoachAssignments` comparait un `bigint` rendu en `string` par
`pg` à un `number`, donc aucun groupe n'était gérable par son manager non-admin
(archivage, suppression, affectation de coachs). L'E2E ne l'avait pas vu parce
qu'elle pilote ces écrans en administrateur. La régression est depuis couverte :
`coachGroups.integration.test.ts` vérifie le droit d'un coach affecté à gérer et
renommer sa cohorte, et `setCoachGroupManager` pour un coach non-admin. La dette
est donc **fermée** de ce côté (voir aussi [ADR-0014](adr/0014-gestion-cohortes.md)).

**Pourquoi le reste est laissé.** Les modules de données secondaires restent
couverts uniquement par l'E2E : `applications.ts`, `calendarSubscriptions.ts`,
`apiKeys.ts`, `accounts.ts`, `searchHistory.ts`, `compliance.ts`. Le volume non
couvert du projet reste majoritairement du JSX de pages, hors de portée d'un test
unitaire et déjà exercé par les parcours. Depuis le lot 3 de l'audit, le scoping
SQL et la pagination de `coach.ts` (dont `loadScopedUsers` et le constructeur de
requête) ainsi que le chargeur ciblé de `externalApi/applications.ts` sont
couverts par des tests unitaires (`coach.test.ts`, `externalApi.applications.test.ts`).

**Impact.** Une régression dans un de ces modules est attrapée par l'E2E, donc
plus tard et avec un message moins précis qu'un test d'intégration.

**Sortie.** Un fichier `*.integration.test.ts` par module restant, en réutilisant
`src/lib/server/testFixtures.ts` ; les seuils de `vitest.config.mts` se relèvent
dans le même commit. Quand un module n'a pas de logique propre à vérifier
(cascade pure, simple CRUD), la sortie est de le retirer de cette liste avec une
ligne de justification ici.

## 3. Mises à jour majeures non appliquées

| Paquet | Installé | Dernière | Pourquoi en attente |
|---|---|---|---|
| `typescript` | 5.9.3 | 7.x | **Bloqué en amont** : `typescript-eslint` (embarqué par `eslint-config-next`) refuse TS 7.0 au chargement — `npm run lint` échoue avant toute vérification. La PR #9 a été fermée pour cette raison ; à reprendre quand le support TS ≥ 7.1 arrive. |
| `@types/node` | 24.x | 26.x | Doit refléter le runtime réel de l'image (Node 24) : merger 26 laisserait TypeScript accepter des API absentes du conteneur. Bump couplé à la migration du runtime ci-dessous. |

**Sortie.** Un commit par ligne, tests au vert, et la ligne supprimée de ce
tableau. Les majeures listées ici sont ignorées par Dependabot
(`.github/dependabot.yml`) pour que la file de PR reste lisible ; les mises à
jour de sécurité ne sont pas concernées par ces `ignore`.

**Runtime Node.** L'image est épinglée à un patch LTS précis (`node:24.22.3-alpine`)
et la CI tourne sur le même major depuis #23 : un seul runtime, celui qui est
réellement déployé. Un changement de major (26 LTS depuis octobre 2026) se fait
dans son propre commit — Dockerfile + `@types/node` + `engines` + CI — avec
vérification du déploiement, jamais par un déplacement de tag. Dependabot ignore
les majeures sur cette image pour cette raison.

**`lucide-react`.** Volontairement hors de ce tableau : la 0.x est activement
publiée (0.577 aujourd'hui) et la 1.x n'apporte ni correctif ni fonctionnalité
nécessaire, pour un diff visuel à re-vérifier partout. À reconsidérer le jour où
une icône manque ou si la 0.x cesse d'être maintenue.

## 4. Contrôles natifs conservés

**Constat.** Il reste un `<input type="file">`, un `<input type="range">` et une
checkbox native hors de `src/components/ui/`.

**Pourquoi.** shadcn/ui ne fournit pas de champ fichier, le slider n'est pas
installé, et la checkbox est déjà accessible (label + `aria-label`) : un wrapper
Radix ajouterait une dépendance et un nœud DOM sans bénéfice mesurable.

**Sortie.** Uniquement si un besoin réel apparaît (thème du slider, état
indéterminé, etc.), via les primitives du registry.

## 5. E2E de partage direct désactivé (temporaire)

**Constat.** `search-workspace.spec.ts` → « shares an offer in direct message » échoue
de façon intermittente depuis l'ajout des specs de recherche réelles : sous la
charge parallèle, le corps de la boîte de dialogue est parfois vide et le test
expire à 30 s. Le déclencheur observé est un `429` sur `/api/messages/stream`
(limiteur partagé par IP), sans lien avec le partage lui-même.

**Correctif déjà appliqué.** Le flux SSE est désormais limité **par utilisateur**
(60/min au lieu de 30/min, et le client recrée un flux définitivement fermé avec
un backoff). La route `read` ne publie plus d'événement quand le pointeur de
lecture n'avance pas et exclut le lecteur, ce qui supprime la boucle
`read → publish → read` qui saturait le limiteur. Voir
[ADR-0016](adr/0016-temps-reel-et-cache-client.md).

**État actuel.** Le test est marqué `test.fixme` avec sa raison, et le parcours
(chargement des destinataires, envoi en message privé, liste vide, erreur API)
est couvert de façon déterministe par `ShareOfferDialog.test.tsx`.

**Sortie.** Réactiver le test après une campagne Playwright stable (10 exécutions
consécutives vertes) une fois le limiteur SSE confirmé en production.

## 6. Source maps GlitchTip sans token de build (assumé)

**Constat.** L’observabilité est optionnelle et peut être activée uniquement avec
le DSN runtime. Les source maps ne sont uploadées que si `SENTRY_AUTH_TOKEN`,
`SENTRY_ORG` et `SENTRY_PROJECT` sont fournis au build. Sans eux, les stack
traces restent minifiées dans GlitchTip.

**Pourquoi.** Un token de build est un secret supplémentaire, propre à chaque
application, et l’upload peut échouer sans devoir casser le déploiement. Le DSN
seul suffit pour voir les erreurs, les routes et les messages.

**Sortie.** Fournir le token au build (Coolify build args ou CI) et vérifier un
événement symbolisé. Le jour où les source maps deviennent obligatoires, le
build doit échouer explicitement si le token manque, et cette entrée disparaît.
