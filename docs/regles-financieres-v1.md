> **Document de référence copié depuis l'étape 0 (4 décembre 2026).** Les règles R1 à R17 et les questions Q1 à Q9 sont validées.
> Les corrections **C1 à C7** (voir [decisions.md](decisions.md)) **priment** sur ce texte ; la version 2 qui les intègre est en préparation.
> Les passages qui parlent d'attente de validation ou de « programme de contrôle non conservé » sont dépassés (C5 : les tests financiers seront conservés dans le dépôt).
> **Libellés d'affichage remplacés le 11 décembre 2026** (décision du propriétaire) : « Il vous reste pour finir le mois » devient « **Il vous reste** » + « jusqu'au [date de fin de la période choisie] » ; « Montant estimé selon vos informations » devient « **Montant estimé d'après vos saisies. Ce n'est pas votre solde bancaire.** » ; « à dépenser librement » est abandonné. **Les occurrences ci-dessous restent écrites comme trace de l'étape 0.** Voir `decisions.md`, les règles V2.1 (R17) et `accessibilite-cognitive-et-formulations.md`.

# KOMBIEN V1 — Étape 0 : document de règles financières

**Statut :** proposition à valider. Aucun code n'a été écrit, aucun dépôt n'a été créé, rien n'a été déployé, aucune dépense n'a été engagée.
**Date :** 4 décembre 2026
**Base :** le cahier des charges V1, l'étude technique complète du 4 décembre 2026, et tes décisions D1 à D14 ainsi que tes points supplémentaires obligatoires.
**Ce que tu dois faire :** relire les règles **R1 à R17**, vérifier les **scénarios chiffrés**, répondre aux **questions Q1 à Q9** (section 8), puis me donner ton accord. Je n'avance pas avant.

---

## Sommaire

0. [Comment lire ce document](#0)
1. [Décisions actualisées D1 à D14](#1)
2. [Vocabulaire](#2)
3. [Les six principes de base](#3)
4. [Les règles détaillées R1 à R17](#4)
5. [L'équation de conservation (contrôle anti-double comptage)](#5)
6. [Catalogue des scénarios chiffrés](#6)
7. [Critères de validation](#7)
8. [Questions restantes Q1 à Q9](#8)
9. [Traçabilité avec le cahier des charges, et confirmation « 0 € »](#9)

---

<a id="0"></a>
## 0. Comment lire ce document

- **Chaque règle** a la même forme : la **règle** en français courant, un **exemple chiffré**, ce que **l'appli affiche**, et ce qu'on **testera**.
- **Chaque scénario** (S-01, S-02…) donne des chiffres de départ et le résultat attendu. **Tous les chiffres ont été recalculés** par un petit programme de contrôle indépendant, écrit uniquement pour cette vérification, **qui n'est pas conservé et ne fait pas partie du projet**. Ce contrôle prouve que **mes formules sont cohérentes entre elles** ; il ne prouve pas qu'elles correspondent à ce que **tu** attends : c'est à toi de le valider.
- **Jeu de départ commun** pour la plupart des scénarios (repris du cahier, §9) :
  - revenus 3 500,00 € ;
  - charges 2 067,68 € ;
  - budgets 910,00 € : courses 500, vêtements 150, carburant 100, achats personnels 60, imprévus 100 ;
  - épargne prévue 200,00 €.
  - **Reste libre de départ : 322,32 €.**
- **Légende :** « L » désigne le reste libre, affiché dans l'appli sous la forme « **Il vous reste pour finir le mois** ».
- **Rien n'est supprimé du cahier.** Quand je propose une interprétation, elle est signalée et soumise à ton accord.

---

<a id="1"></a>
## 1. Décisions actualisées D1 à D14

### 1.1 Ce que tu as décidé, et ce que cela implique

| # | Ta décision | Ce que cela implique concrètement |
|---|---|---|
| **D1** | Organisation GitHub gratuite dédiée au projet ; dépôt au nom neutre « **budget-app** » ; droits conservés sur notre code ; **aucune licence open source permissive** pour notre code ; respect des licences des bibliothèques. | Le dépôt sera public (condition de GitHub Pages gratuit) mais **sans licence de réutilisation** : tous droits réservés. Les licences MIT et Apache-2.0 des bibliothèques exigent de **conserver leurs mentions** : une page « **Licences** » dans l'appli en listera toutes (étapes 1 et 8). Le nom de l'organisation (qui apparaîtra dans l'adresse) reste à choisir (**Q9**). |
| **D2** | Valider les **trois types de périodes**. Tester impérativement les **couples avec salaires variables reçus à des dates différentes**. Permettre d'**estimer un salaire puis de le confirmer sans doublon**. Le **bilan annuel janvier-décembre** doit pouvoir reposer sur les **dates réelles** des opérations. | Règles **R1** et **R2**, scénarios **S-20 à S-27**. **Je modifie ma recommandation de l'étude** (voir 1.2, point A) : un revenu récurrent est rattaché à sa **période d'échéance**, et le bilan annuel utilise les **dates réelles**. |
| **D3** | Garder « **Il vous reste pour finir le mois** », avec « **Montant estimé selon vos informations** » et le lien « **Comprendre ce montant** ». Préciser que ce n'est **ni le solde bancaire ni une garantie de trésorerie immédiate**. | Règle **R17**. Le texte explicatif est rédigé en **R17**. |
| **D4** | Valider ma recommandation sur les remboursements. **Distinguer** les remboursements, les revenus et les promotions. | Règle **R9**, scénarios **S-70 à S-76**. |
| **D5** | **Pas de nouveau pot « À décider ».** L'argent **reste affecté** tant que l'utilisateur ne l'a pas déplacé. Permettre **cumul, épargne et réaffectation libre**. Bien distinguer le **montant cumulé** de la **nouvelle dotation mensuelle**. | Principe **P5**, règles **R4**, **R6** et **R10**, scénarios **S-50 à S-55**. **Le pot « À décider » est retiré** du modèle. |
| **D6** | Valider ma recommandation sur les aides au logement. | Règle **R1** (question « À qui l'aide est-elle versée ? »), scénarios **S-28 et S-29**. |
| **D7** | Valider le laboratoire OCR. **Petit échantillon d'abord**, puis élargissement progressif jusqu'aux 40 tickets. **Seuils définitifs validés après les tests.** Les **articles incertains ne doivent pas fausser les statistiques de prix.** Prévoir **tickets longs, remises, quantités et prix au kilo**. | Règle **R15**, scénarios **S-110 à S-122**. Paliers du laboratoire en **7.3**. |
| **D8** | **Conservation facultative** des photos de tickets. Suppression possible **sans perdre les informations validées.** | Règle **R15** et question **Q5** (réglage par défaut). |
| **D9** | **Sauvegardes chiffrées**, mot de passe avec **avertissement explicite**, **verrou local facultatif** : **ne jamais le présenter comme un chiffrement** des données locales. | Texte d'avertissement en **R16**. |
| **D10** | **Un appareil principal en V1.** Architecture préparée pour une **future synchronisation sécurisée** (en couple, et entre ordinateur et téléphone). **Aucun service payant actuellement.** | **L'import d'ajouts que je proposais est retiré** du périmètre V1. L'architecture garde les identifiants stables, les révisions et l'appareil d'origine (voir étude, section 2.9). |
| **D11** | Visite guidée **facultative, rejouable à tout moment**, avec **présentation des nouveautés** à chaque mise à jour. | Visite en **lecture seule** (rien n'est enregistré). Voir **R16**. |
| **D12** | Valider : **mode démonstration totalement isolé**, **export CSV facultatif** avec avertissement de confidentialité, **corbeille**, **annulation des erreurs**, **modèles de dépenses habituelles**. **Reporter** le recalage sur le solde bancaire. | Règle **R16** (espaces isolés), **R12** (corbeille et annulation). Le recalage sur le solde bancaire est **reporté après la V1**. |
| **D13** | Architecture prévue pour une **future commercialisation gratuite et Premium**, **sans décider** quelles fonctions seront payantes. **Aucun** paiement, abonnement ou mur payant en V1. | Le registre « droits d'accès » existe, **tout est gratuit**, aucun code de paiement. |
| **D14** | **Tests locaux** sur de vrais tickets. Transmission éventuelle de tickets **anonymisés avec ton accord**. **Jamais de données réelles dans GitHub.** | Protocole en **7.3**. |

### 1.2 Ce qui change par rapport à mon étude (à valider)

| | Étude du 4 décembre | Ce document | Pourquoi |
|---|---|---|---|
| **A** | Un revenu appartenait à la période qui contient sa **date de réception**. | Un revenu **récurrent** appartient à la **période pour laquelle il a été préparé** (sa **période d'échéance**). Sa **date réelle** sert au **bilan annuel**, pas à changer de période. | Avec les dates de réception, un salaire reçu avec quelques jours d'avance ou de retard peut compter **deux fois** dans une période et **zéro fois** dans la suivante (voir **S-23**). Avec la période d'échéance, **un salaire = une ligne par période**, donc **jamais de double paie**. |
| **B** | Bilan annuel : année du **début** de la période. | Bilan annuel : **dates réelles** des opérations (1er janvier au 31 décembre). | Ta décision D2. |
| **C** | Sommes inutilisées : quatre choix dont un pot « À décider ». | **Pas de pot.** L'argent **reste là où il est** jusqu'à ce que tu le déplaces. | Ta décision D5. |
| **D** | Fin de crédit : l'appli proposait trois affectations ou « décider plus tard ». | La mensualité libérée **retourne automatiquement dans le reste libre**, **sans décision obligatoire**. L'affectation à l'épargne reste une **suggestion facultative**, jamais bloquante. | Ton point supplémentaire. Compatible avec le cahier (§10 : « ou décider plus tard »). |
| **E** | Scénario 5 de l'étude : « 450 € disponibles le 4e mois ». | **450 € est le montant cumulé à la fin du 3e mois.** Au 4e mois : **150 € de nouvelle dotation + 450 € cumulés = 600 € disponibles.** | Précision de vocabulaire que tu demandes en D5. Le cahier (§6) parle bien de 450 € après trois mois. |
| **F** | Import d'ajouts du second téléphone (option B de D10). | **Retiré** du périmètre V1. | Ta décision D10. |
| **G** | Rappel : le déficit d'une période n'était pas détaillé. | Règle **R10** : le déficit est **reporté**, jamais effacé en silence, avec trois façons de le traiter. | Ton point supplémentaire sur le report des déficits. |

### 1.3 Tes points supplémentaires obligatoires : où ils sont traités

| Point supplémentaire | Règles | Scénarios |
|---|---|---|
| Transferts entre reste disponible, budgets, réserves et épargne | **R6**, **R7** | S-40 à S-49, S-80 à S-84 |
| Mensualité de crédit terminée : libère le montant **sans décision obligatoire** | **R3** | S-30 à S-33 |
| Report des **déficits** et des **sommes inutilisées** | **R4**, **R10**, principe **P5** | S-50 à S-55 |
| Provisions annuelles, **sans double comptabilisation** | **R8** | S-60 à S-66 |
| **Corrections rétroactives** | **R12** | S-90 à S-96 |
| **Donnée manquante ≠ zéro** | principe **P4**, **R11** | S-100 à S-106 |
| **Inflation personnelle** quand des articles ne sont plus achetés ou ne sont pas reconnus | **R15** | S-110 à S-114 |
| **Ne jamais mélanger** démonstration, test et données personnelles | **R16** | critères en **7.2** |
| **Identité visuelle** | **R17** | critères en **7.2** |
| **Préserver toutes les exigences** du cahier | **9.1** | – |
| **0 € de frais** | **9.2** | – |

---

<a id="2"></a>
## 2. Vocabulaire

| Mot dans l'appli | Ce que cela veut dire |
|---|---|
| **Il vous reste pour finir le mois** (le « reste libre », noté L) | Ce qui reste **à dépenser librement** une fois retirés vos charges, vos budgets réservés et votre épargne prévue. **Une estimation, pas votre solde de banque.** |
| **Période** | La durée suivie : un mois civil, ou de votre jour choisi au même jour du mois suivant, ou d'une paie à la suivante. |
| **Échéance** | Une date prévue pour un revenu ou une charge. **Un revenu ou une charge récurrente a une ligne par période.** |
| **Ligne** | Un revenu ou une charge. Elle passe de **« prévu » à « reçu » (ou « payé »)** sans être jamais comptée deux fois. |
| **Mes budgets** | Les sommes que vous mettez de côté pour vivre : courses, vêtements, carburant… |
| **Dotation du mois** | La **nouvelle** somme que vous donnez à un budget **ce mois-ci**. |
| **Cumulé** | Ce qui **reste des mois précédents** dans ce budget. |
| **Disponible** | **Dotation du mois + cumulé** (± les sommes déplacées). |
| **Dépassement** | La part d'une dépense qui **excède** ce qui est disponible dans le budget. Elle réduit le reste libre. |
| **Déplacer de l'argent** | Passer une somme d'un endroit à un autre (reste libre, budget, épargne). **Ce n'est jamais une dépense ni un revenu.** |
| **Compte d'épargne** | L'endroit où l'argent est réellement placé (livret…), suivi par **soldes datés**. Aucun numéro de compte demandé. |
| **Réserve (projet)** | Une **étiquette** sur une partie d'un compte d'épargne (vacances, voiture…). **Elle n'ajoute pas d'argent** : elle dit à quoi sert une partie du solde. |
| **Apport d'épargne** | De l'argent **pris sur l'épargne** pour financer le mois. **Ce n'est pas un revenu.** |
| **Remboursement** | Une somme qui **corrige une dépense** (retour d'un achat, mutuelle, ami qui rembourse sa part). **Ce n'est pas un revenu.** |
| **Promotion** | Une **baisse de prix sur le ticket**. Ce n'est ni un remboursement ni un revenu. |
| **Provision** | Une mise de côté **mensuelle** pour une charge annuelle (assurance). C'est un **budget** qui se remplit chaque mois. |
| **Reçu / Attendu / Estimé / Inconnu** | **Reçu** : confirmé. **Attendu** : prévu, pas encore là. **Estimé** : vous avez donné un montant approximatif. **Inconnu** : vous ne savez pas, l'appli **ne le remplace jamais par 0**. |
| **Espace** | Un « coffre » de données **totalement séparé** : **Mon budget** (réel), **Démonstration**, **Test**. |

---

<a id="3"></a>
## 3. Les six principes de base

**P1 — Un centime, un seul seau.** L'argent d'une période se répartit exactement entre des « seaux » : charges, dépenses, budgets restants, épargne, reste libre. **Aucun centime n'est dans deux seaux à la fois, aucun n'est perdu.** L'appli le vérifie automatiquement (section 5).

**P2 — Une ligne, deux états.** Un salaire ou une charge **prévue** devient **réelle sur la même ligne**. On ne compte **jamais** le prévu **et** le réel.

**P3 — Centimes entiers, arrondis définis.** Aucun calcul d'argent en nombres décimaux. Quand une somme doit être répartie, on répartit **au plus grand reste** : la somme des parts est **exactement** le total (exemple : 2,00 € répartis en 1,41 + 0,32 + 0,27).

**P4 — Inconnu ≠ zéro.** Un montant, une date ou un solde **inconnu** n'est **jamais** remplacé par 0. L'appli le signale, le calcule **à part**, et dit ce qui manque.

**P5 — L'argent reste là où il est.** Tant que **vous** ne le déplacez pas, une somme reste dans son budget, son compte ou son reste libre. **Rien n'est déplacé automatiquement** (ni vers l'épargne, ni vers un autre budget). *(Ta décision D5.)*

**P6 — Un événement, une seule fois.** Un ticket ne crée **qu'une** dépense. Un remboursement ne crée **qu'une** correction. Une provision et son échéance ne se comptent **qu'une** fois. Un virement vers l'épargne prévu **ne se compte pas deux fois** quand il a lieu.

---

<a id="4"></a>
## 4. Les règles détaillées

### R1 — Revenus, échéances et salaires variables *(D2, D6)*

**Règle**
1. **Chaque revenu récurrent a une ligne par période** (un salaire par période). C'est ce qui empêche la double paie.
2. La ligne est **préparée avec une valeur habituelle** (par exemple 1 900,00 €), marquée **« estimé »**. Quand l'argent arrive, vous **confirmez sur la même ligne** : le montant réel remplace l'estimation, **sans doublon**. L'historique garde « estimé 1 900,00 € → reçu 1 874,50 € ».
3. Vous saisissez la **date réelle** de réception. Elle sert au **bilan annuel**. **Elle ne change pas la période de la ligne**, sauf si vous le demandez (« Rattacher à la date réelle »).
4. **Reçu en plusieurs fois** (acompte puis solde) : la ligne garde la **somme des versements** ; tant que vous ne dites pas « c'est complet », l'appli compte **ce qui est reçu + le reste estimé**.
5. **Montant inconnu** : la ligne existe, mais **sans montant** ; elle n'est pas comptée à 0 (voir **R11**).
6. **Reçu en avance** : un versement qui arrive **avant l'ouverture de sa période** (en « paie à paie ») est **mis en attente** et rattaché à la période suivante dès son ouverture. **Il n'augmente pas le reste libre de la période en cours.**
7. **Revenus ponctuels** (prime, remboursement d'impôt, pension exceptionnelle) : rattachés à la période qui contient leur **date réelle**.
8. **Plusieurs personnes** : chaque personne a **ses propres lignes**, avec ses propres dates. Le total est la **somme des lignes** ; chacun garde son historique.
9. **Aides** (CAF, AAH, APL, RSA, prime d'activité…) : des revenus comme les autres, groupés ou détaillés au choix.
10. **Aide au logement — question posée** : « À qui votre aide au logement est-elle versée ? »
    - **Versée à vous** : on saisit le **loyer complet** en charge et l'aide en **revenu**.
    - **Versée directement au propriétaire** : on saisit **uniquement le loyer qui reste à votre charge** ; l'aide est **affichée à titre informatif**, **pas comptée en revenu** (sinon on la compterait deux fois).

**Exemple (couple, S-24)** : le salaire estimé de Alice est 1 900,00 €. Elle reçoit 1 874,50 € le 26 janvier. La ligne passe de « estimé » à « reçu » : le reste libre baisse de **25,50 €**, il n'y a **toujours qu'un salaire**.

**L'appli affiche** : « Estimé » ou « Reçu le 26 janvier », jamais deux lignes pour le même salaire.

**On testera** : S-20 à S-29.

---

### R2 — Les trois types de périodes *(D2)*

**Règle**
1. **Trois types**, un seul actif à la fois :
   - **Mois civil** : du 1er inclus au 1er du mois suivant exclu.
   - **Jour choisi** : par exemple du 26 inclus au 26 suivant exclu.
   - **De paie à paie** : la période **commence à la réception du revenu principal** et **finit à la réception suivante**.
2. **Bornes** : début **inclus**, fin **exclue**. **Aucun chevauchement, aucun trou.** Un même jour n'appartient qu'à une période.
3. **Mois courts** : un jour choisi 29, 30 ou 31 devient le **dernier jour du mois** quand il n'existe pas (31 → 28 février 2027, 29 février 2028, 30 avril).
4. **Paie à paie** :
   - le **revenu principal** est choisi par vous (par défaut le plus élevé) ;
   - la période reste **ouverte** jusqu'à ce que vous saisissiez la réception du revenu principal ;
   - **avant cela**, l'appli prévoit la même durée que la période précédente ;
   - au-delà de **45 jours**, elle signale « période inhabituellement longue » sans rien bloquer.
5. **Quelle période pour quoi ?**
   - **Revenu récurrent** : sa **période d'échéance** (voir **R1**).
   - **Charge mensuelle** : **une ligne par période**, quelle que soit la longueur de la période.
   - **Charge trimestrielle ou annuelle** : la période qui contient sa **date d'échéance**.
   - **Dépense, remboursement, revenu ponctuel** : la période qui contient leur **date réelle**.
6. **Changer de type de période** : s'applique à partir de la **prochaine** période. **Les périodes passées gardent leurs bornes** et leur historique.
7. **Comparer des périodes de longueurs différentes** : en **euros par jour**, avec la durée affichée.
8. **Le nouveau mois ne bloque jamais** si le précédent n'est pas complet.

**Bilan annuel (janvier à décembre)** : voir **R14**. Il repose sur les **dates réelles** des opérations, **indépendamment des périodes**.

**On testera** : S-20 à S-27 (couples, trois types de périodes, mois courts).

---

### R3 — Charges, crédits et mensualités terminées

**Règle**
1. Une charge a un **montant** (ou « inconnu »), une **fréquence** (mensuelle, trimestrielle, annuelle, personnalisée) et une **date habituelle** si connue.
2. **Changer un montant** : « **ce mois uniquement** » ou « **ce mois et les suivants** ». **L'ancien montant n'est jamais effacé** : l'historique garde « 90,00 € jusqu'en février, 96,00 € à partir de mars ».
3. **Une charge prévue puis payée = une seule ligne** (P2).
4. **Crédit** : mensualité, fréquence, **date de dernière échéance si connue**.
5. **Mensualité terminée** (ton point supplémentaire) :
   - après la **dernière échéance**, la charge **s'arrête toute seule** ;
   - **le montant libéré retourne automatiquement dans le reste libre**, **sans aucune décision à prendre** ;
   - l'appli peut afficher **une seule fois** un message facultatif : « Votre crédit voiture est terminé : 250,00 € par mois sont désormais disponibles. Vous pouvez en mettre une partie de côté. » **Ce message n'est pas bloquant et ne se répète pas.**
   - si la **date de dernière échéance est inconnue**, la charge continue jusqu'à ce que vous la terminiez vous-même ;
   - si elle est connue, un **rappel** est proposé avant la fin (cahier §13).
6. **Charges annuelles** : deux façons, **jamais les deux à la fois** :
   - **sans provision** : la charge compte **dans la période de son échéance** (une « bosse ») ;
   - **avec provision** : voir **R8**.

**Exemple (S-30)** : crédit de 250,00 € par mois, dernière échéance en janvier. En février, les charges passent de 2 067,68 € à 1 817,68 € et **le reste libre passe de 322,32 € à 572,32 €**, sans rien faire. Sur 12 mois, 250 × 12 = **3 000,00 €** libérés.

**On testera** : S-30 à S-33.

---

### R4 — Budgets : dotation, cumulé, disponible, dépassement *(D5)*

**Règle**
1. Un budget regroupe **une ou plusieurs catégories**. Une dépense compte dans **le budget de sa catégorie** ; une catégorie **sans budget** est « **hors budget** ».
2. Chaque mois, un budget a :
   - une **dotation du mois** (la nouvelle somme, prélevée sur le reste libre) ;
   - un **cumulé** (ce qui reste des mois précédents) ;
   - un **disponible = dotation du mois + cumulé** (± sommes déplacées) ;
   - un **dépensé** ;
   - un **restant = disponible − dépensé**, jamais négatif.
3. **Par défaut, le restant reste dans le budget** (il devient le **cumulé** du mois suivant). **Rien ne retourne automatiquement dans le reste libre**, rien ne part vers l'épargne (P5). Vous pouvez à tout moment **déplacer** une somme (**R6**).
4. **Seule la dotation du mois** diminue le reste libre. **Le cumulé ne le diminue pas une seconde fois** (c'est de l'argent déjà réservé).
5. **Dépassement** : si le dépensé dépasse le disponible, **seule la part qui dépasse** diminue le reste libre. Vous pouvez **déplacer une somme** vers ce budget pour la couvrir (**R6**).
6. **Une dépense dans un budget ne diminue pas le reste libre** : elle consomme le budget.
7. **Changer une dotation** : « ce mois uniquement » ou « ce mois et les suivants ». Une dotation à 0 **n'efface pas le cumulé**.
8. **Archiver** un budget : les sommes restantes **restent affectées à ce budget archivé** (consultable) tant que vous ne les déplacez pas. L'appli vous le rappelle **sans bloquer**.

**Affichage d'une carte de budget** (exemple vêtements, 4e mois) :

> **Vêtements** — Dotation du mois : 150,00 € · **Cumulé des mois précédents : 450,00 €** · **Disponible : 600,00 €** · Dépensé : 400,00 € · **Restant : 200,00 €**

**Exemple (S-51)** : 150 € par mois, rien dépensé pendant 3 mois → **cumulé de 450,00 € à la fin du 3e mois** (le chiffre du cahier). Au 4e mois : **150,00 € + 450,00 € = 600,00 € disponibles**. Un achat de 400,00 € laisse **200,00 €** de restant ; le reste libre **ne bouge pas**.

**On testera** : S-01 à S-05, S-50 à S-53.

---

### R5 — Dépenses, ventilation, tickets et doublons

**Règle**
1. Une dépense a : **montant**, **catégorie**, **date** (par défaut aujourd'hui), nom facultatif, moyen de paiement facultatif, nature **habituelle ou exceptionnelle**.
2. **Ventilation** : une dépense peut être **répartie entre plusieurs catégories** ; **la somme des parts est exactement le total** ; **la dépense n'est comptée qu'une fois**.
3. **Un ticket crée une seule dépense** (P6). Les lignes du ticket **détaillent** cette dépense, elles ne s'y ajoutent pas.
4. **Doublon probable** (même magasin, même date, même total, ou même ticket déjà scanné) : l'appli demande « **Cette dépense existe peut-être déjà** » avant d'enregistrer. Elle vaut aussi **entre une saisie manuelle et un ticket**.
5. **Habituelle ou exceptionnelle** : l'appli peut le **suggérer** ; **vous corrigez** quand vous voulez. Une dépense exceptionnelle est écartée des **suggestions de budgets** (**R13**), pas du reste libre.
6. Une dépense datée dans une **période déjà passée** déclenche une **correction rétroactive** (**R12**).

**Exemple (S-120)** : ticket de 92,50 € ventilé 65,00 € alimentation + 15,00 € vêtements + 12,50 € animaux. **92,50 €** sont déduits **une seule fois** (65 + 15 + 12,50 = 92,50).

---

### R6 — Déplacer de l'argent : transferts entre reste libre, budgets, épargne *(point supplémentaire)*

**Règle** : un déplacement **n'est jamais une dépense ni un revenu**. Le moteur déduit son effet d'après la **source** et la **destination**.

| De → vers | Effet sur le reste libre | Effet ailleurs |
|---|---|---|
| **Reste libre → budget** | **− la somme** | le **disponible** du budget **+** la somme |
| **Budget → reste libre** | **+ la somme** | le disponible du budget **−** la somme (**maximum : son restant**) |
| **Budget → autre budget** | **inchangé** | l'un **−**, l'autre **+** |
| **Reste libre → épargne** | **− la somme**, **sauf** si elle **réalise** un virement déjà prévu (voir **R7**) | le solde du compte d'épargne **+** |
| **Épargne → reste libre** | **+ la somme** (c'est un **apport d'épargne**, **pas un revenu**) | le solde du compte **−** |
| **Budget → épargne** | **inchangé** | disponible du budget **−**, solde du compte **+** |
| **Épargne → budget** | **inchangé** | solde du compte **−**, disponible du budget **+** |
| **Compte d'épargne → autre compte d'épargne** | **inchangé** | **total de l'épargne inchangé** |
| **Retrait d'espèces** | **inchangé** | **aucune dépense créée** ; les achats en espèces sont saisis comme n'importe quelle dépense |

**Limites** : on ne déplace pas hors d'un budget **plus que son restant** ; on ne déplace pas hors d'un compte plus que son solde déclaré (l'appli prévient, sans bloquer).

**Exemples (jeu de départ, scénarios S-40 à S-49).**

| Déplacement | Reste libre | Autre effet |
|---|---|---|
| Départ | 322,32 € | – |
| 50 € du reste libre vers courses | **272,32 €** | courses disponible : **550,00 €** |
| 40 € de courses vers le reste libre | **362,32 €** | courses disponible : **460,00 €** |
| 30 € de courses vers vêtements | **322,32 €** | courses **470,00 €**, vêtements **180,00 €** |
| 100 € du reste libre vers l'épargne (non prévu) | **222,32 €** | épargne **+ 100,00 €** |
| 100 € de l'épargne vers le reste libre | **422,32 €** | épargne **− 100,00 €**, **revenus inchangés** |
| 100 € du budget imprévus vers l'épargne | **322,32 €** | imprévus **0,00 €** |
| 80 € de l'épargne vers courses | **322,32 €** | courses **580,00 €** |

---

### R7 — Épargne, comptes, réserves *(D12)*

**Règle**
1. **Compte d'épargne** : un intitulé, un **solde de départ daté**, ensuite des **soldes datés**. **Aucun numéro de compte, aucune banque obligatoire.**
2. **Deux façons de suivre**, au choix, **sans jamais les additionner** :
   - **par actualisation périodique** du solde ;
   - **par virements** saisis (facultatif).
3. **Épargne prévue puis réalisée = une seule ligne** (P2). Quand un virement a lieu vers un compte pour lequel un **versement prévu** existe dans la période, il **réalise ce versement prévu** : **le reste libre ne bouge pas** (il avait déjà été réduit par l'épargne prévue). Si le virement **dépasse** le prévu, **seul l'excédent** réduit le reste libre.
4. **Réserve (projet)** : une **étiquette** sur une partie d'un compte. **Elle n'ajoute pas d'argent** : le solde du compte contient déjà la réserve. L'appli n'additionne **jamais** une réserve et son compte support.
5. **Variation d'un solde** entre deux dates :
   - **expliquée** par les virements saisis, ou
   - **non expliquée** (intérêts, virements non saisis…) : l'appli affiche « **Variation non expliquée : 50,00 €** » **sans l'inventer comme économie**.
6. **Distinctions** : **argent mis de côté** (virements), **argent réservé** (étiquettes), **évolution des soldes**, **épargne nette** (revenus reçus − dépenses). **Une hausse de compte n'est pas forcément une économie réelle.**
7. **Apport d'épargne** : de l'argent pris sur l'épargne **ne compte jamais comme revenu** ; il apparaît à part dans les bilans.
8. **Soldes manquants** : sans solde à une date, **la variation est « inconnue »**, jamais 0 (**R11**).

**Exemples (S-80 à S-84).**
- **Livret** avec **3 200,00 €**, dont **700,00 €** réservés « vacances » et **500,00 €** réservés « voiture » : **épargne totale 3 200,00 €** ; **réservé 1 200,00 €** ; **libre 2 000,00 €**. **Pas 4 400,00 €.**
- Virement prévu **200,00 €** réalisé : le reste libre reste à **322,32 €** (et **non 122,32 €**, ce qu'on obtiendrait en comptant deux fois).
- Virement de **250,00 €** pour un prévu de 200,00 € : l'excédent de **50,00 €** réduit le reste libre à **272,32 €**.
- Solde de **1 000,00 €** au 1er janvier, **2 virements de 200,00 €** saisis, solde déclaré **1 400,00 €** : **variation expliquée de 400,00 €**. Si le solde déclaré est **1 450,00 €** : **50,00 € non expliqués**.

---

### R8 — Provisions pour charges annuelles *(point supplémentaire)*

**Règle**
1. Une **provision** est un **budget** dont la dotation est **mensuelle**, avec **cumul forcé** jusqu'au paiement.
2. Une charge annuelle est **soit** provisionnée, **soit** non provisionnée (**R3**), **jamais les deux**. Quand une provision est liée à une charge annuelle, **cette charge n'est plus comptée dans les charges du mois d'échéance** : elle est **payée par la provision**.
3. **Dotation mensuelle** : suggérée = **montant ÷ nombre de mois restants**, répartie **au plus grand reste** (**P3**). Vous pouvez la modifier.
4. **Au paiement**, la dépense **consomme la provision** : **le reste libre ne bouge pas**. Si le paiement **dépasse** la provision, **seul l'excédent** est un dépassement (**R4**).
5. **Paiement plus tôt ou plus tard** que prévu : même mécanisme ; **les dotations restantes s'arrêtent** une fois la charge payée ; **un reliquat éventuel reste dans la provision** (cumul) jusqu'à ce que vous le déplaciez.
6. **Annuler une provision** : l'argent **reste affecté** ; vous le déplacez **vous-même** (**P5**).
7. La **date réelle de paiement** est conservée (bilan annuel par dates réelles).

**Exemples (S-60 à S-66).**
- **Assurance de 600,00 €** due en décembre, **50,00 € par mois** de janvier à décembre. Chaque mois, le reste libre est de **272,32 €** (322,32 − 50). **En décembre**, le paiement de 600,00 € **consomme la provision** : reste libre **inchangé, 272,32 €**. *Sur l'année : 600,00 € au total, pas 1 200,00 €* (la double comptabilisation donnerait 12 × 50 + 600).
- **Sans provision** : décembre devient **322,32 − 600,00 = − 277,68 €**.
- **Payée 630,00 €** : dépassement de **30,00 €** ; reste libre de décembre **242,32 €**.
- **Provision commencée en avril** (9 mois, avril à décembre) : **66,67 € × 6 + 66,66 € × 3 = 600,00 €**.
- **Payée en octobre** (7 dotations) : provision de **466,68 €**, **dépassement de 133,32 €** ; **les dotations de novembre et décembre s'arrêtent**.

---

### R9 — Remboursements, revenus et promotions *(D4)*

**Règle**
1. **Trois choses différentes** :
   - un **remboursement** corrige une **dépense** ;
   - un **revenu** est de l'argent nouveau (salaire, aide, prime) ;
   - une **promotion** est une baisse de prix **sur le ticket**.
2. **Un remboursement n'est jamais un revenu** : il n'apparaît **pas** dans les revenus ni dans le bilan des revenus.
3. **Un remboursement est lié à la dépense d'origine** (retour d'un achat, remboursement de mutuelle, ami qui rembourse sa part).
4. **Même période que la dépense** : le remboursement **réduit la dépense** (donc le budget).
5. **Période différente** : le remboursement est enregistré **à sa date de réception** comme **dépense négative hors budget**, et **le lien garde le coût net** de l'achat d'origine pour les analyses. **La période d'origine n'est pas modifiée.**
6. **Remboursement sans dépense d'origine** : accepté, **signalé** « dépense d'origine non retrouvée ».
7. **Promotion** : la dépense est **le prix réellement payé** ; le **prix habituel** est conservé pour l'analyse des prix. **Une promotion n'est jamais enregistrée comme remboursement ni comme revenu.**
8. **Remboursement plus grand que la dépense** : l'appli **prévient**.

**Exemples (S-70 à S-76).**
- Chaussures **80,00 €** (budget vêtements), retournées dans le **même mois** : dépensé net **0,00 €**, reste libre **322,32 €**.
- Même remboursement reçu **le mois suivant** : **+ 80,00 €** au reste libre de ce mois (**402,32 €**), **revenus inchangés**.
- Pharmacie **40,00 €** (hors budget), mutuelle **25,00 €** : coût net **15,00 €**, reste libre **307,32 €**, **revenus inchangés**.
- Yaourts **4,00 €** avec promotion de **1,00 €** : dépense **3,00 €**, **aucune ligne de remboursement**.

---

### R10 — Reste libre, report des sommes et des déficits *(D5, point supplémentaire)*

**Formule** (affichée dans « Comprendre ce montant ») :

> **Reste libre = revenus − charges − dotations des budgets − épargne prévue − dépenses hors budget − dépassements + report libre + apports d'épargne**

*(avec les déplacements de la section R6)*

**Règle**
1. **Seules les dotations du mois** sont retirées, pas le cumulé (**R4**).
2. **Report d'un reste positif** : **par défaut il reste dans le reste libre** de la période suivante, affiché « **dont 322,32 € reportés** ». Rien n'est déplacé tout seul (**P5**). Vous pouvez le déplacer vers l'épargne ou un budget (**R6**).
3. **Report d'un déficit** :
   - **par défaut, le déficit est reporté tel quel** (« **− 150,00 € reportés** ») : l'appli **n'invente jamais de l'argent** ;
   - **trois façons de le traiter**, à votre choix, **à tout moment** :
     1. **le laisser reporté** (par défaut) ;
     2. **le couvrir avec de l'épargne** (apport d'épargne, **R6**) ;
     3. **ne pas le reporter** : l'appli enregistre alors un **ajustement visible** « Déficit non reporté : 150,00 € (décision de l'utilisateur) », qui **apparaît dans les bilans**. **Rien ne disparaît en silence.**
4. **Un déficit est signalé avec ses causes connues** (cahier §12).
5. **Revenus attendus non reçus** : comptés comme **attendus**, le montant est marqué **estimé** (**R11**).
6. **Le reste libre n'est pas le solde bancaire.** Si aucun solde courant n'est suivi, l'appli **ne prétend pas connaître la trésorerie réelle**.

**Exemples (S-50 à S-55).**
- Mois 1 : reste libre **322,32 €** **non touché**. Mois 2 (mêmes chiffres) : **644,64 €** (dont 322,32 € reportés).
- Déficit : revenus 2 000,00 €, charges 1 500,00 €, budget 400,00 €, dépense hors budget 250,00 € → reste libre **− 150,00 €**. Mois suivant :
  - **reporté** : **− 50,00 €** (100,00 € − 150,00 €) ;
  - **couvert par 150,00 € d'épargne** : **+ 100,00 €** ;
  - **non reporté** : **+ 100,00 €**, avec l'ajustement visible de **150,00 €**.

---

### R11 — Données manquantes : jamais égales à zéro *(P4, point supplémentaire)*

**Règle**
1. **Quatre états** pour un montant : **reçu/payé**, **attendu**, **estimé**, **inconnu**. Seul « inconnu » n'a pas de montant.
2. **Un montant inconnu n'est jamais compté 0.** Le calcul est fait **sans lui**, et l'appli **affiche ce qui manque** :
   - **charge inconnue** : le reste libre est « **au plus … €** » (il serait plus bas avec la charge) ;
   - **revenu inconnu** : « **au moins … €** » (il serait plus haut avec le revenu).
3. **Un montant estimé** est utilisé mais **marqué « estimé »** partout où il influence un total.
4. **Date inconnue ou approximative** : la ligne reste dans **sa période** ; la **date réelle** manquante n'empêche pas le calcul de la période, mais **le bilan annuel par dates réelles** signale « date non renseignée ».
5. **Solde d'épargne manquant** : **variation inconnue**, pas 0.
6. **Aucune saisie de dépenses** pendant une période : **ce n'est pas « 0 € dépensé »** ; le bilan est marqué **incomplet** (cahier §12).
7. **Prix ou quantité inconnue sur une ligne de ticket** : la ligne **n'entre pas dans les prix unitaires** (**R15**).
8. **Un bilan incomplet est identifié comme tel**, avec la liste des données manquantes.

**Exemples (S-100 à S-106, avec EDF à 90,00 €).**
- **EDF inconnu** : charges connues 1 977,68 € → « **jusqu'à 412,32 €** — il manque le montant d'EDF ».
- **EDF estimé à 90,00 €** : **322,32 €**, marqué « estimé ».
- **EDF payé 94,10 €** : **318,22 €**.
- **Salaire inconnu** : le reste libre est donné « **au moins …** ».

---

### R12 — Corrections rétroactives, corbeille et annulation *(D12, point supplémentaire)*

**Règle**
1. **Toute opération passée peut être corrigée** (montant, date, catégorie), **ajoutée ou supprimée**.
2. **Après une correction**, la période concernée **et toutes les suivantes** sont **recalculées** (report, cumulés, bilans).
3. **Les déplacements restent ce qu'ils sont** : un déplacement fait **à une date** n'est **pas** modifié par une correction ultérieure. Si le recalcul rend un reste libre **trop juste**, l'appli l'**explique** : « Une correction du mois précédent a ramené votre reste libre à − 55,36 € : le déplacement de 300,00 € vers l'épargne n'est plus couvert à hauteur de 55,36 €. »
4. **L'historique est conservé** (ancien montant, nouveau montant, date de la correction) : **on n'écrase jamais l'historique**.
5. **Corbeille** : une suppression est **récupérable** ; **« Annuler »** défait la dernière opération.
6. **Changer un montant récurrent** « **depuis janvier** » (rétroactif) est permis ; les mois concernés sont **recalculés** et marqués « corrigé ».
7. **Aucune période n'est jamais « verrouillée »** : le cahier demande des corrections rétroactives possibles.

**Exemples (S-90 à S-96).**
- Mois 1 : **322,32 €**, conservés. Mois 2 : **644,64 €**. On **ajoute** une dépense oubliée de **100,00 €** au mois 1 → mois 1 : **222,32 €**, mois 2 : **544,64 €** (**− 100,00 €**).
- Variante avec **déplacement de 300,00 €** vers l'épargne au mois 2 : mois 2 : **344,64 €** ; après correction de **− 100,00 €** : **244,64 €**.
- Variante avec une dépense oubliée de **400,00 €** : mois 1 : **− 77,68 €** ; mois 2 : **− 55,36 €**, **avec le message d'explication**.
- **EDF 90 € → 96 € « depuis janvier »** : chaque mois **− 6,00 €**, soit **− 12,00 €** de reste libre cumulé à la fin de février.

---

### R13 — Mois d'observation *(cahier §5)*

**Règle**
1. **Parcours B** : pendant **un cycle complet**, l'appli affiche **revenus − charges − épargne − dépenses saisies** = « **reste estimé** ». **Aucun budget par catégorie n'est imposé.**
2. **À la fin**, pour chaque catégorie, on additionne les dépenses **habituelles**. Les **exceptionnelles** sont écartées (l'appli le **suggère**, **vous corrigez**).
3. **Suggestion** de budget = total **habituel** de la catégorie, **arrondi au multiple de 5 € le plus proche**.
4. **Comparée aux ressources** (revenus − charges − épargne) :
   - **si les suggestions tiennent** : la **marge** non affectée est affichée ;
   - **si elles dépassent** : l'appli affiche le **déficit chiffré** et **ne fabrique pas de budget équilibré**.
5. **Observation incomplète** (période non terminée ou peu de saisies) : **aucune suggestion**, l'appli propose de **prolonger**.
6. **Sur 3, 6 ou 12 périodes**, on prend la **médiane** des totaux par période (peu sensible aux mois atypiques).
7. **Aucun changement automatique** des budgets : tout passe par **votre clic**.

**Exemples (S-130 à S-132).**
- Observation d'un mois : **courses 438,20 €**, **carburant 91,50 €**, **restaurants 120,00 €**, **manteau 189,90 € (exceptionnel)**. Suggestions : **courses 440 €**, **carburant 90 €**, **restaurants 120 €**, **manteau écarté**. Total **650 €**.
- Ressources de **1 232,32 €** (3 500 − 2 067,68 − 200) : **marge de 582,32 €**.
- Ressources de **600,00 €** : « **Il manque 50,00 €** pour tenir ces budgets » (pas de budget inventé).

---

### R14 — Bilans mensuels et annuels, dates réelles *(D2)*

**Règle**
1. **Bilan mensuel (ou de période)** : calculé **par période**. **Vue courte** : reste libre, économies réellement réalisées ou évolution des soldes **selon les données**, dépenses principales, variation notable. **Détail** à la demande.
2. **Bilan annuel (1er janvier – 31 décembre)** : calculé **sur les dates réelles** des opérations :
   - **revenus reçus** à leur **date réelle de réception** ;
   - **dépenses** à leur **date** ;
   - **versements d'épargne** à leur **date** ;
   - **les périodes ne servent pas** à découper l'année.
3. **Ce que cela change** : un salaire de **décembre reçu le 2 janvier** compte dans le bilan annuel de **l'année suivante**, même s'il finance la période de décembre. **Les deux lectures donnent le même total sur la durée** ; seule la répartition mois par mois peut différer (voir **S-27**).
4. **Un revenu sans date réelle** (seulement attendu) est **listé à part** (« attendu, date inconnue ») : **jamais ajouté en silence** à une année.
5. **Un bilan incomplet est identifié** (**R11**) ; **absence de saisie ≠ absence de dépense**.
6. **Aucune explication inventée** : une baisse d'épargne n'est attribuée à des dépenses exceptionnelles **que si les données le permettent**. **Jamais de culpabilisation.**
7. **Bilans générés au retour dans l'appli** : au prochain lancement, les périodes échues sont calculées.
8. Les **apports d'épargne**, **déficits non reportés** et **remboursements** apparaissent **séparément** des revenus et des dépenses.

---

### R15 — Tickets, prix et inflation personnelle *(D7, D8, point supplémentaire)*

**Règle — tickets**
1. **Le total est toujours validé par vous** avant l'enregistrement. **La saisie manuelle reste toujours disponible.**
2. **Contrôle de cohérence** : **somme des lignes − remises = total**, **au centime**. Sinon, l'appli **signale** et montre les lignes à vérifier.
3. **Statut de chaque ligne** : **lue avec confiance**, **incertaine**, **corrigée par vous**, **ignorée**.
4. **Quantités et prix au kilo** : une ligne « 0,534 kg × 3,99 €/kg » est vérifiée : 0,534 × 3,99 = 2,13066, **arrondi au centime : 2,13 €**. Une ligne « 4 × 2,10 € » se vérifie : **8,40 €**.
5. **Remises** : une **remise sur un article** réduit **cet article** ; une **remise globale** (carte de fidélité) est **un élément du ticket**, **non répartie sur les articles pour les prix unitaires** (sinon les prix seraient faux), mais **répartie au prorata entre les catégories** pour la ventilation, **au plus grand reste**.
6. **Tickets longs** : l'appli accepte **plusieurs photos d'un même ticket**, prises **de haut en bas avec un petit chevauchement**, **recollées sans doubler ni perdre de ligne** ; si elle n'est pas sûre, elle le **signale** et montre les lignes à confirmer. Le **total du bas** sert de contrôle. *(À tester dès le premier palier du laboratoire.)*
7. **Photos (D8)** : **conservation facultative**. **Supprimer une photo ne supprime pas** les informations validées (total, date, magasin, lignes validées).

**Règle — prix**
1. **Seules les lignes validées entrent dans l'historique des prix.** **Une ligne incertaine n'entre jamais** dans les statistiques tant que vous ne l'avez pas confirmée.
2. **Un article est comparé à lui-même** (même référence, unités compatibles, prix **au kilo/litre/pièce**). **Aucun rapprochement automatique sans votre confirmation.**
3. **Changement de marque ou de conditionnement** : proposé comme « **à rapprocher** », **pas comparé** tant que ce n'est pas confirmé.
4. **Promotion** : marquée ; le **prix habituel** est la **médiane des prix hors promotion**.

**Règle — inflation personnelle** *(point supplémentaire)*
1. **Panier comparable** : **seuls les articles observés dans la période de référence ET dans la période comparée** y entrent.
2. **Article qui n'est plus acheté** : **exclu de l'indice** (**jamais compté comme « prix inchangé »** ni comme 0).
3. **Article non reconnu ou non confirmé** : **exclu**, et **compté dans la part non couverte**.
4. **Poids** : la part de dépense de la **période de référence** de chaque article apparié, **renormalisée sur les articles appariés**.
5. **Couverture affichée** : **part de la dépense de référence couverte** par les articles appariés.
6. **Affichage conditionné** : aucun taux **sans couverture, durée et nombre d'articles suffisants** (seuils provisoires : **30 %**, **3 mois**, **10 articles**, **validés après les tests**). Sinon : « **pas assez de données** ».
7. **Exactitude** : l'appli affiche toujours « **calculé sur N articles, X % de vos dépenses d'alimentation** ».

**Exemples (S-110 à S-122).**
- Quatre articles de référence : **A 40 €** (+ 5 %), **B 30 €** (+ 10 %), **C 20 €** (− 2 %), **D 10 €** (**plus acheté**). **Indice sur A, B, C = (40 × 1,05 + 30 × 1,10 + 20 × 0,98) ÷ 90 = 1,0511 → + 5,1 %**, **couverture 90 %**.
  - *Compter D comme « inchangé » donnerait + 4,6 % (faux).*
  - *Compter D comme 0 donnerait − 5,4 % (absurde).*
- Un article **E de 25 €** **non reconnu** : **indice inchangé + 5,1 %**, **couverture 72 %** (90 ÷ 125).
- **500 g → 450 g au même prix de 2,00 €** : **4,00 €/kg → 4,44 €/kg = + 11,1 %**.
- **Ticket long synthétique** (voir **S-121**) : somme des lignes − remises = **15,03 €**.

---

### R16 — Espaces de données : réel, démonstration, test *(D9, D11, D12, point supplémentaire)*

**Règle**
1. **Trois espaces totalement séparés** : **Mon budget** (réel), **Démonstration**, **Test**. Chaque espace a **sa propre base de données**, son **nom propre**, son **mode d'ouverture**.
2. **Bandeau permanent** : « **DÉMONSTRATION** » ou « **TEST** » en évidence **sur tous les écrans** des espaces non réels. **L'espace réel n'a pas de bandeau.**
3. **Aucun mélange** :
   - **une sauvegarde porte l'étiquette de son espace** ; **restaurer une sauvegarde dans un autre espace est refusé** ;
   - **les données de démonstration sont générées à l'intérieur de l'espace Démonstration** et **ne peuvent pas être exportées comme des données réelles** ;
   - **l'espace Test** (versions de développement) a **un nom de base différent** de celui de l'espace réel, **même sur la même adresse** ;
   - **aucune donnée réelle dans GitHub**, **jamais** ; **les jeux d'essai du dépôt sont synthétiques** et marqués.
4. **Visite guidée (D11)** : **lecture seule**, rien n'est enregistré. **Elle n'a pas besoin de données fictives.**
5. **Export CSV (D12)** : **facultatif**, avec l'avertissement : « Ce fichier contient vos données financières **en clair**. Ne le partagez pas et ne le déposez pas dans un site public. » Un export de **Démonstration** est marqué « **données fictives** ».
6. **Sauvegarde chiffrée (D9)** : l'avertissement : « **Si vous oubliez ce mot de passe, cette sauvegarde ne pourra pas être récupérée.** »
7. **Verrou local facultatif (D9)** : présenté comme « **verrou d'écran** » : « **Il empêche l'accès à l'écran de l'application. Il ne chiffre pas vos données sur cet appareil.** » **Jamais présenté comme un chiffrement.**

**On testera** : critères en **7.2** (aucun passage de données entre espaces).

---

### R17 — Présentation des montants et identité visuelle *(D3, cahier §14)*

**Règle** : les règles financières sont **toujours accompagnées d'une présentation fidèle à l'identité visuelle** : jeune, moderne, **mode sombre noir et vert citron**, **mode clair**, **titres, boutons et montants importants en gras**, **grands montants bien visibles**.

1. **Mode sombre** : fond **#151820**, cartes **#242832**, accent **vert citron #C4F75B**, texte blanc, secondaire **#C4C8D0**.
2. **Mode clair** : fond **#F5F7F9**, cartes blanches, accent **vert foncé #277548**, texte sombre. *(Le citron ne sert **jamais** de texte sur fond clair : contraste 1,16:1, illisible.)*
3. **Écran d'accueil** :
   - **gros montant** : « **Il vous reste pour finir le mois** » ;
   - **sous le montant** : « **Montant estimé selon vos informations** » ;
   - **lien** : « **Comprendre ce montant** ».
4. **Texte de « Comprendre ce montant »** *(à valider)* : « Ce montant est une **estimation** calculée à partir des informations que vous avez saisies : vos revenus, vos charges, vos budgets, votre épargne prévue et vos dépenses. **Ce n'est ni le solde de votre compte bancaire, ni une garantie de trésorerie immédiate.** Si une information manque ou est estimée, nous l'indiquons. »
5. **État d'un montant** : **jamais la couleur seule** : toujours **un mot ou une icône + un signe** (« + », « − », « estimé », « attendu », « incomplet »).
6. **Aide visuelle des budgets** : « Dotation du mois », « Cumulé », « Disponible » **toujours séparés**, **jamais fusionnés en un seul chiffre sans explication**.

---

<a id="5"></a>
## 5. L'équation de conservation (contrôle anti-double comptage)

**En mots simples :** à tout moment, **tout l'argent qui entre dans une période est retrouvé ailleurs, une seule fois**.

> **Revenus + report libre + apports d'épargne + cumulés des budgets entrants**
> **=**
> **Charges + versements d'épargne + dépenses dans les budgets + dépenses hors budget + budgets restants + reste libre**

*(avec les remboursements comptés comme des dépenses négatives)*

**Comment l'appli s'en sert :**
- **Après chaque opération et dans chaque test**, elle vérifie cette égalité. **Si elle est fausse, c'est un bug** (double comptage ou centime perdu) et **elle le signale**.
- Elle s'applique aussi **au déplacement de sommes** : un déplacement **change l'endroit** d'une somme, **pas le total**.

**Contrôle réalisé pour cette étape :** j'ai fait tourner **20 000 cas tirés au hasard** (revenus, charges, budgets, dépenses, remboursements, déplacements dans tous les sens, reports) sur un petit programme de contrôle jetable. **L'égalité était exacte dans les 20 000 cas, sans aucune exception**, et **tous les scénarios qui manipulent de l'argent** (budgets, déplacements, crédits, provisions, remboursements, reports, corrections, couples) **la vérifient aussi**. Les scénarios de prix, de tickets et d'observation (S-110 à S-132) ne relèvent pas de cette équation ; leurs chiffres ont été recalculés séparément. Cela prouve que **mes formules sont cohérentes entre elles**. Le vrai moteur de l'étape 2 sera **testé de la même manière**.

---

<a id="6"></a>
## 6. Catalogue des scénarios chiffrés

*Les scénarios S-01 à S-05 et S-30 à S-96 reprennent le **jeu de départ commun** (section 0). Les scénarios « couple » ont leur propre jeu de départ.*

### 6.1 Budgets de base (cahier §9)

| # | Cas | Résultat attendu |
|---|---|---|
| **S-01** | Jeu de départ | Reste libre **322,32 €** |
| **S-02** | Courses de 50,00 € dans le budget courses | Courses restant **450,00 €** ; reste libre **322,32 €** |
| **S-03** | Dépense de 25,00 € hors de tout budget | Reste libre **297,32 €** |
| **S-04** | Courses de 560,00 € pour un budget de 500,00 € | Dépassement **60,00 €** ; reste libre **262,32 €** |
| **S-05** | Courses de 560,00 € (en 3 achats de 120 + 200 + 240) **et** 25,00 € hors budget | Dépassement **60,00 €** ; reste libre **237,32 €** |

### 6.2 Couples avec salaires variables, reçus à des dates différentes *(D2)*

**Jeu de départ « couple »** : charges **1 950,00 €** (une ligne par période), budgets **700,00 €**, épargne prévue **150,00 €**. Revenus **estimés** : **Alice 1 900,00 €** (attendu vers le 26) et **Bob 1 500,00 €** (attendu fin de mois). **Reste libre attendu : 3 400,00 − 2 800,00 = 600,00 €.**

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

### 6.3 Charges et crédits

| # | Cas | Résultat attendu |
|---|---|---|
| **S-30** | **Fin d'un crédit de 250,00 €/mois** : après la dernière échéance | Charges **1 817,68 €**, reste libre **572,32 €**, **sans décision** ; sur 12 mois **3 000,00 €**. |
| **S-31** | Même cas, l'utilisateur **décide de mettre ces 250,00 € de côté** | Épargne prévue **450,00 €** ; reste libre **322,32 €** (aucun changement forcé). |
| **S-32** | **Charge trimestrielle** de 120,00 € due en mars | Reste libre de mars **202,32 €** ; avril **322,32 €**. |
| **S-33** | **Charge annuelle sans provision** : 600,00 € en décembre | Reste libre de décembre **− 277,68 €** (« bosse ») ; les autres mois **322,32 €**. |

### 6.4 Déplacements d'argent *(point supplémentaire)*

*Voir le tableau détaillé en **R6** : scénarios **S-40 à S-47**.*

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

### 6.5 Report des sommes et des déficits *(D5, point supplémentaire)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-50** | Reste libre non touché : mois 1 **322,32 €**, mois 2 mêmes chiffres | Mois 2 : **644,64 €**, « dont 322,32 € reportés ». |
| **S-51** | **Cumul d'un budget** : vêtements 150,00 €/mois | Fin du mois 1 : **150,00 €** ; mois 2 : **300,00 €** ; mois 3 : **450,00 €** (**cumulé**) ; **mois 4 : dotation 150,00 € + cumulé 450,00 € = 600,00 € disponibles**. |
| **S-52** | Achat de **400,00 €** au mois 4 | Restant **200,00 €** ; reste libre **inchangé**. |
| **S-53** | **Réaffectation libre** : 100,00 € du cumulé de vêtements vers courses | Vêtements cumulé **350,00 €** ; courses **+ 100,00 €** ; reste libre **inchangé**. |
| **S-54** | **Déficit** : revenus 2 000,00 €, charges 1 500,00 €, budget 400,00 €, dépense hors budget 250,00 € | Reste libre **− 150,00 €**. Mois suivant : **− 50,00 €** (reporté) / **+ 100,00 €** (couvert par l'épargne) / **+ 100,00 €** avec **ajustement visible de 150,00 €** (non reporté). |
| **S-55** | **Archivage d'un budget** avec 120,00 € restants | Les **120,00 €** restent affectés au budget archivé, **consultables**, **aucun mouvement automatique**. |

### 6.6 Provisions annuelles *(point supplémentaire)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-60** | **Assurance de 600,00 €** en décembre, **50,00 €/mois** | Reste libre **272,32 €** chaque mois ; **décembre : paiement consomme la provision**, **272,32 €**. **Total de l'année : 600,00 €**. |
| **S-61** | **Double comptage évité** | Un calcul **faux** donnerait **12 × 50 + 600 = 1 200,00 €**. |
| **S-62** | **Payée 630,00 €** | Dépassement **30,00 €** ; reste libre décembre **242,32 €**. |
| **S-63** | **Provision commencée en avril** (9 mois) | **66,67 € × 6 + 66,66 € × 3 = 600,00 €**. |
| **S-64** | **Payée en octobre** (7 dotations) | Provision **466,68 €** ; dépassement **133,32 €** ; dotations de novembre et décembre **arrêtées**. |
| **S-65** | **Payée moins que prévu** (580,00 €) | **20,00 € restent dans la provision** (cumul), affichés. |
| **S-66** | **Provision annulée** avec 300,00 € cumulés | **Les 300,00 € restent affectés** ; l'utilisateur les déplace lui-même. |

### 6.7 Remboursements, revenus et promotions *(D4)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-70** | Chaussures **80,00 €** (vêtements) + remboursement **80,00 €** le **même mois** | Dépensé net **0,00 €** ; reste libre **322,32 €**. |
| **S-71** | Même remboursement reçu le **mois suivant** | **+ 80,00 €** au reste libre de ce mois (**402,32 €**) ; **revenus inchangés** ; coût net de l'achat = **0,00 €**. |
| **S-72** | **Promotion** : 4,00 € avec remise de 1,00 € | Dépense **3,00 €** ; **aucun remboursement**. |
| **S-73** | Pharmacie 40,00 € + mutuelle 25,00 € | Coût net **15,00 €** ; reste libre **307,32 €** ; **revenus inchangés**. |
| **S-74** | **Remboursement sans dépense d'origine** | Accepté, **signalé**. |
| **S-75** | **Ami rembourse 20,00 €** d'un restaurant de 60,00 € | Coût net **40,00 €**. |
| **S-76** | **Remboursement supérieur à la dépense** | **Avertissement**. |

### 6.8 Épargne, comptes, réserves *(point supplémentaire)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-80** | **Livret 3 200,00 €** dont réserves 700,00 € + 500,00 € | Épargne totale **3 200,00 €** ; réservé **1 200,00 €** ; libre **2 000,00 €**. |
| **S-81** | Solde 1 000,00 € + 2 virements de 200,00 € → solde déclaré 1 400,00 € | Variation **400,00 €**, **expliquée**. |
| **S-82** | Même cas, solde déclaré **1 450,00 €** | **50,00 € « non expliqués »**, **pas comptés comme économie**. |
| **S-83** | **Apport d'épargne** de 100,00 € | **Pas un revenu**, listé à part. |
| **S-84** | **Solde manquant** à la date de fin | **Variation inconnue**, jamais 0. |

### 6.9 Données manquantes *(point supplémentaire)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-100** | **EDF inconnu** (charges connues 1 977,68 €) | « **Jusqu'à 412,32 €**, il manque EDF. » |
| **S-101** | **EDF estimé à 90,00 €** | **322,32 €**, **« estimé »**. |
| **S-102** | **EDF payé 94,10 €** | **318,22 €**. |
| **S-103** | **Salaire inconnu** (couple) | Reste libre **« au moins … »** avec la liste de ce qui manque. |
| **S-104** | **Date de réception inconnue** | Ligne dans sa période ; **signalée** dans le bilan annuel. |
| **S-105** | **Aucune dépense saisie** pendant une période | **Bilan incomplet**, **pas « 0 € dépensé »**. |
| **S-106** | **Prix ou quantité manquant** sur une ligne de ticket | **La ligne n'entre pas dans les prix unitaires**. |

### 6.10 Corrections rétroactives *(point supplémentaire)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-90** | Mois 1 : **322,32 €** ; mois 2 : **644,64 €** | Situation de départ. |
| **S-91** | **Ajout d'une dépense oubliée de 100,00 €** au mois 1 | Mois 1 : **222,32 €** ; mois 2 : **544,64 €** (**− 100,00 €**). |
| **S-92** | Départ avec un **déplacement de 300,00 €** vers l'épargne au mois 2 | Mois 2 : **344,64 €**. |
| **S-93** | Même cas + dépense oubliée de **100,00 €** au mois 1 | Mois 2 : **244,64 €**. |
| **S-94** | Même cas + dépense oubliée de **400,00 €** au mois 1 | Mois 1 : **− 77,68 €** ; mois 2 : **− 55,36 €**, **avec le message d'explication**. |
| **S-95** | **EDF 90 → 96 € « depuis janvier »** | **− 6,00 €** par mois ; cumul **− 12,00 €** à la fin de février. |
| **S-96** | **Suppression puis annulation** (corbeille) | La dépense est **restituée à l'identique**. |

### 6.11 Mois d'observation *(cahier §5)*

| # | Cas | Résultat attendu |
|---|---|---|
| **S-130** | Courses **438,20 €**, carburant **91,50 €**, restaurants **120,00 €**, manteau **189,90 €** (exceptionnel) | Suggestions **440 €**, **90 €**, **120 €** ; manteau **écarté** ; total **650 €**. |
| **S-131** | Ressources de **1 232,32 €** | **Marge de 582,32 €**. |
| **S-132** | Ressources de **600,00 €** | « **Il manque 50,00 €** » ; **aucun budget inventé**. |

### 6.12 Prix, tickets et inflation personnelle *(D7)*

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

<a id="7"></a>
## 7. Critères de validation

### 7.1 Pour valider l'étape 0 (toi)

☐ J'ai relu les règles **R1 à R17** et je les valide **ou** je note ce que je veux changer.
☐ Les **scénarios** de la section 6 me semblent **justes** (je note ceux qui sont faux ou incomplets).
☐ Les **décisions actualisées** de la section 1 sont **fidèles** à ce que j'ai décidé.
☐ J'ai pris connaissance des **changements par rapport à l'étude** (1.2), notamment **A** (revenu rattaché à sa période d'échéance) et **E** (600,00 € disponibles au 4e mois).
☐ J'ai répondu aux **questions Q1 à Q9** (section 8).
☐ Tu **ne commences pas** l'étape 1 tant que je n'ai pas dit « **étape 0 validée** ».

### 7.2 Critères que les règles devront satisfaire (étape 2 et suivantes)

**Moteur financier (étape 2)** — tests automatiques, **tous verts** avant toute interface :
- **Tous les scénarios S-xx** donnent **exactement** les résultats attendus.
- **L'équation de conservation est vraie** après chaque opération, dans **chaque scénario** et dans des **milliers de cas aléatoires**.
- **L'ordre de saisie est indifférent** : saisir A puis B donne le **même résultat** que B puis A.
- **Un ré-import ne crée aucun doublon.**
- **Recalcul rétroactif** : corriger le passé met à jour **toutes** les périodes suivantes, **sans écraser l'historique**.
- **Aucun chevauchement ni trou** entre deux périodes ; **jours 29, 30, 31** gérés ; **années bissextiles**.
- **Aucune donnée manquante** n'est jamais comptée comme **zéro** (tests dédiés).
- **Un déplacement n'est jamais une dépense ni un revenu** ; **un remboursement n'est jamais un revenu** ; **une promotion n'est jamais un remboursement**.
- **Chaque ventilation** est **exactement égale** au total.

**Séparation des espaces (étape 1 et suivantes)** :
- **Restaurer une sauvegarde de démonstration ou de test dans Mon budget est refusé** (et inversement).
- **Aucun fichier de données réelles ne peut être ajouté au dépôt** (contrôle automatique).
- **Le bandeau « DÉMONSTRATION » ou « TEST »** est présent sur **tous les écrans** non réels.
- **L'espace réel n'est jamais ouvert par erreur** dans une version de test.

**Identité visuelle (étapes 3 et 8)** :
- **Mode sombre noir et vert citron**, **mode clair** vert foncé, **grands montants en gras**, **titres et boutons en gras**.
- **Aucune information transmise par la couleur seule.**
- **Contrastes AA** respectés (valeurs calculées dans l'étude).

### 7.3 Critères du laboratoire OCR par paliers *(D7, D14)*

| Palier | Contenu | Décision |
|---|---|---|
| **1** | **8 tickets** (2 enseignes), dont **1 ticket long** | On regarde **si la méthode est viable** (total, date, magasin, lignes, tickets longs, remises, quantités, prix au kilo). |
| **2** | **20 tickets** (4 enseignes, 3 types) | On **affine** ; on **identifie les causes d'échec**. |
| **3** | **40 tickets** (5 enseignes ou plus, 3 types, 3 qualités de photo) | **Seuils définitifs validés par toi**, après les mesures. |

- **Aucun ticket dans GitHub.** Les chiffres sortent seuls. Si tu m'envoies des tickets, **seulement anonymisés et avec ton accord** (D14).
- **Les seuils de départ (≥ 90 % pour le total, ≥ 70 % pour les lignes) restent provisoires.**
- **Une ligne incertaine n'entre jamais dans les statistiques de prix.**

---

<a id="8"></a>
## 8. Questions restantes (avec ma recommandation)

| # | Question | Ma recommandation |
|---|---|---|
| **Q1** | **Revenu récurrent rattaché à sa période d'échéance** (changement A, **S-23**). D'accord ? | **Oui.** C'est ce qui évite la double paie. Option « Rattacher à la date réelle » disponible ligne par ligne. |
| **Q2** | **Charge mensuelle : une ligne par période**, quelle que soit la longueur de la période. D'accord ? | **Oui.** Sinon une période de plus d'un mois pourrait compter deux loyers. |
| **Q3** | **Déficit : report par défaut** (négatif) avec trois façons de le traiter (**R10**). D'accord ? | **Oui.** Le report évite d'inventer de l'argent ; l'ajustement visible évite les disparitions silencieuses. |
| **Q4** | **Libération automatique facultative** d'un budget « consommable » à la fin de chaque période (par exemple courses), **choisie budget par budget** ? *(Hors cahier : demande ton accord.)* | **Pas en V1.** Le cumul par défaut convient à ta décision D5 ; on pourra l'ajouter plus tard. |
| **Q5** | **Photos de tickets : réglage par défaut** « ne pas conserver » ou « conserver » (D8) ? | **« Ne pas conserver »** par défaut, avec « Garder cette photo » ticket par ticket. |
| **Q6** | **Avoirs et bons d'achat** : comment les traiter ? | **Reportés après la V1** (ce n'est pas de l'argent liquide ; cas à étudier à part). |
| **Q7** | **Seuils d'affichage de l'inflation** (30 %, 3 mois, 10 articles) : provisoires ? | **Oui**, à valider après les tests du laboratoire. |
| **Q8** | **Texte exact de « Comprendre ce montant »** (R17, point 4). D'accord ? | À relire, **ajuster à ta convenance**. |
| **Q9** | **Nom de l'organisation GitHub** (apparaît dans l'adresse de l'appli). | **Neutre et définitif**, **différent de ton identifiant personnel**. À fixer **avant l'étape 1** ; changer plus tard casse l'appli installée. |

---

<a id="9"></a>
## 9. Traçabilité avec le cahier des charges, et confirmation « 0 € »

### 9.1 Aucune exigence supprimée

| Cahier | Où c'est traité ici |
|---|---|
| §2 Principes (aucun chiffre fictif, analyses non inventées, estimations indiquées) | **P4**, **R11**, **R14**, **R16** |
| §3 Questionnaire (revenus, aides, dates, charges, crédits, période, épargne) | **R1**, **R2**, **R3**, **R7**, **R8** |
| §4 Navigation et Accueil | **R17** |
| §5 Mois d'observation | **R13**, **S-130 à S-132** |
| §6 Budgets, catégories, cumul, transferts, ventilation | **R4**, **R5**, **R6** |
| §7 Tickets | **R5**, **R15** |
| §8 Prix et inflation personnelle | **R15** |
| §9 Moteur financier, tests | **P1 à P6**, **section 5**, **section 6** |
| §10 Mise à jour mensuelle et crédits | **R3**, **R12** |
| §11 Économies et comptes | **R7** |
| §12 Bilans et passage de période | **R10**, **R14** |
| §13 Rappels et aide | **R3** (fin de crédit), **R16** (visite guidée) |
| §14 Identité visuelle | **R17** |
| §15 Technique, confidentialité, sauvegardes | **R16**, étude |
| §16 Évolutivité | **D10**, **D13**, étude |
| §17 Tests d'acceptation | **section 6**, **section 7** |

**Ce document n'ajoute, ne retire ni ne modifie aucune exigence du cahier.** Les interprétations (par exemple « période d'échéance ») sont signalées et **soumises à ton accord**. **Les éléments hors cahier** (mode démonstration, export CSV, corbeille, annulation, modèles de dépenses habituelles) sont **ceux que tu as validés en D12**.

### 9.2 Aucun service payant nécessaire

Rappel de l'étude : **hébergement GitHub Pages gratuit (dépôt public)**, **GitHub Actions gratuit pour un dépôt public**, **données stockées sur l'appareil**, **OCR local gratuit**, **aucune base de données distante**, **aucun domaine personnalisé**. **Ce document de règles ne demande aucun service, aucun outil ni aucune bibliothèque supplémentaire** : il décrit uniquement des **règles de calcul** qui s'exécuteront **dans l'application**. **Rien n'est payant, rien n'a été engagé.**

---

*Fin du document. Aucune programmation n'a commencé, aucun dépôt n'a été créé, rien n'a été déployé. J'attends ton accord sur l'étape 0.*
