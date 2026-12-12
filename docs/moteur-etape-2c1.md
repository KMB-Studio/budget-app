# Moteur financier — temps 2C, lot 2C-1 (report entre les périodes, « il me reste X », déficit non reporté)

**Autorisé seul par le propriétaire le 12 décembre 2026 (10 h 43 UTC)**, après la validation de la V1.38 et de la décision **D-C19 = A** : le lot 2C-1 ne programme que le **report** (R10, R12.3, R-C1, R-C3 à R-C7), le **« reste déclaré »** (R10.5) et le **déficit « non reporté »** (R10.6, troisième façon). **Aucun autre lot, aucun raccordement à l'application, aucun développement du questionnaire ni de l'OCR.** Le moteur reste **pur** (aucun écran, stockage, horloge ni hasard) et **n'est pas branché**.

> **KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.** Le report ne refuse **aucun** geste : il signale un écart, il ne bloque rien.

## Où est le code

| Fichier | Rôle |
|---|---|
| `src/engine/report-types.ts` | Types des faits (`DeclarationReste`, `TraitementDeficit`, `ConfirmationEcart`, `FaitsReport`) et du résultat (`ReportPeriode`, `BilanPeriodeReport`, `ResultatReport`) |
| `src/engine/report.ts` | `ajouterReport(resultatBudgets, faitsReport)` (le report seul, sur un résultat déjà calculé) et `calculerBilansAvecReport(faits, faitsBudgets, faitsReport, options)` (les deux temps à la suite) |
| `src/engine/index.ts` | Quatre lignes d’exports **additifs** ; rien d'existant n'est modifié |
| `tests/unit/moteur/report-*.test.ts` (4 fichiers, 115 tests), `aides-report.ts`, `aides-report-tirages.ts` | Les tests, écrits **avant** le code (méthode du 9 décembre 2026) |

**Aucun fichier du moteur des temps 2A et 2B n'est modifié** (`git diff --stat origin/main -- src` : seuls `index.ts` (+4 lignes), `report.ts` et `report-types.ts`). **Aucun des 928 tests existants n'est touché.**

## Ce que fait le report

Le report est un calcul **après** celui des temps 2A et 2B : il lit le **reste libre propre** de chaque période (celui du moteur des budgets, déplacements et remboursements compris) et **n'en change aucun chiffre** : chaque période du résultat est exactement celle du moteur des budgets **plus** un champ `report` (un test compare le résultat période par période, à la virgule près).

**Le report est un ensemble de parts**, chacune avec sa **période d'origine** et son **statut**, jamais saisi, toujours recalculé :

| Statut | Ce que c'est | Comment il naît |
|---|---|---|
| `sur` | Somme confirmée | **Seulement** par une déclaration « il me reste X € » (R10.5) ou par « Je confirme ces X € » sur une somme à vérifier (F-5) |
| `non-confirme` | Le reste libre propre positif d'une période, tant que rien ne l'a confirmé | Automatique (D-C19 = A : **tout ce qui n'est pas déclaré est non confirmé**) |
| `a-verifier` | Somme à part, **jamais utilisable sans confirmation explicite** | Écart « les faits soutiennent plus que le confirmé » (F-5) ; excédent d'un « ne pas reporter » qui dépasse le déficit |
| `deficit` | Part négative, sans statut | Un reste libre propre négatif, après que les parts **sûres** (les plus anciennes d'abord) l'ont absorbé |

**Ce que montre chaque période** : le **montant principal** (total moins le non confirmé des périodes précédentes et moins les sommes à vérifier ; **un déficit y reste toujours**), le **report non confirmé** à part, les **sommes à vérifier** à part, le **total** (= principal + non confirmé + à vérifier), les parts qui entrent et qui sortent avec leur origine, les **ajustements visibles** (chacun avec son motif), l'**écart** signalé, la **déclaration retenue** et **tout l'historique** (remplacées et annulées comprises), les **causes** d'un déficit (des faits, jamais une interprétation), les mentions « suivi commencé le … » et « période provisoire », et le contrôle de **continuité** (total = ce qui entre + reste libre propre + ajustements, au centime).

## Les règles appliquées (et où elles sont testées)

- **Un reste libre positif** devient, pour la période suivante, une part non confirmée (S-50, S-90, S-230). **Rien n'est jamais « sûr » sans déclaration** (R-C1).
- **Un déficit n'est jamais imputé au non confirmé** (R10.3, R10.4, R-C3, S-232) : il est absorbé d'abord par le **sûr**, le reste est une part « déficit » **toujours dans le montant principal**, y compris au changement de période.
- **Une déclaration remplace tout ce qui est porté** à la fin de sa période (R10.5). `ajustement` = **déclaré − calculé au moment de la déclaration**, **figé** : une correction ultérieure ne le recalcule pas. Avec les faits d'abord (**F-6**) : **confirmé > soutenu par les faits** → le principal suit les faits, l'écart est **signalé** (jamais ajouté), le confirmé reste dans l'historique (S-233 b, S-257) ; **confirmé < soutenu** → l'excédent est une somme **à vérifier**, jamais utilisable sans « Je confirme ces X € » (**F-5**, S-258, S-267).
- **« Ne pas reporter »** (R10.6) : un ajustement de montant **fixe**, avec motif ; il annule **au plus le déficit propre** de la période, l'excédent est **à vérifier** : il ne fait **jamais** apparaître d'argent utilisable (S-54, S-234, S-258).
- **Annuler = ne l'avoir jamais saisi** (R-C7, S-256) : une déclaration, un traitement ou une confirmation annulés n'ont aucun effet (l'ajustement part avec) ; les déclarations annulées et remplacées restent dans l'historique.
- **Un report inconnu n'est jamais un zéro** (R-C4, D-C4) : calcul **partiel**, période **« à vérifier »** ou **prévisionnelle** → principal, non confirmé, à vérifier et total sont **tous absents** (jamais « à moitié connus »), la raison est dite, et le report des périodes suivantes reste inconnu **jusqu'à une déclaration** (qui fait repartir la chaîne sur ce que l'utilisateur dit, sans ajustement : il n'y a rien à comparer).
- **Faits hors des périodes** : une déclaration, un traitement ou une confirmation datés avant le début du suivi, après la dernière période calculée ou sur une période **prévisionnelle** sont **listés à part avec leur raison** (jamais perdus, jamais appliqués) ; une date **dans** les périodes qui n'est pas un début de période est **refusée** (jamais décalée).
- **Validations** (`ErreurMoteur`, le moteur refuse et explique) : identifiants uniques, dates du calendrier, montants entiers en centimes, traitement de montant positif, motif connu et **obligatoire dès que l'ajustement n'est pas nul**, instant de déclaration lisible.
- **Les entrées ne sont jamais modifiées** (tests avec des faits **gelés**) ; **l'ordre des faits ne change rien** (40 ordres différents donnent exactement le même résultat).

## Ce que ce lot ne fait pas (et dit)

- **Pas de niveau « certain »** ni de bornes « au moins / au plus » (lot 2C-2) : tant que ce niveau n'existe pas, toute part non déclarée est non confirmée.
- **Pas de soldes d'épargne ni de comptes**, de provisions, de bilans annuels, de projets (R24) : lots 2C-3 à 2C-6.
- **Aucun écran, aucun raccordement**, aucune donnée enregistrée par le moteur. Les **six points de vigilance** restent obligatoires avant tout raccordement : **aucun n'est levé** par ce lot.
- **Aucune suggestion d'épargne supplémentaire** n'est produite ici ; le report dit seulement `ecartNonResolu` (S-266) pour qu'aucune suggestion ne soit faite tant qu'un écart ou une somme à vérifier est ouvert.
- **Aucun code du moteur de main n'a été optimisé** : la lenteur mesurée est dans les temps 2B (voir `docs/etape-2c1-recette.md`, section 6 : décision du propriétaire attendue).

## Limites connues

1. **Ajustement absent (`null`)** : « rien n'a été comparé ». Si le calcul est connu **plus tard** et dépasse ce que l'utilisateur a déclaré, l'excédent est **à vérifier** (jamais perdu, jamais utilisable seul).
2. **Taille du résultat** : chaque période garde la liste de ses parts, **une par période d'origine** tant qu'aucune déclaration ne les remplace : **la taille croît comme le carré du nombre de périodes écoulées sans déclaration** (121 périodes sans aucune déclaration : 3,8 ms et 1 Mo ; 484 : 55 ms et 15 Mo ; 1 210 : 0,4 s et 91 Mo). Réaliste sur dix ans ; à réexaminer si un usage dépasse trente ans sans jamais déclarer.
3. **Les « causes » d'un déficit** sont des montants du moteur des budgets qui peuvent se recouper (dépenses hors budget, dépassements, déplacements du reste libre) ; ce ne sont ni une partition ni une interprétation (R10.7).
4. **« Je confirme ces X € »** ne s'applique qu'à la somme à vérifier **née dans la période confirmée** (lecture L1) ; une somme à vérifier plus ancienne se confirme à **sa** période d'origine.
5. **Plusieurs déclarations à la même seconde** : l'identifiant le plus grand l'emporte (règle de départage stable, indépendante de l'ordre de saisie).
