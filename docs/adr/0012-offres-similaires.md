# ADR-0012 — Offres similaires

## Contexte

Le panneau d'offre et la page publique se terminaient sans porte de sortie : après
une offre, il fallait revenir à la liste. Une recommandation « offres similaires »
est la suite naturelle d'une lecture, et le miroir contient déjà tout le nécessaire
(secteurs, région, contrat, date de publication).

## Décision

**Trois offres, calculées dans le miroir, sans personnalisation.** La similarité
combine trois signaux :

1. les **secteurs partagés** (intersection d'ensembles, signal fort) ;
2. la **même région** (signal moyen) ;
3. le **même type de contrat** (signal faible).

Les offres partageant au moins un secteur sont classées par nombre de secteurs en
commun puis par date de publication. Si l'offre n'a pas de secteur, on retombe sur
la région puis le contrat. La page publique et le panneau utilisent la même
requête ; le panneau recharge l'offre choisie, la page ouvre sa route dédiée.

Le calcul est servi par `GET /api/offers/[id]/similar` (limité en débit, cache
HTTP de 5 minutes) et par un appel serveur sur la page publique. Le bloc est une
amélioration : une erreur renvoie une liste vide et l'offre s'affiche quand même.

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

**Limites assumées** : la similarité est grossière (secteur + région + contrat) et
peut proposer des offres d'agences d'intérim très proches ; ce n'est pas un moteur
de recommandation, et cela reste dit dans la documentation plutôt que promis à
l'utilisateur. Les offres retirées du miroir ne sont pas proposées.
