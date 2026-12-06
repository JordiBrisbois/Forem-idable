# Compte et CV multiples

## Objectif

La page `/account` passe d'une pile de cartes à des sections navigables. Un
utilisateur peut conserver jusqu'à **5 CV**, en choisir un par défaut, et
sélectionner le CV utilisé pour chaque conseil sur une offre.

## Modèle

### `cv_profiles`

- `label` : nom lisible (« DevOps junior ») ;
- `is_default` : un seul CV par défaut par utilisateur (index partiel) ;
- `UNIQUE (user_id, content_hash)` : un même texte de CV n'occupe pas deux slots ;
- maximum **5** vérifié dans une transaction avec verrou sur la ligne utilisateur.

### `cv_advices`

- `profile_id` : lien vers le CV utilisé, supprimé en cascade ;
- la clé de cache reste `(user, offer, profile_hash, include_letter)` avec une
  version de prompt.

## API

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/cv/profile` | statut, liste des CV, quotas |
| POST | `/api/cv/profiles` | upload multipart + `label` + `consent=true` |
| PATCH | `/api/cv/profiles/:id` | renommer ou définir par défaut |
| DELETE | `/api/cv/profiles/:id` | supprimer le CV et ses conseils |
| POST | `/api/offers/:id/cv-advice` | `{ profileId?, includeLetter }` |

L'ancien endpoint `/api/cv/profile` reste un alias du CV par défaut pour les
clients existants.

## UX compte

Sections : Vue d'ensemble, Profil, Mes CV, Alertes, Sécurité, Données, API
(coach/admin). L'état est conservé dans `?section=`.

La section **Mes CV** affiche le compteur `n/5`, le CV par défaut, et les actions
renommer, définir par défaut, supprimer. L'upload demande un nom et le
consentement.

## UX offre

Le panneau `/offres/[id]` et le sidepanel de recherche proposent :

- le CV par défaut présélectionné ;
- un sélecteur si plusieurs CV ;
- « Ajouter un CV » tant que la limite n'est pas atteinte ;
- le choix est local à l'analyse : changer de CV invalide l'avis affiché.

## Vérifications

- migration `0029` testée sur base vierge ;
- tests d'intégration : défaut unique, doublon de hash, limite 5, suppression et
  promotion du défaut, suppression des conseils ;
- tests du compte et du composant de résultat.
