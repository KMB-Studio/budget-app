# KOMBIEN — Scénarios de l'étape 2 (V2.1, révision b) : les 85 scénarios, dont les 14 nouveaux (S-200 à S-213)

> *Copie, dans le dépôt, du document validé par le propriétaire le 8 décembre 2026 (règles V2.1, révision b). Les tests du moteur financier (`tests/unit/moteur/`) vérifient ces règles ; en cas de doute, c'est ce document qui fait foi, avec les corrections C1 à C7 de `docs/decisions.md`.*


**Temps 2.0 de l'étape 2 : documents.** Ce document ne contient aucun code ; le moteur du temps 2A (seul autorisé) est écrit à part, sur une branche ; rien de déployé, 0 € de frais.
**Date :** 8 décembre 2026 (V2.1, révision b après tes quatre précisions techniques) · **Statut :** validée par toi le 8 décembre (09:15, sous réserve de la correction des quatre précisions techniques, **faite ici**) ; **seul le temps 2A est autorisé** · **Documents liés :** `KOMBIEN_Regles_financieres_V2_1.md` (les règles R1 à R22, précisions P1 à P5) et `KOMBIEN_Etape_2_0_Note_V2_1.md`. *Les documents initiaux (V2) sont conservés ; **aucun scénario n'est supprimé**.*

---

## Sommaire

1. Comment lire ce document
2. Les jeux de départ
3. **Les 14 nouveaux scénarios S-200 à S-213** (détaillés ; S-208 à S-212 ajoutés après ta première relecture, S-213 après la seconde)
4. **Les cas particuliers imposés CP-01 à CP-18** (exemples chiffrés des règles)
5. Les 71 scénarios de l'étape 0, reconduits (S-01 à S-132)
6. Les 13 scénarios de prix et de tickets (étapes 6 et 7)
7. Couverture : tes sujets, la proposition de l'étape 2, les corrections C1 à C7
8. Vérifications faites, et ce qu'elles ne prouvent pas

---

## 1. Comment lire ce document

- **Chaque scénario** donne des **données de départ inventées** et le **résultat attendu**. Tu me dis si la situation te paraît réaliste et si le résultat est celui que tu attends.
- **« Propre »** désigne le reste libre **de la période seule**, **sans report**. **« Total »** désigne le reste libre **report compris**. Le **report positif non confirmé** est affiché à part (règle R10.3) ; le **report négatif** (déficit) est toujours inclus dans le montant principal. **Les exemples précisent toujours si le report est inclus.**
- **« Probable »**, **« Certain »**, **« Insuffisant »** : les niveaux de fiabilité de la règle R19.
- **Aucun chiffre n'est tiré de données réelles.** Tous les chiffres ont été recalculés par un **contrôle arithmétique indépendant et jetable** (section 8).
- **Le compte** : **71 scénarios de l'étape 0 + 14 nouveaux (S-200 à S-213) = 85 scénarios** pour l'étape 2 (le catalogue complet compte **98** avec les 13 scénarios de prix et de tickets). *Avant ta première relecture : 79, puis 84 ; **les 5 scénarios S-208 à S-212 répondent à tes cinq précisions du 8 décembre**.* Les **cas particuliers CP-xx** sont des **exemples chiffrés des règles** (ceux que ta proposition du 5 décembre imposait) : **ils s'ajoutent aux tests mais ne changent pas le compte des 85**.

---

## 2. Les jeux de départ

**Jeu de départ commun** (cahier §9) : revenus 3 500,00 € ; charges 2 067,68 € ; budgets 910,00 € (courses 500, vêtements 150, carburant 100, achats personnels 60, imprévus 100) ; épargne prévue 200,00 €. **Reste libre : 322,32 €.**

**Jeu de départ « couple »** : charges 1 950,00 € (une échéance par mois, le 5), budgets 700,00 €, épargne prévue 150,00 € ; Alice estimée à 1 900,00 € (date nominale le 26), Bob à 1 500,00 € (dernier jour du mois). **Reste libre attendu : 600,00 €.**

**Les 14 nouveaux scénarios ont chacun leur propre jeu de données**, décrit dans leur fiche.

---

## 3. Les 14 nouveaux scénarios S-200 à S-213

*Ces scénarios illustrent tes précisions du 5 décembre : **trois profils**, **tous les âges**, **revenus variables et non mensuels**, **périodes personnalisées**, **économies et provisions**, **KOMBIEN fait les comptes**. Les résultats de la proposition du 5 décembre sont **repris** ; deux d'entre eux (S-204 et S-205) sont **précisés** par la règle R19 (voir « Écarts » en fin de section).*

---

### S-200 — Adolescent : argent de poche chaque lundi *(revenus non mensuels, tous les âges, trois profils)*

**Situation** : Une adolescente reçoit **10,00 € chaque lundi** (règle : « chaque semaine, le lundi », montant exact). Elle n'a **aucune charge** (déclarée « aucune »), **aucune épargne prévue** (« aucune »), son seul revenu est cet argent de poche (« c'est tout »). Elle a **un budget « loisirs » de 30,00 € par période**. **Période : mois civil.** Début du suivi : **lundi 1er février 2027**.

| Période | Lundis (échéances) | Revenus | Dotation | **Reste libre propre** | Report non confirmé | **Total** |
|---|---|---|---|---|---|---|
| **Février 2027** | 1, 8, 15, 22 → **4** | 40,00 € | 30,00 € | **10,00 €** | – | 10,00 € |
| **Mars 2027** | 1, 8, 15, 22, 29 → **5** | 50,00 € | 30,00 € | **20,00 €** | 10,00 € | 30,00 € |

**Fiabilité** : probable (versements attendus, rien ne manque).

**Variantes** (même fiche) :
- **(a) Dépense de 12,00 € en loisirs** en février : reste libre **inchangé 10,00 €** ; budget loisirs **restant 18,00 €**.
- **(b) Dépense de 7,00 € hors budget** (un achat sans budget) : reste libre **3,00 €**.
- **(c) Période « jour choisi 15 »** : du 15 févr. au 15 mars (exclu) : lundis 15 et 22 févr., 1er et 8 mars → **4 versements, 40,00 €**, reste libre **10,00 €** ; du 15 mars au 15 avr. : 15, 22, 29 mars, 5 et 12 avr. → **5 versements, 50,00 €**, reste libre **20,00 €**. *Aucune période hebdomadaire n'existe : c'est la fréquence qui est hebdomadaire.*
- **(d) Un lundi non versé** (les parents ont oublié) : la ligne reste « attendue » et **compte** ; si elle est déclarée « **non versée** », elle devient un **zéro connu** : février **0,00 €**.
- **(e) Versement reçu le mardi au lieu du lundi** : **aucun changement** (date nominale) ; la date réelle ne sert qu'au bilan annuel.

**Ce que ce scénario prouve** : **une échéance par date prévue** (C1) ; **4 ou 5 versements selon le mois** ; **aucun versement oublié ni compté deux fois** ; **aucune restriction liée à l'âge** (même moteur qu'un salaire) ; un budget minuscule et **aucune charge** fonctionnent.

---

### S-201 — Un cadeau imprévu *(rentrée occasionnelle)*

**Situation** : la même adolescente reçoit **50,00 € de cadeau le 14 mars 2027**, **sans que ce soit prévu**.

| Période | Revenus | Dotation | **Reste libre propre** | Report non confirmé | **Total** |
|---|---|---|---|---|---|
| **Mars 2027** | 50,00 € (5 lundis) **+ 50,00 € (cadeau)** = 100,00 € | 30,00 € | **70,00 €** | 10,00 € | **80,00 €** |
| **Avril 2027** | 40,00 € (4 lundis : 5, 12, 19, 26) | 30,00 € | **10,00 €** | 80,00 € | **90,00 €** |

**Variantes** : **(a)** cadeau reçu le **1er avril** : il compte en **avril** (date réelle), mars reste à 20,00 € propres. **(b)** le cadeau est un **bon d'achat** : **ni un revenu ni une dépense** (R9.6) : mars reste à 20,00 € propres.

**Ce que ce scénario prouve** : la rentrée occasionnelle est comptée **une seule fois**, **à sa date réelle** ; **aucun cadeau n'est prévu en avril** (jamais recopiée) ; elle n'a pas besoin de règle.

---

### S-202 — Étudiant : bourse sur dix mois, petit emploi d'été *(revenus versés certains mois, zéro connu, déficit)*

**Situation** : un étudiant reçoit une **bourse de 400,00 € le 5 de chaque mois, de septembre à juin** (10 versements par an). Il compte sur un **petit emploi d'été estimé à 300,00 €**, attendu le 25 août 2027. Son **loyer est de 350,00 € le 1er**. Il a **150,00 € de budgets** par période. Charges : « c'est tout » ; épargne prévue : « aucune » ; revenus : « c'est tout ». **Période : mois civil.**

**Août 2027** (sans report) :

| Ligne | Montant | État |
|---|---|---|
| Bourse | **0,00 €** | **zéro connu** : aucun versement prévu en août (mois concernés : septembre à juin) |
| Petit emploi d'été | 300,00 € | **estimé** |
| Loyer | − 350,00 € | prévu |
| Budgets | − 150,00 € | prévu |
| **Reste libre propre** | **− 200,00 €** | **estimé** · fiabilité **probable** |

**L'appli signale le déficit et l'explique** (R10.7) : « Vos charges (350,00 €) et vos budgets (150,00 €) dépassent vos rentrées estimées (300,00 €). » **Jamais corrigé en silence.**

**Variantes** :
- **(b) La bourse est déclarée par erreur « tous les mois, montant inconnu »** (au lieu de « septembre à juin »). Avec l'emploi **estimé** : **calcul partiel**, aucune borne (un montant estimé ne justifie pas une borne, R19.5c). Avec un emploi **exact** (contrat de 300,00 €) : « **Au moins − 200,00 €** » (août **n'a pas commencé** : aucune dépense possible ; **si août est en cours et que les dépenses ne sont pas à jour : calcul partiel**, R19.5 e). *C'est la différence entre un zéro connu et un inconnu.*
- **(c) L'emploi est payé 280,00 € le 29 août** : reste libre propre **− 220,00 €**.
- **(d) Septembre 2027** : bourse 400,00 € : propre **400 − 350 − 150 = − 100,00 €** ; avec le **déficit d'août reporté (− 220,00 €)** : **montant principal − 320,00 €**. Les trois façons de traiter le déficit (R10.6) sont proposées ; rien n'est choisi à sa place.

**Ce que ce scénario prouve** : un revenu versé **seulement certains mois** ; **zéro connu ≠ inconnu** ; un montant **estimé** reste marqué ; un **déficit est signalé et expliqué**, jamais effacé.

---

### S-203 — Retraité : revenus de natures différentes, provision sans double comptage *(revenus non mensuels, économies)*

**Situation** : un retraité reçoit **une retraite de 1 450,00 € le 28 de chaque mois** et **un complément de 300,00 € tous les trois mois** (le 15 janvier, avril, juillet, octobre). **Charges : 900,00 € par mois** (le 5), « c'est tout ». **Budgets du quotidien : 400,00 €** par période. Une **taxe annuelle de 600,00 € est due le 15 octobre 2027** ; il la **provisionne à 50,00 € par mois** (12 dotations, de novembre 2026 à octobre 2027). Épargne prévue : « aucune ». **Période : mois civil.** Montants exacts.

| Période (sans report) | Revenus | Charges | Budgets | dont provision | **Reste libre propre** |
|---|---|---|---|---|---|
| **Mars 2027** | 1 450,00 € | 900,00 € | 450,00 € | 50,00 € | **100,00 €** |
| **Avril 2027** (complément) | 1 750,00 € | 900,00 € | 450,00 € | 50,00 € | **400,00 €** |
| **Octobre 2027** (complément + taxe) | 1 750,00 € | 900,00 € | 450,00 € | 50,00 € | **400,00 €** |
| **Novembre 2027** (nouveau cycle) | 1 450,00 € | 900,00 € | 450,00 € | 50,00 € | **100,00 €** |

- **En octobre**, le paiement de la taxe (**600,00 €**) **consomme la provision** (12 × 50,00 € = 600,00 €) : **le reste libre ne bouge pas**. La provision revient à **0,00 €**.
- **Sur les douze périodes de novembre 2026 à octobre 2027** : 8 × 100,00 € + 4 × 400,00 € = **2 400,00 €** = revenus 18 600,00 € − charges 10 800,00 € − budgets du quotidien 4 800,00 € − provision 600,00 €.

**Variantes** :
- **(a) Calcul faux, interdit** : compter la taxe **et** la dotation en octobre donnerait **− 200,00 €** (1 750 − 900 − 450 − 600). **Un test doit détecter ce défaut.**
- **(b) Taxe payée 630,00 €** : dépassement **30,00 €** ; octobre **370,00 €**.
- **(c) Sans provision** : octobre **1 750 − 900 − 400 − 600 = − 150,00 €** (la « bosse ») ; les autres mois sont **50,00 € plus hauts** ; **total sur l'année identique : 2 400,00 €**.

**Fiabilité** : probable (montants attendus, rien ne manque).

**Ce que ce scénario prouve** : des **revenus de natures différentes** (mensuel et trimestriel) ; **versements non mensuels** ; la **provision n'est pas comptée une seconde fois** quand la charge est payée (R8) ; aucune restriction liée à l'âge.

---

### S-204 — Démarrage minimal *(trois profils : « je n'ai pas envie de faire mes comptes »)*

**Situation** : une personne donne **presque rien**. Le moteur doit rester **utilisable** et **n'afficher aucun montant trompeur** (R22.6).

| | Ce que la personne a donné | Résultat attendu |
|---|---|---|
| **(a)** | **Un revenu de 800,00 €** (montant exact), déclaré « **c'est tout** » ; charges « **je ne sais pas** » ; budgets « **plus tard** » ; épargne prévue « **plus tard** » ; aucune dépense | « **Au plus 800,00 €** — il manque vos charges, vos budgets et votre épargne prévue. » **Jamais** « 800,00 € disponibles ». Fiabilité **insuffisante** |
| **(b)** | Le même revenu de 800,00 €, mais la liste des revenus **n'est pas déclarée complète** (« plus tard ») | « **Calcul partiel** » : un revenu en plus **et** des charges en moins iraient dans des sens opposés. **Aucune borne.** Faits connus : revenus connus 800,00 € |
| **(c)** | **Seulement un premier achat de 12,50 €** : aucun revenu, aucune charge | **Aucun reste libre.** « **Dépenses de la période : 12,50 €** » (fait certain). « Calcul partiel : il manque vos revenus, vos charges… » |
| **(d1)** | Plus tard, elle ajoute des **charges de 500,00 €** et les déclare « c'est tout » (budgets et épargne : « plus tard ») | « **Au plus 300,00 €** » (800 − 500) |
| **(d2)** | Elle déclare ensuite « **aucun budget** » et « **aucune épargne** » | « **300,00 €** » : fiabilité **probable** (revenu attendu, pas encore reçu) |
| **(d3)** | Elle confirme le revenu reçu et les charges payées, **et** « j'ai noté toutes mes dépenses » (il n'y en a aucune) | **300,00 €** : fiabilité **certaine** *(sans ce dernier geste : **probable**, « d'après vos dépenses saisies »)* |

**Ce que ce scénario prouve** : l'application **se complète sans rien perdre** ; **« au plus » n'est affiché que quand il est justifié** (revenus complets, tous les manques vers le bas) ; **jamais zéro pour un inconnu** ; **un fait (la dépense) est montré même quand le reste libre ne l'est pas**.

---

### S-205 — « Je préfère ne pas répondre » *(inconnu ≠ zéro)*

**Situation** : une personne a **un salaire de 1 200,00 €** (exact), **des charges connues de 900,00 €** (« c'est tout »), **100,00 € de budgets** (« c'est tout »), **aucune épargne prévue** (« aucune »). Pour un **second revenu**, elle répond « **je préfère ne pas répondre** ».

| | Situation | Résultat attendu |
|---|---|---|
| **(a)** | Comme ci-dessus | « **Au moins 200,00 €** » (1 200 − 900 − 100), « il manque le second revenu, non renseigné ». **Jamais zéro.** La question **n'est pas reposée** à chaque calcul. Fiabilité **insuffisante**. **Condition** (R19.5 e) : **dépenses à jour**, ou période qui n'a pas commencé ; **sinon : calcul partiel** |
| **(b)** | **Et** une charge « EDF » dont le montant est « **je ne sais pas** » | « **Calcul partiel** » : un revenu **en plus** et une charge **en plus** vont dans des **sens opposés**. Aucune borne. Faits connus : revenus 1 200,00 €, charges connues 900,00 €, budgets 100,00 € |
| **(c)** | Plus tard, elle renseigne le second revenu : **350,00 €** (exact) | **550,00 €** (1 200 + 350 − 900 − 100), fiabilité **probable** |
| **(d)** | Elle préfère aussi ne pas donner sa **tranche d'âge** | **Aucun changement** de résultat (R22) |

**Ce que ce scénario prouve** : « préfère ne pas répondre » est traité **comme un inconnu**, jamais comme zéro ; **la borne est justifiée** (un seul sens de manque, le reste complet, aucun estimé) ; **elle disparaît** quand les sens deviennent opposés.

---

### S-206 — Le profil ne change jamais un calcul *(trois profils, tous les âges)*

**Situation** : on prend **les mêmes faits financiers** et on leur associe **toutes les combinaisons de profil** : **3** profils d'usage (je sais / je ne sais pas / je n'ai pas envie) × **5** tranches d'âge (moins de 18 ans, 18 à 25 ans, 26 à 59 ans, 60 ans et plus, « je préfère ne pas répondre ») × **6** situations (études, emploi, recherche d'emploi, retraite, autre, « je préfère ne pas répondre ») × **3** niveaux d'accompagnement (discret, équilibré, accompagné) × **4** objectifs (économiser, comprendre, préparer un projet, aucun) = **1 080 combinaisons**.

**Deux jeux de faits** :
- **Jeu 1** : jeu de départ commun + une dépense de 25,00 € hors budget.
- **Jeu 2** : le même, mais **EDF inconnu**.

| Résultat | Jeu 1 | Jeu 2 |
|---|---|---|
| **Reste libre** | **297,32 €** | « **Au plus 387,32 €** » |
| **Reste prévisionnel de fin de période** | **1 207,32 €** | – |
| **Fiabilité** | **Probable** | **Insuffisante** |
| **Ce qui manque** | rien | le montant d'EDF |
| **Message de limitation** | aucun | le même texte pour tous |

**Résultat attendu** : **identique au centime et au mot près pour les 1 080 combinaisons.** *Un profil « je n'ai pas envie » ne masque jamais un « calcul partiel » ; un profil « je sais » ne change jamais une borne.* **Ce qui peut différer, hors du moteur** : l'aide affichée, l'ordre des questions, les exemples proposés (non testés ici).

**Contrôles** : un **test de propriété** (profil tiré au hasard, mêmes faits, résultats comparés) et un **test qui lit le code du moteur** et refuse les notions d'âge, de profil et d'accompagnement.

---

### S-207 — Actualisation automatique : le mois suivant *(KOMBIEN fait les comptes)*

**Situation** : **mars 2027** est terminé. On passe à **avril 2027**. **Règles datées de Camille** (mois civil, montants exacts sauf mention) :

| Règle | Montant | Date | Précision |
|---|---|---|---|
| Salaire | 2 000,00 € | le 28 | **approximatif** (estimé) |
| Loyer | 650,00 € | le 5 | exact |
| Électricité | 80,00 € | le 12 | **approximatif** (estimé) |
| Internet | 30,00 € | le 20 | exact |
| Assurance auto (**trimestrielle**) | 90,00 € | le 10 de janvier, avril, juillet, octobre | exact |
| **Crédit voiture** | 220,00 € | le 10 | **dernière échéance le 10 mars 2027** |
| Dotations : courses 300,00 € ; loisirs 80,00 € ; **provision** assurance habitation (480,00 € due le 15 décembre) 40,00 € | – | le 1er | – |
| Épargne prévue | 100,00 € | le 1er | exact |

**Mars 2027 (fait)** : salaire reçu 2 000,00 € + **cadeau de 50,00 € reçu le 14 mars** ; charges 650 + 80 + 30 + **220 (dernière mensualité du crédit)** = 980,00 € ; budgets 420,00 € ; épargne 100,00 € → **reste libre de mars : 550,00 €**.

**Avril 2027 : ce que la préparation crée** (**9 lignes**) :

| # | Ligne | Date | Montant | État |
|---|---|---|---|---|
| 1 | Salaire de Camille | 28 avr. | 2 000,00 € | **estimé** |
| 2 | Loyer | 5 avr. | 650,00 € | prévu |
| 3 | Électricité | 12 avr. | 80,00 € | **estimé** |
| 4 | Internet | 20 avr. | 30,00 € | prévu |
| 5 | Assurance auto (trimestrielle) | 10 avr. | 90,00 € | prévu |
| 6 | Dotation courses | 1er avr. | 300,00 € | prévu |
| 7 | Dotation loisirs | 1er avr. | 80,00 € | prévu |
| 8 | Dotation provision assurance habitation | 1er avr. | 40,00 € | prévu |
| 9 | Épargne prévue | 1er avr. | 100,00 € | prévu |

**Ce qui n'est pas préparé** : le **crédit voiture** (terminé : **220,00 € libérés**, message affiché **une seule fois**) ; le **cadeau de 50,00 €** de mars (rentrée occasionnelle, **jamais recopiée**).

**Résultat attendu** : **reste libre propre d'avril : 2 000 − (650 + 80 + 30 + 90) − 420 − 100 = 630,00 €** ; report de mars **550,00 €, non confirmé**, affiché à part ; **total 1 180,00 €**. *L'écart avec mars (+ 80,00 €) = + 220,00 € (crédit terminé) − 90,00 € (assurance trimestrielle) − 50,00 € (cadeau non recopié).*

**Variantes** :
- **(a) Relancer la préparation** : **toujours 9 lignes**, aucun doublon.
- **(b) Le loyer a été confirmé à 655,00 € avant la relance** : il **reste 655,00 €** (une ligne modifiée par l'utilisateur n'est pas touchée).
- **(c) Retour après trois mois d'absence** (ouverture en juillet) : avril **630,00 €**, mai **720,00 €**, juin **720,00 €** sont préparés **dans l'ordre** ; **montant principal de juillet : 630,00 €** (assurance trimestrielle de juillet comprise) ; **report non confirmé : 550 + 630 + 720 + 720 = 2 620,00 €** affiché **à part** ; total 3 250,00 €. **Rien n'est présenté comme disponible** ; **aucune dépense n'est inventée** : les bilans d'avril à juin sont **incomplets**.
- **(d)** **Aucune dépense réelle, aucune confirmation, aucun ajustement, aucune modification de budget** n'est créé par la préparation.

**Ce que ce scénario prouve** : la préparation **applique les règles datées** (C1), **marque « estimé »** ce qui est approximatif (R1.5), **libère le crédit terminé** (R3.5), **ne crée aucun fait** (P8), **ne crée aucun doublon** (clé d'unicité) et **n'accumule jamais des estimations comme disponibles** (R10).

---

### Les cinq scénarios ajoutés après ta relecture (S-208 à S-212)

*Ils répondent un à un à tes **cinq précisions du 8 décembre** (P1 à P5 des règles V2.1). **Aucun scénario précédent n'est supprimé.** Chaque fiche dit à quelle règle elle se rattache.*

---

### S-208 — Provision insuffisante avant une facture annuelle *(économies ; ne pas surestimer le reste libre ; précision P1)*

**Situation** : jeu de départ commun, sans report. Une **taxe de 600,00 €** est due le **15 octobre 2027**. Une provision « taxe » de **50,00 € par période** a été commencée en **juillet 2027** (dotations de juillet, août, septembre et octobre). **Nous sommes le 1er septembre 2027.**

| Étape | Calcul | Résultat |
|---|---|---|
| Provision déjà acquise (juillet et août) | 2 × 50,00 | **100,00 €** |
| **Provision projetée au 15 octobre** (+ septembre et octobre) | 100,00 + 2 × 50,00 | **200,00 €** |
| **Écart** | 600,00 − 200,00 | **400,00 €** |
| **Supplément nécessaire** par période *(T3)* | 400,00 ÷ 2 dotations restantes (septembre et octobre) | **200,00 €** |
| **Nouvelle dotation suggérée** *(T3)* | 50,00 (dotation actuelle) + 200,00 (supplément) | **250,00 €** |
| Reste libre de **septembre** | 322,32 − 50,00 | **272,32 €** |
| Reste libre d'**octobre** (**dépassement prévu**) | 272,32 − 400,00 | **− 127,68 €**, **visible dès septembre** dans l'aperçu |

**Avertissement (A7)**, affiché dès septembre : « **La provision ne suffira pas : il manquera 400,00 € le 15 octobre.** Suggestion : **dotation actuelle 50,00 € + supplément 200,00 € = 250,00 € par période** à partir de septembre » (c'est aussi (600,00 − 100,00) ÷ 2). **Rien n'est appliqué sans ton clic.**

**Ce que le calcul évite** : en supposant la provision complète, octobre afficherait **272,32 €**, soit **400,00 € de trop**.

**Fiabilité** : probable (montants attendus, rien ne manque).

**Variantes** :
- **(a) Tu relèves la dotation à 250,00 € dès septembre** : septembre et octobre **72,32 €** ; provision au 15 octobre : 100 + 250 + 250 = **600,00 €** ; **plus aucun avertissement**.
- **(b) La taxe est payée plus tôt, en septembre** : provision de septembre **150,00 €**, dépassement **450,00 €**, reste libre de septembre **272,32 − 450,00 = − 177,68 €**.
- **(c) Le montant de la taxe est estimé à 600,00 €** : mêmes chiffres, marqués **« estimé »**.
- **(d) Le montant de la taxe est inconnu** : **aucun écart calculé**, « **montant de la facture à compléter** », **jamais 0** ; octobre : « **Au plus 272,32 €** — il manque le montant de la taxe » (toutes les autres conditions de R19.5 sont remplies).
- **(e) Provision suffisante** (50,00 € par mois depuis novembre 2026, soit 12 dotations) : **aucun message** ; octobre **272,32 €** (comme S-60).
- **(g) Un centime de trop (T3)** : taxe de **600,01 €** : écart **400,01 €**, supplément réparti au plus grand reste sur les deux dotations restantes : **200,01 € puis 200,00 €**, nouvelles dotations **250,01 € puis 250,00 €** ; provision au 15 octobre : 100,00 + 250,01 + 250,00 = **600,01 €**. **Les dotations déjà passées ne bougent pas.**
- **(f) Aucun transfert silencieux** : l'écart de 400,00 € **n'est pris** ni sur un autre budget ni sur l'épargne ; tu peux déplacer de l'argent **toi-même** (R6).

**Ce que ce scénario prouve** : **l'écart est vu à l'avance**, **compté une fois**, **dans la bonne période**, jamais deux fois (ni en septembre, ni en octobre en plus de la provision), et **jamais caché** (R8.8 à R8.10).

---

### S-209 — Budgets cumulés après trois mois d'absence : confirmés et non confirmés *(précision P2)*

**Situation** : **Camille** (S-207). Budgets par période : **courses 300,00 €**, **loisirs 80,00 €**, **provision assurance habitation 40,00 €** (due le 15 décembre). **À la fin de mars 2027**, elle avait confirmé « j'ai noté toutes mes dépenses » pour toutes ses périodes : **cumulés confirmés** : courses **120,00 €**, loisirs **0,00 €**, provision **120,00 €**. Elle **revient en juillet** (trois mois d'absence : avril, mai, juin) et **n'a saisi aucune dépense** de ces trois mois. *(Son reste libre : S-207, variante c.)*

**Résultat au 1er juillet 2027** :

| Budget | Dotation de juillet | Cumulé confirmé | Cumulé **non confirmé** | **Disponible** |
|---|---|---|---|---|
| Courses | 300,00 € | 120,00 € | **900,00 €** | **1 320,00 €**, dont **900,00 € non confirmés** |
| Loisirs | 80,00 € | 0,00 € | **240,00 €** | **320,00 €**, dont **240,00 € non confirmés** |
| Provision assurance habitation | 40,00 € | 120,00 € | **120,00 €** | **280,00 €**, dont **120,00 € non confirmés** |
| **Total** | 420,00 € | 240,00 € | **1 260,00 €** | **1 920,00 €**, dont **1 260,00 € non confirmés** |

**Message** : « Courses : **1 320,00 €** disponibles, **dont 900,00 € non confirmés** (aucune dépense saisie d'avril à juin). » **Le reste libre n'est pas touché** : montant principal de juillet **630,00 €**, report non confirmé **2 620,00 €** (S-207, variante c). **Deux montants non confirmés différents** (le report du reste libre, les cumulés des budgets) : **jamais additionnés** en un « disponible ».

**Variantes** :
- **(a) Elle confirme avril seul** (« j'ai noté toutes mes dépenses d'avril », il n'y en a aucune) : cumulés non confirmés : courses **600,00 €**, loisirs **160,00 €**, provision **80,00 €**, soit **840,00 €**.
- **(b) Elle saisit ses dépenses réelles** (courses **700,00 €**, loisirs **150,00 €** sur les trois mois) **et confirme les trois périodes** : courses cumulé **320,00 €**, disponible **620,00 €** ; loisirs cumulé **90,00 €**, disponible **170,00 €** ; provision disponible **280,00 €** ; **plus rien de non confirmé**. Le reste libre **ne bouge pas** (aucun dépassement).
- **(c) Elle ajoute une dépense de 40,00 € datée de mai après avoir confirmé mai** : **la confirmation de mai tombe** ; la part de mai redevient **non confirmée**.
- **(d) Aucune somme ne revient** dans le reste libre ni ne part vers l'épargne toute seule (Q4, P5).

**Ce que ce scénario prouve** : une longue absence produit des **cumuls dits non confirmés**, jamais un « disponible » présenté comme sûr ; la **confirmation est facultative** et se fait **d'un geste** (R4.10, R11.10, R20.5).

---

### S-210 — Échéances mensuelles, périodes « jour choisi » et mois courts : zéro ou deux échéances *(précision P3)*

**Situation** : périodes « **du 31 au 31** » (jour choisi 31), début du suivi le **31 janvier 2027**. **Loyer de 650,00 € dû le 30** de chaque mois. **Salaire de 2 000,00 € le 31** (dernier jour du mois). **Budgets 400,00 €** par période. Charges : « c'est tout » ; épargne : « aucune ».

| Période | Durée | Salaire (échéances) | Loyer (échéances) | **Reste libre propre** |
|---|---|---|---|---|
| **31 janv. → 28 févr.** | 28 j | 2 000,00 € (31 janv.) | **aucune** : celui de février tombe le 28 février, début de la période suivante | **1 600,00 €** |
| **28 févr. → 31 mars** | 31 j | 2 000,00 € (28 févr.) | **deux** : 28 février et 30 mars = 1 300,00 € | **300,00 €** |
| **31 mars → 30 avr.** | 30 j | 2 000,00 € (31 mars) | **aucune** | **1 600,00 €** |
| **30 avr. → 31 mai** | 31 j | 2 000,00 € (30 avr.) | **deux** : 30 avril et 30 mai | **300,00 €** |

**Moyenne** sur deux périodes : (1 600,00 + 300,00) ÷ 2 = **950,00 € par mois**, comme avec le mois civil. **Avertissement A6** : « Cette période contient **aucune** échéance de “Loyer” : **la suivante en contiendra deux** » (et l'inverse). **Le moteur ne lisse rien** ; **aucun loyer n'est perdu ni compté deux fois**.

**Fiabilité** : probable.

**Variantes** :
- **(a) Mois civil** : **exactement une** échéance de chaque règle par période ; **950,00 € chaque mois**.
- **(b) Tu rattaches le loyer du 28 février à la période précédente** (choix visible) : **950,00 €** et **950,00 €** ; le loyer reste compté **une seule fois**.
- **(c) Jour choisi 26, loyer le 5** : toujours **une** échéance par période (S-21).
- **(d) Balayage** (2027 à 2030 ; 961 combinaisons : jour de période de 1 à 31 × jour d'échéance de 1 à 31 ; 46 128 périodes) : **955 combinaisons donnent exactement une échéance** dans **chaque** période ; **six** donnent parfois zéro ou deux (jour choisi 29 / échéance 28 ; 30 / 28 ; 30 / 29 ; 31 / 28 ; 31 / 29 ; 31 / 30) ; au total **46 054 périodes à une échéance, 37 à zéro, 37 à deux** ; **jamais plus de deux sur ces périodes de 28 à 31 jours** ; **le total des échéances sur la durée est exact**.
- **(e) Paie à paie, revenu en retard** : deux loyers dans une période de 47 jours (CP-01), avertissement A3.
- **(f) Période très longue, sans plafond (T1)** : paie à paie, revenu principal de **1 900,00 €** reçu le 26 janvier puis le **20 avril** (**84 jours**), loyer de **1 100,00 €** le 5, budgets **500,00 €** : **trois loyers**, reste libre propre **1 900 − 3 300 − 500 = − 1 900,00 €**, avertissement A3 « **trois** loyers y figurent ». Avec un suivant reçu après **120 jours**, **quatre** loyers : **aucun plafond à deux**.

**Ce que ce scénario prouve** : la **date nominale décide toujours**, **zéro ou deux échéances** sont possibles **mais rares** sur les périodes normales (et **davantage** sur une période très longue), **signalées**, **jamais perdues ni doublées**, et le total reste juste (R2.11, R2.12, R3.1).

---

### S-211 — Des dépenses peuvent ne pas avoir été saisies : fiabilité et bornes *(précision P4)*

**Situation** : on reprend le **jeu de départ commun** et le **couple de S-103**. La question : **que vaut un montant quand des dépenses réelles ont pu être oubliées ?** Une dépense oubliée ne peut que **baisser** le reste libre.

| | Situation | Résultat attendu |
|---|---|---|
| **(a)** | Jeu de départ, période **terminée**, revenus reçus et charges payées, dépenses **non confirmées** | **322,32 €**, fiabilité **probable**, « **d'après vos dépenses saisies** ». **Pas « certain »** |
| **(b)** | Même cas, tu fais le geste « **J'ai noté toutes mes dépenses jusqu'au 31 mars** » (dernier jour de la période) | **322,32 €**, fiabilité **certaine** |
| **(c)** | Puis tu saisis une dépense de 25,00 € hors budget | La confirmation **tombe** (R11.10) : **297,32 €**, **probable** ; tu confirmes de nouveau : **certaine** |
| **(d)** | Tu déclares « à jour » alors que **aucune dépense** n'est saisie | **Avertissement A8, une seule fois** (« est-ce bien le cas ? ») ; la confirmation est **conservée** |
| **(e)** | **EDF inconnu**, dépenses **non confirmées** | « **Au plus 412,32 €** » **reste valable** (« d'après vos dépenses saisies » : l'oubli ne peut que baisser) |
| **(f)** | **Couple de S-103** (Bob inconnu, Alice a reçu 1 874,50 €, charges, budgets et épargne complets), dépenses **non confirmées** | **Calcul partiel** : un revenu manquant va vers le **haut**, une dépense oubliée vers le **bas**. Faits connus : revenus connus 1 874,50 €, charges 1 950,00 €, budgets 700,00 €, épargne 150,00 €. **Il manque** : le salaire de Bob, la confirmation des dépenses |
| **(g)** | Même cas, dépenses **à jour** | « **Au moins − 925,50 €** » (1 874,50 − 2 800,00) |
| **(h)** | Même cas pour une période qui **n'a pas commencé** | « **Au moins − 925,50 €** » (aucune dépense possible encore) |
| **(i)** | **Argent restant à ce jour** (CP-13, milieu de mois) | **1 925,00 €**, **probable au mieux**, « d'après vos dépenses saisies » ; **certain** seulement avec dépenses à jour |
| **(j)** *(T4)* | **Confirmation pour une date** : la période de mars est **en cours** ; le **20 mars** tu fais le geste « j'ai noté toutes mes dépenses jusqu'au 20 mars » | Le **20 mars** : « **à jour** ». Le **22 mars** : « **dépenses confirmées jusqu'au 20 mars** » : **plus « à jour »** (les 21 et 22 ne sont pas couverts), donc **pas de « certain »** ni de « au moins ». Une dépense **datée du 25 mars** saisie le 25 **n'enlève rien et ne prolonge rien** ; une dépense **datée du 18 mars** saisie le 26 **retire** la confirmation |
| **(k)** *(T4)* | **Période terminée** : le **5 avril** tu confirmes mars **jusqu'au 31 mars** | Mars est « **à jour** » (couverture complète) ; **les dépenses d'avril ne le changent pas** ; la part de mars du cumulé des budgets devient **confirmée** |
| **(l)** *(T4)* | Tu avais confirmé **le 25 mars** (couverture jusqu'au 25) ; la période se termine | Au 1er avril, mars **n'est pas** « à jour » (du 26 au 31 non couverts) : sa part du cumulé reste **non confirmée** jusqu'à **un nouveau geste** (« jusqu'au 31 mars ») |

**Ce que ce scénario prouve** : **« au plus » reste valable** (l'oubli va dans le même sens) ; **« au moins » et « certain » exigent « à jour à la date du calcul »** (une confirmation **ne vaut que pour sa date**) ; **aucun montant n'est jamais « insuffisant » à cause des seules dépenses oubliées** ; l'état « à jour » **tombe au premier changement**, **jamais confirmé à ta place** (R11.10, R19).

---

### S-212 — Ticket mixte payé en partie par un bon d'achat *(précision P5)*

**Situation** : jeu de départ commun. Un ticket de **92,50 €** : **courses 65,00 €**, **achats personnels 15,00 €**, **vêtements 12,50 €**. Payé **20,00 € par bon d'achat** et **72,50 € par carte**.

**Résultat par défaut** : **une seule dépense de 72,50 €** (l'argent réellement payé), **ventilée au prorata des lignes**, au plus grand reste :

| Ligne | Montant | Part de l'argent payé | Budget restant (après) |
|---|---|---|---|
| Courses | 65,00 € | **50,94 €** | 449,06 € (sur 500,00) |
| Achats personnels | 15,00 € | **11,76 €** | 48,24 € (sur 60,00) |
| Vêtements | 12,50 € | **9,80 €** | 140,20 € (sur 150,00) |
| **Total** | **92,50 €** | **72,50 €** | |

**Reste libre inchangé : 322,32 €** (les dépenses restent dans leurs budgets). **Les prix des articles ne changent pas** : **65,00 / 15,00 / 12,50 €** (prix avant bon).

**Variantes** :
- **(a) « Le bon a servi pour les courses »** (ton choix) : **45,00 + 15,00 + 12,50 = 72,50 €**.
- **(b) Le bon avait été acheté 20,00 €** le mois précédent : **dépense de 20,00 € à l'achat** (catégorie choisie par toi), puis **72,50 €** au ticket : **92,50 € sortis au total, une seule fois**.
- **(c) Le bon était un cadeau** : seulement **72,50 €** ; **ni revenu ni dépense** pour le bon.
- **(d) Remise globale de 2,00 € en plus du bon** : argent payé **70,50 €**, ventilé **49,54 + 11,43 + 9,53 = 70,50 €**.
- **(e) « Le bon a servi pour les vêtements »** (ligne de 12,50 €) : la part du bon ne dépasse **jamais** la ligne ; **vêtements 0,00 €**, **reliquat de 7,50 €** réparti sur les autres lignes (6,09 + 1,41) : **58,91 + 13,59 + 0,00 = 72,50 €**. **Aucune part négative.**
- **(f) Bon de 100,00 € pour un ticket de 92,50 €** : le bon est utilisé **à hauteur de 92,50 €** ; **argent payé 0,00 €**, **dépense 0,00 €** ; **reliquat de 7,50 € = « crédit restant »** (ni revenu ni dépense, **rien n'est rendu**).
- **(g) Part saisie par erreur à 120,00 € pour un ticket de 92,50 €** : **« À vérifier »** (K11), aucun résultat présenté comme fiable.

**Ce que ce scénario prouve** : **une seule dépense**, **somme des parts = argent payé au centime**, **aucun double comptage** (bon acheté, bon cadeau), **aucune part négative**, **prix intacts** (R5, R9.8).

---

### Le scénario ajouté après ta seconde relecture (S-213)

---

### S-213 — Une provision confirmée n'est pas de l'argent mis de côté *(précision T2)*

**Situation** : **Camille** (S-207, S-209), au **1er juillet 2027**. Provision « assurance habitation » : **réservé dans KOMBIEN 280,00 €** (cumulé confirmé 120,00 € + cumulé non confirmé 120,00 € + dotation de juillet 40,00 €, voir S-209). Elle a rattaché à cette provision son **livret d'épargne** ; elle y a **réellement viré 100,00 €** (virements réalisés, en février).

| Information | Valeur |
|---|---|
| **Réservé dans KOMBIEN** | **280,00 €** (dont **120,00 € non confirmés**) |
| **Mis de côté sur un compte** | **100,00 €** (virements réalisés) |
| **Il manque à mettre de côté** | 280,00 − 100,00 = **180,00 €** *(information, jamais un blocage)* |

**Le reste libre n'est pas touché**, ni la suggestion de provision (S-208) : **ils reposent sur les réservations**, jamais sur ce qui est réellement viré. KOMBIEN **ne déplace aucun argent** à sa place.

**Variantes** :
- **(a) Aucun compte rattaché** : « **Mis de côté sur un compte : non renseigné** » (**pas 0**) ; aucun message d'écart.
- **(b) Compte rattaché, aucun virement** : « **Mis de côté : 0,00 €** » (**zéro connu**) ; « il manque **280,00 €** ».
- **(c) Elle vire 180,00 € de plus** : mis de côté **280,00 €** = réservé ; message d'information « tout est mis de côté ».
- **(d) Virements de 300,00 €** : mis de côté **300,00 €** > réservé **280,00 €** : « **20,00 € de plus que nécessaire** » (information) ; **jamais un revenu**, **jamais une hausse du reste libre**.
- **(e) Cumulé confirmé, rien viré** : même si les 120,00 € sont **confirmés** (aucune dépense oubliée), **« confirmé » ne dit rien du compte** : l'écran garde les deux lignes séparées.

**Ce que ce scénario prouve** : **confirmé ≠ mis de côté** ; **non renseigné ≠ 0** ; **aucun calcul du reste libre ni des provisions n'en dépend** (R4.11, R8.11, R7.6).

---

### Écarts avec la proposition du 5 décembre (S-200 à S-207)

| Scénario | Proposition du 5 décembre | Ici | Pourquoi |
|---|---|---|---|
| S-200, S-201 | Résultats « sans report » | **Mêmes résultats**, avec en plus la colonne **report non confirmé** et le **total** | Exigence « préciser si le report est inclus » |
| S-202 | − 200 € estimé | **Même résultat**, plus 4 variantes | Illustre zéro connu / inconnu et le déficit reporté |
| S-203 | Mars 100 €, avril 400 € | **Mêmes résultats**, plus octobre (la taxe) et novembre | Montre que la provision n'est pas comptée deux fois |
| **S-204** | « Au plus 800 € » | **Même résultat, mais seulement si la liste des revenus est déclarée complète** ; sinon **calcul partiel** (variante b) | **Vigilance 1 : une borne doit être justifiée.** Sans « c'est tout » sur les revenus, un revenu inconnu irait dans le sens opposé |
| **S-205** | « Au moins 200 € » | **Même résultat, avec ses conditions** (charges, budgets et épargne complets, aucun montant estimé) ; **variante b** : calcul partiel | Idem |
| S-206 | Quatre tranches d'âge, trois accompagnements | **1 080 combinaisons** (trois profils, cinq tranches, six situations, trois accompagnements, quatre objectifs), deux jeux de faits | Tes trois profils et la vigilance « jamais d'effet du profil, y compris sur les messages » |
| S-207 | Décrit sans chiffres | **Chiffré**, avec 3 variantes | Pour que tu puisses vérifier |

### Écarts avec la V2 initiale (précision P4)

| Scénario | V2 initiale | V2.1 | Pourquoi |
|---|---|---|---|
| **S-103** (Bob inconnu) | « Au moins − 925,50 € » | **Même valeur, seulement si les dépenses sont à jour** ; sinon **calcul partiel** (S-211) | Une dépense oubliée irait **dans le sens opposé** à un revenu manquant : la borne ne serait pas justifiée |
| **S-202 (b)** | « Au moins − 200,00 € » (emploi exact) | **Même valeur** (août n'a pas commencé) ; **calcul partiel** si août est en cours et dépenses non confirmées | Idem |
| **S-204 (d3)** | Fiabilité certaine | **Certaine avec le geste « j'ai noté toutes mes dépenses »** ; sinon **probable** | « Certain » exige des dépenses à jour |
| **S-205 (a)** | « Au moins 200,00 € » | **Même valeur, avec la condition « dépenses à jour »** ; sinon **calcul partiel** | Idem |
| S-100, S-204 (a, d1) | « Au plus … » | **Inchangés** | Une dépense oubliée va **dans le même sens** qu'un manque vers le bas |

---
## 4. Les cas particuliers imposés CP-01 à CP-18

*Ta proposition du 5 décembre (section 3.4) **imposait** une liste de cas particuliers. Ce sont des **exemples chiffrés des règles** : chacun devient **un test automatique** au temps 2A, 2B ou 2C. **Ils ne s'ajoutent pas au compte des 85 scénarios** ; ils servent à **vérifier les règles de près**. Tous les chiffres sont inventés.*

**Rappel des jeux de départ** : « **commun** » (revenus 3 500,00 € ; charges 2 067,68 € ; budgets 910,00 € ; épargne prévue 200,00 € ; reste libre 322,32 €) et « **couple** » (charges 1 950,00 € le 5 ; budgets 700,00 € ; épargne 150,00 € ; Alice 1 900,00 € le 26 ; Bob 1 500,00 € en fin de mois ; reste libre 600,00 €).

**Index** : périodes **CP-01 à CP-04** · revenus **CP-05, CP-06** · charges, reports et bilans **CP-16, CP-11, CP-13, CP-07** · épargne **CP-12, CP-15, CP-17** · factures de toute périodicité **CP-18** · remboursements et bons d'achat **CP-08, CP-09, CP-10** · observation **CP-14**.

---

### 4.1 Périodes personnalisées *(règle R2)*

#### CP-01 — Période exceptionnellement longue *(Q2 : une charge réelle n'est jamais oubliée)*

**Situation** : « de paie à paie ». Revenu principal **1 900,00 €** reçu le **26 janvier 2027**, puis le suivant **seulement le 14 mars** (**47 jours**). **Loyer et charges : 1 100,00 € par mois, dus le 5.** Budgets **500,00 €** par période.

**Résultat** : la période du **26 janvier au 14 mars** contient **deux échéances de loyer** (5 février et 5 mars) : **1 900,00 − 2 × 1 100,00 − 500,00 = − 800,00 €**. Message : « **Période inhabituellement longue : deux loyers y figurent.** » **Sur une période d'un mois**, le même foyer aurait **300,00 €** (1 900 − 1 100 − 500).

**Ce que ce cas prouve** : **aucune charge réelle n'est oubliée** parce que la période est longue ; **le déficit est visible**, pas masqué. **Variante (T1)** : si le suivant n'est reçu que le **20 avril** (**84 jours**), la période contient **trois loyers** (5 février, 5 mars, 5 avril) : 1 900 − 3 × 1 100 − 500 = **− 1 900,00 €**. **Le moteur ne plafonne pas le nombre d'échéances.** *Tests : R2, R3, Q2.*

#### CP-02 — Jour choisi : le 31 *(jours courts)*

**Situation** : période « du **31** au **31** » en 2027.

**Résultat** : **31 janv. → 28 févr.** (**28 jours**) → **31 mars** (**31 jours**) → **30 avr.** (**30 jours**) : **un mois sans jour 31 se termine sur son dernier jour**. En **2028** (année bissextile) : **31 janv. → 29 févr.** (**29 jours**). **Aucun chevauchement, aucun trou** entre deux périodes. *Tests : jours 29, 30, 31 en 2027 et 2028 ; 2028 est bissextile, 2100 ne l'est pas.*

#### CP-03 — Changement de type de période *(effet daté)*

**Situation** : jeu « couple » simplifié. Période « **jour choisi 26** » jusqu'au 26 mars ; l'utilisateur passe à « **mois civil** » **avec effet au 1er avril 2027**. Salaire de **1 900,00 €** le 26 de chaque mois ; loyer **1 100,00 €** le 5 ; budgets **500,00 €** par période.

**Résultat** : la période en cours devient **26 févr. → 1er avr.** (**34 jours**, signalée). Elle contient **deux salaires** (26 févr. et 26 mars) et **un loyer** (5 mars) : **2 × 1 900,00 − 1 100,00 − 500,00 = 2 200,00 €**. Puis **1er → 30 avril** : **1 900,00 − 1 100,00 − 500,00 = 300,00 €**. **Chaque salaire et chaque loyer est compté une seule fois** sur l'ensemble.

**Ce que ce cas prouve** : un changement de période **ne perd rien et ne double rien** ; **l'ancien historique n'est pas réécrit**. *Tests : R2.4, C1.*

#### CP-04 — Paie à paie : un salaire secondaire reçu avant l'ouverture de la période

**Situation** : jeu « couple », « de paie à paie » (revenu principal : Alice). **Bob reçoit son salaire de février (1 512,30 €) le 24 février**, **avant** la paie d'Alice du **26 février** qui ouvre la période suivante.

**Résultat** : le versement est **mis en attente** (« reçu le 24 février, rattaché à la période du 26 février »). **Période 26 janv. → 26 févr. : 554,50 € (inchangé)** ; **période 26 févr. → 27 mars : 722,40 €** (les mêmes chiffres que S-22). **Aucune double paie, aucun versement perdu.**

**Ce que ce cas prouve** : un revenu **reçu en avance** n'**augmente pas** le reste libre de la période en cours. *Tests : R1.7, S-22.*

---

### 4.2 Revenus *(règle R1)*

#### CP-05 — Revenu nul : un zéro connu se calcule

**Situation** : jeu « couple ». Le salaire estimé d'Alice (**1 900,00 €**) est **confirmé à 0,00 €** (période sans salaire).

**Résultat** : reste libre **600,00 € → − 1 300,00 €**. **Zéro connu** : le calcul est fait, il n'est **pas** traité comme un manque. **Contraste** : si le salaire d'Alice était **inconnu** (« je ne sais pas encore »), il y aurait **calcul partiel**, **aucun montant** (Bob est estimé : aucune borne justifiée, R19). *Tests : R1.4, R19, S-202.*

#### CP-06 — Deux revenus dont la date est inconnue

**Situation** : jeu « couple », mois de mars 2027. **Alice et Bob ne savent pas à quelle date ils seront payés.** Les deux échéances ont une **date nominale inconnue**.

**Résultat** : le moteur les rattache au **1er du mois**, les marque « **jour approximatif** » et le dit. **Mois civil : reste libre 600,00 €** (inchangé). **Période « jour choisi 26 »** : mars et avril sont rattachés chacun à **leur** période (le 1er mars tombe dans « 26 févr. → 26 mars », le 1er avril dans « 26 mars → 26 avr. ») : **600,00 € chacune**. **Bilan annuel** : « **date non renseignée** » tant que le versement n'est pas reçu.

**Ce que ce cas prouve** : une date inconnue **ne devient jamais un zéro** et **ne double rien** ; **le montant n'est jamais deviné** (seule la date de rattachement l'est). *Tests : R1.3, V2-3.*

---

### 4.3 Charges, reports et bilans *(règles R3, R10, R14, R18)*

#### CP-16 — Un paiement sans échéance prévue *(filet de sécurité, C1)*

**Situation** : jeu de départ commun. La règle « **EDF** » (90,00 € par mois) a **pris fin** le mois dernier (changement de fournisseur). **Le 12 du mois, une dernière facture EDF de 94,10 € est payée.** Aucune échéance ne lui correspond.

**Résultat** : le paiement devient une **ligne « Non prévu »**, **comptée une fois** : **412,32 − 94,10 = 318,22 €** (412,32 € = reste libre du jeu **sans** EDF, voir S-100). **Si vous la rattachez** à l'échéance voisine « EDF 90,00 € » : **une seule ligne « payée 94,10 € »**, **322,32 − 4,10 = 318,22 €** : **le même résultat**. **Test de couverture** : le paiement n'est **ni absent** des totaux **ni présent deux fois**.

*Tests : R3.4, couverture des paiements, S-102.*

#### CP-11 — Confirmation du montant restant, avec écart

**Situation** : jeu de départ commun. En fin de période 1, le reste libre calculé est **322,32 €**. L'utilisateur déclare : « **il me reste 300,00 €** » (confirmation **facultative**), motif « **des dépenses non saisies** ».

**Résultat** : **écart − 22,32 €**, **ajustement visible** (jamais caché). **Période 2** : **322,32 € + 300,00 € de report confirmé = 622,32 €** (le nouveau reste libre de la période 2 est 322,32 €, le report **confirmé** est 300,00 €). **Sans confirmation** : montant principal **322,32 €**, report **non confirmé 322,32 €** affiché **à part**, total **644,64 €**. *Tests : R10, S-50 à S-55, S-90 à S-94.*

#### CP-13 — Les trois montants, en milieu de période

**Situation** : jeu de départ commun, **en milieu de mois**. Revenus 3 500,00 € **reçus** ; charges **1 500,00 € déjà payées** (sur 2 067,68 €) ; courses **50,00 €** (budget courses) ; **25,00 € hors budget** ; aucun versement d'épargne encore (200,00 € prévus).

| Montant | Calcul | Résultat |
|---|---|---|
| **Argent restant à ce jour** | 3 500,00 − 1 500,00 − 50,00 − 25,00 | **1 925,00 €** |
| **Reste prévisionnel de fin de période** | 1 925,00 − 567,68 (charges à venir) − 200,00 (épargne à verser) | **1 157,32 €** |
| **Reste libre** (« Il vous reste pour finir le mois ») | 1 157,32 − 860,00 (budgets encore réservés : 910,00 − 50,00) | **297,32 €** |

**Le report suivant est le reste libre** (**297,32 €**), **jamais** le reste prévisionnel : les **860,00 €** de budgets restants continuent comme **cumulés**. *Rien n'est compté deux fois.* *Tests : R18 ; la chaîne exacte ; S-03.*

#### CP-07 — Remboursement à cheval sur deux années *(C7)*

**Situation** : chaussures **80,00 €** achetées le **20 décembre 2027**, **remboursées 80,00 €** le **10 janvier 2028**.

| Lecture du bilan annuel | 2027 | 2028 |
|---|---|---|
| **Flux de l'année** (argent réellement sorti / entré) | sortie **80,00 €** | remboursement reçu **80,00 €** (**pas un revenu**) |
| **Coût net** (dépense − remboursement qui s'y rapporte) | **0,00 €** | **0,00 €** |

**Lecture interdite** : retirer les 80,00 € du coût 2027 **et** les compter en entrée 2028 compterait **le remboursement deux fois**. *Tests : R14, C7, vigilance « aucun double comptage des remboursements ».*

---

### 4.4 Épargne, objectifs et provisions *(règles R7, R8)*

#### CP-12 — Objectif d'épargne : le rythme proposé

**Situation** : réserve « **vacances** » à **700,00 €**, objectif **1 200,00 € au 31 juillet 2027**, nous sommes en **décembre 2026**.

**Résultat** : **il manque 500,00 €** ; **8 périodes** (décembre à juillet) ; **suggestion : 62,50 € par période**. **L'appli ne fait rien sans vous** : aucun versement n'est créé tant que vous ne l'acceptez pas. *Tests : R7.9.*

#### CP-15 — Provision pour une charge annuelle : la suggestion

**Situation** : une taxe de **600,00 €** est due le **15 octobre 2027**, **non provisionnée** ; nous sommes le **1er décembre 2026**.

**Résultat** : **11 périodes restantes** (décembre à octobre) ; suggestion : **54,55 € × 6 + 54,54 € × 5 = 600,00 €** (60 000 centimes ÷ 11, **le reste réparti** sur les premières périodes : **aucun centime perdu ni inventé**). **Aucune provision n'est créée sans votre accord.** *Tests : R8, arrondis à l'entier de centimes.*

---

### 4.5 Remboursements, bons d'achat et promotions *(règle R9, C6)*

#### CP-08 — Bon d'achat : la dépense est ce que vous avez réellement payé

**Situation** : courses de **50,00 €** à la caisse, payées **20,00 € par bon d'achat** et **30,00 € par carte**.

**Résultat** : **dépense dans le budget courses : 30,00 €** ; **prix des articles : 50,00 €** (les prix ne sont jamais faussés). **Si vous aviez acheté ce bon 20,00 €** : **20,00 + 30,00 = 50,00 €** au total, **comptés une seule fois**. **Si le bon était un cadeau** : **30,00 €**. *Tests : C6, S-70 à S-76.*

#### CP-09 — Avoir : aucun remboursement, aucune double dépense

**Situation** : chaussures **80,00 €** payées par carte (dépense **80,00 €**), **retournées contre un avoir de 80,00 €**. Plus tard, un pull de **120,00 €** est payé **80,00 € d'avoir + 40,00 € par carte**.

**Résultat** : pour les chaussures : **aucun remboursement, dépense toujours 80,00 €** ; pour le pull : **dépense de 40,00 €** (l'avoir est un moyen de paiement, déjà compté). **Argent réellement sorti** sur l'ensemble : **80,00 + 40,00 = 120,00 €**, **ni plus ni moins**. *Tests : C6.*

#### CP-10 — Retour de marchandise ≠ baisse de prix

**Situation** : un jean de **60,00 €** est **retourné et remboursé**. Des yaourts à **3,00 €** au lieu de **4,00 €** (promotion).

**Résultat** : jean : **coût net 0,00 €**, **article retiré des prix**. Yaourts : **restent dans les prix à 3,00 €**, prix habituel **4,00 €** (c'est une baisse de prix). *Tests : R9, R15, S-70 à S-76.*

---

### 4.6 Mois d'observation *(règle R13)*

#### CP-14 — Observation partielle : aucune suggestion

**Situation** : mois d'observation de **30 jours** ; nous sommes au **jour 20**, **300,00 €** de courses saisis.

**Résultat** : **aucune suggestion de budget** (la période n'est pas terminée). L'appli affiche : « **300,00 € de courses saisis en 20 jours** » (**un fait**), rappelle que « **absence de saisie ≠ absence de dépense** » et propose de **prolonger**. **Aucune extrapolation** (« à ce rythme… » est exclu : ce serait **inventer** 450,00 €). **À la fin de la période**, **si** vous confirmez « **J'ai noté toutes mes dépenses de cette période** » : la suggestion devient possible (arrondie au multiple de 5 € le plus proche, hors dépenses exceptionnelles). *Tests : R13.4, V2-8, S-130 à S-132.*

#### CP-17 — Une somme déjà mise de côté avant la première dotation *(règle R8.12, décision du 8 décembre)*

**Situation** : une taxe de **600,00 €** est due le **15 octobre 2027**, **non provisionnée** ; nous sommes le **1er décembre 2026**. Tu déclares **300,00 € déjà mis de côté** pour cette taxe.

**Résultat** : **11 périodes restantes** (décembre à octobre) ; il reste **600,00 − 300,00 = 300,00 €** à réserver ; suggestion : **27,28 € × 3 + 27,27 € × 8 = 300,00 €** (30 000 centimes ÷ 11, au plus grand reste). **Le reste libre n'est pas modifié** par les 300,00 € déjà mis de côté (ni revenu, ni dépense) ; sans cette déclaration, ce serait CP-15 (54,55 € × 6 + 54,54 € × 5). *Tests : R8.12, R21.*

#### CP-18 — Factures de toute périodicité *(bimestrielle, semestrielle, irrégulière ; décision du 8 décembre)*

**Situation** : **mois civil, 2027**. **Eau** : **60,00 €** tous les **2 mois**, le 10, à partir de janvier. **Taxe** : **300,00 €** tous les **6 mois**, le 1er, à partir de mars. **Visite d'entretien** (**irrégulière**, dates saisies une à une) : **80,00 € le 12 février**, **45,00 € le 3 juin**, **110,00 € le 20 novembre**.

| Mois | Échéances | Charges du mois |
|---|---|---|
| Janvier | Eau | **60,00 €** |
| Février | Visite | **80,00 €** |
| Mars | Eau + taxe | **360,00 €** |
| Avril | aucune | **0,00 €** *(zéro connu)* |
| Mai | Eau | **60,00 €** |
| Juin | Visite | **45,00 €** |
| Juillet | Eau | **60,00 €** |
| Août | aucune | **0,00 €** |
| Septembre | Eau + taxe | **360,00 €** |
| Octobre | aucune | **0,00 €** |
| Novembre | Eau + visite | **170,00 €** |
| Décembre | aucune | **0,00 €** |
| **Année** | 6 + 2 + 3 = 11 échéances | **1 195,00 €** (360 + 600 + 235) |

**Chaque échéance est une ligne, aucune n'est perdue ni en double** ; un mois sans échéance est un **zéro connu**, pas un inconnu. *Tests : R3.1, C1, test de couverture.*

---

**Récapitulatif** : 18 cas particuliers, qui illustrent **les règles R1, R2, R3, R7, R8, R9, R10, R13, R14, R18, R19** et **les corrections C1, C2, C6, C7**.

---
## 5. Les 71 scénarios de l'étape 0, reconduits (S-01 à S-132)

*Ces scénarios sont **ceux que tu as validés à l'étape 0**. Leurs résultats sont **reconduits** ; les **seuls changements** sont des **précisions de présentation** (S-50, S-54, S-90 à S-94, S-100, S-103, S-204, S-205 : le report positif non confirmé est affiché à part, les bornes sont justifiées, et **« au moins » comme « certain » exigent des dépenses à jour**, V2.1). Les titres reprennent le numéro de la section du catalogue de l'étape 0 (« étape 0 : 6.x »). **Tous les chiffres** ont été **recalculés** (section 8).*

### 5.1 Budgets de base (cahier §9) *(étape 0 : section 6.1)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-01** | Jeu de départ | Reste libre **322,32 €** |
| **S-02** | Courses de 50,00 € dans le budget courses | Courses restant **450,00 €** ; reste libre **322,32 €** |
| **S-03** | Dépense de 25,00 € hors de tout budget | Reste libre **297,32 €** |
| **S-04** | Courses de 560,00 € pour un budget de 500,00 € | Dépassement **60,00 €** ; reste libre **262,32 €** |
| **S-05** | Courses de 560,00 € (en 3 achats de 120 + 200 + 240) **et** 25,00 € hors budget | Dépassement **60,00 €** ; reste libre **237,32 €** |

### 5.2 Couples avec salaires variables, reçus à des dates différentes *(D2)* *(étape 0 : section 6.2)*

**Jeu de départ « couple »** : charges **1 950,00 €** (**une échéance par mois, le 5**, C1), budgets **700,00 €** (une dotation par période), épargne prévue **150,00 €**. Revenus **estimés** : **Alice 1 900,00 €** (date nominale : le 26) et **Bob 1 500,00 €** (date nominale : le **dernier jour du mois**). **Reste libre attendu : 3 400,00 − 2 800,00 = 600,00 €.** *V2 : chaque salaire est rattaché à la période de sa **date nominale**, pas à sa date de réception (R1.2).*

**Versements réels (2027) :**

| Mois | Alice | Bob |
|---|---|---|
| Janvier | **1 874,50 €** le 26 janvier | **1 480,00 €** le 30 janvier |
| Février | **2 010,10 €** le 26 février | **1 512,30 €** le **2 mars** (en retard) |
| Mars | **1 905,00 €** le 27 mars | **1 495,00 €** le 29 mars |

| # | Cas | Résultat attendu |
|---|---|---|
| **S-20** | **Mois civil** (règle recommandée : période d'échéance) | **Janvier** : revenus 3 354,50 € → reste libre **554,50 €**. **Février** (le salaire de Bob, attendu fin février, est reçu le 2 mars) : revenus 3 522,40 € → **722,40 €**, mention « reçu en mars ». **Mars** : revenus 3 400,00 € → **600,00 €**. |
| **S-21** | **Jour choisi : 26** (période d'échéance) | **26 janv. → 26 févr.** : **554,50 €** ; **26 févr. → 26 mars** : **722,40 €** ; **26 mars → 26 avr.** : **600,00 €**. Durées : 31 jours, 28 jours. |
| **S-22** | **De paie à paie** (revenu principal : Alice) | Mêmes résultats : **554,50 €**, **722,40 €**, **600,00 €**. Durées : **31 jours** (26 janv. → 26 févr.), **29 jours** (26 févr. → 27 mars). |
| **S-23** | **Alice payée en avance le 24 mars** au lieu du 26/27, avec un **jour choisi 26** | **Règle recommandée (échéance)** : période du 26 févr. → 26 mars : **722,40 €** ; période suivante : **600,00 €**, **aucune double paie**. *Si on classait par date réelle seule* : première période 5 427,40 € de revenus → **2 627,40 €** (**deux salaires d'Alice**), suivante 1 495,00 € → **− 1 305,00 €** (**faux déficit**). |
| **S-24** | **Estimer puis confirmer** : Alice estimée à 1 900,00 €, **reçoit 1 874,50 €** | Reste libre **600,00 € → 574,50 €** (**− 25,50 €**) ; **une seule ligne** ; l'historique garde « estimé 1 900,00 € → reçu 1 874,50 € ». |
| **S-25** | **Acompte puis solde** : Bob 600,00 € puis 880,00 € | Après l'acompte : **600,00 €** (600,00 reçus + 900,00 estimés) ; après le solde, total **1 480,00 €** : **580,00 €**. |
| **S-26** | **Mois civil sans règle de rattachement** (par date réelle) | Février : revenus 2 010,10 € → **− 789,90 €** ; mars : revenus 4 912,30 € → **2 112,30 €**. **C'est la raison de la règle « période d'échéance ».** |
| **S-27** | **Bilan annuel par dates réelles** (mois civil, trois premiers mois) | Revenus reçus : janvier **3 354,50 €**, février **2 010,10 €**, mars **4 912,30 €**, **total 10 276,90 €**. **La lecture par période donne aussi 10 276,90 €.** *Seule la répartition mois par mois diffère.* Un salaire de **décembre reçu le 2 janvier** compte dans l'année suivante. |
| **S-28** | **Aide au logement versée au propriétaire** | Loyer **restant à charge** saisi (par exemple 600,00 € au lieu de 800,00 €) ; l'aide **n'est pas** comptée en revenu. |
| **S-29** | **Aide au logement versée à vous** | **Loyer complet 800,00 €** en charge, **aide 200,00 €** en revenu ; le reste libre est le **même** que dans S-28. |

*Autres cas à couvrir par l'étape 2 :* Bob reçoit son salaire **avant l'ouverture** de la période en paie à paie (mis en attente, **reste libre de la période en cours inchangé**), **deux revenus de dates inconnues**, **revenu nul**, **changement de type de période** en cours d'année (les anciennes périodes gardent leurs bornes), **jour choisi 31** en février 2027 (**28**) et 2028 (**29**).

### 5.3 Charges et crédits *(étape 0 : section 6.3)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-30** | **Fin d'un crédit de 250,00 €/mois** : après la dernière échéance | Charges **1 817,68 €**, reste libre **572,32 €**, **sans décision** ; sur 12 mois **3 000,00 €**. |
| **S-31** | Même cas, l'utilisateur **décide de mettre ces 250,00 € de côté** | Épargne prévue **450,00 €** ; reste libre **322,32 €** (aucun changement forcé). |
| **S-32** | **Charge trimestrielle** de 120,00 € due en mars | Reste libre de mars **202,32 €** ; avril **322,32 €**. |
| **S-33** | **Charge annuelle sans provision** : 600,00 € en décembre | Reste libre de décembre **− 277,68 €** (« bosse ») ; les autres mois **322,32 €**. |

### 5.4 Déplacements d'argent *(point supplémentaire)* *(étape 0 : section 6.4)*

*Voir le tableau détaillé en **R6** : scénarios **S-40 à S-49**.*

| # | Cas | Reste libre | Autre effet |
|---|---|---|---|
| **S-40** | 50,00 € du reste libre vers courses | **272,32 €** | courses **550,00 €** |
| **S-41** | 40,00 € de courses vers le reste libre | **362,32 €** | courses **460,00 €** |
| **S-42** | 30,00 € de courses vers vêtements | **322,32 €** | courses **470,00 €**, vêtements **180,00 €** |
| **S-43** | 100,00 € du reste libre vers l'épargne (non prévu) | **222,32 €** | épargne **+ 100,00 €** |
| **S-44** | 100,00 € de l'épargne vers le reste libre | **422,32 €** | épargne **− 100,00 €** ; **revenus inchangés** |
| **S-45** | 100,00 € d'imprévus vers l'épargne | **322,32 €** | imprévus **0,00 €** |
| **S-46** | 80,00 € de l'épargne vers courses | **322,32 €** | courses **580,00 €** |
| **S-47** | Retrait d'espèces de 100,00 € | **322,32 €** | **aucune dépense** |
| **S-48** | Virement de 200,00 € **déjà prévu** | **322,32 €** | **pas de double comptage** (**faux : 122,32 €**) |
| **S-49** | Virement de 250,00 € pour un prévu de 200,00 € | **272,32 €** | excédent de **50,00 €** |

### 5.5 Report des sommes et des déficits *(D5, point supplémentaire)* *(étape 0 : section 6.5)*

*V2 : quand un report **positif** n'est pas confirmé, il est affiché à part ; les **totaux** ci-dessous sont ceux de la V1 (R10.3).*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-50** | Reste libre non touché : mois 1 **322,32 €**, mois 2 mêmes chiffres | Mois 2 : **total 644,64 €** = montant principal **322,32 €** + report non confirmé **322,32 €** affiché à part (C2, R10.3). |
| **S-51** | **Cumul d'un budget** : vêtements 150,00 €/mois | Fin du mois 1 : **150,00 €** ; mois 2 : **300,00 €** ; mois 3 : **450,00 €** (**cumulé**) ; **mois 4 : dotation 150,00 € + cumulé 450,00 € = 600,00 € disponibles**. |
| **S-52** | Achat de **400,00 €** au mois 4 | Restant **200,00 €** ; reste libre **inchangé**. |
| **S-53** | **Réaffectation libre** : 100,00 € du cumulé de vêtements vers courses | Vêtements cumulé **350,00 €** ; courses **+ 100,00 €** ; reste libre **inchangé**. |
| **S-54** | **Déficit** : revenus 2 000,00 €, charges 1 500,00 €, budget 400,00 €, dépense hors budget 250,00 € | Reste libre **− 150,00 €**. Mois suivant : **− 50,00 €** (reporté) / **+ 100,00 €** (couvert par l'épargne) / **+ 100,00 €** avec **ajustement visible de 150,00 €** (non reporté). |
| **S-55** | **Archivage d'un budget** avec 120,00 € restants | Les **120,00 €** restent affectés au budget archivé, **consultables**, **aucun mouvement automatique**. |

### 5.6 Provisions annuelles *(point supplémentaire)* *(étape 0 : section 6.6)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-60** | **Assurance de 600,00 €** en décembre, **50,00 €/mois** | Reste libre **272,32 €** chaque mois ; **décembre : paiement consomme la provision**, **272,32 €**. **Total de l'année : 600,00 €**. |
| **S-61** | **Double comptage évité** | Un calcul **faux** donnerait **12 × 50 + 600 = 1 200,00 €**. |
| **S-62** | **Payée 630,00 €** | Dépassement **30,00 €** ; reste libre décembre **242,32 €**. |
| **S-63** | **Provision commencée en avril** (9 mois) | **66,67 € × 6 + 66,66 € × 3 = 600,00 €**. |
| **S-64** | **Payée en octobre** (7 dotations) | Provision **466,68 €** ; dépassement **133,32 €** ; dotations de novembre et décembre **arrêtées**. |
| **S-65** | **Payée moins que prévu** (580,00 €) | **20,00 € restent dans la provision** (cumul), affichés. |
| **S-66** | **Provision annulée** avec 300,00 € cumulés | **Les 300,00 € restent affectés** ; l'utilisateur les déplace lui-même. |

### 5.7 Remboursements, revenus et promotions *(D4)* *(étape 0 : section 6.7)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-70** | Chaussures **80,00 €** (vêtements) + remboursement **80,00 €** le **même mois** | Dépensé net **0,00 €** ; reste libre **322,32 €**. |
| **S-71** | Même remboursement reçu le **mois suivant** | **+ 80,00 €** au reste libre de ce mois (**402,32 €**) ; **revenus inchangés** ; coût net de l'achat = **0,00 €**. |
| **S-72** | **Promotion** : 4,00 € avec remise de 1,00 € | Dépense **3,00 €** ; **aucun remboursement**. |
| **S-73** | Pharmacie 40,00 € + mutuelle 25,00 € | Coût net **15,00 €** ; reste libre **307,32 €** ; **revenus inchangés**. |
| **S-74** | **Remboursement sans dépense d'origine** | Accepté, **signalé**. |
| **S-75** | **Ami rembourse 20,00 €** d'un restaurant de 60,00 € | Coût net **40,00 €**. |
| **S-76** | **Remboursement supérieur à la dépense** | **Avertissement**. |

### 5.8 Épargne, comptes, réserves *(point supplémentaire)* *(étape 0 : section 6.8)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-80** | **Livret 3 200,00 €** dont réserves 700,00 € + 500,00 € | Épargne totale **3 200,00 €** ; réservé **1 200,00 €** ; libre **2 000,00 €**. |
| **S-81** | Solde 1 000,00 € + 2 virements de 200,00 € → solde déclaré 1 400,00 € | Variation **400,00 €**, **expliquée**. |
| **S-82** | Même cas, solde déclaré **1 450,00 €** | **50,00 € « non expliqués »**, **pas comptés comme économie**. |
| **S-83** | **Apport d'épargne** de 100,00 € | **Pas un revenu**, listé à part. |
| **S-84** | **Solde manquant** à la date de fin | **Variation inconnue**, jamais 0. |

### 5.9 Données manquantes *(point supplémentaire)* *(étape 0 : section 6.9)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-100** | **EDF inconnu** (charges connues 1 977,68 € ; **toutes les autres catégories complètes, aucun montant estimé**) | « **Au plus 412,32 €**, il manque EDF. » (R19.5) |
| **S-101** | **EDF estimé à 90,00 €** | **322,32 €**, **« estimé »**. |
| **S-102** | **EDF payé 94,10 €** | **318,22 €**. |
| **S-103** | **Salaire de Bob inconnu** ; Alice a **reçu 1 874,50 €** ; charges, budgets et épargne du couple **complets** | « **Au moins − 925,50 €** » (1 874,50 − 2 800,00), avec la liste de ce qui manque, **si les dépenses sont à jour** ; **sinon : calcul partiel** (V2.1, S-211). *Si Alice était encore estimée à 1 900,00 € : **calcul partiel** (R19.5, condition c).* |
| **S-104** | **Date de réception inconnue** | Ligne dans sa période ; **signalée** dans le bilan annuel. |
| **S-105** | **Aucune dépense saisie** pendant une période | **Bilan incomplet**, **pas « 0 € dépensé »**. |
| **S-106** | **Prix ou quantité manquant** sur une ligne de ticket | **La ligne n'entre pas dans les prix unitaires**. |

### 5.10 Corrections rétroactives *(point supplémentaire)* *(étape 0 : section 6.10)*

*Les montants du mois 2 sont des **totaux, report compris** (R10.3, R12).*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-90** | Mois 1 : **322,32 €** ; mois 2 : **644,64 €** | Situation de départ. |
| **S-91** | **Ajout d'une dépense oubliée de 100,00 €** au mois 1 | Mois 1 : **222,32 €** ; mois 2 : **544,64 €** (**− 100,00 €**). |
| **S-92** | Départ avec un **déplacement de 300,00 €** vers l'épargne au mois 2 | Mois 2 : **344,64 €**. |
| **S-93** | Même cas + dépense oubliée de **100,00 €** au mois 1 | Mois 2 : **244,64 €**. |
| **S-94** | Même cas + dépense oubliée de **400,00 €** au mois 1 | Mois 1 : **− 77,68 €** ; mois 2 : **− 55,36 €**, **avec le message d'explication**. |
| **S-95** | **EDF 90 → 96 € « depuis janvier »** | **− 6,00 €** par mois ; cumul **− 12,00 €** à la fin de février. |
| **S-96** | **Suppression puis annulation** (corbeille) | La dépense est **restituée à l'identique**. |

### 5.11 Mois d'observation *(cahier §5)* *(étape 0 : section 6.11)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-130** | Courses **438,20 €**, carburant **91,50 €**, restaurants **120,00 €**, manteau **189,90 €** (exceptionnel) | Suggestions **440 €**, **90 €**, **120 €** ; manteau **écarté** ; total **650 €**. |
| **S-131** | Ressources de **1 232,32 €** | **Marge de 582,32 €**. |
| **S-132** | Ressources de **600,00 €** | « **Il manque 50,00 €** » ; **aucun budget inventé**. |

---

## 6. Les 13 scénarios de prix et de tickets (étapes 6 et 7)

*Ces 13 scénarios **ne font pas partie des 85** de l'étape 2 : ils relèvent des **étapes 6 et 7** (tickets, prix, inflation personnelle) et sont **conservés ici pour que le catalogue reste complet (98)**. **S-120 et S-122** sont **rejoués dès le temps 2B** (une seule déduction d'un ticket mixte), sans changer leur appartenance. **Tous les chiffres sont inventés.**

| # | Cas | Résultat attendu |
|---|---|---|
| **S-110** | **A 40 € (+ 5 %), B 30 € (+ 10 %), C 20 € (− 2 %), D 10 € (plus acheté)** | Indice **+ 5,1 %** sur A, B, C ; **couverture 90 %**. |
| **S-111** | Même cas en comptant D « inchangé » | **+ 4,6 %** : **faux**, **interdit**. |
| **S-112** | Même cas en comptant D à **0** | **− 5,4 %** : **absurde**, **interdit**. |
| **S-113** | **Article E de 25 €** non reconnu | Indice **+ 5,1 %** inchangé ; **couverture 72 %**. |
| **S-114** | **Couverture trop faible** (moins de 30 %, moins de 3 mois ou moins de 10 articles) | « **Pas assez de données** » ; **aucun taux**. |
| **S-115** | **500 g → 450 g à 2,00 €** | **4,00 → 4,44 €/kg = + 11,1 %**. |
| **S-116** | **Changement de marque** | **« À rapprocher »** ; **pas comparé** avant confirmation. |
| **S-117** | **Ligne incertaine** | **Exclue** des prix ; **ajoutée** après confirmation. |
| **S-118** | **Prix au kilo** : 0,534 kg × 3,99 €/kg | **2,13 €**. |
| **S-119** | **Quantité** : 4 × 2,10 € | **8,40 €**. |
| **S-120** | **Ticket mixte** 92,50 € = 65,00 + 15,00 + 12,50 | **Une seule déduction** de **92,50 €**. |
| **S-121** | **Ticket long synthétique** : bananes 0,534 kg × 3,99 €/kg = **2,13** ; lait 6 × 1,05 = **6,30** ; yaourts 4 × 2,10 = **8,40** avec remise **− 1,00** ; pain **1,20** ; remise fidélité globale **− 2,00** | Somme **2,13 + 6,30 + 8,40 − 1,00 + 1,20 − 2,00 = 15,03 €** ; **un ticket, une dépense**. |
| **S-122** | **Remise globale de 2,00 € répartie** entre 65,00 / 15,00 / 12,50 | **1,41 + 0,32 + 0,27 = 2,00 €** ; net **63,59 / 14,68 / 12,23 = 90,50 €**. |
---

## 7. Couverture : tes sujets, la proposition de l'étape 2, les corrections C1 à C7

### 7.1 Tes quatre sujets du 8 décembre

| Sujet | Règles | Scénarios et cas particuliers |
|---|---|---|
| **Les trois profils** *(je sais / je ne sais pas / je n'ai pas envie de faire mes comptes ; tous les âges ; aucun « mode Jeune »)* | **R22** (le profil n'entre dans **aucun** calcul) ; P7 ; R19 (mêmes niveaux de fiabilité pour tous) ; R20 | **S-200** (adolescente), **S-204** (démarrage minimal), **S-205** (« je préfère ne pas répondre »), **S-206** (**1 080 combinaisons** : résultats **identiques**) |
| **Revenus variables** *(salaires qui changent, versements non mensuels, estimer puis confirmer)* | **R1** ; R10 (report) ; R19 (ce qui est estimé est dit) | S-20 à S-29, S-103, **S-200** (lundis), **S-201** (cadeau), **S-202** (bourse sur dix mois), **S-203** (retraite + complément trimestriel) ; CP-04, CP-05, CP-06 |
| **Périodes personnalisées** *(mois civil, jour choisi, de paie à paie ; périodes longues, jours 29 à 31, changement de type ; zéro ou deux échéances)* | **R2** (R2.11, R2.12) ; R3 (charges dues plusieurs fois) | S-21, S-22, S-23, **S-200** (variante c : jour choisi), **S-210** ; **CP-01, CP-02, CP-03, CP-04** |
| **Économies** *(épargne, réserves, objectifs, provisions, cumul des budgets, fin de crédit, variation de solde)* | **R7, R8, R14** ; R3.5 (crédit terminé) ; R10 (cumulés) | S-30, S-31, S-40 à S-49, S-51 à S-53, S-60 à S-66, S-80 à S-84, **S-203** (provision), **S-207** (crédit libéré, épargne préparée), **S-208** (provision insuffisante), **S-209** (cumuls non confirmés), **S-213** (confirmé ≠ mis de côté) ; **CP-12, CP-15** |

**Les calculs sont fiables** (conservation vérifiée, aucun double comptage), **explicables** (chaque résultat sait « d'où il vient ») et **n'inventent aucune donnée** (un inconnu n'est jamais un zéro ; une borne n'est affichée que si elle est **justifiée**).

### 7.2 Les cas particuliers imposés par la proposition du 5 décembre (section 3.4)

| Cas imposé | Où |
|---|---|
| Période exceptionnellement longue ; charge réellement due plusieurs fois ; revenu retardé (Q2) | CP-01, S-20, S-23 |
| Fin de crédit qui libère le montant | S-30, S-31, S-207 |
| Versements non mensuels ; revenus multiples | S-200, S-203 ; S-20 à S-29 |
| Argent de poche hebdomadaire ; rentrée occasionnelle | S-200, S-201 |
| **322,32 € / 297,32 € / 262,32 € / 450 €** | S-01 à S-05 |
| Ticket **92,50 €** = 65 + 15 + 12,50 | S-120 (rejoué dès 2B) |
| Retour de marchandise ≠ baisse de prix ; aucune erreur de prix liée aux bons d'achat | CP-08, CP-09, CP-10, S-70 à S-76 |
| Argent de poche, cadeau et **bourse sur dix mois** avec leurs budgets | S-200, S-201, S-202 |
| **600 € disponibles au 4e mois** | S-51, S-52 |
| Déficit non reporté = **ajustement justifié** (Q3) ; budgets inutilisés conservés (Q4) | S-54 ; S-51, S-55 |
| Remboursements **sans double comptage** dans les bilans annuels | CP-07 (règle R14, C7) |
| **Mois d'observation partiel** | CP-14, S-130 à S-132 |
| **Retraite et complément trimestriel avec provision** | S-203 |
| **Démarrage minimal** ; **« préfère ne pas répondre » ≠ zéro** | S-204, S-205 |
| **Indépendance du profil** | S-206 |
| **Préparation automatique de la période suivante** | S-207 |

### 7.3 Les corrections C1 à C7 *(décisions du 4 décembre)*

| Correction | Scénarios et cas particuliers |
|---|---|
| **C1** une ligne par échéance | S-20 à S-29, S-200, S-207, CP-03, CP-16 |
| **C2** report non confirmé affiché à part | S-50, S-54, S-92 à S-94, CP-11 |
| **C3** aucune borne trompeuse si les inconnus sont de sens opposés | S-100, S-103, S-204, S-205, CP-05 |
| **C4** texte d'aide simple, sans jargon (« Ce montant est calculé à partir de vos revenus et dépenses renseignés. Il ne correspond pas au solde de votre compte bancaire. ») | tous les écrans ; R17 ; CP-13 |
| **C5** tests financiers conservés dans le dépôt | section 7 des règles ; chaque scénario devient **un test** |
| **C6** bon d'achat = moyen de paiement ; avoir sans remboursement | CP-08, CP-09, S-70 à S-76 |
| **C7** bilan annuel : flux de l'année **et** coût net | CP-07, S-27 (lecture par dates réelles) |

### 7.4 Tes quatre points de vigilance

| Point de vigilance | Où c'est appliqué |
|---|---|
| **1. Bornes « au moins / au plus » justifiées** | S-100, S-103, S-204, S-205 (variantes b), CP-05, S-202 (b), **S-211** |
| **2. Trois montants bien distingués** (argent restant, reste libre, reste prévisionnel) | **CP-13** ; R18 ; S-01 à S-05 |
| **3. Jamais un calcul incohérent présenté comme fiable** | R19 ; S-103, S-105, S-204, S-205, **S-211** ; contrôles K1 à K11 et A6 à A8 |
| **4. Compatibilité des anciennes sauvegardes** | Règles V2, section 4.4 ; test de relecture d'une sauvegarde de l'étape 1 à chaque évolution |

### 7.5 Répartition par temps de travail *(rappel, rien ne démarre sans ton accord)*

| Temps | Scénarios de l'étape 0 | Nouveaux | Cas particuliers |
|---|---|---|---|
| **2A** : revenus, périodes, charges | 6.2 (10) + 6.3 (4) = **14** | lignes de revenus de S-200 à S-202 ; **S-210** : **1** | CP-01 à CP-06, CP-16, **CP-18** |
| **2B** : budgets, dépenses, déplacements, remboursements | 6.1 (5) + 6.4 (10) + 6.7 (7) = **22** | S-200 à S-202, **S-212** : **4** | CP-08 à CP-10 |
| **2C** : report, provisions, épargne, bilans, observation, prévisions | 6.5 (6) + 6.6 (7) + 6.8 (5) + 6.9 (7) + 6.10 (7) + 6.11 (3) = **35** | S-203 à S-209, **S-211**, **S-213** : **9** | CP-07, CP-11 à CP-15 |

**Total : 15 + 26 + 44 = 85 scénarios.** *(Catalogue complet : 98 avec les 13 scénarios de prix et de tickets des étapes 6 et 7.)*

### 7.6 Tes cinq précisions du 8 décembre

| Précision | Règles | Scénarios |
|---|---|---|
| **P1** Provisions insuffisantes avant une facture annuelle | R8.8 à R8.10, A7 | **S-208** (a à g), S-60 à S-66, S-203, CP-15 |
| **P2** Cumulés confirmés et non confirmés, longue absence | R4.10, R11.10, R20.5 | **S-209** (a à d), S-207 (c), S-51 |
| **P3** Échéances mensuelles, périodes personnalisées, mois courts, zéro ou deux | R2.11, R2.12, R3.1, A6 | **S-210** (a à f), S-20 à S-23, CP-01 à CP-03 |
| **P4** Fiabilité et bornes quand des dépenses peuvent ne pas avoir été saisies | R11.10, R19.2 à R19.6, R18.4, A8 | **S-211** (a à l), S-100, S-103, S-202 (b), S-204, S-205 |
| **P5** Ticket mixte payé en partie par bon d'achat, sans double comptage | R9.8, R5.2, R5.4 | **S-212** (a à g), S-120, S-122, CP-08, CP-09 |

### 7.7 Tes quatre précisions techniques (seconde relecture)

| Précision | Règles | Scénarios |
|---|---|---|
| **T1** Plus de deux échéances dans une période très longue | R2.11, R2.12, A3 | **S-210 (f)**, CP-01 (variante), S-210 (d) |
| **T2** Confirmé ≠ mis de côté (provisions surtout) | R4.11, R7.6, R8.11 | **S-213** (a à e), S-209, S-208 |
| **T3** Suggestion de provision = dotation actuelle + supplément | R8.9, R21 | **S-208** (table et variantes a, g), CP-15 |
| **T4** Confirmation des dépenses pour une date donnée | R11.10, R4.10, R19.2, R19.5 | **S-211 (j, k, l)**, S-209 (c) |

---

## 8. Vérifications faites, et ce qu'elles ne prouvent pas

### Ce qui a été fait

- **Tous les chiffres** des 14 nouveaux scénarios (S-208 à S-212 par un **quatrième contrôle jetable**, S-213 par un **cinquième**), des 18 cas particuliers et des exemples des règles (**R1 à R22**) ont été **recalculés dans un contrôle arithmétique indépendant**, en **centimes entiers** : jeu de départ (322,32 €), couple (554,50 € / 722,40 € / 600,00 €), cascade des trois montants (1 925,00 € → 1 157,32 € → 297,32 €), S-200 à S-207 (dont 2 620,00 € de report après trois mois d'absence), périodes (jours 29 à 31, 2028 bissextile), CP-01 à CP-18.
- **L'équation de conservation** (règles, section 6) a été testée sur **50 000 situations aléatoires** : **0 écart**.
- **Zéro ou deux échéances (P3)** (sur des périodes de 28 à 31 jours) : un **balayage** de **961 combinaisons** (jour de période de 1 à 31 × jour d'échéance de 1 à 31, 2027 à 2030, soit **46 128 périodes**) : **46 054 périodes à une échéance, 37 à zéro, 37 à deux**, **jamais plus de deux sur ces périodes de 28 à 31 jours**, **aucune échéance perdue ni comptée deux fois**, mois civil **toujours égal à une**.
- **Précisions techniques (T1, T3)** : trois loyers sur 84 jours et quatre sur 120 jours ; dotations suggérées **dotation actuelle + supplément** sur 20 000 provisions aléatoires (somme des dotations suggérées + provision acquise = montant au centime, dotations passées inchangées) ; **S-213** recalculé : **0 anomalie**.
- **Provisions et tickets (P1, P5)** : **20 000 provisions aléatoires** (provision projetée + écart ≥ montant, écart jamais négatif) et **20 000 tickets aléatoires** avec bon d'achat (somme des parts = argent payé, aucune part négative), puis **50 000 imputations choisies** (bon retiré de lignes choisies sans dépasser la ligne, reliquat réparti sur les autres) : **0 anomalie**.
- **Les 1 080 combinaisons de profil** du scénario S-206 sont **identiques** par construction : le profil **n'est pas une entrée** du calcul.
- Les 71 scénarios de l'étape 0 sont **repris du catalogue que tu as validé** : leurs résultats sont **reconduits**, avec **les précisions de présentation** listées en section 5 et dans la note de relecture.

### Ce que ces vérifications **ne prouvent pas**

- Elles prouvent la **cohérence interne** des règles et des chiffres : **elles ne prouvent pas que ces règles correspondent à ce que tu attends**. **C'est à toi de le dire**, en lisant les exemples.
- **Ce n'est pas un test du futur moteur** : le contrôle est un **script jetable**, **hors du dépôt**, **supprimé** après usage. **Les vrais tests (C5) s'écrivent aux temps 2A à 2C**, **chaque temps seulement après ton autorisation** (le temps 2A est autorisé seul), et restent dans le dépôt.
- **Ce document ne contient aucun code**. Le moteur du **temps 2A** (seul autorisé) est écrit **à part**, sur une branche, dans une **pull request jamais fusionnée sans toi** ; **rien n'est déployé**. **0 € de frais.**

*Fin du document. J'attends ton avis sur la note de relecture.*
