# Full code review — novembre 2026

**Périmètre :** architecture, sécurité, API, dépendances, qualité, tests, UX, exploitation.
**Méthode :** lecture des zones sensibles, mesures statiques, audit npm, revue des
routes et des gardes, tests, build, CI, vérifications en production.
**Verdict :** aucune faille critique ouverte après exécution du plan. Les points
restants sont des améliorations de structure ou de couverture, listés en fin de
document et assumés.

## Mesures

| Indicateur | Valeur |
|---|---|
| Routes API | 93 |
| Fichiers de test | 101 (93 exécutés, 8 intégrations Postgres/Redis en CI) |
| Tests | 438 unitaires/composants + intégrations CI |
| Couverture locale (sans intégrations) | ~30 % statements |
| `any` TypeScript | marginal (surtout des `ANY(...)` SQL) |
| Vulnérabilités prod | 4 modérées, transitives via `drizzle-kit` (dev server esbuild), non atteignables au runtime |
| Next.js | 16.4.6 (5 avis modérés corrigés) |

## Constats et plan exécuté

### P0 — corrigés

**1. Next.js 16.4.3 exposé à des avis modérés** (divulgation de cache, cookie
Edge, bypass SVG, etc.). Passage à **16.4.6** et `eslint-config-next` 16.4.6.
Vérifié par build et CI.

**2. SSRF dans le scraper Scout.** `scrapeEmails` suivait n'importe quelle URL
issue d'OpenStreetMap ou d'une page tierce, y compris `localhost`, le réseau
Docker ou `169.254.169.254`, et suivait les redirections. Ajout de
`src/lib/server/ssrfGuard.ts` :

- http(s) uniquement, ports 80/443, pas d'identifiants dans l'URL ;
- refus de localhost, `.local`, `.internal`, des IP privées/bouclage/link-local
  et des adresses résolues privées ;
- **redirections non suivies** (`redirect: "manual"`), taille de page plafonnée à
  2 Mo, timeout conservé ;
- chaque lien de contact et chaque chemin de contact repasse par la garde.

Tests dédiés (`ssrfGuard.test.ts`) sur IP privées, protocoles, identifiants,
hôte inexistant.

### P1 — corrigés

**3. Bypass de test 2FA activable en production.** `AUTH_DISABLE_2FA_ENFORCEMENT`
était lu directement. Il passe par `isMfaEnforcementDisabled()` : actif seulement
hors production ou avec `E2E_REAL_DB=1`. Un environnement de production ne peut
plus désactiver la garde par accident.

**4. Corps JSON non borné.** `readValidatedJson` lit maintenant le corps en texte
et refuse au-delà de **1 Mo** (en-tête et taille réelle), avant `JSON.parse`.

**5. Passwords et tokens non bornés.** Les schémas de mot de passe limitent à
**128 caractères** (min 8) ; le token de désinscription est refusé au-delà de 256
caractères.

**6. Proxy PDF sans limite.** Ajout d'une limite **30 req/min/IP**, timeout de
8 s, plafond de **10 Mo**, vérification du content-type et log structuré à la
place de `console.error`.

**7. Limites de débit trop globales.** L'API externe garde 600 req/min globales
et ajoute **120 req/min par clé** (un intégrateur ne peut plus affamer les
autres). La désinscription d'alerte est limitée à 30 req/min/IP.

**8. Dépendances de build dans le runtime.** `shadcn` et `drizzle-kit` sont
passés en `devDependencies`. Les 4 avis modérés restants viennent d'`esbuild`
dans l'outillage `drizzle-kit` (serveur de dev), non chargé par l'application ;
le garde CI ne bloque que high/critical et le sujet est documenté.

### P2 — backlog assumé (non bloquant)

- `locationCache.ts` embarque un jeu de données statique de 50 Ko.
- Couverture globale ~30 % : les modules critiques (auth, permissions, SSRF,
  offres, stats, RGPD) sont testés ; les composants UI purs le sont moins.
- Montées majeures non urgentes : `lucide-react` 1.x, `typescript` 7, `jsdom` 31.
- Vérification d'email à l'inscription non activée.
- Découpage des gros composants admin (17–19 Ko) et navigation par sections du
  compte.

## Sécurité — points vérifiés sans correction nécessaire

- En-têtes CSP, HSTS, `X-Frame-Options`, `Referrer-Policy`, Permissions Policy.
- Cookies de session Better Auth (`httpOnly`, `Secure`, prefix `__Secure-`),
  sessions hachées, révocation, 2FA par session (`mfa_method`), passkey avec
  vérification utilisateur, appareils de confiance révocables.
- CSRF par contrôle d'origine sur les routes à cookie ; API externe par clé
  Bearer hachée, expirante, révocable, limitée aux rôles coach/admin.
- Requêtes SQL paramétrées ; les rares concaténations sont des clauses internes
  fixes (pas d'entrée utilisateur).
- CSV : neutralisation des formules (`=`, `+`, `-`, `@`) déjà en place.
- `dangerouslySetInnerHTML` limité au JSON-LD échappé, à la config runtime
  sérialisée et aux variables de thème.
- Pas de secret dans le dépôt ; `.env` ignoré ; `env.example` sans valeur.

## Vérifications finales

- `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`.
- `npm run audit:prod` (high/critical bloquants).
- CI complète : quality, E2E, Postgres, Redis, Docker.
- Post-déploiement : `/api/health`, `/stats`, login admin, garde 2FA, PDF et
  endpoints publics.

## Suivi

Les P2 ci-dessus sont des améliorations, pas des défauts de sécurité ou de
correction. Si l'un devient prioritaire (CSP à nonce, découpage du schéma,
vérification d'email), il doit faire l'objet d'un lot dédié avec ses tests.
## Limites connues et résiduelles

- **DNS rebinding** : l'URL et les adresses résolues sont validées avant le
  `fetch`, et les redirections ne sont pas suivies. Une résolution qui changerait
  entre la validation et la connexion reste théoriquement possible ; l'épingler
  demanderait un agent HTTP avec `lookup` contrôlé (`undici`). Risque accepté pour
  une extraction d'emails en lecture seule, à réévaluer si le scraper devient
  critique.
- **Désinscription par GET** : un scanner d'emails qui précharge les liens peut
  déclencher la désinscription. C'est le compromis habituel d'un lien RGPD en un
  clic ; une page de confirmation serait plus sûre mais ajoute une étape.
- **Préfixe du cookie d'appareil de confiance** : la révocation cible
  `better-auth.trust_device` (et sa variante `__Secure-`). Si un `cookiePrefix`
  personnalisé est introduit, ce nom devra être centralisé.
- **`AUTH_DISABLE_2FA_ENFORCEMENT`** reste un drapeau de test côté client
  (`NEXT_PUBLIC_*`) ; la garde serveur, elle, est verrouillée hors E2E.
## Lot complémentaire exécuté

**Découpage du schéma.** `schema.ts` (1 000 lignes) est devenu un barrel de six
modules par domaine : `identity`, `applications`, `coaching`, `messaging`,
`offers`, `admin` sous `src/lib/server/schema/`. Vérification décisive :
`drizzle-kit generate` répond **« No schema changes, nothing to migrate »**, donc
la base est strictement identique.

**CSP à nonce.** La CSP statique de `next.config` est remplacée par une CSP
générée par requête dans `proxy.ts` :

- nonce aléatoire par requête, transmis par `x-nonce` et par l'en-tête CSP de
  requête (Next estampille ses scripts) ;
- `script-src 'self' 'nonce-…' 'strict-dynamic'`, `unsafe-eval` uniquement en
  développement ;
- nonce ajouté aux scripts inline du layout, du thème (`next-themes`) et du
  JSON-LD des offres ;
- vérifié au navigateur : aucune violation CSP sur `/`, `/about`, `/privacy`.
**Découpage d'`applicationStore`.** Le module de 770 lignes est devenu une
façade de 25 lignes sur cinq modules : `types`, `mapping`, `queries`, `notes` et
`mutations`. Les exports publics et les tests existants sont inchangés.