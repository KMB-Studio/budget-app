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

## Moteur financier (étape 2)
- Règles de calcul validées le 8 déc. 2026 : `docs/regles-financieres-v2-1.md` (V2.1 révision b : précisions P1 à P5 et T1 à T4 ; les corrections C1 à C7 de `docs/decisions.md` priment sur la V1). Scénarios : `docs/scenarios-etape-2.md`.
- **Temps 2A autorisé seul** (revenus, périodes, charges) : code dans `src/engine/`, tests dans `tests/unit/moteur/`, notes de réalisation dans `docs/moteur-etape-2a.md`, fiche de relecture `docs/etape-2a-recette.md`. **Temps 2B (budgets, dépenses, remboursements), 2C (report, provisions, épargne, bilans), laboratoire OCR et questionnaire de l'étape 3 : pas sans autorisation explicite.**
- Le moteur est **pur** (aucun écran, stockage, horloge ni hasard ; la date du jour est un paramètre), **n'est pas encore branché sur l'application** et **ne reçoit jamais** âge, profil ni accompagnement (un test le vérifie). Montants en centimes entiers. Aucun test existant, aucune ancienne sauvegarde ni aucune protection ne doit être touché.
- **Quatre vérifications du 8 décembre 2026** (`docs/etape-2a-verifications.md`) : sans déclaration « complète » pour les quatre catégories (revenus, charges, épargne, budgets), **le moteur ne donne jamais de reste libre** (R19.3) ; la fiabilité n'est jamais « certaine » au temps 2A ; un versement orphelin avec échéance voisine libre rend la période « à vérifier » (K12, proposée) ; `appliquerRapprochements` ne rattache que ce que l'utilisateur choisit ; prévisions de paie à paie seulement avec `avecPrevisions`. Les règles validées ne sont **pas** modifiées.
- **Corrections du 8 décembre 2026** (`docs/etape-2a-corrections.md`, après validation de D-A1 à D-A7 par le propriétaire) : une saisie à la main (prime, 13ᵉ mois, charge payée) qui ressemble à une échéance libre est **proposée au rapprochement** (K13), jamais rattachée seule, et la période n'a **aucun reste libre** tant que le doute demeure ; une échéance voisine libre au-delà de 45 jours (jusqu'à 366) est proposée mais jamais suggérée ; la complétude peut être datée ; refuser de donner ses économies existantes ne bloque jamais le budget courant. Les sept sujets des prochaines étapes (provisions généralisées, équivalents mensuels, remboursements liés aux charges, projets simultanés, ticket retrouvé, observation sur un cycle complet, première sauvegarde facultative) sont **inscrits, non programmés** : `docs/etape-2-regles-a-venir.md`. **Temps 2A CLÔTURÉ par le propriétaire le 8 décembre 2026.** **Points de vigilance OBLIGATOIRES avant tout raccordement du moteur à l'application** (`docs/decisions.md`, section « Étape 2, temps 2A — clôture… ») : (1) double comptage quand les montants reçus diffèrent fortement des prévus (K13 ne le voit pas au-delà de 15 % / 40 %) ; (2) rattachements incertains au-delà de 366 jours ; (3) seuils de détection des doublons à vérifier lors d'essais de saisie réels. **2B, questionnaire, raccordement du moteur : pas sans autorisation explicite.**

## Moteur financier (étape 2, temps 2B)
- **Lot 2B-1 autorisé seul le 8 décembre 2026** (budgets et dépenses, sans déplacements, remboursements ni bons) : code dans `src/engine/budgets.ts` et `src/engine/budgets-types.ts` (branché sur le calcul 2A par un point d'extension, `calculerBilans` inchangé pour ses appelants), tests dans `tests/unit/moteur/budgets-*.test.ts`, notes de réalisation `docs/moteur-etape-2b1.md`, fiche de relecture `docs/etape-2b1-recette.md`, décisions du propriétaire (M1, M2, M3 = A, A, A) dans `docs/decisions.md`. Programme et règles 2B : `docs/temps-2b-programme.md`, `docs/temps-2b-regles-et-scenarios.md`, points de modèle `docs/lot-2b-1-points-de-modele.md`.
- **2B-2 (déplacements), 2B-3 (remboursements, bons, avoirs) et 2B-4 (chaîne complète, preuves) : une autorisation explicite chacun.** 2C, laboratoire OCR, questionnaire : pas sans autorisation.
- Règles à ne jamais enfreindre dans ce code : une **réservation de budget n'est jamais de l'argent présent sur un compte** (aucun solde bancaire, chaque montant porte sa nature : réservation, calculé ou déclaré ; les mots « en banque » sont interdits pour un montant calculé) ; la part **non confirmée n'est jamais « réellement disponible »** ; une **dépense antérieure au début du suivi garde sa vraie date**, même rattachée volontairement, et n'est jamais rattachée automatiquement ; une date d'effet qui n'est pas un début de période est **refusée, jamais décalée** ; une catégorie n'appartient qu'à un seul budget actif par période (K16) ; **aucune suppression automatique** de doublons.
- Le moteur reste **non branché sur l'application** ; les **trois points de vigilance obligatoires** restent en vigueur (double comptage reçu ≠ prévu, rattachements au-delà de 366 jours, seuils de doublons à vérifier en saisie réelle) : le lot 2B-1 n'en lève aucun. Seuils provisoires à confirmer en essais réels : K14 (15 % / 40 %, 366 jours), doublons (même date, même total, même magasin ou libellé), confirmations.
