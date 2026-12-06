# Espace admin

## Structure

`/admin` est un espace de travail en sections, pas un document à ancres :

- Vue d’ensemble
- Utilisateurs
- Groupes
- Coachs
- IA
- Recherches
- Clés API
- Suppressions
- Conformité
- Audit

L’onglet actif est conservé dans le hash (`#utilisateurs`, `#audit`, etc.), donc
un lien profond ouvre directement la bonne section.

## Tables

- **Utilisateurs** : recherche, filtre de rôle, plan Standard/Premium, classes,
  candidatures, dernière activité ; création, édition, promotion/rétrogradation
  coach, changement de plan, suppression.
- **Groupes** : nom, membres, coachs, manager, statut ; gestion des membres et
  coachs dans un dialogue, archivage et suppression.
- **Coachs** : classes coachées, classes managées, dernière action ; rétrogradation
  avec récapitulatif des classes perdues.
- **Audit** : table desktop, cartes mobile, recherche, filtre d’action, pagination.

## Journal

L’onglet Audit se recharge à chaque ouverture : une action faite dans une autre
section apparaît sans rechargement complet de la page.

## Audit

Toutes les mutations sensibles passent par `recordAuditEvent` :

- rôles et profils utilisateurs ;
- groupes, membres, coachs et managers ;
- clés API ;
- plans et quotas IA (plans, groupes, dérogations) ;
- suppressions de compte, legal holds, divulgations ;
- recherches mises en avant.

Les libellés d’actions sont humanisés dans l’UI ; les payloads restent consultables
pour l’investigation.

## Vérifications

- tests composants du tableau utilisateurs ;
- E2E : création de groupe, conformité, demandes de suppression ;
- CI 5/5.
