# KOMBIEN — Temps 2B : nouvelles règles et scénarios à valider avant toute programmation

**Statut : révision d du 9 décembre 2026 (documents seulement : R5.9 harmonisée avec S-217 d, points R5.9.7 et R5.9.8 ajoutés), après la vérification du lot 2B-1 et tes décisions de 15 h 19 UTC. Révision c du 8 décembre 2026, après tes deux précisions techniques de 12 h 41 UTC. Validés : les décisions D-B1 à D-B9, les quatre lots, le cahier V1.12, les treize règles dans leur principe, les 42 scénarios, les trois cas particuliers et le rattachement de CP-17 au temps 2C. Le détail chiffré se relit au démarrage de chaque lot. Documents seulement : aucun code, aucune pull request, rien n'est branché sur l'application.**
Toujours **0 € de frais supplémentaires**, **aucune connexion bancaire**, **aucune fusion à ta place**. Les **règles V2.1 validées ne sont pas modifiées** : ce document leur **ajoute** des points numérotés (R4.12, R5.9…) qui les complètent sans jamais les remplacer. Les tests, les anciennes sauvegardes, les protections et les 17 écrans validés ne sont pas touchés.

*À lire d'abord : `KOMBIEN_Temps_2B_Programme.md` (le programme, les neuf décisions D-B1 à D-B9, les lots et le décompte). Ce document-ci en est le détail : les treize règles proposées, les 11 nouveaux scénarios et la liste des 31 scénarios déjà validés que le temps 2B devra reproduire. Les révisions a, b et c sont conservées dans `archives/`.*

**Ce que la révision d change** *(tes décisions du 9 décembre 2026, 15 h 19 UTC ; documents seulement, aucun code ; le nombre de règles (13) et de scénarios (42) ne change pas)* :
- **R5.9, point 1 : la rédaction est harmonisée avec le scénario S-217 (d).** Elle disait « à 45 jours ou moins » alors que R5.9.4 et S-217 (d) prévoient une détection **jusqu'à 366 jours**. **Tu conserves la détection jusqu'à 366 jours, avec une proposition sans suggestion au-delà de 45 jours** : le point 1 le dit maintenant. **Le code n'a pas changé** : il suivait déjà S-217 (d).
- **R5.9, points 7 et 8 (nouveaux, validés le 9 décembre)** : la **catégorie manquante** (une dépense sans catégorie ; une charge sans catégorie, protection **K18**) et les **seuils provisoires jusqu'aux essais de saisie réels**.
- **Les catégories restent personnalisables dans l'interface** (cahier, section 6 « Budgets personnalisables et catégories » et section 3 quater ; confirmé par la V1.17).

**Ce que la révision c change** *(tes deux précisions techniques du 8 décembre, 12 h 41 UTC ; le nombre de règles (13) et de scénarios (42) ne change pas)* :

| Ta précision | Où c'est écrit |
|---|---|
| **Ne jamais confondre une somme disponible dans un budget avec l'argent réellement présent sur un compte bancaire** | **R4.14, point 6** (« Un budget n'est pas un compte »), y compris pour les trois montants de R18 ; contrôle de réalisation au lot 2B-4 |
| **Une correction de date peut modifier les résultats de plusieurs périodes, notamment en cas de dépassement de budget** | **R12.8, points 7 et 8** ; **S-224 variantes (e), (f) et (g)** (dépassement qui disparaît dans une période et apparaît ailleurs, retour en arrière à l'identique, déplacement qui n'est plus couvert) |

**Ce que la révision b avait changé** *(tes cinq précisions du 8 décembre, 12 h 17 UTC)* :

| Ta précision | Où c'est écrit |
|---|---|
| Conserver les **quatre méthodes** de gestion des budgets et passer de l'une à l'autre sans perdre l'historique | **R4.15 (nouvelle)**, scénario **S-223 (nouveau)** |
| **Jamais présenter comme réellement disponible une somme non confirmée**, même après un déplacement | **R4.14 (réécrite)**, scénario S-216 complété |
| **Dépense ventilée** : rapprocher la seule partie qui correspond à une charge attendue, sans perdre les autres | **R5.9, point 6**, scénario S-217 (e) |
| **Doublons** : ni suppression automatique ni relances incessantes | **R5.10, points 5 à 7**, scénario S-218 complété |
| **Confirmations de dépenses** quand une correction déplace une dépense vers une autre période | **R12.8 (nouvelle)**, scénario **S-224 (nouveau)** |

---

## 1. Comment lire ce document

- **« À valider »** = proposé, pas encore ta décision. Les décisions D-B1 à D-B9 du programme disent quelles règles dépendent de quel choix.
- **Les montants** reprennent les jeux de départ déjà validés (**jeu de départ commun : reste libre 322,32 €** ; revenus 3 500,00 € ; charges 2 067,68 € ; budgets 910,00 € : courses 500, vêtements 150, carburant 100, achats personnels 60, imprévus 100 ; épargne prévue 200,00 €).
- **Les seuils** (45 jours, 15 %, 40 %, 5 %, 15 jours, 366 jours) sont **ceux du temps 2A** (K12 et K13). Ils restent **provisoires jusqu'aux essais de saisie réels**, comme tu l'as demandé (point de vigilance n°3) ; **R5.9 : détection jusqu'à 366 jours, sans suggestion au-delà de 45 jours** (décision du 9 décembre).
- **Les contrôles K** continuent la liste de R19 : **K14** (dépense qui ressemble à une charge attendue), **K15** (déplacement vers l'épargne qui ressemble à un versement prévu), **K16** (une catégorie dans deux budgets), **K17** (déplacement supérieur au restant) ; **K8** est étendu.
- **Règle d'or reprise du temps 2A** : le moteur **détecte, propose, et ne décide jamais** ; un doute connu ne donne **jamais un reste libre présenté comme fiable**, sauf pour les doublons de dépenses (décision D-B7, expliquée plus bas : l'erreur y va du côté prudent).

---

## 2. Les treize règles proposées

### R4.12 — Une catégorie appartient à un seul budget à la fois *(D-B4 ; contrôle K16)*

1. À une date donnée, une catégorie est rattachée à **au plus un** budget.
2. Le rattachement est **daté** (date d'effet). Changer une catégorie de budget **ne change pas le passé** : les dépenses déjà comptées restent dans le budget où elles comptaient, sauf si tu demandes de corriger « depuis telle date » (R12.6).
3. Si deux budgets reçoivent la **même catégorie à la même date**, on ne peut pas savoir lequel consomme la dépense : contrôle **K16**, les périodes concernées sont **« à vérifier »**, **sans reste libre**, jusqu'à ce que tu retires la catégorie de l'un des deux. **Le moteur ne choisit jamais.**

*Exemple : S-214.*

### R4.13 — Budget archivé, catégorie sans budget *(D-B4)*

1. Un budget **archivé** ne reçoit **plus de dotation ni de dépense** à partir de sa date d'archivage. Ses sommes restantes **restent affectées** et consultables, **aucun mouvement automatique** (R4.8, S-55).
2. Une dépense dont la catégorie n'a **aucun budget actif à sa date** est **« hors budget »** (R4.1) : elle **diminue le reste libre**.
3. Une dotation mise à 0 **n'archive pas** le budget (R4.7).

*Exemples : S-55 (déjà validé), S-215.*

### R4.14 — Le sûr se consomme d'abord ; une somme non confirmée n'est jamais « réellement disponible » *(D-B3, D-B4 ; réécrite après ta précision)*

*Contexte : R4.10 distingue, dans le cumulé d'un budget, une part **confirmée** et une part **non confirmée** (dépenses peut-être non saisies). V2.1 ne dit pas **laquelle** des deux parts une dépense ou un déplacement consomme en premier, ni **ce que l'écran peut appeler « disponible »**.*

**Deux mots, un sens chacun** :
- **Disponible** (R4.2, inchangé) = dotation + cumulé, **une comptabilité**.
- **Réellement disponible** = **la part sûre seulement** : dotation de la période + cumulé confirmé − ce qui a été consommé. **La part non confirmée n'y entre jamais** ; elle s'affiche à côté, **« en attente de confirmation »**.

1. **Dépenses et déplacements sortant d'un budget consomment d'abord la part sûre**, **puis seulement la part non confirmée.** *(Une dépense réelle doit diminuer le « réellement disponible » : si elle mangeait d'abord le non confirmé, le « réellement disponible » ne baisserait pas alors que tu as dépensé.)*
2. **La part non confirmée suit l'argent.** Déplacée **vers un autre budget**, elle **y reste non confirmée**. Déplacée **vers le reste libre**, le résultat l'écrit (« dont 80,00 € venus d'un cumulé non confirmé ») : le **reste libre garde son montant comptable** (l'équation de conservation reste vraie), mais le **« réellement disponible » du reste libre** est ce montant **moins la part non confirmée qu'il porte**. Déplacée **vers l'épargne**, elle est signalée de même et **jamais comptée comme « mis de côté réellement »** (T2).
3. **« Jamais plus que ce qu'il reste »** : la part non confirmée portée par le reste libre est **au plus égale à ce qui reste** de ce reste libre (un reste libre nul ou négatif ne porte rien). Les dépenses suivantes consomment aussi **le sûr d'abord**.
4. **Seule une confirmation de dépenses rend une part « sûre »** (R11.10). **Ni un déplacement, ni le simple passage du temps, ni une correction ne la rendent sûre.**
5. **Rien n'est interdit** : le moteur ne bloque aucun déplacement ; il **dit la vérité sur ce qui est sûr**. La fiabilité **ne peut pas dépasser « probable »** tant qu'une part non confirmée est portée par le reste libre.
6. **Un budget n'est pas un compte** *(ta précision technique)* : **« disponible » et « réellement disponible » parlent de ce que KOMBIEN a réservé et confirmé d'après tes saisies, jamais de l'argent présent sur un compte bancaire.**
   - **Le moteur ne reçoit aucun solde bancaire** (aucune connexion bancaire) et **n'en déduit aucun** ; les budgets sont des **réservations dans KOMBIEN** (R4.11, T2).
   - **« Réellement » veut dire « confirmé par tes dépenses saisies »**, **pas** « présent à la banque ». Un budget peut afficher 420,00 € réellement disponibles alors que ton compte contient plus ou moins : **KOMBIEN n'en dit rien**.
   - **Chaque montant du résultat porte sa nature** : « **réservation** » (budgets, disponible), « **calculé d'après tes saisies** » (reste libre, argent restant à ce jour, reste prévisionnel : R18) ou « **déclaré par toi** » (un solde, un montant de départ, s'il y en a un). **L'argent restant à ce jour de R18 est un calcul d'après les saisies, jamais un solde de compte.**
   - **Le seul montant « présent sur un compte »** est celui que **tu déclares** (solde daté d'un compte d'épargne, temps 2C) : **information seulement**, dans **aucun calcul** ; un écart avec les réservations n'est **jamais un revenu, jamais un déficit, jamais un blocage** (R4.11).
   - **Vocabulaire d'écran** : « en banque », « sur ton compte » sont **interdits** pour un montant calculé ; les mots exacts se fixent avec toi dans le **glossaire d'écran** (QC-14), à la conception des écrans.

*Pourquoi : sans cette règle, un déplacement transformerait en argent « sûr » une somme dont on ignore si elle a déjà été dépensée (T2, P2). Une règle plus stricte (refuser tout déplacement vers le reste libre au-delà de la part sûre) reste possible ; tu as validé D-B4, je garde la règle qui n'interdit rien.*

*Exemples : S-209, S-216.*

### R4.15 — Les quatre méthodes de gestion des budgets et le passage de l'une à l'autre *(D-B4 ; ta précision, écrans 11 et 16)*

1. **Le moteur ne connaît pas le nom de la méthode** (comme il ne connaît pas le profil, R22). Il reçoit des **budgets** (aucun, un seul large, ou plusieurs) et la **déclaration de complétude des budgets**. Les quatre méthodes sont des **formes de budgets** : **(a) budget global** = un seul budget qui regroupe plusieurs catégories (R4.1) ; **(b) budgets personnalisés** = plusieurs budgets ; **(c) mois d'observation** = **aucun budget**, avec « **budgets : aucun pour le moment** » déclaré (QC-08), dépenses hors budget, « reste estimé » (R13.1) ; **(d) méthode mixte** = quelques budgets connus, les autres dépenses hors budget, avec la liste puis « c'est tout ». **Mêmes faits, même résultat**, quel que soit le nom donné à la méthode (test de la même famille que S-206).
2. **Passer d'une méthode à l'autre** = changer les budgets, leurs catégories et leurs dotations **à partir d'une date d'effet qui est le début d'une période** (la courante ou la suivante, au choix), **jamais au milieu d'une période** (sinon une période aurait deux méthodes à la fois).
3. **Rien du passé n'est modifié ni perdu** : après le changement, **les périodes antérieures donnent exactement les mêmes résultats qu'avant, au centime** ; les dépenses passées **gardent leur budget d'origine** (R4.12.2) ; un budget abandonné est **archivé**, jamais supprimé (R4.13).
4. **Les sommes restantes ne disparaissent pas et ne se libèrent pas seules** : elles restent **affectées aux budgets archivés** (R4.8, S-55). Tu peux les déplacer toi-même vers le nouveau budget (R6 : budget → budget ne change pas le reste libre) ; **leur part non confirmée les suit** (R4.14).
5. **La déclaration de complétude accompagne le changement**, datée (complétude datée) pour que les anciens bilans gardent leur fiabilité : vers l'observation, « budgets : aucun pour le moment » (sinon **aucun reste libre**, QC-08) ; vers les autres méthodes, la liste puis « c'est tout ».
6. **L'équation de conservation reste vraie avant, pendant et après** le passage.
7. **Aucun changement de méthode automatique** (P8) : les suggestions de budgets de l'observation (R13, temps 2C) ne s'appliquent que par ton clic.

*Exemple : S-223 (les quatre méthodes à la suite, sans rien perdre).*

### R5.8 — Un ticket retrouvé complète une dépense existante *(D-B8 ; sujet inscrit le 8 décembre)*

1. Un ticket retrouvé après coup se **rattache à une dépense déjà saisie** : il la **complète** (magasin, lignes, prix, ventilation par catégories). Il ne crée **jamais** une seconde dépense (P6).
2. Si le **total** ou la **date** du ticket diffèrent de la dépense saisie, **c'est toi qui choisis** : garder ta saisie, prendre le ticket, ou les garder comme **deux dépenses distinctes**. Rien n'est changé seul.
3. Le rattachement est une **correction** (R12) : les périodes concernées sont recalculées, l'**historique est conservé**.
4. Un ticket ne se rattache qu'à **une seule** dépense, et une dépense qu'à **un seul** ticket (contrôle **K8 étendu**).
5. Le moteur **propose** (même total, même date) et ne rattache **jamais seul**. **Aucun ticket n'est jamais obligatoire.**

*Le scanner lui-même reste l'étape 6 : le moteur ne reçoit que des faits. Exemple : S-222.*

### R5.9 — Une dépense qui ressemble à une charge attendue *(D-B5 ; contrôle K14)*

*Même principe que K12 et K13 du temps 2A, côté dépenses.*

1. Une dépense **saisie à la main**, dont une **catégorie** est celle d'une **charge ou d'un crédit** dont l'échéance est **encore libre** (ni payée, ni rattachée), à **366 jours ou moins** et de **montant proche** (**15 %** si le prévu est exact, **40 %** s'il est approximatif ; un prévu **inconnu** compte comme un doute), est **proposée au rapprochement**. *(Rédaction harmonisée le 9 décembre avec S-217 (d) : l'ancienne rédaction « à 45 jours ou moins » ne correspondait ni à R5.9.4 ni au scénario ; la proposition **sans suggestion** au-delà de 45 jours est au point 4.)*
2. Tant que le doute demeure, les périodes concernées sont **« à vérifier »** : **aucun reste libre**.
3. **Rattacher** : la dépense **devient le paiement** de l'échéance, **comptée une seule fois**. **« C'est distinct »** : elle compte **en plus**, et **n'est jamais redemandée**. **Le moteur ne rattache jamais seul.**
4. **Suggestion** seulement si **une seule règle**, **strictement la plus proche**, à **15 jours ou moins** et **5 % ou moins** d'écart, pour un montant connu. **Entre 46 et 366 jours**, l'échéance est **proposée sans jamais être suggérée**. **Au-delà de 366 jours**, rien n'est proposé (point de vigilance n°2).
5. **Aucune alerte** pour une dépense d'une autre catégorie, pour un montant éloigné ou pour une charge déjà payée.
6. **Dépense ventilée entre plusieurs catégories** *(ta précision)* : **le rapprochement se fait part par part, jamais sur le total.** Chaque part (catégorie + montant) est comparée aux échéances libres **de sa catégorie**, avec les **mêmes seuils**. Si **une seule part** ressemble à une charge attendue, **seule cette part** est proposée. La **rattacher** la transforme en **paiement de l'échéance** ; **les autres parts restent des dépenses**, avec leur catégorie, leur budget et leur date. **Aucune part n'est perdue ni comptée deux fois** : total de la dépense d'origine = paiement + parts restantes (K2), le lien avec la dépense d'origine est gardé dans l'historique (R12.4). **« C'est distinct »** s'applique **à la part** (jamais redemandé pour cette part).

7. **Catégorie manquante** *(validé le 9 décembre 2026)* : la catégorie sert à reconnaître une charge ; quand elle manque, le moteur **ne se tait pas** (la même somme serait comptée deux fois sans qu'on le voie). (a) **Une part de dépense sans catégorie** est comparée aux charges libres sur le **montant** et la **date** seulement (mêmes seuils de montant, **45 jours au plus**, montant prévu **connu**) et **n'est jamais suggérée**. (b) **Une charge ou un crédit sans catégorie** dont l'échéance libre tombe dans une période où une dépense est comptée rend cette période **« à vérifier » (K18)** : **aucun reste libre**. (c) **La saisie n'est jamais bloquée** : toutes les dépenses sont acceptées et comptées, seul le reste libre est retenu. (d) **Une seule alerte par charge**, quel que soit le nombre de périodes ; **un seul geste** la lève partout : **indiquer la catégorie de la charge** (**« autre » est une catégorie**). (e) **Chaque charge reçoit une catégorie dès sa création** ; les catégories restent **personnalisables dans l'interface** (créer, renommer, masquer, archiver) et **renommer une catégorie ne rompt jamais le lien** avec la charge ni avec les dépenses (identifiant stable). *Comparer les seuls montants quand la catégorie manque a été essayé et écarté : trop d'alertes inutiles.*
8. **Seuils provisoires** *(validé le 9 décembre 2026)* : **366 jours, 45 jours, 15 %, 40 %, 5 %, 15 jours** restent **provisoires jusqu'aux essais de saisie réels** (point de vigilance n°3) ; ils ne deviennent définitifs que par une décision écrite du propriétaire après ces essais.

*Pourquoi : payer l'électricité par carte puis la saisir « comme une dépense » la compte deux fois (échéance encore à payer + dépense) : reste libre trop bas, présenté comme fiable.*
*Limite connue (point de vigilance n°1) : au-delà de 15 % ou 40 % d'écart, rien n'est détecté. Voir le programme, section 6.*

*Exemples : S-217 (dont la variante (e), dépense ventilée) et S-102 pour le résultat après rattachement.*

### R5.10 — Doublon probable côté moteur *(D-B7 ; R5.5 déjà validée à l'écran)*

1. Deux dépenses de **même date**, de **même total au centime** et de **même libellé ou magasin** (casse, accents et espaces ignorés) forment un **doublon probable**, listé par le moteur.
2. Tu réponds **« c'est un doublon »** (la dépense en trop va à la corbeille, R12.5) ou **« c'est distinct »** (**jamais redemandé**).
3. **Avertissement seulement** : un doublon non résolu **ne retire pas le reste libre**. *Une dépense en trop ne peut que **baisser** le reste libre : l'erreur va du côté prudent, contrairement à une prime comptée deux fois, qui le **gonfle**.* Le résultat signale le doublon possible.
4. **Aucune tolérance** sur le montant ni sur la date : deux cafés identiques le même jour existent, et un seuil large multiplierait les fausses alertes. Le seuil exact est **provisoire** (point de vigilance n°3).
5. **Jamais de suppression automatique** *(ta précision)* : le moteur **ne supprime, ne fusionne et ne masque aucune dépense**. Seule ta réponse « c'est un doublon » envoie la dépense choisie à la corbeille (récupérable, R12.5) ; **aucune dépense n'est retirée d'un budget ni d'un calcul avant ta réponse**.
6. **Pas de relances** *(ta précision)* : un doublon probable est **signalé une fois** (à la saisie, comme R5.5, puis dans la liste « à vérifier ») et **reste listé** tant que tu n'as pas répondu, **sans fenêtre ni rappel répété**. « **Plus tard** » n'est pas une réponse mais **ne relance pas** ; « **c'est distinct** » = **jamais plus**. Le moteur rend **la même liste à chaque calcul** (aucun état caché) ; **au plus une alerte par doublon** est une **règle à respecter par l'écran** (étape 3).
7. **Un groupe, une alerte** : trois dépenses identiques forment **un seul groupe de doublons probables**, une seule alerte (pas une par paire).

*Exemple : S-218.*

### R6.3 — Un déplacement vers l'épargne qui réalise un versement prévu *(D-B6 ; contrôle K15)*

*R6 n'a pas de points numérotés : sa règle et sa table sont « R6.1 », ses limites « R6.2 ».*

1. Un déplacement **« reste libre → épargne » rattaché** à une échéance d'épargne prévue **réalise** cette échéance : il **ne diminue pas le reste libre une seconde fois** (R6, S-48). S'il dépasse le prévu, l'**excédent** est un versement **non prévu** (S-49 : 50,00 €).
2. **Non rattaché**, mais ressemblant à une échéance d'épargne encore libre (**mêmes seuils que K13**), il est **proposé au rapprochement** ; la période est **« à vérifier »**, **sans reste libre** ; **jamais rattaché seul** ; **« c'est distinct »** : il compte **en plus** (S-43).

*Exemples : S-48, S-49, S-219.*

### R6.4 — Un déplacement supérieur au restant *(D-B4 ; contrôle K17)*

*R6.2 dit : « on ne déplace pas hors d'un budget plus que son restant (l'appli prévient, sans bloquer) ».*

- **À l'écran**, la règle reste ce qu'elle est : **prévenir sans bloquer**.
- **Dans le moteur**, le déplacement est un **fait** : il est **enregistré**, mais tant qu'il dépasse le restant du budget **à sa date**, la période est **« à vérifier »** (K17, sans reste libre), car le calcul ne pourrait pas être juste. *(La limite « plus que le solde d'un compte d'épargne » demande les soldes : temps 2C.)*

### R9.9 — Un remboursement lié à une charge : la régularisation en faveur *(D-B8 ; sujet inscrit le 8 décembre)*

1. Un **remboursement d'une charge ou d'un crédit** (régularisation d'électricité, remboursement d'assurance, trop-perçu) est **lié à l'échéance payée**. **Jamais un revenu, jamais un revenu négatif** (R9.2).
2. **Même période** que la charge : il **réduit la charge** (coût net). **Autre période** : enregistré **à sa date de réception** comme **dépense négative hors budget** ; **le lien garde le coût net** de la charge d'origine ; **la période d'origine n'est pas modifiée** (R9.3).
3. Une **régularisation en ta défaveur** (l'organisme réclame plus) est un **versement non prévu** de la même règle (une charge de plus), **pas une nouvelle règle**.
4. **Sans charge d'origine** : accepté et signalé (R9.4).

*Exemple : S-220.*

### R9.10 — Plusieurs remboursements, excédent, dépense d'origine supprimée *(D-B8 ; K8 étendu)*

1. **Plusieurs remboursements** peuvent se rattacher à **une même dépense** (la mutuelle, puis un ami). **Coût net = dépense − somme des remboursements** (S-73, S-75).
2. Si la somme dépasse la dépense : **avertissement** (R9.4, S-76) ; **tout est compté** (rien n'est caché) ; le coût net négatif est affiché **« à vérifier »**.
3. Un remboursement ne se rattache qu'à **une seule** dépense (K8). Si sa dépense d'origine **est supprimée**, il **reste** (la corbeille la rend récupérable) et est signalé **« dépense d'origine non retrouvée »** ; il n'est **jamais perdu**.

*Exemple : S-221.*

### R9.11 — Bons d'achat et avoirs : crédit restant, bon acheté *(D-B9)*

1. Un bon ou un avoir a un **montant initial**, une **origine** (acheté, cadeau, avoir de retour) et les **parts payées** qui l'ont utilisé. **Crédit restant = montant − utilisé**, **jamais négatif** (K11). C'est une **information** : **jamais dans le reste libre**, jamais un revenu.
2. Un bon **acheté** est une **dépense à l'achat**, dans la **catégorie que tu choisis**, **sinon « hors budget »** (aucune catégorie n'est inventée) ; son utilisation **ne crée aucune seconde dépense** (R9.6).
3. Un bon **cadeau** n'est **ni un revenu ni une dépense** ; un **avoir de retour** ne crée **aucune** dépense nouvelle (CP-09).
4. **Conséquence assumée** (déjà validée avec C6 et CP-08) : le budget courses ne voit que **l'argent réellement payé** (30,00 € sur 50,00 €) ; les 20,00 € du bon ont été comptés **à l'achat**, dans la catégorie choisie à ce moment-là. L'écran pourra le rappeler.

*Exemples : CP-08, CP-09, S-212.*

### R12.8 — Corriger la date d'une dépense : ce que deviennent les confirmations *(D-B3 ; ta précision)*

*Contexte : R11.10 dit qu'ajouter, modifier ou supprimer une dépense dans la période couverte retire la confirmation. Elle ne dit pas ce qui arrive quand une correction **change la date** et déplace la dépense d'une période à une autre.*

1. **Déplacer une dépense de la période A vers la période B** est une correction (R12) : la dépense **sort de A** et **entre dans B**. *(Changer la date à l'intérieur d'une même période compte aussi comme une modification.)*
2. **Les deux confirmations sont vérifiées, chacune pour sa période** : celle de **A tombe** si la dépense **se trouvait dans sa couverture** (elle en sort) ; celle de **B tombe** si la **nouvelle date est dans sa couverture** (elle y entre). Si la nouvelle date est **après** la couverture d'une confirmation partielle (« jusqu'au 20 juin », nouvelle date le 25 juin), **cette confirmation reste** (R11.10 : une dépense datée après la couverture n'enlève rien et ne l'étend pas).
3. **La correction ne confirme jamais rien et ne rétablit aucune confirmation** (P8) : tu reconfirmes **d'un geste par période**.
4. **Les périodes suivantes sont recalculées** (R12.2) : les **cumuls** de tous les budgets suivants reflètent les confirmations qui sont tombées ; **la part non confirmée se propage** dans les périodes suivantes. **Le total ne change pas** : le reste libre, les restants et l'équation de conservation ne dépendent que des dépenses, **pas des confirmations** ; seule la **répartition entre « sûr » et « non confirmé »** change (R4.14).
5. **L'historique est conservé** : ancienne date, nouvelle date, date de la correction (R12.4, journal avec valeur précédente).
6. La **confirmation de fin de période** (R10.5, montant déclaré) n'est **pas** concernée ici : R12.3 continue de s'appliquer (le montant confirmé reste, l'écart est signalé) ; elle relève du temps 2C.
7. **Une correction de date peut changer les résultats de plusieurs périodes** *(ta précision technique)*, **pas seulement les confirmations** : (a) **la période de départ** (dépensé, restant, **dépassement**, reste libre « propre ») ; (b) **la période d'arrivée** (idem : un dépassement peut **y apparaître**) ; (c) **toutes les périodes suivantes**, par le **cumulé** (le restant d'une période devient le cumulé de la suivante). Le moteur **recalcule tout** (R12.2) ; **rien n'est calculé à moitié**.
8. **Garanties** : (a) **un dépassement peut disparaître d'une période et apparaître ailleurs** : le reste libre de chacune est **recalculé** ; (b) **le total des dépenses ne change pas** et **l'équation de conservation reste vraie dans chaque période** (avant et après) ; (c) **la correction inverse restitue exactement les résultats d'origine, au centime** (réversibilité) ; (d) **un déplacement déjà fait n'est jamais modifié** (R12.3) : si la correction le rend **non couvert** (le budget n'a plus assez à sa date), la période est **« à vérifier »** (K17), le résultat **explique** pourquoi et **tu décides** ; (e) **les effets sur le report du reste libre** (R10) s'ajouteront au temps 2C ; (f) **aucune correction n'est bloquée** : elle est **expliquée**.

*Exemple : S-224 (variantes (a) à (d) : confirmations ; variantes (e) à (g) : plusieurs périodes, dépassement, déplacement non couvert).*

---

## 3. Deux précisions techniques à relire

**T5 — Le moteur n'a pas d'horloge, donc il reçoit les dates et heures comme des faits.** Pour l'état « dépenses à jour » (R11.10, T4), le moteur reçoit : (a) la **date de couverture** et la **date et heure** de chaque confirmation, (b) la **date et heure de la dernière modification** de chaque dépense (et de sa suppression), **avec sa date précédente** quand elle a changé (le **journal des modifications** de la section 4.2 : c'est ce qui permet de savoir qu'une dépense **est sortie** de la couverture d'une confirmation, R12.8). Il **déduit** l'état (« à jour », « à jour jusqu'au… », « non confirmées »), **sans jamais le stocker** ni confirmer à ta place (P8). *Exemples : S-209 variante (c), S-224.*

**T6 — L'équation de conservation au temps 2B** (section 6 des règles, **sans report ni ajustement**, qui sont du temps 2C) :

> **Revenus + apports d'épargne + cumulés des budgets entrants**
> **=**
> **Charges + versements d'épargne + dépenses dans les budgets + dépenses hors budget + budgets restants + reste libre**

*(les remboursements comptent comme des dépenses négatives ; un déplacement change l'endroit d'une somme, pas le total)*. Vérifiée **au centime après chaque opération**, dans chaque scénario et sur des milliers de cas aléatoires. **Contrôle à la main sur S-04** (courses 560,00 € pour 500,00 €) : 2 067,68 + 200,00 + 560,00 + 0 + 410,00 + 262,32 = **3 500,00 €** ✔. La **chaîne de R18** (argent restant à ce jour → reste prévisionnel → reste libre) est aussi vérifiée, **sans report** tant que le temps 2C n'existe pas.

---

## 4. Les 11 nouveaux scénarios S-214 à S-224

*Les neuf premiers (S-214 à S-222) sont ceux du premier envoi, complétés par tes précisions ; **S-223 et S-224 sont nouveaux** (ils testent R4.15 et R12.8).* *Tous les montants ci-dessous sont des **calculs vérifiés à la main** (jeu de départ commun) ; ils seront **recalculés par le vrai moteur** et deviendront des tests conservés dans le dépôt (C5). Ils ne prouvent donc que la **cohérence des chiffres entre eux**, pas encore le moteur.*

### S-214 — Une catégorie dans deux budgets *(R4.12 ; K16)*

**Situation** : jeu de départ. Par erreur, la catégorie **« pharmacie »** est rattachée à la fois au budget **imprévus** (100,00 €) et au budget **achats personnels** (60,00 €). Une dépense de **30,00 €** « pharmacie » est saisie.
**Résultat** : on ne peut pas savoir quel budget la consomme : contrôle **K16**, période **« à vérifier »**, **aucun reste libre**. *Tu retires « pharmacie » des achats personnels* : la dépense consomme **imprévus** : **restant 70,00 €** ; achats personnels **60,00 €** ; **reste libre 322,32 €** (le budget absorbe la dépense).
**Ce que ça prouve** : le moteur **ne choisit jamais** entre deux budgets ; aucune dépense n'est comptée deux fois ; aucun reste libre trompeur.

### S-215 — Un budget archivé ne reçoit plus de dépense *(R4.13)*

**Situation** : jeu de départ ; le budget **achats personnels (60,00 €)** est **archivé** au début de la période, avec **60,00 € restants** de la période précédente. Une dépense de **25,00 €** est saisie dans cette catégorie.
**Résultat** : la dotation de 60,00 € **s'arrête** (budgets : **850,00 €**) ; reste libre **propre** de la période : 3 500,00 − 2 067,68 − 200,00 − 850,00 = **382,32 €** ; la dépense de 25,00 € est **hors budget** : reste libre **357,32 €**. Les **60,00 € restants restent affectés** au budget archivé, **consultables**, **sans aucun mouvement automatique** (S-55).
**Ce que ça prouve** : l'archivage ne fait **ni perdre ni libérer** d'argent ; une dépense ne consomme jamais un budget archivé.

### S-216 — Dépenser ou déplacer de l'argent d'un budget qui contient du non confirmé *(R4.14)*

**Situation** : le budget **courses** de S-209 (juillet 2027) : **dotation 300,00 €** + cumulé **1 020,00 €** (dont **120,00 € confirmés** et **900,00 € non confirmés**) = **1 320,00 € disponibles**. La **part sûre** est donc **420,00 €** (300,00 + 120,00) : c'est le **« réellement disponible »** de départ ; les **900,00 €** sont **« en attente de confirmation »**.

| Opération | Prélevé sur la part sûre | Prélevé sur le non confirmé | Courses après | **Réellement disponible** (courses) | Ailleurs |
|---|---|---|---|---|---|
| **(a)** déplacer 300,00 € vers loisirs | 300,00 € | 0,00 € | **1 020,00 €** dont 900,00 € non confirmés | **120,00 €** | loisirs **+ 300,00 €**, tout réellement disponible ; reste libre inchangé |
| **(b)** déplacer 1 000,00 € vers loisirs | 420,00 € | **580,00 €** | **320,00 €** dont **320,00 €** non confirmés | **0,00 €** | loisirs **+ 1 000,00 €, dont 580,00 € non confirmés** : **réellement disponible + 420,00 €** seulement |
| **(c)** déplacer 500,00 € vers le **reste libre** | 420,00 € | **80,00 €** | **820,00 €** dont **820,00 €** non confirmés | **0,00 €** | reste libre **+ 500,00 €, dont 80,00 € non confirmés** : **réellement disponible + 420,00 €** ; fiabilité **« probable »** au mieux |
| **(d)** **dépenser** 300,00 € de courses (aucun déplacement) | 300,00 € | 0,00 € | **1 020,00 €** dont 900,00 € non confirmés | **120,00 €** | la dépense réelle **baisse** bien le réellement disponible |
| **(e)** **dépenser** 600,00 € de courses | 420,00 € | **180,00 €** | **720,00 €** dont **720,00 €** non confirmés | **0,00 €** | aucune somme non confirmée n'est jamais « disponible » |

**Variante (f), après (c)** *(reste libre de départ 322,32 €, donc 822,32 € après le déplacement)* : une dépense **hors budget de 450,00 €** laisse **372,32 €**, dont **80,00 € non confirmés** : **réellement disponible 292,32 €**. Une dépense hors budget de **800,00 €** laisse **22,32 €** : la part non confirmée portée est **plafonnée à ce qui reste** (22,32 €) : **réellement disponible 0,00 €**.

**Ce que ça prouve** : le **total non confirmé** (900,00 € avant) ne baisse jamais par un déplacement : en (b) il se retrouve **320,00 + 580,00 = 900,00 €** entre courses et loisirs ; en (c) **820,00 + 80,00 = 900,00 €** entre courses et reste libre. **Aucune somme non confirmée n'est jamais présentée comme réellement disponible**, même après un déplacement ; seule une confirmation de dépenses (R11.10) la rend sûre.

### S-217 — Une dépense qui ressemble à la charge attendue *(R5.9 ; K14)*

**Situation** : jeu de départ, **électricité estimée à 90,00 €**, échéance attendue le **12 mars**, **encore libre**. Le **14 mars**, tu saisis une **dépense** « électricité » de **94,10 €** (même catégorie) **sans la rattacher**.
**Résultat sans réponse** : l'échéance est à **2 jours**, l'écart est de **4,56 %** (≤ 5 %), une seule règle : le moteur **propose** le rapprochement **avec suggestion** ; la période est **« à vérifier »**, **aucun reste libre**.
- **(a) Tu rattaches** : la dépense devient le **paiement** de l'électricité ; **reste libre 318,22 €** (c'est S-102, **déjà validé**).
- **(b) Tu réponds « c'est distinct »** : l'électricité reste **à payer 90,00 €** *et* la dépense de 94,10 € compte **hors budget** : reste libre **322,32 − 94,10 = 228,22 €**, **jamais redemandé**.
- **(c) Variante « catégorie différente »** (dépense saisie en « loisirs ») : **aucune alerte**, rien n'est proposé.
- **(d) Variante « à 80 jours »** : échéance proposée **sans suggestion**, période « à vérifier » (R5.9.1 et R5.9.4 : détection jusqu'à 366 jours, sans suggestion au-delà de 45 jours).
- **(e) Dépense ventilée** *(R5.9.6)* : une dépense « caisse du mois » de **160,00 €** est ventilée **94,10 € « énergie » + 65,90 € « courses »**. Le moteur compare **la part « énergie »** (pas les 160,00 €) à l'échéance d'électricité : écart **4,56 %**, proposé **avec suggestion** ; la part « courses » **n'est pas concernée**. **Tu rattaches la part « énergie »** : elle devient le **paiement de l'électricité** (**reste libre 318,22 €**) ; la part **« courses » de 65,90 € reste une dépense**, dans son budget (courses **restant 434,10 €**) ; **94,10 + 65,90 = 160,00 €**, **rien de perdu, rien de compté deux fois**. *Si tu réponds « c'est distinct » pour cette part* : 94,10 € hors budget en plus, reste libre **228,22 €**, courses **restant 434,10 €**, jamais redemandé pour cette part.
**Ce que ça prouve** : le calcul **sans ce contrôle** donnerait **228,22 €** comme s'il était fiable alors que la charge est payée deux fois ; avec lui, **aucun faux reste libre** ; et une dépense **mélangée** ne force jamais à tout rattacher ou à tout laisser.

### S-218 — Deux dépenses identiques le même jour *(R5.10)*

**Situation** : jeu de départ ; deux dépenses « supermarché » de **23,40 €** le **même jour** (catégorie courses).
**Résultat sans réponse** : **avertissement « doublon probable »** ; courses **restant 453,20 €** (500,00 − 46,80) ; **reste libre 322,32 €** (le budget absorbe) : **aucun effet sur le reste libre**.
- **(a) « C'est un doublon »** : la dépense en trop va à la **corbeille** (récupérable) ; courses **restant 476,60 €**.
- **(b) « C'est distinct »** : courses **453,20 €**, **jamais redemandé**.
- **(c) Même total, même jour, magasin différent** ou **total différent d'un centime** : **aucun avertissement**.
- **(d) Trois dépenses identiques** : **un seul groupe, une seule alerte** (R5.10.7) ; tu en envoies une à la corbeille, tu gardes les deux autres comme distinctes (ou l'inverse) : courses **restant 500,00 − 2 × 23,40 = 453,20 €**.
- **(e) Pas de relance** *(R5.10.6)* : sans réponse, le calcul suivant, le lendemain, après un rechargement ou une restauration de sauvegarde, rend **la même liste**, **une seule alerte** ; « plus tard » ne la fait pas disparaître et ne la répète pas ; « c'est distinct » la fait **disparaître pour toujours**.
- **(f) Rien n'est supprimé seul** *(R5.10.5)* : tant que tu n'as pas répondu, **les deux dépenses comptent** dans le budget (453,20 €) ; après « c'est un doublon », la dépense va à la **corbeille** et **revient** si tu annules.
**Ce que ça prouve** : aucune dépense n'est supprimée seule ; le doute est **visible** sans bloquer ni harceler.

### S-219 — Un virement d'épargne qui réalise le versement prévu *(R6.3 ; K15)*

**Situation** : jeu de départ ; **épargne prévue 200,00 € le 5 mars**. Le **5 mars**, tu enregistres un déplacement **reste libre → épargne de 200,00 €**, **sans le rattacher**.
**Résultat sans réponse** : le moteur **propose** le rapprochement **avec suggestion** (même date, même montant) ; période **« à vérifier »**, **aucun reste libre**.
- **(a) Tu rattaches** : le virement **réalise** le prévu ; **reste libre 322,32 €**, **pas de double comptage** (S-48 ; le calcul faux donnerait 122,32 €).
- **(b) Tu réponds « c'est distinct »** : c'est un versement **en plus** ; reste libre **322,32 − 200,00 = 122,32 €**.
- **(c) Virement de 250,00 € rattaché** au prévu de 200,00 € : **excédent de 50,00 €** non prévu ; reste libre **272,32 €** (S-49).
**Ce que ça prouve** : un virement n'est **jamais compté deux fois**, et le **doute est visible** au lieu d'être tranché en silence.

### S-220 — Une régularisation d'électricité en ta faveur *(R9.9)*

**Situation** : jeu de départ ; **électricité payée 94,10 €** (reste libre **318,22 €**, S-102). Le fournisseur te **rembourse 60,00 €** de régularisation.
- **(a) Le même mois** : il **réduit la charge** : coût net **34,10 €** ; charges 2 011,78 € ; **reste libre 378,22 €** (318,22 + 60,00) ; **revenus inchangés (3 500,00 €)**.
- **(b) Le mois suivant** : le mois d'origine **reste à 318,22 €** (inchangé) ; le mois de réception reçoit **une dépense négative hors budget de 60,00 €** : **reste libre 382,32 €** (322,32 + 60,00) ; **revenus inchangés** ; **coût net de l'électricité d'origine : 34,10 €** (lien conservé).
- **(c) Sans charge d'origine** : accepté, **signalé** « charge d'origine non retrouvée » ; compté comme dépense négative hors budget.
**Ce que ça prouve** : une régularisation **n'est jamais un revenu**, ni un revenu négatif ; la période d'origine **n'est jamais modifiée** (même principe que S-71).

### S-221 — Plusieurs remboursements pour une même dépense *(R9.10)*

**Situation** : jeu de départ ; **pharmacie 40,00 €** ; la **mutuelle rembourse 25,00 €**, un **ami 10,00 €**.
**Résultat** : coût net **40,00 − 25,00 − 10,00 = 5,00 €** ; **reste libre 317,32 €** (322,32 − 5,00) ; revenus inchangés *(S-73 : avec la mutuelle seule : 15,00 € et 307,32 €)*.
- **(a) Un troisième remboursement de 20,00 €** : total **55,00 € > 40,00 €** : **avertissement** (S-76), tout est **compté** : coût net **− 15,00 €** affiché « à vérifier » ; **reste libre 337,32 €**.
- **(b) Un remboursement rattaché à deux dépenses** : **K8**, période « à vérifier ».
- **(c) La pharmacie est supprimée** : les remboursements **restent**, signalés **« dépense d'origine non retrouvée »** ; rien n'est perdu ; la dépense **revient** si tu l'annules (corbeille).
**Ce que ça prouve** : un remboursement n'est **jamais un revenu** ; rien n'est caché ni perdu.

### S-222 — Un ticket retrouvé complète une dépense *(R5.8)*

**Situation** : jeu de départ ; une dépense **« supermarché » de 92,50 €** saisie à la main le 14 mars, entièrement en **courses** (restant **407,50 €**). Plus tard, le **ticket** est retrouvé : **courses 65,00 + achats personnels 15,00 + vêtements 12,50 = 92,50 €**.
**Résultat après rattachement** : **une seule dépense de 92,50 €**, **ventilée** : courses **restant 435,00 €**, achats personnels **45,00 €**, vêtements **137,50 €** ; **reste libre 322,32 €** (tout reste dans les budgets) ; prix des articles **65,00 / 15,00 / 12,50 €**.
- **(a) Total différent** (ticket de 91,90 €) : **tu choisis** ; rien n'est modifié seul ; la correction est **recalculée** (R12), l'ancien montant **conservé** dans l'historique.
- **(b) Date différente** : même choix ; si la date change de période, **les deux périodes** sont recalculées.
- **(c) Le même ticket proposé à deux dépenses** : **K8** ; une seule est retenue, jamais deux.
**Ce que ça prouve** : le ticket **complète**, il n'**ajoute** jamais ; 92,50 € **déduits une seule fois** (R5.3).

### S-223 — Les quatre méthodes à la suite, sans rien perdre *(R4.15 ; nouveau)*

**Situation** : jeu de départ **sans budgets** (revenus 3 500,00 € − charges 2 067,68 € − épargne 200,00 € = **1 232,32 €** de ressources). Quatre périodes de suite, **une méthode par période** :

| Période | Méthode | Ce qui est déclaré | Dépenses saisies | Résultat |
|---|---|---|---|---|
| **1** | **Observation** | « budgets : aucun pour le moment » | courses 438,20 ; carburant 91,50 ; restaurants 120,00 ; manteau 189,90 (exceptionnel) = **839,60 €**, tout **hors budget** | Reste libre (« reste estimé », R13.1) : **392,72 €** (1 232,32 − 839,60) |
| **2** | **Mixte** | un budget **courses 440,00 €** + « c'est tout » ; le reste hors budget | courses **425,00** (dans le budget) ; carburant 91,50 et restaurants 120,00 **hors budget** | **Restant courses 15,00 €** ; reste libre **580,82 €** (1 232,32 − 440,00 − 91,50 − 120,00) |
| **3** | **Budgets personnalisés** | courses **440**, carburant **90**, restaurants **120** (= 650,00 €) + « c'est tout » | courses **430,00** ; carburant **90,00** ; restaurants **125,00** (**dépassement 5,00 €**) | Courses : 440,00 + cumulé 15,00 = 455,00 − 430,00 = **restant 25,00 €** ; reste libre **577,32 €** (1 232,32 − 650,00 − 5,00) |
| **4** | **Budget global** | un budget **« Quotidien » 650,00 €** regroupant courses, carburant et restaurants ; les trois budgets **archivés** ; tu **déplaces** les **25,00 €** restants de courses vers « Quotidien » | courses 300,00 ; carburant 80,00 ; restaurants 150,00 = **530,00 €** | « Quotidien » : 650,00 + 25,00 − 530,00 = **restant 145,00 €** ; reste libre **582,32 €** (1 232,32 − 650,00) |

**Ce qui doit rester vrai** :
- **L'historique ne bouge pas** : après le passage à la période 4, **les périodes 1, 2 et 3 donnent exactement 392,72 €, 580,82 € et 577,32 €** (comme avant le changement, au centime).
- **Rien ne disparaît** : si tu **ne déplaces pas** les 25,00 € (variante a), ils **restent affectés** au budget **« courses » archivé**, consultables : « Quotidien » **restant 120,00 €**, reste libre **inchangé 582,32 €**, **aucun mouvement automatique**.
- **L'équation de conservation est vraie dans chaque période** (par exemple période 2 : 2 067,68 + 200,00 + 425,00 + 211,50 + 15,00 + 580,82 = **3 500,00 €** ; période 4 sans déplacement : 3 500,00 + 25,00 de cumulé entrant = 2 067,68 + 200,00 + 530,00 + 145,00 + 582,32 = **3 525,00 €**).
- **(b) Retour à l'observation** en période 5 : les budgets sont **archivés**, la déclaration « budgets : aucun pour le moment » est **datée** ; sans elle, **aucun reste libre** (« budgets à compléter », QC-08).
- **(c) Un changement demandé en milieu de période** prend effet **au début de la période suivante** : la période en cours **garde** sa méthode.
- **(d) Le nom de la méthode ne change aucun calcul** : mêmes budgets, mêmes dépenses, mêmes déclarations = **mêmes résultats**, quel que soit le nom.
**Ce que ça prouve** : on peut **passer d'une méthode à l'autre sans perdre l'historique ni une somme**.

### S-224 — Une correction déplace une dépense d'une période à l'autre *(R12.8 ; nouveau)*

**Situation** : budget **courses 300,00 € par période**, créé en **avril 2027**. **Avril, mai et juin sont confirmés** (« j'ai noté toutes mes dépenses » jusqu'au dernier jour de chacun). Une seule dépense : **courses 40,00 € le 12 mai**. **Avant la correction**, au **1ᵉʳ juillet** : cumulé **860,00 €** (300 en avril, 560 après mai, 860 après juin), **entièrement confirmé** ; juillet : dotation 300,00 + cumulé 860,00 = **1 160,00 € disponibles, dont 0,00 € non confirmé** ; **réellement disponible 1 160,00 €**.

**Tu corriges la date : le 12 mai devient le 3 juin.**

| Ce qui est vérifié | Résultat |
|---|---|
| Confirmation de **mai** | **Tombe** : la dépense **sort** de sa couverture |
| Confirmation de **juin** | **Tombe** : la dépense **entre** dans sa couverture |
| Confirmation d'**avril** | **Reste** (la dépense n'y a jamais été) |
| Cumulé à l'entrée de juillet | **860,00 €** (le total **ne change pas**) mais **réparti** : **260,00 € sûrs** et **600,00 € non confirmés** (300,00 de mai + 300,00 de juin) |
| Juillet | **1 160,00 € disponibles**, dont **600,00 € non confirmés** ; **réellement disponible 560,00 €** (300,00 + 260,00) |
| Reste libre, équation de conservation | **Inchangés** (aucun dépassement) |
| Historique | **Ancienne date (12 mai), nouvelle date (3 juin), date de la correction** conservées |

**Variantes** :
- **(a) La nouvelle date est le 14 mai** (même période) : la confirmation de **mai tombe quand même** (modification dans la couverture) ; **juin reste confirmé**.
- **(b) Juin n'était confirmé que « jusqu'au 20 juin » et la nouvelle date est le 25 juin** : **cette confirmation partielle reste** (dépense datée après la couverture) ; **mai tombe**.
- **(c) Tu reconfirmes mai et juin** (deux gestes) : cumulé **860,00 € entièrement confirmé**, **réellement disponible 1 160,00 €**, comme avant la correction.
- **(d) Aucune confirmation n'est créée ni rétablie par la correction** elle-même.

**Variantes (e) à (g), avec un dépassement de budget** *(R12.8 points 7 et 8 ; autre jeu de dépenses)* : budget **courses 300,00 € par période** (seul budget ; ressources 3 500,00 − 2 067,68 − 200,00 = 1 232,32 €, donc **reste libre « propre » 932,32 € sans dépassement**). Dépenses : **avril 250,00 €** ; **mai : une dépense de 420,00 € le 25 mai** ; **juin 100,00 €**.

| Période | **Avant** la correction | Après : la dépense de 420,00 € passe **du 25 mai au 2 juin** |
|---|---|---|
| **Avril** | disponible 300,00 ; dépensé 250,00 ; **restant 50,00** ; reste libre **932,32 €** | **inchangé** |
| **Mai** | disponible 300,00 + 50,00 = **350,00** ; dépensé **420,00** ; **dépassement 70,00** ; restant 0,00 ; reste libre **862,32 €** (932,32 − 70,00) | dépensé **0,00** ; **plus de dépassement** ; **restant 350,00** ; reste libre **932,32 €** (**+ 70,00 €**) |
| **Juin** | disponible 300,00 + 0,00 = 300,00 ; dépensé 100,00 ; restant **200,00** ; reste libre **932,32 €** | disponible 300,00 + **350,00** = **650,00** ; dépensé **100,00 + 420,00 = 520,00** ; restant **130,00** ; reste libre **932,32 €** |
| **Juillet** (cumulé à l'entrée) | **200,00 €** | **130,00 €** |

- **(e) Trois périodes changent** : mai (le dépassement **disparaît**, le reste libre **monte de 70,00 €**), juin (cumulé d'entrée, dépensé, restant) et juillet (cumulé d'entrée **200,00 → 130,00 €**). **L'équation de conservation est vraie dans chaque période, avant et après** (par exemple juin après : 3 500,00 + 350,00 = 2 067,68 + 200,00 + 520,00 + 130,00 + 932,32 = **3 850,00 €**). **Le total des dépenses reste 250,00 + 420,00 + 100,00 = 770,00 €** ; avant, **70,00 €** de ces dépenses étaient payés par le reste libre de mai (le dépassement) ; après, ils sont payés par l'argent du budget (restant de juin **130,00 €** au lieu de **200,00 €**) : **le même argent change d'endroit, rien n'est perdu ni compté deux fois**.
- **(f) Retour en arrière** : si tu remets la dépense **au 25 mai**, **tous les chiffres de la colonne « Avant » reviennent, au centime** (mai 862,32 € avec dépassement 70,00 €, juin restant 200,00 €, juillet 200,00 €).
- **(g) Un déplacement qui n'est plus couvert** : le **15 mai**, tu as déplacé **40,00 €** de courses vers le reste libre (le budget avait alors **350,00 €**, la dépense de 420,00 € n'étant datée que du 25 mai). Tu **ramènes** la dépense au **10 mai** : **le 15 mai, le budget est déjà épuisé** (350,00 − 420,00, restant 0,00) : le déplacement de 40,00 € **n'est plus couvert** ; **il n'est pas modifié** (R12.3) ; la période de mai est **« à vérifier »** (**K17**), **sans reste libre**, avec l'explication « le déplacement de 40,00 € du 15 mai n'est plus couvert à hauteur de 40,00 € » ; **tu décides** (corriger la date, annuler le déplacement, ou le garder).
**Ce que ça prouve** : une correction de date **ne fait jamais passer pour sûre** une somme qui ne l'est plus ; elle change la **répartition** sûr / non confirmé, **jamais le total**. Et elle peut **changer plusieurs périodes** (dépassement qui disparaît ou apparaît, cumulés suivants), **toujours recalculées ensemble, expliquées, réversibles**.

---

## 5. Les 31 scénarios déjà validés que le temps 2B devra reproduire exactement

*Leurs résultats sont **copiés mot pour mot** du document des scénarios validé : ils ne changent pas.*

| # | Cas | Résultat attendu | Lot |
|---|---|---|---|
| **S-01** | Jeu de départ | Reste libre **322,32 €** | 2B-1 |
| **S-02** | Courses de 50,00 € dans le budget courses | Courses restant **450,00 €** ; reste libre **322,32 €** | 2B-1 |
| **S-03** | Dépense de 25,00 € hors de tout budget | Reste libre **297,32 €** | 2B-1 |
| **S-04** | Courses de 560,00 € pour un budget de 500,00 € | Dépassement **60,00 €** ; reste libre **262,32 €** | 2B-1 |
| **S-05** | Courses de 560,00 € (en 3 achats de 120 + 200 + 240) **et** 25,00 € hors budget | Dépassement **60,00 €** ; reste libre **237,32 €** | 2B-1 |
| **S-51** | **Cumul d'un budget** : vêtements 150,00 €/mois | Fin du mois 1 : **150,00 €** ; mois 2 : **300,00 €** ; mois 3 : **450,00 €** (**cumulé**) ; **mois 4 : dotation 150,00 € + cumulé 450,00 € = 600,00 € disponibles**. | 2B-1 |
| **S-52** | Achat de **400,00 €** au mois 4 | Restant **200,00 €** ; reste libre **inchangé**. | 2B-1 |
| **S-55** | **Archivage d'un budget** avec 120,00 € restants | Les **120,00 €** restent affectés au budget archivé, **consultables**, **aucun mouvement automatique**. | 2B-1 |
| **S-40** | 50,00 € du reste libre vers courses | Reste libre **272,32 €** ; courses **550,00 €** | 2B-2 |
| **S-41** | 40,00 € de courses vers le reste libre | Reste libre **362,32 €** ; courses **460,00 €** | 2B-2 |
| **S-42** | 30,00 € de courses vers vêtements | Reste libre **322,32 €** ; courses **470,00 €**, vêtements **180,00 €** | 2B-2 |
| **S-43** | 100,00 € du reste libre vers l'épargne (non prévu) | Reste libre **222,32 €** ; épargne **+ 100,00 €** | 2B-2 |
| **S-44** | 100,00 € de l'épargne vers le reste libre | Reste libre **422,32 €** ; épargne **− 100,00 €** ; **revenus inchangés** | 2B-2 |
| **S-45** | 100,00 € d'imprévus vers l'épargne | Reste libre **322,32 €** ; imprévus **0,00 €** | 2B-2 |
| **S-46** | 80,00 € de l'épargne vers courses | Reste libre **322,32 €** ; courses **580,00 €** | 2B-2 |
| **S-47** | Retrait d'espèces de 100,00 € | Reste libre **322,32 €** ; **aucune dépense** | 2B-2 |
| **S-48** | Virement de 200,00 € **déjà prévu** | Reste libre **322,32 €** ; **pas de double comptage** (**faux : 122,32 €**) | 2B-2 |
| **S-49** | Virement de 250,00 € pour un prévu de 200,00 € | Reste libre **272,32 €** ; excédent de **50,00 €** | 2B-2 |
| **S-53** | **Réaffectation libre** : 100,00 € du cumulé de vêtements vers courses | Vêtements cumulé **350,00 €** ; courses **+ 100,00 €** ; reste libre **inchangé**. | 2B-2 |
| **S-70** | Chaussures **80,00 €** (vêtements) + remboursement **80,00 €** le **même mois** | Dépensé net **0,00 €** ; reste libre **322,32 €**. | 2B-3 |
| **S-71** | Même remboursement reçu le **mois suivant** | **+ 80,00 €** au reste libre de ce mois (**402,32 €**) ; **revenus inchangés** ; coût net de l'achat = **0,00 €**. | 2B-3 |
| **S-72** | **Promotion** : 4,00 € avec remise de 1,00 € | Dépense **3,00 €** ; **aucun remboursement**. | 2B-3 |
| **S-73** | Pharmacie 40,00 € + mutuelle 25,00 € | Coût net **15,00 €** ; reste libre **307,32 €** ; **revenus inchangés**. | 2B-3 |
| **S-74** | **Remboursement sans dépense d'origine** | Accepté, **signalé**. | 2B-3 |
| **S-75** | **Ami rembourse 20,00 €** d'un restaurant de 60,00 € | Coût net **40,00 €**. | 2B-3 |
| **S-76** | **Remboursement supérieur à la dépense** | **Avertissement**. | 2B-3 |

**Et cinq autres, déjà validés, dont une partie relève du temps 2B** :

| # | Ce que 2B reproduit | Lot |
|---|---|---|
| **S-200, S-201, S-202** | La part **budgets et dépenses** de ces trois scénarios (argent de poche, cadeau imprévu, étudiant) : les **revenus** sont déjà prouvés au temps 2A | 2B-1 |
| **S-209** | Les **cumulés confirmés et non confirmés** des budgets, après trois mois d'absence (courses 1 320,00 € dont 900,00 € non confirmés) et ses variantes (a) à (d). La partie **report du reste libre** de S-207 reste au temps 2C | 2B-1 |
| **S-212** | **Ticket mixte payé en partie par un bon d'achat** : 92,50 € − bon de 20,00 € → une seule dépense de 72,50 €, ventilée 50,94 + 11,76 + 9,80 | 2B-3 |
| **CP-08, CP-09, CP-10** | Bon d'achat, avoir, retour de marchandise ≠ baisse de prix | 2B-3 |

### Le décompte, clarifié *(ta demande)*

**Trois sortes de choses se comptent, et il ne faut pas les additionner à la légère :**

1. **Les scénarios numérotés « S-xx »** : ce sont **eux** que comptent « 85 » (répartition validée), « 40 » (premier envoi du 2B) et « 42 » (maintenant).
2. **Les cas particuliers « CP-xx »** : **18 exemples chiffrés** des règles, **non comptés** dans les 85 (c'est écrit dans le document des scénarios). Ils deviennent **des tests en plus** : au temps 2B, **CP-08, CP-09, CP-10** (bon d'achat, avoir, retour de marchandise).
3. **Les scénarios de prix et de tickets S-110 à S-122** (13, étapes 6 et 7) : **non comptés non plus**. Un seul est « rejoué dès 2B » (ta proposition du 5 décembre) : **S-120**, le ticket de 92,50 € = 65,00 + 15,00 + 12,50, **vérifié comme une ventilation de dépense** (sans lecture de ticket).

**Le compte des scénarios numérotés du temps 2B** :

| Étape du compte | Scénarios | Cumul |
|---|---|---|
| Scénarios de l'étape 0 : budgets de base S-01 à S-05 (5) + déplacements S-40 à S-49 (10) + remboursements S-70 à S-76 (7) | 22 | 22 |
| Nouveaux scénarios déjà rangés au 2B par la répartition validée : S-200, S-201, S-202, S-212 | 4 | **26** (la répartition validée du 2B) |
| **D-B2** : scénarios de budgets qui passent du 2C au 2B : S-51, S-52, S-53, S-55, S-209 | 5 | **31** |
| **Premier envoi** : S-214 à S-222 | 9 | **40** (le chiffre que tu as lu) |
| **Tes précisions du 8 décembre** : S-223 (quatre méthodes), S-224 (correction de date) | 2 | **42** |

**Les cas particuliers du temps 2B** : **CP-08, CP-09, CP-10 = 3**, **à part** (dans le lot 2B-3). Le temps 2B prouvera donc **42 scénarios + 3 cas particuliers = 45 situations** (et rejouera S-120). *Pour les 18 cas particuliers : 2A en a 8 (CP-01 à CP-06, CP-16, CP-18), 2B en a 3, 2C en a 6 (CP-07, CP-11 à CP-15) ; **CP-17** (somme déjà mise de côté avant la première dotation, R8.12) **manquait dans le tableau de répartition validé** : c'est une règle de **provision**, donc **temps 2C** par son contenu ; **tu as validé ce rattachement le 8 décembre à 12 h 41 UTC** (8 + 3 + 6 + 1 = 18).*

| Temps | Répartition validée | Après D-B2 et le premier envoi (40) | **Avec tes précisions (42)** |
|---|---|---|---|
| 2A | 15 | 15 | **15** (inchangé) |
| 2B | 26 | 40 | **42** |
| 2C | 44 | 39 | **39** (44 − 5) |
| **Total** | **85** | **94** | **96** (85 + 11) |

**Par lot** *(les numéros sont les scénarios « S-xx » ; les CP sont à part)* :

| Lot | Scénarios S-xx | Dont nouveaux | Cas particuliers CP |
|---|---|---|---|
| **2B-1 Budgets et dépenses** | S-01 à S-05, S-51, S-52, S-55, S-200 à S-202 (part budgets), S-209, **S-214, S-215, S-217, S-218, S-222, S-223, S-224** = **19** | 7 | 0 (S-120 rejoué) |
| **2B-2 Déplacements** | S-40 à S-49, S-53, **S-216, S-219** = **13** | 2 | 0 |
| **2B-3 Remboursements, bons, avoirs** | S-70 à S-76, S-212, **S-220, S-221** = **10** | 2 | **CP-08, CP-09, CP-10 = 3** |
| **2B-4 Chaîne complète et preuves finales** | aucun nouveau : rejoue **les 42** | 0 | rejoue les 3 |
| **Total (sans doublon)** | **42** | **11** | **3** |

*Sont **laissés au temps 2C** : S-50 et S-54 (report et déficit), S-60 à S-66 (provisions), S-80 à S-84 (épargne, comptes, réserves), S-90 à S-96 (corrections rétroactives avec report), S-100 à S-106 (données manquantes, bornes), S-130 à S-132 (mois d'observation), S-203 à S-208, S-211, S-213.*

---

## 6. Ce que ces vérifications ne prouvent pas

- Les chiffres des 11 nouveaux scénarios sont **recalculés à la main** (dont un contrôle du modèle « le sûr se consomme d'abord » qui **retrouve exactement** les 900,00 € et les 600,00 € non confirmés de **S-209** et de sa variante (a)) : ils sont **cohérents entre eux** et avec les scénarios validés (S-02, S-03, S-04, S-43, S-48, S-49, S-71, S-73, S-102, S-130, S-131, S-209, S-212), **mais aucun moteur ne les a encore calculés**.
- **Trois points de modèle restent à écrire précisément au lot 2B-1** (tu les relis à ce moment-là) : (1) **comment la part non confirmée d'un cumulé se répartit période par période** quand des dépenses y ont été saisies (le modèle utilisé ici : la dotation d'une période non confirmée devient non confirmée à sa clôture, dans la limite de ce qui reste ; il reproduit S-209) ; (2) **la date d'effet** d'un changement de méthode, qui est un début de période ; (3) **ce que devient une dépense saisie avant le début du suivi** (ta décision de 12 h 41 sur la première ouverture : « enregistrer des dépenses immédiatement ») : elle doit être **acceptée, conservée, ni perdue ni comptée deux fois** ; proposition : **listée à part** (comme les versements qu'aucune période ne contient) et **rattachable à la première période sur ton choix**, jamais rattachée seule ; détail dans `KOMBIEN_Temps_2B_Programme.md`, section 4.
- Les **seuils** (45 jours, 15 %, 40 %, 5 %, 15 jours, 366 jours, « même total au centime » pour les doublons) sont **provisoires**. Les **trois points de vigilance** que tu as demandé de conserver **restent obligatoires avant tout raccordement** : le temps 2B **n'en résout aucun**.
- Les chiffres des variantes (e) à (g) de **S-224** (dépassement et plusieurs périodes) sont **recalculés à la main, période par période, avec l'équation de conservation vérifiée dans chacune** (avril, mai et juin, avant et après) ; la **réversibilité** (retour au 25 mai) redonne exactement les chiffres d'origine. **Aucun moteur ne les a encore calculés.**
- Aucune règle V2.1 validée n'est modifiée. **Une seule répartition a changé** : celle de cinq scénarios de budgets (D-B2, **validée**), et le passage de 40 à 42 scénarios est **validé** (12 h 41 UTC).
