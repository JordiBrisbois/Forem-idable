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

Un token inconnu n'est pas élargi : le comportement reste exact. Les mots vides
(« de », « pour », « poste »…) sont ignorés. Les termes sont plafonnés à 120 par
token pour borner la requête SQL.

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

Dans `filters.ts` :

- termes de 4 caractères et plus, sans espace : `ILIKE '%terme%'` paramétré ;
- termes courts ou ponctués (`qa`, `bi`, `c#`, `.net`) : regex PostgreSQL
  `~* '\mterme\M'` pour éviter « bi » dans « bibliothèque » ;
- les expressions avec espace restent en `ILIKE`.

Tous les termes passent par `escapeLikePattern` ou `escapeRegex` et sont liés en
paramètres : aucune entrée utilisateur n'entre dans le texte SQL.

## 5. Classement

Quand le tri est « pertinence », `ts_rank` combine :

- titre en poids A ;
- `metier` en poids B ;
- haystack complet (`search_text`) en poids C ;
- la requête `websearch_to_tsquery` est construite avec les termes élargis.

Les offres sans correspondance textuelle restent visibles si les filtres
géographiques/contrat les retiennent ; le classement ne les cache pas.

## Performances et limites

Le miroir fait ~25 000 offres ; les `ILIKE` scannent cette table et restent
acceptables à cette taille. Si le volume augmente, la prochaine étape est une
colonne `search_vector` générée + index GIN, puis un `@@` sur la requête élargie.
La taxonomie est volontairement statique : pas d'appel externe, pas d'embedding,
résultat déterministe et testable. Le point de vigilance est l'élargissement
trop large : chaque terme ajouté doit être un intitulé ou un outil, pas un mot
générique.
