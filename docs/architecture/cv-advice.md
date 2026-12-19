# Conseil CV par offre

## Objectif

Sur une offre, l'utilisateur peut déposer son CV PDF et recevoir un retour
structuré : points forts, écarts, mots-clés manquants, réécritures de puces et,
en option, un message de motivation.

Le produit ne prétend pas vérifier les diplômes, agréments ou prérequis
réglementaires.

## Architecture

```
Page offre
  └─ OfferCvAdvice (client)
      ├─ CvAdviceSheet
      │   ├─ upload PDF → POST /api/cv/profile
      │   └─ analyse → POST /api/offers/:id/cv-advice
      └─ AuthRequiredDialog si nécessaire

POST /api/cv/profile
  └─ validation PDF → extraction texte (unpdf) → cv_profiles

POST /api/offers/:id/cv-advice
  └─ cache → quota → offre + CV → fournisseur IA → validation Zod
      → cv_advices + cv_usage
```

Le PDF d'origine n'est jamais stocké. Seul le texte extrait est conservé, avec
possibilité de suppression immédiate.

## Configuration (env uniquement)

```bash
CV_AI_ENABLED=1
CV_AI_API_KEY=...
CV_AI_BASE_URL=https://api.commandcode.ai/provider/v1
CV_AI_MODEL=deepseek/deepseek-v4.1-flash
CV_AI_SESSION_ID=
CV_AI_DAILY_LIMIT=3
CV_AI_MONTHLY_LIMIT=15
CV_AI_TIMEOUT_MS=60000
CV_AI_MAX_CV_CHARS=30000
```

- Le fournisseur doit exposer une API compatible OpenAI
  (`POST {base_url}/chat/completions`).
- Chaque requête envoie l'en-tête `CommandCode-Session-Id` : `CV_AI_SESSION_ID`
  s'il est configuré, sinon un UUID généré pour l'analyse (réutilisé lors du
  retry). Utile pour le fournisseur Command Code, ignoré par les autres.
- La clé, l'URL, le modèle et l'ID de session ne doivent **jamais** être
  modifiables depuis l'admin ni exposés au client : un admin compromis pourrait
  sinon rediriger des CV vers un autre endpoint.
- Les quotas sont des variables d'environnement dans ce MVP. Ils pourront
  passer en base/admin plus tard, avec un plafond global imposé par l'env.

## Quotas et cache

- Défaut : **3 analyses/jour**, **15/mois**.
- Une analyse réussie insère une ligne `cv_usage`.
- Même CV + même offre + même option lettre = résultat en cache, sans consommer
  de quota.
- Rafraîchir le CV change le hash et invalide le cache.
- Supprimer le CV supprime aussi les conseils associés.

## Sécurité et vie privée

- Consentement explicite avant l'upload (case à cocher + champ `consent` exigé
  par l'API).
- PDF : 10 Mo max, 8 pages, texte sélectionnable ; les scans image sont refusés.
- Signature `%PDF-` vérifiée, taille et page limitées.
- Le CV et l'offre sont délimités dans le prompt et traités comme des données :
  toute instruction qu'ils contiennent est ignorée.
- Sortie JSON validée par Zod ; aucune exécution d'outil ni accès réseau par le
  modèle.
- Aucun contenu de CV dans les logs.
- Les erreurs du fournisseur ne renvoient pas son corps brut au client.
- Suppression du CV et des conseils depuis le panneau.
- Aucune inférence d'âge, santé, famille, origine ou syndicat ; le prompt
  l'interdit et les suggestions ne doivent pas fabriquer d'expérience.

## API

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/cv/profile` | statut, profil (métadonnées), quotas |
| POST | `/api/cv/profile` | multipart `file` + `consent=true` |
| DELETE | `/api/cv/profile` | supprime CV + conseils |
| GET / POST | `/api/cv/profiles` | liste / crée un profil CV (jusqu'à 5) |
| PATCH / DELETE | `/api/cv/profiles/[profileId]` | renomme / supprime un profil |
| POST | `/api/offers/:id/cv-advice` | `{ includeLetter }` |

Les variables de configuration complètes (`CV_AI_*`, plafonds par utilisateur et
budget global mensuel) sont documentées dans `env.example`.

## Limites connues

- Les offres Forem sont parfois courtes : la qualité du conseil dépend de la
  description disponible.
- La lettre est optionnelle : via une agence, un message court et des puces CV
  ciblées sont souvent plus utiles.
- Le modèle peut se tromper ; l'UI demande explicitement de vérifier chaque
  suggestion et rappelle les prérequis réglementaires.
- Le quota est vérifié avant l'appel ; deux requêtes strictement concurrentes
  peuvent le dépasser d'une unité. Le rate limit par minute limite ce cas.
