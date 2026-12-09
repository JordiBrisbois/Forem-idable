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

La section active est un query param (`/coach?section=…`), dérivé de l’URL : les
liens de la sidebar changent de section sans remonter la page, et un rechargement
conserve la section.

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
- recherche (nom, programme, manager), filtres statut (actives / archivées /
  toutes) et programme, pagination locale ;
- colonnes Cohorte · Programme · Participants · Coachs · Manager · Statut ·
  Actions ;
- lien vers la fiche de la cohorte, export, ajout de participant/coach, copie du
  calendrier, archivage et suppression.

Les actions de gestion (modifier, archiver, supprimer, attribuer un coach,
désigner le manager) sont réservées à un admin ou à un coach affecté à la
cohorte. Une cohorte se modifie via `PATCH /api/coach/groups/[groupId]`
(`name`, `programId` ; `programId: null` détache le programme), audité en
`group_updated`.

### Fiche cohorte

`/coach/cohorts/[id]` reprend le modèle de `/coach/participants/[id]` :
- en-tête : nom, statut, programme, manager, date de création, actions ;
- KPIs : participants, coachs, candidatures, relances dues ;
- participants : table filtrable avec retrait par ligne et ajout par recherche ;
- coachs : liste avec badge « Manager », « Définir manager » et retrait.

La fiche réutilise les dialogues partagés (`CoachDialogs`, `UserPickerDialog`,
`CoachConfirmationDialog`) ; elle n’introduit aucun état de dialogue propre.

### Manager

`coach_groups.manager_coach_user_id` porte au plus un **responsable**, affiché
avec un badge « Responsable ». C’est un **libellé** : il ne débloque aucun droit
exclusif. Tout coach affecté à la cohorte peut l’archiver, la supprimer, y
ajouter ou retirer des membres et des coachs, et désigner le responsable. Voir
[ADR-0014](../adr/0014-gestion-cohortes.md) et
[ADR-0015](../adr/0015-admin-navigation-et-cohortes.md).

## Temps réel

Les écrans coach lisent `GET /api/coach/dashboard` via TanStack Query (clé
`["dashboard"]`). `RealtimeProvider` invalide cette clé sur l'événement
`dashboard.changed` : la vue d'ensemble, les participants, les cohortes, la fiche
participant et le calendrier se rafraîchissent **sans F5**.

- une affectation faite par un autre coach ajoute la cohorte/le membre ;
- un entretien planifié par l'élève met à jour « Entretiens proches » et le
  calendrier ;
- une note, une étape ou un objectif modifié par un autre coach met à jour la
  fiche et les KPI.

Les réglages d'instance (vocabulaire, programmes, étapes) sont invalidés par
`coaching.settings.changed` ; les hooks `useCoachingVocabulary` et
`useCoachingPrograms` refetchent, sans reconstruire la page. Le changement de
`?section=` ne remonte pas le composant, mais n'est plus nécessaire pour voir des
données fraîches.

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
