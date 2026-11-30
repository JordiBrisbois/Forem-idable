# Roadmap produit — recherche et rétention

Objectif : transformer la recherche actuelle (déjà élargie par lexique) en une
expérience de job board complète, sans monolithe et sans dépendance externe.

## Principes

- une brique = un module + ses tests ;
- aucune fonctionnalité n'appelle un service payant au runtime ;
- toute suggestion d'élargissement est explicable et désactivable ;
- les pages publiques ne sont indexables que si elles ont du contenu réel.

## Phase 1 — Qualité de recherche

### 1a. Recherches associées (fait)

Après une recherche, afficher les rôles/familles proches avec un clic pour
élargir. Backend : `relatedConceptsForKeywords` dans la taxonomie, exposé par
`/api/offers/related`. UI : `RelatedSearches`, sous la barre de résultats.

Critères : ≤ 6 suggestions, pas de doublon avec les mots déjà saisis, clic =
nouvelle recherche, aucune requête DB supplémentaire.

### 1b. Zéro résultat utile (fait)

Quand `total === 0` : suggestions orthographiques issues de la taxonomie et
boutons pour retirer les filtres un par un. Le message ne doit jamais être une
impasse.

Critères : suggestions à distance ≤ 2, boutons lieu/contrat/mots-clés, testé.

### 1c. Regroupement des doublons (fait)

- clé `duplicate_key` générée (titre normalisé + lieu + contrat) ;
- une seule annonce canonique par groupe dans les résultats ;
- badge « N annonces similaires » + dialogue des sources ;
- migration, index, tests d'intégration.

Risque : regroupement trop agressif ; seuil à valider sur un échantillon.

## Phase 2 — Compréhension de la requête (fait)

- **Langage naturel** : « développeur à Namur en CDI » → mots-clés, lieu,
  contrat, régime. Parseur pur, testé, sans LLM.
- **Fautes de frappe** : `pg_trgm` ou distance de Levenshtein sur le lexique,
  suggestions au submit, jamais de correction silencieuse.

## Phase 3 — Acquisition SEO (fait)

- routes `/emplois/[famille]` et `/emplois/[famille]/[ville]` ;
- contenu réel (nombre d'offres, métiers proches, offres récentes) ;
- `noindex` sous un seuil d'offres, canonical, sitemap ;
- pas de pages vides ni de duplication de titres.

## Phase 4 — Boucle de pertinence (fait)

- table `offer_search_feedback` (requête, offre, verdict, date) ;
- pouces « pertinent / pas pertinent » sur les résultats connectés ;
- rapport agrégé pour ajuster la taxonomie, sans données personnelles.

## Phase 5 — Tableau de bord candidat (fait)

- carte « À faire maintenant » : relances dues, entretiens proches, candidatures
  sans mouvement, offres probablement expirées ;
- réutilise `applications` et les dates existantes, pas de nouveau statut.

## Phase 6 — Filtres de données (fait)

- télétravail / hybride, salaire estimé, langue, expérience ;
- extraction depuis titre/description, toujours affichée comme estimée ;
- filtre serveur + facettes, avec fallback si la donnée manque.

## Ordre d'exécution

1a → 1b → 1c → 2 → 3 → 4 → 5 → 6.

Chaque phase est un lot déployable, avec `npm test`, `npm run build`, CI et une
vérification en production.
