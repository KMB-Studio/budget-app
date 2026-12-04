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

## Commandes
`npm ci` · `npm run verifier` (contrôle des données, types, tests unitaires) · `npm run test:e2e` (navigateur) · `npm run build` · `npm run dev`.
