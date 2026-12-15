# FOREM-idable — plateforme d'accompagnement

[![CI](https://github.com/JordiBrisbois/Forem-idable/actions/workflows/ci.yml/badge.svg)](https://github.com/JordiBrisbois/Forem-idable/actions/workflows/ci.yml)
[![Licence : AGPL-3.0](https://img.shields.io/badge/licence-AGPL--3.0-blue.svg)](LICENSE)
[![Node ≥ 24](https://img.shields.io/badge/node-%E2%89%A524-339933.svg)](.nvmrc)

**[Démo en ligne → forem.brisbois.dev](https://forem.brisbois.dev)** · **Code source : AGPL-3.0**

Plateforme **auto-hébergeable** de suivi d'accompagnement : gestion des **coachs**,
des **cohortes** et des **bénéficiaires**, suivi des candidatures, messagerie, et un
module optionnel de recherche d'offres.

Chaque établissement déploie sa propre instance (mono-tenant) et personnalise le
produit via des variables d'environnement (nom, branding, fonctionnalités).

![Page d'accueil de FOREM-idable : recherche d'offres avec filtres par type de contrat](docs/screenshots/home-desktop.png)

## Aperçu

| Mobile (390 px)                                           | À propos                                     |
| --------------------------------------------------------- | -------------------------------------------- |
| ![Recherche sur mobile](docs/screenshots/home-mobile.png) | ![Page à propos](docs/screenshots/about.png) |

Les captures sont générées depuis l'instance déployée avec
`node scripts/capture-screenshots.mjs` — ce ne sont pas des maquettes.

## Ce que ce projet démontre

- **App Router Next.js 16 + React 19** : rendu serveur, configuration injectée au
  rendu (`window.__APP_RUNTIME_CONFIG__`), donc un changement de branding ne
  demande **aucun rebuild**.
- **Authentification Better Auth** : sessions par appareil, 2FA TOTP/email
  obligatoire pour coach et admin, optionnelle pour les utilisateurs, passkeys
  WebAuthn, permissions typées et audit des connexions
  ([ADR-0013](docs/adr/0013-better-auth.md)).
- **Handlers de route minces** : authentification, RBAC, validation Zod et
  mapping d'erreurs centralisés dans un wrapper typé
  ([`apiHandler.ts`](src/lib/server/apiHandler.ts)).
- **PostgreSQL + Drizzle**, SQL paramétré pour les requêtes complexes, migrations
  versionnées.
- **Redis optionnel** avec dégradation gracieuse : cache, rate limiting et pub/sub
  (messagerie **et événements métier**) continuent de fonctionner en mémoire si
  Redis tombe.
- **Temps réel sans F5** : les dashboards, cohortes, candidatures, calendriers,
  ressources admin et Scout s'invalident via un flux SSE
  (`/api/realtime/stream`) et **TanStack Query**, sans rechargement de page
  ([ADR-0016](docs/adr/0016-temps-reel-et-cache-client.md)).
- **Observabilité optionnelle** : erreurs client/serveur et workers dans une
  instance **GlitchTip** partagée, activable par `SENTRY_DSN` sans rebuild,
  désactivée par défaut, avec scrubbing des données personnelles
  ([ADR-0017](docs/adr/0017-observabilite-glitchtip.md)) ;
  `x-request-id` aller-retour et access log applicatif redacté
  ([ADR-0018](docs/adr/0018-request-id-access-log.md)). Toute nouvelle fonction
  suit la procédure d’observabilité de
  [`CONTRIBUTING.md`](CONTRIBUTING.md) (même PR, tests et doc inclus).
- **Qualité vérifiée en CI** : `tsc` strict, ESLint, Prettier (`format:check`),
  tests, build, audit des dépendances de production bloquant, et E2E Playwright
  contre un vrai Postgres.
- **Documentation d'ingénierie** : architecture, stratégie de test, modèle de
  sécurité, conventions UX et décisions d'architecture dans [`docs/`](docs/README.md).

## Fonctionnalités

- **Administration** : création de coachs, gestion des cohortes, conformité RGPD, audit.
- **Cohortes** : créer une cohorte, la renommer, la rattacher à un programme, y ajouter des bénéficiaires et des coachs, désigner un manager.
- **Espace coach** : suivi par cohorte, relances, entretiens, priorités, export CSV, calendrier.
- **Bénéficiaire** : objectif de recherche (**stage** ou **emploi** commutable), suivi de candidatures.
- **Mode autonome** : un utilisateur sans cohorte utilise la recherche et la sauvegarde d'offres, sans coaching.
- **Messagerie** : canaux de cohorte et messages privés (SSE, Redis optionnel).
- **Temps réel** : les changements faits par un autre utilisateur (affectation à
  une cohorte, candidature, entretien, rôle, réglage admin, mission Scout)
  apparaissent sans F5 — invitations et cartes « Vue d'ensemble » comprises.
- **Observabilité** (optionnelle) : erreurs client, serveur et workers dans
  GlitchTip, avec DSN runtime et source maps optionnelles. Désactivée tant que
  `SENTRY_DSN` est vide.
- **Recherche d'offres** (optionnelle) : module activable via `FEATURE_JOB_SEARCH`, miroir local
  du jeu Forem (recherche servie par PostgreSQL), filtres par **type de contrat**, **régime**,
  **secteur** et **langue**, tri par date ou pertinence, pagination serveur, recherche
  **autour d'un lieu** (le lieu déjà saisi, sinon la position du navigateur), recherche
  partageable par URL, panneau de détail **adressable** (`?offre=`) et **page publique par
  offre** (`/offres/[id]`, JSON-LD, sitemap progressif).
- **Alertes email** : une recherche enregistrée peut envoyer **un seul email par jour**, toutes
  alertes regroupées (opt-in, désinscription en un clic ou en bloc depuis `/account`, RGPD —
  voir [COMPLIANCE.md](COMPLIANCE.md)).
- **Offres similaires** : trois propositions à la fin du panneau et de la page d'offre, calculées dans le
  miroir (secteurs, région, contrat), sans personnalisation.
- **Statistiques** : `/stats` (volume, contrats, régions, secteurs, langues, employeurs), **filtrables par
  contrat et région**, exportables en CSV, calculées depuis le
  miroir par instantanés quotidiens, et un tableau de bord de qualité dans `/admin/stats`.
- **API externe** : endpoints JSON/CSV pour reporting (coach/admin).

## Préparation d'une instance

1. **Premier lancement** : la racine redirige vers `/setup` tant qu'aucun compte
   n'existe. Le formulaire crée le **premier administrateur**.
2. Depuis `/admin`, créez des **coachs**, des **cohortes**, et ajoutez-y des personnes.

> Aucun script de seed n'est requis.

## Stack

- **Next.js** (App Router) · **TypeScript** strict · Node ≥ 24
- **TanStack Query** pour le cache client et l'invalidation ciblée
- **PostgreSQL** + **Drizzle ORM**
- **Zod** pour la validation des entrées
- **Tailwind CSS** + **shadcn/ui**
- **Vitest** (unitaires) & **Playwright** (E2E)
- **Redis** optionnel (rate limiting, cache, pub/sub messagerie et temps réel)
- **Sentry SDK / GlitchTip** optionnel (observabilité, désactivé par défaut)

## Architecture

```
Client (React · shadcn/ui · TanStack Query)
  features/*   UI + hooks « use*PageState » + clients API
  RealtimeProvider  ← SSE /api/realtime/stream → invalidation des clés de cache
  config/runtime.ts  ← window.__APP_RUNTIME_CONFIG__ injecté au SSR
        │ fetch same-origin (cookie httpOnly)
Next.js App Router
  proxy.ts (middleware)   présence du cookie, gating des modules
  app/api/**/route.ts     handlers fins
  app/api/realtime/stream SSE métier (authentifié, un canal par utilisateur)
    └─ withSessionHandler / withExternalHandler
         ├─ CSRF (requestOrigin)   ├─ autorisation (authz)
         ├─ validation Zod         └─ mapping erreurs → HTTP
        │
Domaine serveur (lib/server/*: coach, compliance, messaging, applications…)
        │  publie un RealtimeEvent après le commit (best-effort)
Postgres (Drizzle, migrations versionnées)   ·   Redis (optionnel)
```

- **Découpage par fonctionnalité** (`src/features/*`) plutôt que par type technique :
  chaque feature garde ses composants, ses hooks et son client API.
- **Handlers de route minces** : toute la mécanique transverse vit dans les wrappers
  (`src/lib/server/apiHandler.ts`).
- **Autorisation centralisée** : `src/lib/authz.ts` est le seul endroit qui compare les rôles.
- **Persistance** : Drizzle pour le CRUD, SQL paramétré pour les requêtes complexes
  (CTE / LATERAL), migrations versionnées dans `drizzle/`.

## Décisions de conception

Les choix structurants sont documentés en ADR dans [`docs/adr/`](docs/adr/).

### Bibliothèques ciblées, autorisation maison

Le projet s'appuie sur une bibliothèque auditée pour ce qui est difficile à
maintenir seul, et garde la main sur ce qui exprime son métier :

- **Authentification** : [Better Auth](docs/adr/0013-better-auth.md) auto-hébergé
  dans le Postgres existant — sessions par appareil, 2FA TOTP/email, codes de
  secours, passkeys WebAuthn. C'est une dépendance d'authentification assumée
  côté runtime, plutôt que du code maison à maintenir et à faire relire.
- **Autorisation maison** : les rôles (`admin ⊇ coach ⊇ user`), la matrice de
  permissions typée (`src/lib/auth/permissions.ts`), la règle « dernier admin » et
  les gardes de routes restent dans l'application — Better Auth authentifie, il ne
  décide pas qui peut administrer.
- **Surface applicative réduite** : sessions et 2FA en base (Drizzle), CSRF par
  vérification d'origine, injection de configuration et wrappers de routes restent
  explicites et auditables.
- **Portabilité auto-hébergée** : aucune configuration d'IdP externe n'est requise
  pour déployer ; `BETTER_AUTH_SECRET` est le seul secret critique ajouté.

Les contreparties sont **assumées** et couvertes par des tests : 2FA staff
appliquée à trois endroits (interface, garde API, hook serveur), révocation des
sessions à la réinitialisation, purge des sessions expirées, protection du dernier
administrateur. L'autorisation étant isolée, un futur SSO resterait localisé.

## Tests & CI

- **715 tests** (Vitest) : **628 exécutés sans base** (logique métier, hooks,
  utilitaires serveur, wrappers de routes, temps réel, observabilité) et **87
  tests d'intégration** lancés dans les jobs Postgres/Redis de la CI.
- **36 parcours E2E** (Playwright, 17 fichiers) contre un vrai Postgres : auth,
  coach, messagerie, admin, conformité, recherche, panneau d'offre, statistiques.
- **Couverture** : `npm run test:coverage` mesure les modules de logique — les
  entrées App Router sont couvertes en E2E — et **bloque la CI** sous les seuils
  définis dans `vitest.config.mts` (cliquet, pas objectif).
- **Audit des dépendances** : `npm run audit:prod` échoue sur tout avis
  `high`/`critical` en production, sans aucune exception acceptée.
- **CI GitHub Actions** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) :
  `tsc` · `eslint` · `prettier --check` · `vitest --coverage` · `next build`, puis
  un job E2E Playwright, sur chaque push et pull request (et chaque nuit).

## Démarrage local

```bash
cp env.example .env
# Renseignez DATABASE_URL et AUDIT_HASH_SECRET au minimum
npm install
npm run dev
```

Commandes utiles :

```bash
npm run lint
npm test
npm run test:coverage
npm run test:e2e
npm run db:generate     # générer une migration
ALLOW_DATABASE_RESET=1 npm run db:reset   # ⚠️ réinitialise la base (drop + migrations)
npm run maintenance:purge
npm run build && npm start

# Régénérer les captures du README depuis une instance (URL explicite requise)
SCREENSHOT_BASE_URL=http://localhost:3000 node scripts/capture-screenshots.mjs
```

Docker :

```bash
docker compose up -d --build
```

## Déploiement

Voir **[SELF_HOSTING.md](SELF_HOSTING.md)** pour le guide complet (Docker, VPS,
Coolify, variables d'environnement, premier administrateur, sauvegardes).

## Configuration (white-label)

Tout le branding passe par des variables d'environnement (`APP_NAME`, `APP_TITLE`,
`APP_TAGLINE`, `PRIVACY_*`, `COPYRIGHT_NAME`, `APP_LOGO_URL`, `APP_BRAND_COLOR`…).
La configuration est injectée au rendu : **aucun rebuild n'est nécessaire** pour
changer le nom du produit.

| Domaine                   | Variables clés                                                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identité                  | `APP_NAME`, `APP_TITLE`, `APP_TITLE_SUFFIX`, `APP_TAGLINE`                                                                                                                                  |
| Fonctionnalités           | `FEATURE_JOB_SEARCH`, `ALLOW_PUBLIC_REGISTRATION`, `DEFAULT_SEARCH_GOAL`                                                                                                                    |
| Recherche d'offres        | `ODWB_API_KEY` (synchronisation), `OFFERS_SYNC_ENABLED`, `ADZUNA_ENABLED` (+ `ADZUNA_APP_ID` / `ADZUNA_APP_KEY`)                                                                            |
| Conformité                | `PRIVACY_CONTROLLER_NAME`, `PRIVACY_CONTACT_EMAIL`, `PRIVACY_SOURCE_URL`                                                                                                                    |
| Observabilité (optionnel) | `SENTRY_DSN`, `SENTRY_ENABLED`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, `SENTRY_TRACES_SAMPLE_RATE` (+ `SENTRY_URL`/`SENTRY_ORG`/`SENTRY_PROJECT`/`SENTRY_AUTH_TOKEN` pour les source maps) |
| Analytics                 | `ANALYTICS_ENABLED`, `ANALYTICS_PROVIDER_NAME`, `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID`, `ANALYTICS_ALLOWED_HOSTS` (alias `UMAMI_*` acceptés)                                                    |

`env.example` fait foi pour la liste complète.

### Source des offres

Les offres proviennent du jeu de données public **ODWB / Opendatasoft**
« offres-d-emploi-forem », **rapatrié dans la base locale** (`forem_offers`) par une
tâche de synchronisation (`src/lib/server/offers/`). La recherche interroge
PostgreSQL (`/api/offers/search`) et ne touche jamais ODWB : le jeu impose un
plafond de 10 000 appels/jour **partagé entre tous les consommateurs**, qu'une clé
API ne relève pas — un appel par recherche suffisait à l'épuiser.

La synchronisation tourne au démarrage puis toutes les `OFFERS_SYNC_INTERVAL_HOURS`
(défaut 12 h), réessaie toutes les `OFFERS_SYNC_RETRY_MINUTES` (défaut 10 min) en cas
d'échec, et ne supprime jamais les offres existantes si la passe est incomplète.
`ODWB_API_KEY` sert à cette synchronisation uniquement.
Voir [SELF_HOSTING.md](SELF_HOSTING.md) et l'[ADR-0006](docs/adr/0006-cache-budget-offres.md).

## Documentation

- [Index de la documentation](docs/README.md) — point d'entrée
- [Architecture](docs/architecture.md) — couches, cycle d'une requête, conventions
- [Temps réel et cache client](docs/adr/0016-temps-reel-et-cache-client.md) — SSE, TanStack Query, bus Redis-optionnel
- [Observabilité (GlitchTip)](docs/architecture/observability.md) — DSN runtime, erreurs, scrubbing, source maps
- [Plateforme GlitchTip](docs/observability/glitchtip-platform.md) — instance partagée, convention, onboarding
- [Tests](docs/testing.md) — stratégie, couverture, E2E
- [Sécurité](docs/security.md) — contrôles en place et limites · [politique de signalement](SECURITY.md)
- [Dette technique suivie](docs/technical-debt.md) — ce qui est laissé en l'état, et pourquoi
- [Auto-hébergement](SELF_HOSTING.md)
- [API externe](DOCAPI.md)
- [Conformité & RGPD](COMPLIANCE.md)
- [Décisions d'architecture (ADR)](docs/adr/)
- [Contribution](CONTRIBUTING.md)

## Licence

Code : **AGPL-3.0-only** ([LICENSE](LICENSE)).

Les données d'offres éventuellement affichées via le module de recherche restent
sous leurs licences respectives.
