# Entitlements IA et plafonds

## Principe

Le rôle reste une autorisation (`user`, `coach`, `admin`). Le plan est une
**consommation** (`standard`, `premium`, `coach`, `admin`). Un admin n'est donc
pas un rôle illimité : il a un plan haut, plafonné.

## Résolution

1. override individuel actif (prioritaire, borné) ;
2. sinon maximum entre le plan et les limites des groupes actifs ;
3. plafonds durs env ;
4. budget global quotidien/mensuel.

Un pool de groupe épuisé retire le bonus du groupe : l'utilisateur retombe sur
son plan, il n'est pas bloqué.

## Tables

- `users.ai_plan` ;
- `ai_plan_limits` (plan, jour, mois) ;
- `cv_user_overrides` (30 jours, auditée) ;
- `coach_groups.cv_daily_limit`, `cv_monthly_limit`, `cv_monthly_pool` ;
- `cv_usage` : modèle, tokens entrée/sortie, coût USD.

## Plafonds durs

Variables d'environnement, non modifiables depuis l'admin :

```
CV_AI_HARD_DAILY_PER_USER=50
CV_AI_HARD_MONTHLY_PER_USER=500
CV_AI_GLOBAL_DAILY_REQUESTS=1000
CV_AI_GLOBAL_MONTHLY_BUDGET_USD=100
```

Une policy admin à 9999 est ramenée à 50/500. Le budget global bloque tout le
monde, y compris les admins.

## Admin

`/admin#ia` :

- consommation du jour/mois et coût ;
- limites par plan ;
- limites et pool par groupe ;
- dérogation individuelle par email ;
- top consommateurs ;
- journal d'audit pour chaque changement.

## Affichage utilisateur

Le panneau CV affiche la source de la limite (`Plan standard`, `Groupe`,
`Dérogation individuelle`) et un message dédié si le quota global est atteint.
