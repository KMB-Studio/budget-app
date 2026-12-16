# Correction D-C29 : fiche de relecture (paiement déclaré par anticipation, confirmation effective)

**À lire en premier pour toute reprise de cette correction, y compris par Codex.** **A9 et les six choix de la section 5 sont VALIDÉS par le propriétaire (16 décembre 2026, 11 h 45 UTC). Deux anomalies découvertes avant la fusion (section 10) seront corrigées dans une PULL REQUEST SÉPARÉE, non programmée à ce jour : le lot 2C-2 reste ouvert jusqu'à leur résolution.** Pull request **séparée** du lot 2C-2, **NON fusionnée** : le propriétaire la relit et la fusionne. Le lot 2C-2 **reste ouvert** jusqu'à sa validation. **Lot 2C-3 non autorisé. Aucun raccordement du moteur, aucun écran, aucune OCR, 0 € de frais.** Les six points de vigilance obligatoires avant tout raccordement restent en vigueur (aucun n'est levé).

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
- **Reste au propriétaire** : fusionner la pull request s'il est d'accord (A9 et les choix de la section 5 sont validés), puis décider de la **correction des deux anomalies de la section 10** (PR séparée, aucune programmation sans son autorisation). **Aucun autre lot n'est autorisé.**

## 10. Anomalies découvertes avant la fusion (16 décembre 2026) : correction dans une PULL REQUEST SÉPARÉE, NON programmée

**Décision du propriétaire (16 décembre 2026, 11 h 45 UTC)** : il valide A9 et les six choix de la section 5, retient une **pull request séparée** pour les deux anomalies ci-dessous, demande que **le lot 2C-2 reste ouvert jusqu'à leur résolution**, et exige : **1 412 tests existants conservés, tests avant programmation, aucune nouvelle programmation sans son autorisation**. Le programme de correction est **préparé** (document hors dépôt : `temps-2c/lot-2c-2/d-c29/programme-correction-anomalies.md`), **non validé, non programmé**. Les scripts qui ont produit les chiffres ci-dessous (données inventées, CP-13) sont hors dépôt : `temps-2c/lot-2c-2/d-c29/verifications/` (à lancer avec `npx vite-node`, sans rien modifier). **Toute reprise doit lire cette section avant de toucher à `etatDuFait` ou à `avecReport`.**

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

### Ce qui reste vrai (vérifié le 16 décembre 2026)
- Le fait ancien reste **listé et confirmable** dans sa période d'origine (id, date, montant, raison), même après plusieurs changements de période ; l'application doit lire cette liste sur **toutes** les périodes. Confirmé le 10 février (calcul le 1ᵉʳ mars) : résultat **identique** au cas sans marqueur. Calcul le 5 février : `confirmation-apres-le-calcul`.
- Le report issu d'une période avec un fait à confirmer reste « non confirmé » (jamais « sûr »).
- **Les 1 412 tests existants ne sont jamais modifiés ; `non-regression-references.json` n'est jamais régénéré.**
