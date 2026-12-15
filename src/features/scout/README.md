# Scout

Page de prospection géographique : à partir d'une ville, le Scout découvre les
entreprises autour d'une zone (OpenStreetMap/Overpass), peut enrichir leurs
contacts depuis leur site web, et partage les entreprises déjà explorées entre
utilisateurs.

## Architecture

`src/app/scout/page.tsx` est un composant client (`"use client"`). Il rend l'état
de `useScoutPageState` et ouvre les panneaux :

- `ScoutForm` : ville, rayon, catégories, scraping optionnel ;
- `ScoutProgressPanel` : progression d'une mission en cours ;
- `ScoutResultsTable` : résultats desktop/mobile, actions « postuler » et
  « chercher les emails » ;
- `ScoutResultsMap` : carte Leaflet chargée en `dynamic(..., { ssr: false })` ;
- `ScoutJobHistoryDrawer` : historique des missions, reprise et suppression ;
- `SharedCompaniesSheet` : entreprises partagées et badge « À rafraîchir ».

## Données et temps réel

`useScoutPageState` (`src/features/scout/hooks/useScoutPageState.ts`) utilise
TanStack Query :

| Clé                            | Source                     |
| ------------------------------ | -------------------------- |
| `["scout","jobs"]`             | `GET /api/scout/jobs`      |
| `["scout","job", id]`          | `GET /api/scout/jobs/:id`  |
| `["scout","companies", query]` | `GET /api/scout/companies` |

- La mission active ouvre le SSE dédié `GET /api/scout/jobs/:id/stream` (le
  serveur relit la ligne `scout_jobs` toutes les 1,5 s).
- Le bus métier pousse `scout.jobs.changed` au propriétaire (création,
  suppression, fin ou échec du worker) et `scout.companies.changed` à tous les
  utilisateurs (scrape d'emails, refresh OSM).
- L'historique se refetch toutes les 15 s tant qu'une mission est `queued` ou
  `running`, en secours si le worker est désactivé.

## API utilisées

- `POST /api/scout/jobs` : géocodage, réutilisation de zone, création de mission ;
- `GET /api/scout/jobs` / `GET /api/scout/jobs/:id` : historique et détail ;
- `DELETE /api/scout/jobs/:id` : suppression ;
- `GET /api/scout/jobs/:id/stream` : progression SSE ;
- `GET /api/scout/companies` : entreprises partagées ;
- `POST /api/scout/companies/:id/scrape` : recherche d'emails ;
- `POST /api/scout/companies/:id/refresh` : relecture du profil OSM ;
- `GET /api/scout/autocomplete` : suggestions de villes (Nominatim).

Le worker vit dans `src/lib/server/scoutWorker.ts` ; il n'écrit que pour les
missions `queued` et ne bloque jamais la page. Voir
[`docs/architecture/scout-data.md`](../../../docs/architecture/scout-data.md)
pour les providers, caches et règles de fraîcheur.

## UX

- **Mobile** : une colonne, formulaire dans un `Dialog`, résultats en cartes,
  historique dans un `Drawer`, carte dans un onglet.
- **Desktop** : formulaire en haut, résultats en tableau, carte dans l'onglet
  « Carte », historique dans le drawer.
- Le `?mission=<id>` de l'URL reprend une mission après rechargement.
- Les actions destructives (suppression) passent par le drawer et ne suppriment
  que les missions du propriétaire.

## Tests

- `src/features/scout/utils/estimate.test.ts` et `exportResults.test.ts` ;
- `src/lib/server/scoutScraper.test.ts`, `scoutJobView.test.ts`,
  `scout/freshness.test.ts` ;
- `tests/e2e/scout-page.spec.ts` : accès, structure du formulaire, layouts
  desktop/mobile ;
- suites d'intégration `scoutCompanies`, `scoutZones`, `geocodeCache` quand
  `RUN_DB_INTEGRATION=1`.

```bash
npx vitest run src/features/scout src/lib/server/scout
npx playwright test tests/e2e/scout-page.spec.ts
```
