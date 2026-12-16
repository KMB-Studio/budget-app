# Correction D-C29 : fiche de relecture (paiement déclaré par anticipation, confirmation effective)

> **STATUT au 16 décembre 2026 (18 h 43 UTC)** : les pull requests **n°29, n°30 et n°31 sont FUSIONNÉES par le propriétaire** (n°29 : `5e78537`, 10 h 04 UTC ; n°30 : `e60c8df`, 15 h 38 UTC ; n°31 : `183870f`, 18 h 32 UTC). `main` est **vert** (3 contrôles) et compte **1 588 tests**. Les mentions « non fusionnée » plus bas décrivent l'état au moment de l'écriture. **Avis favorable du propriétaire à D-C30 à D-C34 (18 h 18 UTC).** **LOT 2C-2 CLOS OFFICIELLEMENT par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves (bilan définitif : `docs/etape-2c2-bilan-definitif.md`) ; variantes d'A9 à valider textuellement à l'étape 3, avant affichage ; obligations de la section 12.5 à reprendre dans le futur cahier de l'étape 3.** Lot 2C-3 non autorisé, aucun raccordement, 0 € de frais.

**À lire en premier pour toute reprise de cette correction, y compris par Codex.** **A9 et les six choix de la section 5 sont VALIDÉS par le propriétaire (16 décembre 2026, 11 h 45 UTC). Trois anomalies découvertes avant la fusion (section 10 : A-1, A-2 et A-3) sont CORRIGÉES par les décisions D-C30 à D-C34 dans la PULL REQUEST SÉPARÉE n°31, FUSIONNÉE par le propriétaire le 16 décembre 2026 (18 h 32 UTC, merge `183870f`) : ce qui est livré, les écarts à confirmer, les résultats et les OBLIGATIONS pour l'étape 3 et pour Codex sont dans la section 12 ; la section 11 reste le programme validé. Le lot 2C-2 est CLOS OFFICIELLEMENT par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves (19 h 01 UTC).** **Avis FAVORABLE du propriétaire à la correction D-C30 à D-C34 (16 décembre 2026, 18 h 18 UTC)** : la liste parallèle `empreintesAConfirmer`, la lecture prudente de `aVerifier` (origine des sommes documentée, sans double comptage : 12.3) et les écarts concernant les nouveaux tests sont **acceptés** ; le principe des variantes de textes d'A9 est validé **sous réserve de leur validation TEXTUELLE avant tout affichage (réserve toujours ouverte)**. La fusion reste à lui ; aucune nouvelle programmation ; lot 2C-3 non autorisé ; aucun raccordement. Correction D-C29 : pull request n°30, **FUSIONNÉE par le propriétaire le 16 décembre 2026 (15 h 38 UTC, merge `e60c8df`, contrôles de `main` verts)**. Le lot 2C-2 est **CLOS officiellement par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves** (il était resté ouvert jusqu'à la correction des trois anomalies, section 12). **Lot 2C-3 non autorisé. Aucun raccordement du moteur, aucun écran, aucune OCR, 0 € de frais.** Les six points de vigilance obligatoires avant tout raccordement restent en vigueur (aucun n'est levé).

> **KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.** Aucun avertissement de cette correction ne refuse un geste.

## 1. Autorisation et précisions du propriétaire

- **15 décembre 2026, 15 h 28 UTC** : « je conserve l'option A mais je souhaite qu'une opération déclarée payée par anticipation nécessite une confirmation effective avant d'être considérée comme réalisée. Le passage de sa date ne suffit pas. »
- **16 décembre 2026, 10 h 02 UTC** : programme validé dans son principe, **pull request séparée après la fusion de la n°29** (option A : champ additif, toutes les natures de faits, borne prudente après la date, geste distinct par fait) ; cinq précisions :
  1. une borne n'est **jamais** présentée comme une somme disponible ;
  2. plusieurs opérations incertaines de **sens opposés** : les règles de **calcul partiel** déjà validées s'appliquent ;
  3. une confirmation **le jour du paiement** est autorisée, **jamais avant** ;
  4. toute modification qui touche la validité d'une confirmation la fait **réexaminer** (elle tombe) ;
  5. les **anciennes données** et les **1 301 tests** existants sont conservés.
- **16 décembre 2026, 10 h 04 UTC** : programmation autorisée (pull request n°29 fusionnée, `main` = `5e78537`, contrôles verts) : tests avant le code, 1 301 tests intacts, propriétés financières, défauts volontaires, performances, documents de reprise ; aucune modification hors périmètre, aucune fusion à sa place, aucun raccordement.

## 2. La règle (ce que fait le moteur)

Le moteur n'a **ni horloge ni date de saisie** : il ne peut pas savoir, seul, qu'un paiement a été « déclaré payé par anticipation ». C'est donc un **fait que l'application pose** : le champ facultatif `paiementAnticipe` (type `PaiementAnticipe`, dans `src/engine/types.ts`) d'un `Versement`, d'une `RentreeOccasionnelle`, d'une `Depense`, d'un `Deplacement` ou d'un `Remboursement`. **Sans ce champ, rien ne change** : le résultat est strictement celui d'avant (tests de non-régression, propriétés P-9 à P-12).

`PaiementAnticipe = { confirmation: ConfirmationPaiement | null }` ; `ConfirmationPaiement = { faiteLe, montant, dateDuFait }` (le jour local AAAA-MM-JJ de la confirmation, **plus un instantané** du montant et de la date du fait au moment de la confirmation, pour détecter toute modification).

**État d'un fait** (`etatDuFait`, dans `src/engine/fiabilite.ts`, examiné dans cet ordre) :

| Ordre | Condition | État |
|---|---|---|
| 1 | date du fait **après** la date du calcul | `prevu` (D-C29 = A inchangé ; le marqueur est sans effet) |
| 2 | pas de marqueur | `realise` (comportement d'avant) |
| 3 | marqueur sans confirmation | à confirmer, raison `non-confirme` |
| 4 | montant ou date du fait différents de l'instantané | à confirmer, raison `modifie-depuis-la-confirmation` (**réexamen**, examiné **avant** les dates) |
| 5 | `faiteLe` **avant** la date du fait | à confirmer, raison `confirmation-avant-la-date` (**jamais avant le jour du paiement**) |
| 6 | `faiteLe` **après** la date du calcul | à confirmer, raison `confirmation-apres-le-calcul` (pas encore effective à cette date) |
| 7 | sinon | `realise` (**le jour du paiement est autorisé**) |

Sans date de calcul, « prévu » et « après le calcul » ne sont pas décidables : le marqueur ne joue alors que sur la condition « certain ».

**Effets d'un fait « à confirmer »** (jamais un refus, jamais un montant inventé) :

- **exclu** de « argent restant à ce jour » et ajouté au nouveau terme `trois.termes.dejaSaisiAConfirmer` (net signé, **présent seulement s'il existe un tel fait**) ; la chaîne se referme au centime : argent restant + revenus à venir − charges à venir − épargne à venir + déjà saisi daté plus tard + déjà saisi à confirmer = reste prévisionnel (**CP-13 : 1 925,00 → 1 157,32 → 297,32**, inchangé) ;
- **listé** dans `trois.faitsAConfirmer` (`{ id, nature, date, montant, raison }`, **présent seulement s'il n'est pas vide**, trié par date puis identifiant) ;
- **argent restant** devient une **borne** : sortie à confirmer → « au plus » (`sens: 'bas'`) ; entrée à confirmer → « au moins » (`sens: 'haut'`, qui exige des dépenses à jour, sinon **partiel**) ; **sens opposés** → **partiel**, `valeur: null`, raison `sens-opposes` (précision n°2) ; **une borne n'est jamais un montant ni « disponible »** (précision n°1) ;
- `conditionsCertain.montantsConfirmes` devient **faux** : le niveau n'est **jamais « certain »** et la part née d'une période certaine n'est **pas « sûre »** (R-C2 cas 1) tant qu'un fait attend sa confirmation ; elle redevient vraie dès la confirmation effective (une confirmation effective est **équivalente à l'absence de marqueur**, propriété P-10) ;
- avertissement **A9** (un par fait, seulement avec une date de calcul, `donnees { reference, dateReelle, nature, raison }`), texte sans « disponible », « en banque » ni « solde », qui **invite** à confirmer ;
- **reste libre, reste prévisionnel, report, déficit : inchangés** (le comportement du temps 2A pour les faits réalisés ou prévus est conservé : option A du 13 décembre 2026) ;
- une **dépense** est confirmée **pour son total** (somme de ses parts), pas part par part ; un paiement en **plusieurs versements** : chaque versement a son propre marqueur et **les versements de même date ne sont jamais fusionnés** si l'un d'eux porte un marqueur.

**Validation stricte** (`ErreurMoteur` contenant « paiement anticipé », même sur un fait supprimé ou annulé) : marqueur non objet, `confirmation` ni `null` ni objet, `faiteLe` ou `dateDuFait` qui n'est pas une date valide, `montant` qui n'est pas un entier de centimes. Le moteur **ne devine jamais** : les anciennes données ne sont **pas** marquables rétroactivement.

## 3. Ce qui est livré

| Fichier | Changement |
|---|---|
| `src/engine/types.ts` | `ConfirmationPaiement`, `PaiementAnticipe`, champ `paiementAnticipe?` sur `Versement` et `RentreeOccasionnelle` |
| `src/engine/budgets-types.ts` | champ `paiementAnticipe?` sur `Depense`, `Deplacement`, `Remboursement` |
| `src/engine/fiabilite-types.ts` | `RaisonAConfirmer`, `FaitAConfirmer`, `termes.dejaSaisiAConfirmer?`, `trois.faitsAConfirmer?`, code d'avertissement `'A9'` |
| `src/engine/fiabilite.ts` | `etatDuFait`, lecture des marqueurs (`lireFaits`), flux par période, nouveau terme et liste, A9, condition « certain » |
| `tests/unit/moteur/aides-anticipes.ts`, `aides-anticipes-tirages.ts` | aides (fixture CP-13, générateur de cas, vérificateur indépendant du moteur) |
| `tests/unit/moteur/anticipes-scenarios.test.ts` | scénarios chiffrés à la main (13 groupes : témoin, charge, confirmation, réexamen, dépense, rentrée, remboursement, déplacement, plusieurs versements, niveau « certain », marqueurs mal formés, toutes les natures, mois suivants) |
| `tests/unit/moteur/anticipes-proprietes.test.ts` | propriétés P-9 à P-12 (conformité à une référence écrite autrement avec et sans l'option, confirmation effective ≡ aucun marqueur, rien d'autre ne change, entrées gelées et résultat répétable) |
| `tests/unit/moteur/anticipes-defauts-volontaires.test.ts` | 22 défauts volontaires, tous détectés |

**Aucun autre fichier des temps 2A, 2B, 2C-1 et 2C-2 n'est modifié** (`src/engine/index.ts` inchangé : `export type *` couvre les nouveaux types). **Aucun des 1 301 tests existants n'est touché** (aucun chiffre attendu changé) ; `non-regression-references.json` n'est **ni régénéré ni modifié**.

## 4. Tests, méthode et écart

- **111 tests neufs** (1 301 + 111 = **1 412**). Méthode **« tests avant programmation »** : commit `64c99fe` (tests seuls), lancés **avant** le code : **74 échecs et 37 réussites** (les 37 sont des garde-fous de non-régression et des vérificateurs de défauts, qui doivent déjà passer), puis commit `85d73f6` (code). Chiffres attendus **calculés à la main** à partir de CP-13 (1 770,02 ; 1 865,02 ; 1 157,32 ; 297,32 ; 1 740,02 ; 1 690,02 ; 1 730,02 ; 1 570,02 ; 1 327,32 ; 1 232,32…), jamais recopiés de la sortie du moteur.
- **Écart à la méthode, dit** : après le commit des tests, **deux retouches des fichiers de tests** (typage `OptionsMonde` / `StatutEcheance`, erreurs de compilation ; générateur « tout payé » à 25 % pour atteindre un plancher de couverture). **Aucun chiffre attendu n'a été changé.** Deux défauts de **mes** tests, trouvés avant le code : un test « une condition de certain tombe » qui était vide de sens (il passait avant le code), remplacé par un monde où tout est payé ; le vérificateur exige désormais `montantsConfirmes` exactement égal à « tout payé et aucun fait à confirmer ».
- **Mutations du moteur : 12 défauts introduits dans `fiabilite.ts`, 12 détectés** (passage de date = confirmation ; confirmation avant la date acceptée ; confirmation après le calcul acceptée ; réexamen oublié pour le montant ; pour la date ; direction inversée ; terme oublié ; condition « certain » ignorée ; fusion des versements de même date ; fait « prévu » ignoré ; A9 oublié ; marqueur compté comme réalisé), de 6 à 31 échecs chacun ; source restaurée à l'identique.
- **Défauts volontaires** : 22 sur 22 détectés (appliqués au résultat du moteur) ; sur 600 situations saines, aucun problème.

## 5. Choix de ma part (VALIDÉS par le propriétaire le 16 décembre 2026, 11 h 45 UTC, dont le numéro A9)

1. **Numéro d'avertissement A9** : **validé** (A1 à A8 existent dans les règles et les scénarios ; A7, l'avertissement de provision insuffisante, n'est pas encore programmé). Le numéro ne change aucun calcul : il se renomme sans toucher au moteur.
2. **Le marqueur est posé par l'application** (étape 3), faute d'horloge et de date de saisie dans le moteur ; **anciennes données non marquables rétroactivement** (le moteur ne devine jamais), donc inchangées.
3. **Confirmation avec instantané** (montant et date du fait au moment de la confirmation) : c'est ce qui permet le réexamen exigé (précision n°4) sans stocker d'état dérivé.
4. **`faiteLe` est un jour local** (AAAA-MM-JJ), comparé aux dates du fait et du calcul : confirmer **le jour du paiement** est autorisé.
5. **Sans date de calcul** : aucun état « prévu » ni « après le calcul » ; seule la condition « certain » tient compte du marqueur.
6. **Confirmation d'une dépense sur son total**, pas part par part.

## 6. Limites et réserves (aucune levée)

1. **L'argent restant des périodes SUIVANTES n'hérite pas** d'un fait « à confirmer » d'une période ancienne (c'est déjà le cas des échéances passées non confirmées : voir la section 7 bis de `docs/etape-2c2-recette.md`) ; seul le niveau « certain » du total se propage. **La phrase « le fait reste à confirmer dans les périodes suivantes » de l'étude de conséquences du 15 décembre 2026 est INEXACTE sur ce point** (document hors dépôt : `consequences-confirmation-paiement-anticipe.md`) ; le comportement ci-dessus est celui qui est testé (groupe « les périodes »). Test : le fait reste listé dans sa période, le report, le reste libre et le déficit des mois suivants sont **ceux du calcul sans marqueur**. **Précision du 16 décembre 2026 : cette limite a une conséquence réelle sur « argent restant + report » (anomalie A-2, section 10).**
2. **Une confirmation de « dépenses à jour » ne confirme JAMAIS un paiement anticipé** : ce sont deux gestes distincts.
3. **Rien n'est affiché** : aucun écran. Quand l'étape 3 posera `paiementAnticipe`, elle devra proposer un geste de confirmation **distinct pour chaque fait**, ne **jamais** écrire « disponible », « en banque » ni « Il vous reste − X », ne montrer **aucune borne comme un montant**, et passer chaque écran par la grille en huit points.
4. **Réserve du lot 2C-2 inchangée** (excédent d'un « ne pas reporter » devenu « à vérifier » avec l'option `niveauCertain` : réexamen **obligatoire** au lot 2C-6, ne pas modifier avant) ; l'option `niveauCertain` reste **désactivée par défaut**.
5. **Les six points de vigilance** obligatoires avant tout raccordement restent en vigueur ; le moteur reste **pur** et **non branché**.

## 7. Performance (méthode du 13 décembre 2026 : mêmes quatre simulations SIM-1 à SIM-4)

Mesures sur **Node, pas sur un téléphone** (médianes de 3 passes de 7 mesures, `main` contre cette branche, mêmes jeux ; scripts hors dépôt dans `temps-2c/lot-2c-2/d-c29/mesures/`). **Aucun recul significatif.**

| Mesure (ms) | SIM-1 | SIM-2 | SIM-3 | SIM-4 |
|---|---|---|---|---|
| Calcul complet 2C-1, `main` | 12,3 | 31,2 | 124 | 313 |
| Calcul complet 2C-1, branche | 9,7 | 35,9 | 136 | 315 |
| Avec fiabilité, sans option, `main` | 7,0 | 33,3 | 121 | 301 |
| Avec fiabilité, sans option, branche | 7,6 | 39,7 | 134 | 305 |
| Fiabilité seule, `main` | 0,26 | 0,52 | 3,56 | 3,00 |
| Fiabilité seule, branche | 0,47 | 0,69 | 4,47 | 3,91 |

- **Résultat sans option identique à celui du lot 2C-1** (hors `fiabiliteDetaillee`) : oui sur les quatre simulations.
- **Pire cas** (tous les faits marqués) : fiabilité seule 0,37 → 1,49 ms (SIM-1), 1,16 → 3,75 (SIM-2), 2,86 → 10,64 (SIM-3), 4,92 → 32,21 ms (SIM-4) ; résultat identique à celui sans marqueur quand toutes les confirmations sont effectives ; avec 1 fait sur 20 sans confirmation : 34, 160, 458 et 1 077 faits listés, taille du résultat SIM-4 7,67 → 8,16 Mo.
- Une première version de la correction doublait presque le temps de la fiabilité seule (allocation pour chaque fait) : **corrigée avant la livraison** (aucun objet ni texte construit pour un fait non marqué).
- **Référence téléphone** (Samsung du propriétaire, SIM-4, calcul complet, 13 décembre 2026) : 362,2 ms. **Mesure sur téléphone NON refaite** (à sa demande seulement) ; elle reste une condition du raccordement.

## 8. Vérifications et résultats finaux

- **Suite complète** (`npm run verifier`, 16 décembre 2026) : **86 fichiers, 1 412 tests sur 1 412 réussis** (1 301 existants **intacts** + 111 neufs), contrôle des données personnelles **OK**, types **OK** ; `npm run build` **OK**. `git diff --name-status origin/main -- tests` ne montre que des ajouts (**aucun test existant modifié**) ; `non-regression-references.json` **non touché**.
- **Un million de cas** (`KOMBIEN_CAS_ALEATOIRES=1000000`, trois fichiers : `anticipes-proprietes`, `fiabilite-proprietes`, `fiabilite-rejeu-niveau-active`) : **22 tests sur 22 réussis en 2 352 s**, aucun cas en échec. **Les autres suites « un million » (temps 2A, 2B, report) n'importent pas `fiabilite.ts` et n'ont pas été relancées.**
- **Défauts volontaires : 22 sur 22 détectés ; mutations du moteur : 12 sur 12 détectées** (section 4).
- **Performances** : aucun recul significatif (section 7) ; mesure sur téléphone **non refaite**.
- **Aucune dépendance, aucun script, aucun workflow, aucune sauvegarde, aucune protection modifiés** : seuls `src/engine/` (types, budgets-types, fiabilite-types, fiabilite), `tests/unit/moteur/` et les documents sont touchés.
- **État au moment de la fusion de la pull request n°30 (16 décembre 2026, 15 h 38 UTC)** : le propriétaire a fusionné ; la correction des anomalies de la section 10 a ensuite été autorisée (15 h 29 UTC) et programmée : **voir la section 12**. **Aucun autre lot n'est autorisé.**

## 10. Anomalies découvertes avant la fusion (16 décembre 2026) : CORRIGÉES dans la pull request séparée n°31 (section 12), FUSIONNÉE le 16 décembre 2026 (18 h 32 UTC)

**Décision du propriétaire (16 décembre 2026, 11 h 45 UTC)** : il valide A9 et les six choix de la section 5, retient une **pull request séparée** pour les anomalies ci-dessous (A-1 et A-2 ; **A-3 s'y est ajoutée le même jour à 11 h 58 UTC**), demande que **le lot 2C-2 reste ouvert jusqu'à leur résolution**, et exige : **1 412 tests existants conservés, tests avant programmation, aucune nouvelle programmation sans son autorisation**. Le programme de correction est **préparé** (document hors dépôt : `temps-2c/lot-2c-2/d-c29/programme-correction-anomalies.md`), **non validé, non programmé**. Les scripts qui ont produit les chiffres ci-dessous (données inventées, CP-13) sont hors dépôt : `temps-2c/lot-2c-2/d-c29/verifications/` (à lancer avec `npx vite-node`, sans rien modifier). **Toute reprise doit lire cette section avant de toucher à `etatDuFait` ou à `avecReport`.**

### A-1 : une modification qui change la réalité financière d'un fait ne fait pas tomber sa confirmation

Le moteur compare **seulement le montant et la date** du fait à l'instantané de la confirmation (`etatDuFait`). Résultats exécutés (CP-13, confirmation valide, calcul à la date utile) :

| Fait | Modification | Résultat actuel |
|---|---|---|
| Versement (assurance 95,00 € du 22 janvier) | montant ou date | la confirmation tombe (`modifie-depuis-la-confirmation`) : **correct** |
| Versement | **rattaché ensuite à l'échéance du salaire (revenu)**, mêmes montant et date | **ne tombe PAS** : argent restant « au plus » 1 960,02 € au lieu de 1 770,02 € « exact » ; les 95,00 € sont comptés comme reçus |
| Versement sans échéance | **nature « charge » changée en « revenu »** | **ne tombe PAS** : l'argent restant passe de « partiel » (sans valeur) à « au plus » 1 960,02 € |
| Déplacement budget → épargne (40,00 €) | **sens inversé** (épargne → budget), mêmes montant et date | **ne tombe PAS** : argent restant « exact » 1 730,02 € → 1 810,02 € |
| Déplacement | autre budget source ; rattachement à l'échéance d'épargne prévue | ne tombe pas ; argent restant inchangé (l'épargne à venir passe de 200,00 € à 170,00 €) : **à décider** (point D-C30 du programme) |
| Dépense | catégorie, ventilation à total égal, libellé | ne tombe pas, argent restant inchangé : **correct** (le paiement est le même) |
| Dépense, rentrée, remboursement, déplacement | montant ou date | tombe : **correct** |
| Remboursement | lien vers une autre dépense | ne tombe pas, argent restant inchangé : **correct** |
| Dépense, déplacement, remboursement | corbeille ou annulation | le fait sort des calculs (pas d'A9) ; sa confirmation revient avec lui s'il est restauré avec les mêmes montant et date |

**Écart avec la précision n°4 du propriétaire** (« toute modification qui touche la validité d'une confirmation la fait réexaminer ») : une modification de la **nature**, du **sens** ou du **rattachement à une échéance d'une autre nature** change la réalité financière du fait sans toucher ni son montant ni sa date. **Aucune correction n'est faite** dans cette pull request.

### A-2 : « argent restant + report » n'a pas de fiabilité propre

`trois.avecReport.argentRestant` vaut l'argent restant de la période **plus** le report entrant (le reste libre des périodes précédentes). Ce nombre **n'a ni état, ni niveau, ni sens** : il est présenté à côté de l'argent restant de la période, qui peut être « certain » (option `niveauCertain`). Exemple exécuté (assurance de janvier non confirmée, février entièrement payé, calcul le 1ᵉʳ mars, option activée) :

| | Sans marqueur | Assurance non confirmée |
|---|---|---|
| Février, argent restant (flux de février + budgets cumulés) | 2 092,32 € certain | 2 092,32 € certain |
| Report de janvier | 297,32 € « sûr » | 297,32 € « non confirmé » (correct) |
| Février, total avec report | 619,64 € certain | 619,64 € probable (correct) |
| **Février, argent restant + report** | **2 389,64 €** | **2 389,64 €, sans aucune étiquette propre** |

Le report (reste libre de janvier) compte déjà l'assurance comme dépensée : si elle ne l'est pas, l'argent restant réel est de 2 484,64 €. La valeur 2 389,64 € est donc une **borne basse** (« au moins ») pour une sortie à confirmer, **sens inverse** de la borne haute de l'argent restant de janvier. **Le même écart existe déjà pour une échéance passée non saisie** (vérifié : mêmes chiffres, lot 2C-2 fusionné, PR n°29) : il ne vient pas de cette correction, qui ne le règle pas. Les trois montants principaux (total avec report, reste libre, reste prévisionnel) ne sont **jamais** faussement fiables : seul ce nombre dérivé l'est.

### A-3 : une modification REMISE à ses valeurs initiales rétablit l'ancienne confirmation (découverte le 16 décembre 2026, 11 h 58 UTC)

Le moteur n'a **aucune mémoire** : il compare la confirmation au fait tel qu'il est **maintenant**. Si le montant, la date ou le sens sont modifiés puis remis comme avant, la confirmation redevient valide. Résultats exécutés (CP-13, calcul le 24 janvier) :

| Fait | Étape 1 : confirmé | Étape 2 : modifié | Étape 3 : **remis comme avant** |
|---|---|---|---|
| Versement de 95,00 € (22 janvier) | argent restant 1 770,02 € « exact » | montant 90,00 € : 1 865,02 € « au plus » (réexamen, correct) | **1 770,02 € « exact » avec la MÊME ancienne confirmation** |
| Déplacement de 40,00 € budget → épargne | 1 730,02 € « exact » | sens inversé : 1 810,02 € | **1 730,02 € « exact » avec la même confirmation** |

**Cela contredit la consigne du propriétaire** (« toute modification qui touche la validité d'une confirmation la fait réexaminer : elle tombe »). Une phrase du compte rendu oral du 16 décembre 2026 (11 h 36 UTC) le présentait à tort comme un comportement normal : **elle est inexacte**. **Non corrigée** dans cette pull request. Correction décidée : section 11 (D-C34).

### Ce qui reste vrai (vérifié le 16 décembre 2026)
- Le fait ancien reste **listé et confirmable** dans sa période d'origine (id, date, montant, raison), même après plusieurs changements de période ; l'application doit lire cette liste sur **toutes** les périodes. Confirmé le 10 février (calcul le 1ᵉʳ mars) : résultat **identique** au cas sans marqueur. Calcul le 5 février : `confirmation-apres-le-calcul`.
- Le report issu d'une période avec un fait à confirmer reste « non confirmé » (jamais « sûr »).
- **Les 1 412 tests existants ne sont jamais modifiés ; `non-regression-references.json` n'est jamais régénéré.**

## 11. Décisions du 16 décembre 2026 (11 h 58 et 15 h 11 UTC) et obligations pour l'étape 3 et pour Codex : programme validé, PROGRAMMÉ dans la pull request n°31 (section 12)

**À lire avant de toucher à `etatDuFait`, à `avecReport`, à `ConfirmationPaiement` ou à un écran de confirmation.** Le programme complet de la correction est hors dépôt (`temps-2c/lot-2c-2/d-c29/programme-correction-anomalies.md`, sections 9 et 10) ; ce qui suit en est la partie utile à une reprise.

### 11.1 Décisions du propriétaire

- **D-C30 = A** : la « réalité » d'un déplacement = son **sens** et ses **extrémités** (genre **et** identifiant de la source et de la destination) ; le rattachement à une échéance d'épargne n'en fait pas partie. **D-C31 = A** : les **anciennes confirmations** (sans empreinte ni numéro) restent valides sur le montant et la date, **avec obligation pour l'étape 3 de produire des confirmations COMPLÈTES** (empreinte et numéro toujours posés).
- **D-C32** : les **cinq textes d'A9** du 11.5 sont validés. **D-C33 = A** avec trois précisions : (a) la règle repose sur l'**existence** d'un report issu de périodes précédentes, **pas sur un montant non nul** (un report de 0,00 peut être incertain) ; (b) l'incertitude d'une période ne se propage que si son reste libre alimente réellement le report : **pas** si une déclaration le remplace, **pas** si un « ne pas reporter » en annule la totalité (un « ne pas reporter » partiel : propagation conservée) ; (c) le sens du fait d'une période **antérieure** est **inversé** dans « argent restant + report » (sortie à confirmer : « au moins » ; entrée : « au plus »), celui du fait de la période **courante** est conservé ; **sens opposés : calcul partiel**, jamais zéro.
- **D-C34 = A + B** : (A) un **numéro de révision** du fait est recopié dans la confirmation, la confirmation tombe dès que les numéros diffèrent, **même si les valeurs sont remises** ; (B) l'**application** remet la confirmation à « aucune » à chaque modification de la réalité. **Précision impérative** : **seules les modifications qui affectent la réalité financière incrémentent la révision et font tomber la confirmation ; une correction de libellé ou toute modification descriptive n'impose JAMAIS une nouvelle confirmation.**
- **Le moteur seul ne peut pas détecter une modification passée si l'application ne met pas à jour la révision.** C'est une limite écrite, pas un défaut à « réparer » dans le moteur.
- **Rien n'est programmé.** Le lot 2C-2 reste ouvert jusqu'à la résolution de A-1, A-2 et A-3. Les 1 412 tests existants et `non-regression-references.json` ne sont jamais modifiés ; **tests avant programmation**. Lot 2C-3 non autorisé, aucun raccordement, 0 € de frais supplémentaires.

### 11.2 Ce qui est la « réalité financière » d'un fait (donc incrémente la révision) et ce qui ne l'est PAS

| Fait | Incrémente la révision | N'incrémente JAMAIS |
|---|---|---|
| Versement | montant ; date ; **nature de la ligne** (directement, ou par rattachement à une échéance **d'une autre nature**) | libellé, personne, catégorie ; rattachement à une autre échéance **de même nature** (règle validée ; cas exécuté et testé : la confirmation reste valide) |
| Rentrée occasionnelle | montant ; date | libellé, personne |
| Dépense | date ; **total des parts** (l'argent réellement payé) | catégorie, ventilation à total égal, libellé, magasin, ticket retrouvé |
| Déplacement | montant ; date ; **sens** ; **genre et identifiant** de la source et de la destination | libellé ; rattachement à une échéance d'épargne prévue |
| Remboursement | montant ; date | lien vers une dépense, part, échéance liée, libellé |
| Tous | — | **corbeille, annulation, restauration** : le fait sort des calculs ou y revient avec ses mêmes éléments, sa confirmation et son numéro reviennent avec lui |

**Compter** : **+1 par enregistrement** qui change au moins un champ de la colonne de gauche (jamais +2 si montant et date changent ensemble ; jamais +1 si seul le libellé change ; jamais de baisse ; **remettre une valeur d'origine est une nouvelle modification : +1**). **Conséquence de D-C30 = A** : changer le budget source ou de destination d'un déplacement **fera tomber** sa confirmation (aujourd'hui : non).

### 11.3 Quatre protections qui se complètent (la confirmation tombe dès que l'UNE d'elles voit une différence)

| # | Protection | Qui la porte | Elle voit | Elle ne voit pas |
|---|---|---|---|---|
| 1 | Instantané **montant + date** (existe déjà) | moteur | montant ou date changé et resté changé | une remise à l'identique ; nature, sens, extrémités |
| 2 | **Empreinte `realite`** (D-C30, D-C31 ; programmée, section 12) | moteur compare, application recopie | nature, sens, extrémités | une remise à l'identique ; les anciennes confirmations sans empreinte |
| 3 | **Numéro `revisionFinanciere`** (D-C34 A ; programmé, section 12) | application incrémente, moteur compare | toute modification de la réalité, **même remise à l'identique** | une modification que l'application n'a pas comptée |
| 4 | **Remise à « aucune »** (D-C34 B) | application (étape 3) | la même chose, avant le calcul | rien si l'application oublie : c'est pourquoi la 3 existe |

### 11.4 Règle de comparaison du numéro (VALIDÉE par le propriétaire le 16 décembre 2026, 15 h 29 UTC : P-1 à P-4)

- **Où** : `paiementAnticipe.revisionFinanciere` (numéro courant du fait) et `paiementAnticipe.confirmation.revisionFinanciere` (copie faite au geste). Facultatifs, entiers ≥ 1 ; toute autre valeur est **refusée avec une explication** (jamais devinée, jamais réparée). **Nom volontairement différent de `revision`** : `src/storage/types.ts` définit `revision` comme un numéro qui **augmente à chaque modification** (libellé compris) ; **le réutiliser violerait la précision impérative.**
- **Comparaison : « absent = 0 »**.

| Cas | Fait | Confirmation | Résultat |
|---|---|---|---|
| Anciennes données | absent | absent | **valide** sur montant et date (D-C31) |
| Confirmé, jamais modifié depuis | 3 | 3 | valide |
| Modifié puis **remis** | 5 | 3 | **tombe** (résout A-3) |
| Ancienne confirmation, fait ensuite modifié par la nouvelle application | 1 | absent | **tombe** (elle date d'avant) |
| Numéro du fait perdu | absent | 3 | **tombe** (jamais deviné) |
| Libellé corrigé | inchangé | inchangé | valide |

- Raison nouvelle `revision-modifiee`, testée **après** `modifie-depuis-la-confirmation` et `realite-modifiee` : l'ordre ne change que le **texte**, jamais les chiffres (vérifié : les trois raisons existantes donnent le même résultat).

### 11.5 Textes d'A9 validés le 16 décembre 2026 (exemple : assurance de 95,00 € du 22 janvier 2027 ; noms selon la nature : paiement, déplacement, remboursement, rentrée, avec les accords)

1. **Non confirmé** : « Le paiement de 95,00 € du 22 janvier 2027 est noté comme déjà fait, mais il n'est pas confirmé. Il n'est pas compté dans votre argent restant à ce jour. Vous pourrez le confirmer quand il aura eu lieu. » (rentrée : « La rentrée de 100,00 € du 18 janvier 2027 est notée comme déjà reçue, mais elle n'est pas confirmée. Elle n'est pas comptée dans votre argent restant à ce jour. Vous pourrez la confirmer quand vous l'aurez reçue. »)
2. **Avant le jour du paiement** : « Vous avez confirmé ce paiement de 95,00 € (22 janvier 2027) avant le jour du paiement : cela ne compte pas. Il n'est pas compté dans votre argent restant à ce jour. Vous pourrez le confirmer de nouveau à partir du 22 janvier 2027. »
3. **Après le jour du calcul** : « Vous avez confirmé ce paiement de 95,00 € (22 janvier 2027) à une date (le 24 janvier 2027) qui vient après le jour de ce calcul : elle ne compte pas encore. Il n'est pas compté dans votre argent restant à ce jour. »
4. **Montant ou date modifié** : « Ce paiement du 22 janvier 2027 a changé depuis votre confirmation (montant ou date). Il faut le confirmer de nouveau. En attendant, il n'est pas compté dans votre argent restant à ce jour. »
5. **Nature, sens ou autre réalité modifiée** (raison `realite-modifiee`) : « Ce paiement n'est plus le même qu'au moment de votre confirmation (par exemple, sa nature ou son sens a changé). Il faut le confirmer de nouveau. En attendant, il n'est pas compté dans votre argent restant à ce jour. »
6. **Numéro de révision différent** (raison `revision-modifiee`) : **texte NOUVEAU, VALIDÉ par le propriétaire le 16 décembre 2026 (15 h 29 UTC)** : « Ce paiement du 22 janvier 2027 a été modifié depuis votre confirmation. Il faut le confirmer de nouveau. En attendant, il n'est pas compté dans votre argent restant à ce jour. »

### 11.6 Vérifications exécutées le 16 décembre 2026 (lecture seule, CP-13, deux mois, calcul le 1ᵉʳ mars 2027 ; script hors dépôt `verifications/exemple11.ts`)

Une confirmation rendue caduque par le numéro a **exactement** les effets d'un fait « à confirmer » : elle est simulée par « aucune confirmation » (le numéro n'existe pas encore). Chiffres vérifiés à la main.

| Situation | Résultat | Cohérent |
|---|---|---|
| **Déclaration** « il me reste 297,32 » en janvier, confirmation valide ou caduque | report de février identique : part « sûre » 297,32, total 619,64, argent restant + report 2 389,64 ; janvier : 1 157,32 « exact » ou 1 252,32 « au plus » (+ 95,00) | oui : la déclaration ancre le report ; **une déclaration ne confirme jamais un paiement** |
| Déclaration « il me reste 300,00 » (écart figé +2,68) | mêmes résultats dans les deux cas (part 300,00, total 622,32) | oui : la caducité ne crée aucun écart |
| **Correction ultérieure** de 95,00 à 90,00 après la confirmation | reste libre de janvier 302,32 ; février : report 302,32 « non confirmé », total 624,64 ; janvier « au plus » 1 252,32 (référence confirmée : 1 162,32) ; argent restant + report 2 394,64, « au moins » (2 484,64 si non payé : + 90,00, le montant **corrigé**) | oui |
| Déclaration « 297,32 » posée **avant** la même correction | écart −5,00 signalé ; parts de février : 297,32 « sûre » + **5,00 « à vérifier »** ; total 624,64 = 297,32 + 5,00 + 322,32 | oui pour l'argent ; **le 5,00 « à vérifier » est dans « argent restant + report » : P-4** |
| Libellé corrigé | résultat identique à la référence | oui |
| **Report partiel** : déficit 102,68, « ne pas reporter » de 50,00, assurance non confirmée | report −52,68 ; argent restant + report 2 039,64 **identique au cas sans marqueur** ; 2 134,64 si non payé (+ 95,00) → « au moins » | oui : propagation conservée, aucun double comptage |
| **Report inconnu** + assurance non confirmée | argent restant « partiel » sans valeur ; argent restant + report absent | oui : jamais zéro |
| **Anciennes données** : aucune marque, ou ancienne confirmation sans numéro | résultats identiques (1 157,32 ; 2 389,64) | oui |
| Même effet quelle que soit la raison (calcul le 24 janvier) | « au plus » 1 865,02, total 297,32, un fait à confirmer, pour les trois raisons | oui |

**P-4 (VALIDÉ le 16 décembre 2026, 15 h 29 UTC ; programmé : section 12)** : tant que le report entrant contient une somme **« à vérifier »** (écart ouvert, F-5), le futur champ `argentRestantFiable` doit avoir le niveau **« insuffisant »** avec la raison `a-verifier`, la somme à vérifier restant **visible à côté** (jamais absorbée dans un chiffre).

### 11.7 Obligations pour l'étape 3 et pour Codex

1. **Un compteur à part** : `revisionFinanciere` ; **jamais** le `revision` du stockage (il monte aussi pour un libellé).
2. **Incrémenter seulement pour la réalité financière** (11.2) ; jamais pour le descriptif ; jamais en baisse ; corbeille et restauration ne comptent pas.
3. **À chaque modification de réalité, dans le même enregistrement** : incrémenter **et** remettre la confirmation à « aucune ». L'ancienne confirmation reste dans l'historique de l'application et n'est **jamais** renvoyée au moteur.
4. **À chaque confirmation (un geste distinct par fait, jamais en bloc)** : recopier le montant, la date du fait, le **numéro courant** et l'**empreinte** lue dans `faitsAConfirmer`. **Toute confirmation produite par l'étape 3 est COMPLÈTE.**
5. **Une confirmation ne naît que d'un geste de l'utilisateur** : jamais d'un import, d'une duplication, d'une restauration partielle, de « dépenses à jour » ni d'une déclaration « il me reste ». Dupliquer un fait ne copie ni son marqueur ni sa confirmation.
6. **Le moteur ne devine jamais** : si l'application oublie de compter une modification, il ne voit que montant, date et empreinte. Cette limite doit être **testée côté application** (modifier, remettre, vérifier que le numéro a monté de deux).
7. Lire `faitsAConfirmer` sur **toutes** les périodes ; **ne jamais afficher `avecReport.argentRestant` seul** ni sous l'étiquette « certain » ; afficher les textes d'A9 **validés** ; jamais « disponible » ni « en banque ».
8. Un fait **sans marqueur** se comporte comme avant : n'en poser un que pour un fait **déclaré payé par anticipation**.

## 12. Correction des anomalies A-1, A-2 et A-3 (décisions D-C30 à D-C34) : PROGRAMMÉE le 16 décembre 2026, pull request séparée n°31, FUSIONNÉE le 16 décembre 2026 (18 h 32 UTC, merge `183870f`)

**Autorisation (propriétaire, 16 décembre 2026, 15 h 29 UTC, puis 15 h 38 UTC après la fusion de la pull request n°30 et la vérification de `main` vert, commit `e60c8df`)** : programmer D-C30 à D-C34 dans une pull request séparée ; **1 412 tests existants conservés, tests avant programmation, propriétés financières, un million de cas et défauts volontaires, performances et taille comparées, anciennes données conservées, documents complets ; toute contradiction nouvelle signalée AVANT de modifier une règle validée ; aucune fusion à sa place ; lot 2C-3 non autorisé ; aucun raccordement ; 0 € de frais.** Les sommes « à vérifier » restent **distinctes**, jamais présentées comme disponibles ni utilisées pour les suggestions automatiques d'épargne ; les règles du calcul partiel sont respectées.

**Le lot 2C-2 est CLOS OFFICIELLEMENT par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves.**

### 12.1 Ce qui est livré (moteur seul, additif, aucun écran)

| Anomalie | Ce que fait le moteur maintenant |
|---|---|
| **A-1** (nature, sens, extrémités) | `ConfirmationPaiement.realite` (facultatif) : l'**empreinte** de la réalité du fait au moment de la confirmation (`nature`, `sens`, et pour un déplacement `de` / `vers` avec **genre ET identifiant** du budget). Si elle diffère de la réalité **actuelle** du fait, la confirmation tombe (raison `realite-modifiee`). Réalité actuelle : revenu / charge / crédit / épargne = la nature de la **ligne** (un crédit n'est pas une charge) ; rentrée, dépense, remboursement = leur genre ; déplacement = sens et extrémités. **Ne sont PAS de la réalité** (jamais de chute) : libellé, personne, catégorie, ventilation à total égal, lien d'un remboursement, rattachement d'un déplacement à une échéance d'épargne, rattachement d'un versement à une autre échéance **de même nature**. |
| **A-3** (modification remise à l'identique) | `PaiementAnticipe.revisionFinanciere` (numéro courant du fait, posé par l'**application**) et `ConfirmationPaiement.revisionFinanciere` (copie faite au geste). **Absent = 0** ; numéros différents → la confirmation tombe (raison `revision-modifiee`), y compris pour un numéro perdu. Entier ≥ 1 sinon **refusé avec une explication** (0, négatif, décimal, texte, `null`, `NaN`, infini, au-delà de `MAX_SAFE_INTEGER`). |
| **A-2** (`avecReport.argentRestant` sans fiabilité propre) | Champ **nouveau** `avecReport.argentRestantFiable` (un `MontantFiable`) et `avecReport.aVerifier` (centimes). **Le NOMBRE `avecReport.argentRestant` est conservé tel quel** (il n'est simplement plus présentable seul). Règles de D-C33 ci-dessous. |
| **D-C31 = A** | Liste **parallèle** `empreintesAConfirmer` (présente seulement quand `faitsAConfirmer` l'est) : pour chaque fait à confirmer, MÊME identifiant et MÊME ordre, son `realite` et son `revisionFinanciere` courant (absent si le fait n'en a pas). **Le geste de confirmation de l'étape 3 la recopie.** Une ancienne confirmation (sans empreinte ni numéro) reste valide sur le montant et la date. |
| **D-C32** | Les **six textes d'A9** validés, mot pour mot (rentrée, remboursement et déplacement : variantes DÉRIVÉES, voir 12.3). Le texte (3) donne maintenant la date de la confirmation. Les `donnees` d'A9 restent `{ reference, dateReelle, nature, raison }`. |

**Ordre des raisons** (il ne change que le TEXTE, jamais un chiffre : une confirmation caduque a **exactement** les effets d'un fait sans confirmation) : date du fait après le calcul → « prévu » ; sans marqueur → « réalisé » ; aucune confirmation → `non-confirme` ; montant ou date changé → `modifie-depuis-la-confirmation` ; empreinte différente → `realite-modifiee` ; numéro différent → `revision-modifiee` ; confirmation datée avant le jour du paiement → `confirmation-avant-la-date` ; datée après le calcul → `confirmation-apres-le-calcul` ; sinon « réalisé ».

**D-C33 = A (« argent restant + report »)** :
1. valeur = argent restant propre + report entrant ; **absente** (`null`) si l'un des deux est inconnu (jamais zéro) ; `argentRestantFiable` est `null` sans date de calcul ;
2. un fait « à confirmer » ou une échéance passée non saisie d'une période **antérieure** est déjà compté payé ou reçu par le report : son sens est **inversé** (sortie → « au moins », entrée → « au plus ») ; celui de la période **courante** est conservé (sortie → « au plus », entrée → « au moins ») ; **sens opposés → calcul partiel, sans valeur** ;
3. la règle repose sur l'**existence** du report, **pas sur un montant non nul** (un report de 0,00 € ou négatif propage aussi) ;
4. **aucune propagation** si une déclaration « il me reste X » retenue remplace le report (une déclaration **ne confirme jamais** un paiement), ni si un « ne pas reporter » annule **intégralement** le déficit propre ; un « ne pas reporter » **partiel** garde la propagation par prudence ;
5. une borne « au moins » exige des dépenses à jour sur toute la chaîne (R19.5), sinon calcul partiel (`depenses-non-a-jour`) ; un montant estimé dans la chaîne avec un manque, ou une période à vérifier / prévisionnelle : calcul partiel ;
6. **jamais « certain » dès qu'une période précède** (le niveau n'est copié que pour la première période du résultat) ;
7. **P-4** : une somme « à vérifier » dans le report (`report.aVerifier ≠ 0`) → calcul partiel, niveau « insuffisant », raison `a-verifier`, **aucune valeur** ; la somme est montrée **à côté** (`avecReport.aVerifier`), jamais absorbée dans un chiffre, jamais « disponible », **jamais utilisée pour une suggestion d'épargne** (le moteur n'en produit encore aucune). *Lecture retenue* : `aVerifier` = la somme « à vérifier » du report de la période (celle qui vient des périodes précédentes comprise) ; **lecture VALIDÉE par le propriétaire le 16 décembre 2026 (18 h 18 UTC)** ; origine des sommes et absence de double comptage : 12.3.

**Aucun terme ni chiffre existant ne change.** Sans marqueur, le résultat est celui d'avant, à deux **champs additifs** près : `avecReport.argentRestantFiable` et `avecReport.aVerifier` (toujours présents quand `avecReport` ne l'est pas `null`). `termes` ne gagne aucune clé. `faitsAConfirmer` garde la forme de la correction D-C29 (17 assertions existantes la figent).

### 12.2 Écarts avec le programme validé, dits avant toute fusion (acceptés par le propriétaire le 16 décembre 2026, 18 h 18 UTC : liste parallèle, nombre de tests, corrections de mes tests neufs)

1. **`empreintesAConfirmer` est une liste PARALLÈLE** (programme §3.2 : « réalité et numéro dans les entrées de `faitsAConfirmer` »). Ajouter des champs aux entrées existantes aurait cassé **17 assertions d'égalité stricte** des 1 412 tests existants, que je ne dois pas modifier. Effet pour l'étape 3 : lire les deux listes par identifiant (même ordre). **Validé par le propriétaire (16 décembre 2026, 18 h 18 UTC).**
2. **176 tests neufs, au-dessus des ≈ 100 prévus** (90 à 115) : les tableaux paramétrés (`it.each` : six faits types × six raisons, etc.) comptent un test par ligne. Aucun test n'a été ajouté « pour gonfler ».
3. **Tests écrits AVANT le code, commit `8ccf85c`** : 176 tests, **109 échecs attendus et 67 gardes-fous** (ils décrivent un comportement qui ne doit pas changer : ils passaient déjà). Résultats : `temps-2c/lot-2c-2/d-c30-d-c34/resultats/tests-avant-le-code.json` (hors dépôt).
4. **Corrections de MES tests neufs après le code (aucun chiffre attendu changé)** : (a) l'invariant « le nombre `avecReport.argentRestant` existe toujours » du test de propriétés était faux (il n'existe pas quand l'argent restant PROPRE du mois est en calcul partiel : règle du lot 2C-2, inchangée) ; il est devenu « le nombre vaut l'argent restant propre plus le report entrant, ou `null` quand le propre n'a pas de valeur » ; (b) la mutation « défaut 16 » (un calcul partiel porte une valeur) était sans effet quand le nombre était `null` : elle met maintenant `0` (un zéro pour un inconnu, qui doit être détecté) ; (c) la nullabilité de `argentRestantFiable` dans les aides de tirage. **Aucun test existant n'a été modifié.**

### 12.3 Textes dérivés et conséquences à connaître

- **Variantes des textes A9 par nature** (rentrée, remboursement, déplacement ; revenu = rentrée) : **dérivées par moi** des textes validés du paiement (seuls le nom et l'accord changent : « La rentrée de 100,00 € du 18 janvier 2027 est notée comme déjà reçue, mais elle n'est pas confirmée. Elle n'est pas comptée… Vous pourrez la confirmer quand vous l'aurez reçue. »). **Principe validé par le propriétaire (16 décembre 2026, 18 h 18 UTC), SOUS RÉSERVE de la validation TEXTUELLE de ces variantes (rentrée, remboursement, déplacement) avant tout affichage à l'écran : réserve toujours ouverte, à ne jamais lever sans lui.** Un test vérifie que le gabarit redonne exactement les six textes validés du paiement.
- **Conséquence de D-C30 = A** : corriger le **budget source ou destination** d'un déplacement confirmé fait **tomber** sa confirmation (avant : non). C'est voulu.
- **Limite écrite (D-C31 = A)** : une **ancienne** confirmation (sans empreinte ni numéro) ne voit **pas** un changement de nature ni une modification remise à l'identique ; le moteur ne devine jamais. Test dédié.
- **Origine des sommes « à vérifier » et absence de double comptage** (lecture prudente de `aVerifier` **validée** le 16 décembre 2026, 18 h 18 UTC, à documenter clairement). `avecReport.aVerifier` est la somme des parts « à vérifier » que porte le report de la période (`report.aVerifier`, celle des périodes précédentes comprise). Une part « à vérifier » ne naît que de **deux gestes enregistrés**, jamais d'une estimation du moteur : (1) une **déclaration** « il me reste X € » **plus basse** que ce que les faits soutiennent : la différence est « à vérifier » et l'écart est signalé ; (2) un « **ne pas reporter** » **plus grand** que le déficit propre de la période : l'excédent est « à vérifier ». Elle ne devient sûre que par un geste explicite (« je confirme ces X € »). **Elle est DÉJÀ comprise** dans `avecReport.entrant`, dans `avecReport.resteLibre` (= `report.total` = principal + non confirmé + à vérifier) et dans le nombre `avecReport.argentRestant` : c'est une **partie** de ces montants, montrée à côté, **jamais un montant en plus**. **Ne jamais l'additionner** à l'un d'eux, **ne jamais la retrancher deux fois**, ne jamais la présenter comme disponible ni l'utiliser pour une suggestion d'épargne. Exécuté (`verifications/origine-des-sommes-a-verifier.ts`, hors dépôt, données inventées) : déclaration de 297,32 € puis assurance corrigée de 95,00 à 90,00 € : principal 619,64 + non confirmé 0,00 + à vérifier 5,00 = total 624,64 ; entrant 302,32 (dont les 5,00) ; `argentRestantFiable` partiel, sans valeur, raison « a-verifier » ; « ne pas reporter » de 50,00 € sans aucun déficit : 322,32 + 297,32 + 50,00 = 669,64 ; témoin sans somme à vérifier : 619,64 et `argentRestantFiable` exact (2 389,64 €). La conservation (aucun argent créé ni perdu) est contrôlée depuis le lot 2C-1 sur des tirages dont une partie porte des sommes « à vérifier » (`report-proprietes.test.ts`).
- **Le moteur compare, il ne compte pas** : si l'application oublie d'incrémenter `revisionFinanciere` pour une modification de réalité, le moteur ne la voit que par le montant, la date et l'empreinte (obligations 12.5).

### 12.4 Résultats

- **Suite complète** (`npm run verifier`, 16 décembre 2026, code final `dcc5378`) : **93 fichiers, 1 588 tests sur 1 588 réussis** (1 412 existants **intacts** + 176 neufs), contrôle des données personnelles **OK** (258 fichiers), types **OK** ; `npm run build` **OK**. `git diff --name-status origin/main -- tests` ne montre que des ajouts (**aucun test existant modifié**) ; `non-regression-references.json` **non touché**.
- **Tests avant le code** (commit `8ccf85c`, tests seuls) : 176 tests lancés **avant** la moindre ligne de code : **109 échecs attendus et 67 gardes-fous** (ils décrivent un comportement qui ne doit pas changer). Chiffres attendus **calculés à la main** sur CP-13 (1 770,02 ; 1 865,02 ; 1 730,02 ; 1 810,02 ; 1 740,02 ; 1 870,02 ; 1 157,32 ; 297,32 ; 2 092,32 ; 2 389,64 ; 2 484,64 ; 1 252,32…) ou pris des tableaux validés ; **aucun chiffre attendu n'a été changé après le code**.
- **Un million de cas** (`KOMBIEN_CAS_ALEATOIRES=1000000`, les quatre fichiers qui importent `fiabilite.ts` : `revision-proprietes` (neuf), `anticipes-proprietes`, `fiabilite-proprietes`, `fiabilite-rejeu-niveau-active`) : **27 tests sur 27 réussis, aucun cas en échec**, **deux fois** : sur le code d'avant une petite optimisation sans changement de résultat (commit `c55053a`, 2 698 s) et sur le **code final** (`dcc5378`, 2 585 s). Journaux : `temps-2c/lot-2c-2/d-c30-d-c34/resultats/` (hors dépôt). Propriétés neuves : P-R1 l'état de chaque fait tiré est celui de la règle écrite (1 000 000 de faits) ; P-R2 une confirmation caduque a **exactement** les effets d'une confirmation absente ; P-R3 les entrées ne sont jamais écrites et le calcul est répétable ; P-R4 « argent restant + report » sur deux ou trois mois est celui d'une référence écrite autrement (par les extrêmes : tout payé, plus les corrections du dernier mois, sens inversé pour les périodes antérieures). **Les autres suites « un million » (temps 2A, 2B, report) n'importent pas `fiabilite.ts` et n'ont pas été relancées.**
- **Défauts volontaires** : **20 nouveaux défauts (23 tests), tous détectés** (empreinte oubliée, numéro oublié, texte qui incite, raison fausse, propagation oubliée, sens non inversé, valeur donnée à un calcul partiel, « certain » à tort, valeur décalée d'un centime…) ; ceux des lots précédents (dont les 22 de la correction D-C29) restent **tous détectés** (ils sont dans la suite).
- **Mutations du moteur : 22 sur 22 attrapées** (une erreur introduite à la main dans `fiabilite.ts` fait échouer au moins un test neuf, de 1 à 5 échecs chacune ; la source est restaurée à l'identique) : le sens oublié dans l'empreinte ; l'identifiant du budget oublié ; l'empreinte ou le numéro non comparés ; un numéro absent compté 1 au lieu de 0 ; le numéro 0 accepté ; l'héritage non inversé ou non remis à zéro par une déclaration ; « ne pas reporter » intégral non reconnu, ou partiel pris pour intégral ; « certain » copié après une période précédente ; la somme « à vérifier » ignorée ; le report non ajouté ; « dépenses à jour » des périodes précédentes ignoré ; un crédit pris pour une charge ; une rentrée prise pour un revenu ; le sens d'un déplacement toujours « sortie » ; l'ordre des empreintes ; la date de confirmation du texte (3). Script : `temps-2c/lot-2c-2/d-c30-d-c34/mesures/mutations.mjs`, résultats : `.../resultats/mutations.json` (hors dépôt).
- **Performances** (Node sur la machine de développement, **pas un téléphone** ; mêmes quatre simulations SIM-1 à SIM-4 ; `main` (`e60c8df`) mesuré **dans la même séance**, séries alternées avant/après ; médianes de 3 séries de 5 ou 7 mesures ; scripts hors dépôt dans `temps-2c/lot-2c-2/d-c30-d-c34/mesures/`) :

| Mesure (ms) | SIM-1 | SIM-2 | SIM-3 | SIM-4 |
|---|---|---|---|---|
| Fiabilité seule, avant | 0,56 | 1,72 | 3,19 | 4,32 |
| Fiabilité seule, après | 0,45 | 1,18 | 2,52 | 3,79 |
| Calcul complet avec fiabilité, sans option, avant | 12,9 | 41,4 | 162 | 331 |
| Calcul complet avec fiabilité, sans option, après | 9,95 | 40,0 | 151 | 336 |
| Pire cas SIM-4, tous les faits marqués et confirmés (25 mesures × 3, avant puis après) | | | | 29,3 → 23,6 |

  **Aucun recul important.** Lecture honnête du bruit : le calcul complet du lot 2C-1, que ce code n'appelle pas, varie de −38 % à +15 % d'une série à l'autre. **Première série (avant une petite optimisation) : la fiabilité seule paraissait plus lente de 22 à 48 % (de 0,4 à 5 ms) et le pire cas de SIM-4 de 30 à 40 % ; un profil du processeur a montré des copies d'objets inutiles (propagations `...{}`) ; elles ont été remplacées par des affectations (commit `dcc5378`, aucun changement de résultat) ; les séries suivantes ne montrent plus de recul.** **Taille sérialisée** du résultat : +0,00 à +0,02 Mo (SIM-1 0,34 → 0,34 ; SIM-2 1,40 → 1,41 ; SIM-3 4,11 → 4,13 ; SIM-4 7,73 → 7,74 Mo) pour les deux champs additifs de « argent restant + report » ; avec 1 fait sur 20 à confirmer : SIM-3 4,24 → 4,26 Mo, SIM-4 8,16 → 8,21 Mo (liste des empreintes). **Mémoire** : pic du processus de SIM-4 417 → 435 Mo (+4 %, mesuré sur Node : à vérifier sur téléphone, réserve existante). **Mesure sur téléphone NON refaite** (à sa demande seulement) ; elle reste une condition du raccordement. **Résultat sans option identique à celui du lot 2C-1** (hors `fiabiliteDetaillee`) : oui sur les quatre simulations.
- **Anciennes données conservées** : sans marqueur, ou avec une ancienne confirmation (ni empreinte ni numéro), le résultat est celui d'avant (tests dédiés, un vérificateur d'identité sur les quatre simulations et les 17 assertions existantes sur `faitsAConfirmer`).
- **Aucune dépendance, aucun script, aucun workflow, aucune sauvegarde, aucune protection modifiés** : seuls `src/engine/` (`types.ts`, `fiabilite-types.ts`, `fiabilite.ts`), `tests/unit/moteur/` (fichiers neufs) et les documents sont touchés.
- **Contrôles GitHub (vérifiés le 16 décembre 2026, après 18 h 20 UTC)** : « Contrôles, tests et construction » **réussi** sur `dcc5378` (fin 17 h 26 UTC) et sur `39c43a6` (fin 18 h 14 UTC), pull request `clean`. **Suite complète relancée sur `39c43a6` : 93 fichiers, 1 588 tests sur 1 588 réussis** ; journal JSON : `temps-2c/lot-2c-2/d-c30-d-c34/journaux/suite-complete-39c43a6.json` (hors dépôt).
- **Avis du propriétaire (16 décembre 2026, 18 h 18 UTC)** : favorable ; liste parallèle, lecture de `aVerifier` et écarts des tests **acceptés** ; **réserve ouverte : la validation textuelle des variantes d'A9 (rentrée, remboursement, déplacement) avant tout affichage**. **Reste au propriétaire** : relire et fusionner la pull request s'il est d'accord ; valider ces textes quand l'étape 3 les affichera ; décider de la suite (le lot 2C-2 est resté ouvert jusqu'à sa validation ; **lot 2C-3 non autorisé**). **Mise à jour du 16 décembre 2026 (19 h 01 UTC)** : le propriétaire a **clos officiellement le lot 2C-2** avec l'intégralité de ses réserves ; les variantes d'A9 seront validées **à l'étape 3, avant affichage** ; **toutes les obligations de la section 12.5 seront reprises dans le futur cahier de l'étape 3**.

### 12.5 Obligations pour l'étape 3 et pour Codex (mises à jour ; 11.7 reste valable)

> **Décision du propriétaire (16 décembre 2026, 19 h 01 UTC) : toutes les obligations de cette section 12.5 devront être reprises dans le futur cahier de l'étape 3.**

1. **Un compteur à part** : `revisionFinanciere` (entier ≥ 1, absent = 0) ; **jamais** le `revision` du stockage (il monte aussi pour un libellé). **+1 par ENREGISTREMENT** qui change au moins un élément de la réalité (montant, date, nature, sens, extrémités ; 11.2), jamais pour le descriptif, jamais en baisse ; une remise à la valeur d'origine est une nouvelle modification (+1).
2. **À chaque modification de réalité, dans le même enregistrement** : incrémenter **et** remettre `confirmation` à `null`. L'ancienne confirmation reste dans l'historique de l'application, **jamais** renvoyée au moteur.
3. **À chaque confirmation (un geste distinct par fait, jamais en bloc)** : lire **`faitsAConfirmer` ET `empreintesAConfirmer`** (même identifiant, même ordre) et recopier `montant`, `dateDuFait`, **`realite`** et **`revisionFinanciere`** ; `faiteLe` = le jour du geste (jamais avant le jour du paiement). **Toute confirmation produite par l'étape 3 est COMPLÈTE.**
4. **Une confirmation ne naît que d'un geste de l'utilisateur** : jamais d'un import, d'une duplication, d'une restauration partielle, de « dépenses à jour », d'une déclaration « il me reste X » ni de l'ouverture d'un écran.
5. **Ne jamais afficher `avecReport.argentRestant` seul** ni sous l'étiquette « certain » : afficher `avecReport.argentRestantFiable` (valeur absente en calcul partiel : montrer l'état, jamais zéro) et, **à côté**, `avecReport.aVerifier` s'il n'est pas nul ; une somme « à vérifier » n'est jamais « disponible » ni utilisée pour une suggestion d'épargne. **`aVerifier` est une partie DÉJÀ comprise dans `entrant`, `resteLibre` et `argentRestant` (12.3) : ne jamais l'additionner ni la soustraire une seconde fois ; dire d'où elle vient (déclaration plus basse que les faits, ou « ne pas reporter » au-delà du déficit).
6. **Tester côté application** : modifier un fait confirmé, le remettre à l'identique, vérifier que le numéro a monté de deux et que le fait est « à confirmer » ; corriger un libellé, vérifier que rien ne change.
7. Faire valider **TEXTUELLEMENT** par le propriétaire les **variantes de textes** d'A9 (rentrée, remboursement, déplacement : 12.3) **avant tout affichage** (réserve ouverte du 16 décembre 2026, 18 h 18 UTC ; **précisé le 16 décembre 2026, 19 h 01 UTC : à l'étape 3, avant affichage**). Jamais « disponible » ni « en banque ».
8. Un fait **sans marqueur** se comporte comme avant : ne poser un `paiementAnticipe` que sur un fait **déclaré payé par anticipation**.
