# Refonte compte et CV multiples

## Objectif

- moderniser `/account` en sections navigables ;
- gérer jusqu'à 5 CV ;
- choisir le CV analysé depuis la page offre et le sidepanel de recherche ;
- conserver les quotas et le cache par CV.

## Livré

### Données

- `cv_profiles` : `label`, `is_default`, unicité `(user_id, content_hash)`,
  index partiel sur le défaut, limite 5 sous verrou utilisateur ;
- `cv_advices.profile_id` avec suppression en cascade ;
- migration `0029`, backfill du CV existant et des conseils.

### API

- `GET /api/cv/profile` : statut + liste + quotas ;
- `POST /api/cv/profiles` : upload avec label et consentement ;
- `PATCH /api/cv/profiles/:id` : renommage / défaut ;
- `DELETE /api/cv/profiles/:id` : suppression du CV et de ses conseils ;
- `POST /api/offers/:id/cv-advice` : `profileId` optionnel.

### UI

- `CvProfilesSection` : compteur n/5, défaut, renommage, suppression, upload ;
- `CvUploadDialog` partagé ;
- sélecteur de CV dans le panneau offre, défaut présélectionné ;
- `/account` en sections : Vue d'ensemble, Profil, Mes CV, Alertes, Sécurité,
  Données, API ; état dans `?section=`.

### Vérifications

- 497 tests, lint/build, CI 5/5 ;
- migration testée sur base vierge ;
- production : compte, onglets, CV par défaut, sélecteur de deux CV.
