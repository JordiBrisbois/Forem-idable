# Architecture Decision Records

Ce dossier conserve les décisions d'architecture structurantes (ADR) : **le
contexte**, **la décision**, **les conséquences**. Elles documentent surtout les
choix « faits maison » : ils sont **volontaires**, et cet index explique pourquoi.
L'authentification, d'abord maison (ADR-0001), est passée à Better Auth
(ADR-0013) ; les autres briques (CSRF, configuration runtime, wrappers de routes)
restent implémentées à la main.

| # | Décision | Statut |
|---|---|---|
| [0001](0001-auth-maison.md) | Authentification, sessions et CSRF faits maison | Remplacé par 0013 (auth) |
| [0002](0002-wrappers-api.md) | Wrappers de routes API + autorisation centralisée | Accepté |
| [0003](0003-config-runtime.md) | Configuration white-label injectée au runtime | Accepté |
| [0004](0004-vocabulaire-classe.md) | Vocabulaire UI « classe » / modèle technique « group » | Partiellement remplacé par 0014 (UI) |
| [0005](0005-tables-mortes.md) | Suppression des tables inutilisées | Accepté |
| [0006](0006-cache-budget-offres.md) | Cache L1/L2 et budget d'appels ODWB | Accepté |
| [0007](0007-miroir-offres-postgres.md) | Rapatriement du jeu d'offres Forem dans PostgreSQL | Accepté |
| [0008](0008-alertes-email-rgpd.md) | Alertes email sur recherche enregistrée et conformité RGPD | Accepté |
| [0009](0009-panneau-offre-et-page-publique.md) | Panneau d'offre partageable et page publique indexable | Accepté |
| [0010](0010-coherence-vues-offre-mobile.md) | Cohérence mobile des vues d'offre (panneau, carte, page) | Accepté |
| [0011](0011-statistiques-offres.md) | Statistiques des offres : instantanés quotidiens et pages publique/admin | Accepté |
| [0012](0012-offres-similaires.md) | Offres similaires : secteurs, région et contrat, sans personnalisation | Accepté |
| [0013](0013-better-auth.md) | Better Auth, 2FA obligatoire pour coach/admin et journalisation | Accepté |
| [0014](0014-gestion-cohortes.md) | Gestion des cohortes : renommage, programme et manager | Accepté |
| [0015](0015-admin-navigation-et-cohortes.md) | Admin : navigation par section, supervision des cohortes, « responsable » sans droit exclusif | Accepté |
| [0016](0016-temps-reel-et-cache-client.md) | Temps réel et cache client : TanStack Query, SSE métier, bus Redis-optionnel | Accepté |
| [0017](0017-observabilite-glitchtip.md) | Observabilité optionnelle via GlitchTip, plateforme séparée, runtime | Accepté |
| [0018](0018-request-id-access-log.md) | Request ID aller-retour (proxy) et access log applicatif redacté | Accepté |

## Format

Un ADR est **immuable** une fois accepté : pour changer une décision, on ajoute un
nouvel ADR qui « supersede » l'ancien. Format : Contexte · Décision · Alternatives ·
Conséquences.

## Pourquoi documenter le « fait maison »

Plusieurs briques clés (CSRF, injection de configuration, wrappers de routes)
sont implémentées à la main plutôt que via des bibliothèques. C'est un **choix
assumé**, motivé par le contrôle, la surface réduite et la portabilité
auto-hébergée — voir ADR-0001. L'authentification a depuis rejoint Better Auth
(ADR-0013) pour bénéficier d'une bibliothèque auditée sur les briques difficiles à
maintenir seul (TOTP, WebAuthn, sessions), tout en gardant l'autorisation dans le
code applicatif. Les ADR rendent ces raisonnements explicites pour un relecteur
externe, qui peut alors juger le compromis plutôt que supposer un oubli.
