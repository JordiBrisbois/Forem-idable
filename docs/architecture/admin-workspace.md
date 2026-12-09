# Espace admin

## Structure

`/admin` est un espace de travail en sections. La section active est un **query
param** (`?section=…`), comme `/coach`, donc un clic dans la sidebar change de
section, un rechargement la conserve et chaque section est partageable par URL.
Les anciens liens `#section` sont réécrits une fois au chargement.

- Vue d’ensemble (`/admin`)
- Coaching (`?section=coaching`)
- Utilisateurs (`?section=utilisateurs`)
- Cohortes (`?section=cohortes`)
- Coachs (`?section=coachs`)
- IA (`?section=ia`)
- Recherches (`?section=recherches`)
- Clés API (`?section=cles-api`)
- Suppressions (`?section=suppression-comptes`)
- Conformité (`?section=conformite`)
- Audit (`?section=audit`)

## Interaction

- **Cliquer une ligne** d’un tableau (Utilisateurs, Cohortes, Coachs) ouvre un
  `SheetPanel` à droite : détail, entités liées et actions. Le menu `...` ne garde
  que les actions immédiates et stoppe la propagation du clic.
- Les formulaires courts (créer, modifier) restent des `Dialog`.
- Les formulaires utilisent `Field`/`FieldGroup`, les états vides `Empty`, les
  statuts `Badge`.

## Tables

- **Utilisateurs** : recherche, filtre de rôle, plan Standard/Premium, cohortes,
  candidatures, dernière activité ; le sheet expose l’édition, le changement de
  plan, la promotion/rétrogradation coach et la suppression.
- **Cohortes** : **supervision en lecture seule** (programme, statut,
  responsable, membres, coachs). La création et la gestion des membres se font
  dans l’espace coaching ; le sheet renvoie vers `/coach/cohorts/[id]`. Voir
  [ADR-0015](../adr/0015-admin-navigation-et-cohortes.md).
- **Coachs** : cohortes coachées, cohortes dont il est responsable, dernière
  action ; le sheet permet la rétrogradation.
- **Audit** : table desktop, cartes mobile, recherche, filtre d’action,
  pagination.

## Cohortes et « responsable »

Une cohorte est le même objet (`coach_groups`) que dans l’espace coach. Un
**responsable** (`manager_coach_user_id`) peut être désigné, mais c’est un
**libellé** : il ne débloque aucun droit exclusif. Tout coach affecté à la
cohorte peut l’archiver, la supprimer, y ajouter ou retirer des membres et des
coachs, et changer le responsable. Voir
[ADR-0014](../adr/0014-gestion-cohortes.md) et
[ADR-0015](../adr/0015-admin-navigation-et-cohortes.md).

## Temps réel

Le dashboard admin partage la clé TanStack Query `["dashboard"]` avec l'espace
coach ; les ressources ont des clés `["admin", …]` (`api-keys`,
`featured-searches`, `deletion-requests`, `legal-holds`, `disclosure-logs`,
`audit-logs`, `ai`) et le coaching admin des clés `["admin","coaching", …]`.

`RealtimeProvider` invalide ces clés sur :

- `dashboard.changed` (comptes, cohortes, rôles, candidatures) ;
- `admin.resources.changed` (clés API, conformité, recherches mises en avant, IA) ;
- `coaching.settings.changed` (vocabulaire, programmes, étapes) ;
- `stats.changed` (`router.refresh()` sur `/admin/stats`).

Conséquence : les cartes de la vue d'ensemble et les tableaux se mettent à jour
quand un **autre** admin (ou un coach) agit, sans rechargement de page.

## Journal

L’onglet Audit se recharge à chaque ouverture et la requête `["admin","audit-logs"]`
est aussi invalidée en temps réel : une action faite par un autre administrateur
apparaît sans rechargement complet de la page.

## Audit

Toutes les mutations sensibles passent par `recordAuditEvent` :

- rôles et profils utilisateurs ;
- cohortes, membres, coachs et responsables (création, renommage, programme,
  archivage) ;
- clés API ;
- plans et quotas IA (plans, cohortes, dérogations) ;
- suppressions de compte, legal holds, divulgations ;
- recherches mises en avant.

Les libellés d’actions sont humanisés dans l’UI (actions `group_*` libellées
« Cohorte ») ; les payloads restent consultables pour l’investigation.

## Vérifications

- tests composants du tableau utilisateurs et du shell de navigation ;
- E2E : création de cohorte, conformité, demandes de suppression ;
- CI 5/5.
