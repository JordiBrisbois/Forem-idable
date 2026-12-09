# Architecture — statistiques des offres

## Flux

```
sync ODWB ──► forem_offers (miroir)
                   │
                   ├─► refreshOfferStats()  (fin de sync, ou admin)
                   │        ├─ backfillHistory(90 j)   jours manquants
                   │        └─ computeTodaySnapshot()   upsert du jour
                   │
                   └─► forem_offer_stats_daily (1 ligne / jour)
                            │
              /stats ◄──────┴──────► /admin/stats
              (serveur, ISR)         (qualité en direct)
```

## Données

| Table | Rôle |
|---|---|
| `forem_offers` | Miroir des offres (source des agrégats) |
| `forem_offer_details` | Cache du détail complet ; sert au taux de couverture |
| `forem_offer_stats_daily` | Instantané quotidien : compteurs + répartitions JSONB |

Champs de l'instantané : `total_offers` (nullable), `new_offers`,
`published_offers`, `expiring_soon`, `by_contract`, `by_regime`, `by_region`,
`by_sector`, `by_language`, `by_commune`, `top_employers`,
`languages_by_region`, `details_cached`, `computed_at`.

## Points de rafraîchissement

1. **Fin de synchronisation** (`runOffersSync`) : appel best-effort ; une erreur
   de stats ne fait jamais échouer la sync (événement `stats.refresh_failed`).
2. **Admin** : `POST /api/admin/stats/refresh` recalcule l'instantané, publie
   `stats.changed` aux admins, puis l'UI fait `router.refresh()`. Les autres
   onglets `/admin/stats` ouverts reçoivent l'événement et se rafraîchissent aussi
   via `RealtimeProvider`. La page publique `/stats`, elle, reste servie par
   l'instantané et le cache (60 s mémoire / 300 s Redis) : aucun flux SSE ne la
   pousse.

## Calculs notables

- **Régions** : regroupement Wallonie / Flandre / Bruxelles-Capitale à partir de
  `region` (« Belgique, Province du Hainaut, RÉGION WALLONNE »).
- **Expiration** : `payload->>'datefindiffusion'` accepté en `JJ/MM/AAAA` ou ISO,
  fenêtre de sept jours.
- **Langues par région** : `unnest(languages)` croisé avec la région, trois
  langues retenues par région pour rester lisible.
- **Employeurs** : nom normalisé absent → exclu ; les agences d'intérim dominent
  et c'est dit explicitement sur la page.

## Rendu

- `/stats` : composant serveur, `force-dynamic`, lecture de l'instantané et de
  l'historique, graphiques clients (`StatsTrendChart`, `StatsContractChart`,
  `StatsBarChart`, `StatsLanguagesChart`).
- `/admin/stats` : composant serveur protégé (`getCurrentUser` + `isAdmin`),
  compteurs de qualité en direct, bouton de recalcul.
- Accessibilité : chaque graphique porte un résumé textuel ou un tableau
  `sr-only` ; les barres ont des libellés lisibles plutôt que des infobulles
  seules.

## Filtres et cache

`parseStatsFilters` lit `contrat` (liste), `mode=exclude` et `region` depuis
l'URL ; `computeTodaySnapshot(now, filters)` et `computeFilteredHistory`
appliquent le même fragment SQL à tous les agrégats. Seul le calcul **sans**
filtre est écrit dans `forem_offer_stats_daily` : une vue filtrée est mise en
cache mais ne doit jamais devenir la référence du jour.

`getOfferStatsCached(filters)` sert d'abord la mémoire (60 s), puis Redis si
configuré (300 s, clé versionnée), puis calcule. `refreshOfferStats` vide la
mémoire et incrémente la version Redis : toutes les combinaisons sont invalidées
sans SCAN. Sans Redis, le cache mémoire suffit.

## Export

`GET /api/offers/stats/csv` exporte l'instantané courant en CSV (sections
contrat, régime, région, secteur, langue, commune, employeur). Les parts sont
incluses et les libellés contenant des virgules sont échappés.

## Limites assumées

Pas de salaire (absent du jeu de données), pas de demande (candidatures privées),
pas de stock historique avant le miroir, et aucune donnée personnelle dans les
agrégats publics.
