# Instructions agents (IA incluses)

Ce dépôt suit des conventions normatives dans `CONTRIBUTING.md` — les lire avant
tout changement. Points qui s'appliquent à **toute** nouvelle fonction :

- **Observabilité obligatoire (même PR)** : toute nouvelle route API, tout
  nouveau worker/job et toute nouvelle intégration externe (IA incluse) suit la
  checklist « Observabilité — procédure obligatoire » de `CONTRIBUTING.md` et la
  section « Procédure pour toute nouvelle fonction » de
  `docs/architecture/observability.md` (+ ADR-0017/0018).
  - Route authentifiée/Bearer → `withSessionHandler` / `withExternalHandler`
    (header `x-request-id`, body d'erreur et access log `request_completed`
    fournis par le wrapper — ne pas les réécrire).
  - Route manuelle/publique/stream → template littéral dans logs/captures,
    capture `captureServerException` seulement pour erreur inattendue attrapée.
  - Erreur métier attendue (`AppError` 4xx) → réponse propre, **aucune** capture
    GlitchTip. Inattendue (5xx/crash) → capture best-effort. Échec amont attendu
    (quota/retry/skip) → `warn`, pas de GlitchTip.
  - Jamais dans logs/GlitchTip : email, cookie, header, body, query string, URL
    brute, pathname à segment secret, IP/id bruts, prompt/réponse IA, contenu
    utilisateur, token, DSN, clé fournisseur. Utiliser `getHashedUserId`,
    `getHashedIp`, `toLogRoute` ; sans `AUDIT_HASH_SECRET`, omettre le champ.
  - Nouvelle config → env var opt-in documentée dans `env.example` au même PR,
    défaut sûr, app fonctionnelle sans elle. Aucun secret en dur ; observabilité
    best-effort, jamais de `throw`.
  - Tests exigés : statut/header/access log redacté, capture no-op désactivé et
    activé (mock), absence de PII/secret dans les sorties, 4xx métier non
    capturée. Vérifier lint + typecheck + tests + build avant de déclarer fini.
- **Temps réel** : mutation visible par un autre utilisateur → publier un
  `RealtimeEvent` depuis la fonction domaine après commit (`void notify…()`),
  signal seulement (jamais les données) ; voir ADR-0016.
- **Doc dans le même PR** : décision structurante → ADR ; garder alignés
  `README.md`, `SELF_HOSTING.md`, `DOCAPI.md`, `COMPLIANCE.md`, `env.example`.
  Jamais de secret committé.
