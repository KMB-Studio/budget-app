# Consignes pour KOMBIEN (à respecter à chaque session)

KOMBIEN est une application de gestion de budget (PWA) publiée sur GitHub Pages. Le propriétaire valide **étape par étape** :
ne commencez jamais une étape sans son accord explicite, et ne fusionnez **jamais** dans `main` sans son accord (travail sur une branche + pull request).

## Contraintes non négociables
- **0 € de frais supplémentaires.** Aucun service payant, aucun abonnement.
- **Aucune connexion bancaire.**
- **Aucune donnée financière personnelle dans GitHub** (dépôt public). Données de test **inventées** uniquement ; `npm run garde-donnees` doit passer.
- **Aucune suppression ni modification de fonctionnalité sans l'accord du propriétaire.**
- **Aucun paiement, abonnement ni verrou Premium en version 1** (décision D13). `src/config/entitlements.ts` prépare seulement l'architecture.
- Application **simple et accessible à tous** : textes courts, gros montants, titres et boutons en gras, jamais la couleur seule pour informer, aide sans jargon financier.
- Architecture **évolutive** : identifiants stables (UUID), suppression « douce », numéro de révision, montants en **centimes entiers**, dates du **calendrier local** (AAAA-MM-JJ).
- Ne jamais mélanger démonstration, test et données réelles (trois espaces isolés).

## Langue
Application, documentation, commentaires du code, messages d'erreur et instructions destinées au propriétaire : **en français**.
Noms de dossiers, de fichiers et conventions techniques : en anglais accepté.

## Références
- Décisions : `docs/decisions.md` — Règles financières : `docs/regles-financieres-v1.md` (les corrections C1 à C7 de `docs/decisions.md` priment).
- Architecture : `docs/architecture.md` — Format des sauvegardes : `docs/format-sauvegarde.md`.
- Avant d'écrire les règles financières v2 (étape 2) : lire les **points de vigilance** de `docs/decisions.md` (bornes « au moins / au plus » justifiées, trois « restes » bien distingués, jamais de calcul incohérent présenté comme fiable).
- Copies : les **sauvegardes exportées** de l'utilisateur ne sont **jamais** touchées par l'application ; seules les **copies de sécurité temporaires** internes sont purgées (30 jours).
- Fiches d'essais : `docs/etape-1-recette.md`, `docs/etape-1-1-recette.md`, `docs/etape-1-2a-recette.md`, `docs/etape-1-2b-b0-recette.md`, `docs/etape-1-2b-b1-recette.md`, `docs/etape-1-2b-retrait-b2-recette.md` — signalement de failles : `SECURITY.md`.
- Étape 1.2B : décisions Q1-Q5 et abandon de B2 dans `docs/decisions.md` ; lots B0 (0.1.3), B1 (0.1.4) et corrections (0.1.5) fusionnés ; **B2 (Partager → KOMBIEN sur Android) abandonné par le propriétaire le 8 déc. 2026 et retiré en 0.1.6** : ne pas le reprendre sans demande explicite (la récupération manuelle est la référence). Jamais de `.txt` pour contourner Chrome ; jamais de restauration automatique ; une seule version par lot. **Étape 2 : pas sans autorisation explicite.**
- Étape 1.2A (0.1.2) : D1-D10 dans `docs/decisions.md`. **1.2B et étape 2 : pas sans autorisation explicite.** iPhone : toujours « non testé » ; transfert PC → Android : pas validé tant que le propriétaire ne l'a pas essayé.

## Commandes
`npm ci` · `npm run verifier` (contrôle des données, types, tests unitaires) · `npm run test:e2e` (navigateur) · `npm run build` · `npm run dev`.
