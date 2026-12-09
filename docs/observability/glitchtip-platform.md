# GlitchTip — plateforme partagée

## Pourquoi un projet séparé

L’observabilité n’est pas une dépendance de déploiement de Forem-idable : c’est
un service de plateforme, réutilisable par plusieurs applications. Il vit donc
dans son propre projet Coolify (`VoxSake/Observability`) et son propre service
(`GlitchTip/Stack`), avec sa base et ses volumes. L’application ne déploie aucun
conteneur GlitchTip et ne connaît que son **DSN**.

```
Coolify — VoxSake/Observability
  GlitchTip/Stack ──► https://glitch.brisbois.dev
  Postgres 18 (volume) + uploads (source maps)

Coolify — Forem-idable                Coolify — future app
  SENTRY_DSN=…                          SENTRY_DSN=…
  (aucun GlitchTip)                     (aucun GlitchTip)
```

## Convention de nommage

| Élément | Convention | Exemple |
|---|---|---|
| Projet Coolify | `VoxSake/Observability` | — |
| Environnement | `production` | — |
| Service | `GlitchTip/Stack` | — |
| Domaine | `glitch.brisbois.dev` | `https://glitch.brisbois.dev` |
| Organisation GlitchTip | `brisbois` | — |
| Équipe plateforme | `platform-observability` | — |
| Projet par app | `<app-slug>` | `forem-idable` |
| Token source maps | `ci-<app-slug>` | `ci-forem-idable` |
| Backups | `glitchtip-pg-<date>.dump` | — |

## Provisionnement

Le compose de référence est dans
[`deploy/observability/glitchtip/compose.yml`](../../deploy/observability/glitchtip/compose.yml).
La procédure Coolify MCP et le fallback manuel sont dans
[`deploy/observability/glitchtip/README.md`](../../deploy/observability/glitchtip/README.md).

Points importants :

- **Ne pas publier `8000:8000` sur l’hôte** : Coolify écoute sur 8000. Utiliser
  `expose: ["8000"]` et laisser Traefik router `glitch.brisbois.dev`.
- GlitchTip 7 exige **PostgreSQL 15+** ; on utilise Postgres 18 avec
  `max_locks_per_transaction=512` (tables partitionnées).
- `VALKEY_URL=""` désactive Valkey : Postgres fait file/cache, ce qui suffit pour
  une petite instance.
- `ENABLE_USER_REGISTRATION=False` : le **premier** compte peut encore s’inscrire,
  puis l’inscription est fermée.
- `ENABLE_ORGANIZATION_CREATION=False` : la création d’organisation reste
  réservée aux superusers.
- `TRUSTED_PROXIES=private` derrière Traefik ; `cloudflare,private` si Cloudflare
  proxifie le domaine.
- Rétention 30 jours par défaut. 1 M événements/mois ≈ 30 Go de disque.

## Première configuration GlitchTip

1. `https://glitch.brisbois.dev/register` → premier compte plateforme.
2. Organisation `brisbois`, équipe `platform-observability`.
3. Projet `forem-idable` (plateforme JavaScript/Next.js).
4. Copier le **DSN** (public) et créer le token `ci-forem-idable` avec
   `Projects: read`, `Projects: releases`, `Organization: read`.
5. Créer les projets des futures apps au même endroit ; ne pas partager un DSN
   entre applications.

## Ajouter une application

1. Créer le projet GlitchTip `<app-slug>`.
2. Dans le projet Coolify de l’app, poser les variables runtime :
   `SENTRY_DSN`, `SENTRY_ENABLED=true`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`.
3. Pour les source maps, poser en build : `SENTRY_URL=https://glitch.brisbois.dev`,
   `SENTRY_ORG=brisbois`, `SENTRY_PROJECT=<app-slug>`, `SENTRY_AUTH_TOKEN=<token>`.
4. Redémarrer (runtime) ou redéployer (source maps).
5. Envoyer un événement test :
   `SENTRY_DSN=… glitchtip-cli send-event -m "smoke test"`.
6. Ajouter un monitor uptime externe sur l’app, pas sur GlitchTip lui-même.

## MCP (optionnel)

GlitchTip expose un serveur MCP sur
`https://glitch.brisbois.dev/mcp` (Streamable HTTP, OAuth ou token API).

1. Service `GlitchTip/Stack` → `GLITCHTIP_ENABLE_MCP=True` → restart.
2. Vérifier : `curl -i https://glitch.brisbois.dev/mcp` doit renvoyer `401` avec
   `Www-Authenticate`, pas `404`.
3. Command Code :

```bash
cmd mcp add --scope user --transport http glitchtip https://glitch.brisbois.dev/mcp
```

Puis `/mcp` ou `cmd mcp auth glitchtip` pour l’OAuth. Alternative token :
`Organization: read`, `Projects: read`, `Events: read` (+ `Events: write` pour
résoudre/ignorer une issue), passé en `Authorization: Bearer`.

Les outils logs/performance ne renvoient rien tant que `GLITCHTIP_ENABLE_LOGS`
est faux et que l’application n’envoie pas de traces.

## Exploitation

- **Sauvegardes** : base GlitchTip (`pg_dump`) + volume `glitchtip-uploads`
  (source maps). Une perte n’empêche pas les apps de fonctionner, mais les
  événements sont perdus.
- **Rétention** : `GLITCHTIP_RETENTION_DAYS` (30 par défaut) ; surveiller le
  disque si une app est bruyante.
- **Mise à jour** : sauvegarder, lire les release notes, changer le tag majeur.
  GlitchTip 7 a supprimé `SERVER_ROLE` et `GLITCHTIP_EMBED_WORKER`.
- **Accès** : compte plateforme Owner ; les mainteneurs d’une app restent
  Member/Admin de leur projet, pas Owner de l’organisation.
- **Emails** : `consolemail://` pour un admin unique ; SMTP pour invitations et
  resets.
- **Ingestion** : le DSN est public par conception ; retenir le volume et
  envisager un tunnel + rate limit si abus.

## Vérifications

- `https://glitch.brisbois.dev` répond en HTTPS (HTTP 200, `Server: granian`).
- `GET /api/0/` et le login fonctionnent.
- Un événement test apparaît dans le projet `forem-idable`.
- L’app Forem-idable reste fonctionnelle quand `SENTRY_DSN` est absent.
