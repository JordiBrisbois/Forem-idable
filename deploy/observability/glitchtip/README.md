# GlitchTip — plateforme d’observabilité

Ce dossier décrit le service **plateforme** `GlitchTip/Stack`, déployé dans le
projet Coolify `VoxSake/Observability`. Il ne fait **pas** partie de la stack de
l’application Forem-idable : l’app ne fait que consommer un DSN.

## Convention

| Élément                | Valeur                           |
| ---------------------- | -------------------------------- |
| Projet Coolify         | `VoxSake/Observability`          |
| Service Coolify        | `GlitchTip/Stack`                |
| Domaine                | `https://glitch.brisbois.dev`    |
| Organisation GlitchTip | `brisbois`                       |
| Équipe plateforme      | `platform-observability`         |
| Projet par app         | `<app-slug>` (`forem-idable`, …) |
| Token source maps      | `ci-<app-slug>`                  |

## Déploiement Coolify (MCP ou UI)

1. Projet Coolify `VoxSake/Observability`, environnement `production`.
2. Service Docker Compose `GlitchTip/Stack` à partir de `compose.yml`.
3. Variables de service : `SECRET_KEY`, `POSTGRES_PASSWORD`, `GLITCHTIP_DOMAIN`,
   `DEFAULT_FROM_EMAIL`, `EMAIL_URL`, `ALLOWED_HOSTS`, `TRUSTED_PROXIES`.
4. Domaine `glitch.brisbois.dev` → port interne `8000`, HTTPS Let’s Encrypt.
5. Déployer. Les migrations et la maintenance des partitions sont automatiques
   au démarrage (`bin/start.sh`).

### Piège connu

Ne publiez **pas** `8000:8000` sur l’hôte : Coolify écoute déjà sur 8000. Utilisez
`expose: ["8000"]` et laissez Traefik router le domaine. C’est ce qui a bloqué le
premier déploiement.

Ne mettez **pas** de healthcheck HTTP `wget`/`curl` sur le conteneur GlitchTip :
l’image n’embarque pas ces outils et le healthcheck échoue (Traefik renvoie 503).
Le compose sonde `/_health/` avec le client HTTP de la stdlib Python, en forçant
`Host: glitch.brisbois.dev` (sans quoi `ALLOWED_HOSTS` répond 400 sur `127.0.0.1`).
Gardez malgré tout un monitor uptime externe : un healthcheck Docker ne voit pas
une panne de routage ou d’ingestion.

### Fallback sans MCP

Même compose via l’UI Coolify (Service → Docker Compose), puis le même parcours
DNS/TLS. En Docker hors Coolify, ajoutez un reverse proxy sur le réseau du stack
ou publiez `127.0.0.1:8000:8000`.

## Premier démarrage

1. Ouvrir `https://glitch.brisbois.dev/register` et créer le premier compte : il
   reste autorisé même avec `ENABLE_USER_REGISTRATION=False`.
2. Créer l’organisation `brisbois`, l’équipe `platform-observability`, puis un
   projet par application (`forem-idable`).
3. Copier le **DSN** du projet (public) et créer un **token API** dédié aux
   source maps (`ci-<app-slug>`), avec les scopes :
   - `Projects: read`
   - `Projects: releases`
   - `Organization: read`
4. Ne jamais committer le DSN des environnements privés ni le token. Le DSN est
   public par conception, le token est un secret de build.

## Onboarder une nouvelle application

1. Créer le projet GlitchTip `<app-slug>`.
2. Poser `SENTRY_DSN` dans le projet Coolify de l’app.
3. Poser `SENTRY_ENABLED=true`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`.
4. Pour les source maps, poser en build : `SENTRY_URL`, `SENTRY_ORG=brisbois`,
   `SENTRY_PROJECT=<app-slug>`, `SENTRY_AUTH_TOKEN=<token ci-…>`.
5. Redémarrer l’app et envoyer un événement test
   (`glitchtip-cli send-event -m "smoke test"`).
6. Ajouter un monitor uptime **externe** sur l’app (pas GlitchTip lui-même).

## MCP (optionnel)

GlitchTip embarque un serveur MCP (Streamable HTTP) sur `/mcp`. Pour l’activer :

1. Service `GlitchTip/Stack` → Environment Variables → `GLITCHTIP_ENABLE_MCP=True`
2. Restart. Vérifier : `curl -i https://glitch.brisbois.dev/mcp` → `401` avec
   `Www-Authenticate` (et non `404`).

Côté Command Code (scope utilisateur, réutilisable entre projets) :

```bash
cmd mcp add --scope user --transport http glitchtip https://glitch.brisbois.dev/mcp
```

Puis `/mcp` dans une session (ou `cmd mcp auth glitchtip`) pour le flux OAuth.
Si le client n’utilise pas OAuth, créer un token `mcp-command-code` avec
`Organization: read`, `Projects: read`, `Events: read` (+ `Events: write` pour
`update_issue`), puis :

```bash
cmd mcp add --scope user --transport http glitchtip https://glitch.brisbois.dev/mcp \
  --header "Authorization: Bearer <TOKEN>"
```

Les outils `list_logs`/`get_log` restent vides tant que
`GLITCHTIP_ENABLE_LOGS=False` ; les outils performance restent vides tant que
l’application n’envoie pas de traces.

## Exploitation

- **Sauvegardes** : `pg_dump` du Postgres GlitchTip + volume `glitchtip-uploads`
  (source maps). Une perte de GlitchTip n’empêche pas les apps de fonctionner,
  mais les événements sont perdus.
- **Rétention** : 30 jours par défaut (`GLITCHTIP_RETENTION_DAYS`). Ajuster au
  disque ; 1 M événements/mois ≈ 30 Go.
- **Ressources** : ~512 MB–1 GB de RAM recommandés, Postgres dédié, pas de Valkey.
- **Mise à jour** : sauvegarder, lire les release notes, puis mettre à jour le tag
  majeur. GlitchTip 7 exige PostgreSQL 15+ et a supprimé `SERVER_ROLE` /
  `GLITCHTIP_EMBED_WORKER`.
- **Sécurité** : inscription et création d’organisation fermées ; compte
  plateforme Owner uniquement ; token source-map par app ; HTTPS/HSTS ;
  `TRUSTED_PROXIES` correct derrière Cloudflare.
- **Emails** : `consolemail://` suffit pour un admin unique ; configurer SMTP
  pour les invitations et les resets.
