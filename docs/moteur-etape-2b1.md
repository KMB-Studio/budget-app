# Moteur financier — étape 2, temps 2B, lot 2B-1 (budgets et dépenses) : notes de réalisation

Lot **autorisé seul** par le propriétaire le 8 décembre 2026 (14 h 24 UTC), après validation des trois points de modèle (A, A, A : `lot-2b-1-points-de-modele.md`, décisions dans `decisions.md`). **Le moteur reste pur et non branché sur l'application** : aucun écran, aucune sauvegarde, aucune table, aucune version modifiée. Les **2B-2** (déplacements), **2B-3** (remboursements, bons, avoirs) et **2B-4** (chaîne complète) ne sont **pas** commencés.

## Ce que le lot ajoute

| Besoin | Où |
|---|---|
| Budgets à dotation datée, cumulés, archivables ; quatre méthodes = formes de budgets (R4.1 à R4.15) | `src/engine/budgets.ts`, types dans `src/engine/budgets-types.ts` |
| Dépenses ventilées par parts, hors budget, dépassements payés par le reste libre (R4.4, R4.5, R5) | idem |
| Part sûre / non confirmée par tranches de période, « réellement disponible » (R4.14, point de modèle 1) | idem |
| Confirmations « j'ai noté toutes mes dépenses » qui tombent (R11.10, R12.8, T5) | idem |
| Dates d'effet = débuts de période, refusées sinon ; `comparerBudgets` (point de modèle 2) | idem |
| Dépense avant le début du suivi : à part, rattachable sur choix, vraie date (point de modèle 3) | idem |
| K2, K8, K14 (dépense qui ressemble à une charge), K16 (catégorie dans deux budgets) | `budgets.ts` et `calcul.ts` |
| Doublons probables (R5.10), tickets retrouvés (R5.8) | `budgets.ts` |

## Comment c'est branché dans le calcul du temps 2A (sans le dupliquer)

- `calculerBilans` (2A) est **inchangé** pour ses appelants : il délègue à `calculerBilansAvecExtension(faits, options, extension?)`. **Sans extension, rien ne change** (les 479 tests existants passent sans modification).
- `calculerBilansAvecBudgets(faits, faitsBudgets, options)` (`budgets.ts`) donne au calcul une extension qui reçoit les périodes et ajoute : les incohérences K2, K8, K16 ; le **reste libre payé en plus des dotations** (hors budget + dépassements : `depensesSurResteLibre`) ; les propositions K14.
- **Même code de rapprochement que K13** : la recherche de candidats a été extraite en fonctions partagées (`chercherCandidats`), **mêmes seuils, même résultat pour K13** (vérifié par les tests du 2A). K14 y ajoute le filtre « même catégorie que la charge » et le rayon de 366 jours.
- Une **part de dépense rattachée** à une échéance de charge devient un **versement** de cette échéance (compté une fois, comme le paiement d'une charge) ; la part n'est plus une dépense.
- `options.budgetsReserves` est **refusé** quand des budgets sont fournis (une seule source pour les dotations). Les dotations viennent des budgets.
- `appliquerChoixDepenses` rend de **nouveaux** faits (rattacher une part, « c'est distinct », « c'est un doublon », compter dans la première période) ; `comparerBudgets` explique un changement de budgets.

## Le modèle des budgets en bref

Pour chaque budget et chaque période : `disponible = dotation + cumulé` ; la dépense consomme **le sûr d'abord, le plus ancien d'abord**, puis le non confirmé ; `restant = disponible − dépensé` (jamais négatif) ; le dépassement est payé par le reste libre. **Équation de conservation (T6)**, au centime quand il y a un reste libre :
revenus + cumulés entrants = charges + épargne + dépenses dans les budgets + hors budget + restants + reste libre. Un budget archivé garde son restant (dotation 0, aucune dépense, aucun mouvement automatique).

## Limites connues (écrites, pas cachées)

- **Hors du lot** : déplacements entre budgets, vers le reste libre ou l'épargne (K15, K17, S-216, S-219, S-223 avec déplacement, S-224 g) ; remboursements, bons, avoirs (K11) ; report du reste libre, provisions, soldes d'épargne, fiabilité « certaine » (2C).
- **Les trois points de vigilance restent obligatoires** (`decisions.md`) : K14 ne voit rien au-delà de 15 % / 40 % d'écart ; rien n'est proposé au-delà de 366 jours ; tous les seuils sont **provisoires jusqu'aux essais de saisie réels** (décision du 9 décembre 2026, 15 h 19 UTC : **R5.9 conserve la détection jusqu'à 366 jours, sans suggestion au-delà de 45 jours**, rédaction harmonisée avec S-217 d ; le code n'a pas changé, deux tests de bornes l'épinglent).
- **Une seule alerte par charge sans catégorie** (`chargesSansCategorie` : une entrée par charge avec ses périodes ; une anomalie ; une incohérence K18 par charge et par période) ; la saisie des dépenses n'est jamais bloquée, seul le reste libre des périodes concernées est retenu ; indiquer la catégorie de la charge lève tout.
- Une charge ou un crédit **sans catégorie** rend K14 impossible : depuis la vérification du 9 décembre 2026, la période où elle a une échéance libre et où une dépense avec catégorie est comptée est « à vérifier » (**K18**), jamais d'un double comptage silencieux. Une **part sans catégorie** est comparée aux charges sur le montant et la date (45 jours, montant connu), sans jamais de suggestion.
- K16 est levé dès qu'un chevauchement existe dans la période, même sans dépense dans la catégorie (choix prudent, provisoire).
- De paie à paie, **tant qu'aucune paie n'est saisie**, le temps 2A ouvre une période **provisoire** au début du suivi (`periodeProvisoire: true`, fin seulement prévue) : les dépenses datées dedans y sont comptées. Dès que la paie est saisie, la première période commence à cette paie et les dépenses plus anciennes passent « à part », avec leur vraie date (à expliquer à l'écran). Une dépense ne crée, n'étend ni ne déplace jamais une période.
- **Déficits** : un reste libre négatif est exact, non reporté (le report est le temps 2C) ; `null` veut dire « aucun reste libre » (doute non levé), jamais « déficit ».
- Les instants des confirmations et des modifications sont des **faits** (AAAA-MM-JJTHH:MM:SSZ, heure universelle) : le moteur n'a pas d'horloge.
