# ADR-0012 — Offres similaires

## Contexte

Le panneau d'offre et la page publique se terminaient sans porte de sortie : après
une offre, il fallait revenir à la liste. Une recommandation « offres similaires »
est la suite naturelle d'une lecture, et le miroir contient déjà tout le nécessaire
(secteurs, région, contrat, date de publication).

## Décision

**Trois offres, calculées dans le miroir, sans personnalisation.** Le signal
principal est **le titre et le métier**, pas le secteur : un secteur comme
« activités liées à l''emploi » couvre des milliers d''offres sans rapport, et le
premier version de l''algorithme renvoyait les mêmes trois offres à tout le monde.

Le score est une heuristique explicite, testée unitairement :

1. **titre** : tokens normalisés (accents, `H/F/X` et mots vides retirés, racine de
   six caractères pour rapprocher « cuisinier » et « cuisine ») ;
2. **métier** : mêmes tokens, plus un bonus si le libellé est identique ;
3. **secteurs partagés** : renfort à partir de deux secteurs communs, jamais un
   signal suffisant seul ;
4. **province, contrat, préfixe postal** : départage à pertinence égale.

En dessous d''un seuil de pertinence, la fonction **ne renvoie rien** : mieux vaut
pas de bloc que trois offres hors sujet. Un titre d''un seul mot (« Cuisinier »)
exige un renfort — métier proche, deux tokens partagés ou deux secteurs communs —
sinon « Monteur de cuisines » passerait pour un cuisinier. Le SQL ne fait que présélectionner un
pool de 120 offres récentes (même métier, secteurs communs ou même province) ;
le classement se fait en TypeScript, avec les poids visibles dans
`src/lib/server/offers/similarity.ts`.

La page publique et le panneau utilisent la même requête ; le panneau recharge
l'offre choisie, la page ouvre sa route dédiée. Le calcul est servi par
`GET /api/offers/[id]/similar` (débit limité, cache HTTP de 5 minutes) et par un
appel serveur sur la page publique. Le bloc est une amélioration : une erreur
renvoie une liste vide et l'offre s'affiche quand même.
## Alternatives écartées

- **Recommandation personnalisée** (historique de clics, candidatures) : données
  personnelles, pas de base statistique suffisante, et hors du périmètre d'un
  observatoire public.
- **Similarité plein texte** : plus coûteuse, moins prévisible, et redondante avec
  les secteurs déjà normalisés du jeu de données.
- **Appel à un service externe** : aucune valeur ajoutée, latence et dépendance en
  plus.

## Conséquences

**Positives** : navigation continue, zéro donnée personnelle, aucun appel upstream,
comportement identique sur la page et dans le panneau.

**Limites assumées** : la similarité reste lexicale, sans compréhension du sens ;
un métier Forem très générique peut rapprocher des intitulés différents, et une
offre sans titre exploitable ne reçoit aucune suggestion. Ce n'est pas un moteur
de recommandation personnalisé, et les offres retirées du miroir ne sont pas
proposées.
