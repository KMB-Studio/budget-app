# Moteur financier — temps 2C, lot 2C-2 (fiabilité, bornes « au plus / au moins », calcul partiel, trois montants, faits datés plus tard)

**Autorisé seul par le propriétaire le 15 décembre 2026 (13 h 12 UTC)**, après la validation de **D-C29 = A**. Le lot 2C-2 ne programme que : le niveau « certain » en **option** (R19.2, D-C25), le sens des manques (R19.4), les bornes et le calcul partiel (R19.5 à R19.7), la propagation par le report (R-C4, R-C5), la part « sûre » d'une période certaine (R-C2 cas 1), les **trois montants** de R18 (D-C26), les **faits datés après la date du calcul** (D-C29), l'inventaire R-C16 et l'avertissement A8. **Lot 2C-3 non autorisé. Aucun raccordement du moteur, aucun écran, aucun questionnaire, aucune OCR, 0 € de frais.** Le moteur reste **pur** et **non branché**.

> **KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.** Aucun avertissement de ce lot ne refuse un geste.

## Où est le code

| Fichier | Rôle |
|---|---|
| `src/engine/fiabilite-types.ts` | Types : `OptionsFiabilite`, `MontantFiable` (`etat`, `valeur`, `niveau`, `sens`, `deficitCertain`, `raisons`), `FiabilitePeriode`, `TroisMontants`, `FaitDatePlusTard`, `AvertissementFiabilite`, `BilanPeriodeFiabilite`, `ResultatFiabilite` |
| `src/engine/fiabilite.ts` | `ajouterFiabilite(resultatBudgets, { faits, faitsBudgets, options }, faitsReport?, optionsReport?, optionsFiabilite?)` et `calculerBilansAvecFiabilite(faits, faitsBudgets, faitsReport, options, optionsReport?, optionsFiabilite?)` |
| `src/engine/report-types.ts`, `src/engine/report.ts` | **Seul ajout au moteur existant** : option `periodesCertaines` de `OptionsReport` (R-C2 cas 1). Absente ou vide : le report est **strictement identique** à celui du lot 2C-1 |
| `src/engine/index.ts` | Exports additifs |
| `tests/unit/moteur/fiabilite-*.test.ts` (10 fichiers, 195 tests), `aides-fiabilite.ts`, `aides-fiabilite-tirages.ts` | Les tests, écrits **avant** le code (commit `8aad4b5`, puis `632e1c9`) |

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
| `partiel` | Sens opposés, montant estimé avec un manque, borne haute sans dépenses à jour, période « à vérifier », prévisionnelle, chaîne non fermée | **`null`** : jamais zéro, jamais un montant |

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
- **Le passage d'une date n'est jamais une preuve de paiement** : une échéance dont la date nominale est **strictement avant** la date du calcul et sans versement reste « attendue » (`echeancesPasseesNonConfirmees`) ; dernière ligne de R19.4 : **revenu → borne haute (+), charge ou épargne → borne basse (−)** pour « argent restant à ce jour » seulement.
- **Sans date de calcul** : `argentRestant` est `null` (jamais zéro, R11) et `juste` vaut `true` (rien à vérifier).

### Avertissements (`fiabiliteDetaillee.avertissements`, jamais un refus)

- **A5** étendu aux **dépenses datées après la date du calcul** (jusque-là seulement les versements et rentrées, temps 2A, inchangé) ;
- **A8** : dépenses « à jour » alors qu'**aucune dépense** n'est saisie, **une fois par période**.

## Choix de ma part, à confirmer par le propriétaire

Détail et raisons : `docs/etape-2c2-recette.md`, section 3.

## Prérequis de l'étape 3 et réserves

**Rien n'est affiché** : aucun écran. Quand l'application montrera ces montants, elle devra : ne **jamais** écrire « disponible », « en banque » ni « Il vous reste − X » ; ne montrer **aucune borne comme un montant** ; dire qu'un fait daté plus tard est « prévu » ; faire passer chaque écran par la grille en huit points. **Les six points de vigilance obligatoires avant tout raccordement restent en vigueur (aucun n'est levé)**, ainsi que les réserves du lot 2C-1 (limite mémoire provisoire, seuils de fluidité, rang des déclarations à l'étape 3, R24 et L8 au lot 2C-6).
