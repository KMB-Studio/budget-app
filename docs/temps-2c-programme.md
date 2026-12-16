# KOMBIEN — Temps 2C : programme détaillé (décisions validées en principe ; rien n'est programmé)

> **STATUT au 16 décembre 2026 (mise à jour documentaire, sans changer le texte d'origine ci-dessous)** : les 16 décisions D-C1 à D-C16 puis D-C17 à D-C28 sont **validées** ; **les textes détaillés R-C2 à R-C7 et les lectures L1 à L7, L9 et L10 sont VALIDÉS** (13 décembre 2026, 15 h 10 UTC) ; **R24 (R24.1 à R24.12) et L8 restent à examiner au lot 2C-6** ; **lot 2C-1 CLOS** (13 décembre 2026, 16 h 36 UTC) ; **lot 2C-2 programmé et fusionné** (pull requests n°29, n°30, n°31, 16 décembre 2026), **bilan définitif validé et lot 2C-2 CLOS officiellement par le propriétaire (16 décembre 2026, 19 h 01 UTC, avec l'intégralité de ses réserves)** (`docs/etape-2c2-bilan-definitif.md`) ; **lots 2C-3 à 2C-7 non autorisés** ; aucun raccordement ; 0 € de frais. Les mentions « proposition » dans ce document décrivent l'état à sa rédaction.

> *Copie, dans le dépôt (D-C16, validée le 11 décembre 2026 ; alignement autorisé par le propriétaire le 12 décembre 2026, 10 h 43 UTC), de le programme détaillé du temps 2C (7 lots, décisions D-C1 à D-C19). Le texte garde la forme d'origine (adressé au propriétaire, à la deuxième personne). **Seul le lot 2C-1 est autorisé** (12 décembre 2026, 10 h 43 UTC) ; les lots 2C-2 à 2C-7 ne le sont pas. Les six points de vigilance obligatoires avant tout raccordement du moteur restent en vigueur (`docs/decisions.md`). Décisions : D-C1 à D-C16 = A (11 décembre), D-C17 = A et D-C18 = B (11 décembre), **D-C19 = A (12 décembre : le lot 2C-1 ne programme que le cas « reste déclaré » ; « période certaine » arrive au lot 2C-2)**.*

**Document du 11 décembre 2026, 17 h UTC. Documents seulement : aucun code, aucun test, aucune branche, aucune pull request.** Tu m'as demandé **uniquement la préparation** du programme du temps 2C et tu **n'autorises pas encore sa programmation** : je n'ai donc rien programmé. **Rien n'est fusionné.** Toujours **0 € de frais supplémentaires**, aucune connexion bancaire, aucune donnée financière personnelle (tous les chiffres sont inventés).

> **MISE À JOUR du 12 décembre 2026, 10 h UTC environ (cahier V1.38).** Tu as validé **la V1.37 dans son principe** et demandé de **relire intégralement les règles V2.1**, de vérifier **R-C2, R-C7, S-264 et S-266**, et de ne te présenter que **les vraies contradictions et les décisions indispensables au démarrage du lot 2C-1**. **Résultat (détail dans `docs/lot-2c-1-points-de-modele.md`)** : la V2.1 est relue **en entier** (R1 à R22, sections 6 à 8) ; **aucun calcul de la V2.1 n'est mis en défaut par tes décisions, sauf une phrase de R12.3** ; **j'ai trouvé deux erreurs à moi, corrigées ici** (le montant déclaré à la clôture dans S-264 : **100,00 € créés** s'il est écrit 622,32 € ; la base de R24.11 en cours de période) ; **un nœud d'ordre entre les lots 2C-1 et 2C-2** (R-C2 cas 1 a besoin du niveau « certain ») devient la **décision D-C19**. **Rien n'est programmé, aucun lot n'est autorisé, rien n'est fusionné.** Les versions de 09 h 37 UTC (V1.37) sont dans `versions-precedentes/`.

> **MISE À JOUR du 12 décembre 2026, 09 h 37 UTC (cahier V1.37).** Tu as validé **dans leur principe les corrections financières de la V1.36**, avec trois précisions : **F-5** (l'écart reste **à vérifier**, **jamais utilisable sans ta confirmation explicite**), **F-6** (**le montant soutenu par les faits passe en premier**, l'écart est signalé, le confirmé reste dans l'historique, **aucune suggestion d'épargne supplémentaire tant que l'écart n'est pas résolu**) et **R24** (validée dans son principe ; **les propositions successives tiennent compte des affectations déjà acceptées**). **Principe fondamental inscrit** : « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. » Détail : **section 9 sexies**. **Nouveaux comptes : 38 scénarios nouveaux (S-230 à S-267), catalogue 96 + 38 = 134, 25 propriétés, 57 défauts volontaires, 400 à 593 tests estimés.** **Toujours rien de programmé, aucun lot autorisé, aucune fusion.** La version de 18 h 57 UTC (V1.36) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 18 h 57 UTC (cahier V1.36).** Tu as validé **D-C17 = A** (somme gardée libre **en euros ou en pourcentage, sans valeur par défaut**) et **D-C18 = B** (proposition à la clôture **et à ta demande** en cours de période), et confirmé six exigences (jamais masquer un déficit, même au changement de période ; conserver origine et statut ; recalculer les périodes concernées ; ni créer ni faire disparaître d'argent ; préserver opérations, confirmations et ajustements ; tester confirmations tardives et annulations). **Vérification de R-C1 à R-C7 et S-232 faite** (section 9 quinquies et document `docs/temps-2c-verification-rc1-rc7.md`) : **un défaut sérieux dans MA version de R-C3 et de S-232**, **corrigé** ; **quatre précisions de R-C7** ; **cinq précisions** ailleurs ; **neuf scénarios ajoutés (S-255 à S-263)**, **cinq propriétés (P-18 à P-22)**, **onze défauts volontaires (40 à 50)**. **Nouveaux comptes : 34 scénarios nouveaux, catalogue 96 + 34 = 130, 385 à 570 tests estimés.** **Toujours rien de programmé, aucun lot autorisé, aucune fusion.** La version de 18 h 34 UTC (V1.35) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 18 h 34 UTC (cahier V1.35).** Tu m'as envoyé **la suite de ton message coupé** (**projets et épargne**). **R24 est ÉCRITE** (R-C15, document des règles) : **trois sortes d'épargne** (prévue non affectée, déjà réservée à un projet, une partie du reste libre) **qui ne se chevauchent jamais**, **jamais deux fois le même euro**, **jamais la totalité du reste libre proposée**, **propositions facultatives, jamais appliquées seules**. **Scénarios** : **S-249 refaite**, **S-251 à S-254** ajoutés (**25 scénarios nouveaux**, catalogue **121**), **propriétés P-15 à P-17**, **défauts volontaires 32 à 39**, **tests estimés 335 à 495** (**somme du tableau des scénarios** ; le programme disait encore « 300 à 450 » et les scénarios « 310 à 470 », **qui n'étaient pas la somme de leurs lignes (320 à 475) : corrigé**). **Deux décisions NOUVELLES à trancher : D-C17 (part du reste libre proposable) et D-C18 (quand KOMBIEN propose)** : section 9 quater, **je recommande A aux deux**. **Toujours rien de programmé, aucun lot autorisé, aucune fusion.** La version de 17 h 38 UTC (V1.34) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 17 h 38 UTC (cahier V1.34).** Tu as validé **dans son principe** le cahier V1.33 et ce programme, et répondu **A aux 16 décisions D-C1 à D-C16**. **Ce qui change dans ce document** : **(1)** les décisions sont marquées **validées** (section 9) ; **(2)** **D-C15 est complétée** : simulations sur **plusieurs années d'utilisation**, **gros volume**, fluidité **y compris sur des téléphones moins puissants** (section 9 bis) ; **(3)** **QC-26 (montant de départ facultatif)** : **c'était un oubli de ma première version**, tu as raison ; **option A validée** ; ajouté comme **fonctionnalité F21, règle R-C17, scénario S-250, lot 2C-3** (section 9 ter) ; **(4)** **épargne et projets simultanés** : ton message m'est arrivé **coupé après « KOMBIEN doit pouvoir »** ; **j'ai noté seulement la distinction que tu rends impérative** et **je n'ai tiré aucune règle de plus** (section 9 ter). **Toujours rien de programmé, aucun lot autorisé, aucune fusion.** La version présentée à 17 h UTC est conservée dans `versions-precedentes/`.

> **Ma lecture de « validé dans son principe » (à corriger si elle est fausse)** : les **16 décisions sont tranchées** ; **les textes détaillés des règles R-C1 à R-C17 restent des propositions** que je **te présente à nouveau, lot par lot, comme points de modèle, AVANT tout code**, et **chaque lot demande ton autorisation écrite**.

**Conservés** : les **928 tests**, les **17 écrans**, les anciennes sauvegardes, les protections, **les six points de vigilance** (aucun n'est levé), le moteur **pur et non branché**.

Ce document est le **premier de trois** (à ouvrir dans cet ordre) :
1. **Ce programme** (`docs/temps-2c-programme.md`) : les fonctionnalités, les **7 lots**, la méthode, les **difficultés, risques, contradictions et oublis**, les **16 décisions** (**validées : A partout**, 11 décembre 2026) **plus D-C17 = A et D-C18 = B (validées le 11 décembre, 18 h 57 UTC)**.
2. **Les règles à valider** (`docs/temps-2c-regles.md`) : ce qui est **déjà validé** (V2.1) et les **17 règles nouvelles ou précisées** (R-C1 à R-C17), chacune marquée « proposition ».
3. **Les scénarios** (`docs/temps-2c-scenarios.md`) : les **39 scénarios et 13 cas particuliers déjà validés**, rangés par lot, et **38 scénarios nouveaux (S-230 à S-267)** avec des chiffres **calculés à la main**, plus **4 simulations sur plusieurs années (SIM-1 à SIM-4)**, les tests de propriété, les défauts volontaires et la preuve de l'origine entre périodes.

---

## 0. À lire en 5 minutes

- **Le temps 2C est environ deux fois plus gros que le temps 2B** : 39 scénarios et 13 cas particuliers déjà validés (le 2B en avait 42 et 3), **plus** 7 règles nouvelles ou précisées qui n'existent pas encore par écrit. **Je propose 7 lots, une autorisation chacun**, comme pour le 2B.
- **Trois points durs que les documents validés ne tranchent pas** (section 8) : **(1)** deux sens du mot « confirmé » (montant déclaré, dépenses à jour) ; **(2)** le report est écrit **pour un seul saut**, alors que ta vérification demande de suivre l'origine **sur plusieurs périodes** ; **(3)** une période en **calcul partiel** ou **« à vérifier »** n'a pas de montant à reporter : que devient le mois suivant ? **Je recommande une règle pour chacun** (D-C2, D-C3, D-C4).
- **Ce que le moteur contient déjà** (2A et 2B) et ce qui **manque** : section 2. **Il n'y a, aujourd'hui, ni report, ni ajustement, ni confirmation du reste, ni niveau « certain », ni borne « au plus / au moins », ni compte d'épargne avec solde, ni bilan annuel, ni mois d'observation.**
- **La règle R24 (projets et épargne) est ÉCRITE** (R-C15, 11 décembre, 18 h 34 UTC, à ta demande) et **ne sera programmée (lot 2C-6) que si tu la valides** (D-C13). **D-C17 = A et D-C18 = B validées (11 décembre, 18 h 57 UTC).**
- **Vérification de R-C1 à R-C7 et S-232 (11 décembre, 18 h 57 UTC)** : **un déficit pouvait disparaître du montant principal au changement de période** (ma version de R-C3 et de S-232) ; **corrigé** ; détail section 9 quinquies.
- **Ta vérification de l'origine des sommes non confirmées entre plusieurs périodes** est **le fil conducteur** des lots 2C-1, 2C-3 et 2C-7 (section 6).
- **Tes 16 réponses (« A partout ») sont enregistrées** (11 décembre 2026, 17 h 38 UTC). **Il faut encore ton autorisation écrite pour CHAQUE lot**, et je te présente **les points de modèle du lot avant tout code**.
- **Deux ajouts du 11 décembre** : **les simulations sur plusieurs années** (D-C15 complétée, section 9 bis) et **le montant de départ facultatif** (QC-26, oublié, section 9 ter). **Le point « projets simultanés et épargne » est traité depuis la suite de ton message (18 h 34 UTC)** : R24 écrite, section 9 quater.

---

## 1. Ce que le temps 2C est, et ce qu'il n'est pas

**Le temps 2C est le dernier temps du moteur de calcul de l'étape 2** : tout ce qui relie les périodes entre elles (report, déficit, confirmation, ajustements), tout ce qui dit **à quel point un résultat est fiable** (« certain », bornes, calcul partiel), l'**épargne** (comptes, soldes, réserves, objectifs, économies), les **provisions** généralisées, les **prévisions**, les **équivalents mensuels**, le **mois d'observation**, les **bilans** (période et année) et l'**analyse simultanée des projets**.

**Hors du temps 2C** (inchangé, pas sans ton autorisation) : **les écrans et le questionnaire** (étape 3), **le raccordement du moteur à l'application**, **le laboratoire OCR**, la **lecture des tickets, les prix, les codes-barres** (étapes 6 et 7), les **suggestions de rythme et le seuil d'une « variation notable »** (étape 4), le **recalage bancaire** (reporté après la V1), tout **Premium** (aucune décision commerciale), la **première sauvegarde facultative** (étape 3, sans code de moteur).

**Principes qui s'appliquent à chaque lot** (déjà validés) : le moteur **n'impose rien**, il **détecte, propose, et tu choisis** ; **un inconnu n'est jamais zéro** ; **une règle incertaine ne donne jamais un reste libre présenté comme fiable** ; **le profil, l'âge et l'accompagnement n'entrent dans aucun calcul** (R22) ; **un déplacement n'est jamais une dépense ni un revenu**, **un remboursement n'est jamais un revenu** ; **jamais de déficit masqué** ; **aucune opération enregistrée n'est modifiée par le moteur** ; **le statut d'une somme est toujours recalculé à partir des faits, jamais stocké**.

---

## 2. Toutes les fonctionnalités concernées

*« Existe » = déjà dans le moteur (temps 2A ou 2B). « Manque » = à faire au 2C. **Les numéros R sont ceux des règles V2.1 validées.***

| N° | Fonctionnalité | Règle | Ce qui existe déjà | Ce qui manque | Lot |
|---|---|---|---|---|---|
| F1 | **Report du reste libre** d'une période à la suivante, positif ou négatif, en **deux parts** (confirmé, non confirmé) ; **montant principal** = reste libre − report positif non confirmé ; **déficit toujours inclus** | R10.2 à R10.4, R18.6 | Le reste libre **propre** de chaque période (« sans report ») | **Tout le report**, la part confirmée / non confirmée, le total, le message « il serait couvert si… » | 2C-1 |
| F2 | **Confirmation facultative de fin de période** (« Il me reste bien X ») ; écart = **ajustement visible** avec motif | R10.5, R11.10 | La confirmation « J'ai noté toutes mes dépenses jusqu'au… » (2B) | Le **montant déclaré**, l'écart, les **motifs**, « tout le déclaré devient report confirmé » | 2C-1 |
| F3 | **Déficit** : reporté par défaut, **couvert par l'épargne**, ou **non reporté** (ajustement) ; **causes connues** listées | R10.6, R10.7 | Un reste libre négatif est exact et reste dans sa période (2B) | Les **trois traitements**, l'ajustement « Déficit non reporté », la **liste des causes** | 2C-1 |
| F4 | **Ajustements** visibles et justifiés (positifs ou négatifs), **jamais modifiés** par une correction | Vocabulaire, R12.3 | Rien | Le fait « ajustement », son rang dans les bilans | 2C-1 |
| F5 | **Équation de conservation complète** (report, apports, ajustements, cumulés entrants) | Section 6 | L'équation **sans report ni ajustement** (2A, 2B) | L'équation **complète** et l'égalité de **continuité entre périodes** (R-C6) | 2C-1 |
| F6 | **Corrections rétroactives avec report** : tout est recalculé ; confirmations et ajustements **gelés** ; explication si un reste devient trop juste | R12.2, R12.3 | Corrections **sans report** (S-224, 2B) | La **propagation** à toutes les périodes suivantes | 2C-1 |
| F7 | **Origine des sommes non confirmées entre plusieurs périodes**, par le reste libre et l'épargne | Ta vérification du 10 déc., M6 (2B) | Origine **entre budgets** et **dans une période** (2B-4) | **À travers le report** (2C-1) et **à travers un solde d'épargne** (2C-3) | 2C-1, 2C-3, 2C-7 |
| F8 | **Fiabilité « certain »** et **dépenses à jour** | R19.2, R11.10, T4 | « insuffisant » ou « probable » seulement ; l'état « dépenses à jour » existe (2B) | Le niveau **« certain »**, son lien avec le report | 2C-2 |
| F9 | **Bornes « au plus / au moins »**, **calcul partiel**, **sens des manques** | R19.4 à R19.7 | **Calcul partiel** (aucun reste libre si un montant est inconnu) | Les **bornes justifiées**, leur **propagation par le report** (R-C5) | 2C-2 |
| F10 | **Contrôles de cohérence** du tableau R19.8 | R19.8 | K1, K2, K4, K8, K10 à K18 ; A1, A3 à A6 (13 + 5) | **K3, K5, K6, K7, K9, A2, A7, A8** : inventaire à faire (section 8, O-11) | 2C-2, 2C-3, 2C-4 |
| F11 | **Épargne** : comptes, **soldes datés**, deux façons de suivre, **réserves**, **variation expliquée / non expliquée**, **économies du mois**, **apports** | R7.1 à R7.8 | Épargne en **mouvements** seulement (jamais de solde) | Tout : comptes, soldes, réserves, variations, économies | 2C-3 |
| F12 | **Objectifs d'épargne** : « il manque X », suggestion par période (plus grand reste) | R7.9, CP-12 | Rien | Objectif, date cible, suggestion | 2C-3 |
| F13 | **Provisions** pour charges annuelles + **généralisées** (bimestrielle à « tous les N mois », dates une à une) ; **provision insuffisante** ; **somme déjà mise de côté** | R8, D-A5, CP-15, CP-17, CP-19 à CP-24 | Les provisions sont des **budgets** (2B-1) ; **rien** de R8.8 à R8.12 | Dotation suggérée, A7, K7, cumul de départ, **généralisation** | 2C-4 |
| F14 | **Prévisions** : échéances à venir, reste prévisionnel, **aperçu de la période suivante**, provisions suggérées | R21 (a à d) | Échéances de paie à paie sur option (2A) ; les **trois montants sans report** (2B) | L'**aperçu** avec la règle sur le report (R-C11), les provisions suggérées | 2C-4 |
| F15 | **Équivalents mensuels et coûts annuels** (« R21 bis ») | QC-05 | Rien | La règle (R-C12) et son calcul | 2C-4 |
| F16 | **Mois d'observation** : reste estimé, dépenses habituelles, suggestions **arrondies à 5 €**, **observation partielle = aucune suggestion**, **cycle complet** | R13, CP-14, S-130 à S-132 | Rien | Tout (et la définition du **cycle complet**, R-C13) | 2C-5 |
| F17 | **Bilans** : période (vue courte, détail, comparaisons), **bilan annuel par dates réelles**, **deux lectures sans double comptage** (flux et coût net) | R14, C7, CP-07, S-27 | Le **coût net** d'une dépense remboursée (2B-3) | Tout le reste : période, annuel, flux, apports et ajustements séparés | 2C-5 |
| F18 | **Analyse simultanée des projets** (« R24 ») : un même euro à **un seul projet** par période | QC-12 | Rien ; **règle R24 écrite (R-C15), à valider** | Le calcul des propositions, **si R24 est validée** | 2C-6 |
| F19 | **Préparation automatique** : report chaîné après une **longue absence**, bilans générés au retour | R20.5, R14.7, S-207 | Les **lignes** préparées (2A) | Le **report chaîné** non confirmé, les bilans générés | 2C-1, 2C-5 |
| F20 | **Preuves finales** : rejeu de tout, chaînes sur plusieurs périodes, un million de situations, défauts volontaires, performance **et simulations sur plusieurs années (D-C15 complétée)** | Critères 7.2 | Méthode des lots 2B-4 | Les mêmes, **sur plusieurs périodes** | 2C-7 |
| F21 | **Montant de départ facultatif** *(ajouté le 11 décembre : QC-26, PO-6)* : **information seulement**, nature « déclaré par toi », **dans aucun calcul**, absence **jamais pénalisante** | QC-26 (V1.13, §3 nonies) ; R22.7 ; R4.14.6 | **Rien** (aucun fait de ce genre au 2A ni au 2B) | Le **fait facultatif**, sa nature, et **la preuve qu'il ne change aucun résultat** (R-C17) | 2C-3 |

---

## 3. Le découpage en 7 lots (recommandé)

**Règle commune à chaque lot** *(comme au 2B)* : **une autorisation explicite par lot** ; **je te présente les points de modèle AVANT toute programmation** ; **TESTS AVANT PROGRAMMATION** (chiffres tirés des documents validés ou calculés à la main, jamais recopiés de la sortie du moteur ; les tests sont lancés **avant** le code et doivent échouer) ; **une pull request séparée, NON fusionnée** (tu la relis et tu fusionnes) ; **les 928 tests existants ne sont jamais modifiés** ; une **fiche de relecture** qui dit **ce que je n'ai pas pu prouver** ; **les six points de vigilance et les seuils provisoires restent**.

| Lot | Contenu | Scénarios et cas déjà validés | Scénarios nouveaux | Dépend de |
|---|---|---|---|---|
| **2C-1** Report, confirmation, déficit, ajustements | F1 à F7, F19 (report chaîné) | S-50, S-54, S-90 à S-96, S-207 ; **CP-11** (**10 + 1**) | **S-230 à S-235, S-255 à S-259, S-267** (12) | 2B (clos) |
| **2C-2** Fiabilité « certain », bornes, calcul partiel, contrôles | F8 à F10 (K3, K5, K6) | S-100 à S-106, S-204, S-205, S-211 ; **CP-13** (**10 + 1**) | **S-236 à S-239, S-261** (5) | 2C-1 |
| **2C-3** Épargne | F11, F12, F7 (origine par l'épargne), K9, A2, **F21 (montant de départ)** | S-80 à S-84 ; **CP-12** (**5 + 1**) | **S-240 à S-243, S-250 et S-260** (6) | 2C-1 |
| **2C-4** Provisions, prévisions, équivalents mensuels | F13 à F15, K7, A7, A8 | S-60 à S-66, S-203, S-208, S-213 ; **CP-15, CP-17, CP-19 à CP-24** (**10 + 8**) | **S-244 à S-246** (3) | 2C-1, 2C-3 |
| **2C-5** Observation et bilans | F16, F17, F19 (bilans générés) | S-130 à S-132 ; **CP-07, CP-14** (**3 + 2**) | **S-247, S-248** (2) | 2C-1 à 2C-4 |
| **2C-6** Projets simultanés | F18 | aucun | **S-249, S-251 à S-254, S-262 à S-266** (10) | 2C-3, 2C-5, **règle R24 validée** |
| **2C-7** Chaîne complète et preuves finales | F20 | rejoue **les 39**, les **13** et **les 38 nouveaux** + **simulations SIM-1 à SIM-4** ; S-206 (le profil ne change jamais un calcul) | aucun nouveau | 2C-1 à 2C-6 |
| **Total** | | **39 scénarios** (S-206 au 2C-7) et **13 cas particuliers** | **38** | |

*Vérification du compte : 10 + 10 + 5 + 10 + 3 + 0 + 1 = **39** scénarios déjà validés ; 1 + 1 + 1 + 8 + 2 = **13** cas particuliers ; 12 + 5 + 6 + 3 + 2 + 10 = **38** nouveaux (S-250 ajouté à 17 h 38 UTC ; S-249 refaite et S-251 à S-254 ajoutés à 18 h 34 UTC ; **S-255 à S-263 ajoutés à 18 h 57 UTC**, dont S-255 à S-259 au lot 2C-1, S-261 au 2C-2, S-260 au 2C-3, S-262 et S-263 au 2C-6 ; **S-264 à S-267 ajoutés le 12 décembre à 09 h 37 UTC**, dont S-267 au 2C-1 et S-264 à S-266 au 2C-6). Après le 2C, le catalogue compterait **96 + 38 = 134** scénarios numérotés.*

### 3.1 Lot 2C-1 — Report, confirmation, déficit, ajustements, origine entre périodes *(le plus risqué : il touche tout)*

- **Pourquoi en premier** : tout le reste (bornes, épargne, bilans) **se pose sur le report**. Si le report est faux, tout l'est.
- **Contenu** : le **report en deux parts** et **par période d'origine** (R-C1), **quand un report est « sûr »** (R-C2, D-C2 ; **seulement le cas « reste déclaré » et le « à jour » du 2B si D-C19 = A**, section 9 septies), l'**ordre de consommation et le déficit qui reste dans le principal** (R-C3, D-C3), le **montant principal** et le **total** (R10.3), la **confirmation du reste** et l'**ajustement** (R10.5), les **trois traitements du déficit** (R10.6), la **liste des causes** (R10.7), l'**équation complète** et la **continuité entre périodes** (R-C6), les **corrections rétroactives avec report** (R-C7), le **report chaîné** après une longue absence (R20.5).
- **Points de modèle à valider AVANT le code** : D-C2, D-C3, D-C4, D-C5 (section 9).
- **Ce que je ne ferai pas** : afficher quoi que ce soit (écrans), choisir à ta place entre les trois traitements du déficit (P5 : rien ne bouge sans toi).
- **Fin du lot** : S-50, S-54, S-90 à S-96, S-207, CP-11 et **S-230 à S-235, S-255 à S-259, S-267** passent **sans changer un chiffre attendu** ; **propriétés de continuité et d'origine** vérifiées sur des milliers de cas ; **défauts volontaires détectés**.

### 3.2 Lot 2C-2 — Fiabilité « certain », bornes, calcul partiel, contrôles

- **Contenu** : le niveau **« certain »** (tout confirmé, quatre catégories complètes, **dépenses à jour**, aucune incohérence ; **et un report « sûr »**), les **bornes « au plus / au moins »** avec leurs **quatre (cinq) conditions**, le **calcul partiel**, le **sens des manques**, la **propagation par le report** (R-C5), la **déclaration qui débloque** une période sans montant (R-C4), les contrôles **K3, K5, K6** s'ils ne sont pas déjà couverts par les refus d'entrée.
- **Règle d'or** (R19.5) : **aucune borne n'est donnée sans que ses conditions soient vraies**, **avec et sans dépenses à jour** ; test sur des milliers de cas.
- **Fin du lot** : S-100 à S-106, S-204, S-205, S-211, CP-13 et **S-236 à S-239, S-261**.

### 3.3 Lot 2C-3 — Épargne

- **Contenu** : **comptes**, **soldes datés**, **deux façons de suivre** (actualisation ou virements, jamais additionnées), **réserves** (étiquettes, jamais d'argent en plus), **variation expliquée / non expliquée**, **économies du mois** (jamais le montant prévu), **apports** (jamais un revenu), **objectifs** et suggestion par période, **K9** et **A2**, **l'identité du compte dans les déplacements** (D-C6), **l'origine à travers un solde** (R-C9), la **proposition anti double comptage apport / revenu** (D-C8, vigilance 4), **le montant de départ facultatif** (R-C17, **information seulement**, **aucun résultat ne change**).
- **Fin du lot** : S-80 à S-84, CP-12 et **S-240 à S-243, S-250, S-260** ; **ta vérification (b), (c), (d)** (section 6).

### 3.4 Lot 2C-4 — Provisions, prévisions, équivalents mensuels

- **Contenu** : **dotation suggérée**, **provision insuffisante** (A7, suggestion en trois chiffres), **somme déjà mise de côté** (R8.12), **généralisation à toutes les fréquences** (D-A5, CP-19 à CP-24), **K7** (charge à la fois provisionnée et non), **prévisions** (liste datée, reste prévisionnel, **aperçu de la période suivante**, R-C11), **équivalents mensuels et coûts annuels** (R-C12).
- **Fin du lot** : S-60 à S-66, S-203, S-208, S-213, CP-15, CP-17, CP-19 à CP-24 et **S-244 à S-246**.

### 3.5 Lot 2C-5 — Observation et bilans

- **Contenu** : **mois d'observation** et **suggestions arrondies à 5 €** (R13), **observation partielle = aucune suggestion**, **cycle complet** (R-C13), **bilan de période**, **bilan annuel par dates réelles**, **deux lectures sans double comptage** (C7), **égalité « somme des périodes = somme par dates »** (R-C14), **bilans générés au retour** (R14.7).
- **R24 est déjà écrite** (R-C15, 11 décembre, 18 h 34 UTC, à ta demande) ; **je te la représenterai avec les points de modèle du lot 2C-6**.
- **Fin du lot** : S-130 à S-132, CP-07, CP-14 et **S-247, S-248**.

### 3.6 Lot 2C-6 — Projets simultanés *(seulement si R24 est validée, D-C13)*

- **Contenu (R24, R-C15)** : **trois sortes d'épargne** (prévue non affectée, déjà réservée à un projet, une partie du reste libre) **qui ne se chevauchent jamais** ; **un même euro n'est affecté qu'à UN projet** ; **jamais la totalité du reste libre proposée** (D-C17) ; **proposition à la clôture de période, jamais appliquée seule** (D-C18) ; **capacité = faits déclarés seulement** ; **ordre = priorité choisie** ; **« informations insuffisantes » plutôt qu'une promesse**.
- **Fin du lot** : **S-249, S-251 à S-254, S-262 à S-266**, **propriétés P-15 à P-17, P-23, P-25**, **défauts volontaires 32 à 39, 49 à 51, 54 à 57**.
- **Si tu préfères repousser** (option B de D-C13), **le temps 2C se termine au lot 2C-5 + 2C-7** et R24 passe à l'étape 4.

### 3.7 Lot 2C-7 — Chaîne complète et preuves finales

- **Contenu** *(même méthode que le 2B-4, vérifications seulement)* : **rejeu de tous les scénarios** (chacun porte son numéro dans le titre d'au moins un test), **chaînes sur plusieurs périodes** (budget → reste libre → épargne → budget, confirmations ajoutées ou qui tombent, corrections rétroactives), **un million de situations** avec **vérificateur indépendant**, **défauts volontaires** (liste en section 3 du document des scénarios), **performance et simulations sur plusieurs années** (D-C15 complétée, section 9 bis), **mise à jour des limites écrites** (le reste libre se reporte, l'épargne a un solde).
- **Aucun code du moteur modifié** si aucun défaut n'est trouvé ; sinon **correction présentée à part**, **tests d'abord**.

---

## 4. Méthode, tests et garde-fous

| Sujet | Ce que je propose |
|---|---|
| **Tests avant programmation** | Obligatoire (ta décision du 9 décembre). Les chiffres des scénarios sont dans le document des scénarios ; ceux marqués « à chiffrer au démarrage du lot » sont **calculés à la main et soumis** avant le code. |
| **Les 928 tests** | **Jamais modifiés.** Tout nouveau comportement est **additif** (nouveaux champs facultatifs, nouveaux fichiers de test). |
| **Anciennes sauvegardes** | Le moteur **n'est pas branché** : aucune sauvegarde n'est touchée. Le **format des nouveaux faits** (confirmations du reste, ajustements, comptes, soldes, objectifs, projets) est **à définir au raccordement** (étape 3), **sans toucher aux anciennes sauvegardes**. |
| **Tests lourds** | **Leçon du lot 2B-2** (un test de plus de 5 secondes a rendu `main` rouge sur le serveur) : **délais explicites** sur chaque test lourd ; le **million de situations** est **lancé à part**, **20 000 par exécution normale** (D-C14). |
| **Un million de situations** | Au lot 2C-7 **et** à la fin de chaque lot qui touche au report ou à l'épargne ; **vérificateur indépendant du moteur** ; résultat écrit dans la fiche. |
| **Défauts volontaires** | **Au moins 25** (liste proposée dans le document des scénarios) : chacun **doit être détecté**. |
| **Estimation du nombre de tests** | **De 400 à 593 tests** ajoutés sur l'ensemble du 2C (le 2B en avait ajouté 310 de plus que les 618 d'avant). **C'est une estimation grossière** : je la corrige à chaque lot. |
| **Données** | **Inventées uniquement** ; `npm run garde-donnees` doit passer. |
| **Performance** | D-C15, **complétée le 11 décembre : simulations sur plusieurs années d'utilisation, gros volume, téléphones moins puissants** (section 9 bis). |

---

## 5. Les six points de vigilance et le temps 2C

**Aucun n'est levé par le temps 2C. Tous restent obligatoires avant tout raccordement.** Ce que le 2C change pour chacun :

| # | Point de vigilance | Effet du temps 2C |
|---|---|---|
| 1 | Double comptage quand le **reçu** diffère fortement du **prévu** (K13 aveugle au-delà de 15 % / 40 %) | **Aucun changement.** La confirmation du reste (R10.5) peut **masquer** un tel écart dans un **ajustement visible** : il reste **visible**, mais le moteur **ne le détecte pas mieux**. |
| 2 | Rattachements incertains **au-delà de 366 jours** | **Aucun changement.** |
| 3 | **Seuils de détection des doublons** à vérifier en saisie réelle | **Aucun changement.** |
| 4 | **Apport d'épargne saisi aussi comme revenu** | **Le moteur ne le voit pas.** Le lot 2C-3 crée l'**apport** comme fait à part ; **je propose** une **détection facultative qui propose sans rattacher** (D-C8). **Même acceptée, la vigilance reste obligatoire.** |
| 5 | **Retrait d'espèces saisi aussi comme dépense** | **Aucun changement.** |
| 6 | **Double comptage** remboursements, bons, avoirs | **Aucun changement** ; les **bilans** (R14, C7) **comptent chaque remboursement une seule fois par lecture**, ce qui sera **prouvé**. |

**Seuils provisoires** (tous à confirmer en essais réels de saisie) : K13/K14 (15 % / 40 %, 366 jours), doublons, confirmations, **plus, si tu les valides : le critère des dépenses exceptionnelles (D-C10) et la détection apport / revenu (D-C8)**. Je les **liste dans un seul tableau** à la fin de chaque lot.

---

## 6. Ta vérification : l'origine des sommes non confirmées entre plusieurs périodes

**Demande du 10 décembre** : au 2C, vérifier la conservation de l'origine des sommes non confirmées **entre plusieurs périodes**, notamment **par le reste libre et l'épargne**. Mes propositions (a) à (e) du cahier (3 tervicies.3) sont **reprises** et **précisées** :

| | À vérifier | Lot | Comment |
|---|---|---|---|
| **(a)** | Un **reste libre reporté** garde l'**origine** de chaque somme, confirmée ou non | **2C-1** | Le report est une **liste d'origines** (période, montant, statut), **recalculée** à chaque calcul, **jamais stockée** (R-C1). Scénarios S-230 à S-233. |
| **(b)** | Une somme non confirmée **versée à l'épargne puis reprise** dans une autre période **garde son origine** et ne devient sûre que par la **confirmation de sa période d'origine** | **2C-3** | Le solde d'un compte **n'efface pas l'origine** (R-C9). Scénario S-240. |
| **(c)** | **Chaînes budget → reste libre → épargne → budget** sur plusieurs périodes : **au centime**, **jamais de déficit masqué**, **aucune opération enregistrée modifiée** | **2C-3, 2C-7** | Vérificateur **indépendant du moteur** (méthode du 2B-4). |
| **(d)** | Une **confirmation ajoutée ou qui tombe** au milieu d'une telle chaîne | **2C-1, 2C-7** | R-C7 ; S-233, S-234. |
| **(e)** | **Un million de situations** avec vérificateur indépendant | **2C-7** | Et un **mini-million** à la fin de 2C-1 et de 2C-3. |

**Invariant central** (déjà vrai au 2B, à prouver **à travers le report et le solde**) : **le total non confirmé ne change jamais par un déplacement, un remboursement ou un passage d'une période à l'autre** ; **confirmer une période d'origine rend sûre exactement sa part, ni plus, ni moins**, **où qu'elle soit**.

---

## 7. Les nouvelles règles à valider (résumé ; détail dans le document des règles)

**Déjà validées (V2.1), non modifiées** : R7, R8 (et D-A5), R10, R13, R14, R18, R19, R20, R21. **Je ne change aucune règle validée.**

**Nouvelles ou précisées (propositions, R-C1 à R-C17)** :

| N° | Sujet | Décision liée |
|---|---|---|
| R-C1 | Le report garde l'**origine de chaque somme** (plusieurs sauts) | D-C2 |
| R-C2 | **Quand un report est « sûr »** (période « certaine » ou reste déclaré) | **D-C2** |
| R-C3 | **Ordre de consommation et déficit** (le sûr d'abord ; **un déficit n'est jamais effacé par du non confirmé** : **corrigée le 11 décembre, 18 h 57 UTC**) | **D-C3** |
| R-C4 | **Période incomplète, provisoire ou « à vérifier »** : ce que devient le mois suivant ; **déclaration qui débloque** | **D-C4, D-C5** |
| R-C5 | **Propagation des bornes** par le report (R19 bis) | D-C4 |
| R-C6 | **Continuité entre périodes** (rien de perdu ni de doublé à la frontière) | — |
| R-C7 | **Corrections rétroactives**, confirmations, **annulations** et ajustements avec report (**précisée le 11 décembre, 18 h 57 UTC**) | — |
| R-C8 | **Épargne** : compte identifié dans les déplacements, soldes, A2, K9 | **D-C6, D-C7** |
| R-C9 | **Origine à travers l'épargne** | — |
| R-C10 | **Provisions généralisées** (les six points de D-A5, mis par écrit) | — |
| R-C11 | **Aperçu de la période suivante** sans report inventé | **D-C12** |
| R-C12 | **Équivalents mensuels et coûts annuels** (R21 bis) | **D-C9** |
| R-C13 | **Observation** : cycle complet, dépenses exceptionnelles (R13 bis) | **D-C10, D-C11** |
| R-C14 | **Bilans** : somme des périodes = somme par dates | — |
| R-C15 | **Projets et épargne** (R24, **ÉCRITE le 11 décembre, 18 h 34 UTC ; mise à jour 18 h 57 UTC ; à valider**) | **D-C13, D-C17 = A, D-C18 = B** |
| R-C16 | **Contrôles manquants** du tableau R19.8 (K3, K5, K6, K7, K9, A2, A7, A8) | — |
| R-C17 | **Montant de départ facultatif** (QC-26) : information seulement, dans aucun calcul | **QC-26 = A (validée le 11 décembre)** |

---

## 8. Difficultés, risques, contradictions et oublis

*Je les écris **sans les adoucir**. **« Gravité »** = ce que ça coûte si on ne le traite pas. Chaque ligne dit ce que je recommande.*

### 8.1 Contradictions ou ambiguïtés entre règles déjà validées

| N° | Ce que j'ai trouvé | Gravité | Ce que je recommande |
|---|---|---|---|
| **C-1** | **Deux sens du mot « confirmé »**. Pour le **report** (R10.2, R10.5), « confirmé » = **tu as déclaré le montant**. Pour une **somme déplacée** (R4.14, M6, lot 2B), « sûr » = **les dépenses de sa période d'origine sont à jour**. **R11.10 relie les deux dans un seul sens** : la confirmation de fin de période (R10.5) **vaut aussi « dépenses à jour »**. **L'inverse n'est écrit nulle part** : « J'ai noté toutes mes dépenses » **seul** rend-il le report sûr ? | **Haute** (c'est le cœur du report) | **D-C2, option A** : un report est **sûr** quand sa période d'origine est **« certaine »** (R19.2) **ou** que son reste a été **déclaré** (R10.5, qui implique « à jour »). Un seul geste suffit côté écran, le montant déclaré reste facultatif. **Précision trouvée en écrivant les règles** : une part du report **venue d'un budget** (somme déplacée, 2B) **garde la règle M6** (sûre dès que les dépenses de sa période d'origine sont à jour), alors qu'une part de **reste libre propre** suit D-C2 : **chaque part porte donc sa nature** en plus de son origine (R-C2). |
| **C-2** | **R10.3 est écrit pour UN seul saut** (« report positif non confirmé »). **La règle d'origine du 2B suit l'argent période par période.** Sur trois périodes ou plus, le texte de R10.3 **ne dit pas** ce qui est confirmé dans un report qui **mélange** une part confirmée (mois 1) et une part non confirmée (mois 2) : **S-231 donne deux résultats différents selon la lecture** (622,32 € ou 322,32 € de montant principal). | **Haute** | **R-C1** : le report est une **liste d'origines**. Le résultat de S-231 est alors **622,32 €** (option A de D-C2). |
| **C-3** | **R19.4** dit seulement qu'un report « **hérite du sens de ces manques** ». C'est **suffisant pour un manque unique**, pas pour : **deux périodes aux manques de sens opposés** ; **une borne + une valeur exacte** ; **une période « à vérifier »**. | **Haute** | **R-C5** (propagation des bornes, **ni plus ni moins que ce que R19.5 justifie**) et **R-C4**. |
| **C-4** | **L'équation de conservation (section 6) est écrite par période.** **Le report relie les périodes** : une période peut être juste et la frontière fausse (argent perdu ou doublé en passant d'une période à l'autre). | **Moyenne** | **R-C6** : **égalité de continuité** (reste libre + budgets restants d'une période = report + cumulés de la suivante), prouvée sur des milliers de cas. |
| **C-5** | **R7 : « l'épargne n'a pas de solde avant le 2C »** et, au 2B, **un déplacement vers l'épargne ne dit pas quel compte** (`{ genre: 'epargne' }`). Avec des comptes, **il faut dire lequel** (et un virement **entre deux comptes** n'est ni une économie ni un revenu). | **Moyenne** | **D-C6 option A** : un champ **facultatif** « compte » (aucune donnée existante ne change). |
| **C-6** | **Textes de R10.4 et R10.6** (« Votre reste libre du mois est négatif… », « − 150,00 € reportés ») **contredisent ta décision du 11 décembre** (jamais « Il vous reste − X »). | **Basse** (écrans, étape 3) | Le **moteur fournit les faits** (principal, report non confirmé, total, « couvert si confirmé ») ; **les mots se construisent ensemble à l'étape 3**. |
| **C-8** | **R-C3 (ma version de 17 h) contre R10.3, R10.4 et ta règle du 11 décembre** : après le sûr, un déficit **consommait du non confirmé**, et **au mois suivant le déficit avait disparu du montant principal** sans confirmation (S-232, mois 4). | **Haute** | **Corrigé** : un déficit au-delà du sûr est une **part négative**, **toujours dans le principal** ; le non confirmé **n'est jamais consommé** (R-C3, S-232 a à d, P-18, P-19). |
| **C-9** | **R-C7 point 4 (ma version de 17 h)** : « une confirmation tardive donne **exactement** l'état de l'heure » : **faux** si un mois postérieur a déjà été confirmé (son ajustement est figé). | **Moyenne** | **Corrigé** : exactement **si aucune période postérieure n'a été confirmée** ; sinon **écart signalé explicite** (R-C7 point 5, S-255). |
| **C-10** | **R10.6 / R12.3 contre « n'invente jamais de l'argent »** : un ajustement « déficit non reporté » **figé** fait **apparaître de l'argent** si le déficit **s'améliore** ensuite (S-234, variante restée « à fixer »). | **Haute** | **Proposition à valider** (R-C7 point 2, S-258) : l'ajustement est **préservé**, **l'excédent devient une part non confirmée à part**. |
| **C-11** | **R12.3 (« le montant confirmé reste ») contre ton choix F-6 du 12 décembre** : si le confirmé alimente encore le montant principal quand les faits ne le soutiennent plus, un montant « confirmé » mais faux est présenté ; si le principal suit les faits, le confirmé semble « changer ». | Moyenne | **Ma lecture (à corriger)** : « reste » = **reste enregistré dans l'historique et ne change jamais** ; **le principal suit les faits quand ils sont plus bas et ne dépasse jamais le confirmé quand ils sont plus hauts** (R-C7 point 3). **À reporter dans `docs/regles-financieres-v2-1.md` après la fusion de la n°18 (D-C16).** |
| **C-7** | **R17.2 (« Comprendre ce montant »)** emploie « **réellement disponible** sur votre compte bancaire » (à la forme négative) ; ta nouvelle phrase du reste libre **n'a pas** « Si une information manque ou est estimée, nous l'indiquons. » | **Basse** | Voir le cahier V1.33, section 3 undetricies.2 (vérification de ta phrase). |
| **C-12** | **Ordre des lots : R-C2 (lot 2C-1) contre le niveau « certain » (lot 2C-2).** R-C2 cas 1 dit « sûr si la période d'origine est **certaine** » ; **le niveau « certain » n'existe pas dans le moteur** (le temps 2A ne le donne jamais) et **il est programmé au 2C-2**, qui **dépend** du 2C-1 (et « certain » suppose « un report sûr »). **Circulaire.** | **Haute** (bloque l'écriture des tests du 2C-1) | **D-C19** (section 9 septies) : recommandation A, le 2C-1 ne programme que le cas « reste déclaré » + le « à jour » du 2B. |
| **C-13** | **Deux erreurs à moi dans les documents du 2C** : **(1) S-264** disait « mois confirmé, déclaré 622,32 € » alors que **le reste libre affiché après les 100,00 € affectés est 522,32 €** : déclarer 622,32 € crée un écart de + 100,00 € et **100,00 € d'argent compté deux fois** ; **(2) R24.11** : sa parenthèse (« reste libre actuel plus les sommes déjà affectées ») **compte comme sûr un euro affecté pris sur du non confirmé** (base 400,00 € au lieu de 300,00 € en cours de période). | **Haute** (double comptage) | **Corrigées** (S-264 mis à jour, variante (d), R24.11 réécrite, défauts 58 et 59, R-C2 point (3)). |
| **C-14** | **R12.3 (V2.1) contre sa propre section 6** : « votre montant confirmé reste » **reporte le confirmé même quand les faits ne le soutiennent plus**, alors que la section 6 et R18.6 disent que **le report est le reste libre de la période précédente** (aucun terme « écart » dans l'équation) : **sur 20 000 chaînes tirées au hasard, la lecture à la lettre casse l'égalité à une frontière dans 12 627**. C'est **C-11** vu du côté de la V2.1. | Moyenne | **Ton choix F-6** (le principal suit les faits, le confirmé reste dans l'historique) **règle la contradiction** ; **à reporter dans `docs/` (D-C16) après la fusion de la n°18** : R12.3 dernière phrase, **R10.2 et R10.5** (« devient report confirmé » vaut **au moment de la déclaration**). |
| **C-15** | **Deux résidus de vocabulaire dans la V2.1 déjà alignée par la n°18** : R18 « **Pourquoi** » (« ce qu'il peut réellement dépenser ») et **R18.5** (« le reste libre (disponible) ») : **contraires à « ne jamais inciter à dépenser »** (aucun calcul n'est touché). | Basse | **À corriger dans la pull request de documents D-C16**, pas dans la n°18 (que je ne touche pas pendant que tu la relis). |

### 8.2 Risques

| N° | Risque | Gravité | Ce que je recommande |
|---|---|---|---|
| **K-1** | **Taille** : environ **deux fois le 2B**, plus des règles à écrire. Un lot trop gros produit des erreurs. | Haute | **7 lots**, une autorisation chacun, **points de modèle avant code** (D-C1). |
| **K-2** | **Propagation sur plusieurs périodes** : une correction ancienne recalcule **toutes les suivantes** avec report, confirmations, ajustements, déplacements, remboursements, épargne. **Combinatoire** élevée. | Haute | **Tout est recalculé à partir des faits** (jamais stocké) ; **vérificateur indépendant** ; **propriété « recalculer depuis zéro = recalculer après correction »**. |
| **K-3** | **Complexité pour l'utilisateur** : « confirmé / non confirmé / certain / probable / borne / calcul partiel ». **Contraire à ton exigence d'accessibilité cognitive si l'écran montre tout.** | Haute | **Le moteur suit tout ; l'écran montre l'essentiel** (un geste « J'ai noté toutes mes dépenses », le montant principal, un détail à la demande). **D-C2 option A est la plus simple à expliquer.** |
| **K-4** | **Tests lourds** et **rouge sur GitHub** (déjà arrivé au 2B-2). | Moyenne | D-C14 : délais explicites, **million lancé à part**. |
| **K-5** | **Règles inventées** (équivalents mensuels, exceptionnel, R24) : le risque est de **fabriquer** un chiffre qui a l'air exact. | Moyenne | Chaque règle nouvelle est **marquée « proposition »** et **validée avant le code** ; **aucun seuil sans le dire provisoire**. |
| **K-6** | **Performance** : recalcul sur de nombreuses périodes, tous les ordres jusqu'à six déplacements par jour. Aucune mesure sur plusieurs périodes. **Exigence du 11 décembre : rester fluide après plusieurs années d'utilisation et avec un gros volume, y compris sur des téléphones moins puissants.** | **Haute** *(relevée le 11 décembre)* | **D-C15 complétée** : **simulations sur plusieurs années**, mesure zéro, mesures finales, **sur ton Samsung** (section 9 bis). |
| **K-7** | **Seuils provisoires qui s'accumulent** (K13/K14, doublons, confirmations, + exceptionnel, + apport / revenu). | Moyenne | **Un tableau unique**, tous **provisoires jusqu'aux essais de saisie réels**. |
| **K-8** | **Dépendances entre lots** (le 2C-2 s'appuie sur le report ; S-213 sur l'épargne). | Moyenne | **Ordre imposé** (section 3) ; S-213 au 2C-4 après le 2C-3. |
| **K-9** | **Format des nouvelles données** (confirmations, ajustements, comptes, soldes, projets) **inconnu de l'étape 1** : au raccordement, **risque pour les anciennes sauvegardes**. | Moyenne | **Hors 2C** : à traiter à l'étape 3, **les anciennes sauvegardes se restaurent à l'identique** (critère déjà écrit, R12.7). |
| **K-10** | **Vigilances 4 et 5** : le moteur ne les voit pas. | Moyenne | **Inchangées** ; écran de l'étape 3 + essais réels. |
| **K-11** | **Incitation involontaire** : une proposition d'épargne trop grosse, trop insistante ou mal formulée pousserait à consacrer tout le reste libre aux projets (**contraire à ta règle du 11 décembre**). | Haute | **R24.5** : plafond choisi par toi, **jamais la totalité**, « Ne rien faire » aussi visible, aucun mot qui pousse, **une seule proposition par période** ; **P-16** ; **défauts 35 et 38**. **Les mots d'écran se construisent ensemble** (étape 3). |

### 8.3 Oublis possibles (absents des documents validés)

| N° | Oubli | Ce que je propose |
|---|---|---|
| **O-1** | **Aucune règle** pour déclarer un reste quand la période est en **calcul partiel** (pas de montant calculé à comparer). | **R-C4** : la déclaration **est permise**, **sans écart ni ajustement**, et **débloque** le mois suivant (D-C4). |
| **O-2** | **Virement entre deux comptes d'épargne** : ni économie, ni apport, ni dépense. | **R-C8**, scénario **S-243**. |
| **O-3** | **Lien entre une « épargne prévue » (règle du 2A, sans compte) et un compte** (R7.3 : « un virement vers un compte qui a un versement prévu »). | Champ **facultatif** « compte » sur la règle d'épargne (**additif**). |
| **O-4** | **« Mettre de côté » en fin de période** (R18.5) : à **quelle date** le déplacement est-il daté ? | **À la date du geste**, jamais rétroactivement et jamais tout seul (P5). |
| **O-5** | **Changement de type de période** (mensuel ↔ paie à paie) **au milieu d'une chaîne de reports**. | **Test de continuité** (K4 existe) ; **R-C6**. |
| **O-6** | **Plusieurs soldes le même jour**, **solde daté dans le futur**, **solde avant le début du suivi**, **fermeture d'un compte**. | **R-C8** : **le dernier saisi gagne et le conflit est signalé** ; jamais refusé. |
| **O-7** | **Objectif atteint, modifié, ou date cible dépassée**. | **R-C8** : « objectif atteint » ; date dépassée : plus de suggestion, **dit**. |
| **O-8** | **Annuler une confirmation** (le geste « Annuler », R12.5 ne parle que de « la dernière opération »). | Une confirmation est **un fait** : **supprimable**, et **tout se recalcule** (**R-C7**). |
| **O-9** | **Arrondi des équivalents mensuels** (annuel ÷ 12). | **D-C9** : exact au centime, « environ ». |
| **O-10** | **Observation en paie à paie** : cycles de **durées inégales** (28 jours, 35 jours). | **R-C13** : la suggestion reste **par période** (comme les budgets, une dotation par période) ; **l'écran dit la durée**. |
| **O-11** | **Contrôles du tableau R19.8 absents du code** : **K3, K5, K6, K7, K9, A2, A7, A8**. K3, K5 et K6 sont **peut-être déjà couverts autrement** (le moteur **refuse** un montant négatif). | **R-C16** : **inventaire au démarrage du lot 2C-2**, présenté avant le code. |
| **O-12** | **Aucun essai en navigateur à ajouter** (moteur non branché) : les **188 essais en navigateur** ne bougent pas. | Rien. |
| **O-13** | **QC-26 (montant de départ facultatif) manquait dans ma première version** alors que le cahier l'inscrit au temps 2C (V1.13, §3 nonies, PO-6). **Tu l'as signalé le 11 décembre.** | **Ajouté** : F21, R-C17, S-250, lot 2C-3 (option A validée). **Relecture du cahier faite : aucun autre oubli trouvé** (section 9 ter.1). |
| **O-14** | **Épargne et projets** (message coupé le 11 décembre) : **trois sortes d'argent d'épargne à ne jamais confondre** ; mes propositions R-C15 (a) et (e) et le scénario S-249 **n'en couvraient que deux**. | **Réglé le 11 décembre à 18 h 34 UTC** : suite reçue, **R24 écrite**, S-249 refaite, S-251 à S-254 (section 9 quater). |
| **O-16** | **Annuler une confirmation** et **confirmer tard hors d'ordre** : O-8 n'avait **aucun scénario ni test** (le texte de R-C7 le disait seulement) ; **l'ajustement d'une confirmation annulée** n'était pas précisé. | **S-255, S-256, P-21, P-22**, défauts 42 et 43 (R-C7 points 4 et 5). |
| **O-17** | **Suspendre, abandonner ou modifier un projet, répartir tes économies existantes** et **les propositions successives** n'étaient pas écrits dans R24 (ton message du 12 décembre) | **R24.11, R24.12, S-264 à S-266, P-23, P-25**, défauts 51 et 55 à 57 |
| **O-15** | **Une quatrième somme que ton message ne nomme pas** : le **solde non réservé d'un compte d'épargne** (S-80 : « libre 2 000,00 € »). Ce n'est ni de l'épargne prévue, ni de l'épargne réservée, ni du reste libre. | **Laissé hors R24** (R24.10 : aucun prélèvement, tu peux l'étiqueter toi-même). **À corriger si tu veux l'inclure.** |

---

## 9. Les 16 décisions : VALIDÉES (« A partout », 11 décembre 2026, 17 h 38 UTC)

***Statut : les 16 décisions sont validées avec la lettre A.*** *(Texte d'origine ci-dessous, conservé.)* **Une seule est complétée : D-C15** (section 9 bis). **Aucune ne vaut autorisation de programmer ni d'ouvrir un lot** (« Je n'autorise pas encore sa programmation » ; les lots restent à autoriser un par un).*

| N° | Question | Options | **Ma recommandation et pourquoi** |
|---|---|---|---|
| **D-C1** | **Découpage** | **A** 7 lots, une autorisation chacun · **B** 5 lots (2C-2 dans 2C-1, 2C-6 retiré) · **C** un seul bloc | **A.** Le 2B s'est bien passé en 4 lots ; le 2C est deux fois plus gros. **C est déconseillé.** |
| **D-C2** | **Quand un report est « sûr »** | **A** période d'origine « certaine » **ou** reste déclaré · **B** reste déclaré seulement (R10.5 à la lettre) · **C** « dépenses à jour » suffit | **A.** Elle **réconcilie** R10.5, R11.10, R19.2 et le 2B ; **un seul geste** côté écran ; le montant déclaré reste **facultatif**. B oblige à déclarer un montant pour rendre sûr un mois ; C ignore que revenus et charges peuvent ne pas être confirmés. |
| **D-C3** | **Ordre de consommation du report** quand une période dépense plus que ses propres revenus | **A** le **sûr d'abord** · **B** le non confirmé d'abord | **A.** C'est **ce que R10.3 fait déjà** (montant principal = propre + report confirmé) et ce que **R4.14 fait pour les budgets** ; **B surestimerait ce qui reste de sûr.** |
| **D-C4** | **Période en calcul partiel ou « à vérifier »** : que devient le mois suivant ? | **A** l'inconnu **se propage** (jamais zéro), **bornes propagées seulement si justifiées**, et **tu peux déclarer** le reste pour débloquer · **B** le mois suivant reste bloqué jusqu'à complétion | **A.** Cohérent avec **R11 (inconnu ≠ zéro)** et R19.9 (rien n'est perdu quand on complète). B bloquerait **tous** les mois suivants. *Compter l'inconnu pour zéro est interdit (R11).* |
| **D-C5** | **Première période partielle ou provisoire** (D-A7, R2.7) | **A** son reste est **reporté comme non confirmé**, avec la mention « suivi commencé le… », **jamais présenté comme un cycle complet** · **B** aucun report depuis elle | **A.** B ferait **disparaître de l'argent** ; A le **garde et le dit**. |
| **D-C6** | **Compte d'épargne dans les déplacements** | **A** champ **facultatif** « compte » (aucune donnée existante ne change) · **B** nouveau type de fait | **A.** **Additif**, ne touche **aucun des 928 tests**. |
| **D-C7** | **Retrait supérieur au solde déclaré** | **A** **avertissement A2**, jamais bloquant · **B** refus | **A.** Même logique que **M7** (un reste libre négatif est permis et exact) ; **le solde déclaré peut être faux**. |
| **D-C8** | **Détecter un apport d'épargne saisi aussi comme revenu** (vigilance 4) | **A** **proposer** un rapprochement (une rentrée qui ressemble à une baisse de solde non expliquée), **jamais rattacher seul**, seuils provisoires · **B** rien dans le moteur | **A**, **à condition de ne pas lever la vigilance** : c'est comme K13 et K15. **Risque** : de fausses alertes, d'où seuils provisoires. |
| **D-C9** | **Équivalents mensuels** | **A** **exact au centime**, dit « **environ** », un montant inconnu est **exclu et signalé** (le total devient « **au moins X** ») · **B** arrondi à l'euro | **A.** **Aucune invention** ; **un total qui exclut un inconnu n'est jamais présenté comme complet.** |
| **D-C10** | **Dépenses « exceptionnelles »** (observation, R13.2) | **A** c'est **toi** qui décides ; l'appli **propose avec un critère visible**, seuil **provisoire** proposé au démarrage du lot 2C-5 · **B** l'appli décide · **C** aucune proposition | **A.** **P8** : le moteur ne décide rien à ta place ; **aucun critère n'a été validé**, je n'en invente pas un en silence. |
| **D-C11** | **« Cycle complet »** (R13) | **A** période **terminée**, **non partielle**, **non provisoire**, dépenses **à jour jusqu'au dernier jour** (en paie à paie : **jusqu'à la paie suivante reçue**) · **B** période terminée seulement | **A.** Cohérent avec **R13.4** (« J'ai noté toutes mes dépenses de cette période ») et avec **CP-14** (aucune suggestion tirée de quelques jours). |
| **D-C12** | **Aperçu de la période suivante** | **A** **sans report** : ses propres flux ; le report est mentionné à part · **B** avec un report estimé | **A.** **B cumulerait des estimations non confirmées** (exigence du 4 décembre : jamais présentées comme disponibles). |
| **D-C13** | **Projets simultanés (R24)** | **A** **écrire la règle** en documents pendant 2C-5, **la programmer au 2C-6 seulement si tu la valides** · **B** la **reporter à l'étape 4** · **C** la programmer sans règle écrite | **A.** **C est interdit par ta méthode** (aucune règle écrite, aucun test). **B est une bonne option** si tu préfères finir le 2C plus vite. |
| **D-C14** | **Tests lourds** | **A** million **lancé à part**, 20 000 en exécution normale, **délais explicites** · **B** tout dans GitHub | **A.** Évite de reproduire le **rouge du 2B-2**. |
| **D-C15** | **Performance** | **A** mesurer **au début et à la fin du 2C** (Node, plusieurs périodes), puis **sur ton Samsung** avec la même page avant le raccordement, **seuil décidé par écrit avec toi** · **B** ne pas mesurer avant l'étape 3 | **A.** Aucune mesure n'existe sur plusieurs périodes ; **la limite de six a montré l'intérêt d'une mesure réelle**. **VALIDÉE, avec ce complément de ta part : « ajouter des simulations portant sur plusieurs années d'utilisation, avec un volume important de données. KOMBIEN doit rester fluide, y compris sur des téléphones moins puissants. »** (section 9 bis) |
| **D-C16** | **Documents du dépôt** | **A** après ta validation, **copier programme, règles et scénarios dans `docs/`** par une pull request de **documents seulement** (comme pour le 2B) · **B** les garder hors dépôt | **A.** `CLAUDE.md` et `docs/` sont la **mémoire du projet**. |

---

## 9 bis. D-C15 complétée : simulations sur plusieurs années d'utilisation *(complément validé le 11 décembre 2026, 17 h 38 UTC ; le contenu ci-dessous est ma proposition d'application)*

**Ta demande** : « ajouter des simulations portant sur plusieurs années d'utilisation, avec un volume important de données. KOMBIEN doit rester fluide, y compris sur des téléphones moins puissants. »

**Pourquoi c'est un vrai risque et pas une formalité.** Le moteur **recalcule tout à partir des faits** et ne stocke aucun résultat (principe validé, R12) ; **une correction ancienne recalcule toutes les périodes suivantes** (R12.2) ; le report, les confirmations, l'origine des sommes non confirmées, les déplacements (jusqu'à six ordres essayés par jour) et l'épargne se **cumulent d'une période à l'autre**. **Le temps de calcul peut donc grandir avec la durée d'utilisation**, pas seulement avec le nombre d'opérations d'une période. **Aujourd'hui, aucune mesure n'existe sur plusieurs années** : ta mesure sur le Samsung ne portait que sur les déplacements d'un seul jour.

**Ce que je propose de simuler** *(jeux de volume : les chiffres sont des **propositions de départ**, à corriger ; données **inventées**, tirées avec une **graine fixe** pour être rejouées à l'identique)* :

| Jeu | Durée | Périodes | Opérations par période (ordre de grandeur) | Total (ordre de grandeur) | Rôle |
| --- | --- | --- | --- | --- | --- |
| **SIM-1** | 1 an | 12 mensuelles | 60 | 720 | Usage normal |
| **SIM-2** | 3 ans | 36 mensuelles | 100 | 3 600 | Usage soutenu |
| **SIM-3** | 5 ans | 130 périodes de deux semaines (paie à paie) | 80 | 10 400 | Périodes courtes et nombreuses |
| **SIM-4** | 10 ans | 120 mensuelles | 200 | 24 000 | Cas extrême, marge de sécurité |

**Chaque jeu contient** : budgets, une douzaine de provisions, charges de toutes périodicités, **déplacements** (des jours à six déplacements et quelques jours à sept, huit, neuf), **remboursements**, **bons d'achat et avoirs**, **trois comptes d'épargne**, **confirmations partielles**, **ajustements**, **plusieurs corrections très anciennes**, des périodes en calcul partiel, un changement de type de période.

**Ce qu'on mesure** *(pire cas et médiane)* : **(1)** le **calcul complet depuis zéro** (ouverture de l'application) ; **(2)** le **recalcul après une correction très ancienne** (le cas le plus coûteux) ; **(3)** l'**ajout d'une dépense dans la période en cours** (le geste le plus fréquent : il doit rester instantané) ; **(4)** une **confirmation ajoutée ou retirée au milieu de la chaîne** ; **(5)** la **mémoire utilisée**.

**Et pas seulement la vitesse : la justesse sur la durée.** Sur chaque jeu, **les propriétés P-1 (continuité), P-2 (origine) et P-14 (nouvelle : aucun centime perdu à aucune des frontières, 120 ou 130 frontières de suite)** sont vérifiées par le **vérificateur indépendant**. *Un calcul rapide mais faux ne sert à rien.*

**Quand et où**
1. **Mesure zéro à la première autorisation de lot** : le moteur actuel (2A et 2B) sur SIM-1 à SIM-4, **avant tout code du 2C**, pour savoir d'où l'on part. *(Si elle est mauvaise, **cela peut changer l'architecture du lot 2C-1** : mieux vaut le savoir avant.)*
2. **À la fin des lots 2C-1 et 2C-3** (report, épargne) : mêmes jeux, **comparés à la mesure zéro** ; **un recul important est signalé et m'arrête avant d'aller plus loin**.
3. **Au lot 2C-7** : mesure finale sur Node, **puis sur ton Samsung**, avec **la même page de mesure étendue aux jeux SIM** (même règle : médiane, **arrêt volontaire à 2,5 s**).
4. **Téléphones moins puissants** : **je n'ai testé qu'un téléphone**, et il est puissant (10 processeurs). **En attendant d'autres appareils**, j'utilise comme **repère prudent** l'émulation « processeur ralenti ×4 » (elle s'est révélée environ **cinq fois plus lente** que ton Samsung). **Limite à dire clairement** : une émulation n'est **pas** un vrai téléphone peu puissant ; **des mesures sur d'autres appareils restent utiles, pas une condition** (déjà écrit, 11 décembre).
5. **Tests lourds** : **délais explicites**, **lancés à part** (D-C14, leçon du 2B-2) ; **une version légère (SIM-1) dans l'exécution normale**, les trois autres lancées à part.

**Seuils** : **je n'invente aucun seuil.** **À décider par écrit avec toi après la mesure zéro** (comme pour la limite de six). **Repères de lecture que je te donnerai avec les mesures** : environ **100 ms** = un geste se ressent comme instantané ; environ **1 s** = une attente perceptible ; **2,5 s** = le seuil d'arrêt déjà utilisé par la page de mesure.

**Si une mesure est mauvaise** *(rien n'est choisi, je te présenterai les options avec les chiffres)* : un **calcul incrémental** (ne recalculer que les périodes touchées, **sans jamais stocker** un statut : une mémoire recalculable, vidée à chaque correction) ; une **limite d'exhaustivité** sur certains calculs (comme les six déplacements) **sans jamais refuser une saisie** ; un calcul **en arrière-plan** côté application (étape 3). **Les 928 tests ne sont jamais modifiés.**

## 9 ter. Deux points ajoutés le 11 décembre 2026 (17 h 38 UTC)

### 9 ter.1 QC-26, le montant de départ facultatif : un oubli de ma première version, corrigé

**Tu as écrit** : « Ce point semble manquer dans le programme du temps 2C. » **Tu as raison** : le cahier l'inscrit depuis la V1.13 (PO-6 et QC-26, « règle à écrire au temps 2C »), et **mon programme du 11 décembre (17 h UTC) ne le contenait pas**. *Je n'ai trouvé cet oubli qu'après ta remarque. **J'ai donc relu les points « temps 2C » du cahier** : **QC-05** (équivalents mensuels), **QC-06** (provisions généralisées), **QC-09** (observation sur un cycle complet) et **QC-12** (projets) sont **couverts** ; **QC-27** (ne jamais inventer ni compter deux fois) est une information **déjà couverte** par les six vigilances ; **QC-28** (premier bilan partiel, R14.5) est **couvert** par F17 et S-235 (j'y ai ajouté la marque « suivi commencé le … » du bilan). **Aucun autre oubli trouvé**, **sans garantie** : le cahier fait plus de 500 Ko.*

**Ta décision** : « Je valide l'option A : le montant de départ est uniquement informatif et n'intervient pas dans les calculs financiers. » **« Sa saisie reste facultative et son absence ne pénalise jamais l'utilisateur. »** **L'option B** (le montant sert de point de départ à l'argent restant à ce jour) **est donc abandonnée**.

**Ce que j'ajoute au programme** : **F21** (fonctionnalité), **R-C17** (règle, document des règles), **S-250** (scénario, document des scénarios), **P-13** (propriété : **les résultats sont identiques avec ou sans montant de départ**), **trois défauts volontaires** de plus (29 à 31), **dans le lot 2C-3** (même nature que le solde déclaré d'un compte d'épargne : **information seulement**). **Aucune décision supplémentaire** n'est demandée.

### 9 ter.2 Projets simultanés et épargne : **ton message est arrivé coupé, puis complet à 18 h 34 UTC**

**Ce que j'ai reçu** : « Il faut impérativement distinguer : **L'épargne déjà prévue et encore non affectée à un projet.** **L'épargne déjà réservée à un projet.** **Le reste libre dont une partie pourrait être consacrée à une épargne supplémentaire.** KOMBIEN doit pouvoir » — **et la copie s'arrête là**, comme celle du 11 décembre à 15 h 36 UTC. **Je ne devine pas la suite et je n'écris aucune règle à partir de ce que j'imagine.**

**Les trois sortes d'argent, avec ce que les règles validées en disent déjà** *(constat, pas une règle nouvelle)* :

| Ce que tu distingues | Ce que les règles disent déjà |
| --- | --- |
| **(i)** L'**épargne prévue**, **non affectée** à un projet | L'**épargne prévue** du temps 2A (versement prévu, **déjà retiré du reste libre** par la formule R10) ; R7.3 (un virement réalise la ligne) |
| **(ii)** L'**épargne réservée** à un projet | R7.4 : une **réserve** est une **étiquette** sur une partie d'un compte, **elle n'ajoute pas d'argent**, jamais additionnée à son compte ; R7.9 (objectif, suggestion) |
| **(iii)** Le **reste libre** dont une **partie** pourrait aller à une **épargne supplémentaire** | R18.5 : en fin de période, **proposer** de mettre de côté, **jamais par défaut** (P5) ; R7.9 |

**Ce que ça change dans MES propositions** *(à revoir, rien n'est adopté)* : **R-C15 (a)** (« capacité d'une période = son reste libre sûr ») et **(e)** (« projets = réserves d'épargne »), ainsi que **S-249** (capacité = 322,32 € de reste libre), **ne couvrent que (ii) et (iii)** ; **(i) n'y figure pas**. **S-249 a donc été refaite** (18 h 34 UTC : voir 9 quater). **Point de vigilance que je note** : **un même euro ne doit jamais être compté dans deux des trois sortes** (c'est exactement ton « distinguer »).

**La suite est arrivée complète à 18 h 34 UTC** (voir 9 quater) : « KOMBIEN doit pouvoir prendre en compte l'épargne prévue non affectée, l'épargne déjà réservée et une partie du reste libre, sans jamais compter deux fois le même euro. L'utilisateur ne doit jamais être incité à consacrer la totalité de son reste libre à ses projets. Les propositions restent facultatives et ne sont jamais appliquées automatiquement. Intégrer ces précisions à R24 et compléter les scénarios correspondants. » **Tu m'as aussi demandé de confirmer la réception intégrale du premier message** : **réponse honnête dans mon message** (points 1 et 2 reçus complets ; point 3 reçu **jusqu'à « KOMBIEN doit pouvoir »**, complété par ta suite).

## 9 quater. R24 écrite (11 décembre 2026, 18 h 34 UTC) : D-C17 = A et D-C18 = B VALIDÉES (18 h 57 UTC)

***Statut (18 h 57 UTC) : tu as validé D-C17 = A et D-C18 = B.*** **D-C17** : la somme gardée libre se fixe **en euros OU en pourcentage, sans valeur par défaut** (tes mots : « Le choix de la somme à conserver doit être possible en euros ou en pourcentage, sans valeur par défaut. »). **D-C18 = B** : proposition **à la clôture** (une seule fois) **et à ta demande** en cours de période, **jamais de lui-même** en cours de période. **R-C15 est mise à jour** (R24.4 et R24.5) ; **S-262 et S-263** les chiffrent. **Précisions que je propose, à valider** : un seul réglage actif (le nouveau remplace l'ancien, l'historique est conservé) ; pourcentage entier de 1 à 99 % ; montant en euros au centime, > 0 ; si la somme gardée atteint ou dépasse le reste libre sûr, aucune proposition. *(Le tableau ci-dessous est le texte d'origine de la question, conservé.)*

**Ce que tu as demandé** : « Intégrer ces précisions à R24 et compléter les scénarios correspondants. » **Fait en documents seulement** : **R-C15 réécrite** (R24.1 à R24.10, document des règles), **S-249 refaite**, **S-251 à S-254**, **P-15 à P-17**, **défauts 32 à 39** (document des scénarios).

**Ce que j'ai choisi de comprendre (à corriger si c'est faux)** : (1) « **jamais deux fois le même euro** » = **trois sortes qui ne se chevauchent pas** + une **conservation** testée (R24.1, P-15) ; (2) « **jamais incité à consacrer la totalité** » = **le moteur ne propose jamais la totalité**, **tu fixes la part gardée libre**, **sans valeur par défaut** (R24.5) ; (3) « **facultatives, jamais appliquées automatiquement** » = **un geste explicite pour chaque affectation**, **une seule proposition par période** (R24.8). **Je n'ai inventé aucun pourcentage.**

**Pourquoi deux décisions** : la phrase « une partie du reste libre » **n'a pas de chiffre** et ne dit pas **quand** proposer. **Ce sont deux choix de fond qui t'appartiennent**. **Je continuais sur la recommandation A en attendant** : tu as répondu **A pour D-C17 et B pour D-C18** ; R-C15 est mise à jour en conséquence.

| N° | Question | Options | **Ma recommandation et pourquoi** |
|---|---|---|---|
| **D-C17** | **Quelle part du reste libre KOMBIEN peut-il proposer à un projet ?** | **A** **tu fixes la part que tu gardes libre** (pourcentage ou montant) ; **tant que tu ne l'as pas fixée, rien n'est proposé** depuis le reste libre ; **0 % refusé** · **B** **une part gardée par défaut**, **dont tu me donnes le chiffre** (je n'en invente aucun) · **C** pas de plafond, avec un simple avertissement | **A.** Elle applique ta phrase **sans inventer de pourcentage**. **C est déconseillée** : la totalité resterait possible comme proposition. |
| **D-C18** | **Quand KOMBIEN propose-t-il ?** | **A** **seulement à la clôture** de la période (R18.5) ; **tu peux affecter toi-même à tout moment** · **B** aussi **à ta demande** en cours de période (un bouton), **toujours sur la base sûre** · **C** aussi **de lui-même** en cours de période | **A.** **Une seule sollicitation par période** (grille : peu de sollicitations, aucune pression). **C est déconseillée.** |

## 9 quinquies. Vérification de R-C1 à R-C7 et de S-232 (demandée le 11 décembre 2026, 18 h 57 UTC)

**Ta demande** : confirmer six exigences et « vérifier particulièrement R-C1 à R-C7 et S-232 ». **Le détail (méthode, tableau exigence par règle, preuves, limites) est dans `docs/temps-2c-verification-rc1-rc7.md`.** En bref :

1. **Défaut sérieux trouvé dans MA version** : **R-C3 et S-232 (mois 4)** laissaient un déficit **disparaître du montant principal au changement de période**, sans confirmation. **Corrigé** (C-8). Mon modèle jetable : **11 610 chaînes sur 20 000** touchées avant, **0** après.
2. **R-C7 précisée** : annulation d'une confirmation (son ajustement part avec elle), **confirmation tardive hors d'ordre** (écart explicite, le mot « exactement » corrigé), **déficit qui s'améliore** (ajustement préservé, **aucun argent créé**), **écart positif** (deux valeurs du montant principal). **Les deux dernières sont des PROPOSITIONS à valider.**
3. **Précisions ailleurs** : R-C2 (un déficit n'a pas de statut ; une déclaration ne change pas l'origine des sommes déjà déplacées), R-C3 (déplacements sortants : M6), R-C4 (première période partielle en déficit), R-C5 (borne « au plus » négative = déficit certain), R-C6 (conservation écrite pour toute la chaîne).
4. **Ajouté** : **S-255 à S-261**, **P-18 à P-22**, **défauts volontaires 40 à 48**.
5. **Ce qui était déjà juste** : R-C1 (liste d'origines), l'égalité de continuité de R-C6, le recalcul de R-C7 point 1 (**périodes antérieures inchangées dans 20 000 chaînes sur 20 000**).

## 9 sexies. Tes réponses du 12 décembre 2026 (09 h 37 UTC) : corrections V1.36 validées dans leur principe, F-5, F-6, R24, principe fondamental

**Ton message, reçu complet** :

> Je valide les corrections financières de la V1.36 dans leur principe, avec les précisions suivantes :
>
> * F-5 : l'écart reste à vérifier et ne devient jamais utilisable sans confirmation explicite.
> * F-6 : privilégier le montant soutenu par les faits, signaler l'écart et conserver le montant précédemment confirmé dans l'historique. Aucune suggestion d'épargne supplémentaire tant que l'écart n'est pas résolu.
> * R24 : validée dans son principe. Les propositions successives doivent tenir compte des affectations déjà acceptées pour éviter tout double comptage.
>
> L'utilisateur reste libre de créer, modifier, suspendre ou abandonner ses projets, de changer ses priorités et de répartir son argent, y compris ses nouvelles rentrées et ses économies existantes.
> KOMBIEN informe des conséquences financières sans bloquer ni culpabiliser.
> Inscrire ce principe fondamental dans le cahier des charges :
> « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. »
> Conserver toutes les exigences précédentes.
> Confirme la réception intégrale. Aucune programmation ni fusion pour le moment.

**Ce que j'ai fait (documents seulement)** : (1) **F-5** : R-C7 point 2 et S-258 ; (2) **F-6** : R-C7 point 3, S-233 (b) et S-257 **refaits**, **S-267 ajouté** (le cas inverse) ; (3) **R24** : **R24.11** (propositions successives, **S-264**), **R24.12** (tu restes libre, **S-265**), **S-266** (aucune suggestion pendant un écart non résolu) ; (4) **P-20 réécrite**, **P-23 à P-25**, **défauts 51 à 57**, **tests 400 à 593**. Les chiffres sont vérifiés par mon modèle jetable (**20 000 chaînes avec corrections après confirmations : conservation, aucun déficit masqué, jamais plus que les faits ni que le confirmé**).

**Mes lectures de tes mots, à corriger si elles sont fausses**

| N° | Ta phrase | Ma lecture |
|---|---|---|
| L1 | « confirmation explicite » | une **nouvelle déclaration de la période concernée** (l'ancienne est conservée) ou un geste nommé « Je confirme ces X € » ; **jamais automatique**, jamais par la confirmation d'une **autre** période |
| L2 | « jamais utilisable » | **jamais dans le montant principal, jamais dans une borne « au moins », jamais base d'une proposition** ; **un déplacement que tu décides toi-même n'est pas bloqué** (ton principe), il est **signalé** et la somme **garde son statut « à vérifier »** |
| L3 | F-5 puis F-6 | **une seule règle, deux sens** : si le confirmé dépasse les faits, **le principal suit les faits** (S-257) ; si les faits dépassent le confirmé, **le principal reste le confirmé et l'excédent est à vérifier** (S-267). Je l'ai déduit de **tes deux précisions réunies** : **dis-moi si tu veux autre chose pour le second sens** |
| L4 | « épargne supplémentaire » | une proposition **tirée du reste libre** ; **l'affectation de l'épargne prévue non affectée** reste possible pendant un écart |
| L5 | « propositions successives » | **une base par période : le reste libre sûr avant toute affectation** ; il te reste toujours au moins ta part gardée (S-264) ; **chaque période repart de son propre reste libre sûr, net des affectations déjà acceptées** (la somme gardée d'une période peut être proposée à la suivante selon ta part) |
| L6 | R12.3 « le montant confirmé reste » | **reste dans l'historique, ne change jamais** ; il **n'alimente plus** le montant principal quand les faits le contredisent (contradiction C-11) |
| L7 | « à vérifier » | **une étiquette sur une somme**, **pas** le signal « période à vérifier » (K8, K11…) : **elle ne bloque ni ne modifie la fiabilité de la période** (à décider au lot 2C-2 si tu veux autrement) |
| L8 | « économies existantes » et « nouvelles rentrées » | **tu les répartis toi-même** (étiquette R7.4, sans plafond, sans blocage) ; **KOMBIEN ne propose rien tiré d'un solde non réservé** (R24.10 inchangé, O-15) : **veux-tu qu'il puisse le proposer, à ta demande ?** (question ouverte, aucune décision demandée maintenant) |

**Ton principe fondamental** : « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. » **Inscrit au cahier V1.37 (2 duodecies).** **J'ai relu les trois documents du 2C** : **aucune règle ne refuse un geste de ta part**. **Les seuls refus sont des validations de saisie déjà validées** (un montant négatif, une date d'effet qui n'est pas un début de période : lot 2B-1) **et le « 0 % » comme réglage des propositions de KOMBIEN** (R24.5 : il ne limite pas tes gestes). **« Conseille » n'est pas « incite »** : **ne jamais inciter à dépenser**, aucun mot qui pousse, aucune pression, **tout reste en vigueur**. **À reporter dans `CLAUDE.md` et `docs/` après la fusion de la n°18** (D-C16), **pas avant**.

## 9 septies. Relecture intégrale de la V2.1 avant le lot 2C-1 (demandée le 12 décembre 2026, 09 h 53 UTC) : D-C19

**Ton message (reçu complet)** :

> Je valide la V1.37 dans son principe. Avant de commencer le lot 2C-1 :
>
> * Relis intégralement les règles financières V2.1 et vérifie leur cohérence avec nos nouvelles décisions.
> * Vérifie particulièrement R-C2, R-C7 et les scénarios S-264 et S-266 : confirmations, fiabilité, conservation des sommes et absence de double comptage.
> * Présente-moi uniquement les véritables contradictions et décisions indispensables au démarrage du lot 2C-1.
> * Présente-moi l'état actuel de la pull request n°18 et les instructions pour la fusionner.
>
> Les détails concernant les projets pourront être finalisés au lot 2C-6.
> Conserver toutes les exigences précédentes. Toujours 0 € de frais supplémentaires.
> Aucune programmation ni fusion sans mon autorisation.

**Résultat** : voir **C-12 à C-15** (section 8.1) et le document `docs/lot-2c-1-points-de-modele.md`. **Une seule décision est indispensable avant le 2C-1 : D-C19.**

| N° | Décision | Options | Ma recommandation |
|---|---|---|---|
| **D-C19** | **Que programme le lot 2C-1 pour « sûr » ?** | **A** le 2C-1 programme **seulement** le cas « **reste déclaré** » (R10.5) et le « à jour » du 2B ; **le cas « période certaine » arrive au 2C-2 avec le niveau « certain »** ; en attendant, **toute part non déclarée est non confirmée** · **B** **avancer le niveau « certain »** (sans les bornes) **dans le 2C-1** : le lot le plus risqué grossit (comptez 20 à 30 tests de plus) · **C** abandonner le cas « période certaine » (= D-C2 option B, déclaré seulement) : **contraire à D-C2 = A que tu as validée** | **A.** C'est **la direction prudente** (jamais plus de sûr qu'on n'en prouve), **aucun chiffre validé ne change** (tous les scénarios du 2C-1 reposent sur une déclaration), et **le lot le plus risqué reste le plus petit possible**. **B** reste possible si tu préfères un seul geste (« J'ai noté toutes mes dépenses ») dès le 2C-1. |

**Mes lectures appliquées par défaut au 2C-1** (L1 à L7 de la section 9 sexies, **plus deux nouvelles**, **à corriger si elles sont fausses**) : **L9** une déclaration porte sur **le reste libre total affiché** (après les affectations déjà faites) ; **L10** une somme déjà déplacée dont l'origine **est** la période déclarée devient sûre par cette déclaration, une somme d'**une autre** période non confirmée reste non confirmée. **L8 (économies existantes) est reportée au lot 2C-6**, comme tu l'as dit.

**Questions du 2C-2 que je ne te pose PAS maintenant** (je les présenterai avec les points de modèle de ce lot) : « période certaine » = **ses propres faits** ou **aussi son report** (recommandation : ses propres faits) ; **si une période est à la fois certaine et déclarée, la déclaration l'emporte** (F-5, le plus prudent).

## 10. Ce que je n'ai pas fait, et les limites de ce programme

- **Rien n'est programmé, aucun test n'est écrit.** Les **chiffres des 38 nouveaux scénarios** viennent d'un **modèle de calcul jetable écrit pour ce document** (hors du dépôt, **pas le moteur**). **Ils prouvent que mes formules sont cohérentes entre elles, pas que le futur moteur les respectera** : c'est le rôle des tests, **écrits avant le code**.
- **La V2.1 a été relue EN ENTIER le 12 décembre 2026** (890 lignes : R1 à R22, sections 6 à 8 ; section 9 septies), **le code des types du moteur le 11 décembre** (je ne l'ai pas relu depuis). Une contradiction qui m'échappe reste possible ; **le premier test d'un lot est de relire ses règles avec toi**.
- **Les nombres de tests (400 à 593)** et la **durée des lots** sont des **estimations** ; **je ne donne pas de dates**.
- **Les textes d'écran** ne sont **pas** traités ici (étape 3, construits ensemble, soumis avant usage).
- **Une inconnue majeure** : **comment tu veux confirmer un mois** dans l'application (un geste, un montant, les deux). **D-C2 en dépend**, et **l'écran ne se décide qu'à l'étape 3**. C'est pourquoi je recommande la règle **la plus souple** (A).

## 11. Comment valider

☐ J'ai lu la **section 0** et la **section 8** (difficultés, contradictions, oublis).
☐ **D-C19 à trancher** (section 9 septies) **avant le lot 2C-1** ; **aucun lot n'est autorisé**.
☑ **16 décisions : « A partout »**, reçues le 11 décembre 2026 à 17 h 38 UTC.
☑ **R24 écrite pendant le 2C** (D-C13 = A), **programmée au 2C-6 seulement si tu la valides**.
☑ **Suite de ton message reçue (18 h 34 UTC) : R24 écrite** (R-C15), S-249 refaite, S-251 à S-254 ajoutés.
☑ **D-C17 = A et D-C18 = B** (18 h 57 UTC) ; ☐ **à valider : le texte de R24, la correction de R-C3 et les précisions de R-C2, R-C4 à R-C7** (section 9 quinquies) ; **rien n'est programmé sans ton autorisation du lot 2C-6**.
☑ **12 décembre 2026, 09 h 37 UTC** : corrections V1.36 **validées dans leur principe**, F-5 et F-6 précisés, **R24 validée dans son principe**, principe fondamental inscrit ; ☐ **à valider : le texte détaillé de R-C3, R-C7, R24.1 à R24.12 et mes lectures L1 à L8** (section 9 sexies).
☐ Je sais que **rien n'est programmé** tant que je n'ai pas **autorisé explicitement le lot 2C-1** (puis chacun des suivants).
