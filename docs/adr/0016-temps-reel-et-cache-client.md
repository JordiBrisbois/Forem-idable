# ADR-0016 — Temps réel et cache client

## Contexte

Les pages `/coach`, `/admin`, `/applications` et `/scout` sont des composants
client qui chargeaient leurs données **une fois au montage**, puis mutaient un
état local. Toute modification faite par un autre utilisateur — une affectation à
une cohorte, une candidature, un entretien planifié, un changement d'étape, un
réglage admin — restait invisible jusqu'à un rechargement complet du navigateur
(F5). Le changement d'onglet (`?section=`) ne remontait même pas le composant.

Le seul temps réel existant était la messagerie (`/api/messages/stream`), avec un
bus pub/sub Redis optionnel, et le flux de progression Scout.

## Décision

### 1. TanStack Query comme couche de données client

`@tanstack/react-query` porte le cache, le dédoublonnage, le refetch au focus et
à la reconnexion. Les hooks existants gardent leur API (`dashboard`,
`setDashboard`, `loadDashboard`, …) : `useState` est remplacé par `useQuery` +
`queryClient.setQueryData`, donc les mises à jour optimistes déjà écrites ne
changent pas. Les clés sont centralisées dans `src/lib/queryKeys.ts` — un
producteur et un consommateur qui ne partagent pas le même préfixe ne
s'invalident jamais.

### 2. Un second flux SSE pour les événements métier

`GET /api/realtime/stream` pousse un `RealtimeEvent` par mutation. Il réutilise le
contrat SSE existant (Node runtime, `ReadableStream`, heartbeat 25 s,
`Cache-Control: no-transform`, `X-Accel-Buffering: no`) et le même modèle
d'authentification que `/api/messages/stream`.

`RealtimeProvider`, monté une fois dans le layout authentifié, ouvre ce flux et
traduit chaque événement en `invalidateQueries` (debounce 400 ms) ou en
`router.refresh()` pour les pages serveur. Au **reconnect**, il invalide les clés
socle pour rattraper les événements manqués : le bus ne rejoue rien.

### 3. Un bus générique, Redis optionnel

`createUserEventBus` (`src/lib/server/userEventBus.ts`) factorise le registre en
mémoire, le publisher/subscriber Redis et le comptage d'abonnements. Le bus
messagerie l'utilise avec le canal `messages:user:{id}` (comportement et tests
inchangés) ; le bus métier utilise `realtime:user:{id}`. Sans `REDIS_URL`, le
repli est le processus local ; avec Redis, le fan-out multi-instance fonctionne
sans changer les appelants.

### 4. Publier dans le domaine, après le commit

Les notifications sont appelées depuis les fonctions domaine
(`coachGroups.ts`, `coachApplications.ts`, `applications.ts`,
`coaching/settings.ts`, conformité, clés API, scout), pas depuis les routes.
Ainsi les écritures de l'API externe (`/api/v1`, `/api/external`) déclenchent les
mêmes événements. Règle : **après le commit**, en `void notify…()`, et la
publication est best-effort — une panne de bus ne doit jamais faire échouer une
mutation.

### 5. Périmètre conservé : les inscrits restent scopés par cohorte

Un compte créé par inscription publique n'apparaît chez un coach qu'une fois
affecté à une de ses cohortes. Le temps réel notifie les admins à l'inscription,
et les coachs au moment de l'affectation ; le périmètre lui-même n'est pas
élargi.

### 6. Correctifs messagerie livrés au passage

- la route `read` ne publie que si le pointeur de lecture avance, et jamais au
  lecteur : fin de la boucle `read → publish → read` ;
- `useEventSource` recrée un flux définitivement fermé (429, 403) avec backoff,
  et resynchronise à la reconnexion ;
- un élève sans conversation reçoit quand même le flux ;
- l'ajout/retrait d'un membre de cohorte notifie la conversation du groupe ;
- la fermeture d'un DM publie `conversation.closed` ;
- un coach et un admin peuvent se message directement sans cohorte commune.

## Alternatives écartées

- **WebSocket / Socket.IO** : aucun serveur custom dans le déploiement
  (`node server.js` généré par Next), donc pas de point d'accroche `upgrade`.
  SSE + Redis couvre le besoin.
- **Polling toutes les N secondes** : plus simple, mais refetch du dashboard
  complet (jusqu'à 500 utilisateurs) en continu et latence fixe.
- **Migrer chaque page vers des Server Components** : règle le premier chargement,
  pas la propagation entre deux utilisateurs connectés.
- **Un seul flux fourre-tout messages + métier** : possible, mais aurait imposé
  de refondre le handler de messagerie en même temps que l'ajout du bus. Deux
  flux restent sous la limite de connexions d'un navigateur.

## Conséquences

**Positives** : une affectation, une candidature, un entretien, un rôle ou un
réglage apparaît sans F5 ; un seul endroit décide de l'invalidation
(`queryKeys`) ; le bus mémoire suffit en mono-instance et Redis reste optionnel ;
les écritures externes sont couvertes sans code dédié.

**Négatives** : deux connexions SSE au plus par onglet ; l'invalidation du
dashboard reste un refetch complet (debouncé) ; Redis devient nécessaire si
plusieurs instances sont un jour déployées ; la publication doit être appelée
après le commit, ce qui est une convention à respecter dans chaque nouvelle
mutation.

## Vérification

`npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`.

Tests ajoutés : `realtime.test.ts` (livraison par utilisateur),
`useEventSource.test.tsx` (reconnexion après fermeture, parsing),
`messaging.test.ts` (lecture déjà à jour → pas de changement, progression →
changement), `useApplications.test.tsx` et
`AdminAiQuotasSection.test.tsx` (wrapper QueryClient), `messageEvents.test.ts`
(contrat du bus conservé).

Recette manuelle : deux navigateurs coach A / coach B, affectation de cohorte,
entretien planifié par l'élève, promotion de rôle par un admin, vocabulaire
coaching, DM admin ↔ coach, mission Scout terminée en arrière-plan.
