# Moteur financier — étape 2, temps 2B, lot 2B-3 (remboursements, bons d'achat, avoirs) : notes de réalisation

Lot **autorisé seul** par le propriétaire le 9 décembre 2026 (20 h 15 UTC), **programmé** après la validation des six points de modèle (M8 à M13 = A, A, A, A, A, A : `lot-2b-3-points-de-modele.md`) et du **sixième point de vigilance**, le 10 décembre 2026 (15 h 38 UTC). **Le moteur reste pur et non branché sur l'application** : aucun écran, aucune sauvegarde, aucune table, aucune version modifiée. Le **2B-4** (chaîne complète, preuves, revue de la limite de six déplacements, enchaînements remboursements × déplacements × confirmations) **n'est pas commencé**.

## Ce que le lot ajoute

| Besoin | Où |
|---|---|
| Remboursements d'une dépense, d'une charge, sans origine ; coût net ; A1 ; K8 (deux dépenses) | `src/engine/budgets.ts` (`placerRemboursements`, `calculerCoutsNets`, `calculerCoutsNetsCharges`, `ajouterAvertissementsA1`) ; types dans `src/engine/budgets-types.ts` (`Remboursement`, `RemboursementsPeriode`, `CoutNetDepense`, `CoutNetCharge`…) |
| Retour de l'argent libéré dans un budget (M10 corrigé) | `budgets.ts` (`restituer`, `Suivi.consomme`) |
| Une confirmation tombe si un remboursement change sa couverture (M11) | `budgets.ts` (`confirmationValide`) |
| Prorata au plus grand reste ; argent payé par ligne d'un ticket avec bon (M12, M13) | `src/engine/remboursements.ts` (`repartirAuPlusGrandReste`, `ventilerArgentPaye`) |
| Bons d'achat et avoirs : moyen de paiement, K2 ajusté, K11, crédit restant, bon acheté sans dépense d'achat signalé | `budgets.ts` (`lireBons`, `calculerCredits`), fait `Depense.paiementsParBon` |

## Comment c'est branché (sans toucher au reste)

- Deux faits **facultatifs** dans `FaitsBudgets` : `remboursements` et `bons` (et `paiementsParBon` sur une dépense). **Sans eux, rien ne change** : les **768 tests existants passent sans aucune modification** (aucun fichier de test existant n'est touché ; seuls des fichiers de test nouveaux sont ajoutés).
- Un seul ajout au calcul du temps 2A, **additif** : `ContexteExtension.periodeParCle` (à quelle période appartient chaque échéance), pour qu'un remboursement de charge ne se rattache qu'à une échéance existante.
- **Équation de conservation avec les remboursements**, au centime : revenus + cumulés entrants + apports d'épargne = (charges − remboursements de charges) + épargne prévue + (dépenses dans les budgets − rendu aux budgets) + (dépenses hors budget − remboursements hors budget) + restants + reste libre + versements budgets → épargne. Un remboursement n'est **jamais** dans les revenus.
- `suivi.depense` reste la dépense **brute** ; une ligne de budget porte en plus `remboursements` et `coutNet` (= dépense − remboursements, négatif seulement avec A1). Formule d'une ligne : restant = disponible + entrées − sorties − dépensé + remboursé + dépassement.

## Le modèle en bref

- **Où va un remboursement.** *Même période que sa dépense* : il la réduit part par part (prorata au plus grand reste, ou « pour cette part » sur choix) ; ce qui touche un budget lui est rendu, ce qui touche une dépense hors budget baisse ce que le reste libre paie. *Autre période, sans dépense d'origine, dépense introuvable (corbeille ou inconnue)* : **dépense négative hors budget à la date de réception** ; la période d'origine ne bouge pas. *Lié à deux dépenses ou plus* : **K8** (période « à vérifier »), compté en dépense négative en attendant. *Lié à une charge ou à un crédit* : la charge reste payée à son montant réel, le coût net baisse (M9). Aucune période calculée à cette date : listé dans `remboursementsHorsPeriodes`, jamais perdu.
- **Signalements non bloquants** (jamais « à vérifier ») : `sans-depense-d-origine`, `depense-d-origine-non-retrouvee`, `charge-d-origine-non-retrouvee`, `avant-sa-depense`. **Seuls K8 et K11** rendent une période « à vérifier ».
- **M10 corrigé** : l'argent libéré rend d'abord le dépassement payé par le reste libre, puis ce qui a été consommé dans l'**ordre inverse** (non confirmé d'abord, période d'origine la plus récente d'abord, puis le sûr), jamais plus que le consommé ; l'excédent (A1) va à la période en cours (toujours sûre). **Le même jour : dépenses → déplacements → remboursements** (choix prudent : jamais un déficit masqué ; K17 reste possible, « je garde » la lève). Un remboursement daté **avant** sa dépense a l'effet qu'il aurait le jour de la dépense, et est signalé.
- **A1** : des remboursements supérieurs à ce qui a été payé (dépense ou charge) : tout est compté, le coût net est négatif et dit « à vérifier » ; l'avertissement est donné dans la période du remboursement **qui fait dépasser**.
- **Bons et avoirs (M13)** : la dépense garde le **total du ticket** (`montant`, obligatoire dès qu'un bon est déclaré) ; les **parts sont l'argent payé** ; K2 compare Σ parts à **total − bons** ; **K11** quand les bons d'une dépense dépassent son total (alors aucune part : `parts: []` autorisé), ou quand les usages d'un bon dépassent son montant. Le **crédit restant** (= montant − utilisé, jamais négatif) est une **information** de nature « calculé d'après les saisies », jamais dans le reste libre ni dans les revenus. Le moteur **n'invente jamais** une dépense : un bon acheté sans dépense d'achat connue est signalé (`signalementsDesBons`). Un bon inexistant ou dans la corbeille utilisé par une dépense est **refusé avec un message**.
- **Faits mal formés refusés avec un message** (`ErreurMoteur`) : montant nul ou négatif ou non entier, identifiant en double, date invalide, part inconnue, double lien (dépense ET charge), bon inconnu ou à montant nul, bon sans total de ticket.
- **Annuler (corbeille) = ne l'avoir jamais saisi** : le résultat est identique à l'absence du remboursement (testé sur des milliers de tirages). Un remboursement supprimé **après** une confirmation, dans sa couverture, la fait tomber (M11).

## Limites connues (écrites, pas cachées)

- **Les six points de vigilance obligatoires restent en vigueur avant tout raccordement** (`decisions.md`) : les cinq précédents **et le sixième** (double comptage lié aux remboursements, bons et avoirs : remboursement saisi aussi comme revenu, bon acheté puis ticket saisi au montant complet sans déclarer le bon, retour contre avoir saisi aussi comme remboursement). Le moteur **ne voit ni (a) ni (b)**.
- **Les enchaînements remboursements × déplacements × confirmations sont inscrits au lot 2B-4** : le moteur les gère (testés sur des tirages au hasard avec déplacements), mais la preuve d'ensemble n'est pas faite.
- **Un remboursement d'une dépense dont une part paie une charge** est traité comme un remboursement de charge (même période) ou une dépense négative (autre période) ; la charge ne reçoit pas de coût net propre dans ce cas (le coût net de la **dépense** est donné).
- **Un remboursement de charge « informative »** ou d'une échéance absente des périodes calculées : signalé « charge d'origine non retrouvée », compté en dépense négative.
- **Aucune date limite de bon** (aucune règle validée). Aucun solde de bon dans le reste libre.
- Un remboursement **d'une dépense mise à la corbeille par un choix « doublon »** devient « dépense d'origine non retrouvée » : rien n'est perdu, le remboursement reste compté.
- Les seuils provisoires (K14/K15 : 15 % / 40 %, 366 jours ; doublons ; confirmations) restent **provisoires jusqu'aux essais de saisie réels**.
