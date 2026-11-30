# Pages SEO métier × ville

Routes publiques :

- `/emplois` : index des familles de métiers ;
- `/emplois/[famille]` : offres de la famille (ex. `/emplois/informatique`) ;
- `/emplois/[famille]/[ville]` : offres de la famille dans une ville
  (ex. `/emplois/informatique/namur`).

## Rendu et données

Les pages sont des composants serveur (`revalidate = 3600`) qui appellent
`getJobLandingPage` :

- la famille vient de `JOB_FAMILIES` (taxonomie) ;
- la recherche utilise le même moteur que l'application (élargissement,
  voisins appris, regroupement des doublons) ;
- la ville est convertie en `LocationFilter` de type `Communes`.

`familyFromSlug` et `cityLabelFromSlug` sont purs et testés ; une famille
inconnue ou un slug de ville invalide renvoie **404**.

## Indexation

- `robots` : `noindex, follow` tant que la page a **moins de 5 offres** ;
  au-delà, indexation normale ;
- `alternates.canonical` absolu via `siteBaseUrl()` ;
- `/emplois` et chaque famille sont dans le sitemap ;
- `robots.txt` autorise `/emplois/`.

Aucune page n'est générée en masse : les villes ne sont pas pré-listées dans le
sitemap, elles existent par lien interne et ne sont indexées que si elles ont du
contenu.
