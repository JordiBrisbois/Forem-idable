# Audit UX et conventions d'interface

**Date :** 29 novembre 2026
**Méthode :** connexion réelle au site, captures desktop (1440 × 1000) et mobile
(390 × 844) de l'accueil, des résultats, du panneau d'offre, du compte, de la
sécurité, de l'administration, des statistiques admin et du suivi bénéficiaires.
Aucune erreur console ou exception de page relevée sur ces parcours.

## Ce qui fonctionnait déjà

- Hiérarchie claire sur l'administration et les statistiques, cartes et badges
  cohérents avec shadcn.
- Panneau d'offre lisible, fermeture visible, date de clôture et offres
  similaires.
- Compte découpé en sections (profil, sécurité, alertes, clés API, données).
- États vides explicites et libellés en français.

## Problèmes corrigés

**1. L'accueil mobile enterrait la recherche.** Le titre faisait cinq lignes,
suivi d'un paragraphe et de badges : le champ de recherche n'apparaissait qu'après
un écran entier. La version mobile affiche maintenant un titre court (« Trouvez
votre prochain job. »), sans badges ni paragraphe ; la recherche est visible dans
le premier écran. Le contenu long reste sur `sm+`.

**2. Le formulaire de recherche repoussait les résultats.** Après une recherche
mobile, le formulaire complet occupait ~560 px avant la première offre. Une barre
de résumé (« peintre · 248 offres » + bouton **Modifier**) ouvre le formulaire à
la demande ; il se replie automatiquement à chaque nouvelle recherche. Le desktop
garde le formulaire visible.

**3. Les listes à puces des offres étaient cassées.** Le convertisseur HTML
produisait `•` sur une ligne seule quand un `<li>` contenait un `<p>`. Les puces
sont désormais rattachées à leur texte ; le cache des descriptions a été vidé
pour appliquer le correctif aux offres déjà consultées.

**4. Les actions de résultats s'empilaient en pleine largeur sur mobile.**
« Exporter en CSV » et « Copier la recherche » partagent une ligne à deux
colonnes, ce qui remonte la liste d'une cinquantaine de pixels.

**5. Le KPI « détail complet en cache » était alarmant (0,1 %).** Il est renommé
« Fiches complètes en cache » avec l'explication : les fiches sont chargées à la
demande, ce taux n'est pas un objectif de remplissage.

## Conventions retenues

- **Mobile d'abord pour la recherche** : le champ et les résultats passent avant
  le contenu éditorial ; les formulaires longs sont repliés derrière une action
  explicite.
- **Divulgation progressive** : un seul formulaire de connexion (`AuthFlow`),
  passkey en action principale si le navigateur la supporte, mot de passe en
  second, 2FA ensuite.
- **Un composant, un comportement** : les écrans de connexion de la sidebar et du
  compte partagent le même composant ; les tableaux de bord réutilisent les
  primitives shadcn (Card, Badge, Button, Tabs) plutôt que des styles ad hoc.
- **Une ligne, un détail** : dans les tableaux de gestion (admin et coach),
  cliquer une ligne ouvre un `SheetPanel` de détail ; le menu `...` ne garde que
  les actions immédiates. Un seul geste au lieu d'un empilement de menus.
- **Formulaires en `Field`/`FieldGroup`** : jamais `div` + `Label` empilés, qui
  tassent les champs ; `FieldGroup` fournit le rythme vertical.
- **Erreurs près du champ**, messages génériques, pas de toast pour une erreur de
  formulaire.
- **Pas de console error** : vérifié sur tous les parcours capturés.

## Reste à faire (backlog)

- Raccourci compte/avatar dans la barre mobile (aujourd'hui dans le tiroir).
- Ajouter des libellés visibles aux actions icône du pied de panneau d'offre.
- Navigation par sections dans la page compte (elle est longue).
- Vérifier le contraste des textes secondaires sur le fond crème.
