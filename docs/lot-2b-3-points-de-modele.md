# Lot 2B-3 (remboursements, bons d'achat, avoirs) — les six points de modèle, tels que validés

**Validation du propriétaire : 10 décembre 2026 (15 h 38 UTC)** — « M8 à M13 : A, A, A, A, A, A » et validation du **sixième point de vigilance obligatoire**. Programmation du lot 2B-3 **seul** autorisée ; lot 2B-4 **non autorisé**. Le propriétaire a demandé, pour **M10**, de **vérifier la cohérence avec les règles déjà validées** sur la dotation de la période en cours et les sommes confirmées : **cette vérification a trouvé une erreur dans mon exemple et dans ma formulation de M10** (voir M10 ci-dessous, « Correction »). Aucune règle validée n'est modifiée.

Règles déjà validées et non rouvertes : R9.1 à R9.11, K8 étendu, K11, A1, S-70 à S-76, S-212, S-220, S-221, CP-08 à CP-10. Seuls **K8** et **K11** rendent une période « à vérifier » ; tous les autres signaux sont des signalements non bloquants.

## M8 — Un remboursement est un fait à part (A)
`FaitsBudgets.remboursements` : date, montant **toujours positif**, dépense(s) ou charge corrigée(s), ou rien. Les parts d'une dépense restent positives (un montant négatif est refusé avec un message). « Jamais un revenu » est vrai **par construction**.

## M9 — Un remboursement de charge ne rouvre jamais la charge (A)
La charge **reste payée à son montant réel** ; le remboursement est un **ajustement lié** (`echeanceCle`). Même période que l'échéance : charges nettes = charges − remboursement, coût net de la charge, reste libre + remboursement (S-220 a : 378,22 €). Autre période : dépense négative hors budget à la date de réception, la période d'origine ne bouge pas (S-220 b : 318,22 € puis 382,32 €). Sans cela, R1.6 / R3.3 (le plus grand du prévu et du payé) feraient disparaître l'effet du remboursement quand la ligne n'est pas « complète ».

## M10 — L'argent libéré retourne dans l'ordre INVERSE de sa consommation (A, **précisé après vérification**)
**Règle appliquée** (un remboursement de la **même période** que sa dépense, vers un budget) :
1. il rend **d'abord le dépassement** que le reste libre avait payé (comme un déplacement entrant, R6) ;
2. puis il rend ce que les dépenses ont consommé dans le budget, dans l'**ordre inverse de la consommation** : le **non confirmé d'abord** (période d'origine la plus récente d'abord), **puis le sûr** (période d'origine la plus récente d'abord), **jamais plus que ce qui a été consommé** pour chaque période d'origine ;
3. un éventuel **excédent** (remboursement supérieur à la dépense, A1) va à la **période en cours**, qui est **toujours sûre** (R4.14 : « réellement disponible = dotation de la période + cumulé confirmé − consommé ») ;
4. le **même jour**, les remboursements passent **après** les dépenses **et après les déplacements** (voir « Mon choix » ci-dessous).

**Correction (vérification demandée le 10 décembre 2026).** Ma présentation du 9 décembre disait que l'argent revenait « dans la **tranche du mois du remboursement** » et prenait, comme exemple, 500,00 € du mois en cours **non confirmés**. **C'était faux** : la dotation de la période en cours est **toujours** sûre (R4.14, `estSure` : l'origine égale à la période courante). Appliquée à la lettre, ma formulation aurait aussi **transformé en sûr** de l'argent consommé qui était **non confirmé** : exemple (vêtements, février : 150,00 € de dotation sûrs + 150,00 € de janvier non confirmés), dépense de 200,00 € = 150,00 sûrs + 50,00 non confirmés, remboursement de 200,00 € → « tranche de février » donnerait **200,00 sûrs**, soit **50,00 € de trop** ; la règle ci-dessus donne **150,00 sûrs + 150,00 non confirmés**, exactement la situation où la dépense n'aurait jamais existé. **Ce que M10 garantit, et qui est testé** : (1) un remboursement ne rend **jamais sûr** de l'argent qui ne l'était pas (aucune « sûreté » créée) ; (2) sans déplacement, le résultat est **identique** à celui d'une dépense plus petite du montant remboursé (propriété testée sur des milliers de tirages) ; (3) un déficit passé n'est **jamais masqué** (K17 reste donnée, « je garde » la lève) ; (4) les sommes confirmées restent celles que la confirmation de leur période d'origine rend sûres (`confirmationValide`, M11).

**Mon choix, à connaître** (non demandé explicitement) : le même jour, **dépenses → déplacements → remboursements**. Un remboursement passé **avant** un déplacement pourrait couvrir un déplacement que le budget ne couvrait pas à ce moment-là, donc **effacer K17** : c'est le contraire de ta condition du 9 décembre (« jamais masquer un déficit réel »). L'ordre prudent peut laisser une alerte K17 que l'heure réelle aurait évitée ; « je garde » (M5) la lève sans changer un chiffre. Les **enchaînements remboursements × déplacements × confirmations** seront revus au lot 2B-4.

## M11 — Un remboursement fait tomber une confirmation, comme une dépense (A)
Un remboursement **ajouté, modifié ou supprimé après** la confirmation (`modifieeLe` > `faiteLe`), **dans sa couverture** (sa date, ou sa date précédente), la fait tomber (R11.10). Un remboursement supprimé compte aussi. Sans `modifieeLe`, il se comporte comme une dépense sans `modifieeLe` : il ne change rien.

## M12 — Un remboursement sur une dépense en plusieurs parts (A)
**Par défaut au prorata des parts**, au centime, **au plus grand reste** (à égalité : le premier rang) ; **option « pour cette part »** (`partReference`), **choix de l'utilisateur, jamais automatique**. Exemple (S-212, ticket de 92,50 € payé 72,50 €, parts 50,94 / 11,76 / 9,80) : remboursement de 10,00 € → **7,03 / 1,62 / 1,35** → parts nettes **43,91 / 10,14 / 8,45** = 62,50 € ; « pour les vêtements » : 5,00 € → **4,80 €**. Autre période : une seule dépense négative hors budget, aucune ventilation. Code : `repartirAuPlusGrandReste` (entiers exacts, BigInt).

## M13 — Un bon d'achat se déclare sur la dépense, le total du ticket est conservé (A)
`Depense.montant` reste le **total du ticket** ; `paiementsParBon` déclare ce que chaque bon ou avoir a payé ; les **parts sont l'argent payé**. **K2** compare Σ parts à **total − bons** ; **K11** quand les bons d'une dépense dépassent son total, ou quand les usages d'un bon dépassent son montant ; un bon supérieur au total : argent payé 0,00 €, **reliquat = crédit restant**, rien n'est rendu. Le moteur **ne crée jamais** la dépense d'achat d'un bon (un bon acheté sans dépense d'achat connue est **signalé**). `ventilerArgentPaye` donne l'argent réellement payé par ligne d'un ticket (au prorata, ou en prenant le bon d'abord sur des lignes choisies).

## Sixième point de vigilance obligatoire (validé le 10 décembre 2026)
Avant tout raccordement du moteur : **double comptage lié aux remboursements, bons et avoirs** — (a) un **remboursement saisi aussi comme revenu** ; (b) un **bon acheté** (dépense à l'achat) puis le **ticket saisi au montant complet** sans déclarer le bon ; (c) un **retour contre avoir** saisi **aussi comme remboursement**. Le moteur **ne voit ni (a) ni (b)** ; pour (c) il peut seulement signaler. À traiter à l'écran (étape 3) et à essayer en saisie réelle. **Six points de vigilance** au total.

## Hors lot
Date limite d'un bon (aucune règle validée) ; mode courses, coach, Premium (§19.6, inscrits sans développement) ; lot 2B-4 (chaîne complète, preuves, **dont les enchaînements remboursements × déplacements × confirmations**).
