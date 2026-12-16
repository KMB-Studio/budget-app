# Lot 2C-2 : fiche de relecture (fiabilité, bornes, trois montants, faits datés plus tard)

**Pull request n°29 FUSIONNÉE par le propriétaire le 16 décembre 2026 (10 h 04 UTC, merge `5e78537`).** Autorisation du 15 décembre 2026 (13 h 12 UTC) : programmation du lot 2C-2 **seul**, avec D-C29 = A, tests avant le code, 1 106 tests existants conservés, aucun raccordement, **lot 2C-3 non autorisé**, 0 € de frais. Notes techniques : `docs/moteur-etape-2c2.md`. **Pour une reprise (par exemple par Codex) : lire d'abord ces deux fichiers, puis `docs/temps-2c-regles.md` (R-C2, R-C4, R-C5, R-C16), `docs/regles-financieres-v2-1.md` (R11, R18, R19) et `docs/decisions.md` (D-C25 à D-C29).**

> **Correction D-C29 (16 décembre 2026) : fiche séparée `docs/etape-2c2-d-c29-recette.md` (À LIRE EN PREMIER pour la correction), pull requests séparées n°30 et n°31, toutes deux FUSIONNÉES (16 décembre 2026, 15 h 38 et 18 h 32 UTC) ; bilan définitif : `docs/etape-2c2-bilan-definitif.md`.** Cette fiche-ci décrit le lot 2C-2 tel que **fusionné** (pull request n°29, le 16 décembre 2026, `main` = `5e78537`) ; les chiffres ci-dessous (1 301 tests) sont ceux de ce lot. **Le lot 2C-2 est CLOS OFFICIELLEMENT par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves ; il était resté ouvert jusqu'à la validation de la correction ET la résolution de deux anomalies découvertes avant sa fusion (A-1 : une modification de nature ou de sens ne fait pas tomber une confirmation ; A-2 : « argent restant + report » sans fiabilité propre) : voir la section 10 de `docs/etape-2c2-d-c29-recette.md`.**

## 1. Ce qui est livré

Un module **additif** `src/engine/fiabilite.ts` : `calculerBilansAvecFiabilite` (ou `ajouterFiabilite` sur un résultat déjà calculé). Un champ nouveau par période, `fiabiliteDetaillee`. Option `niveauCertain` **désactivée par défaut**. Une seule modification du moteur existant : l'option `periodesCertaines` du report (R-C2 cas 1), sans effet quand elle est absente.

### Inventaire R-C16 (ce que le lot couvre)

| Code | Sujet | Couvert |
|---|---|---|
| K3 | Deux lignes pour la même échéance | Déjà couvert autrement, inventaire figé par des tests (G8) : un statut en double est **refusé**, un versement en double est **ignoré avec une anomalie** (jamais compté deux fois) |
| K5 | Un montant « reçu » ou « payé » daté dans le futur | Déjà couvert, inventaire figé par un test (G8) : **avertissement A5, jamais « à vérifier »** (D-C27 = A) |
| K6 | Un montant négatif | Déjà couvert, inventaire figé par un test (G8) : **refusé à la saisie** (jamais un manque négatif) |
| A5 | Fait daté après la date du calcul | Oui, **étendu aux dépenses** |
| A8 | « À jour » sans aucune dépense | Oui, une fois par période |
| K7, A7 | — | **2C-4** (pas ici) |
| K9, A2 | — | **2C-3** (**non autorisé**) |
| S-104, S-105 / S-106 | — | **2C-5** / **tickets** (D-C28) |

## 2. Tests

- **195 nouveaux tests dans 10 fichiers** (`fiabilite-scenarios-valides`, `-niveau-certain`, `-bornes`, `-depenses-a-jour`, `-trois-montants`, `-controles-et-avertissements`, `-faits-futurs-f6`, `-proprietes`, `-defauts-volontaires`, `-rejeu-niveau-active`) ; **1 301 au total = 1 106 existants intacts + 195**.
- **Écrits AVANT le code et commités seuls** (`8aad4b5`, `632e1c9`) : relancés sur ce commit (`632e1c9`), **167 en échec, 1 qui passe (168 comptés)** ; **les 25 tests du fichier des défauts volontaires** ne sont pas comptés dans ce chiffre : le fichier échoue dès sa collecte (le moteur de fiabilité n'existe pas encore). Chiffres attendus pris dans les documents validés (CP-13 : 1 925,00 → 1 157,32 → 297,32 ; S-236 à S-239, S-261) ou calculés à la main, **jamais recopiés de la sortie du moteur**.
- **Propriétés** (graine fixe, vérificateurs écrits autrement que le moteur : listes explicites, aucune réutilisation du code du moteur) : chaîne des trois montants exacte au centime ; une borne n'est jamais un montant ni « disponible » ; un inconnu n'est jamais zéro ; un fait daté plus tard n'est jamais réalisé ; « certain » faux dès qu'une condition manque ; le **rejeu avec le niveau activé** donne les mêmes totaux et niveaux que sans l'option, et une répartition différente **seulement** dans les cas de R-C2 cas 1. **20 000 tirages par défaut** (`KOMBIEN_CAS_ALEATOIRES`), **un million** lancé avant la PR (résultat dans la section 5).
- **Défauts volontaires : 22 essayés, 22 détectés** (`fiabilite-defauts-volontaires.test.ts`) : borne sans ses conditions, inconnu pris pour zéro, « certain » sans une condition, fait daté plus tard compté comme réalisé, chaîne qui ne se referme pas, borne présentée comme un montant, déficit certain affirmé sans borne négative, etc.
- **Corrections de MES propres tests après le code (aucun chiffre attendu de document ou de test existant changé)** : sept échecs initiaux, dont **quatre erreurs de lecture dans mes tests** (champ lu dans le mauvais mois : `report.ecart` du mois 1, `ecartsOuverts` du mois 2, `declarationsAmbigues` du mois 1 ; filtre d'origine d'une part sûre) et **deux fixtures incomplètes** (Internet estimé aussi au mois 2 ; déclaration de 300 € avec son ajustement −22,32 €), plus la **comparaison de rejeu par sommes** (commit `632e1c9`, avant le code). **Écart à la méthode (dit) : DEUX tests ont été ajoutés après la programmation** (le commit du code, `2b0e101`, les contient) : G12 « un mois certain dont le reste libre porte de l'argent non confirmé garde cette part non confirmée » (700 € déplacés d'un budget au mois 2 : reste libre propre 1 022,32 €, non confirmé 200,00 €, sûr né 822,32 €, total 1 344,64 €, **calculés à la main** puis confirmés par le moteur) et « DIFFICULTÉ SIGNALÉE » (section 3, point 1), **ajouté pour documenter ce que j'ai observé**. Un troisième test (« la part sûre née… ne dépasse jamais son reste libre propre ») a été **réécrit** (filtre sur l'origine). Les **renommages** `fiabilite` → `fiabiliteDetaillee` touchent tous les fichiers de tests neufs (aucun chiffre attendu). **Ces corrections portent sur mes propres tests, jamais sur un chiffre issu d'un document validé.**
- **Les 1 106 tests existants : intacts** (aucun fichier existant du dossier `tests/` modifié ; `git diff --stat 6f053bc..` ne montre que des fichiers neufs en `tests/`).

## 3. Choix et difficultés à signaler (dits avant toute correction hors périmètre)

1. **Difficulté (interaction R-C2 cas 1 × « ne pas reporter »)** : avec l'option, une part sûre (née d'une période certaine) **absorbe d'abord un déficit** (R10.3, règle du lot 2C-1 inchangée). Un « ne pas reporter » décidé sur une période à déficit **après** une période certaine ne couvre alors que le déficit restant ; son excédent devient « à vérifier » (R10.6). Cela peut changer les **sommes à vérifier** et `ecartNonResolu` de cette période et des suivantes ; **le total ne change jamais** et **aucun déficit n'est masqué**. Même comportement que le lot 2C-1 avec des parts sûres issues de déclarations. **Moteur inchangé (hors périmètre)** ; **recommandation : conserver** (le plus prudent) et **réexaminer au lot 2C-6** si le propriétaire le souhaite. Cas chiffré : dépense de 1 000 € au mois 2 + « ne pas reporter » 400 € : **sans l'option** principal −277,68 € / non confirmé 322,32 € / total 44,64 € ; **avec l'option** principal 0 € / non confirmé 0 € / à vérifier 44,64 € / total 44,64 € / `ecartNonResolu` vrai.
2. **Nom `fiabiliteDetaillee`** (au lieu de `fiabilite`) : le champ `fiabilite` du temps 2A existe déjà et reste tel quel.
3. **Avertissements A5 (dépense future) et A8** : dans le champ **nouveau** `fiabiliteDetaillee.avertissements`, **non conditionnés par l'option** (le programme les prévoyait « derrière l'option » ; comme ils ne changent aucun champ existant, la protection est inutile). A5 des versements et rentrées du temps 2A : **inchangé**.
4. **Part sûre d'une période certaine** (R-C2 cas 1) = au plus `resteLibreReellementDisponible` de la période (jamais de l'argent déplacé non confirmé d'une autre période).
5. **Épargne prévue non versée ≠ « certain »** ; **reste prévisionnel et reste libre jamais « certains »** (plafond « probable ») ; **argent restant « certain »** exige aussi des dépenses à jour dans les périodes précédentes quand des cumuls entrent.
6. **Dépenses à jour** (condition e) : période non commencée → vraie ; passée ou en cours → `etatDepenses === 'a-jour'` et confirmation couvrant jusqu'à la date du calcul.
7. **Échéance « passée »** = date nominale **strictement avant** la date du calcul ; condition (d) de R19.4 toujours vraie (montants négatifs refusés).
8. **Sans date de calcul** : pas d'« argent restant à ce jour » (jamais 0 €, R11) ; `juste` vrai par défaut.
9. **Total d'une période avec déclaration retenue** : égal à la valeur déclarée ; « certain » possible si aucun écart ; une déclaration ambiguë l'empêche.
10. **Aucune contradiction nouvelle** avec les règles validées ; la contradiction R18.1 / option A du 13 décembre est **résolue par D-C29 = A** (R18.1 annotée dans `docs/decisions.md`, pas réécrite).

## 4. Performance (méthode du 13 décembre 2026 : mêmes quatre simulations SIM-1 à SIM-4)

Médianes de 5 mesures, **même machine, même session** (Node 22, serveur de développement, **pas un téléphone**) ; scripts et résultats dans `temps-2c/lot-2c-2/mesures/` (hors dépôt). **Aucun recul important** : le chemin sans option reste **identique au lot 2C-1** (vérifié sur chaque jeu), la fiabilité seule coûte **0,3 / 0,8 / 1,9 / 3,0 ms**, la taille sérialisée du résultat augmente de **+0,02 / +0,06 / +0,18 / +0,19 Mo**.

| Jeu | Calcul complet lot 2C-1 | + fiabilité sans option | + fiabilité avec option | Taille 2C-1 → 2C-2 |
|---|---|---|---|---|
| SIM-1 (1 an) | 10,5 ms | 8,2 ms | 7,1 ms | 0,32 → 0,34 Mo |
| SIM-2 (3 ans) | 34,1 ms | 37,7 ms | 32,0 ms | 1,34 → 1,40 Mo |
| SIM-3 (5 ans) | 128,1 ms | 116,4 ms | 110,1 ms | 3,92 → 4,11 Mo |
| SIM-4 (10 ans) | 319,0 ms | 290,1 ms | 288,9 ms | 7,54 → 7,73 Mo |

Mesure « avant » (12-15 décembre, moteur du lot 2C-1) : SIM-4 **265,2 ms** ; référence **Samsung** (13 décembre) SIM-4 **362,2 ms** pour le moteur actuel. **Les écarts entre colonnes sont du bruit de mesure** (la même fonction varie de ±15 % d'un passage à l'autre). **Limites inchangées** : un seul téléphone mesuré, calcul seul, mémoire non mesurée sur téléphone, aucun seuil de fluidité décidé ; **la mesure sur téléphone de ce lot n'est pas faite** (à refaire par le propriétaire avec la page de mesure, **seulement s'il le souhaite** : le temps du moteur n'a pas reculé).

## 5. Vérifications

- `npm run verifier` : contrôle des données (241 fichiers), types, **1 301 / 1 301 tests**.
- **Un million de cas** (`KOMBIEN_CAS_ALEATOIRES=1000000`, propriétés, rejeu avec niveau activé, défauts volontaires : 3 fichiers) : **40 tests sur 40 réussis en 2 235 s** (15 décembre 2026), aucun cas en échec.
- `npm run build` : **OK**.
- **Aucune dépendance, aucun script, aucun workflow, aucune sauvegarde, aucune protection modifiés** (`git diff --stat 6f053bc..` : `src/engine/` et `tests/unit/moteur/` seulement, plus ces documents).

## 6. Résultats finaux

- 1 301 tests (1 106 existants **intacts** + 195), un million de cas **40 / 40**, défauts volontaires **22 / 22**, build OK, aucun recul de performance, **aucune régression**.
- **Reste au propriétaire** : relire la pull request (les points de la section 3, surtout le point 1), la fusionner s'il est d'accord, et décider s'il veut une nouvelle mesure sur téléphone. **Aucun autre lot n'est autorisé.**

## 7. Limites et réserves (aucune levée)

- **Les six points de vigilance obligatoires avant tout raccordement restent en vigueur.** Le moteur ne voit pas les doublons par saisie (apport d'épargne saisi aussi comme revenu, retrait d'espèces saisi aussi comme dépense, remboursement saisi aussi comme revenu, bon acheté puis ticket au montant complet) : **à traiter à l'écran (étape 3)**.
- **« Certain » ≠ « exact »** : les vigilances 1, 4, 5 et 6 sont invisibles au moteur. Une période « certaine » reste **l'état d'après les saisies**, pas le solde bancaire.
- Limite mémoire provisoire, seuils de fluidité, rang des déclarations à l'étape 3, R24 et L8 au lot 2C-6 : **inchangés**.
- **Lot 2C-3 non autorisé. Raccordement non autorisé.**

## 7 bis. Réserves à connaître avant toute reprise (15 décembre 2026, demandées par le propriétaire)

1. **Excédent d'un « ne pas reporter » : réexamen OBLIGATOIRE au lot 2C-6.** Avec l'option `niveauCertain`, une part sûre absorbe d'abord un déficit (R10.3) ; l'excédent d'un « ne pas reporter » devient « à vérifier » (exemple : 44,64 €, `docs/etape-2c2-recette.md`, section 3, point 1). Comportement prudent **validé dans son principe** : **ne pas le modifier avant ce réexamen**. Le total ne change jamais, aucun déficit n'est masqué.
2. **Ces sommes « à vérifier »** gardent leur **période d'origine** (celle du geste : le mois 2 dans l'exemple, vérifié par un test) et leur statut ; `ecartNonResolu` reste **vrai** tant qu'elles ne sont pas confirmées explicitement (F-5, F-6). **Le moteur ne produit encore aucune suggestion d'épargne** : le lot qui en produira (R24) **doit** exclure toute part « à vérifier » et lire `ecartNonResolu`.
3. **Bornes (R19.5).** « Au plus » : (a) tous les manques vers le bas, (b) revenus complets, (c) aucun montant estimé, (d) aucun manque négatif ; elle **ne dépend pas** des dépenses à jour (une dépense oubliée ne peut que baisser le résultat). « Au moins » : les mêmes conditions en sens inverse (charges, épargne prévue et budgets complets) **plus (e) dépenses à jour**, ou période non commencée. La valeur d'une borne est calculée avec les manques comptés pour zéro **dans ce calcul seulement** : jamais un montant, jamais « disponible ». Un calcul partiel n'a **aucune** valeur (`null`).
4. **Le passage d'une date ne confirme rien.** Une échéance sans versement saisi reste « attendue ». Une confirmation de dépenses ne se prolonge jamais d'elle-même. « Certain » exige toujours des dépenses à jour. **Un versement saisi « payé » avec une date future** est « prévu » (avertissement A5) ; **sur la version fusionnée du lot 2C-2, le moteur le comptait « réalisé » dès que la date du calcul atteignait sa date** (D-C29 = A), parce que l'utilisateur l'avait déclaré payé. **Précision du propriétaire (15 décembre 2026, 15 h 28 UTC) : une opération déclarée payée par anticipation doit être confirmée effectivement avant d'être considérée comme réalisée ; le passage de sa date ne suffit pas. PROGRAMMÉE le 16 décembre 2026 dans une pull request SÉPARÉE (n°30), FUSIONNÉE le même jour** (champ facultatif `paiementAnticipe`, rien ne change pour les faits sans marqueur) : voir `docs/etape-2c2-d-c29-recette.md`.
5. **« Certain » ne veut pas dire « exact »** : les points de vigilance 1, 4, 5 et 6 sont invisibles au moteur ; **les six points de vigilance restent obligatoires avant tout raccordement**.
6. **Deux tests ajoutés après le code** (« un mois certain dont le reste libre porte de l'argent non confirmé garde cette part non confirmée » ; « DIFFICULTÉ SIGNALÉE ») : écart à la méthode, validé dans son principe par le propriétaire le 15 décembre 2026. **Ne jamais changer leurs chiffres sans lui.**
7. **Option désactivée par défaut** : l'activer avant le raccordement demande une **décision écrite** du propriétaire. **Mesure sur téléphone du lot 2C-2 non refaite** (le temps du moteur n'a pas reculé sur la machine de développement).
