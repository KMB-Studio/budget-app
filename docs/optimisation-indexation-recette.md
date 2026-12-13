# Fiche de relecture : optimisation du moteur par indexation (pull request technique, 13 décembre 2026)

**À lire en 5 minutes.** Cette pull request est **technique** : elle rend le moteur plus rapide **sans changer un seul résultat**. Elle a été autorisée par le propriétaire le 13 décembre 2026 (07 h 42 UTC), après la fusion des pull requests n°19 et n°20, à six conditions (section 1). Elle ne branche **rien** sur l'application, ne programme **aucun** lot 2C-2, ne modifie **aucune** règle de calcul et **aucun** des 1 043 tests existants.

> **KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.** Rien ici ne change ce que KOMBIEN dit ou calcule : seul le temps de calcul baisse.

## 1. Les six conditions du propriétaire et où les vérifier

| Condition | Résultat | Où le vérifier |
|---|---|---|
| **1 043 tests existants conservés** | **Oui, aucun n'est modifié** (0 ligne supprimée dans `tests/`, 12 tests nouveaux s'y ajoutent) | `git diff --numstat origin/main -- tests` |
| **Résultats strictement identiques** | **Oui** : même résultat complet, champ par champ, `-0` distingué de `0`, même ordre des listes et des clés ; mêmes refus avec les mêmes messages | section 3 |
| **Comparaison intégrale des quatre simulations** (1, 3, 5, 10 ans) | **Oui** : 8 calculs comparés par simulation (budgets, report, report sans fait, report seul, correction ancienne, ajout en cours, confirmation au milieu, retrait des confirmations) | section 3 |
| **Performances et consommation mémoire** | Mesurées avant/après avec les **mêmes scripts** que la mesure zéro : gains de 1,3 × (1 an) à 11 × (10 ans) ; mémoire **inchangée** | sections 4 et 5 |
| **Accumulation des sommes non confirmées** | **Surveillée** : mêmes listes, mêmes totaux, même taille de résultat, avant et après | section 6 |
| **Nouvelle mesure sur téléphone avant le raccordement** | **Pas encore faite** : page prête (section 8). C'est une condition du **raccordement**, pas de cette fusion | section 8 |

## 2. Ce qui a changé dans le code (deux fichiers du moteur, aucun autre)

`git diff --stat origin/main -- src` : **`src/engine/budgets.ts`** et **`src/engine/deplacements.ts`** seulement (133 lignes ajoutées, 20 supprimées). Rien d'autre dans `src/`.

- **Des index à la place de recherches répétées** (`budgets.ts`) : au lieu de parcourir toute la liste pour chaque remboursement, ticket, bon ou charge (`filter`, `find`, `some`), le moteur construit **une fois** un index (une table « identifiant → éléments », dans le même ordre qu'avant). Six endroits : attributions par dépense, dépenses sans ticket par date, saisie d'origine par identifiant, remboursements par dépense (coût net), usages de chaque bon (crédit des bons et K11), lignes de charges par identifiant.
- **Des morceaux d'argent mieux traités** (`deplacements.ts`) : `fusionnerMorceaux` ne refait plus ni fusion ni tri quand les morceaux sont **déjà rangés** (c'est presque toujours le cas, puisqu'elle les range elle-même) ; `prelever` fait **deux passes** (d'abord ceux qui passent en premier, puis les autres) au lieu d'un tri, ce qui donne **exactement le même ordre** parce que les origines sont uniques. Les entrées que le moteur ne fabrique jamais (morceaux vides, négatifs, désordre, doublons, montant à prélever nul ou négatif) suivent l'ancien chemin et sont testées une à une.
- **Jamais de résultat stocké** : les index sont recalculés à chaque calcul et jetés ensuite ; **le statut d'une somme reste toujours recalculé, jamais stocké**. Aucune règle financière, aucun texte, aucun message d'erreur n'est touché.

## 3. Preuves que les résultats sont identiques

- **Méthode « tests avant programmation »** : le commit `7f48939` contient **les tests seuls** (8 tests, un script de génération, des références) ; les références ont été prises sur **le moteur de main au merge `6585fb0`**, jamais sur le nouveau code. Ces tests **passaient sur l'ancien moteur avant la première ligne d'optimisation** (c'est leur point de départ), puis sur le nouveau, **sans changer un seul chiffre attendu** (les empreintes des quatre simulations sont **restées exactement les mêmes** quand les tirages ont été complétés plus tard).
- **Complétés ensuite, dit clairement** : j'ai vérifié les tests en introduisant **17 écarts volontaires** dans le moteur (un centime en trop, un ordre inversé, un candidat oublié, une dépense supprimée comptée, etc., voir `ecarts-volontaires.json`). **13 sont détectés** par les tests. Au premier essai, 3 écarts sur 9 passaient sans alerte ; cela m'a montré **deux trous de couverture** : (1) les tirages ne donnaient jamais **plusieurs dépenses payées avec le même bon** (un écart sur le total d'un bon passait) ; (2) les chemins rapides des morceaux n'étaient atteints que par les entrées que le moteur fabrique lui-même (trou que j'ai aussi vu en relisant le code). J'ai donc ajouté `non-regression-morceaux.test.ts` (4 tests : le **code de main recopié mot pour mot** sert d'étalon sur 20 000 fusions et 60 000 prélèvements tirés au hasard) et complété les tirages (références **toujours prises sur le moteur de main** ; K11 est passé de 119 à 329 mondes couverts). Cette partie a donc été écrite **après** le code qu'elle vérifie, ce que la méthode du propriétaire demande d'éviter : je le dis ici.
- **4 écarts volontaires restent sans effet possible**, et je l'explique plutôt que de le cacher : l'ordre des attributions d'**une même dépense** (ses parts sont toujours dans la même période, avec des références distinctes), l'ordre des remboursements d'une même charge (**retrié par date puis identifiant juste après**), et « première ou dernière » ligne ou dépense de même identifiant (**le moteur refuse déjà les identifiants en double**, message identique avant et après).
- **Comparaison intégrale hors dépôt** (`comparer-ancien-nouveau.mts`, dans le dossier de mesures) : les deux moteurs tournent **dans le même processus** sur les mêmes entrées ; **tout le résultat** est comparé champ par champ (pas une empreinte) ; les données d'entrée sont aussi vérifiées **non modifiées** par chaque moteur. Résultat : **4 simulations (1, 3, 5, 10 ans) × 8 calculs : 0 écart ; 240 000 mondes tirés au hasard** (tickets, bons, remboursements de toutes sortes, K8, déplacements, espèces, confirmations, doublons, faits invalides) : **233 233 calculés (466 466 comparaisons intégrales : budgets, puis report), environ 1,1 milliard de valeurs comparées, 0 écart ; 6 767 refus identiques** (même message). Le comparateur lui-même est vérifié : avec un écart de **8 centimes** introduit exprès, il le trouve et dit où.

## 4. Gains de vitesse réels (machine de développement : 4 cœurs partagés, Node 22 ; bruit de 10 à 20 %)

Calcul complet depuis zéro, **médiane de 7 mesures**, mêmes scripts que la mesure zéro (`mesure-zero.mjs`, `mesure-report.mjs`) :

| Simulation | Avant | Après | Gain |
|---|---|---|---|
| SIM-1 (1 an, 12 périodes) | 15 ms | 12 ms | 1,3 × |
| SIM-2 (3 ans, 37 périodes) | 99 ms | 42 ms | 2,3 × |
| SIM-3 (5 ans, 130 périodes) | 632 ms | 143 ms | 4,4 × |
| SIM-4 (10 ans, 121 périodes) | **2,96 s** | **0,36 s** | **8,3 à 10,9 ×** selon la mesure |
| Contrainte hors demande : 20 ans, 241 périodes | 15,9 s | 1,46 s | 11 × |

Les cinq gestes (correction ancienne, ajout en période en cours, confirmation au milieu, retrait des confirmations, avec ou sans report) gagnent autant : 9 à 11 × sur 10 ans. Le report seul (`report.ts`, **non modifié**) reste inchangé (moins d'une milliseconde).

**Chromium, processeur ralenti (émulation sur le serveur, ce n'est pas un téléphone)**, calcul complet avec report :

| Simulation | ×1 avant → après | ×4 avant → après |
|---|---|---|
| SIM-2 (3 ans) | 79 → 34 ms | 373 → 164 ms |
| SIM-3 (5 ans) | 659 → 146 ms | 3 305 → 721 ms |
| SIM-4 (10 ans) | 2 363 → 303 ms | **14 408 → 1 412 ms** |

## 5. Consommation mémoire (un processus neuf par jeu, `mesure-memoire.mjs`)

- **Mémoire gardée par le résultat** (après nettoyage) : **identique** (SIM-4 : 6,15 Mo avant, 6,12 Mo après ; 20 ans : 11,84 Mo des deux côtés). **Taille du résultat sérialisé : identique** (7,54 Mo sur 10 ans, 15,09 Mo sur 20 ans, mêmes empreintes).
- **Pic pendant le calcul** : même ordre de grandeur et **variable d'un essai à l'autre** (SIM-4 : 55 contre 53 Mo ; 7 calculs de suite : pic du tas de 96 à 149 Mo avant, 114 à 138 Mo après ; pic du processus 223 à 273 Mo avant, 219 à 246 Mo après). **Aucune hausse systématique**, **aucune baisse non plus** : l'optimisation ne vise pas la mémoire. Le ramasse-miettes travaille **3,7 fois moins** (SIM-4 : 86 nettoyages avant, 23 après).
- Une mesure en boucle (`mesure-zero.mjs`) a affiché un pic du processus plus haut après (367 contre 259 Mo) ; je l'attribue au **moment** où le ramasse-miettes passe (un calcul plus court laisse moins de temps entre deux nettoyages), car elle n'est pas reproduite quand chaque jeu a son processus. Je ne peux pas l'exclure à 100 % : **à regarder sur téléphone**.

## 6. Accumulation des sommes non confirmées (`surveillance-sommes-non-confirmees.mjs`)

- Un budget garde **un morceau par période d'origine** tant qu'elle n'est pas confirmée : la plus longue liste d'un budget vaut **12, 37, 130, 121 puis 241 morceaux** (1, 3, 5, 10 et 20 ans), **identique avant et après** ; la part de report la plus longue (6 parts) et les **sommes non confirmées en fin de chaîne** (par exemple **214 494,36 €** sur SIM-4) sont **identiques au centime** ; l'empreinte du résultat complet est la même.
- **Pire cas du report seul** (aucune déclaration, une part de plus à chaque période) : **121 périodes 0,99 Mo, 484 périodes 14,72 Mo, 1 210 périodes 90,52 Mo, identiques avant et après** (`report.ts` n'est pas modifié). **La croissance reste en carré** : cette optimisation ne la change pas (limite 2 du lot 2C-1).

## 7. Limites (rien n'est caché)

1. **Pas de gain pour un petit usage** (1 an : 15 → 12 ms) : il n'y avait rien à gagner.
2. **La croissance n'est pas devenue linéaire** : de 10 à 20 ans (deux fois plus de périodes), le temps est multiplié par **4,5** (0,32 s → 1,46 s). La cause est le modèle lui-même (chaque budget garde un morceau par période d'origine et chaque période les reparcourt) : la changer serait un **changement de structure**, pas une indexation, et plus risqué. **Non fait.**
3. **Aucun téléphone mesuré** : 0,3 s sur le serveur, environ 1,4 s sur un processeur ralenti quatre fois pour dix ans d'utilisation. **Aucun seuil de fluidité n'a été décidé** : à fixer par écrit avec le propriétaire après la mesure sur son téléphone.
4. Les mesures sont faites sur un serveur partagé (bruit de 10 à 20 %) ; **Chromium ralenti est une émulation**.
5. La comparaison couvre **des millions d'entrées inventées, pas toutes les entrées possibles** ; la preuve est un très gros échantillon plus des tests ciblés, pas une démonstration mathématique.
6. **Rien n'est branché** : le moteur reste pur et non raccordé ; **les six points de vigilance obligatoires avant raccordement restent en vigueur** (aucun n'est levé).

## 8. Mesure sur téléphone (condition du raccordement)

Une **page unique** (`KOMBIEN_Mesure_vitesse_moteur_telephone.html`, hors dépôt, aucune donnée envoyée ni enregistrée) chronomètre sur l'appareil les quatre simulations avec le moteur actuel et, au choix, avec **l'ancien moteur** (pour voir la différence sur ce téléphone), et **vérifie que le résultat est identique à la référence** de main. Résultat à envoyer en capture d'écran. **Les mesures sur le serveur ne remplacent pas ce test.**

## 9. Ce qui n'est pas dans cette pull request

Aucune règle, aucun texte, aucun écran, aucun lot 2C-2, aucune modification de `report.ts` ni de `CLAUDE.md` hors une courte mention, aucun raccordement, aucune dépendance, **aucune fusion de ma part**.

*Fichiers de mesure (hors dépôt)* : dossier `kombien/temps-2c/optimisation/` de la bibliothèque du projet (`mesures/`, `resultats/`).
