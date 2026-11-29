# Architecture — panneau d'offre et page publique

## Composants

```
components/ui/
  sheet.tsx            primitive + tailles sémantiques (sm…full)
  sheet-panel.tsx      composite : en-tête fixe / corps défilant / pied collant

features/jobs/
  hooks/useOfferPanel.ts     résout l'offre depuis ?offre= (liste ou API)
  hooks/useOfferDetails.ts   cache module, single-flight, prefetch
  components/offer-panel/
    OfferPanel.tsx           hôte Sheet (chrome, actions)
    OfferDetailView.tsx      contenu partagé avec la page + squelette

app/offres/[id]/page.tsx     page publique (JSON-LD, canonical)
app/api/offers/[id]/route.ts API de détail (cache, rate limit)
lib/server/offers/
  detail.ts                  normalisation Forem, HTML → texte
  detailService.ts           cache, SWR, single-flight, concurrence
```

## Contrat d'URL

| Paramètre | Rôle |
|---|---|
| `kw`, `bm`, `goal`, `loc`, `ct` | recherche |
| `tri`, `page`, `taille`, `regime`, `secteur`, `langue`, `lat`, `lon`, `rayon` | vue des résultats |
| `offre` | offre ouverte dans le panneau |

`?offre=` est écrit par `useHomePageState` (`openJobDetails` / `closeJobDetails`)
et relu par `useOfferPanel`. Toute modification de recherche ou de vue ferme le
panneau : le lien reste cohérent avec la liste affichée.

## Cache

| Niveau | Durée | Où |
|---|---|---|
| Client (module) | 10 min | `useOfferDetails` |
| HTTP | 5 min | `cache-control` de la route |
| Serveur (Postgres) | 7 j (Forem) / 24 h (miroir) | `forem_offer_details` |
| Page publique | rendu dynamique | `dynamic = "force-dynamic"` |

Un appel au Forem n'a lieu que sur cache manquant ou périmé (rafraîchissement en
tâche de fond). Aucun préchargement n'est déclenché par l'affichage d'une liste.

## Fermeture

Le panneau occupe tout l'écran en mobile : la croix de fermeture est donc une
sortie obligatoire. Elle est rendue au-dessus de l'en-tête sticky (`z-20`), avec
une cible tactile de 36 px et le libellé « Fermer le panneau » ; sans ce
z-index, l'en-tête la recouvrait et le panneau plein écran devenait un cul-de-sac.
Échap reste disponible au clavier.

## Date de clôture et offres similaires

La date de fin de diffusion devient un badge près du titre (`Dernier jour`,
`Clôture dans 3 j`, rouge sous 7 jours) : c'est l'information qui crée
l'urgence, elle n'a pas à être enterrée dans les informations complémentaires.

Un bloc « Offres similaires » (3 offres, secteurs partagés puis région et
contrat) ferme le panneau et la page publique. Dans le panneau, un clic recharge
l'offre dans le même panneau et met l'URL à jour ; sur la page, ce sont des liens
vers les pages dédiées. Voir l'ADR-0012.

## Actions et mobile

`OfferActions` est partagée par le panneau et la page : une action primaire
pleine largeur, puis Email / PDF / Forem en icônes sur mobile (libellés à partir
de `sm`). La primaire est « Ajouter au suivi » dans l'application et « Postuler
sur le Forem » sur la page publique.

La carte mobile (`JobMobileCard`) tient en une ligne de métadonnées, un titre et
une rangée d'actions ; la carte entière ouvre le panneau et se comporte comme un
bouton au clavier.

## Retour et défilement

- le panneau transmet `?from=<recherche>` (chemin relatif validé) à la page
  publique, qui affiche « Revenir à la recherche » ; sans `from`, elle propose
  « Voir d'autres offres » ;
- `useScrollToResults` ramène la liste dans la vue au changement de page, de tri,
  de filtres ou de rayon, seulement si son haut est déjà sorti de l'écran, et
  sans animation si `prefers-reduced-motion` est actif.

## Accessibilité

Le panneau est un `Dialog` Radix : titre (`SheetTitle`) et description
(`SheetDescription`) obligatoires, piège de focus, fermeture par `Échap`, retour
du focus sur la ligne déclencheuse (`closeJobDetails`). La page publique a un
`h1` unique et un lien de retour.

## SEO

- `generateMetadata` : titre, description tronquée, canonical, Open Graph.
- JSON-LD `JobPosting` : `datePosted`, `validThrough`, `employmentType`,
  `hiringOrganization`, `jobLocation`, `directApply: false`.
- `sitemap.xml` : accueil + pages statiques + offres **déjà en cache**.
- `robots.txt` : les espaces privés (`/admin`, `/account`, `/api`…) sont exclus.
