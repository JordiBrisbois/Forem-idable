# ADR-0011 — Page statistiques des offres

## Contexte

Le miroir contient ~24 000 offres avec contrat, régime, région, secteur, langues,
commune, coordonnées, dates et employeur. Ces données permettent un observatoire
utile aux visiteurs (« combien d'offres, dans quoi, où, avec quelles langues »)
sans sortir du périmètre RGPD, puisqu'il ne s'agit que d'agrégats.

Deux contraintes : la page ne doit pas scanner 24 000 lignes à chaque visite, et
elle ne doit pas laisser croire qu'elle décrit tout le marché belge.

## Décision

**Des instantanés quotidiens précalculés.** Une table
`forem_offer_stats_daily` stocke, par jour, les compteurs et les répartitions
(contrat, régime, région, secteur, langue, commune, employeurs, langues par
région, offres qui expirent). Elle est écrite **à la fin de chaque
synchronisation** et peut être recalculée par un administrateur.

**Deux pages, deux publics.**

- `/stats` : page publique, rendue côté serveur, qui lit le dernier instantané et
  l'historique. Elle ne contient aucune donnée personnelle, et rappelle sa source,
  sa licence et ses limites.
- `/admin/stats` : compteurs de **qualité** calculés en direct (coordonnées
  manquantes, employeur absent, offres périmées, couverture du cache de détail),
  état de synchronisation et bouton de recalcul.

**Historique honnête.** Les jours passés sont remplis avec ce que le miroir sait
encore : offres publiées ce jour-là et offres vues pour la première fois. Le
total d'offres n'est **pas** rétro-computé (les offres retirées sont élaguées),
donc il reste `null` pour les jours antérieurs et n'est affiché que pour le jour
courant.

**Cache.** Les agrégats sont déjà précalculés : deux petites lectures par page.
Un cache mémoire de 60 s (`getOfferStatsCached`) évite de les répéter, et
`refreshOfferStats` l'invalide pour qu'un recalcul admin soit visible
immédiatement. Redis n'est pas utilisé ici : sur une instance unique il
ajouterait une invalidation à gérer pour un gain nul, les données étant déjà
toutes prêtes en base. Il reste utilisé là où il apporte quelque chose (rate
limiting, messagerie).

**Graphiques.** Recharts est ajouté via le composant `chart` de shadcn
(`ChartContainer`, tooltip et légende thémés par variables CSS). Les graphiques
sont isolés dans des composants clients, la page reste un composant serveur.

## Alternatives écartées

- **Requêtes live à chaque visite** : correct sur 24 000 lignes, mais inutilement
  répété et impossible à historiser.
- **Vue matérialisée uniquement** : donne l'état courant, pas les séries
  temporelles. Les instantanés couvrent les deux besoins en quelques centaines de
  kilo-octets par an.
- **Statistiques de candidatures** : données personnelles, hors périmètre public.

## Conséquences

**Positives** : page rapide et bon marché, séries exploitables, aucune donnée
personnelle, limites explicites, et un tableau de bord admin qui rend visibles
les trous du miroir.

**Négatives / assumées** : couverture limitée aux offres Forem (intérim
surreprésenté), pas de salaire ni de demande, et un historique qui démarre à la
mise en place du miroir. Le total du jour dépend du dernier instantané : si la
synchronisation échoue, la page continue d'afficher le précédent avec sa date de
calcul.
