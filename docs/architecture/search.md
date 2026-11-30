# Recherche par mots-clés

La recherche lit uniquement le miroir PostgreSQL `forem_offers` ; elle n'appelle
jamais ODWB. Le pipeline est volontairement séparé en quatre étapes testables.

## 1. Parsing et normalisation

`useKeywordParser` découpe la saisie en mots-clés (virgule, espace, Entrée). Le
serveur reçoit un tableau `keywords` (10 maximum) et un mode `AND`/`OR`.

`normalizeSearchText` retire les accents et la casse, côté écriture
(`search_text`) comme côté lecture : « developpeur » et « Développeur » sont la
même chaîne.

## 2. Élargissement lexical (`taxonomy.ts`)

Chaque token est cherché dans deux lexiques :

- **familles de métiers** — « informatique » active les titres et outils IT
  (développeur, data, réseau, cybersécurité, support, ERP, langages…) ;
- **rôles** — « react », « data », « support » ou « devops » restent dans leur
  rôle au lieu de tirer toute la famille.

Un token inconnu est élargi par le **lexique de voisinage** décrit plus bas. Les
mots vides (« de », « pour », « poste »…) sont ignorés. Les termes sont plafonnés
à 120 par token pour borner la requête SQL.

Une famille peut être un **parapluie** : `manuel` inclut construction, industrie,
logistique, agriculture, propreté, beauté et hôtellerie. Une seule entrée couvre
donc « manuel », « ouvrier », « artisan », « chantier », sans dupliquer les
listes.

Pour ajouter un métier :

1. ajouter une famille ou un rôle dans `JOB_FAMILIES` / `ROLE_CONCEPTS` ;
2. mettre des déclencheurs **spécifiques** (éviter « support » ou « technicien »
   seuls, qui matcheraient le commercial ou la maintenance) ;
3. ajouter les variantes de titre et les outils réellement présents dans le
   jeu de données ;
4. lancer `npm test -- src/lib/server/offers/taxonomy.test.ts` puis la suite.

## 3. Sémantique ET / OU

- un mot-clé est un **concept** ; un concept peut matcher n'importe lequel de ses
  termes élargis (OR interne) ;
- une expression à plusieurs mots (« développeur react ») exige tous ses tokens
  (AND interne), comme avant ;
- `OU` = au moins un concept, `ET` = tous les concepts.

Ainsi « informatique ET namur » exige un métier IT **et** Namur, au lieu
d'exiger les deux mots dans le même texte.

## 4. Matching SQL

Deux colonnes générées et indexées **GIN** :

- `search_vector` (`to_tsvector('french', search_text)`) sert au mot exact :
  il couvre aussi l'employeur et les lieux ;
- `role_vector` (`title || metier`) sert aux termes **élargis** : un employeur
  ou une localité ne peut donc pas faire entrer un métier hors sujet.

Chaque terme devient un `websearch_to_tsquery('french', terme)` ; le tokenizer
gère les mots courts, les accents et les formes fléchies, sans `ILIKE` par terme.

La recherche reste entièrement paramétrée : aucun terme utilisateur n'entre dans
le texte SQL. `drizzle/0017_offer_search_vector.sql` crée la colonne et l'index,
et `drizzle-kit generate` doit rester vide après toute modification du schéma.

## 5. Classement

Quand le tri est « pertinence », `ts_rank` combine :

- titre en poids A ;
- `metier` en poids B ;
- haystack complet (`search_text`) en poids C ;
- la requête `websearch_to_tsquery` est construite avec les termes élargis.

Les offres sans correspondance textuelle restent visibles si les filtres
géographiques/contrat les retiennent ; le classement ne les cache pas.

## Performances et limites

Le miroir fait ~25 000 offres ; la colonne générée et son index GIN gardent les
requêtes élargies aux alentours de 100–300 ms sur l'instance actuelle (mesuré en
production). Si le volume augmente fortement, la prochaine étape est un cache de
résultats ou un index trigram pour les fautes de frappe.
La taxonomie est volontairement statique : pas d'appel externe, pas d'embedding,
résultat déterministe et testable. Le point de vigilance est l'élargissement
trop large : chaque terme ajouté doit être un intitulé ou un outil, pas un mot
générique.
## Résultats mesurés en production (30/11/2026)

| Recherche | Avant | Après |
|---|---:|---:|
| `informatique` | 173 | 667 |
| `developpeur` | 23 | 316 |
| `data` | 24 | 137 |
| latence | ~2 000 ms (89 `ILIKE`) | 126–400 ms (GIN) |

Le tri par pertinence est le défaut d'une recherche avec mots-clés ; « Plus
récentes » reste disponible. Les résultats très proches (technicien réseaux,
programmeur industriel) peuvent encore apparaître : ils partagent le champ
lexical, et le classement les place derrière les intitulés IT explicites.
## Lexique auto-appris (voisinage)

Les familles couvrent les recherches larges ; pour les métiers qu''elles ne
connaissent pas encore, un lexique est appris **sur nos propres offres** :

- `rebuild_offer_search_neighbors()` tokenise `title + metier` de chaque offre,
  calcule les co-occurrences (PMI), garde les 10 meilleurs voisins par terme
  (minimum 3 offres en commun, score positif) ;
- le résultat vit dans `offer_search_neighbors(term, neighbor, score)` ;
- la fonction est appelée **après chaque sync** des offres, donc le lexique suit
  le jeu de données sans intervention ;
- à la recherche, seuls les tokens **sans famille curated** consultent ces
  voisins (8 maximum) : « secretaire » ajoute secrétariat, « macon » ajoute
  maçonnerie, sans élargir « informatique » avec du bruit.

Limites : un mot absent des titres/métiers (« manuel ») n''a pas de voisins et
doit passer par un parapluie curated ; le seuil de 3 offres évite les voisins
issus d''une annonce isolée.
## Doublons

Les agences republient souvent la même offre. Une colonne générée
`duplicate_key` regroupe les annonces qui partagent :

- titre nettoyé des mentions `(H/F/X)` ;
- au moins **deux mots** (un titre générique d''un mot garde son propre id) ;
- lieu, métier et type de contrat.

La recherche ne renvoie qu''une **annonce canonique** par groupe (publication la
plus récente, puis id le plus élevé), et le total compte les groupes. Le badge
« N annonces similaires » ouvre `POST /api/offers/duplicates` pour retrouver les
sources. Une clé de repli sur l''id évite de fusionner deux « Chauffeur » de deux
employeurs différents.
## Langage naturel

Au submit, `parseNaturalQuery` extrait des mots-clés les contrats
(`cdi`, `cdd`, `stage`, `alternance`, `interim`, `freelance`…) et les lieux dont
le nom correspond exactement ou par préfixe (`namur`, `liege`…). Les mots vides
(« à », « en », « pour »…) sont retirés ; les tokens inconnus restent des
mots-clés. « développeur namur cdi » devient donc : mot-clé `développeur`, lieu
Namur, contrat CDI.

Aucune correction silencieuse : le parseur ne remplace jamais un token inconnu,
il le laisse tel quel et s'appuie sur les suggestions de zéro résultat.
## Feedback de pertinence

Les utilisateurs connectés disposent d''un pouce « pertinente / non pertinente »
sur chaque ligne de résultat.

- `POST /api/offers/feedback` (session requise, 60/min par utilisateur) ;
- table `offer_search_feedback` avec **un seul avis par utilisateur et par
  offre** (`ON CONFLICT DO UPDATE`) : changer d''avis remplace l''ancien ;
- l''avis est un signal produit, jamais une entrée d''autorisation ;
- il est supprimé avec le compte (cascade) et documenté dans la politique de
  confidentialité.

Aucun classement n''est modifié automatiquement : les avis servent à analyser
la taxonomie et à décider des prochains ajustements.
## Filtres de données

En plus du contrat, du régime, du secteur et de la langue :

- **Expérience requise** : `experience_required`, normalisé depuis
  `experiencerequise` ;
- **Niveau d''études** : `education_levels text[]`, depuis `niveauxetudes` ;
- **Télétravail / hybride** : `remote boolean`, déduit du titre, du métier, du
  régime et de la description (`télétravail`, `remote`, `hybride`, `home
  office`, `travail à distance`). C''est un indicateur **estimé**, pas une
  donnée officielle.

Les facettes ne proposent que les valeurs présentes dans le miroir, avec leur
compte. La migration `0023` ajoute les colonnes et rebackfill les offres
existantes depuis le payload ; le sync suivant les met à jour normalement.

Le salaire n''est pas exposé : la source ne fournit pas de montant fiable, et un
filtre inventé serait pire qu''aucun filtre.
## Fallback flou (`pg_trgm`)

Une faute de frappe ne doit pas produire une page vide. Quand la recherche
exacte/élargie renvoie **zéro** résultat et qu''il y a des mots-clés :

1. une seconde requête utilise l''opérateur trigram `%` sur `title` et `metier` ;
2. les index GIN `gin_trgm_ops` et l''extension `pg_trgm` sont créés par la
   migration `0024` ;
3. si des résultats existent, l''API les renvoie avec `fuzzy: true` et l''UI
   affiche « Aucun résultat exact : voici des offres proches » ;
4. sinon seulement, les suggestions orthographiques de la taxonomie sont
   affichées.

Le fallback n''est **pas** appliqué aux recherches normales : il ne peut donc
pas diluer les résultats exacts. Le seuil est celui de `pg_trgm`
(`pg_trgm.similarity_threshold`, 0,3 par défaut) ; les mots de moins de trois
caractères sont ignorés.