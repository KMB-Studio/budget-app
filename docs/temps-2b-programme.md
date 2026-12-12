# KOMBIEN — Temps 2B : le programme détaillé (budgets, dépenses, déplacements, remboursements)

**Statut : révision c du 8 décembre 2026. Validés par toi : le cahier V1.12, les neuf décisions D-B1 à D-B9, les quatre lots, les treize règles dans leur principe, les 42 scénarios, les trois cas particuliers et le rattachement de CP-17 au temps 2C. Le détail chiffré se relit au démarrage de chaque lot. Tes fusions des pull requests n°9 et n°10 sont faites (12 h 24 et 12 h 48 UTC). Documents seulement : aucun code, aucune pull request, rien n'est programmé.**
Toujours **0 € de frais supplémentaires**, **aucune connexion bancaire**, **aucune fusion à ta place**. Les **acquis sont conservés** : les 17 écrans validés, tous les tests, les anciennes sauvegardes, les protections, les règles V2.1 validées (non modifiées) et le temps 2A (clôturé).

*Le détail des règles et des scénarios est dans `KOMBIEN_Temps_2B_Regles_et_scenarios.md`. L'ordre des fusions est dans `etape-2a/KOMBIEN_Ordre_des_fusions_PR9_PR10.md`. L'explication des chiffres de tests (485 et 204 contre 479 et 188) est dans `etape-2a/KOMBIEN_Tests_avant_apres_fusions.md`. Les révisions a et b de ces documents sont dans `archives/`. Les décisions du 8 décembre 12 h 41 UTC sur la première ouverture de KOMBIEN sont inscrites au cahier V1.13 (section 3 nonies), **sans programmation**.*

---

## 1. L'essentiel

- **Validé par toi** : les neuf décisions **D-B1 à D-B9**, les **quatre lots**, le **cahier V1.12**, les **treize règles dans leur principe**, les **42 scénarios** et les **3 cas particuliers**. **Les trois points de vigilance restent obligatoires** avant tout raccordement. **Tu fusionnes toi-même** les pull requests n°9 puis n°10. **Rien du temps 2B n'est programmé** avant ton autorisation explicite du lot 2B-1.
- **Tes deux précisions techniques de 12 h 41 sont écrites** : **un budget n'est jamais confondu avec l'argent présent sur un compte bancaire** (**R4.14 point 6** : chaque montant porte sa nature, aucun solde bancaire n'entre dans le moteur) ; **une correction de date peut changer plusieurs périodes, notamment par un dépassement de budget** (**R12.8 points 7 et 8**, **S-224 variantes (e) à (g)** : dépassement qui disparaît d'un mois et apparaît ailleurs, retour à l'identique, déplacement qui n'est plus couvert).
- **Tes cinq précisions de 12 h 17 sont écrites**, en règles et en scénarios : les **quatre méthodes de budgets** et le passage de l'une à l'autre sans perte (**R4.15**, **S-223**) ; **le non confirmé n'est jamais « réellement disponible »**, même après un déplacement (**R4.14** réécrite, **S-216**) ; **la dépense ventilée se rapproche part par part** (**R5.9 point 6**, **S-217 (e)**) ; **pas de suppression automatique ni de relances** pour les doublons (**R5.10 points 5 à 7**, **S-218**) ; **les confirmations de dépenses sont vérifiées quand une correction change la période d'une dépense** (**R12.8**, **S-224**).
- **Le décompte** : le temps 2B compte maintenant **42 scénarios numérotés + 3 cas particuliers (CP-08 à CP-10) = 45 situations**. Les « 40 » que tu as lus étaient le premier envoi : **tes précisions ajoutent deux scénarios** (S-223 et S-224). Détail en section 5.
- **Les chiffres de tests** : **aucune régression**. 485 → 479 unitaires = **6 tests de la fonction « Partager » retirée avec B2** ; 204 → 188 en navigateur = **11 essais de B2 retirés, 3 essais de corrections déplacés dans un autre fichier, 3 essais « B2 retiré, aucune régression » ajoutés** (chacun joué sur ordinateur et sur téléphone). Détail en section 6.
- **Le moteur reste pur et non branché sur l'application.**

---

## 2. Ce que le temps 2B contient, et ce qu'il ne contient pas

| Dans le temps 2B | Règle | Pas dans le temps 2B | Temps |
|---|---|---|---|
| Budgets : dotation, cumulé, disponible, **réellement disponible**, dépensé, restant, dépassement, archivage, **quatre méthodes** | R4 | Report du reste libre, déficit, ajustements, confirmation de fin de période | **2C** (R10) |
| Cumulé **confirmé / non confirmé** et état « **dépenses à jour** » | R4.10, R11.10 | Fiabilité « **certaine** », bornes « au plus / au moins » | **2C** (R19) |
| Dépenses, ventilation au centime, hors budget, doublons | R5 | **Provisions** (charges annuelles) | **2C** (R8) |
| Déplacements : reste libre ↔ budgets ↔ épargne, retrait d'espèces | R6 | **Comptes d'épargne** : soldes datés, réserves, objectifs, économies réalisées | **2C** (R7) |
| Remboursements, promotions, bons d'achat, avoirs, ticket mixte | R9 | Équivalents mensuels, coûts annuels ; projets simultanés | **2C** |
| Les trois montants (argent restant à ce jour, reste prévisionnel, reste libre), **sans report** | R18 | Mois d'observation (**suggestions** de budgets), prévisions, bilans | **2C** (R13, R14, R21) |
| Corrections d'une dépense passée : recalcul des cumulés suivants, **confirmations vérifiées**, historique conservé | R12 | Lecture des tickets (scanner, prix), codes-barres | **Étapes 6 et 7** |
| **Aucun** : écran, questionnaire, raccordement à l'application, table, sauvegarde, version | — | Tout cela : **pas sans ton autorisation** | **Étape 3** |

*Pour l'épargne, le temps 2B ne calcule que ce que les déplacements en disent : un **mouvement** (« + 100,00 € vers l'épargne », S-43), jamais un **solde** (D-B2).*
*Les **quatre méthodes** (global, personnalisés, observation, mixte) sont des **formes de budgets**, pas un réglage du moteur : il ne connaît pas leur nom (comme il ne connaît pas le profil). Les **suggestions de budgets** de l'observation (R13) restent au temps 2C ; ce que le temps 2B garantit, c'est que **l'on peut passer d'une méthode à l'autre sans perdre l'historique ni une somme**.*

---

## 3. Ce que le temps 2B reprend du temps 2A

- Le **calendrier** (dates locales, périodes, échéances, jours 29 à 31, années bissextiles) et les **centimes entiers** : **inchangés**.
- Le **mécanisme de rapprochement** (K12, K13) : proposé, **jamais appliqué seul**, « c'est distinct » jamais redemandé, `appliquerRapprochements` étendu aux dépenses (**par part**), aux virements d'épargne et aux tickets. Les **mêmes seuils provisoires** servent (45 jours ; 15 % ou 40 % ; suggestion à 15 jours et 5 % ; 366 jours au plus).
- La **complétude** (revenus, charges, épargne, budgets, datée ou non) : **jamais de reste libre** sans « c'est tout » ; la fiabilité reste **« insuffisante » ou « probable »**.
- Le montant « budgets réservés » donné par l'appelant (`budgetsReserves`) **continue de fonctionner** quand **aucun budget n'est fourni** (les 485 tests actuels sont **conservés tels quels**). **Fournir les deux à la fois est refusé**, pour qu'aucun budget ne soit compté deux fois.
- Le **profil, l'âge, l'accompagnement et le nom de la méthode de budgets ne sont jamais reçus** (un test le vérifie déjà pour les trois premiers) : **R22 inchangée**.

---

## 4. Les quatre lots *(validés)*

*Un lot = une pull request = **ton autorisation séparée**. **Aucune version de l'application ne change** (le moteur n'est pas branché), comme au temps 2A. Aucun lot n'est commencé tant que tu ne l'as pas autorisé.*

| Lot | Contenu | Règles | Scénarios « S-xx » (42 au total) | Cas particuliers | Contrôles nouveaux |
|---|---|---|---|---|---|
| **2B-1 — Budgets et dépenses** | Budgets et dotations datées, **quatre méthodes et passage de l'une à l'autre**, catégories, dépenses, **dépenses saisies avant le début du suivi (première ouverture)**, ventilation, hors budget, dépassements, cumulé confirmé / non confirmé et **réellement disponible**, état « dépenses à jour », **correction de date et confirmations**, doublons, dépense (ou part de dépense) qui ressemble à une charge attendue, ticket retrouvé | R4 (dont **R4.12, R4.13, R4.15**), R5 (dont **R5.8 à R5.10**), R11.10, R12 (dont **R12.8**) | S-01 à S-05, S-51, S-52, S-55, S-200 à S-202 (part budgets), S-209, **S-214, S-215, S-217, S-218, S-222, S-223, S-224** (**19**) | S-120 rejoué (ventilation de 92,50 €) | **K14, K16** |
| **2B-2 — Déplacements** | Toutes les directions de R6, retrait d'espèces, réaffectation de cumulé, **le sûr se consomme d'abord**, déplacement qui réalise un versement prévu | R6 (dont **R6.3, R6.4**), **R4.14** | S-40 à S-49, S-53, **S-216, S-219** (**13**) | — | **K15, K17** |
| **2B-3 — Remboursements, bons d'achat, avoirs** | Remboursement même période ou période différente, plusieurs remboursements, lié à une charge, promotion, bon d'achat acheté ou cadeau, avoir, ticket mixte | R9 (dont **R9.9 à R9.11**) | S-70 à S-76, S-212, **S-220, S-221** (**10**) | **CP-08, CP-09, CP-10** (**3**) | **K8 étendu** |
| **2B-4 — La chaîne complète et les preuves finales** | Les **trois montants** de R18 et l'**équation de conservation** sur l'ensemble, un **million de cas aléatoires**, défauts volontaires, documents du dépôt, fiche de relecture ; **à ajouter (décision du 9 décembre 2026, 19 h 36 UTC) : la vérification des chaînes complexes de déplacements** (plus de six déplacements à la même date, déplacements en chaîne sur plusieurs périodes, via le reste libre et l'épargne, avec annulations et corrections de dates), sans jamais masquer un déficit réel ni modifier les opérations enregistrées ; **à ajouter (décision du 10 décembre 2026, 15 h 38 UTC) : la vérification des enchaînements entre remboursements, déplacements et confirmations** (un remboursement après un déplacement, avant ou après une confirmation, sur plusieurs périodes, avec bons et avoirs ; jamais de déficit masqué, jamais de somme non confirmée devenue sûre) ; **revue OBLIGATOIRE de la limite de six déplacements le même jour (validée provisoirement le 9 décembre 2026, 19 h 58 UTC), avec mesures de performance sur un vrai téléphone** *(→ revue faite au lot 2B-4 ; limite VALIDÉE par le propriétaire le 11 décembre 2026, 16 h 51 UTC, après sa mesure sur son Samsung)* (seuil décidé par écrit avec le propriétaire) | R18, section 6 | **Aucun nouveau** : rejoue les **42** | rejoue les 3 | — |

**Dans chaque lot** (comme au temps 2A) : tests écrits **avant** le code ; **chaque scénario** reproduit **au centime** ; **ordre de saisie indifférent**, **recalcul identique**, **résultat indépendant de la durée demandée** ; **au moins 20 000 cas aléatoires** à chaque exécution ; **défauts volontaires** tous détectés ; moteur **pur** ; **aucun test, aucune sauvegarde, aucune protection existants touchés** ; `npm run verifier`, essais en navigateur et construction **verts** ; **0 € de frais**. Au lot 2B-4 : **un million** de cas aléatoires. **Nouveau, d'après tes précisions**, des propriétés testées sur des cas aléatoires : **le non confirmé n'est jamais compté dans « réellement disponible »** ; **un déplacement ne change jamais le total non confirmé** ; **changer de méthode ne change jamais le passé, au centime** ; **une correction de date ne change jamais le total**, seulement la répartition sûr / non confirmé.

**Exigence ajoutée au lot 2B-1 par ta décision de 12 h 41 sur la première ouverture** (« permettre d'enregistrer des dépenses immédiatement ») : le moteur doit **accepter une dépense datée avant le début du suivi**, ou avant la première période (en « paie à paie », aucune période n'existe tant que la première paie n'est pas reçue). **Garanties** : jamais refusée, **jamais perdue, jamais comptée deux fois, aucune période inventée**. **Proposition, à fixer avec toi au démarrage du lot** : elle est **listée à part** (« avant le début du suivi »), comme le moteur du temps 2A le fait déjà pour les versements qu'aucune période ne contient (`versementsHorsPeriodes`) ; elle **n'entre dans aucun budget, aucun reste libre, aucune observation** ; tu peux la **rattacher à la première période** (un choix, **jamais automatique**) ; quand une période la contient déjà (mois civil ou jour choisi : première période partielle, marquée « suivi commencé le … »), elle y est comptée comme un fait. **Tests** : le total des dépenses est le même avant et après le début du suivi ; l'équation de conservation reste vraie. *Ce qui concerne le questionnaire, le montant de départ facultatif et le premier bilan partiel n'est **pas** du temps 2B : c'est écrit au cahier V1.13 (section 3 nonies), pour l'étape 3 et le temps 2C, **sans programmation**.*

**Taille relative** (sans date) : **2B-1 est le plus gros** (il porte maintenant les budgets, les dépenses, les quatre méthodes et la vérification des confirmations) ; 2B-2 et 2B-3 sont plus petits ; 2B-4 est surtout de la vérification.

**Ce que je te présente à la fin de chaque lot** : le résultat en une page (tests, scénarios, ce qui a été trouvé et corrigé), la fiche de relecture, les choix de réalisation à relire, et **ce que je n'ai pas pu prouver**. **Tu clôtures toi-même le lot**, comme le temps 2A.

**Où seront les documents du temps 2B** : pour l'instant dans le dossier du projet (`temps-2b/`). **Je n'ai touché à aucune pull request** pendant que tu fusionnais les n°9 et n°10 (faites à 12 h 24 et 12 h 48 UTC) ; ces documents ne seront copiés dans le dépôt (`docs/`) qu'au démarrage du lot 2B-1, **si tu l'autorises**.

---

## 5. Les neuf décisions D-B1 à D-B9 *(validées le 8 décembre, avec tes précisions)*

| # | Décision validée | Ta précision rattachée | Où |
|---|---|---|---|
| **D-B1** | Quatre lots, autorisés **un par un** | — | Section 4 |
| **D-B2** | Frontière avec le 2C : épargne en **mouvements**, report à zéro, **5 scénarios de budgets** de 2C vers 2B | **Clarification du décompte** (ci-dessous) | Règles, section 5 |
| **D-B3** | État « dépenses à jour » et cumulés confirmé / non confirmé **dès le 2B** ; « certain » reste interdit jusqu'au 2C | **Le non confirmé n'est jamais « réellement disponible »** ; **confirmations vérifiées quand une correction change la période** | **R4.14**, **R12.8**, S-216, S-224 |
| **D-B4** | Précisions sur les budgets (K16, archivé, somme déplacée, K17) | **Quatre méthodes de budgets et passage de l'une à l'autre** | **R4.12 à R4.15**, S-223 |
| **D-B5** | Dépense qui ressemble à une charge attendue (K14) | **Dépense ventilée : rapprocher la seule partie concernée** | **R5.9 point 6**, S-217 (e) |
| **D-B6** | Virement d'épargne qui ressemble à un versement prévu (K15) | — | R6.3, S-219 |
| **D-B7** | Doublons de dépenses : avertissement seulement | **Aucune suppression automatique, aucune relance incessante** | **R5.10 points 5 à 7**, S-218 |
| **D-B8** | Remboursements liés aux charges, plusieurs remboursements, ticket retrouvé | — | R9.9, R9.10, R5.8 |
| **D-B9** | Bons d'achat et avoirs : crédit restant, bon acheté | — | R9.11 |

**Le décompte, clarifié** *(ta demande)* — trois choses se comptent séparément :
1. **Les scénarios « S-xx »** : **42** pour le temps 2B (22 de l'étape 0 + 4 déjà rangés au 2B = **26** ; + 5 déplacés du 2C = **31** ; + 9 du premier envoi = **40** ; **+ 2 issus de tes précisions = 42**). Au total, **85 → 96** scénarios (2A : 15, 2B : 42, 2C : 39).
2. **Les cas particuliers « CP-xx »** : **CP-08, CP-09, CP-10 = 3**, **non compris** dans les 42 (ils ne s'ajoutent jamais au compte des scénarios, c'est la règle du document validé) ; ils sont **des tests en plus** au lot 2B-3. **Le temps 2B prouvera donc 45 situations.**
3. **Le ticket de 92,50 € (S-120)**, rejoué dès le temps 2B comme tu l'avais demandé le 5 décembre : **non compris** non plus (il fait partie des 13 scénarios de prix et de tickets des étapes 6 et 7).

**Validé le 8 décembre, 12 h 41 UTC** : le passage de 40 à 42 scénarios (S-223 pour **R4.15**, S-224 pour **R12.8**), les 3 cas particuliers, et le rattachement de **CP-17** (somme déjà mise de côté avant la première dotation, règle de provision) au **temps 2C** (2A : 8, 2B : 3, 2C : 7 = 18 cas particuliers).

---

## 6. Pourquoi 485 et 204 deviennent 479 et 188, sans régression

*Vérifié aujourd'hui en comptant les tests de **quatre versions** (`main` actuel, la n°9, la n°10 et le résultat de leur fusion), tous les tests unitaires ayant été **lancés et passés**.*

| Version | Tests unitaires | Essais en navigateur |
|---|---|---|
| `main` aujourd'hui (0.1.5) | **197** | **204** (102 essais × 2 formats : ordinateur et téléphone) |
| Pull request n°9 (0.1.6, retrait de B2) | **191** (− 6) | **188** (− 16) |
| Pull request n°10 (moteur du temps 2A) | **485** (197 + **288** du moteur) | **204** (aucun essai ajouté ni retiré) |
| **Les deux fusionnées** | **479** (191 + 288) | **188** |

- **− 6 tests unitaires** : exactement **les 6 tests de la réception par « Partager »** (Android, expérimental), c'est-à-dire **la fonction B2 que tu as abandonnée**. **Aucun autre test unitaire** n'est retiré, modifié ni ajouté par la n°9 ; **la n°10 n'en retire ni n'en modifie aucun** (197 anciens → tous présents, 288 ajoutés).
- **− 16 essais en navigateur** : la n°9 **retire 14 essais** (chacun joué deux fois, sur ordinateur et sur téléphone = 28) et **en ajoute 6** (= 12) : **− 28 + 12 = − 16**. Sur les 14 retirés : **11 sont des essais de B2** (« Partager → application », cible de partage, cache temporaire, aide « Partager »…) ; **3 sont des essais de corrections qui ne dépendaient pas de B2** (deux fichiers ouverts en deux lancements, message d'un fichier invalide) : **ils sont conservés, déplacés dans un autre fichier d'essais** (`etape-1-2b-corrections-b1`). Sur les 6 ajoutés : **3 sont ces mêmes essais déplacés**, **3 sont nouveaux** (« B2 abandonné et retiré : aucune régression » : aucun cache de partage créé, manifeste sans cible de partage, sélecteur de fichiers de « Récupérer mes données » identique).
- **Le résultat de la fusion** est **exactement** « n°10 moins ce que la n°9 retire plus ce qu'elle ajoute » : **479 tests unitaires passés sur 479**, **188 essais en navigateur** (simulation faite lors de la préparation de l'ordre des fusions, construction réussie).
- **Conclusion** : **toutes les protections de l'étape 1 sont conservées** ; les seuls tests qui disparaissent sont **ceux de la fonction que tu as demandé de retirer**. Détail et méthode : `etape-2a/KOMBIEN_Tests_avant_apres_fusions.md`.

---

## 7. Tes trois points de vigilance : ce que fait le temps 2B, et ce qu'il ne fait pas

*Ils restent **obligatoires avant tout raccordement du moteur à l'application** (`docs/decisions.md` et `CLAUDE.md`, commit f3410e9 de la pull request n°10).*

| Point | Ce que le temps 2B fait | Ce qu'il **ne** fait **pas** |
|---|---|---|
| **1. Double comptage quand les montants reçus diffèrent beaucoup des montants prévus** | K14 et K15 reprennent **les mêmes limites** (15 % / 40 %) : **ils héritent donc de la même limite** ; **par part** pour une dépense ventilée | **N'y répond pas.** Une dépense (ou une part) à plus de 15 % (ou 40 %) d'écart de la charge attendue n'est **pas** détectée. **Je ne prétends pas le contraire.** Le point reste obligatoire |
| **2. Rattachements incertains au-delà de 366 jours** | Les mêmes **366 jours** limitent K14 et K15 (proposé au-delà de 45 jours, jamais suggéré) | Au-delà de 366 jours : **aucune proposition**, comme au temps 2A |
| **3. Seuils de détection des doublons, à vérifier aux essais réels** | Tous les seuils du temps 2B (K14, K15, doublons) sont listés comme **« provisoires »**, à ajouter à `docs/decisions.md` au démarrage du lot 2B-1 | **Aucun seuil n'est « validé »** avant tes essais de saisie réels |

---

## 8. Ce que je ne fais pas

- **Aucun code** du temps 2B tant que tu ne l'as pas autorisé, **lot par lot**.
- **Aucune fusion** à ta place (les n°9 et n°10 n'ont été ni modifiées ni fusionnées par moi), **aucun raccordement**, **aucune version modifiée**, **aucune table** ni **sauvegarde** touchée.
- **Pas de laboratoire OCR, pas de questionnaire, pas d'écran** : les 17 écrans restent à construire **avec toi**.
- **Aucune règle V2.1 validée n'est modifiée** : tout ce qui est nouveau est **marqué « à valider »**.
- **Aucun service payant**, **aucune connexion bancaire**, **aucune donnée financière personnelle** dans GitHub (données inventées uniquement ; `npm run garde-donnees` doit passer).

---

## 9. Ce que j'attends de toi

1. **Rien de plus à relire pour démarrer** : tu as validé le cahier V1.12, les treize règles dans leur principe, les 42 scénarios et les trois cas particuliers. Les points de détail se relisent **au démarrage du lot 2B-1** (section 10).
2. **Tes deux fusions sont faites** (n°9 à 12 h 24 UTC, n°10 à 12 h 48 UTC) : je n'ai rien à y toucher ; `main` est en version 0.1.6 et contient le moteur du temps 2A.
3. **Dire, quand tu le décides**, si j'ai ton **autorisation explicite pour le lot 2B-1 seul**. Je ne démarre rien avant.

---

## 10. Peux-tu autoriser le lot 2B-1 ?

**Oui : les documents sont prêts et rien ne t'en empêche.** Un seul point reste à regarder, et il ne dépend pas de toi :

- **Tes deux fusions sont faites** : la n°9 à **12 h 24 UTC**, la n°10 à **12 h 48 UTC**. `main` est donc en **version 0.1.6** et **contient déjà le moteur du temps 2A** : le lot 2B-1 partira de `main`, **sans pull request empilée sur une autre**. *(Les contrôles de `main`, « Vérifications » et « Publication du site », sont **verts à 12 h 52 UTC** ; je les relis avant tout démarrage.)*
- **Comment le dire** : par exemple « J'autorise le lot 2B-1 seul. » Je commence alors **par vérifier que les contrôles de `main` sont verts** et que les **479 tests et 188 essais** passent, puis je te le dis.
- **Ce que je fais au début du lot** : copier ces documents dans `docs/` (ils n'y sont pas encore) ; écrire les **seuils provisoires** de K14 et K16 dans `docs/decisions.md` ; **te soumettre les trois points de modèle** (répartition de la part non confirmée par période ; date d'effet d'un changement de méthode ; dépense saisie avant le début du suivi) ; écrire **les tests avant le code**.
- **Ce que le lot 2B-1 ne fait pas** : aucun écran, aucun questionnaire, aucun raccordement du moteur à l'application, aucune version modifiée, aucune table, aucune sauvegarde touchée ; **tes trois points de vigilance restent obligatoires** avant tout raccordement ; **toujours 0 € de frais**.
- **À la fin du lot** : une pull request **non fusionnée**, un résultat en une page, la fiche de relecture, et **ce que je n'ai pas pu prouver**. **Tu la fusionnes et tu clôtures le lot toi-même.**

---

## 9. Mise à jour du 10 décembre 2026 (15 h 38 UTC) — lot 2B-3 autorisé et programmé

Le propriétaire a validé **M8 à M13 = A, A, A, A, A, A** et le **sixième point de vigilance obligatoire** (double comptage lié aux remboursements, bons et avoirs), et **autorisé la programmation du lot 2B-3 seul**. Le lot 2B-4 n'est **pas** commencé. Détail : `docs/lot-2b-3-points-de-modele.md` (dont la **correction de M10** trouvée par la vérification demandée), `docs/moteur-etape-2b3.md`, `docs/etape-2b3-recette.md`. **Six points de vigilance** désormais obligatoires avant tout raccordement du moteur.

## 10. Mise à jour du 10 décembre 2026 (17 h 01 UTC) — lot 2B-3 clos, lot 2B-4 autorisé seul (vérifications)

Le propriétaire a **clos officiellement le lot 2B-3** (pull request n°16 fusionnée, `main` vert), validé le cahier V1.25 et **autorisé le lot 2B-4 seul** : rejeu des 42 scénarios et des 3 cas particuliers, chaînes complexes de déplacements, revue de la limite de six déplacements avec mesures sur téléphone, remboursements partiels et successifs, déplacements intermédiaires, confirmations, conservation de l'origine des sommes non confirmées, jamais de déficit masqué, un million de situations. **Aucun code du moteur n'a été modifié** (aucun défaut trouvé) ; 63 tests ajoutés (928) ; limite de six toujours provisoire, décision du propriétaire attendue ; fiche : `docs/etape-2b4-recette.md`. **Le temps 2C n'est pas commencé.**

## 11. Mise à jour du 11 décembre 2026 (15 h 49 et 16 h 26 UTC) — lot 2B-4 clos

Le propriétaire a **officiellement clos le lot 2B-4** (pull request n°17 fusionnée le 10 décembre), **avec toutes ses réserves** : limite de six déplacements **provisoire** (option A, **sans limiter le nombre de déplacements saisis**), **mesure sur son Samsung obligatoire** avant toute décision définitive, **six points de vigilance** toujours obligatoires avant tout raccordement, limites écrites. **Les quatre lots du temps 2B sont clos ; le temps 2C n'est PAS autorisé** (autorisation explicite requise) ; vérification inscrite pour le 2C : origine des sommes non confirmées entre plusieurs périodes. Détail : `docs/decisions.md`, section « Décisions des 10 et 11 décembre 2026 ».

**Mise à jour du 11 décembre 2026 (16 h 51 UTC).** Le propriétaire a fait la **mesure sur son Samsung** et **valide la limite de six déplacements** pour le calcul exhaustif (fluidité, téléphones moins puissants), **sans jamais limiter le nombre de déplacements que l'utilisateur peut enregistrer** ; **un seul téléphone a été testé, d'autres appareils resteront utiles**. Les réserves « limite de six provisoire » et « mesure Samsung obligatoire » sont **levées** ; **les six points de vigilance restent obligatoires, le temps 2C n'est PAS autorisé, aucun code n'est modifié**. Résultats exacts : `docs/decisions.md`.
