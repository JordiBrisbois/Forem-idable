# Scout — données, providers et fraîcheur

## Chaîne de collecte

```
ville ──► géocodage (Nominatim → Photon) ──► cache 30 j
      ──► Overpass (miroirs) ──────────────► entreprises globales
      ──► site web (scraper SSRF-safe) ─────► contacts / emails
      ──► scout_zones ──────────────────────► réutilisation 7 j
```

## APIs gratuites utilisées

| Usage | Service | Coût / clé | Limites |
|---|---|---|---|
| Géocodage principal | [Nominatim](https://nominatim.org/) | gratuit, sans clé | ~1 req/s, User-Agent obligatoire, pas d’usage massif |
| Géocodage secours | [Photon](https://photon.komoot.io/) | gratuit, sans clé | instance de démonstration, fair use |
| Entreprises / POI | [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) | gratuit | miroirs publics parfois chargés |
| Profil entreprise | [OSM API 0.6](https://wiki.openstreetmap.org/wiki/API_v0.6) | gratuit | lecture uniquement, usage raisonnable |
| Contacts | site web de l’entreprise | gratuit | scraping limité, SSRF-safe |

Le worker dépend de l’interface `providers/poi.ts` ; un adaptateur bulk (Foursquare/Overture) peut la remplacer sans toucher au worker.

Miroirs Overpass par défaut : `overpass-api.de`, `lz4`, `kumi.systems`,
`private.coffee`. Surcharge possible :

```bash
SCOUT_OVERPASS_URLS="https://overpass.kumi.systems/api/interpreter,https://overpass.private.coffee/api/interpreter"
```

## Alternatives gratuites mais non branchées

- **[Foursquare OS Places](https://opensource.foursquare.com/os-places/)** :
  dataset mondial de POI, gratuit, mais **bulk** (Parquet/S3) et non une API
  temps réel. Pertinent pour un import périodique, pas pour une recherche à la
  demande.
- **[Overture Maps](https://overturemaps.org/)** : données géospatiales ouvertes
  (dont Places), également en fichiers Parquet ; nécessite un pipeline
  d’import (DuckDB/Spark).
- **KBO/BCE Open Data** (Belgique) : registre d’entreprises en dump mensuel,
  utile pour un enrichissement légal (TVA, dénomination), pas pour les emails.
- **Geoapify / OpenCage / LocationIQ** : APIs clé-en-main avec quota gratuit,
  mais ajoutent une clé et une dépendance commerciale ; Photon couvre le besoin
  de secours sans clé.

## Cache

| Donnée | Durée | Emplacement |
|---|---|---|
| Géocodage ville | 30 jours | `scout_geocode_cache` |
| Zone complétée | 7 jours | `scout_zones`, réutilisation/clonage |
| Entreprise globale | durable | `scout_companies` |
| Contact email | 90 jours (fraîcheur) | `scout_company_contacts.scraped_at` |
| Ancien cache email | 30 jours | `company_cache` (compatibilité) |

Le cache de géocodage est **best-effort** : une table indisponible ne bloque
jamais une recherche.

## Fraîcheur et rafraîchissement

- Une entreprise est **à rafraîchir** si son profil OSM date de plus de 30 jours
  ou si son dernier contact date de plus de 90 jours (`freshness.ts`).
- L’écran **Entreprises** affiche le badge « À rafraîchir » et un bouton
  **Actualiser**.
- `POST /api/scout/companies/:id/refresh` relit l’élément OSM (node → way →
  relation), met à jour le profil global puis propage nom/adresse/téléphone/site
  aux résultats de mission liés.
- Les emails ne sont **pas** rescrapés automatiquement : l’action
  « Chercher les emails » reste explicite et rate-limitée (6/min).
- Une zone de plus de 7 jours n’est plus réutilisée : la mission relance la
  découverte, ce qui rafraîchit les entreprises via le worker.

## Temps réel

La page Scout utilise TanStack Query avec trois familles de clés :

- `["scout","jobs"]` pour l'historique ;
- `["scout","job", id]` pour le détail actif ;
- `["scout","companies", query]` pour la feuille « Entreprises partagées ».

Le bus métier pousse :

- `scout.jobs.changed` au propriétaire à la création/suppression d'une mission et
  à la fin (ou à l'échec) traitée par le worker ;
- `scout.companies.changed` à tous les utilisateurs quand un scrape d'emails ou un
  refresh OSM modifie une entreprise partagée.

La progression du job actif reste servie par le SSE dédié
(`/api/scout/jobs/:id/stream`, poll DB 1,5 s). En secours, l'historique se
refetch toutes les 15 s tant qu'une mission est `queued` ou `running`, même si le
worker est désactivé.

## Conformité et limites

- Les données OSM sont sous **ODbL** : attribution obligatoire (la carte et les
  pages l’affichent).
- Nominatim et Photon publics ne sont pas des APIs SLA : le cache et le fallback
  sont la protection principale ; pour un volume élevé, auto-héberger Nominatim
  ou contractualiser un fournisseur.
- Les emails collectés sont des données de contact professionnel ; conserver la
  source, la date et permettre la suppression reste nécessaire côté RGPD.
