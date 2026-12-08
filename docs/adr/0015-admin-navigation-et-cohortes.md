# ADR-0015 — Espace admin : navigation, supervision des cohortes et « responsable »

## Contexte

L'espace `/admin` accumulait quatre problèmes visibles en usage réel :

1. **Sections adressées par ancre (`/admin#audit`)** alors que la page écoutait
   `hashchange`. Or Next.js navigue en `pushState`, qui ne déclenche pas
   `hashchange` : cliquer une entrée de la sidebar ne changeait rien. Seul
   l'onglet interne fonctionnait (il passait par l'état React).
2. **Deux sources pour créer une cohorte** : `POST /api/coach/groups` depuis
   l'admin (`AdminCohortsSection`) et depuis `/coach`. Le même objet, deux
   endroits, deux jeux de dialogues à maintenir.
3. **Un « manager » au droit invisible** : être manager d'une cohorte était la
   seule façon, pour un coach non-admin, d'archiver ou supprimer la cohorte et
   d'assigner des coachs. Rien dans l'interface ne l'expliquait, et cela bloquait
   une équipe de coachs derrière un rôle arbitraire.
4. **Densité et formulaires** : formulaires tassés (`div` + `Label` au lieu de
   `Field`/`FieldGroup`), un littéral `\n\n` affiché entre deux sections, et des
   tableaux en lecture seule sans détail.

## Décision

### 1. Sections adressées par query param

`/admin?section=audit`, exactement comme `/coach?section=…`. La section est
**dérivée de l'URL** (`useSearchParams`), pas recopiée dans un état. La sidebar
pointe sur ces URL, donc un clic change de section, un rechargement la conserve,
et chaque section est partageable. Les anciens liens `#` sont réécrits une fois
au chargement.

### 2. Les cohortes se gèrent dans `/coach`, l'admin supervise

Écrire une cohorte n'a qu'un endroit : l'espace coaching
(`/coach?section=cohorts` et `/coach/cohorts/[id]`). L'admin garde une vue de
**supervision en lecture seule** (recherche, programme, statut, responsable,
membres) avec un lien direct vers la fiche de gestion. Le CRUD admin en doublon
(`useAdminCohorts`, `AdminCohortCreateDialog`, `AdminCohortMemberDialog`,
`AdminCohortConfirmDialogs`, `AdminCohortDetailDialog`) est supprimé.

Motif : un admin possède les droits coach (l'admin est un sur-ensemble du coach
dans `src/lib/authz.ts`), il peut donc créer une cohorte depuis `/coach`. Un
second chemin d'écriture n'apportait qu'une double maintenance et une question
sans réponse (« où est la vérité ? »).

### 3. « Responsable » est un libellé, pas un droit

`coach_groups.manager_coach_user_id` porte **au plus un** responsable, affiché
avec un badge. Il ne débloque **aucun** droit exclusif :
`canManageCoachAssignments` délègue désormais à `canManageCoachGroup` — tout
coach affecté à la cohorte peut archiver, supprimer, ajouter ou retirer un coach,
comme il pouvait déjà y ajouter des membres. L'invariant conservé : la cible d'une
désignation doit déjà être coach affecté à la cohorte.

Les requêtes de messagerie qui mentionnent `manager_coach_user_id` utilisent des
`UNION` avec `coach_group_coaches` : le responsable n'y a jamais eu de droit que
ses pairs n'avaient pas, ces clauses sont donc seulement redondantes (laissées
en place, sans effet).

### 4. Lignes cliquables et `SheetPanel`

Les tableaux Utilisateurs, Cohortes (supervision) et Coachs ouvrent un
`SheetPanel` (panneau latéral shadcn, la primitive maison de
`src/components/ui/sheet-panel.tsx`) : détail, cohortes liées, actions. Un même
geste (clic sur une ligne) remplace l'empilement de menus et de dialogues. Les
formulaires courts (créer, renommer) restent en `Dialog`.

### 5. Formulaires et densité

`Field`/`FieldGroup` partout dans les formulaires admin (espacement `gap-6`), états
vides explicites (`Empty`), cartes KPI compactées. Le littéral `\n\n` est corrigé.

## Alternatives écartées

- **Routes imbriquées (`/admin/utilisateurs`)** : plus profondes, mais dupliquent
  le chargement du dashboard sur chaque route pour un gain limité.
- **Corriger seulement `hashchange`** : répare la sidebar sans rendre les sections
  partageables ni aligner sur `/coach`.
- **Garder le CRUD admin des cohortes** : deux composants identiques à maintenir,
  et deux chemins d'écriture concurrents.
- **Supprimer complètement le manager** : la colonne reste utile comme libellé
  d'équipe (qui contacter), à coût nul maintenant qu'elle ne porte pas de droit.

## Conséquences

**Positives** : la sidebar fonctionne ; une seule source d'écriture par entité ;
un rôle qui n'était plus justifié disparaît sans perdre l'information « qui est
responsable » ; les sections sont partageables et survivent à un rechargement ;
un seul geste (clic sur une ligne) remplace plusieurs menus.

**Négatives** : élargissement de droits assumé (tout coach affecté gère sa
cohorte) ; les liens externes `/admin#section` sont réécrits en `?section=` ;
`AdminCohortsSection` perd la création et les actions de membres (lien vers
`/coach` à la place).

## Vérification

`npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`.
Tests : `app-shell.config.test.ts` (URLs `?section=` admin, surbrillance) ;
`coachGroups.integration.test.ts` (tout coach affecté gère, un coach extérieur
non). Manuel : navigation sidebar, rechargement d'une section, édition des étapes
du parcours (auparavant en 400 « Étapes invalides »), ouverture des sheets, et
gestion d'une cohorte par un coach non-admin.
