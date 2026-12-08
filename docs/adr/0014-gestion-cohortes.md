# ADR-0014 — Gestion des cohortes : renommage, programme et manager

## Contexte

L'onglet **Cohortes** de l'espace coaching (`/coach?section=cohorts`) était en
lecture presque seule. Trois manques fonctionnels étaient visibles en usage
réel :

1. **Le tableau était décalé** : 7 en-têtes pour 6 cellules, la cellule
   « Programme » n'existant pas dans le corps. Tout s'affichait une colonne trop
   à gauche et la colonne « Actions » restait vide.
2. **Aucune édition** : le nom n'était écrit qu'à la création
   (`createCoachGroup`), et `program_id` n'était jamais relu par le dashboard ni
   jamais mis à jour. Pas de `PATCH /api/coach/groups/[groupId]`.
3. **Le manager était inaccessible** : `PUT .../manager` était réservé à
   `access: "admin"` et aucun écran du tableau ne déclenchait l'action ; le seul
   déclencheur vivait dans un composant orphelin.

Il n'existait pas non plus de vue détaillée d'une cohorte pour ajouter ou
retirer des membres sans passer par un menu déroulant.

## Décision

### 1. Alignement du tableau avant toute fonctionnalité

La cellule « Programme » est ajoutée, les 7 en-têtes correspondent à 7 cellules,
et les compteurs utilisent les `Badge` de la bibliothèque (comme
`AdminCohortsTable`). Le dashboard sélectionne `program_id` et joint `programs`
pour exposer `programId` / `programName` dans `CoachGroupSummary`.

### 2. `PATCH /api/coach/groups/[groupId]` limite aux champs existants

Un seul endpoint accepte `{ name?, programId? }`. Pas de migration : les deux
colonnes existent (`coach_groups.name`, `coach_groups.program_id`).
`programId: null` détache la cohorte de son programme. La garde est
`assertCanManageCoachGroup` (coach affecté à la cohorte, ou admin) : gérer sa
propre cohorte n'est pas une opération d'administration.

L'audit enregistre `group_updated` avec un avant/après (`from` / `to`) pour
conserver la trace du renommage.

Le renommage est propagé côté client dans `users[].groupNames` : sans cela, le
filtre « cohorte » de l'onglet Participants et `buildGroupedUsers` continueraient
d'afficher l'ancien nom.

### 3. Le manager est désigné par les coachs de la cohorte

`PUT .../manager` passe de `access: "admin"` à `access: "coach"`, et
`setCoachGroupManager` exige `assertCanManageCoachGroup`. L'invariant est
conservé : la cible doit **déjà** être coach/admin affectée à la cohorte, et il
n'y a toujours **qu'un seul** manager (`manager_coach_user_id` nullable).

Ce choix suit la ligne du projet : une même personne cumule les casquettes, et
imposer un admin pour transférer un rôle opérationnel crée de la friction sans
gain de sécurité — la portée reste une cohorte que l'acteur gère déjà.

### 4. Une fiche cohorte dédiée `/coach/cohorts/[id]`

Plutôt qu'un panneau latéral, la fiche est une route complète, sur le modèle de
`/coach/participants/[id]` : en-tête (nom, statut, programme, manager), KPIs,
table des participants avec retrait par ligne, liste des coachs avec badge
« Manager », et boutons d'ajout.

Elle réutilise la plomberie de dialogues existante
(`setMemberPickerGroupId`, `setCoachPickerGroupId`, `setManagerPickerGroupId`,
`setRemoveMembership`, `setRemoveCoach`, `setRemoveGroup`) : aucun nouvel état
de dialogue n'est nécessaire.

### 5. Vocabulaire « cohorte » partout

L'UI, les messages serveur et les schémas zod disent « cohorte ». Le modèle de
données et l'API restent `group` / `coach_groups` (voir ADR-0004, dont la partie
« UI toujours classe » est remplacée par la présente décision).

Le balayage couvre l'ensemble de la surface visible, pas seulement l'espace
coach : l'admin (composants renommés `AdminCohorts*`, section `#cohortes`,
libellés d'audit), la messagerie (`ConversationSidebar`, `ConversationPanel`,
dialogues, `relationLabel` serveur), le partage d'offre, l'export CSV (en-tête
« Cohorte ») et le flux ICS (« Cohortes : »). Les seuls restes volontaires sont
les messages d'erreur de l'**API externe** (`/api/external/groups/*`), qui font
partie du contrat publié documenté dans `DOCAPI.md` : ils parlent de « groupe »
technique, comme les routes.

## Alternatives écartées

- **Panneau latéral (Sheet) pour la fiche.** Plus léger, mais non partageable
  par URL et moins confortable pour une liste de membres paginée.
- **Réservé à l'admin pour le manager.** Conservé un temps ; rejeté car il
  bloque l'usage quotidien d'une équipe de coachs.
- **`description` sur la cohorte.** Utile mais impose une migration ; reporté
  faute de besoin exprimé.

## Conséquences

**Positives** : le tableau redevient lisible ; renommer et rattacher un
programme sont des opérations de premier plan, auditées ; le manager est
désignable sans passer par un admin ; la gestion des membres se fait en un
endroit, avec la même plomberie de dialogues que le reste de l'espace coaching ;
le vocabulaire est identique dans l'admin, la messagerie et les exports, donc un
même objet porte un seul nom partout.

**Négatives** : un coach affecté peut désormais changer le manager d'une cohorte
qu'il gère — c'est le compromis assumé ; `PATCH` reste volontairement limité à
`name` et `programId` (un ajout de champ passera par une nouvelle décision avec
migration) ; l'arbre legacy des cartes de classes (`CoachGroupsSection`,
`CoachGroupCard`, `CoachGroupMemberCard`, `CoachPageContent`, `CoachPageHeader`,
`CoachSummaryCards`, `CoachGroupToolbar`, `CoachPriorityBoard`) est supprimé ; le
renommage des composants admin (`AdminClasses*` → `AdminCohorts*`) et de la
section (`#classes` → `#cohortes`) casse les liens profonds externes éventuels,
sans impact sur les données.

## Vérification

`npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`. Tests ajoutés :
`updateGroupInDashboard` (renommage propagé, programme, détachement),
`updateCoachGroup` et `setCoachGroupManager` en intégration Postgres (dont le
refus d'un coach extérieur et d'une cible non affectée).
