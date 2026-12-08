# Espace admin

## Structure

`/admin` est un espace de travail en sections, pas un document à ancres :

- Vue d’ensemble
- Coaching
- Utilisateurs
- Cohortes
- Coachs
- IA
- Recherches
- Clés API
- Suppressions
- Conformité
- Audit

L’onglet actif est conservé dans le hash (`#utilisateurs`, `#audit`, `#cohortes`,
etc.), donc un lien profond ouvre directement la bonne section.

## Tables

- **Utilisateurs** : recherche, filtre de rôle, plan Standard/Premium, cohortes,
  candidatures, dernière activité ; création, édition, promotion/rétrogradation
  coach, changement de plan, suppression.
- **Cohortes** : nom, membres, coachs, manager, statut ; gestion des membres et
  coachs dans un dialogue, archivage et suppression.
- **Coachs** : cohortes coachées, cohortes managées, dernière action ;
  rétrogradation avec récapitulatif des cohortes perdues.
- **Audit** : table desktop, cartes mobile, recherche, filtre d’action, pagination.

L’espace admin partage le modèle et le vocabulaire de l’espace coach : une
**cohorte** est la même entité que le `coach_groups` technique, et son manager
est désigné par les coachs affectés (voir
[ADR-0014](../adr/0014-gestion-cohortes.md)).

## Journal

L’onglet Audit se recharge à chaque ouverture : une action faite dans une autre
section apparaît sans rechargement complet de la page.

## Audit

Toutes les mutations sensibles passent par `recordAuditEvent` :

- rôles et profils utilisateurs ;
- cohortes, membres, coachs et managers (création, renommage, programme,
  archivage) ;
- clés API ;
- plans et quotas IA (plans, cohortes, dérogations) ;
- suppressions de compte, legal holds, divulgations ;
- recherches mises en avant.

Les libellés d’actions sont humanisés dans l’UI (actions `group_*` libellées
« Cohorte ») ; les payloads restent consultables pour l’investigation.

## Vérifications

- tests composants du tableau utilisateurs ;
- E2E : création de cohorte, conformité, demandes de suppression ;
- CI 5/5.
