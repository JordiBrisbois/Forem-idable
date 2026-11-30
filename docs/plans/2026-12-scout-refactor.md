# Refactor Scout

## Diagnostic de départ

- tableau coincé dans une colonne de 420–800 px à cause de la sidebar historique ;
- historique de recherches personnelles, alors que l’objet utile est une **zone** ;
- `company_cache` partagé par OSM id mais invisible dans l’UI ;
- worker séquentiel avec pauses de 3 s et scraping bloquant ;
- mission perdue au reload, pas d’estimation ;
- formulaire complet affiché en permanence.

## Cible

- page pleine largeur, formulaire dans un dialogue « Nouvelle mission » ;
- résultats pleine largeur, cartes mobiles ;
- historique = **missions**, dans un drawer ;
- mission reprise après reload via `?mission=`, progression SSE ;
- estimation avant lancement ;
- ensuite : entreprises globales partagées, couverture géographique, carte,
  enrichissement email en file séparée.

## Statut

### Phase 0 — layout et quick wins (fait)

- suppression de la sidebar historique ;
- dialogue de création ;
- résultats pleine largeur ;
- estimation durée + nombre de secteurs ;
- E2E adapté.

### Phase 1 — missions reprises (fait)

- `?mission=` dans l’URL ;
- reprise du stream SSE au chargement ;
- progression initialisée depuis `completedSteps`/`totalSteps` ;
- fermeture propre du stream au changement de mission/suppression.

### Phase 2 — entreprises partagées (cœur fait)

- tables `scout_companies`, `scout_company_contacts`, `scout_mission_companies` ;
- migration/backfill depuis `company_cache` et `scout_results` ;
- worker : upsert par OSM id, contacts dédupliqués, lien mission ;
- badge « Partagé » quand un email vient du cache d''une exploration précédente ;
- déduplication par domaine best-effort (index non unique pour ne pas bloquer un import).
Reste : un écran de navigation des entreprises partagées et la couverture géographique.

### Phase 3 — couverture géographique (cœur fait)

- `scout_zones` mémorise les zones complétées (centre, rayon, catégories, scraping) ;
- une création de mission vérifie une zone récente couvrante (rayon ≥ demandé,
  catégories incluses, scraping compatible) et **clone les résultats** sans
  Overpass ;
- la réponse porte `reused: true` et l’UI affiche « Zone déjà couverte » ;
- migration/backfill plus test d’intégration du clone et du refus si scraping
  demandé sur une zone non scrapée.
Reste : découpage en cellules fines pour réutiliser les zones partiellement
chevauchantes.

### Phase 4 — carte (à faire)

- MapLibre/Leaflet, clusters, synchronisation liste ↔ carte.

### Phase 5 — enrichissement (à faire)

- scraping email en file séparée, sélection multiple, statut par entreprise.
