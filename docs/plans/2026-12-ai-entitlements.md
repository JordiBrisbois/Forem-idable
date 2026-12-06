# Entitlements IA — implémentation

## Livré

- `users.ai_plan` + `ai_plan_limits` seedés (standard 3/15, premium 10/60,
  coach 15/100, admin 25/200) ;
- `cv_user_overrides` prioritaire, expirant à 30 jours ;
- `coach_groups.cv_daily_limit`, `cv_monthly_limit`, `cv_monthly_pool` ;
- résolution centralisée `resolveCvQuota` (plan, groupes, override, plafonds env,
  blocage global) ;
- `cv_usage` enrichi (modèle, tokens, coût) ;
- panneau CV XL (896 px) et points forts/écarts en deux colonnes ;
- source de quota affichée (`Plan admin`, groupe, dérogation) ;
- section admin `#ia` : consommation, plans, groupes/pools, dérogation, top
  consommateurs, audit ;
- tests d’intégration entitlements et composant admin.

## Plafonds durs

`CV_AI_HARD_DAILY_PER_USER=50`, `CV_AI_HARD_MONTHLY_PER_USER=500`,
`CV_AI_GLOBAL_DAILY_REQUESTS=1000`, `CV_AI_GLOBAL_MONTHLY_BUDGET_USD=100`.

Ils sont lus côté serveur uniquement et ne sont pas éditables par l’admin.

## Vérification

- migration `0030` sur base vierge ;
- `Plan admin` observé en production avec 25/200 ;
- panneau mesuré à 896 px ;
- CI 5/5.
