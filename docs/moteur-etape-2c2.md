# Moteur financier — temps 2C, lot 2C-2 (fiabilité, bornes « au plus / au moins », calcul partiel, trois montants, faits datés plus tard)

**Autorisé seul par le propriétaire le 15 décembre 2026 (13 h 12 UTC)**, après la validation de **D-C29 = A**. Le lot 2C-2 ne programme que : le niveau « certain » en **option** (R19.2, D-C25), le sens des manques (R19.4), les bornes et le calcul partiel (R19.5 à R19.7), la propagation par le report (R-C4, R-C5), la part « sûre » d'une période certaine (R-C2 cas 1), les **trois montants** de R18 (D-C26), les **faits datés après la date du calcul** (D-C29), l'inventaire R-C16 et l'avertissement A8. **Lot 2C-3 non autorisé. Aucun raccordement du moteur, aucun écran, aucun questionnaire, aucune OCR, 0 € de frais.** Le moteur reste **pur** et **non branché**.

> **KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.** Aucun avertissement de ce lot ne refuse un geste.

**Correction D-C29 (16 décembre 2026, pull request séparée n°30, FUSIONNÉE le 16 décembre 2026)** : une opération **déclarée payée par anticipation** doit être **confirmée effectivement** avant d'être considérée comme réalisée ; le passage de sa date ne suffit pas. **Fiche dédiée à lire en premier : `docs/etape-2c2-d-c29-recette.md`.** Les sections ci-dessous qui parlent du moteur « ACTUEL » décrivent le lot 2C-2 tel que fusionné (pull request n°29) ; la correction les complète sans les contredire (champ facultatif, sans lui rien ne change).

## Où est le code

| Fichier | Rôle |
|---|---|
| `src/engine/fiabilite-types.ts` | Types : `OptionsFiabilite`, `MontantFiable` (`etat`, `valeur`, `niveau`, `sens`, `deficitCertain`, `raisons`), `FiabilitePeriode`, `TroisMontants`, `FaitDatePlusTard`, `AvertissementFiabilite`, `BilanPeriodeFiabilite`, `ResultatFiabilite` ; **correction D-C29** : `RaisonAConfirmer`, `FaitAConfirmer`, terme `dejaSaisiAConfirmer?`, liste `faitsAConfirmer?`, code `'A9'` |
| `src/engine/fiabilite.ts` | `ajouterFiabilite(resultatBudgets, { faits, faitsBudgets, options }, faitsReport?, optionsReport?, optionsFiabilite?)` et `calculerBilansAvecFiabilite(faits, faitsBudgets, faitsReport, options, optionsReport?, optionsFiabilite?)` ; **correction D-C29** : `etatDuFait` (état d'un fait déclaré payé par anticipation), lecture des marqueurs, nouveau terme, A9 |
| `src/engine/types.ts`, `src/engine/budgets-types.ts` | **Correction D-C29, seul ajout aux types existants** : `ConfirmationPaiement`, `PaiementAnticipe` et le champ **facultatif** `paiementAnticipe?` sur `Versement`, `RentreeOccasionnelle`, `Depense`, `Deplacement`, `Remboursement` |
| `src/engine/report-types.ts`, `src/engine/report.ts` | **Seul ajout au moteur existant** : option `periodesCertaines` de `OptionsReport` (R-C2 cas 1). Absente ou vide : le report est **strictement identique** à celui du lot 2C-1 |
| `src/engine/index.ts` | Exports additifs |
| `tests/unit/moteur/fiabilite-*.test.ts` (10 fichiers, 195 tests), `aides-fiabilite.ts`, `aides-fiabilite-tirages.ts` | Les tests, écrits **avant** le code (commit `8aad4b5`, puis `632e1c9`) |
| `tests/unit/moteur/anticipes-*.test.ts` (3 fichiers, 111 tests neufs avec les aides), `aides-anticipes.ts`, `aides-anticipes-tirages.ts` | **Correction D-C29**, écrits **avant** le code (commit `64c99fe`) ; 1 412 tests au total |
| `tests/unit/moteur/realite-empreinte.test.ts`, `revision-financiere.test.ts`, `a9-textes-valides.test.ts`, `argent-restant-report.test.ts`, `revision-coherence.test.ts`, `revision-proprietes.test.ts`, `revision-defauts-volontaires.test.ts`, `aides-revision.ts`, `aides-revision-tirages.ts` | **Décisions D-C30 à D-C34** (pull request n°31) : 176 tests neufs, écrits **avant** le code (commit `8ccf85c`) ; 1 588 tests au total |

**Aucun fichier des temps 2A, 2B et 2C-1 n'est modifié**, hors les deux fichiers du report ci-dessus. **Aucun des 1 106 tests existants n'est touché** (aucun chiffre attendu changé) ; `non-regression-references.json` n'est **ni régénéré ni modifié**.

## Ce que le lot ajoute à chaque période

Chaque période garde **exactement** ses champs des temps 2A, 2B et 2C-1 et reçoit **un seul champ nouveau : `fiabiliteDetaillee`**. **Nom volontairement différent** : `BilanPeriode` (temps 2A) porte déjà `fiabilite` (`'insuffisant' | 'probable'`), conservé tel quel ; les deux coexistent.

`fiabiliteDetaillee` contient : `depensesAJour`, `sens`, `conditionsCertain` (les cinq conditions de R19.2 lues une à une), `propre` (reste libre propre), `total` (report compris), `faitsConnus` (toujours montrés), `trois` (les trois montants), `avertissements`.

### Un montant et sa fiabilité (`MontantFiable`)

| `etat` | Sens | `valeur` |
|---|---|---|
| `exact` | Aucun manque : un montant | le montant |
| `au-plus` | Tous les manques vont vers le **bas** (une charge, une épargne, un budget de plus) : borne haute | « tout ce qui est connu » (**pas un montant**) ; `deficitCertain` si elle est négative |
| `au-moins` | Tous les manques vont vers le **haut** (un revenu de plus) **et** dépenses à jour (condition e) : borne basse | idem |
| `partiel` | Sens opposés, montant estimé avec un manque, borne basse (« au moins ») sans dépenses à jour (condition (e) de R19.5), période « à vérifier », prévisionnelle, chaîne non fermée | **`null`** : jamais zéro, jamais un montant |

`niveau` : `certain` (**seulement** avec l'option `niveauCertain`, R19.2 entièrement remplie), `probable` (un montant d'après les saisies), `insuffisant` (borne, partiel, période à vérifier). **Une borne n'est jamais « disponible »** ; `resteLibre` reste absent d'une période qui n'a que des bornes.

### Le niveau « certain » (option `niveauCertain`, désactivée par défaut, D-C25 = A)

- **Sans l'option : résultat IDENTIQUE à celui du lot 2C-1**, hors le champ `fiabiliteDetaillee` (prouvé sur SIM-1 à SIM-4 et par `fiabilite-rejeu-niveau-active.test.ts`) ; aucun niveau n'est « certain ».
- **Avec l'option** : « certain » exige **cinq conditions** (`conditionsCertain`) : montants tous reçus ou payés (jamais attendus, estimés, inconnus ; aucun versement daté après la date du calcul), les quatre catégories déclarées complètes, dépenses à jour, aucune incohérence, période réelle (ni prévisionnelle ni provisoire). **Les totaux et les niveaux sont comparés ; la répartition principal / non confirmé peut changer seulement quand R-C2 cas 1 s'applique** (part née d'une période certaine = « sûre », au plus ce que son reste libre porte en propre ; jamais de l'argent déplacé non confirmé d'une autre période).
- **Un total « certain »** exige en plus : report connu, toute la chaîne depuis la dernière déclaration retenue certaine, période non « à vérifier », `ecartNonResolu` faux (une **déclaration ambiguë** l'empêche donc), aucune somme à vérifier, toutes les parts sortantes `sur` ou `deficit`.
- **Reste prévisionnel et reste libre ne sont jamais « certains »** (plafond « probable » : ils contiennent des réservations de budgets). Seul « argent restant à ce jour » peut l'être.

### Les trois montants (R18, D-C26 = A, D-C29 = A)

`trois` donne, avec `dateDuCalcul` (le paramètre `options.aujourdhui`) : **argent restant à ce jour** (reçu − sorti à ce jour, report et cumulés compris, sans ce qui reste à payer), **reste prévisionnel**, **reste libre**, leurs `natures` (toutes « calculé d'après les saisies » : jamais « en banque »), `termes` et `avecReport`. **Chaîne vérifiée au centime** (`termes.juste`, calculée de deux façons indépendantes) :

`argent restant + revenus à venir − charges à venir − épargne à venir + faits déjà saisis datés plus tard (net) = reste prévisionnel` ; `reste prévisionnel − budgets restants = reste libre`. Exemple CP-13 : **1 925,00 → 1 157,32 → 297,32**.

- **D-C29 = A** : un fait saisi **daté après la date du calcul** est **prévu, jamais réalisé** (`faitsDatesPlusTard`) ; exclu de « argent restant à ce jour », de « certain » et des bornes ; il entre dans le terme `dejaSaisiDatePlusTard`. **Le reste libre et le reste prévisionnel ne changent pas** (comportement du temps 2A conservé).
- **Correction D-C29 (16 décembre 2026) : un fait déclaré payé par anticipation reste « à confirmer » tant qu'aucune confirmation EFFECTIVE n'existe** (champ facultatif `paiementAnticipe`, posé par l'application ; confirmation le jour du paiement autorisée, jamais avant ; toute modification du montant ou de la date la fait tomber). Il est **exclu** de « argent restant à ce jour », compté dans le nouveau terme `dejaSaisiAConfirmer` (la chaîne se referme toujours au centime), **listé** dans `faitsAConfirmer`, signalé par l'avertissement **A9**, et il empêche le niveau « certain ». « Argent restant » devient une **borne** (sortie : « au plus » ; entrée : « au moins » avec dépenses à jour ; sens opposés : **calcul partiel**, aucune valeur). **Reste libre, reste prévisionnel, report et déficit ne changent pas.** Détail et tableau d'états : `docs/etape-2c2-d-c29-recette.md`, section 2.
- **Le passage d'une date n'est jamais une preuve de paiement** : une échéance dont la date nominale est **strictement avant** la date du calcul et sans versement reste « attendue » (`echeancesPasseesNonConfirmees`) ; dernière ligne de R19.4 : **revenu → borne haute (+), charge ou épargne → borne basse (−)** pour « argent restant à ce jour » seulement.
- **Sans date de calcul** : `argentRestant` est `null` (jamais zéro, R11) et `juste` vaut `true` (rien à vérifier).

### Avertissements (`fiabiliteDetaillee.avertissements`, jamais un refus)

- **A5** étendu aux **dépenses datées après la date du calcul** (jusque-là seulement les versements et rentrées, temps 2A, inchangé) ;
- **A8** : dépenses « à jour » alors qu'**aucune dépense** n'est saisie, **une fois par période**.
- **A9** (correction D-C29, **numéro proposé, à confirmer par le propriétaire**) : un paiement déclaré par anticipation attend sa confirmation ; un par fait, seulement avec une date de calcul ; une question et une invitation, jamais un refus.

## Ajouts des décisions D-C30 à D-C34 (16 décembre 2026, pull request séparée n°31, FUSIONNÉE le 16 décembre 2026, 18 h 32 UTC)

Tout est **additif** (aucun champ existant ne change ; sans marqueur, le résultat est celui d'avant, à deux champs près). **Fiche à lire en premier : `docs/etape-2c2-d-c29-recette.md`, section 12.**

- `ConfirmationPaiement.realite?` (empreinte : nature, sens, extrémités d'un déplacement) et `ConfirmationPaiement.revisionFinanciere?` ; `PaiementAnticipe.revisionFinanciere?` (numéro courant, posé par l'application ; absent = 0). Types `RealiteDuFait`, `NatureDuFait`, `ExtremiteDeRealite` (`types.ts`).
- Raisons nouvelles `realite-modifiee` et `revision-modifiee` (une confirmation caduque a **exactement** les effets d'une confirmation absente ; seul le texte d'A9 change).
- `TroisMontants.empreintesAConfirmer?` : liste **parallèle** de `faitsAConfirmer` (mêmes identifiants, même ordre) que le geste de confirmation de l'étape 3 recopie.
- `TroisMontantsAvecReport.argentRestantFiable` (un `MontantFiable` ou `null` sans date de calcul) et `TroisMontantsAvecReport.aVerifier` : **ne jamais afficher `avecReport.argentRestant` seul** (le nombre est conservé tel quel).
- Les six textes d'A9 validés (D-C32), avec les variantes par nature à confirmer.

## Choix de ma part, à confirmer par le propriétaire

Détail et raisons : `docs/etape-2c2-recette.md`, section 3.

## Réserves à connaître avant toute reprise (15 décembre 2026, demandées par le propriétaire)

1. **Excédent d'un « ne pas reporter » : réexamen OBLIGATOIRE au lot 2C-6.** Avec l'option `niveauCertain`, une part sûre absorbe d'abord un déficit (R10.3) ; l'excédent d'un « ne pas reporter » devient « à vérifier » (exemple : 44,64 €, `docs/etape-2c2-recette.md`, section 3, point 1). Comportement prudent **validé dans son principe** : **ne pas le modifier avant ce réexamen**. Le total ne change jamais, aucun déficit n'est masqué.
2. **Ces sommes « à vérifier »** gardent leur **période d'origine** (celle du geste : le mois 2 dans l'exemple, vérifié par un test) et leur statut ; `ecartNonResolu` reste **vrai** tant qu'elles ne sont pas confirmées explicitement (F-5, F-6). **Le moteur ne produit encore aucune suggestion d'épargne** : le lot qui en produira (R24) **doit** exclure toute part « à vérifier » et lire `ecartNonResolu`.
3. **Bornes (R19.5).** « Au plus » : (a) tous les manques vers le bas, (b) revenus complets, (c) aucun montant estimé, (d) aucun manque négatif ; elle **ne dépend pas** des dépenses à jour (une dépense oubliée ne peut que baisser le résultat). « Au moins » : les mêmes conditions en sens inverse (charges, épargne prévue et budgets complets) **plus (e) dépenses à jour**, ou période non commencée. La valeur d'une borne est calculée avec les manques comptés pour zéro **dans ce calcul seulement** : jamais un montant, jamais « disponible ». Un calcul partiel n'a **aucune** valeur (`null`).
4. **Le passage d'une date ne confirme rien.** Une échéance sans versement saisi reste « attendue ». Une confirmation de dépenses ne se prolonge jamais d'elle-même. « Certain » exige toujours des dépenses à jour. **Un versement saisi « payé » avec une date future** est « prévu » (avertissement A5). **Précision du propriétaire (15 décembre 2026, 15 h 28 UTC) : une opération déclarée payée par anticipation doit être confirmée effectivement avant d'être considérée comme réalisée ; le passage de sa date ne suffit pas. PROGRAMMÉE le 16 décembre 2026 dans une pull request SÉPARÉE (n°30, fusionnée le même jour)** : sur la version fusionnée du lot 2C-2 (pull request n°29), le moteur comptait « réalisé » un versement déclaré payé dès que la date du calcul atteignait sa date ; **la correction ne change rien pour les faits sans marqueur** (anciennes données conservées, le moteur ne devine jamais). Voir `docs/etape-2c2-d-c29-recette.md`. **Le lot 2C-2 est CLOS OFFICIELLEMENT par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves.**
5. **« Certain » ne veut pas dire « exact »** : les points de vigilance 1, 4, 5 et 6 sont invisibles au moteur ; **les six points de vigilance restent obligatoires avant tout raccordement**.
6. **Deux tests ajoutés après le code** (« un mois certain dont le reste libre porte de l'argent non confirmé garde cette part non confirmée » ; « DIFFICULTÉ SIGNALÉE ») : écart à la méthode, validé dans son principe par le propriétaire le 15 décembre 2026. **Ne jamais changer leurs chiffres sans lui.**
7. **Option désactivée par défaut** : l'activer avant le raccordement demande une **décision écrite** du propriétaire. **Mesure sur téléphone du lot 2C-2 non refaite** (le temps du moteur n'a pas reculé sur la machine de développement).

8. **Anomalie A-1 de la correction D-C29 (16 décembre 2026) : CORRIGÉE (D-C30, D-C31) dans la pull request n°31, fusionnée le 16 décembre 2026.** Elle était : une confirmation ne tombe que pour une modification du **montant** ou de la **date** ; un changement de **nature**, de **sens** (déplacement) ou de **rattachement à une échéance d'une autre nature** (versement) la laisse valide alors que la réalité financière change. Détail et chiffres : `docs/etape-2c2-d-c29-recette.md`, section 10.
9. **Anomalie A-2 (16 décembre 2026) : CORRIGÉE (D-C33) dans la pull request n°31, fusionnée le 16 décembre 2026** : lire `avecReport.argentRestantFiable`. Elle était : `trois.avecReport.argentRestant` n'a **aucune fiabilité propre** (il contient le report, qui compte déjà un fait « à confirmer » ou une échéance passée non saisie comme dépensé). **Ne jamais l'afficher seul ni sous l'étiquette « certain » de l'argent restant.** Même section 10.
10. **Anomalie A-3 (16 décembre 2026, 11 h 58 UTC) : CORRIGÉE (D-C34) dans la pull request n°31, fusionnée le 16 décembre 2026.** Elle était : un fait modifié puis **remis à ses valeurs initiales** redevient valide avec l'ancienne confirmation (le moteur n'a pas de mémoire) ; correction D-C34 = A + B (révision financière) : `docs/etape-2c2-d-c29-recette.md`, sections 10 à 12.
11. **Le lot 2C-2 est CLOS OFFICIELLEMENT par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves** (il était resté ouvert jusqu'à la correction de A-1, A-2 et A-3 : 16 décembre 2026, 11 h 45, 11 h 58 et 15 h 29 UTC). Aucun autre lot n'est autorisé.

## Prérequis de l'étape 3 et réserves

**Confirmations de paiements anticipés (décisions du 16 décembre 2026, programmées dans la pull request n°31, obligations complètes : `docs/etape-2c2-d-c29-recette.md`, sections 11.7 et 12.5)** : l'application devra tenir un compteur `revisionFinanciere` **distinct** du `revision` du stockage, l'incrémenter **seulement** quand la réalité financière d'un fait change (jamais pour un libellé), remettre la confirmation à « aucune » dans le même enregistrement, et recopier montant, date, numéro et empreinte à chaque confirmation (geste distinct par fait). **Le moteur seul ne peut pas détecter une modification passée si l'application ne met pas à jour la révision.** Détail : `docs/etape-2c2-d-c29-recette.md`, section 11.

**Rien n'est affiché** : aucun écran. Quand l'application montrera ces montants, elle devra : ne **jamais** écrire « disponible », « en banque » ni « Il vous reste − X » ; ne montrer **aucune borne comme un montant** ; dire qu'un fait daté plus tard est « prévu » ; faire passer chaque écran par la grille en huit points. **Les six points de vigilance obligatoires avant tout raccordement restent en vigueur (aucun n'est levé)**, ainsi que les réserves du lot 2C-1 (limite mémoire provisoire, seuils de fluidité, rang des déclarations à l'étape 3, R24 et L8 au lot 2C-6).
