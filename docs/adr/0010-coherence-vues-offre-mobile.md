# ADR-0010 — Cohérence des vues d'offre sur mobile

## Contexte

La revue mobile a montré cinq problèmes, tous liés à des écrans qui avaient
divergé :

1. dans le panneau, l'en-tête (titre + badges + bouton « Ouvrir dans un onglet »)
   et le pied (quatre boutons pleine largeur) mangeaient la place de la
   description ;
2. la même offre ouverte dans un nouvel onglet affichait une page structurée
   différemment (grand en-tête, bouton en haut, actions éclatées) ;
3. le lien « Revenir à la recherche » apparaissait même quand on arrivait d'un
   lien externe, où il n'y a pas de recherche à retrouver ;
4. chaque carte d'offre du listing empilait quatre boutons et répétait la date,
   pour ~300 px de haut ;
5. changer de page ne ramenait pas en haut de la liste, ce qui est très gênant
   sur mobile où la pagination est en bas.

## Décisions

**Une seule barre d'actions.** `OfferActions` est utilisée par le panneau et par
la page publique : une action primaire pleine largeur, puis des actions
secondaires icônes (Email, PDF, Forem) dont le libellé n'apparaît qu'à partir de
`sm`. La primaire dépend du contexte — « Ajouter au suivi » dans l'application,
« Postuler sur le Forem » sur la page publique — mais la forme est identique.

**Un en-tête compact.** Le panneau utilise les mêmes paddings que la page
(`px-4 py-3` en mobile, `sm:` au-delà), la date de publication passe en
`sm:` uniquement, et « Ouvrir dans un onglet » devient une icône accessible
(`aria-label`) sur mobile.

**La carte mobile tient en un écran.** Une ligne de métadonnées (contrat, date,
case « Comparer »), un titre sur deux lignes, entreprise · lieu sur une ligne, une
seule rangée d'actions. La carte entière ouvre le panneau (`role="button"`,
clavier inclus) ; les contrôles internes stoppent la propagation. La date en
double et le bouton « Détails » redondant ont disparu.

**La page publique reprend la structure du panneau.** Même en-tête, même corps,
même barre d'actions, dans des cartes aux mêmes rayons et paddings.

**Retour contextuel.** Le panneau transmet l'URL de recherche courante dans
`?from=` (chemin relatif, validé : commence par `/`, pas `//`, longueur bornée).
La page affiche « Revenir à la recherche » si `from` est présent, sinon « Voir
d'autres offres » vers l'accueil.

**Retour en haut de liste.** `useScrollToResults` ramène la liste dans la vue
quand la page, le tri, les filtres ou le rayon changent, **uniquement** si le
haut de la liste est déjà sorti de l'écran. Le défilement est instantané si
`prefers-reduced-motion` est actif.

## Conséquences

**Positives** : moins de variantes d'affichage, plus de place pour le contenu,
un retour qui ne ment pas sur la provenance, et une pagination qui ne laisse plus
le lecteur au bas d'une page neuve.

**Négatives / assumées** : la barre d'actions du panneau et celle de la page
n'ont pas exactement la même action primaire (suivi vs candidature), ce qui est
une différence de contexte et non de style. Les libellés des actions secondaires
sont masqués sur mobile : les icônes sont doublées d'un `aria-label` et d'un
`title`.
