# KOMBIEN — Règles de calcul V2.1

> **Révision des libellés d'affichage du 11 décembre 2026 (décision du propriétaire, 15 h 36 UTC ; alignement autorisé à 16 h 26 UTC) : « Il vous reste pour finir le mois » devient « Il vous reste » + « jusqu'au [date de fin de la période choisie] » ; « Montant estimé selon vos informations » devient « Montant estimé d'après vos saisies. Ce n'est pas votre solde bancaire. » ; les formulations « à dépenser librement » et « Combien puis-je dépenser en plus… » sont reformulées sans inciter à dépenser. AUCUN calcul, AUCUNE règle de fiabilité n'est modifié.** Voir `docs/decisions.md` et `docs/accessibilite-cognitive-et-formulations.md`.

> **Annotations du 12 décembre 2026 (D-C16, alignement autorisé par le propriétaire le 12 décembre 2026, 10 h 43 UTC ; contradictions C-11 et C-14, choix F-6 du propriétaire du 12 décembre).** **(1) R12.3, dernière phrase, R10.2 et R10.5** : le texte validé n'est **pas réécrit**, il est **précisé par une annotation** (le montant « confirmé » est un fait **enregistré dans l'historique**, il ne change jamais ; **le montant principal suit les faits** : voir `docs/temps-2c-regles.md`, R-C7). **(2) R18, « Pourquoi » et R18.5** : deux **résidus de vocabulaire** corrigés (« ce qu'il peut réellement dépenser » et « le reste libre (disponible) »), contraires à « ne jamais inciter à dépenser ». **AUCUN calcul, AUCUNE règle de fiabilité n'est modifié ; aucun des 85 scénarios figés ne change.**

> *Copie, dans le dépôt, du document validé par le propriétaire le 8 décembre 2026 (règles V2.1, révision b). Les tests du moteur financier (`tests/unit/moteur/`) vérifient ces règles ; en cas de doute, c'est ce document qui fait foi, avec les corrections C1 à C7 de `docs/decisions.md`.*


**Temps 2.0 de l'étape 2 : documents.** Ce document ne contient aucun code. Le moteur du **temps 2A** (seul autorisé) est écrit à part, sur une branche, dans une pull request non fusionnée ; rien n'est déployé, aucune dépense n'a été engagée.
**Date :** 8 décembre 2026 (première version **V2**, **précisée** après ta relecture : **V2.1**, **révision b** après tes quatre précisions techniques T1 à T4)
**Statut :** **validée** par toi le 8 décembre (09:15), sous réserve de la correction des quatre précisions techniques (**faite ici**). **Seul le temps 2A est autorisé** ; pour les temps 2B et 2C, les règles V1 avec les corrections C1 à C7 restent la référence tant que tu n'as pas autorisé la suite. *Tu as validé les neuf décisions V2-1 à V2-9 et, dans leur principe, les **cinq précisions P1 à P5** (section 1.5). Tu as ajouté **quatre précisions techniques T1 à T4** (section 1.6), écrites ici. Tu valides la V2.1 une fois ces corrections faites et tu autorises **le seul temps 2A** (revenus, périodes, charges).*
**Documents liés :** `KOMBIEN_Etape_2_0_Note_V2_1.md` (à lire en premier : ce qui change, une page) · **ce document** (les règles V2.1) · `KOMBIEN_Scenarios_Etape_2_V2_1.md` (les 85 scénarios dont les 14 nouveaux S-200 à S-213, et les cas particuliers). *Les documents initiaux (V2) restent conservés tels quels.*
**Sources respectées :** règles V1 (étape 0) et corrections C1 à C7 · cahier des charges V1.5 · proposition de l'étape 2 du 5 décembre · étude technique · `docs/decisions.md` du dépôt (points de vigilance du 5 décembre).

---

## Sommaire

0. Comment lire ce document
1. Ce qui change par rapport à la V1
2. Vocabulaire
3. Les neuf principes
4. Le modèle de données du moteur (sans écran, sans stockage)
5. Les règles R1 à R22
6. L'équation de conservation
7. Critères de validation
8. Traçabilité et confirmation « 0 € »

---

## 0. Comment lire ce document

- **Chaque règle** a la même forme : la **règle** en français courant, un **exemple chiffré**, ce que **l'appli affiche**, ce qu'on **testera**.
- **Trois étiquettes** disent d'où vient chaque point :
  - **[validé]** : déjà validé par toi (règles V1, décisions D1 à D14, corrections C1 à C7, réponses Q1 à Q9, décisions du 5 décembre). Repris tel quel ou reformulé sans changer un résultat.
  - **[précision]** : un détail que les règles V1 ne donnaient pas, nécessaire pour programmer sans deviner. **Aucun résultat déjà validé n'en est changé.**
  - **[à valider V2-n]** : une interprétation nouvelle. Elle est reprise dans la **note de relecture** avec ma recommandation. **Rien n'est programmé tant que tu n'as pas répondu.**
  - **[précision P1 à P5]** : l'une des **cinq précisions** que tu as demandées le 8 décembre après ta relecture (provisions, cumuls, échéances, dépenses non saisies, ticket mixte). Elles sont récapitulées en **section 1.5**.
- **Aucun chiffre n'est inventé.** Toutes les données des exemples sont inventées pour l'exemple ; tous les résultats ont été **recalculés par un contrôle arithmétique indépendant et jetable** (voir le document des scénarios, section 8). Ce contrôle prouve que **les formules sont cohérentes entre elles** ; il ne prouve pas qu'elles correspondent à ce que **tu** attends : c'est ta relecture qui le décide.
- **Jeu de départ commun** (repris du cahier, §9) : revenus 3 500,00 € ; charges 2 067,68 € ; budgets 910,00 € (courses 500, vêtements 150, carburant 100, achats personnels 60, imprévus 100) ; épargne prévue 200,00 €. **Reste libre de départ : 322,32 €.**
- **Les exemples chiffrés disent toujours si le report est inclus** (exigence ajoutée du 4 décembre). Sans autre mention, **les montants s'entendent sans report** des périodes précédentes.
- **Rien n'est supprimé du cahier.** Les exigences du cahier sont toutes reprises (section 8).

---

## 1. Ce qui change par rapport à la V1

### 1.1 Ce qui est intégré (déjà validé)

| Correction ou décision | Ce que la V2 en fait | Où |
|---|---|---|
| **C1** une ligne par échéance | Remplace « une ligne par période » partout. Filet de sécurité pour un paiement réel sans échéance prévue, avec test de couverture | R1, R2, R3 |
| **C2** report non confirmé affiché à part | Le moteur sépare « report confirmé » et « report non confirmé » ; confirmation facultative avec écart justifié | R10 |
| **C3** pas de borne trompeuse | Règle précise de justification des bornes (point 1 de tes vigilances) et « calcul partiel » | R19 |
| **C4** aide en langage simple | Texte de « Comprendre ce montant » réécrit sans « garantie de trésorerie » | R17 |
| **C5** tests conservés dans le dépôt | Les 85 scénarios deviendront des tests conservés (étape 2). Le contrôle jetable de ce document **n'est pas** le futur test | section 7 |
| **C6** bon d'achat ou avoir = moyen de paiement | Règles complètes, exemples chiffrés | R9 |
| **C7** bilan annuel sans double comptage | Deux lectures définies : « flux de l'année » et « coût net » | R14 |
| **D5** pas de pot « À décider » | Le pot a disparu de l'équation de conservation et des exemples | section 6 |
| **Q2, Q3, Q4, Q6, Q7, Q8** | Reprises dans les règles concernées | R2, R3, R4, R9, R10, R15, R17 |
| **Tes précisions du 5 décembre** (tous âges, trois profils, KOMBIEN fait les comptes, questionnaire intelligent) | Règles R20 (préparation automatique), R21 (prévisions), R22 (même moteur pour tous) | R20 à R22 |
| **Tes points de vigilance** (bornes justifiées, trois « restes », jamais de calcul incohérent présenté comme fiable, anciennes sauvegardes) | R18, R19, R12 et section 4.4 | R12, R18, R19 |

### 1.2 Ce qui est nouveau et soumis à ton accord

Neuf points, numérotés **V2-1 à V2-9** et expliqués dans la note de relecture : les trois montants (V2-1), la fiabilité et les bornes (V2-2), les dates d'échéance (V2-3), le report et sa confirmation (V2-4), les périodes et les dotations (V2-5), les bons d'achat (V2-6), le bilan annuel (V2-7), le mois d'observation partiel (V2-8), les versions des règles (V2-9).

### 1.3 Ce qui est retiré parce que dépassé

- Le **pot « À décider »** (étude technique §3.1, §3.6) : retiré par D5.
- Les **quatre devenirs des sommes inutilisées** de l'étude : remplacés par « l'argent reste là où il est » (P5).
- L'**import d'ajouts** du second téléphone : retiré par D10.
- Les passages de la V1 qui parlent d'**attente de validation** ou d'un **programme de contrôle non conservé** (C5).
- La règle « un revenu appartient à la période de sa **date de réception** » (étude §3.4) : remplacée par la **date nominale** de l'échéance (changement A de la V1, déjà validé, et C1).

### 1.4 Les résultats déjà validés qui changent de présentation (jamais de valeur)

| Scénarios | Ce qui change | Valeurs |
|---|---|---|
| S-50, S-54, S-90 à S-94 | Quand un report **positif** n'est pas confirmé, il est **affiché à part** (C2) : « 322,32 € + report non confirmé 322,32 € ». Le **total** reste celui de la V1 (644,64 €) | **Inchangées** |
| S-100, S-103 | La borne « au plus » ou « au moins » exige maintenant que les autres catégories soient **déclarées complètes** (R19). Le jeu de départ l'est | **Inchangées** |
| S-204, S-205 (proposition du 5 décembre) | Même exigence : voir la note de relecture, section « Écarts » | Précisées |
| **S-103, S-202 (b), S-204 (d3), S-205 (a)** *(V2.1, précision P4)* | Une borne **« au moins »** et le niveau **« certain »** exigent aussi que les **dépenses soient à jour** (R11.10), ou que la période n'ait pas commencé. Sans cela : **calcul partiel** ou **probable** | La **valeur** de la borne ne change pas ; **son affichage dépend d'une condition de plus** |

### 1.5 Les cinq précisions demandées après ta relecture *(V2.1, à valider)*

| N° | Ta demande | Ce que la V2.1 précise | Où |
|---|---|---|---|
| **P1** | Vérifier les **provisions insuffisantes** avant une facture annuelle, pour ne pas surestimer le reste libre | Un **avertissement** dès qu'une provision ne suffira pas (écart, date, suggestion). L'écart est un **dépassement prévu**, compté dans le reste libre **de la période de la facture** dès que cette période est préparée, **pas seulement au paiement**. **Jamais pris ailleurs en silence** | R8.8 à R8.10 ; **S-208** |
| **P2** | Distinguer les **budgets cumulés confirmés et non confirmés**, surtout après plusieurs mois d'absence | Chaque budget sépare son **cumulé confirmé** (périodes dont les dépenses sont à jour) de son **cumulé non confirmé**. Une part non confirmée est **dite**, jamais présentée comme sûre, et **ne change jamais le reste libre** | R4.10, R11.10, R20.5 ; **S-209** |
| **P3** | Vérifier les **échéances mensuelles** avec les périodes personnalisées et les mois courts (**zéro ou deux** échéances possibles) | La date nominale décide **toujours**. **Zéro ou deux** échéances d'une règle mensuelle dans une période existent (6 combinaisons de jours sur 961, vérifiées) : **rien n'est perdu ni compté deux fois**, la période est **signalée** avec sa voisine, et tu peux **rattacher** une échéance à la période voisine (choix visible) | R2.11, R2.12, R3.1, A6 ; **S-210** |
| **P4** | Clarifier **fiabilité et bornes** quand des **dépenses réelles peuvent ne pas avoir été saisies** | Un état **« dépenses à jour »** par période (un geste). Une dépense non saisie ne peut que **baisser** le reste libre : **« au plus »** reste valable ; **« au moins »** et **« certain »** exigent **« à jour »** | R11.10, R19.2 à R19.6 ; **S-211** |
| **P5** | Vérifier la **ventilation d'un ticket mixte payé en partie par bon d'achat**, sans double comptage | **Une seule dépense** = l'argent réellement payé ; ventilation **au prorata des lignes**, au centime ; bon imputable à des lignes choisies, **sans dépasser la ligne** ; **prix inchangés** | R9.8 ; **S-212** |

**Ce que ces précisions ne changent pas** : aucune des neuf décisions V2-1 à V2-9 ; aucun résultat chiffré des 79 scénarios précédents (quatre scénarios voient seulement **une condition d'affichage ajoutée**, tableau 1.4) ; aucun scénario supprimé (**85 scénarios** = 71 de l'étape 0 + 14 nouveaux).

### 1.6 Les quatre précisions techniques de ta seconde relecture *(V2.1 révision b)*

| N° | Ta précision | Ce que la révision b écrit | Où |
|---|---|---|---|
| **T1** | Une période de paie **exceptionnellement longue** peut contenir **plus de deux** échéances mensuelles : **ne pas limiter le moteur à deux** | **Aucun plafond.** « Jamais plus de deux » ne vaut que pour les périodes de durée normale (mois civil, jour choisi). Une période très longue contient **autant d'échéances que de dates** (trois loyers, quatre…), signalées | R2.11, R2.12, A3 ; **S-210 (f)**, CP-01 |
| **T2** | Un cumul **confirmé** ne veut pas dire que l'argent est **réellement mis de côté** (provisions surtout) | **Deux informations distinctes** : « **Réservé dans KOMBIEN** » (dotations, confirmées ou non) et « **Mis de côté sur un compte** » (virements réalisés, sinon **non renseigné**). Le reste libre et les suggestions ne dépendent **jamais** de la seconde | R4.11, R8.11, R7.6 ; **S-213** |
| **T3** | La **suggestion de nouvelle provision** doit comprendre la **dotation existante** et le **supplément** | Trois chiffres : **dotation actuelle + supplément nécessaire = nouvelle dotation suggérée**, supplément réparti au centime sur les dotations restantes | R8.9, R21 ; **S-208** (table, variante g) |
| **T4** | La **confirmation des dépenses** vaut pour **une date donnée**, jamais pour les dépenses futures | Confirmation « **jusqu'au [date]** » : elle couvre les dépenses datées jusqu'à cette date. Le lendemain, elle n'est plus « à jour » ; une période terminée n'est « à jour » que si la couverture va **jusqu'à son dernier jour** | R11.10, R4.10, R19.2, R19.5 ; **S-211 (j à l)** |

**Ce que la révision b ne change pas** : aucune décision, aucun résultat chiffré des scénarios précédents ; un seul scénario est ajouté (**S-213**) : **85 scénarios** au total.

---

## 2. Vocabulaire

| Mot | Ce que cela veut dire |
|---|---|
| **Reste libre** (noté L) | Ce qui reste une fois retirés vos charges, vos budgets réservés et votre épargne prévue. C'est le montant « **Il vous reste** ». **Une estimation, pas votre solde de banque.** |
| **Argent restant à ce jour** | L'argent **reçu** moins l'argent **déjà sorti**, d'après ce que vous avez confirmé. **Il ne tient pas compte de ce qui reste à payer.** Voir R18 |
| **Reste prévisionnel de fin de période** | Ce qu'il **restera à la fin de la période** si tout ce qui est prévu se passe comme prévu et **si vous ne dépensez plus rien** dans vos budgets. **Budgets restants compris.** Voir R18 |
| **Période** | La durée suivie : mois civil, jour choisi, ou de paie à paie |
| **Échéance** | Une **date prévue** pour un revenu, une charge, une dotation ou un versement d'épargne. **Une règle (un salaire, un loyer…) produit une échéance par date prévue** (C1). *(L'étude technique l'appelle « occurrence ».)* |
| **Date nominale** | La date **habituelle** de l'échéance (le 26, le dernier jour du mois, chaque lundi). **Elle seule choisit la période** de l'échéance |
| **Date réelle** | La date où l'argent est réellement arrivé ou parti. Elle sert au **bilan annuel** et à rien d'autre |
| **Jour approximatif** | La date nominale est inconnue : le moteur prend le **1er du mois** et l'indique. L'utilisateur peut la préciser à tout moment |
| **Ligne** | Une échéance suivie de « prévue » à « reçue » ou « payée », **sur la même ligne**, sans jamais être comptée deux fois |
| **Versement** | Un mouvement **réel** d'argent attaché à une ligne (un acompte, un solde) |
| **État d'un montant** | **Reçu / payé** (confirmé) · **Attendu** (prévu, montant exact) · **Estimé** (montant approximatif) · **Inconnu** (aucun montant). **Zéro connu** : un montant de 0 € **que l'on sait** (mois sans versement prévu, revenu nul confirmé) : ce n'est **pas** un inconnu |
| **Rentrée occasionnelle** | Un revenu sans échéance (cadeau, petit travail, vente, prime), compté **une seule fois**, à sa **date réelle** |
| **Catégorie de faits** | Un des quatre ensembles dont dépend le reste libre : **revenus**, **charges** (crédits compris), **épargne prévue**, **budgets** |
| **Complète / à compléter** | Une catégorie est **complète** quand l'utilisateur a dit « c'est tout » (ou « aucun »). Sinon elle est **à compléter**. « Je ne sais pas », « je préfère ne pas répondre » et « plus tard » sont aussi **à compléter** |
| **Fiabilité** | **Certain** (tout est confirmé et les dépenses sont à jour) · **Probable** (il y a des montants attendus ou estimés, mais rien ne manque) · **Insuffisant** (il manque une information, ou une incohérence a été trouvée). Voir R19 |
| **Au plus / au moins / calcul partiel** | Une **borne** justifiée par les données, ou, quand aucune borne n'est justifiée, un **calcul partiel** sans montant unique. Voir R19 |
| **À vérifier** | Le moteur a trouvé une **incohérence** dans les données : le résultat concerné n'est **pas** présenté comme fiable |
| **Report confirmé / non confirmé** | Le reste de la période précédente. **Confirmé** : vous avez dit « il me reste bien ce montant » (R10). **Non confirmé** : c'est le calcul de l'appli |
| **Ajustement** | Une correction **visible et justifiée**, décidée par l'utilisateur (déficit non reporté, écart de confirmation). Jamais silencieuse |
| **Dotation du mois** | La **nouvelle** somme donnée à un budget pour la période (une dotation **par période**, V2-5) |
| **Cumulé** | Ce qui reste des périodes précédentes dans un budget |
| **Disponible** | Dotation + cumulé (± sommes déplacées) |
| **Cumulé confirmé / non confirmé** *(P2)* | La part du cumulé d'un budget qui vient de périodes dont les **dépenses sont à jour** (confirmé), ou non (non confirmé). **Un cumulé non confirmé est dit**, jamais présenté comme sûr. Voir R4.10 |
| **Dépenses à jour** *(P4, T4)* | Tu as dit « **J'ai noté toutes mes dépenses jusqu'au [date]** » : **la confirmation vaut pour cette date, jamais pour les dépenses futures**, et elle tombe au premier changement dans ce qu'elle couvre. **Par défaut : non confirmées**. Voir R11.10 |
| **Réservé dans KOMBIEN / mis de côté sur un compte** *(T2)* | « **Réservé** » : les dotations de tes budgets et provisions (une réservation, **aucun argent déplacé**). « **Mis de côté** » : les virements **réellement réalisés** vers un compte d'épargne. Deux informations **distinctes** ; la seconde est « **non renseignée** » tant que tu ne la donnes pas. Voir R4.11 |
| **Provision insuffisante** *(P1)* | Une provision qui, à la date de la facture, **ne couvrira pas** son montant. L'**écart** est un **dépassement prévu**. Voir R8.8 |
| **Dépassement** | La part d'une dépense qui excède le disponible du budget. Elle réduit le reste libre |
| **Déplacer de l'argent** | Passer une somme d'un endroit à un autre. **Ce n'est jamais une dépense ni un revenu** |
| **Remboursement** | Une somme qui **corrige une dépense** (retour d'un achat, mutuelle, ami qui rembourse sa part). **Ce n'est pas un revenu** |
| **Promotion** | Une baisse de prix **sur le ticket** (aussi : un coupon de réduction). Ni un remboursement ni un revenu |
| **Moyen de paiement** | Carte, espèces, virement, **bon d'achat**, **avoir** |
| **Flux de l'année / coût net** | Les deux lectures du bilan annuel (R14) |
| **Provision** | Une mise de côté **mensuelle** pour une charge annuelle : un budget qui se remplit chaque période |
| **Règle datée** | Une règle (montant, fréquence, durée) qui a une **date d'effet**. Chaque changement crée une **nouvelle version** ; l'ancienne n'est jamais effacée |
| **Début du suivi** | La date à partir de laquelle l'utilisateur suit son budget. **Rien n'est préparé ni inventé avant** |
| **Espace** | Un coffre de données **totalement séparé** : Mon budget (réel), Démonstration, Test |

---

## 3. Les neuf principes

**P1 — Un centime, un seul seau.** L'argent d'une période se répartit **exactement** entre des « seaux » : charges, épargne, dépenses, budgets restants, reste libre. **Aucun centime n'est dans deux seaux, aucun n'est perdu.** Vérifié automatiquement (section 6). *[validé]*

**P2 — Une ligne, deux états.** Une échéance **prévue** devient **réelle sur la même ligne**. On ne compte **jamais** le prévu **et** le réel. Une ligne payée en plusieurs fois compte **le plus grand** du prévu et du déjà versé, jusqu'à ce qu'elle soit déclarée terminée (S-25). *[validé]*

**P3 — Centimes entiers, arrondis définis.** Aucun calcul d'argent en nombres décimaux. Une somme répartie l'est **au plus grand reste** : la somme des parts est **exactement** le total (2,00 € répartis en 1,41 + 0,32 + 0,27). *[validé]*

**P4 — Inconnu ≠ zéro.** Un montant, une date ou un solde **inconnu** n'est **jamais** remplacé par 0. L'appli le signale, calcule **sans lui**, et dit **ce qui manque**. À l'inverse, **un zéro connu** est un montant : il se calcule. *[validé]*

**P5 — L'argent reste là où il est.** Tant que **vous** ne le déplacez pas, une somme reste dans son budget, son compte ou son reste libre. **Rien n'est déplacé automatiquement.** *[validé, D5]*

**P6 — Un événement, une seule fois.** Un ticket ne crée **qu'une** dépense ; un remboursement **qu'une** correction ; une provision et son échéance **ne se comptent qu'une fois**. *[validé]*

**P7 — Le même moteur pour tout le monde.** Le moteur ne reçoit **ni âge, ni situation, ni profil, ni niveau d'accompagnement, ni objectif**. Ces informations adaptent l'aide et les questions, **jamais un montant, une règle ou une borne** (R22). *[validé, 5 décembre]*

**P8 — Automatique ne veut pas dire inventé.** Tout calcul automatique est **reproductible** (même entrée, même résultat), **explicable**, **relançable sans doublon**, et **ne crée aucun fait à la place de l'utilisateur** : aucune dépense réelle, aucune confirmation de montant reçu ou payé, aucune modification d'un budget (R20). *[validé, 5 décembre]*

**P9 — Fiable ou signalé.** Un résultat n'est **jamais** présenté comme fiable s'il dépend d'une information manquante ou d'une donnée incohérente. Il porte son niveau (certain, probable, insuffisant) et la liste de ce qui manque (R19). *[validé, vigilance du 5 décembre]*

---
## 4. Le modèle de données du moteur (sans écran, sans stockage)

### 4.1 Ce que cette section fixe, et ce qu'elle ne fait pas

- Elle décrit **les faits que le moteur reçoit** et **les résultats qu'il rend**. **Aucune table n'est créée** et **aucune sauvegarde n'est touchée** à l'étape 2 : la correspondance avec les tables de la base se fera à l'**étape 3**, avec la première vraie migration.
- **Conventions déjà en place dans le code** (étape 1) : identifiant stable (UUID), suppression « douce » (`supprimeLe`), numéro de révision, **montants en centimes entiers**, **dates du calendrier local** (AAAA-MM-JJ, sans heure).
- **Le moteur ne stocke que des faits**, jamais un résultat de calcul (sauf les confirmations et ajustements de l'utilisateur, qui sont des faits). Corriger le passé = recalculer.
- **La date du jour est un paramètre** : le moteur n'a ni horloge ni hasard.

### 4.2 Les faits reçus

| Entité | Contenu principal | Règles d'intégrité |
|---|---|---|
| **personne** (facultatif) | Un intitulé (« Alice », « Bob ») | Sert seulement à regrouper les lignes d'une même personne |
| **réglage de période** (daté) | Type (mois civil, jour choisi, de paie à paie), jour choisi, revenu principal (paie à paie), **date d'effet** | Un seul type actif à une date donnée ; les périodes passées gardent leurs bornes |
| **début du suivi** | Une date | Aucune échéance avant cette date n'est préparée |
| **règle récurrente** (datée) | Nature (revenu, charge, crédit, épargne prévue), libellé, catégorie, personne, **montant ou « inconnu »**, **précision** (exact ou approximatif), **fréquence**, jour d'ancrage, mois concernés, date de début, date de dernière échéance, date d'effet | Chaque changement = nouvelle version ; l'ancienne reste consultable. **Fréquences** : mensuelle, **bimestrielle**, trimestrielle, **semestrielle**, annuelle, **personnalisée** (« tous les N jours, semaines ou mois » à partir d'une date d'ancrage : « chaque lundi » = chaque semaine ; bimestrielle = tous les 2 mois, semestrielle = tous les 6 mois) et **irrégulière** (dates saisies une à une, chacune avec son montant ou celui de la règle) *(décision du 8 décembre sur le questionnaire de l'étape 3)*. **Mois concernés** : permet « de septembre à juin » ou « janvier, avril, juillet, octobre » |
| **échéance** | Règle d'origine, **date nominale**, jour approximatif oui/non, montant prévu, état, portée d'une modification (« ce mois » ou « ce mois et les suivants ») | **Une seule échéance par règle et par date nominale** (clé d'unicité : c'est ce qui rend la préparation relançable sans doublon) |
| **versement** | Échéance concernée (ou aucune), **date réelle**, montant, sens, moyen | Un versement sans échéance est une ligne **« non prévue »** (filet de sécurité, C1). Jamais perdu, jamais compté deux fois |
| **rentrée occasionnelle** | Date réelle, montant, libellé, personne | Aucune échéance future associée |
| **catégorie** | Libellé, parent éventuel, masquée ou archivée | Historique conservé |
| **budget** | Libellé, catégories rattachées, cumul (par défaut), archivé | Une dépense compte dans le budget de sa catégorie |
| **règle de dotation** (datée) | Budget, montant, date d'effet | **Une dotation par période** (V2-5) |
| **mise de côté déclarée** *(T2)* | Budget ou provision, compte d'épargne, montant ou virements réalisés, date | Facultative. **Information seulement** : n'entre dans **aucun** calcul de reste libre. Absente = « non renseigné », jamais 0 |
| **dépense** | Date, total, **ventilation** par catégorie, nature (habituelle ou exceptionnelle), **parts payées par moyen de paiement**, source (manuelle ou ticket), lignes d'articles facultatives, note | **Somme des parts = total, au centime** ; une dépense n'est comptée qu'une fois |
| **remboursement** | Date de réception, montant, **dépense d'origine** (ou aucune) | Sans dépense d'origine : accepté et signalé |
| **déplacement** | Date, montant, **source** et **destination** (reste libre, budget, compte d'épargne, espèces) | Ni dépense ni revenu |
| **compte** | Épargne, réserve ou espèces ; intitulé | Aucun numéro de compte, aucune banque obligatoire |
| **solde daté** | Compte, date, montant | Sans solde à une date : variation **inconnue** |
| **réserve** | Compte support, libellé, montant, **objectif** et **date cible** facultatifs | **Étiquette** sur une partie d'un solde : elle n'ajoute pas d'argent |
| **provision** | Charge annuelle liée, montant cible, date d'échéance, budget associé | Une charge annuelle est **provisionnée ou non**, jamais les deux |
| **ajustement** | Période, **montant signé**, type (déficit non reporté, écart de confirmation), **motif**, date de décision | Toujours visible dans les bilans |
| **confirmation de fin de période** | Période, montant déclaré par l'utilisateur, date | Facultative (C2) |
| **confirmation de dépenses** *(P4, T4)* | Période, **date de couverture** (dernier jour confirmé), **date et heure** de la confirmation | Facultative. L'état « à jour » **se déduit** : la couverture va jusqu'au jour du calcul (ou jusqu'à la fin d'une période terminée) **et** aucune dépense datée dans la couverture n'a été créée, modifiée ou supprimée depuis l'heure de la confirmation (journal des modifications). **Aucun état stocké en plus** |
| **état de complétude** | Pour chacune des quatre catégories de faits : **complète**, **à compléter**, **je ne sais pas**, **je préfère ne pas répondre**, **plus tard** | Aucun de ces états n'est un zéro |
| **journal des modifications** | Entité, opération, date, valeur précédente | Corbeille, annulation, audit |

### 4.3 Ce que le moteur ne reçoit **jamais**

Âge, tranche d'âge, situation personnelle ou professionnelle, profil d'usage (« je sais / je ne sais pas / je n'ai pas envie »), niveau d'accompagnement, objectifs personnels, réponses du questionnaire autres que financières. **Ces réponses vivent dans l'espace, hors du moteur** ; elles ne changent aucun résultat (R22). Un test automatique lira le dossier du moteur et refusera ces notions.

### 4.4 Les résultats rendus, et la compatibilité avec les anciennes sauvegardes

**Pour chaque période**, le moteur rend : les lignes comptées (avec leur état), les montants **R, C, B, S, H, O, F, A, U** (section 6), le **reste libre**, l'**argent restant à ce jour**, le **reste prévisionnel**, les **budgets** (dotation, cumulé, disponible, dépensé, restant), la **fiabilité**, l'**état des dépenses** de la période (à jour ou non confirmées, P4), la **part confirmée et non confirmée du cumulé** de chaque budget (P2), le **nombre d'échéances de chaque règle** dans la période (P3), la **liste de ce qui manque**, la **liste de ce qui est estimé**, les **avertissements**, et l'**explication ligne à ligne** (« d'où vient ce chiffre »). Tout est sérialisable en JSON.

**Anciennes sauvegardes (point 4 de tes vigilances) :**
1. Une sauvegarde `.kombien` actuelle (version de structure 1, version 0.1.0 à 0.1.6) **ne contient aucun fait financier**. L'étape 2 **ne change ni le format ni la structure** : elle reste restaurable à l'identique.
2. À l'étape 3, **toute nouvelle table sera facultative à la lecture** : une ancienne sauvegarde se restaure en laissant ces tables **vides** (« aucun fait saisi »), jamais en inventant de valeurs. Le moteur sur une base vide rend un résultat **insuffisant** et le dit.
3. **Une sauvegarde plus récente que l'application est refusée** sans rien modifier (déjà le cas).
4. Le fichier d'essai `tests/fixtures/sauvegarde-etape-1.json` (vraie sauvegarde de la version 0.1.0) **ne sera jamais régénéré** ; il devra rester restaurable à chaque évolution.

---
## 5. Les règles R1 à R22

*R1 à R17 reprennent la numérotation de la V1 (le cahier, les décisions et les tests y renvoient). R18 à R22 sont nouvelles.*

### R1 — Revenus, échéances et revenus variables *(D2, D6, C1 ; salaires variables, argent de poche, bourse, rentrées occasionnelles)*

**Règle**

1. **Un revenu récurrent est une règle datée qui produit une échéance par date prévue** *(C1, validé)* : un salaire par mois, un argent de poche par lundi, un complément par trimestre. **Une échéance = une ligne.** C'est ce qui empêche la double paie.
2. **La date nominale choisit la période** *(validé, changement A)* : l'échéance appartient à la période qui **contient sa date nominale**. La **date réelle** de réception sert au **bilan annuel** ; elle **ne change pas la période**, sauf si vous le demandez ligne par ligne (« Rattacher à la date réelle »).
3. **Date nominale inconnue** *(à valider V2-3)* : le moteur prend le **1er du mois**, marque l'échéance « **jour approximatif** » et le dit. Vous pouvez la préciser quand vous voulez. Ce n'est qu'un **repère de rattachement** : le montant, lui, n'est jamais deviné.
4. **Quatre états du montant** *(validé)* : **attendu** (exact), **estimé** (approximatif), **reçu**, **inconnu**. Un montant de **zéro connu** (revenu nul confirmé, mois sans versement prévu) est un montant : il se calcule.
5. **Estimer puis confirmer, sans doublon** *(D2, validé)* : la ligne est préparée avec la **valeur habituelle** de la règle, marquée « estimé » si elle est approximative. À la réception, le montant réel **remplace** l'estimation **sur la même ligne** ; l'historique garde « estimé 1 900,00 € → reçu 1 874,50 € ».
6. **Reçu en plusieurs fois** *(validé, S-25)* : la ligne compte **le plus grand** de son montant prévu et de la somme déjà reçue, tant que vous ne dites pas « c'est complet » ; ensuite elle compte la somme reçue.
7. **Reçu en avance ou en retard** *(validé, S-20 à S-23)* : la **période ne change pas**. Un salaire attendu fin février et reçu le 2 mars reste **dans février** et est signalé « reçu en mars ». *(En « paie à paie », un versement qui arrive avant l'ouverture de sa période est mis en attente et rattaché à la période suivante dès son ouverture ; il n'augmente pas le reste libre de la période en cours.)*
8. **Revenus variables : trois façons, au choix de l'utilisateur, jamais choisies automatiquement** *(précision)* :

   | Façon | Pour quel cas | Ce que compte le moteur |
   |---|---|---|
   | **Récurrent estimé** | Un salaire qui varie un peu (heures, primes, commissions) | La **valeur habituelle** déclarée, marquée « **estimé** » ; remplacée par le réel à la réception |
   | **Récurrent à montant inconnu** | Un revenu dont vous ne pouvez rien dire d'avance | **Rien** tant qu'il n'est pas reçu ; l'appli signale « montant inconnu » (R11, R19) |
   | **Rentrée occasionnelle** | Une prime, un petit travail, un cadeau, une vente | **Rien d'avance** ; compté **une fois**, à sa date réelle |

   **Le moteur ne devine jamais une valeur** : aucune moyenne, aucune extrapolation. Après une confirmation qui diffère de la valeur habituelle, l'appli **peut proposer** de mettre la règle à jour (« ce mois uniquement » ou « ce mois et les suivants », R3) ; **jamais appliqué seul**.
9. **Revenu attendu non reçu à la fin de la période** *(validé, R10)* : il **reste « attendu depuis le … »**, il est compté comme attendu (montant « estimé »), le bilan est marqué **incomplet** ; il n'est **jamais supprimé ni mis à 0 en silence**. Vous pouvez le déclarer « **non versé** » : il devient alors un **zéro connu**.
10. **Revenus versés seulement certains mois** *(précision, S-202, S-203)* : la règle porte ses **mois concernés** (« de septembre à juin », « janvier, avril, juillet, octobre »). **Hors de ces mois, aucune échéance n'existe : c'est un zéro connu, pas un inconnu.**
11. **Rentrées occasionnelles** *(validé, R1.7)* : rattachées à la période qui contient leur **date réelle**, comptées **une seule fois**, **jamais recopiées** à la période suivante, jamais « prévues » sans règle explicite.
12. **Plusieurs personnes** *(validé)* : chaque personne a **ses propres lignes et ses propres dates** ; le total est la somme des lignes.
13. **Aides** (CAF, AAH, APL, RSA, prime d'activité, allocations familiales…) *(validé)* : des revenus comme les autres, groupés ou détaillés au choix.
14. **Aide au logement** *(D6, validé)* : question « À qui votre aide est-elle versée ? ». **À vous** : loyer complet en charge + aide en revenu. **Au propriétaire** : seulement le **loyer qui reste à votre charge** ; l'aide est **affichée à titre informatif**, **jamais comptée en revenu** (sinon elle serait comptée deux fois).
15. **Un revenu n'est jamais négatif** *(précision)* : une somme qui vient réduire une dépense est un **remboursement** (R9), pas un revenu négatif.

**Exemples chiffrés (sans report)**

- *Couple, S-24* : Alice estimée à 1 900,00 €, reçoit 1 874,50 € : reste libre **600,00 € → 574,50 €** (− 25,50 €), **toujours un seul salaire**.
- *Revenu nul (CP-05)* : le salaire estimé d'Alice (1 900,00 €) est confirmé à **0,00 €** : reste libre **600,00 € → − 1 300,00 €**. C'est un zéro **connu**, calculé ; il n'est pas traité comme un manque.
- *Argent de poche chaque lundi (S-200)* : 10,00 € × **4 lundis** en février 2027 = 40,00 € ; × **5 lundis** en mars 2027 = 50,00 €.

**L'appli affiche** : « Attendu », « Estimé », « Reçu le 26 janvier », « Reçu en mars », « Jour approximatif » ; jamais deux lignes pour le même salaire.
**On testera** : S-20 à S-29, S-200 à S-202, CP-05, CP-06.

---

### R2 — Périodes : mois civil, jour choisi, de paie à paie *(D2, Q2 ; périodes personnalisées)*

**Règle**

1. **Trois types, un seul actif à la fois** *(validé)* : **mois civil** (du 1er inclus au 1er suivant exclu) ; **jour choisi** (par exemple du 26 inclus au 26 suivant exclu) ; **de paie à paie** (la période commence à la réception du revenu principal et finit à la réception suivante). **Aucune période hebdomadaire n'est ajoutée** : un argent de poche hebdomadaire est une **fréquence**, pas une période (R1).
2. **Bornes** *(validé)* : début **inclus**, fin **exclue**. **Aucun chevauchement, aucun trou.** Un jour n'appartient qu'à une période.
3. **Jour choisi 29, 30 ou 31** *(validé)* : quand le jour n'existe pas dans le mois, c'est le **dernier jour du mois**. Les bornes successives sont donc : 31 janv., 28 févr., 31 mars, 30 avr., 31 mai… **(29 févr. en 2028)**. Durées : 28, 31, 30, 31 jours (2027) ; 29 jours en février 2028.
4. **Paie à paie** *(validé)* : le **revenu principal** est choisi par vous (par défaut le plus élevé). La période reste **ouverte** jusqu'à la saisie de la réception du revenu principal ; **avant cela**, l'appli prévoit la **même durée que la période précédente**. Au-delà de **45 jours**, elle signale « période inhabituellement longue » **sans rien bloquer** (Q2). *Si le revenu principal est plus fréquent que mensuel, les périodes sont courtes : le moteur les calcule fidèlement ; le conseil de choisir un autre type relève de l'étape 3.*
5. **Quelle période pour quelle échéance** *(C1 + changement A, validé)* : **chaque échéance (revenu, charge, dotation, versement d'épargne prévu) appartient à la période qui contient sa date nominale.** En « paie à paie », l'échéance du revenu principal appartient à **la période qu'elle ouvre**. Dépenses, remboursements et rentrées occasionnelles : la période de leur **date réelle**.
6. **Une charge due plusieurs fois dans une période l'est plusieurs fois** *(Q2, validé)* : dans une période de plus d'un mois, **chaque échéance est comptée**. **Une charge réelle n'est jamais oubliée.** Une période très longue (revenu principal en retard) contient donc deux loyers si deux dates de loyer s'y trouvent (CP-01).
7. **Début du suivi** *(précision)* : aucune échéance antérieure à la date de début du suivi n'est préparée (rien n'est inventé). La première période, si elle est incomplète, est marquée « **suivi commencé le … ** » et son bilan est marqué incomplet (R14).
8. **Dotations de budget : une par période, quelle que soit sa durée** *(à valider V2-5)*. Une période inhabituellement longue ou courte est signalée ; vous pouvez modifier une dotation « ce mois uniquement » (R4). Les comparaisons entre périodes se font **en euros par jour**, avec la durée affichée.
9. **Changer de type de période** *(à valider V2-5)* : le changement a une **date d'effet**, qui est toujours **la fin d'une période et le début de la suivante**. **Les périodes déjà closes gardent leurs bornes et leur historique.** La période en cours se termine à la date d'effet ; la première période du nouveau type va de cette date à **la borne suivante du nouveau type**. Le moteur applique ces bornes **telles quelles** et **signale** une durée inhabituelle (plus de 45 jours, ou moins de 15 jours : seuils provisoires) ; il ne fusionne et n'étire rien tout seul.
10. **Le nouveau mois ne bloque jamais** si le précédent n'est pas complet *(validé)*.
11. **Une règle mensuelle donne une échéance par mois, pas toujours une par période** *(précision P3, à valider)*. La date nominale choisit la période (point 5) **et c'est tout** : le moteur **ne déplace rien tout seul**. Avec le **mois civil**, une règle mensuelle tombe **exactement une fois** par période. Avec un **jour choisi** ou **de paie à paie**, une période contient en général **une** échéance, mais **exceptionnellement zéro, deux ou, si elle est très longue, davantage** : (a) quand le jour de la règle n'existe pas dans un mois court (le 29, 30 ou 31 devient le **dernier jour du mois**) et tombe **sur la borne** d'une période ; (b) quand une période est plus longue ou plus courte qu'un mois (paie à paie, changement de type : points 4 et 9). **Contrôle fait** (2027 à 2030 ; tous les « jours choisis » de 1 à 31 et tous les jours d'échéance de 1 à 31, soit **961 combinaisons**) : **955 combinaisons donnent exactement une échéance dans chaque période** ; **six** donnent parfois zéro ou deux : jour choisi **29** avec échéance le **28** ; jour choisi **30** avec échéance le **28** ou le **29** ; jour choisi **31** avec échéance le **28**, le **29** ou le **30**. Pour les cinq premières, **seulement autour de février** ; pour « jour choisi 31, échéance le 30 », **un mois sur deux** environ (les mois de 30 jours). **Pour les périodes de durée normale (mois civil, jour choisi, 28 à 31 jours), jamais plus de deux.** *(précision T1)* **Pour une période exceptionnellement longue** (paie à paie avec un revenu très en retard, changement de type), **le nombre d'échéances n'est pas limité** : trois loyers, quatre… autant que de dates dans la période. **Le moteur ne plafonne jamais ce nombre.**
12. **Ce que le moteur garantit alors** *(précision P3)* : (a) **chaque échéance est dans une seule période** (**sans plafond** : 0, 1, 2, 3… selon la durée) et **aucune n'est perdue** (test de couverture, R3.4) : **sur plusieurs périodes, le total est exactement celui des échéances de la durée** ; (b) la période concernée est **signalée** (avertissement A6) : « Cette période contient **deux** échéances de “Loyer” » ou « **aucune** échéance de “Loyer” », **avec la période voisine** (« la suivante en contiendra deux »), pour qu'un reste libre **exceptionnellement bas ou haut** ne soit pas pris pour la normale ; (c) tu peux **rattacher une échéance à la période voisine**, ligne par ligne : **un choix de ta part**, visible dans le détail, jamais automatique ; l'échéance reste comptée **une seule fois** ; (d) le **reste libre** est calculé **avec les échéances que la période contient réellement** : le moteur **ne lisse jamais**.

**Exemples chiffrés**

- *Paie à paie, période longue (CP-01, sans report)* : revenu principal de 1 900,00 € reçu le 26 janvier, **suivant reçu le 14 mars** (47 jours). Loyer et charges de 1 100,00 € par mois dus les 5 : **les échéances du 5 février et du 5 mars** sont dans la période (2 × 1 100,00 €) ; budgets 500,00 € ; reste libre **1 900 − 2 200 − 500 = − 800,00 €**, avec le message « période inhabituellement longue : deux loyers y figurent ». Sur une période d'un mois : 300,00 €.
- *Jour choisi 31 (CP-02)* : 31 janv. → 28 févr. 2027 (28 jours) → 31 mars (31 jours) → 30 avr. (30 jours).
- *Changement de type (CP-03, sans report)* : « jour choisi 26 » → « mois civil » avec effet au 1er avril 2027. La période en cours devient **26 févr. → 1er avr.** (34 jours, signalée) ; elle contient **deux** salaires (26 févr. et 26 mars) et **un** loyer (5 mars) : 2 × 1 900 − 1 100 − 500 = **2 200,00 €**. Puis **1er avr. → 1er mai** : 300,00 €. Chaque salaire et chaque loyer est compté **une fois** dans l'ensemble.
- *Période très longue (T1, S-210 f, sans report)* : paie à paie, revenu principal de **1 900,00 €** reçu le 26 janvier, **suivant reçu le 20 avril** (**84 jours**), loyer et charges de **1 100,00 €** dus les 5, budgets **500,00 €** : **trois loyers** (5 février, 5 mars, 5 avril) : 1 900 − 3 × 1 100 − 500 = **− 1 900,00 €**, avec le message « période inhabituellement longue : **trois** loyers y figurent ». **Aucun plafond à deux.**
- *Zéro puis deux échéances (S-210, sans report)* : périodes « du 31 au 31 », loyer de **650,00 €** dû le **30**, salaire de **2 000,00 €** le **31**, budgets **400,00 €**. **31 janv. → 28 févr. : 1 600,00 €** (aucun loyer : celui de février tombe le 28, début de la période suivante) ; **28 févr. → 31 mars : 300,00 €** (deux loyers : 28 février et 30 mars) ; **moyenne 950,00 € par mois**, comme avec le mois civil. Avec le mois civil : **950,00 € chaque mois**.

**On testera** : S-20 à S-27 ; jours 29, 30, 31 en 2027 et 2028 ; années bissextiles (2028 oui, 2100 non) ; aucun chevauchement ni trou ; CP-01 à CP-04 ; **S-210** et le **balayage des 961 combinaisons** (jour de période × jour d'échéance, 2027 à 2030 : jamais plus de deux échéances **sur ces périodes de 28 à 31 jours**, jamais une échéance perdue ni comptée deux fois, mois civil toujours égal à une) ; **période très longue sans plafond** (84 jours : trois loyers, 120 jours : quatre).

---

### R3 — Charges, crédits et mensualités terminées *(C1, Q2)*

**Règle**

1. Une charge est une **règle datée** : **montant ou « inconnu »**, **précision** (exact ou approximatif), **fréquence** (mensuelle, bimestrielle, trimestrielle, semestrielle, annuelle, personnalisée, irrégulière : voir la section 4.2), **date habituelle** si connue *(validé ; fréquences élargies le 8 décembre)*. Elle produit **une échéance par date prévue** (C1). **Jour inconnu : 1er du mois, « jour approximatif »** (V2-3, comme R1.3). Pour une charge **mensuelle**, cela donne **exactement une échéance par mois**. **Une période n'en contient pas toujours une seule** : avec le mois civil oui, avec un jour choisi ou de paie à paie elle peut **exceptionnellement** en contenir **zéro ou deux** (R2.11, *précision P3*).
2. **Changer un montant** : « **ce mois uniquement** » ou « **ce mois et les suivants** ». **L'ancien montant n'est jamais effacé** : l'historique garde « 90,00 € jusqu'en février, 96,00 € à partir de mars » *(validé)*.
3. **Une charge prévue puis payée = une seule ligne** (P2). Payée en plusieurs fois : même règle que R1.6.
4. **Filet de sécurité** *(C1, validé)* : un **paiement réel sans échéance prévue** (règle absente, terminée, ou changement de dates) est enregistré comme **ligne « non prévue »**. **Il est compté une fois, jamais perdu.** L'appli propose de le rattacher à l'échéance voisine de la même règle ; **le rapprochement est décidé par vous**, jamais fait seul. **Test de couverture** : tout paiement réel est soit rattaché à une échéance, soit « non prévu » ; aucun n'est absent des totaux, aucun n'y est deux fois.
5. **Crédit** *(validé)* : mensualité, fréquence, **date de dernière échéance si connue**. **Mensualité terminée** : après la dernière échéance, **la charge s'arrête toute seule** ; **le montant libéré retourne automatiquement dans le reste libre, sans aucune décision à prendre** ; l'appli peut afficher **une seule fois** un message facultatif « Votre crédit voiture est terminé : 220,00 € par mois sont désormais disponibles. Vous pouvez en mettre une partie de côté. » Si la **date de dernière échéance est inconnue**, la charge continue jusqu'à ce que vous la terminiez ; si elle est connue, un **rappel** est proposé avant la fin.
6. **Charges annuelles** *(validé)* : deux façons, **jamais les deux** : **sans provision** (la charge compte dans la période de son échéance : une « bosse ») ou **avec provision** (R8).
7. **Charge inconnue** *(validé)* : la ligne existe sans montant ; elle n'est pas comptée à 0 (R11, R19).

**Exemple chiffré** *(S-30)* : crédit de 250,00 € par mois, dernière échéance en janvier ; en février les charges passent de 2 067,68 € à 1 817,68 € et le **reste libre de 322,32 € à 572,32 €**, sans rien faire. Sur 12 mois : 3 000,00 €.

**L'appli affiche** : « Prévu », « Payé », « Non prévu », « Estimé », « Dernière échéance le … ».
**On testera** : S-30 à S-33, S-207, **S-210**, CP-01, CP-06, CP-16, **CP-18** (factures de toute périodicité) et le **test de couverture** des paiements.

---

### R4 — Budgets : dotation, cumulé, disponible, dépassement *(D5, Q4)*

**Règle**

1. Un budget regroupe **une ou plusieurs catégories**. Une dépense compte dans **le budget de sa catégorie** ; une catégorie **sans budget** est « **hors budget** » *(validé)*.
2. À chaque période, un budget a : une **dotation** (la nouvelle somme, prélevée sur le reste libre ; **une par période**, V2-5), un **cumulé** (ce qui reste des périodes précédentes), un **disponible = dotation + cumulé (± sommes déplacées)**, un **dépensé** et un **restant = disponible − dépensé, jamais négatif** *(validé)*.
3. **Par défaut, le restant reste dans le budget** (il devient le cumulé suivant). **Rien ne retourne dans le reste libre, rien ne part vers l'épargne** (P5, Q4). *Une libération automatique d'un budget « consommable » n'existe pas en V1.*
4. **Seule la dotation** diminue le reste libre. **Le cumulé ne le diminue pas une seconde fois** *(validé)*.
5. **Dépassement** : seule la part qui dépasse le disponible diminue le reste libre. Vous pouvez déplacer une somme vers ce budget pour la couvrir (R6) *(validé)*.
6. **Une dépense dans un budget ne diminue pas le reste libre** : elle consomme le budget *(validé)*.
7. **Changer une dotation** : « ce mois uniquement » ou « ce mois et les suivants ». Une dotation à 0 **n'efface pas le cumulé**.
8. **Archiver un budget** : les sommes restantes **restent affectées au budget archivé** (consultable) ; l'appli le rappelle sans bloquer.
9. **Les budgets ne sont jamais modifiés par le moteur** *(P8)* : une suggestion de budget (R13) n'est appliquée que par votre clic.
10. **Cumulé confirmé et cumulé non confirmé** *(précision P2, à valider)* : le **cumulé** d'un budget a **deux parts**. Le **cumulé confirmé** vient des périodes **terminées** dont les **dépenses sont à jour sur toute la période** (R11.10 : la confirmation couvre **jusqu'au dernier jour** de la période). Le **cumulé non confirmé** vient des autres : la dotation y a été mise, mais **on ne sait pas si de l'argent en est sorti sans être saisi** (« absence de saisie ≠ absence de dépense »). Conséquences : (a) le **disponible** reste « dotation + cumulé », mais l'écran **dit quelle part est non confirmée** : « 1 320,00 € disponibles, dont 900,00 € non confirmés » ; (b) le cumulé, confirmé ou non, **ne change jamais le reste libre** (point 4) ; (c) **rien n'est déplacé ni libéré tout seul** (point 3) ; (d) **confirmer une période jusqu'à son dernier jour** (un geste) fait passer **sa part** en « confirmé » ; une confirmation faite **avant la fin** (par exemple le 25 pour une période qui finit le 31) **ne couvre que son jour** : la part reste non confirmée jusqu'à une nouvelle confirmation *(précision T4)* ; **ajouter, modifier ou supprimer une dépense** de cette période lui **retire** sa confirmation (R11.10) ; (e) la **dotation de la période en cours** n'est ni confirmée ni non confirmée : elle est **de la période** ; (f) une **longue absence** (R20.5) produit donc des cumulés non confirmés, **jamais** un « disponible » présenté comme sûr.
11. **« Confirmé » ne veut pas dire « mis de côté »** *(précision T2, à valider)* : un budget ou une provision est une **réservation dans KOMBIEN** : sa dotation est retirée du reste libre pour dire « cet argent a un usage », mais **elle ne déplace aucun argent réel**. « **Confirmé** » (point 10) dit seulement qu'**aucune dépense n'a été oubliée** : il ne dit **pas** que l'argent est **réellement séparé** sur un compte. L'**argent mis de côté réellement** est une **autre information** : ce sont les **virements réalisés** vers un compte d'épargne, rattachés à ce budget ou à cette provision (R7.6 ; une réserve peut être rattachée à une provision, R7.4). **Sans cette information : « non renseigné »**, jamais 0 et jamais « oui » ; un **zéro connu** (compte rattaché, aucun virement) **est** un montant. Pour une **provision**, l'écran distingue donc : « **Réservé dans KOMBIEN** : 280,00 € (dont 120,00 € non confirmés) » · « **Mis de côté sur un compte** : 100,00 € » (ou « non renseigné ») · « il manque 180,00 € à mettre de côté » (**information**, jamais un blocage). **Le reste libre, les provisions (R8) et les suggestions ne dépendent jamais de ce qui est mis de côté réellement** : ils reposent sur les réservations. KOMBIEN **ne déplace jamais d'argent** à ta place (P5, P8) ; un « mis de côté » supérieur au réservé est une **information** (« 20,00 € de plus que nécessaire »), jamais un revenu.

**Exemple chiffré** *(S-51)* : vêtements 150,00 € par période, rien dépensé pendant 3 périodes : **cumulé de 450,00 € à la fin de la 3e**. À la 4e : dotation 150,00 € + cumulé 450,00 € = **600,00 € disponibles** ; un achat de 400,00 € laisse **200,00 €** ; le reste libre ne bouge pas.

**Exemple chiffré** *(S-209, après trois mois d'absence)* : budget courses de 300,00 € par période, **cumulé confirmé de 120,00 €** à la fin de mars, **rien de saisi d'avril à juin** : en juillet, **dotation 300,00 € + cumulé 1 020,00 € (dont 900,00 € non confirmés) = 1 320,00 € disponibles**, le reste libre n'en est pas touché.

**On testera** : S-01 à S-05, S-50 à S-55, **S-209**, **S-213**.

---

### R5 — Dépenses, ventilation, tickets, doublons

**Règle**

1. Une dépense a : **montant total**, **catégorie**, **date** (aujourd'hui par défaut), nom facultatif, **moyen de paiement** facultatif, nature **habituelle ou exceptionnelle** *(validé)*.
2. **Ventilation** : plusieurs catégories possibles ; **la somme des parts est exactement le total, au centime** (répartition au plus grand reste) ; **la dépense n'est comptée qu'une fois** *(validé)*.
3. **Un ticket crée une seule dépense** (P6) ; ses lignes la **détaillent**, elles ne s'y ajoutent pas *(validé)*.
4. **Moyen de paiement mixte** *(C6, voir R9 ; ventilation : R9.8)* : la part payée par **bon d'achat ou avoir** n'est **pas** une dépense en argent ; la dépense est le **montant réellement payé**.
5. **Doublon probable** (même magasin, même date, même total, ou même ticket déjà scanné, y compris entre une saisie manuelle et un ticket) : « **Cette dépense existe peut-être déjà** » avant enregistrement *(validé)*.
6. **Habituelle ou exceptionnelle** : l'appli peut le **suggérer**, vous corrigez. Une dépense exceptionnelle est écartée des **suggestions** de budgets (R13), **pas** du reste libre.
7. Une dépense datée dans une **période déjà passée** déclenche une **correction rétroactive** (R12).

**Exemple chiffré** *(S-120, S-122)* : ticket de 92,50 € ventilé 65,00 + 15,00 + 12,50 : **92,50 € déduits une seule fois**. Remise globale de 2,00 € répartie : 1,41 + 0,32 + 0,27 = 2,00 €.

---
### R6 — Déplacer de l'argent : reste libre, budgets, épargne *(validé)*

**Règle** : un déplacement **n'est jamais une dépense ni un revenu**. Le moteur déduit son effet d'après la **source** et la **destination**.

| De → vers | Effet sur le reste libre | Effet ailleurs |
|---|---|---|
| **Reste libre → budget** | **− la somme** | disponible du budget **+** la somme |
| **Budget → reste libre** | **+ la somme** | disponible du budget **−** la somme (**maximum : son restant**) |
| **Budget → autre budget** | **inchangé** | l'un **−**, l'autre **+** |
| **Reste libre → épargne** | **− la somme**, **sauf** si elle **réalise** un versement déjà prévu (R7) | solde du compte d'épargne **+** |
| **Épargne → reste libre** | **+ la somme** (**apport d'épargne**, **pas un revenu**) | solde du compte **−** |
| **Budget → épargne** | **inchangé** | disponible du budget **−**, solde du compte **+** |
| **Épargne → budget** | **inchangé** | solde du compte **−**, disponible du budget **+** |
| **Compte d'épargne → autre compte** | **inchangé** | total de l'épargne **inchangé** |
| **Retrait d'espèces** | **inchangé** | **aucune dépense créée** ; les achats en espèces sont saisis comme des dépenses |

**Limites** : on ne déplace pas hors d'un budget **plus que son restant** ; on ne déplace pas hors d'un compte plus que son solde déclaré (l'appli prévient, sans bloquer).
**Un déplacement fait à une date n'est jamais modifié par une correction ultérieure** (R12).

**Exemples chiffrés (jeu de départ, sans report)** : S-40 : 50,00 € du reste libre vers courses → **272,32 €** (courses 550,00 €). S-41 : 40,00 € de courses vers le reste libre → **362,32 €**. S-42 : 30,00 € de courses vers vêtements → **322,32 €**. S-43 : 100,00 € du reste libre vers l'épargne (non prévu) → **222,32 €**. S-44 : 100,00 € de l'épargne vers le reste libre → **422,32 €**, revenus inchangés. S-45 : 100,00 € d'imprévus vers l'épargne → **322,32 €**. S-46 : 80,00 € de l'épargne vers courses → **322,32 €** (courses 580,00 €).

---

### R7 — Épargne, comptes, réserves, objectifs, économies réalisées *(D12, cahier §11 ; économies)*

**Règle**

1. **Compte d'épargne** *(validé)* : un intitulé, un **solde de départ daté**, ensuite des **soldes datés**. **Aucun numéro de compte, aucune banque obligatoire.**
2. **Deux façons de suivre, au choix, jamais additionnées** *(validé)* : **par actualisation périodique** du solde, ou **par virements** saisis (facultatif).
3. **Épargne prévue puis réalisée = une seule ligne** *(validé, S-48, S-49)*. Un virement vers un compte qui a un **versement prévu** dans la période **réalise ce versement** : le reste libre **ne bouge pas**. S'il le **dépasse**, **seul l'excédent** réduit le reste libre. *(Précision : s'il est **inférieur** et que vous déclarez la ligne terminée, **le versé remplace le prévu** et la différence revient dans le reste libre ; c'est la règle des lignes à versements multiples, R1.6.)*
4. **Réserve (projet)** *(validé)* : une **étiquette** sur une partie d'un compte. **Elle n'ajoute pas d'argent.** L'appli n'additionne **jamais** une réserve et son compte support.
5. **Variation d'un solde** entre deux dates *(validé)* : **expliquée** par les virements saisis, ou **non expliquée** (intérêts, virements non saisis…) : « **Variation non expliquée : 50,00 €** », **jamais présentée comme une économie**. **Sans solde à une date, la variation est « inconnue »**, jamais 0.
6. **Quatre notions toujours distinguées** *(validé, cahier §11)* :

   | Notion | Définition | Source |
   |---|---|---|
   | **Argent mis de côté** | Virements réalisés vers l'épargne | Virements saisis |
   | **Argent réservé** | Étiquettes sur les soldes | Réserves |
   | **Évolution des soldes** | Solde de fin − solde de début | Soldes datés |
   | **Épargne nette** | Revenus reçus − charges payées − dépenses | Faits confirmés ; **« insuffisante » si des faits manquent** |

   Une hausse de compte **n'est pas forcément une économie réelle**. *(Précision T2 : une provision ou un budget **réservé** dans KOMBIEN n'est **pas** de l'argent « mis de côté » tant que des virements ne l'ont pas réellement séparé : R4.11.)*
7. **« Économies du mois » (réelles, pas prévues)** *(précision, cahier §4 et §12)* : avec des **virements saisis**, c'est l'**argent réellement mis de côté** (virements réalisés − apports d'épargne). Avec **seulement des soldes**, l'appli affiche « **Évolution des soldes** » (dont la part non expliquée) et **n'emploie pas le mot « économie »**. Sans aucune de ces données : « **Données insuffisantes** ». Jamais le montant **prévu**.
8. **Apport d'épargne** : de l'argent pris sur l'épargne **ne compte jamais comme revenu** ; il apparaît à part dans les bilans.
9. **Objectif d'épargne facultatif** *(précision, cahier §11)* : une réserve peut avoir un **montant objectif** et une **date cible**. L'appli calcule « **il manque X** » (objectif − montant réservé, jamais négatif). **Avec une date cible**, elle peut **suggérer** un versement par période = manque ÷ nombre de périodes restantes (période en cours comprise), réparti **au plus grand reste**. **Suggestion seulement** : aucun versement n'est fait ni inscrit sans vous (P5, P8) ; **aucune extrapolation** du rythme d'épargne passé.

**Exemples chiffrés**

- *S-80* : livret de **3 200,00 €** dont **700,00 €** « vacances » et **500,00 €** « voiture » : épargne totale **3 200,00 €**, réservé **1 200,00 €**, libre **2 000,00 €** (pas 4 400,00 €).
- *S-81 / S-82* : solde 1 000,00 € au 1er janvier, 2 virements de 200,00 €, solde déclaré 1 400,00 € : variation **expliquée 400,00 €**. Solde déclaré 1 450,00 € : **50,00 € non expliqués**, pas comptés comme économie.
- *Objectif (CP-12)* : réserve « vacances » à 700,00 €, objectif 1 200,00 € au 31 juillet 2027, nous sommes en décembre 2026 : **il manque 500,00 €** ; **8 périodes** (décembre à juillet) → suggestion **62,50 € par période** ; l'appli ne fait rien sans vous.

**L'appli affiche** : « Mis de côté », « Réservé », « Évolution des soldes », « Variation non expliquée », « Il manque 500,00 € pour votre objectif ».
**On testera** : S-80 à S-84, S-48, S-49, CP-12.

---

### R8 — Provisions pour charges annuelles *(validé ; économies)*

**Règle**

1. Une **provision** est un **budget** dont la dotation est **par période**, avec **cumul forcé** jusqu'au paiement.
2. Une charge annuelle est **soit** provisionnée, **soit** non provisionnée (R3), **jamais les deux**. Quand une provision est liée à une charge annuelle, **cette charge n'est plus comptée dans les charges de la période d'échéance** : elle est **payée par la provision**. *Si les deux étaient actives en même temps, le moteur le signale « À vérifier » (R19).*
3. **Dotation suggérée** = montant ÷ **nombre de périodes restantes** (période en cours comprise), réparti **au plus grand reste** (P3). Vous pouvez la modifier. *(Suggestion : R21.)*
4. **Au paiement**, la dépense **consomme la provision** : **le reste libre ne bouge pas**. Si le paiement **dépasse** la provision, **seul l'excédent** est un dépassement (R4). **La dotation de la période du paiement compte** : elle est disponible dès le début de la période.
5. **Paiement plus tôt ou plus tard** : même mécanisme ; **les dotations restantes s'arrêtent** une fois la charge payée ; **un reliquat reste dans la provision** jusqu'à ce que vous le déplaciez.
6. **Annuler une provision** : l'argent **reste affecté** ; vous le déplacez **vous-même** (P5).
7. La **date réelle de paiement** est conservée (bilan annuel par dates réelles).
8. **Provision insuffisante** *(précision P1, à valider)* : à tout moment avant l'échéance, le moteur calcule la **provision projetée à la date de la facture** = **cumul déjà acquis + dotations prévues des périodes restantes, période de la facture comprise** (point 4). **Écart = montant de la charge − provision projetée.** Si l'écart est **positif**, la provision est **insuffisante**.
9. **Ce que le moteur en fait** *(précision P1)* : (a) un **avertissement A7** dès la création de la provision, puis **à chaque début de période**, avec l'**écart**, la **date** et une **suggestion en trois chiffres** *(précision T3)* : la **dotation actuelle**, le **supplément nécessaire** (écart ÷ nombre de dotations restantes, réparti **au centime, au plus grand reste, sur les dotations restantes**), et la **nouvelle dotation suggérée = dotation actuelle + supplément** (c'est aussi : (montant − provision déjà acquise) ÷ nombre de dotations restantes). Les dotations **déjà passées ne sont jamais modifiées**. **Jamais appliquée sans ton clic** ; (b) l'écart est un **dépassement prévu** (R4.5) : il **diminue le reste libre de la période de la facture dès que cette période est préparée** (R20, aperçu compris), **pas seulement après le paiement** ; (c) il **ne diminue pas** le reste libre des périodes précédentes (il serait compté deux fois) ; (d) **rien n'est pris ailleurs en silence** (autre budget, épargne : P5) : tu peux déplacer de l'argent **toi-même** (R6) ; (e) charge **estimée** : écart **estimé**, marqué comme tel ; charge **inconnue** : **aucun écart calculé**, « montant de la facture à compléter », **jamais 0** (R11, R19) ; (f) provision **suffisante** : **aucun message**.
10. **Charge annuelle non provisionnée** *(précision P1)* : ce n'est **pas** une provision insuffisante : la charge est comptée **en entier** dans sa période (la « bosse », R3.6) et visible dans l'aperçu ; pas d'avertissement répété.
11. **Une provision n'est pas de l'argent mis de côté** *(précision T2)* : la provision est une **réservation** ; ce qui est réellement viré vers un compte est une **autre information, facultative** (R4.11). Aucun calcul de ce point n'en dépend.
12. **Somme déjà mise de côté avant la première dotation** *(décision du 8 décembre sur le questionnaire, à valider)* : si tu déclares qu'une somme est **déjà mise de côté** pour une facture, elle devient le **cumulé de départ** de la provision (un des « **cumulés des budgets entrants** » de la section 6). Elle **réduit l'écart** et les **suggestions** (nouvelle dotation = (montant − somme déjà acquise) ÷ nombre de dotations restantes). Elle n'est **ni un revenu ni une dépense** : le reste libre **n'en est pas modifié**. Elle est **déclarée** (pas « confirmée » par des dépenses à jour) et **distincte** de l'argent réellement mis de côté (R4.11). Aucune somme n'est comptée deux fois.

**Exemples chiffrés (jeu de départ, sans report)**

- *S-60* : assurance de **600,00 €** due en décembre, **50,00 €** par mois : reste libre **272,32 €** chaque mois, **y compris en décembre** (le paiement consomme la provision). Sur l'année, **600,00 €** au total, **pas 1 200,00 €**.
- *S-33* (sans provision) : décembre **− 277,68 €**. *S-62* : payée 630,00 € → dépassement **30,00 €**, reste libre **242,32 €**.
- *S-63* : provision commencée en avril (9 périodes) : **66,67 € × 6 + 66,66 € × 3 = 600,00 €**. *S-64* : payée en octobre (7 dotations) : provision **466,68 €**, dépassement **133,32 €**. *S-65* : payée 580,00 € : **20,00 € restent** dans la provision.
- *S-203 (retraité)* : taxe de **600,00 €** le 15 octobre, provision **50,00 € par mois** de novembre à octobre : **octobre = 400,00 €**, comme les autres mois à complément ; le calcul faux (taxe **et** dotation) donnerait **− 200,00 €**.
- *Provision insuffisante (S-208)* : taxe de **600,00 €** le **15 octobre 2027**, provision de **50,00 €** par mois commencée en **juillet**. Au **1er septembre** : provision projetée **200,00 €** (100,00 acquis + septembre + octobre), **écart 400,00 €** → avertissement ; reste libre de septembre **272,32 €** (322,32 − 50,00) ; **octobre : 272,32 − 400,00 = − 127,68 €**, **visible dès septembre dans l'aperçu**. Le calcul faux (provision supposée complète) donnerait **272,32 €** en octobre : **400,00 € de trop**. Suggestion : **50,00 € actuels + 200,00 € de supplément (400,00 ÷ 2) = 250,00 €** ; avec la dotation relevée à **250,00 €** dès septembre : **72,32 €** en septembre et en octobre, aucun dépassement.

**On testera** : S-60 à S-66, S-203, **S-208**, CP-15, **CP-17** ; **un test aléatoire** : pour toute provision et toute charge, **provision projetée + écart = montant** quand l'écart est positif, l'écart n'est jamais négatif, et **l'équation de conservation reste vraie** (section 6) avec le dépassement prévu.

---

### R9 — Remboursements, promotions, bons d'achat et avoirs *(D4, Q6, C6)*

**Règle**

1. **Trois choses différentes** *(validé)* : un **remboursement** corrige une **dépense** ; un **revenu** est de l'argent nouveau ; une **promotion** est une baisse de prix **sur le ticket** (un **coupon de réduction** en est une).
2. **Un remboursement n'est jamais un revenu** : il n'apparaît ni dans les revenus ni dans le bilan des revenus.
3. **Un remboursement est lié à sa dépense d'origine.** **Même période** : il **réduit la dépense** (donc le budget). **Période différente** : il est enregistré **à sa date de réception** comme **dépense négative hors budget** ; le **lien garde le coût net** de l'achat d'origine ; **la période d'origine n'est pas modifiée**.
4. **Sans dépense d'origine** : accepté, signalé « dépense d'origine non retrouvée ». **Supérieur à la dépense** : avertissement.
5. **Promotion** : la dépense est **le prix réellement payé** ; le **prix habituel** est conservé pour l'analyse des prix. Jamais enregistrée comme remboursement ni comme revenu.
6. **Bon d'achat ou avoir = moyen de paiement** *(C6, validé ; précisions à valider V2-6)* :
   - **La dépense est le montant réellement payé en argent** (carte, espèces, virement). **La part payée par bon d'achat ou avoir n'est pas une dépense** ; elle est **indiquée** sur la dépense (« dont 20,00 € payés par bon d'achat »).
   - **Aucune erreur de prix** : pour les **prix et quantités** (étapes 6 et 7), le prix d'un article est le **prix affiché à la caisse avant bon d'achat**. **Un bon d'achat n'est jamais une baisse de prix.**
   - **Un bon acheté par vous** est une **dépense à l'achat** (l'argent est sorti) ; son utilisation ne crée **pas** de seconde dépense. **Un bon reçu en cadeau n'est ni un revenu ni une dépense.**
   - **Retour contre avoir** (aucun argent rendu) : **pas un remboursement**. La dépense d'origine **reste** ; l'avoir devient un moyen de paiement futur.
7. **Retour de marchandise ≠ baisse de prix** *(exigence du 4 décembre, validé)* : un **retour remboursé annule l'achat** (l'article n'entre pas dans les prix) ; une **promotion reste dans les prix**, au prix payé, avec le prix habituel conservé.
8. **Ticket mixte payé en partie par bon d'achat ou avoir** *(précision P5, à valider)* :
   - **Une seule dépense** (P6) : **total à payer du ticket − part payée par bon ou avoir = argent réellement payé** (les remises sont déjà dans le total à payer, S-122). *Rien n'est compté deux fois : un bon acheté l'a été à son achat ; un bon cadeau n'est ni un revenu ni une dépense (point 6).*
   - **Ventilation par catégorie** : **par défaut, l'argent payé est réparti au prorata du montant de chaque ligne** (après remises de ligne), **au centime, au plus grand reste** (comme R5.2). Cette règle **n'invente aucune préférence** : elle ne dit pas que le bon a servi aux courses plutôt qu'aux vêtements.
   - **Option** : « le bon a servi pour ces articles ». La part du bon est alors **retirée d'abord de ces lignes**, **sans jamais dépasser le montant d'une ligne** (aucune part négative) ; s'il en reste, le **reliquat** est réparti **au prorata des autres lignes**. C'est **ton choix**, visible ; jamais automatique.
   - **Les prix des articles ne changent jamais** : prix affiché avant bon (point 6, R15). Le bon n'est pas une baisse de prix et la ventilation n'est pas un prix.
   - **Bon ou avoir supérieur au total** : argent payé **0,00 €** ; **dépense de 0,00 €** ; le **reliquat reste « crédit restant »** (ni revenu, ni dépense, **rien n'est rendu**), utilisable plus tard.
   - **Contrôles** : somme des parts = argent payé (K2) ; part payée par bon ou avoir ≤ total (K11) ; aucune part négative.

**Exemples chiffrés (jeu de départ, sans report)**

- *S-70* : chaussures 80,00 € (vêtements) remboursées le même mois : dépensé net **0,00 €**, reste libre **322,32 €**. *S-71* : remboursées le mois suivant : **+ 80,00 €** au reste libre de ce mois (**402,32 €**), revenus inchangés. *S-73* : pharmacie 40,00 € + mutuelle 25,00 € : coût net **15,00 €**, reste libre **307,32 €**. *S-72* : yaourts 4,00 € avec promotion de 1,00 € : dépense **3,00 €**, aucune ligne de remboursement.
- *Bon d'achat (CP-08)* : courses de **50,00 €** à la caisse, payées 20,00 € par bon d'achat et 30,00 € par carte : **dépense dans le budget courses 30,00 €** ; **prix des articles : 50,00 €**. Si vous aviez acheté ce bon 20,00 € : **20,00 + 30,00 = 50,00 €** au total, **une seule fois**. S'il était un cadeau : **30,00 €**.
- *Avoir (CP-09)* : chaussures 80,00 € par carte (dépense **80,00 €**), retournées contre un avoir de 80,00 € : **aucun remboursement, dépense toujours 80,00 €**. Pull de 120,00 € payé 80,00 € d'avoir + 40,00 € par carte : dépense **40,00 €**. Argent réellement sorti : **120,00 €**, ni plus ni moins.
- *Retour ou promotion (CP-10)* : jean 60,00 € retourné et remboursé : coût net **0,00 €**, **article retiré des prix**. Yaourts avec promotion : **restent dans les prix** à 3,00 €, prix habituel 4,00 €.
- *Ticket mixte avec bon (S-212)* : ticket de **92,50 €** (courses 65,00 + achats personnels 15,00 + vêtements 12,50), **20,00 € payés par bon d'achat**, **72,50 € par carte** : **une seule dépense de 72,50 €**, ventilée **50,94 + 11,76 + 9,80 = 72,50 €** ; prix des articles **65,00 / 15,00 / 12,50 €** inchangés ; reste libre **322,32 €**.

**On testera** : S-70 à S-76, CP-08 à CP-10, **S-212** (et sa variante par balayage : pour tout ticket, toute part de bon et toute imputation, somme des parts = argent payé, aucune part négative).

---

### R10 — Reste libre, report, déficit et confirmation *(D5, C2, Q3)*

**Formule** *(validé ; affichée dans « Comprendre ce montant »)* :

> **Reste libre = revenus + report + apports d'épargne + ajustements − charges − dotations des budgets − épargne prévue − versements non prévus − dépenses hors budget − dépassements**
> *(avec les déplacements de R6 ; les remboursements comptent comme des dépenses négatives ; un ajustement peut être positif ou négatif)*

**Règle**

1. **Seules les dotations de la période** sont retirées, pas le cumulé (R4).
2. **Le report est le reste libre de la période précédente**, positif ou négatif. Il a **deux parts** *(C2, validé)* : le **report confirmé** (vous avez confirmé le montant) et le **report non confirmé** (le calcul de l'appli). Rien n'est déplacé tout seul (P5). *[Annotation du 12 décembre 2026 (D-C16) : « report confirmé » vaut **au moment de la déclaration** ; après une correction, voir l'annotation de R12.3.]*
3. **Montant principal affiché** *(à valider V2-4)* : **reste libre moins le report positif non confirmé**. Le **report positif non confirmé est affiché à part**, juste dessous : « **+ 322,32 € reportés du mois précédent, à confirmer** ». **Un report négatif (déficit) est toujours inclus dans le montant principal** : on ne cache jamais une dette, et on **n'invente jamais de l'argent**. Le moteur rend **les deux valeurs et le total** ; l'écran choisit la présentation.
4. **Si le montant principal est négatif alors que le total ne l'est pas**, l'appli dit : « Votre reste libre du mois est négatif ; il serait couvert si le report de X € est confirmé. »
5. **Confirmation facultative en fin de période** *(C2, validé ; détails à valider V2-4)* : « Il me reste bien 322,32 € » ou « Il me reste 300,00 € ». Si le montant déclaré **diffère** du calculé, l'**écart** (déclaré − calculé) est enregistré comme un **ajustement visible**, avec un **motif obligatoire** à choisir dans une liste courte (« des dépenses non saisies », « un revenu non saisi », « une erreur de saisie », « autre »). **Tout le montant déclaré devient report confirmé.** *[Annotation du 12 décembre 2026 (D-C16) : « devient report confirmé » vaut **au moment de la déclaration** ; le montant déclaré reste un fait de l'historique, et l'écart éventuel d'une correction ultérieure est signalé (R12.3, annotation).]* Ce n'est **pas** un recalage sur le solde bancaire (reporté après la V1, D12) : aucun solde de banque n'est demandé.
6. **Déficit** *(Q3, validé)* : **par défaut reporté tel quel** (« − 150,00 € reportés »). **Trois façons de le traiter, à tout moment** : (1) **le laisser reporté** ; (2) **le couvrir avec de l'épargne** (apport d'épargne, R6) ; (3) **ne pas le reporter** : un **ajustement visible** « Déficit non reporté : 150,00 € », avec **motif** (« je l'ai couvert autrement, hors KOMBIEN », « montant saisi par erreur », « autre »), qui **apparaît dans les bilans**. L'ajustement est un **fait daté, de montant fixe** : si une correction rétroactive aggrave ensuite le déficit, l'appli l'explique et vous propose d'ajuster à nouveau. **Rien ne disparaît en silence.**
7. **Un déficit est signalé avec ses causes connues** *(cahier §12)* : le moteur liste les **postes réels** qui le creusent (dépassements, dépenses hors budget, revenus attendus non reçus…), **sans interprétation ni reproche**.
8. **Revenus attendus non reçus** : comptés comme attendus, marqués « estimé » (R1.9).
9. **Le reste libre n'est pas le solde bancaire** : si aucun solde courant n'est suivi, l'appli **ne prétend pas connaître la trésorerie réelle**.
10. **Jamais cumuler des estimations non confirmées comme disponibles** *(exigence du 4 décembre)* : c'est exactement la raison des points 2, 3 et 5.

**Exemples chiffrés**

- *S-50* : période 1 : reste libre **322,32 €**, non touché. Période 2 (mêmes chiffres) : **total 644,64 €** = montant principal **322,32 €** + report non confirmé **322,32 €**. *Le total est celui de la V1 ; seule la présentation sépare les deux.*
- *S-54* : revenus 2 000,00 €, charges 1 500,00 €, budget 400,00 €, dépense hors budget 250,00 € : reste libre **− 150,00 €**. Période suivante (reste libre propre 100,00 €) : **reporté : − 50,00 €** (montant principal, le déficit est inclus) ; **couvert par 150,00 € d'épargne : + 100,00 €** ; **non reporté : + 100,00 €**, avec l'ajustement visible de **150,00 €**.
- *Confirmation (CP-11)* : période 1 calculée **322,32 €**, vous déclarez « il me reste 300,00 € » : **écart − 22,32 €**, motif « des dépenses non saisies ». Période 2 : **322,32 € + 300,00 € de report confirmé = 622,32 €**. Sans confirmation : 322,32 € + 322,32 € non confirmés = **644,64 €**.

**On testera** : S-50 à S-55, S-90 à S-94, CP-11.

---
### R11 — Données manquantes : jamais égales à zéro *(P4, validé)*

**Règle**

1. **Quatre états** pour un montant : **reçu / payé**, **attendu**, **estimé**, **inconnu**. Seul « inconnu » n'a pas de montant. **Un zéro connu n'est pas un inconnu** (R1.4, R1.10).
2. **Un montant inconnu n'est jamais compté 0.** Le calcul est fait **sans lui**, l'appli **affiche ce qui manque** et la fiabilité tombe à « insuffisant » (R19). Une borne « au plus » ou « au moins » n'est donnée que si elle est **justifiée** (R19) ; sinon **calcul partiel**.
3. **Un montant estimé** est utilisé mais **marqué « estimé »** partout où il influence un total.
4. **Date inconnue ou approximative** : la ligne est rattachée au **1er du mois**, marquée « jour approximatif » (V2-3) ; le **bilan annuel par dates réelles** signale « date non renseignée ».
5. **Solde d'épargne manquant** : **variation inconnue**, pas 0.
6. **Aucune dépense saisie** pendant une période : **ce n'est pas « 0 € dépensé »** ; le bilan est **incomplet** (état « dépenses à jour » : point 10).
7. **Prix ou quantité inconnus** sur une ligne de ticket : la ligne **n'entre pas dans les prix unitaires** (R15).
8. **« Je préfère ne pas répondre »** sur un montant : traité par le moteur **comme « inconnu »** (R22).
9. **Un bilan incomplet est identifié comme tel**, avec la liste de ce qui manque.
10. **Dépenses à jour, pour une date donnée** *(précision P4, complétée par T4, à valider)* : par **un seul geste facultatif**, tu peux dire « **J'ai noté toutes mes dépenses jusqu'au [date]** » (pour une période **terminée**, la date est son **dernier jour** ; pour la période **en cours**, c'est **aujourd'hui**) : c'est le même geste que R13.4, et la confirmation de fin de période de R10.5 vaut aussi. **La confirmation couvre les dépenses datées jusqu'à cette date, et seulement elles : elle ne garantit jamais les dépenses futures.** À la date d'un calcul, l'**état des dépenses** d'une période est : (a) **« à jour »** quand la confirmation **couvre toute la période** (période terminée) **ou toutes les dépenses jusqu'au jour du calcul**, et qu'**aucune dépense datée dans la couverture n'a été ajoutée, modifiée ou supprimée depuis** ; (b) **« à jour jusqu'au [date] »** quand elle ne couvre qu'une partie : **le lendemain, une confirmation faite hier n'est plus « à jour »** ; (c) **« non confirmées »** sinon (par défaut). Au premier changement dans la couverture, l'état passe à (c) (rien n'est supposé) ; une dépense datée **après** la couverture n'enlève rien à ce qui a été confirmé, mais **ne l'étend pas**. Les états (b) et (c) comptent **tous deux comme « non confirmées »** pour « certain », pour « au moins » et pour le cumulé confirmé ; l'écran écrit alors « dépenses confirmées jusqu'au 20 mars ». *Le moteur ne confirme jamais à ta place (P8).* Une **période qui n'a pas commencé** n'a pas encore de dépense à saisir : cette condition y est **sans objet** (considérée remplie). **Où cet état compte** : fiabilité et bornes (R19.2 à R19.6), cumulés des budgets (R4.10), mois d'observation (R13.4), argent restant à ce jour (R18.4). **Les dépenses non saisies vont toujours vers le bas** : elles ne peuvent que **diminuer** le reste libre ou le laisser inchangé (un remboursement non saisi se range avec les revenus : il relève de leur complétude).

**Exemples chiffrés (jeu de départ, sans report)** : *S-100* EDF inconnu (autres catégories complètes) : « **au plus 412,32 €** — il manque le montant d'EDF ». *S-101* EDF estimé 90,00 € : **322,32 €**, « estimé ». *S-102* EDF payé 94,10 € : **318,22 €**.

**On testera** : S-100 à S-106, **S-211** (dont la confirmation **pour une date donnée**, T4) et la règle « un inconnu n'est jamais compté pour zéro ».

---

### R12 — Corrections rétroactives, corbeille, annulation, versions des règles *(D12, V2-9)*

**Règle**

1. **Toute opération passée peut être corrigée** (montant, date, catégorie), ajoutée ou supprimée *(validé)*. **Aucune période n'est jamais « verrouillée ».**
2. **Après une correction**, la période concernée **et toutes les suivantes** sont **recalculées** (report, cumulés, bilans) *(validé)*.
3. **Ce que la correction ne change pas** *(validé, précisé)* : les **déplacements** (faits à une date), les **ajustements** décidés (R10.6), les **montants confirmés** (R10.5). Si le recalcul rend un reste libre trop juste, l'appli **l'explique** : « Une correction du mois précédent a ramené votre reste libre à − 55,36 € : le déplacement de 300,00 € vers l'épargne n'est plus couvert à hauteur de 55,36 €. » Si une correction change le calcul d'une période dont vous aviez **confirmé** le montant, **votre montant confirmé reste** ; l'appli signale le nouvel écart et vous propose de **reconfirmer**. *[Annotation du 12 décembre 2026 (D-C16) : « reste » s'entend ainsi : **le montant confirmé reste enregistré dans l'historique et ne change jamais** ; **le montant principal reporté est celui que les faits soutiennent** (il ne dépasse jamais le confirmé quand les faits le soutiennent davantage : la différence est une somme « à vérifier »), l'écart est signalé, jamais absorbé. Voir `docs/temps-2c-regles.md`, R-C7.]*
4. **L'historique est conservé** (ancien montant, nouveau montant, date de la correction) : on **n'écrase jamais** l'historique.
5. **Corbeille** : une suppression est **récupérable** ; **« Annuler »** défait la dernière opération.
6. **Changer un montant récurrent « depuis janvier »** (rétroactif) est permis ; les périodes concernées sont recalculées et marquées « corrigé ».
7. **Versions des règles de calcul** *(à valider V2-9)* : chaque résultat porte la **version des règles** qui l'a produit (ici **2**). Quand les règles évolueront : (a) **aucun montant confirmé n'est modifié en silence** ; (b) les **85 scénarios** servent de **référence figée** : tout résultat qui change est **listé et soumis à ton accord** avant d'être livré ; (c) les **anciennes sauvegardes** se restaurent à l'identique (section 4.4).

**Exemples chiffrés (jeu de départ)** : *S-91* : dépense oubliée de **100,00 €** au mois 1 → mois 1 **222,32 €** ; mois 2 **544,64 €** (− 100,00 €). *S-92* : avec un déplacement de 300,00 € vers l'épargne au mois 2 → **344,64 €** ; *S-93* : + dépense oubliée de 100,00 € → **244,64 €**. *S-94* : dépense oubliée de 400,00 € → mois 1 **− 77,68 €**, mois 2 **− 55,36 €** avec le message d'explication. *S-95* : EDF 90,00 € → 96,00 € « depuis janvier » : **− 6,00 € par mois**, **− 12,00 €** à la fin de février. *Ces montants de mois 2 sont des totaux, report compris* (voir R10.3 pour la présentation).

---

### R13 — Mois d'observation *(cahier §5 ; Q-exigence « mois d'observation partiel »)*

**Règle**

1. **Parcours B** *(validé)* : pendant **un cycle complet**, l'appli affiche **revenus − charges − épargne − dépenses saisies** = « **reste estimé** ». **Aucun budget par catégorie n'est imposé.**
2. **À la fin**, pour chaque catégorie, on additionne les dépenses **habituelles**. Les **exceptionnelles** sont écartées (l'appli le **suggère**, vous corrigez).
3. **Suggestion** de budget = total **habituel** de la catégorie **arrondi au multiple de 5 € le plus proche** *(validé)*. Comparée aux ressources (**revenus − charges − épargne**) : si elles tiennent, la **marge** est affichée ; si elles dépassent, l'appli affiche le **déficit chiffré** et **ne fabrique pas de budget équilibré**.
4. **Observation partielle ou incomplète** *(à valider V2-8)* : **aucune suggestion** tant que (a) la période d'observation **n'est pas terminée**, **ou** (b) vous n'avez pas confirmé « **J'ai noté toutes mes dépenses de cette période** » (un seul geste, R11.10). L'appli montre alors les **dépenses saisies par catégorie** (des faits), rappelle que « **absence de saisie ≠ absence de dépense** » et propose de **prolonger**. **Aucune extrapolation** (« à ce rythme… » est exclu de l'étape 2).
5. **Sur 3, 6 ou 12 périodes** : **médiane** des totaux par période, **seulement** sur les périodes d'observation complètes ; s'il y en a moins, l'appli dit **combien**.
6. **Aucun changement automatique** des budgets : tout passe par **votre clic** (P8).

**Exemples chiffrés** *(S-130 à S-132)* : courses **438,20 €**, carburant **91,50 €**, restaurants **120,00 €**, manteau **189,90 € (exceptionnel)** → suggestions **440 €**, **90 €**, **120 €**, manteau écarté, total **650 €**. Ressources de 1 232,32 € : **marge 582,32 €**. Ressources de 600,00 € : « **Il manque 50,00 €** », aucun budget inventé. *Observation partielle (CP-14)* : courses de **300,00 €** saisies au **20e jour sur 30** → **aucune suggestion** (et surtout pas 450,00 €).

---

### R14 — Bilans de période et bilan annuel *(D2, C7 ; économies)*

**Règle**

1. **Bilan de période** *(validé)* : calculé **par période**. **Vue courte** : reste libre (avec sa fiabilité), **économies réelles ou évolution des soldes** (R7.7), dépenses principales. **Détail** à la demande : revenus, charges, dépenses par catégorie, exceptions, comparaisons avec les périodes précédentes (différence en euros et en euros par jour). *Le seuil d'une « variation notable » relève de l'étape 4, pas du moteur.*
2. **Bilan annuel (1er janvier – 31 décembre)** *(D2, validé)* : calculé sur les **dates réelles** : revenus à leur **date de réception**, dépenses à leur **date**, versements d'épargne à leur **date**. **Les périodes ne servent pas à découper l'année.** Un salaire de décembre reçu le 2 janvier compte dans l'année suivante ; **les deux lectures (par période, par date réelle) donnent le même total sur la durée**, seule la répartition mois par mois diffère (S-27).
3. **Deux lectures sans double comptage des remboursements** *(C7, validé ; précisions à valider V2-7)* :

   | Lecture | Répond à | Comment |
   |---|---|---|
   | **Flux de l'année** | « Combien est entré et sorti cette année ? » | **Entrées** : revenus reçus (date de réception), **sans** les remboursements. **Sorties** : dépenses payées en argent (date de la dépense). **Remboursements reçus** : une ligne **à part**, à leur **date de réception**, qui **réduit les sorties** |
   | **Coût net** | « Combien m'a vraiment coûté chaque chose ? » | Chaque dépense **à sa date**, **diminuée de ses remboursements liés, quelle que soit leur date de réception**. Un remboursement sans dépense d'origine apparaît à sa date de réception, signalé |

   **Chaque remboursement apparaît une seule fois dans chaque lecture, jamais additionné entre les deux lectures, jamais dans les revenus.** L'écran dit toujours **quelle lecture** il montre.
4. **Revenu sans date réelle** (seulement attendu) : **listé à part** (« attendu, date inconnue »), jamais ajouté en silence à une année.
5. **Un bilan incomplet est identifié** (R11) ; **absence de saisie ≠ absence de dépense** ; une période de **début de suivi partiel** est marquée.
6. **Aucune explication inventée** : une baisse d'épargne n'est expliquée par des dépenses exceptionnelles **que si les données le permettent**. **Jamais de culpabilisation.**
7. **Bilans générés au retour dans l'appli** : au prochain lancement, les périodes échues sont calculées (R20).
8. Les **apports d'épargne**, **déficits non reportés**, **écarts de confirmation** et **remboursements** apparaissent **séparément** des revenus et des dépenses.

**Exemple chiffré (CP-07)** : chaussures **80,00 €** achetées le **20 décembre 2027**, remboursées **80,00 €** le **10 janvier 2028**. *Flux 2027* : sortie **80,00 €**. *Flux 2028* : remboursement reçu **80,00 €** (pas un revenu). *Coût net 2027* : **0,00 €**. *Coût net 2028* : **0,00 €**. Sur les deux années, chaque lecture donne **0,00 €** de coût. **Lecture interdite** : retirer les 80,00 € du coût 2027 **et** les compter en entrée 2028 compterait le remboursement **deux fois**.

---

### R15 — Tickets, prix et inflation personnelle *(D7, D8 ; étapes 6 et 7 ; règles reprises, C6 intégrée)*

*Ces règles ne sont pas programmées à l'étape 2 : elles sont reprises ici pour que le document soit complet et que le modèle de données les prévoie (section 4).*

**Tickets**
1. **Le total est toujours validé par vous** avant l'enregistrement. **La saisie manuelle reste toujours disponible.**
2. **Cohérence** : somme des lignes − remises = total, **au centime** ; sinon l'appli signale et montre les lignes à vérifier.
3. **Statut de chaque ligne** : lue avec confiance, incertaine, corrigée par vous, ignorée. **Une ligne incertaine n'entre jamais dans les statistiques de prix** tant que vous ne l'avez pas confirmée.
4. **Quantités et prix au kilo** : 0,534 kg × 3,99 €/kg = 2,13066 → **2,13 €** ; 4 × 2,10 € = **8,40 €**.
5. **Remises** : une remise sur article réduit **cet article** ; une **remise globale** est un élément du ticket, **non répartie sur les articles pour les prix unitaires**, mais **répartie au prorata entre les catégories** pour la ventilation (au plus grand reste).
6. **Tickets longs** : plusieurs photos recollées sans doubler ni perdre de ligne ; le **total du bas** sert de contrôle. **Photos facultatives** (D8) ; supprimer une photo **ne supprime pas** les informations validées.
7. **Bon d'achat** : voir R9.6 ; **il ne change jamais le prix d'un article**.

**Prix et inflation personnelle**
1. Un article est **comparé à lui-même** (même référence, unités compatibles, prix au kilo, litre ou pièce). **Aucun rapprochement sans votre confirmation.** Changement de marque ou de conditionnement : « **à rapprocher** », pas comparé.
2. **Promotion** : marquée ; le **prix habituel** est la **médiane des prix hors promotion**.
3. **Panier comparable** : seuls les articles observés dans la période de référence **et** dans la période comparée. **Article qui n'est plus acheté** : exclu, **jamais compté « inchangé » ni 0**. **Article non reconnu** : exclu et compté dans la part non couverte.
4. **Poids** = part de dépense de la période de référence, renormalisée sur les articles appariés. **Couverture affichée** = part de la dépense de référence couverte.
5. **Affichage conditionné** : aucun taux sans couverture, durée et nombre d'articles suffisants (seuils provisoires : **30 %**, **3 mois**, **10 articles**, validés après les tests, Q7). Sinon « **pas assez de données** ». Toujours « calculé sur N articles, X % de vos dépenses d'alimentation ».
6. **Niveaux de fiabilité d'une comparaison** (cahier §8 bis) : **certain**, **probable** (à confirmer, exclu des taux), **insuffisant** (aucun taux). *Ces trois mots ont, pour les comparaisons de prix, la définition du cahier ; pour les montants du budget, la définition de R19.*

**Exemples chiffrés (S-110 à S-122)** : A 40 € (+ 5 %), B 30 € (+ 10 %), C 20 € (− 2 %), D 10 € (plus acheté) : **+ 5,1 %**, couverture **90 %** (compter D « inchangé » donnerait + 4,6 %, compter D à 0 donnerait − 5,4 % : **interdits**). Article E de 25 € non reconnu : **+ 5,1 %**, couverture **72 %**. 500 g → 450 g à 2,00 € : **+ 11,1 %** au kilo.

---

### R16 — Espaces de données : réel, démonstration, test *(D9, D11, D12 ; validé)*

1. **Trois espaces totalement séparés**, chacun avec **sa propre base**, son nom, son mode d'ouverture. **Bandeau permanent** « DÉMONSTRATION » ou « TEST » sur tous les écrans non réels.
2. **Aucun mélange** : une sauvegarde porte l'étiquette de son espace ; **restaurer dans un autre espace est refusé** ; les données de démonstration sont générées **dans** leur espace et ne s'exportent pas comme des données réelles ; **aucune donnée réelle dans GitHub**, jamais.
3. **Le profil, le questionnaire et ses réponses vivent dans la base de l'espace** : ils sont effacés avec lui (réinitialisation du mode Test comprise).
4. **Visite guidée** : lecture seule, rien n'est enregistré.
5. **Export CSV** facultatif, avec l'avertissement « Ce fichier contient vos données financières **en clair**. Ne le partagez pas et ne le déposez pas dans un site public. » ; **les réponses de profil n'y figurent pas**.
6. **Sauvegarde chiffrée** : « **Si vous oubliez ce mot de passe, cette sauvegarde ne pourra pas être récupérée.** » **Verrou local** facultatif : « **Il empêche l'accès à l'écran de l'application. Il ne chiffre pas vos données sur cet appareil.** » Jamais présenté comme un chiffrement.

---

### R17 — Présentation des montants et identité visuelle *(D3, C4, Q8 ; cahier §14)*

1. **Écran d'accueil** *(D3, modifié le 11 décembre 2026)* : « **Il vous reste** » ; gros montant ; « **jusqu'au [date de fin de la période choisie]** » (la date s'adapte à la période ; dite « prévue » quand la fin est une prévision ; aucune date en période provisoire) ; dessous « **Montant estimé d'après vos saisies.** » et « **Ce n'est pas votre solde bancaire.** » (**dans tous les cas où un montant est affiché**) ; lien « **Comprendre ce montant** ». Si l'appli a des budgets : « **En plus de vos budgets réservés** ». **Aucun montant n'est affiché quand les règles de calcul ne le permettent pas** (R19). *Présentation définitive construite avec le propriétaire à l'étape 3.*
2. **Texte de « Comprendre ce montant »** *(C4 et Q8 combinés, à relire)* : « Ce montant est calculé à partir des revenus, des charges et des dépenses que vous avez renseignés. Il ne correspond pas forcément à l'argent réellement disponible sur votre compte bancaire. Si une information manque ou est estimée, nous l'indiquons. » *(« garantie de trésorerie » est abandonné.)*
3. **Dans le détail dépliable** : d'où vient le montant, ligne par ligne ; les **trois montants** de R18, chacun avec sa définition courte ; le **niveau de fiabilité** en toutes lettres ; **ce qui manque** et **ce qui est estimé** ; le **report non confirmé** à part.
4. **États affichés (jamais la couleur seule)** : « Calculé avec des montants confirmés » (certain) · « Calculé avec des montants attendus ou estimés » (probable) · « Calcul partiel : il manque vos charges » (insuffisant) · « À vérifier : … » (incohérence). Une borne s'affiche « **Au plus 800,00 €** » ou « **Au moins 200,00 €** », **jamais** « 800,00 € disponibles ».
5. **Aide visuelle des budgets** : « Dotation du mois », « Cumulé », « Disponible » **toujours séparés**, jamais fusionnés en un chiffre sans explication.
6. **Identité** : mode sombre (fond #151820, cartes #242832, accent vert citron #C4F75B, texte blanc) ; mode clair (fond #F5F7F9, cartes blanches, accent vert foncé #277548) ; **le citron ne sert jamais de texte sur fond clair** ; titres, boutons et grands montants en gras ; un mot ou une icône **et** un signe (« + », « − », « estimé », « attendu », « incomplet ») en plus de la couleur.

---
### R18 — Trois montants à ne pas confondre *(point 2 de tes vigilances ; à valider V2-1)*

**Pourquoi** : pour que l'utilisateur comprenne **ce qu'il lui reste réellement**, l'appli ne mélange jamais trois montants qui répondent à trois questions différentes. Ils sont calculés **avec les mêmes faits et la même équation** ; ils ne diffèrent que par ce qu'ils laissent de côté.

**Règle**

1. **Les trois montants**

   | Montant | La question | Formule | Jeu de départ, milieu de mois (voir l'exemple) |
   |---|---|---|---|
   | **Argent restant à ce jour** | « Quel argent me reste-t-il aujourd'hui, d'après ce que j'ai confirmé ? » | **Ce qui est reçu − ce qui est déjà sorti** (charges payées, dépenses, versements d'épargne réalisés), report et sommes déjà réservées des périodes précédentes compris. **Ne tient pas compte de ce qui reste à payer** | 1 925,00 € |
   | **Reste prévisionnel de fin de période** | « Combien me restera-t-il à la fin si tout se passe comme prévu et que je ne dépense plus rien dans mes budgets ? » | Argent restant à ce jour **+ revenus encore attendus − charges encore à payer − épargne encore à verser**. **Budgets restants compris** | 1 157,32 € |
   | **Reste libre** (« **Il vous reste** ») | « Quel montant vous reste-t-il, **en plus** de tout ce qui est déjà prévu ou réservé ? » | **Reste prévisionnel − budgets restants** (provisions comprises) | 297,32 € |

2. **Chaîne exacte** : argent restant à ce jour → *(+ revenus à venir − charges à venir − épargne à venir)* → **reste prévisionnel** → *(− budgets restants)* → **reste libre**. Le reste libre est **toujours inférieur ou égal** au reste prévisionnel, puisqu'un budget restant n'est jamais négatif. *[Annotation du 15 décembre 2026 (D-C29 = A, lot 2C-2) : un fait **déjà saisi mais daté après la date du calcul** est **prévu, jamais réalisé** ; il n'entre pas dans « argent restant à ce jour » et la chaîne reçoit **un terme de plus**, « **déjà saisi, daté plus tard** » (net, au montant que le moteur compte déjà dans le reste libre) : argent restant à ce jour + revenus à venir − charges à venir − épargne à venir **+ faits déjà saisis datés plus tard** = reste prévisionnel. Le reste prévisionnel et le reste libre ne changent pas. Le texte validé n'est **pas réécrit** : voir `docs/moteur-etape-2c2.md`.]* *[Annotation du 16 décembre 2026 (correction D-C29, pull request séparée) : un fait **déclaré payé par anticipation** n'est **« réalisé » qu'après une confirmation effective** (jour du paiement autorisé, jamais avant ; toute modification du montant ou de la date la fait tomber) ; tant qu'elle manque il est **« à confirmer »**, exclu de « argent restant à ce jour » (qui devient une borne), et la chaîne reçoit **un terme de plus**, « **déjà saisi, à confirmer** » : argent restant à ce jour + revenus à venir − charges à venir − épargne à venir + faits déjà saisis datés plus tard **+ faits déjà saisis à confirmer** = reste prévisionnel. Le reste prévisionnel et le reste libre ne changent pas. Voir `docs/etape-2c2-d-c29-recette.md`.]*
3. **À l'écran** : l'**Accueil** ne montre que le **reste libre** (D3). Les deux autres ne figurent que dans « **Comprendre ce montant** », présentés **en chaîne**, jamais sous le même nom, jamais additionnés (« Argent restant à ce jour » **n'est pas** « disponible »).
4. **Fiabilité propre à chaque montant** *(R19)* : l'**argent restant à ce jour** n'est calculable que si les échéances **passées** sont confirmées ; sinon il est « **calcul partiel** » (les échéances passées non confirmées sont comptées, et les bornes de R19 s'appliquent). **Il dépend aussi de toutes tes dépenses** : tant qu'elles ne sont pas à jour (R11.10), il est **« probable » au mieux** et affiché **« d'après vos dépenses saisies »** *(précision P4)*. Le **reste prévisionnel** et le **reste libre** reposent sur les montants prévus et estimés : leur fiabilité est « probable » tant que rien ne manque. Le **reste prévisionnel** comprend les budgets restants : l'écran **indique la part de cumulé non confirmé** qu'il contient (R4.10, *précision P2*).
5. **Fin de période** *(cahier §12, « conserver l'argent restant, … préserver les sommes disponibles et réservées sans doublon »)* : à la clôture, l'appli propose de conserver, de mettre de côté, de répartir ou de décider plus tard, sur **deux montants distincts** : le **reste libre** (non réservé) et les **budgets restants** (réservé). **Par défaut, aucune affectation** (P5).
6. **Le report suivant est le reste libre**, **jamais** le reste prévisionnel : les budgets restants continuent comme **cumulés**. Ainsi **rien n'est compté deux fois** entre le report et les cumulés.
7. **Vocabulaire du cahier** : le « reste libre prévisionnel » du cahier (§9) est le **reste libre** : prévisionnel par nature tant que des montants sont attendus ou estimés. Le « **reste prévisionnel de fin de période** » du module de prévisions est le **deuxième** montant ci-dessus.

**Exemple chiffré** *(jeu de départ, milieu de mois, sans report ni cumulé)* : revenus **3 500,00 € reçus** ; charges **1 500,00 € déjà payées** sur 2 067,68 € ; dépenses **50,00 €** de courses (budget courses) et **25,00 €** hors budget ; aucun versement d'épargne (200,00 € prévus).
- **Argent restant à ce jour** : 3 500,00 − 1 500,00 − 50,00 − 25,00 = **1 925,00 €**.
- Encore à venir : charges **567,68 €**, épargne **200,00 €** → **reste prévisionnel** : 1 925,00 − 567,68 − 200,00 = **1 157,32 €**.
- Dont **860,00 €** déjà réservés dans les budgets (910,00 − 50,00) → **reste libre** : 1 157,32 − 860,00 = **297,32 €** *(c'est le chiffre de S-03 : 25,00 € hors budget)*.

**On testera** : la chaîne exacte sur le jeu de départ et sur des cas aléatoires (A + à venir = prévisionnel ; prévisionnel − budgets restants = reste libre) ; S-01 à S-05 ; CP-13.

---

### R19 — Fiabilité d'un résultat, bornes « au plus / au moins », calcul partiel, incohérences *(C3 ; points 1 et 3 de tes vigilances ; à valider V2-2 ; précisée P4)*

**Règle**

1. **Chaque résultat porte** : sa **valeur** (ou aucune), sa **fiabilité**, la **liste de ce qui manque**, la **liste de ce qui est estimé**, le **sens des manques** (vers le bas, vers le haut, mixte, aucun), et ses **avertissements**.
2. **Trois niveaux de fiabilité** *(vocabulaire de tes vigilances)* :

   | Niveau | Condition | Ce que l'appli affiche |
   |---|---|---|
   | **Certain** | Tous les montants qui entrent dans le calcul sont **confirmés** (reçus, payés, saisis), les quatre catégories sont complètes, **les dépenses sont à jour à la date du calcul** (R11.10), aucune incohérence | Le montant, « calculé avec des montants confirmés » |
   | **Probable** | Il y a des montants **attendus ou estimés**, **ou des dépenses non confirmées**, mais **rien ne manque** et rien n'est incohérent | Le montant, « calculé avec des montants attendus ou estimés » (et « d'après vos dépenses saisies » si elles ne sont pas à jour) |
   | **Insuffisant** | Il **manque** une information (montant inconnu, catégorie à compléter), ou une **incohérence** a été trouvée | **Aucun montant unique** : soit une borne justifiée, soit « calcul partiel », soit « à vérifier » |

   **Les mentions « Montant estimé d'après vos saisies. » et « Ce n'est pas votre solde bancaire. » (qui remplacent le libellé de D3 « Montant estimé selon vos informations ») restent affichées dans tous les cas où un montant est affiché**, quel que soit le niveau.

   **Dépenses qui peuvent ne pas avoir été saisies** *(précision P4, à valider)* : tant que les dépenses d'une période ne sont pas **à jour à la date du calcul** (R11.10), le montant est **« probable » au mieux** et l'écran ajoute **« d'après vos dépenses saisies »** : une dépense oubliée ne peut que **baisser** le reste libre. Cela **ne rend jamais** un montant « insuffisant » à lui seul (sinon aucun montant ne serait jamais affiché).
3. **Complétude des catégories** : les quatre catégories de faits — **revenus, charges (crédits compris), épargne prévue, budgets** — sont chacune **complète**, **à compléter**, **je ne sais pas**, **je préfère ne pas répondre** ou **plus tard**. **Par défaut, une catégorie est « à compléter »** : l'appli ne suppose jamais que la liste est finie. **« C'est tout » ou « aucun »** la rend **complète** (une catégorie sans ligne déclarée « aucun » est un **zéro connu**). Tout autre état est un **manque**.
4. **Sens d'un manque** *(c'est ce qui justifie une borne)* :

   | Ce qui manque | Le reste libre réel serait… |
   |---|---|
   | Un **revenu** dont le montant est inconnu, ou la catégorie « revenus » à compléter | **plus haut** (un revenu n'est jamais négatif) |
   | Une **charge** ou un **crédit** inconnu, ou la catégorie « charges » à compléter | **plus bas** |
   | Une **épargne prévue** à compléter | **plus bas** |
   | Une **dotation de budget** inconnue, ou la catégorie « budgets » à compléter | **plus bas** |
   | Un **report** venant d'une période qui avait des manques | Il **hérite** du sens de ces manques |
   | Une échéance **passée non confirmée** (argent restant à ce jour seulement) | Selon sa nature : revenu → plus haut ; charge ou épargne → plus bas |

   *Les **dépenses non saisies** ne sont pas un « manque » au sens de cette table (on ne sait pas si elles existent) : elles rendent le **bilan incomplet** (R11.6), **vont toujours vers le bas** (R11.10) et **comptent dans les conditions des bornes** (point 5).*
5. **Une borne n'est affichée que si elle est justifiée.** **« Au plus X »** exige que **les quatre conditions** soient vraies : (a) **tous** les manques vont **vers le bas** ; (b) **la catégorie « revenus » est complète** ; (c) **aucun montant estimé** n'entre dans le calcul (seulement des montants confirmés ou attendus **exacts**) ; (d) chaque manque est un montant qui ne peut pas être négatif. **Les dépenses non saisies vont vers le bas** : elles ne contredisent donc **jamais** un « au plus » (le message dit « d'après vos dépenses saisies »). **« Au moins X »** : la même chose en sens inverse (tous les manques vers le haut ; **charges, épargne prévue et budgets complets** ; aucun montant estimé) **et une cinquième condition (e)** *(précision P4)* : **les dépenses sont à jour à la date du calcul** (R11.10 : une confirmation ne vaut que pour sa date, jamais pour les dépenses futures) **ou la période n'a pas commencé**, car une dépense non saisie irait **dans le sens opposé** à un revenu manquant. **X est la valeur calculée avec les manques comptés pour zéro dans ce calcul seulement** : le zéro n'est **jamais affiché** comme un montant.
6. **Sinon : « calcul partiel »** *(C3, validé)*. Cas typiques : des manques **de sens opposés** (un revenu **et** une charge inconnus) ; une catégorie à compléter côté revenus alors qu'il manque une charge ; un montant **estimé** dans le calcul d'une borne ; **un manque vers le haut (revenu inconnu) alors que les dépenses ne sont pas à jour** *(précision P4)*. Le moteur rend alors **aucun montant unique**, mais **les faits connus** (revenus connus, charges connues, dépenses saisies) et **ce qui manque**.
7. **Jamais « 0 € »** pour un manque, **jamais « disponible »** pour une borne : « Au plus 800,00 € » est une limite, pas un montant à dépenser.
8. **Contrôles de cohérence** *(point 3 de tes vigilances : jamais un calcul incohérent présenté comme fiable)*. Le moteur vérifie à chaque calcul :

   | # | Incohérence | Conséquence |
   |---|---|---|
   | K1 | L'**équation de conservation** (section 6) n'est pas vraie au centime | **À vérifier** ; en test, fait échouer |
   | K2 | Une dépense dont la **ventilation** ne fait pas le total | **À vérifier** |
   | K3 | **Deux lignes** pour la même règle et la même date nominale (risque de double paie) | **À vérifier** |
   | K4 | Deux périodes qui **se chevauchent**, ou un **trou** entre deux périodes | **À vérifier** |
   | K5 | Un montant « reçu » ou « payé » daté **dans le futur** | **À vérifier** |
   | K6 | Un revenu ou une charge de **montant négatif** | **À vérifier** |
   | K7 | Une charge annuelle **à la fois provisionnée et non provisionnée** | **À vérifier** (double comptage) |
   | K8 | Deux reports pour la même période, ou un remboursement lié à deux dépenses | **À vérifier** |
   | K9 | Des **réserves supérieures au solde** de leur compte | **À vérifier** (montant « libre » de l'épargne) |
   | K10 | Une règle dont la dernière échéance **précède** son début | **À vérifier** |
   | K11 | Une part payée par bon d'achat ou avoir **supérieure au total** de la dépense | **À vérifier** |
   | A1 | Remboursement **supérieur** à la dépense d'origine | Avertissement ; résultat conservé |
   | A2 | Déplacement **supérieur** au restant d'un budget ou au solde déclaré | Avertissement ; résultat conservé |
   | A3 | Période **inhabituellement longue** (plus de 45 jours) ou **courte** (moins de 15 jours, seuil provisoire) | Avertissement ; le message donne **le nombre d'échéances** de chaque règle (« trois loyers ») *(T1)* |
   | A4 | Revenu ou charge **attendu en retard** | Avertissement |
   | A5 | **Date du jour** antérieure à une date réelle déjà saisie | Avertissement |
| A6 | Une règle **mensuelle** a **zéro ou deux** échéances dans une période de durée normale (15 à 45 jours) *(P3)* | Avertissement, avec la période voisine |
| A7 | **Provision insuffisante** avant une facture annuelle *(P1)* | Avertissement : écart, date, suggestion |
| A8 | Dépenses déclarées **à jour** alors qu'**aucune dépense** n'a été saisie dans la couverture *(P4)* | Avertissement **une seule fois** (« est-ce bien le cas ? ») ; la confirmation est conservée |

   Un résultat **« À vérifier »** est **« insuffisant »** : il dit ce qui est incohérent et **n'est jamais présenté comme fiable**.
9. **Rien n'est perdu quand les manques sont comblés** : le résultat se complète, de « calcul partiel » à une borne, puis à un montant, sans refaire de saisie.

**Exemples chiffrés (jeu de départ sauf mention, sans report)**

- *S-100* : EDF inconnu, **toutes les autres catégories complètes**, aucun montant estimé : manque **vers le bas** seulement → « **Au plus 412,32 €** — il manque le montant d'EDF » (3 500 − 1 977,68 − 910 − 200).
- *S-103 (couple, conditions précisées)* : Alice a **reçu 1 874,50 €**, Bob : **montant inconnu** ; charges 1 950,00, budgets 700,00, épargne 150,00 **complets** → « **Au moins − 925,50 €** » (1 874,50 − 2 800,00) **si les dépenses sont à jour** (condition e) ; **sinon : calcul partiel** (S-211). *Si Alice était encore « estimée à 1 900,00 € », ce serait un **calcul partiel** : un montant estimé ne justifie pas une borne.*
- *Sens opposés (S-205, variante b)* : un revenu non renseigné **et** une charge inconnue → **calcul partiel**, aucun « au moins » ni « au plus ».
- *Dépenses non saisies (S-211)* : EDF inconnu, dépenses **non confirmées** : « **Au plus 412,32 €** » **reste valable** (« d'après vos dépenses saisies », car l'oubli ne peut que baisser). Revenu de Bob inconnu, dépenses **non confirmées** : **calcul partiel** ; **à jour** : « **au moins − 925,50 €** ».

**On testera** : S-100, S-103, S-204, S-205, **S-211** et leurs variantes ; **un test par ligne du tableau des contrôles** ; **un test qui vérifie qu'aucune borne n'est affichée sans que ses conditions soient vraies** (quatre pour « au plus », cinq pour « au moins »), sur des milliers de cas aléatoires, **avec et sans dépenses à jour**.

---

### R20 — Préparation automatique de la période suivante *(cahier §2 bis.3 et §10 ; P8 ; scénario S-207)*

**Règle**

1. **Quand** : au démarrage, au passage d'une période à la suivante, et au **retour dans l'appli après une absence**. Le moteur prépare **toutes** les périodes échues jusqu'à celle qui contient la date du jour, **plus un aperçu de la suivante**. La **date du jour est un paramètre**.
2. **Ce qu'il prépare, uniquement à partir des règles datées** : **une échéance par règle et par date nominale** (clé d'unicité) pour chaque revenu récurrent, charge, crédit et épargne prévue encore actifs ; la **valeur de la version de la règle** valable à la date d'effet ; l'état **attendu** (montant exact) ou **estimé** (approximatif) ; les **dotations** de budgets (valeur de leur règle) et les **dotations des provisions** tant que la charge n'est pas payée ; **toutes** les dates d'une fréquence personnalisée (chaque lundi) ; les **mois concernés** d'un revenu (bourse de septembre à juin). **Une charge de crédit n'est plus préparée après sa dernière échéance** (R3.5).
3. **Ce qu'il ne fait jamais** *(P8, validé)* : créer une **dépense réelle** ; créer un **versement** ou **confirmer** un montant reçu ou payé ; créer un **ajustement** ; **modifier** une règle, un budget, une dotation ou le montant d'une ligne confirmée ; **déplacer** de l'argent ; **recopier une rentrée occasionnelle** ; préparer quoi que ce soit **avant le début du suivi**.
4. **Relançable sans doublon** : préparer deux fois donne **exactement les mêmes lignes**. Une échéance que **vous avez modifiée ou confirmée** est laissée **telle quelle** ; une règle modifiée ne met à jour que les échéances **non touchées et non confirmées**.
5. **Après une longue absence** : les périodes échues sont préparées **dans l'ordre**. **Aucune dépense n'est inventée** pour les jours sans saisie : les bilans sont **incomplets** (« absence de saisie ≠ absence de dépense »). Les résultats successifs s'enchaînent en **report non confirmé**, affiché à part (R10.3) : l'appli **ne présente jamais comme disponible** une suite d'estimations non confirmées. **De même, les cumulés des budgets** de ces périodes sont **non confirmés** (R4.10, *précision P2*) : affichés comme tels (S-209).
6. **Explicable et annulable** : la liste des lignes préparées est consultable ; chaque échéance peut être **ignorée** (zéro connu) puis rétablie ; rien n'est caché.
7. **Messages** : fin de crédit **une seule fois**, rappels (cahier §13) ; jamais bloquants.

**Exemple chiffré (S-207, détaillé dans le document des scénarios)** : passage de **mars** à **avril 2027** : **9 lignes préparées** ; le crédit de 220,00 € (dernière échéance le 10 mars) **ne l'est plus** ; la charge trimestrielle de 90,00 € **apparaît** ; le cadeau de 50,00 € de mars **n'est pas recopié** ; reste libre de mars **550,00 €**, d'avril **630,00 €** (propre) ; relancer la préparation : **toujours 9 lignes**.

---

### R21 — Prévisions fondées sur les faits *(cahier §2 bis.3 : « jamais inventé »)*

**Règle**

1. Le moteur peut rendre **cinq prévisions**, **toutes fondées sur des faits datés** : (a) la **liste datée des échéances à venir** (fin de la période en cours, puis la suivante ; les charges annuelles et trimestrielles jusqu'à 12 mois) ; (b) le **reste prévisionnel de fin de période** (R18) ; (c) un **aperçu de la période suivante**, marqué « aperçu, non confirmé » ; (d) les **provisions suggérées** : pour une charge annuelle **non provisionnée** dont la date est connue dans les 12 mois, la **dotation par période suggérée** (montant ÷ périodes restantes, au plus grand reste, R8.3) ; pour une provision **insuffisante**, la **nouvelle dotation = dotation actuelle + supplément** (R8.9, *précision T3*) ; (e) la **date et le montant libéré** à la fin d'un crédit.
2. **Aucune extrapolation** : pas de « à ce rythme… », pas de moyenne de dépenses, pas de tendance. *(Une suggestion de rythme viendra après le mois d'observation, à l'étape 4, **seulement si les données le permettent** et présentée comme une suggestion.)*
3. **Une prévision est une constatation sur les faits connus, jamais une promesse.** La fiabilité de R19 s'applique : une prévision qui dépend d'une information manquante est « **insuffisante** » et le dit.
4. **Une suggestion ne crée aucun fait** : aucune provision, aucune dotation, aucun versement n'est créé sans votre clic (P8).

**Exemple chiffré** *(CP-12, objectif)* : voir R7.9 ; *(provision suggérée, CP-15)* : taxe de **600,00 €** due le 15 octobre 2027, non provisionnée, nous sommes le 1er décembre 2026 : **11 périodes restantes** (décembre à octobre) → suggestion **54,55 € × 6 + 54,54 € × 5 = 600,00 €** (60 000 centimes ÷ 11, au plus grand reste).

---

### R22 — Le même moteur pour tous : trois profils, tous les âges, démarrage minimal *(P7 ; cahier §2 bis et §3 bis ; validé le 5 décembre, aucun point nouveau)*

**Règle**

1. **Le moteur ne connaît que des faits financiers** (section 4.3). Il ne reçoit **ni âge, ni tranche d'âge, ni situation, ni profil d'usage, ni niveau d'accompagnement, ni objectif**. *(validé, 5 décembre)*
2. **Ce que le profil peut changer, hors du moteur** : l'ordre et la formulation des questions, la quantité d'aide, les rappels, la visite guidée, les **exemples proposés** (argent de poche, bourse, retraite…). **Jamais** un montant, une règle de calcul, une borne, un niveau de fiabilité, un message de limitation : **« calcul partiel » ou « au plus » s'affichent à l'identique pour tous**.
3. **Aucune valeur financière n'est posée d'après le profil** : ni loyer, ni revenu, ni argent de poche « typique ». Une suggestion de type de rentrée n'est **jamais** une valeur.
4. **Aucune restriction liée à l'âge** : un revenu a un **libellé libre**, une **nature** (récurrent ou occasionnel) et une **fréquence** ; toutes les fonctions et tous les types de rentrées sont ouverts à tous.
5. **Les trois profils utilisent les mêmes fonctions** :

   | Profil | Ce qu'il fait typiquement | Ce que le moteur lui offre — **sans différence de calcul** |
   |---|---|---|
   | **Je sais faire mes comptes** | Renseigne tout, confirme ses lignes, corrige | Résultats certains ou probables, bilans complets, comparaisons |
   | **Je ne sais pas faire mes comptes** | Donne des ordres de grandeur, découvre | Montants **estimés** marqués comme tels, explications ligne à ligne, « comprendre ce montant », mois d'observation |
   | **Je n'ai pas envie de faire mes comptes** | Un geste suffit : un revenu, ou seulement un premier achat | **Démarrage minimal**, préparation automatique (R20), « au plus / calcul partiel » honnête, jamais un faux montant |

6. **Démarrage minimal** *(cahier §3 bis.3, point 6)* : tout peut manquer **sauf** les faits saisis. Avec **seulement un premier achat**, il n'y a **aucun reste libre** (« calcul partiel : il manque vos revenus, vos charges… ») mais **les dépenses du mois sont affichées** (un fait certain). Avec **un revenu déclaré complet et des charges inconnues** : « **Au plus** » (R19). L'appli se complète **sans rien perdre**.
7. **Quatre états de réponse** *(validé)* : **répondu**, **« je ne sais pas »**, **« je préfère ne pas répondre »**, **« plus tard »**. **Aucun n'est un zéro.** Pour un montant, « je préfère ne pas répondre » est traité par le moteur **comme « inconnu »** ; la seule différence est à l'écran : **la question n'est pas reposée à chaque calcul**, et vous pouvez compléter plus tard.
8. **Modifier une réponse de profil ne change aucun montant** et n'efface aucun historique. Les réponses de profil vivent **dans l'espace** (R16), jamais dans un export lisible, jamais dans GitHub.
9. **Preuve** : le scénario **S-206** (les mêmes faits avec mille combinaisons de profils : résultats identiques au centime) et un **test qui lit le code du moteur** et refuse toute mention d'âge, de profil ou d'accompagnement.

---
## 6. L'équation de conservation (le contrôle anti-double comptage)

**En mots simples :** à tout moment, **tout l'argent qui entre dans une période est retrouvé ailleurs, une seule fois**.

> **Revenus + report + apports d'épargne + ajustements + cumulés des budgets entrants**
> **=**
> **Charges + versements d'épargne + dépenses dans les budgets + dépenses hors budget + budgets restants + reste libre**

*(les remboursements comptent comme des dépenses négatives ; un ajustement peut être positif ou négatif ; le **pot « À décider » a disparu**, D5)*

- **Versements d'épargne** : épargne prévue, versements non prévus, et sommes passées d'un budget vers l'épargne. **Apports d'épargne** : sommes venues de l'épargne, vers le reste libre ou vers un budget.
- **Provisions** : ce sont des budgets ; leur dotation est dans les budgets restants tant que la charge n'est pas payée ; le paiement est une dépense dans le budget. **La charge annuelle n'est pas comptée une seconde fois dans les charges.**
- **Report** : toujours le **reste libre** de la période précédente (R18.6) ; les budgets restants continuent comme **cumulés**.

**Comment l'appli s'en sert** *(P1, K1)* :
- **Après chaque calcul et dans chaque test**, elle vérifie l'égalité **au centime**. **Si elle est fausse, c'est un bug** (double comptage ou centime perdu) : en test, le test **échoue** ; dans l'application, elle le **signale** (« À vérifier ») sans bloquer.
- Elle s'applique aussi **aux déplacements** : un déplacement change **l'endroit** d'une somme, **pas le total**.
- **La chaîne de R18 est une seconde égalité** : argent restant à ce jour + (revenus à venir − charges à venir − épargne à venir) = reste prévisionnel ; reste prévisionnel − budgets restants = reste libre.

**Contrôle réalisé pour ce document** *(jetable, non conservé, sans lien avec le dépôt)* : **50 000 cas tirés au hasard** (revenus, charges, budgets avec cumulés, dépenses y compris négatives, dépassements, déplacements dans tous les sens, reports positifs et négatifs, apports, ajustements) : **l'égalité est exacte dans les 50 000 cas, sans exception**. Cela prouve que **les formules de ce document sont cohérentes entre elles**. **Le vrai moteur sera testé de la même manière, avec des tests conservés dans le dépôt** (C5) : 20 000 cas au moins à chaque exécution, un million lors de la validation finale.

---

## 7. Critères de validation

### 7.1 Pour valider le temps 2.0 (toi)

☐ J'ai lu la **note V2.1** (une page) et confirmé **V2-1 à V2-9** et **P1 à P5** (« oui », « non » ou « à changer »).
☐ J'ai relu les règles qui me concernent le plus : **R1** (revenus variables), **R2** (périodes), **R7 et R8** (économies, provisions), **R10** (report), **R18 et R19** (trois montants, fiabilité).
☐ J'ai vérifié les **14 nouveaux scénarios S-200 à S-213** (document des scénarios, section 3) : les situations ressemblent-elles à de vraies vies ? Les chiffres sont-ils ceux que j'attends ?
☐ Je sais que **rien n'est programmé** tant que je n'ai pas dit « règles V2 validées » **et** autorisé le temps 2A.

### 7.2 Ce que le moteur devra prouver (temps 2A, 2B, 2C)

*Ces critères reprennent ceux de la proposition de l'étape 2 (section 4) et ajoutent ceux de la V2.*

- **Les 85 scénarios** donnent **exactement** les résultats attendus ; **les chiffres de référence** (322,32 · 297,32 · 262,32 · 450 · 600 · 3 000 · 92,50 = 65 + 15 + 12,50) sont reproduits.
- **L'équation de conservation et la chaîne de R18 sont vraies** après chaque opération, dans chaque scénario et sur des milliers de cas aléatoires.
- **L'ordre de saisie est indifférent** ; **un ré-import ne crée aucun doublon** ; **recalculer deux fois donne le même résultat**.
- **Dates et périodes** : aucun chevauchement ni trou ; jours 29, 30, 31 ; années bissextiles (2028 oui, 2100 non) ; **semaines de 4 ou 5 lundis** ; passage d'année.
- **Aucune donnée manquante n'est comptée comme zéro** ; **aucune borne n'est affichée sans que ses quatre conditions soient vraies** (R19) ; **« je préfère ne pas répondre » est traité comme inconnu**.
- **Un zéro connu est calculé** (S-202, CP-05) ; **un inconnu ne l'est pas**.
- **Un déplacement n'est jamais une dépense ni un revenu** ; **un remboursement n'est jamais un revenu** ; **une promotion n'est jamais un remboursement** ; **un bon d'achat ne change jamais un prix** ; **chaque ventilation est exactement égale au total**.
- **Le profil ne change jamais un calcul** (S-206 et un test de propriété) ; le dossier du moteur **ne mentionne ni âge ni profil**.
- **La préparation automatique** ne crée ni dépense, ni confirmation, ni modification de budget, et **ne crée aucun doublon** (S-207).
- **Corriger le passé** met à jour toutes les périodes suivantes **sans écraser l'historique** ni un montant confirmé.
- **Les tests savent échouer** : une vingtaine de défauts volontaires (arrondi, double comptage, mois court, échéance oubliée, semaine à cheval sur deux mois, rentrée occasionnelle recopiée, borne affichée à tort…) sont **tous détectés**.
- **Le moteur est pur** (aucun écran, stockage, horloge, hasard) ; **l'étape 1 est intacte** (tests verts, site inchangé, anciennes sauvegardes restaurables) ; **aucune dépendance livrée ajoutée** ; **0 € de frais**.

---

## 8. Traçabilité avec le cahier des charges V1.5, et confirmation « 0 € »

### 8.1 Aucune exigence supprimée

| Cahier V1.5 | Où c'est traité |
|---|---|
| §2 Principes (aucun chiffre fictif, analyses non inventées, estimations indiquées) | P4, P8, P9, R11, R19, R21 |
| §2 bis Vision (trois profils, tous âges, KOMBIEN fait les comptes, accompagnement) | P7, P8, R20, R21, R22 |
| §3 Questionnaire (revenus, aides, dates, charges, crédits, période, épargne, projets) | R1, R2, R3, R7, R8, R22 |
| §3 bis Questionnaire intelligent (quatre états de réponse, démarrage minimal) | R19, R22, section 4 |
| §4 Navigation et Accueil | R17, R18 |
| §5 Mois d'observation | R13 |
| §6 Budgets, catégories, cumul, transferts, ventilation | R4, R5, R6 |
| §7 Tickets | R5, R15 |
| §8 et 8 bis Prix, inflation, fiabilité des comparaisons | R15 |
| §9 Moteur financier, cas de test | P1 à P9, R6, R18, R19, section 6 |
| §10 Mise à jour mensuelle et crédits | R3, R12, R20 |
| §11 Économies et comptes | R7, R8 |
| §12 Bilans et passage de période | R10, R14, R18 |
| §13 Rappels et aide | R3 (fin de crédit), R20 |
| §14 Identité visuelle | R17 |
| §15 à 15 quater Technique, sauvegardes | R16, section 4.4 |
| §16 Évolutivité | section 4, D10, D13 |
| §17 et 17 bis Tests d'acceptation | section 7 ; document des scénarios, section 7 |

**Ce document n'ajoute, ne retire ni ne modifie aucune exigence du cahier.** Les points nouveaux sont des **interprétations** numérotées V2-1 à V2-9, soumises à ton accord.

### 8.2 Tes quatre points de vigilance du 5 décembre

| Vigilance | Où |
|---|---|
| 1. Bornes « au moins / au plus » **réellement justifiées** | R19.5 et R19.6 ; S-100, S-103, S-204, S-205 |
| 2. **Trois montants** à bien distinguer | R18 ; CP-13 |
| 3. **Jamais un calcul incohérent présenté comme fiable** (certain / probable / insuffisant) | R19.2 et R19.8 |
| 4. **Compatibilité des anciennes sauvegardes** | section 4.4 ; R12.7 |

### 8.2 bis Tes cinq précisions du 8 décembre

| Précision | Où |
|---|---|
| P1 Provisions insuffisantes | R8.8 à R8.10, A7 ; S-208 |
| P2 Cumulés confirmés / non confirmés | R4.10, R11.10, R20.5 ; S-209 |
| P3 Échéances mensuelles, zéro ou deux | R2.11, R2.12, R3.1, A6 ; S-210 |
| P4 Dépenses non saisies, fiabilité et bornes | R11.10, R19.2 à R19.6, R18.4, A8 ; S-211 |
| P5 Ticket mixte et bon d'achat | R9.8 ; S-212 |

### 8.2 ter Tes quatre précisions techniques

| Précision | Où |
|---|---|
| T1 Plus de deux échéances dans une période très longue | R2.11, R2.12, A3 ; S-210 (f), CP-01 |
| T2 Confirmé ≠ mis de côté | R4.11, R7.6, R8.11 ; S-213 |
| T3 Suggestion de provision : dotation existante + supplément | R8.9, R21 ; S-208 |
| T4 Confirmation des dépenses pour une date donnée | R11.10, R4.10, R19 ; S-211 (j à l) |

### 8.3 Aucun service payant

Les règles de ce document décrivent **uniquement des calculs** qui s'exécuteront **dans l'application**. Elles ne demandent **aucun service, aucun outil ni aucune bibliothèque**. **Rien n'est payant, rien n'a été engagé.** Aucune connexion bancaire. Aucune donnée financière personnelle dans GitHub : tous les chiffres de ce document sont inventés pour l'exemple.

---

*Fin du document. Aucune programmation du moteur n'a commencé, aucun fichier du dépôt n'a été modifié, rien n'a été fusionné ni déployé. Tu as validé la V2.1 sous réserve de ces corrections ; **seul le temps 2A est autorisé**.*
