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

### Phase 2 — entreprises partagées (fait)

- tables `scout_companies`, `scout_company_contacts`, `scout_mission_companies` ;
- migration/backfill depuis `company_cache` et `scout_results` ;
- worker : upsert par OSM id, contacts dédupliqués, lien mission ;
- badge « Partagé » quand un email vient du cache d’une exploration précédente ;
- déduplication par domaine best-effort (index non unique pour ne pas bloquer un import).
L’écran **Entreprises** (recherche nom/ville, emails, site, missions) est ajouté.

### Phase 3 — couverture géographique (fait au niveau zone)

- `scout_zones` mémorise les zones complétées (centre, rayon, catégories, scraping) ;
- une création de mission vérifie une zone récente couvrante (rayon ≥ demandé,
  catégories incluses, scraping compatible) et **clone les résultats** sans
  Overpass ;
- la réponse porte `reused: true` et l’UI affiche « Zone déjà couverte » ;
- migration/backfill plus test d’intégration du clone et du refus si scraping
  demandé sur une zone non scrapée.
Évolution optionnelle : découpage en cellules fines pour les chevauchements partiels.

### Phase 4 — carte (fait)

- onglet Liste/Carte dans les résultats ;
- Leaflet + tuiles OSM, cercle de zone, marqueurs et popup ;
- la liste reste la vue principale ; la carte est chargée à la demande.

### Phase 5 — enrichissement (fait à l’unité)

- `POST /api/scout/companies/:id/scrape` enrichit une entreprise à la demande ;
- rate limit 6/min, scraper SSRF-safe, contacts ajoutés à l’entreprise globale
  et aux résultats liés ;
- bouton « Chercher les emails » dans les détails d’un résultat sans email.
Évolution optionnelle : sélection multiple et file de scraping dédiée.
## Données, providers et fraîcheur

Voir [`docs/architecture/scout-data.md`](../architecture/scout-data.md) :

- Nominatim principal + Photon en secours, cache géocodage 30 jours ;
- miroirs Overpass configurables ;
- entreprises globales et contacts partagés ;
- fraîcheur 30 j (profil) / 90 j (contacts), badge et actualisation OSM ;
- zones réutilisables 7 jours ;
- alternatives bulk documentées (Foursquare OS Places, Overture, KBO/BCE).