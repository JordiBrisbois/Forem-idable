# ADR-0013 — Better Auth pour l'authentification, 2FA pour les rôles elevés

## Contexte

L'authentification maison était saine pour un projet solo (scrypt, sessions
hachées, reset à usage unique, limitation de débit, contrôle d'origine), mais il
lui manquait les briques attendues d'un produit : double authentification,
gestion des appareils, vérification d'email, et des tests d'intégration dédiés.
Maintenir soi-même TOTP, WebAuthn et la révocation de sessions finit par coûter
plus cher que d'adopter une bibliothèque auditée.

## Décision

**Better Auth 1.7, self-hosted, dans le Postgres existant.**

- Adaptateur Drizzle, IDs numériques conservés (`users.id`), donc toutes les
  clés étrangères métier restent valides.
- Les comptes existants sont conservés : les hash scrypt historiques restent
  vérifiables, les nouveaux mots de passe utilisent le format Better Auth.
- L'autorisation reste **dans l'application** : rôles `user/coach/admin`,
  matrice de permissions typée, gardes de routes. Better Auth authentifie, il ne
  décide pas qui peut administrer.
- **MFA obligatoire pour coach et admin**, optionnelle pour les utilisateurs :
  TOTP, code par email (repli), codes de secours, appareils de confiance.
- **Passkeys** (WebAuthn) disponibles pour tous. Une passkey vérifiée par
  l'authentificateur (biométrie/PIN) satisfait la MFA des rôles élevés ; la 2FA
  reste la méthode de secours. Le mode utilisé est enregistré par session, donc
  un mot de passe seul ne contourne jamais la règle.
- Les événements d'authentification sont écrits dans `audit_logs` et dans les
  logs structurés, sans jamais contenir de secret.

## Alternatives écartées

- **Auth.js** : le projet a rejoint Better Auth ; son support WebAuthn est
  explicitement expérimental et déconseillé en production.
- **Keycloak / Authentik** : excellents pour du SSO multi-applications, mais un
  service de plus, un second store, et les hash scrypt ne s'importent pas sans
  SPI. Surdimensionné pour une application unique.
- **Clerk / Auth0** : rapides, mais les identités sortent du VPS et le coût
  devient récurrent, ce qui contredit le positionnement self-hosted.
- **Durcir la maison** : possible, mais on garderait la charge de sécurité
  (TOTP, WebAuthn, sessions, tests) et personne d'autre n'aurait relu le code.

## Conséquences

**Positives** : 2FA, sessions par appareil avec révocation, codes de secours,
clés API déjà bonnes, base de tests d'intégration, et une bibliothèque maintenue
par une communauté large.

**Négatives / assumées** :

- Les sessions existantes ne migrent pas : tout le monde se reconnecte une fois.
- Une dépendance de plus (Better Auth), jeune mais très active ; l'autorisation
  reste chez nous pour limiter le lock-in.
- Les hash historiques restent en base jusqu'à la prochaine réinitialisation ;
  `password_hash` est conservé le temps de la transition puis supprimé.
- Les endpoints Better Auth (`/api/auth/*`) existent en plus des wrappers
  audités ; ils sont protégés par le contrôle d'origine et la limitation de débit
  de la bibliothèque.
- `BETTER_AUTH_SECRET` devient un secret critique : sa rotation déconnecte tout
  le monde.

## Sécurité

- Secret de 48 octets, stocké hors du dépôt.
- 2FA staff appliquée à trois endroits : interface, garde API, hook serveur qui
  refuse la désactivation.
- Récupération : codes de secours, ou réinitialisation par un admin
  (`POST /api/admin/users/:id/two-factor`), tracée dans l'audit.
- Aucun mot de passe, code TOTP, code de secours ou jeton de session n'est
  journalisé.

Voir `docs/architecture/auth.md` pour l'architecture, les flux et le runbook.
