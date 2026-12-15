# Auto-hébergement

Ce guide explique comment déployer l'application pour votre propre établissement.
Une instance = un établissement (mono-tenant). Aucune donnée n'est partagée entre instances.

## 1. Pré-requis

- **Node.js ≥ 24** (ou Docker)
- **PostgreSQL ≥ 15**
- **Redis** (optionnel : rate limiting distribué, cache et fan-out des événements
  temps réel — messagerie **et** dashboards)
- Un reverse proxy avec HTTPS (Nginx, Caddy, Traefik…) en production

## 2. Première configuration

```bash
cp env.example .env
# Renseignez au minimum : DATABASE_URL, AUDIT_HASH_SECRET, APP_BASE_URL
```

### Variables essentielles

| Variable                    | Obligatoire | Rôle                                                                                                        |
| --------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`              | Oui         | Chaîne de connexion PostgreSQL                                                                              |
| `AUDIT_HASH_SECRET`         | Oui         | Clé HMAC pour l'anonymisation RGPD des ids dans les logs (`openssl rand -hex 32`)                           |
| `BETTER_AUTH_SECRET`        | Oui         | Secret Better Auth, 48 octets (`openssl rand -base64 48`) ; le changer déconnecte tout le monde             |
| `BETTER_AUTH_URL`           | Oui         | Origine publique utilisée par Better Auth (ex. `https://forem.brisbois.dev`)                                |
| `APP_BASE_URL`              | Oui         | Origine publique (CSRF, liens email)                                                                        |
| `APP_NAME`                  | Non         | Nom visible du produit (white-label)                                                                        |
| `FEATURE_JOB_SEARCH`        | Non         | `false` pour désactiver le module de recherche d'offres                                                     |
| `ALLOW_PUBLIC_REGISTRATION` | Non         | `false` pour fermer les inscriptions publiques                                                              |
| `DEFAULT_SEARCH_GOAL`       | Non         | `internship` ou `job` (défaut pour les nouveaux comptes)                                                    |
| `ODWB_API_KEY`              | Non         | Clé Opendatasoft (serveur) pour la synchronisation ; ne relève pas le plafond partagé de 10 000 appels/jour |
| `SENTRY_DSN`                | Non         | DSN GlitchTip ; vide = observabilité désactivée                                                             |
| `SENTRY_ENABLED`            | Non         | `false` pour couper sans retirer le DSN                                                                     |
| `SERVER_ACCESS_LOGS`        | Non         | `false` pour couper l'access log JSON par requête wrappée (le header `x-request-id` reste émis)             |

Voir [`env.example`](env.example) pour la liste complète (branding, rétention, analytics, email).

### Recherche d'offres (ODWB / Opendatasoft)

Le module `FEATURE_JOB_SEARCH` interroge le jeu de données public
**offres-d-emploi-forem** (ODWB / Opendatasoft), mais **pas en direct** : le jeu est
rapatrié dans la table `forem_offers` par une tâche de synchronisation, et la
recherche lit PostgreSQL. C'est le seul montage fiable, car le jeu impose un plafond
de **10 000 appels/jour partagé entre tous les consommateurs** : une clé API ne le
relève pas, et un appel par recherche l'épuisait en quelques heures.

La synchronisation tourne au démarrage, puis `OFFERS_SYNC_INTERVAL_HOURS` (défaut 12)
plus tard ; en cas d'échec elle réessaie après `OFFERS_SYNC_RETRY_MINUTES` (défaut
10), sauf sur un 429 où elle attend le reset annoncé par ODWB, sans jamais effacer
les offres déjà présentes. Une passe complète tient en **un
appel** (export JSON de tout le jeu, ~24 000 offres), soit une fraction infime du
plafond quotidien, une fois par cycle.

`ODWB_API_KEY` (côté **serveur**, jamais exposée au client) sert uniquement à cette
synchronisation. `OFFERS_SYNC_ENABLED=0` la désactive (la recherche reste alors
servie par les données déjà présentes).

Un second fournisseur (**Adzuna**) peut être activé via `ADZUNA_ENABLED`,
`ADZUNA_APP_ID` et `ADZUNA_APP_KEY`.

### Cache et budget d'appels

Les appels sortants restants (synchronisation des offres, référentiel géographique)
respectent un **budget d'appels** (`OFFERS_API_DAILY_BUDGET`, défaut **10 000 / 24 h**,
aligné sur le plafond partagé du dataset, plus un garde-fou
`OFFERS_API_MAX_CALLS_PER_MINUTE`). Le cache à deux niveaux
(**mémoire** par conteneur + **Redis** si `REDIS_URL` est défini) sert encore le
référentiel des localisations et absorbe les rafales.

En-têtes de diagnostic : `x-cache: hit|miss|stale|budget` et
`x-odwb-budget-remaining`.

### Temps réel (SSE)

Deux flux `text/event-stream` sont ouverts par session authentifiée :

- `GET /api/messages/stream` : messages, lecture, suppression, fermeture de DM ;
- `GET /api/realtime/stream` : signaux d'invalidation métier (cohortes,
  candidatures, rôles, réglages admin, missions Scout).

Ils sont authentifiés par le cookie de session, limités **par utilisateur**
(60 connexions/min) et ne transportent **aucune donnée métier** : le client
refait un GET authentifié quand un signal arrive. Aucune configuration
supplémentaire n'est nécessaire.

Le serveur envoie `X-Accel-Buffering: no` et un heartbeat toutes les 25 s.
Derrière Nginx, laissez `proxy_buffering off` (ou `proxy_cache off`) sur ces deux
routes pour que les événements arrivent sans latence.

En **mono-instance**, le bus d'événements est en mémoire : tout fonctionne sans
Redis. Si plusieurs instances Node tournent derrière un load balancer, définissez
`REDIS_URL` : le pub/sub Redis fait alors le fan-out entre processus. C'est du
SSE, pas du WebSocket : aucun serveur custom n'est requis.

### Observabilité (GlitchTip, optionnel)

L'application **ne déploie pas** GlitchTip. L'observabilité est un service de
plateforme séparé, réutilisable par plusieurs applications, documenté dans
[`docs/observability/glitchtip-platform.md`](docs/observability/glitchtip-platform.md).
Le compose de référence et la procédure Coolify sont dans
[`deploy/observability/glitchtip/`](deploy/observability/glitchtip/README.md).

Côté application, il suffit de poser le DSN du projet GlitchTip :

```bash
SENTRY_DSN=https://<public-key>@glitch.brisbois.dev/<project-id>
SENTRY_ENABLED=true
SENTRY_ENVIRONMENT=production
SENTRY_RELEASE=<commit>
```

Un **restart** du conteneur suffit : le DSN passe par la configuration runtime,
pas par le build. Sans `SENTRY_DSN`, le SDK n'est pas initialisé, aucune donnée
n'est envoyée et la CSP reste inchangée. `SENTRY_ENABLED=false` coupe
l'observabilité sans retirer le DSN.

Les source maps sont **optionnelles** et nécessitent un token de build :

```bash
SENTRY_URL=https://glitch.brisbois.dev
SENTRY_ORG=brisbois
SENTRY_PROJECT=forem-idable
SENTRY_AUTH_TOKEN=<token ci-forem-idable>
```

Sans token, les erreurs sont quand même envoyées, mais les stack traces restent
minifiées. Ne committez jamais le token ; il vit dans les variables de build
Coolify ou les secrets CI. Voir
[`docs/architecture/observability.md`](docs/architecture/observability.md) pour
le détail (scrubbing PII, CSP, activation/désactivation).

## 3. Lancer avec Docker Compose (recommandé)

```bash
docker compose up -d --build
```

- L'application écoute sur le port `3000`.
- Un service `postgres` avec volume persistant est fourni (`postgres:18.7-alpine`).
- Redis est optionnel : `docker compose --profile redis up -d`.

> ⚠️ **Mise à niveau PostgreSQL (volume créé en PG16 ou antérieur)** : le
> compose épingle désormais `postgres:18.7-alpine`, aligné sur la production
> Coolify. Un volume initialisé par PG16 **n'est pas lu** par PG18 : selon le
> point de montage, le conteneur échoue (« database files are incompatible ») ou
> repart sur une base vide. La mise à jour du tag ne suffit pas. Sauvegardez
> d'abord (§7), supprimez le volume, puis restaurez :
>
> ```bash
> docker compose down -v                  # ⚠️ -v supprime db_data : dump §7 d'abord !
> docker compose up -d db                 # recrée un volume PG18 vierge
> pg_restore -d "$DATABASE_URL" --clean --if-exists forem_idable.dump
> docker compose up -d                    # redémarre l'application
> ```
>
> Le volume est monté sur `/var/lib/postgresql` (PG18) et non
> `/var/lib/postgresql/data` (PG16/17) : depuis PG18, l'image place `PGDATA`
> dans `18/docker`. Un volume monté sur l'ancien chemin laisserait les données
> hors du volume nommé et ne survivrait pas à la recréation du conteneur.
>
> Pensez aussi à `docker compose pull db` avant un déploiement : le tag est
> épinglé, mais le build local doit être le build patché du tag (`18.7-alpine`
> reçoit des rebuilds de sécurité — c'est exactement l'alerte « Security
> update » du scan d'images Coolify).

- Pour plusieurs instances ou pour fiabiliser le fan-out temps réel, ajoutez
  `REDIS_URL=redis://redis:6379` dans `.env` en plus du profil `redis`.

Les migrations sont appliquées automatiquement au démarrage (sous verrou PostgreSQL),
et peuvent aussi être lancées explicitement avec `npm run db:migrate`.

## 4. Lancer sans Docker

```bash
npm install
npm run build
npm start          # écoute sur le port configuré (3000 par défaut)
```

Prévoyez un reverse proxy (Nginx/Caddy) devant le serveur. Les en-têtes
`X-Forwarded-Proto` et `X-Forwarded-For` sont utilisés pour la détection d'origine
(CSRF) et le logging.

`npm run start:migrate` (migrations avec verrou consultatif puis `next start`) est
destiné aux déploiements **depuis les sources** où les devDependencies (`drizzle-kit`,
`next`) sont présentes. Dans l'image Docker, les migrations sont déjà appliquées au
démarrage par `instrumentation.ts` et `npx` n'existe pas : lancez `npm start` ou
utilisez le conteneur tel quel.

## 5. Créer le premier administrateur

Au tout premier lancement, aucune donnée n'existe : ouvrez l'application à la
racine et vous serez redirigé vers **`/setup`**.

1. Remplissez le formulaire (prénom, nom, email, mot de passe).
2. Ce compte devient **administrateur**.
3. Une fois configuré, `/setup` est verrouillé automatiquement.

Ensuite, depuis l'administration (`/admin`) vous pouvez :

- **Créer des coachs** (email, prénom, nom, mot de passe temporaire généré).
- **Créer des classes** et y **ajouter des bénéficiaires** et des coachs.

> Il n'y a plus de « premier inscrit = admin ». Seul `/setup` crée le premier admin.

## 6. Déploiement via Coolify

1. Créez une ressource **Application** reliant votre dépôt Git.
2. Build pack : **Dockerfile** (ce dépôt fournit un `Dockerfile` multi-stage).
3. Ajoutez un service **PostgreSQL** (volume persistant) et réglez `DATABASE_URL`
   sur la variable interne Coolify de la base.
4. Renseignez les variables d'environnement (voir `env.example`).
5. Activez le **webhook d'auto-deploy** pour redéployer à chaque `git push`.

Healthcheck : `GET /api/health` sur le port `3000` (il vérifie aussi la base).

## 7. Sauvegardes

La base contient à la fois les comptes/candidatures **et** le miroir des offres.
Le miroir est reconstructible (une synchronisation), les candidatures non :

```bash
# Sauvegarde logique (à planifier côté Coolify ou par cron)
docker exec <conteneur_postgres> pg_dump -U forem_idable -Fc forem_idable > forem_idable.dump

# Restauration dans une base neuve
pg_restore -d "$DATABASE_URL" --clean --if-exists forem_idable.dump
```

Vérifiez une restauration au moins une fois : un dump jamais testé n'est pas une
sauvegarde. Les migrations étant appliquées au démarrage, une base restaurée
reprend l'application sans intervention.

## 8. Maintenance

```bash
# Purge des données de rétention (sessions, exports, logs, messages)
npm run maintenance:purge

# Réinitialiser l'instance (⚠️ irréversible) : vide la base et rejoue le schéma.
# Refuse de s'exécuter sans le consentement explicite ALLOW_DATABASE_RESET=1.
ALLOW_DATABASE_RESET=1 node scripts/reset-demo.mjs
```

> `RESET_DATABASE_ON_BOOT=true` existe pour les bases locales/jetables
> (`NODE_ENV` hors production) et est **ignoré en production** par sécurité. Une
> réinitialisation destructrice en production doit passer par une restauration de
> sauvegarde (§7) ; `scripts/reset-demo.mjs` refuse `NODE_ENV=production` et exige
> `ALLOW_DATABASE_RESET=1`.

## 9. Alertes email (recherches enregistrées)

Un utilisateur connecté peut enregistrer une recherche et recevoir **un seul
email par jour**, quel que soit le nombre d'alertes : elles sont regroupées en
sections, une par recherche, avec un lien de désinscription sur chacune. Le
digest est calculé à partir du miroir local (`first_seen_at`), donc sans appel
supplémentaire à ODWB. La page `/account#alertes` permet de mettre une alerte en
pause ou de tout supprimer.

Prérequis : `RESEND_API_KEY` (et idéalement un domaine vérifié dans Resend pour
`RESEND_FROM_EMAIL`). L'offre gratuite de Resend plafonne à **100 emails/jour** :
avec quelques testeurs, un envoi quotidien par personne reste très en dessous.
`JOB_ALERTS_ENABLED=0` désactive le worker, et l'heure d'envoi se règle avec
`JOB_ALERTS_UTC_HOUR` (8 par défaut).

Chaque email contient le lien de désinscription (sans session, idempotent) et le
responsable de traitement. Maximum 5 alertes par compte, consentement horodaté,
suppression en cascade avec le compte — voir [COMPLIANCE.md](COMPLIANCE.md).

## 10. Forcer une synchronisation des offres

Le miroir se rafraîchit seul (au démarrage puis toutes les 12 h, avec reprise
après échec). Après un incident côté ODWB, un administrateur peut forcer une
passe sans attendre :

```bash
curl -X POST https://votre-domaine/api/admin/offers/sync --cookie "session=…"
```

L'endpoint est réservé au rôle admin : une synchronisation consomme un appel du
quota partagé du jeu de données.
