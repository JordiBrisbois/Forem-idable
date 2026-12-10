# ADR-0018 — Request ID aller-retour et access log applicatif redacté

## Contexte

Les erreurs attrapées étaient déjà taguées `requestId` dans GlitchTip et les logs
JSON portaient un identifiant de requête, mais personne ne pouvait le récupérer
depuis le client : le proxy ne générait ni ne renvoyait `x-request-id`, les
réponses d'erreur API ne contenaient aucune référence, et seules les requêtes en
échec laissaient une trace (aucune ligne pour les succès, les 401 précoces ou les
validations rejetées). Deux risques accompagnaient l'état existant : le `path`
loggé était le pathname brut (un token d'abonnement calendrier pouvait fuiter dans
les logs stdout) et l'IP client était journalisée en clair. Les access logs
Traefik bruts ne sont pas une alternative acceptable : nos URLs contiennent des
secrets (`/api/calendar/subscriptions/<token>`, `?token=` de réinitialisation).

## Décision

- **Naissance unique au proxy.** `src/proxy.ts` résout l'identifiant via
  `resolveRequestId` (`src/lib/observability/requestId.ts`, edge-safe) : un
  `x-request-id` entrant n'est conservé que s'il respecte un charset sûr borné
  (≤ 128 caractères, pas d'espaces ni de caractères de contrôle — protection
  anti-injection d'en-tête/logs et anti-spoof naïf), sinon un UUID est généré. Il
  est posé en request header (repris par le contexte serveur existant) et en
  response header sur **toutes** les sorties du proxy, y compris les routes hors
  wrapper et les réponses précoces.
- **Contrat API.** Les wrappers ré-émettent le header et ajoutent `requestId` au
  body JSON des erreurs qu'ils construisent. Le header reste le contrat primaire ;
  le body est un secours pour les clients qui ne lisent pas les en-têtes.
- **Access log applicatif gaté.** Une ligne JSON par requête wrappée, émise depuis
  un point de sortie unique (`SERVER_ACCESS_LOGS`, activé par défaut, désactivable
  sans rebuild). Champs : `requestId`, `method`, route **template redacté**
  (`toLogRoute` : params, UUID et segments opaques longs → `[param]`, aucune query
  string), `status`, `durationMs`, `userIdHash`, `ipHash` (HMAC
  `AUDIT_HASH_SECRET`, jamais de valeur brute). Les logs d'événements appliquent la
  même redaction (`ip` → `ipHash`, `path` redacté).
- **Deux clés, pas une.** `requestId` (API) et `digest` Next (rendu RSC/segment)
  restent distincts : un boundary client ne reçoit pas les headers de la réponse
  et `onRequestError` n'a pas le contexte ALS. On ne fabrique pas de fausse
  corrélation.

## Alternatives écartées

- **Header uniquement dans le wrapper** : ~45 routes sur 118 sont manuelles ou
  publiques ; elles resteraient sans référence.
- **Reuse du `digest` partout** : il n'existe que pour les erreurs de rendu, pas
  pour les réponses API.
- **Access logs Traefik** : URLs brutes avec secrets, query strings incluses.
- **`worker_runs` + health enrichi** : la fraîcheur des offres est déjà servie
  publiquement par `/api/offers/status` (`stale` après 36 h) ; `/api/health` est
  une sonde de liveness publique — y mettre la fraîcheur des workers déclencherait
  des restarts loops et fuirait des infos. Si le besoin revient : endpoint admin
  séparé, alerté depuis l'extérieur.

## Conséquences

- Un utilisateur qui signale une erreur API peut fournir sa référence ; elle
  retrouve la ligne de log, l'access log et (pour un 5xx attrapé) l'événement
  GlitchTip tagué.
- Les logs stdout ne contiennent plus ni IP brute, ni userId brut, ni segment de
  secret dans les routes journalisées.
- Coût : une ligne JSON par requête wrappée (désactivable par env var) ; les
  routes hors wrapper restent couvertes pour la corrélation d'erreur (header
  proxy) mais n'émettent pas d'access log.
- Le périmètre de capture Sentry ne change pas (5xx attrapées uniquement, erreurs
  `AppError` 4xx exclues) ; `/api/health` reste un simple `SELECT 1`.
