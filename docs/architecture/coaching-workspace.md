# Espace coaching — refonte

## Objectif

Une instance par ASBL, avec un vocabulaire, des programmes, des cohortes et des
exports adaptés à l’accompagnement.

## Navigation

- Vue d’ensemble
- Participants
- Cohortes
- Messages
- Calendrier
- Exports

Le coach peut filtrer les participants par cohorte et étape, ouvrir une fiche
complète et retrouver les priorités du jour.

## Participants

`CoachParticipantsTable` remplace les cartes :
- recherche ;
- filtre cohorte ;
- filtre étape ;
- pagination ;
- ouverture de la fiche existante.

## Cohortes

`CoachCohortsTable` expose :
- participants, coachs, manager, statut ;
- export ;
- ajout de participant/coach ;
- copie du calendrier ;
- archivage et suppression.

## Exports

`/api/coach/exports` génère :
- XLSX multi-feuilles : Synthèse, Participants, Candidatures, Suivi ;
- CSV UTF-8.

Les filtres d’export reprennent le périmètre de la cohorte. Les notes privées
sont exclues. Chaque export est audité.

## API v1

- `GET /api/v1/cohorts`
- `GET /api/v1/participants`
- `GET /api/v1/exports`
- `GET /api/v1/openapi.json`

Authentification par clé API Bearer ; les mêmes règles de périmètre coach/admin
s’appliquent.

## Paramètres d’instance

`/admin` → section **Coaching** :
- nom, langue, fuseau ;
- vocabulaire participant / coach / cohorte / programme ;
- programmes (création, archivage).

Les paramètres sont stockés dans `instance_settings` et les programmes dans
`programs`.

## Migration

`0031_coaching_workspace.sql` ajoute `instance_settings`, `programs` et
`coach_groups.program_id`, avec des valeurs par défaut.
