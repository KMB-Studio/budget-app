# Fiche de relecture — étape 2, temps 2C, lot 2C-1 (report entre les périodes, « il me reste X », déficit non reporté)

**À lire en 5 minutes.** Ce lot a été **autorisé seul** le 12 décembre 2026 (10 h 43 UTC), après la validation de la V1.38 et de **D-C19 = A**. Il ajoute le **report** (R10, R12.3, R-C1, R-C3 à R-C7), le **« reste déclaré »** (R10.5) et le **déficit « non reporté »** (R10.6). Il ne branche **rien** sur l'application, ne touche **aucun** fichier existant du moteur ni **aucun** des 928 tests, et ne commence **aucun** autre lot. Les notes de réalisation sont dans `docs/moteur-etape-2c1.md`.

> **KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.** Le report ne refuse aucun geste : il signale, il ne bloque rien.

## 1. Ce que tu peux vérifier sans rien installer

- Sur la page de la pull request, le contrôle **« Contrôles, tests et construction »** doit être **vert**. **Ne considère pas ce lot comme vert avant de l'y avoir vu.**
- `git diff --stat origin/main -- src` ne montre que **trois fichiers** : `src/engine/index.ts` (**+4 lignes**, des exports), `src/engine/report.ts` (nouveau) et `src/engine/report-types.ts` (nouveau). **Aucune suppression** dans `src/`.
- `git diff --numstat origin/main -- tests` : **6 fichiers, tous nouveaux, 0 ligne supprimée** (aucun test existant n'est modifié). Les **928 tests** de `main` sont conservés, **115 tests** s'y ajoutent : **1 043** au total.
- Deux commits : `b05d4bc` (les **tests seuls**, 115 en échec) puis `c81b38a` (le code). Tu peux les relire dans cet ordre.

## 2. Méthode « tests avant programmation » : ce qui s'est vraiment passé

- Les 115 tests ont été écrits **avant** le code (chiffres pris dans tes documents validés ou calculés à la main), lancés **avant** le code : **115 en échec sur 115** (`calculerBilansAvecReport is not a function`), puis **commités à part** (`b05d4bc`). Répartition : scénarios 45, garde-fous 39, tirages au hasard 4, défauts volontaires 27.
- Puis le code (`c81b38a`). **Premier lancement : 108 verts sur 115.** Les **sept** rouges étaient **tous dans mes tests**, aucun dans un chiffre de tes documents :
  1. le **modèle de référence indépendant** (`simulerReference`) avait une **faute de frappe** : à la remise à zéro par une déclaration, il rangeait des totaux « inconnus » au lieu des montants déclarés. **C'est la comparaison avec le moteur qui l'a révélée** : le moteur était juste, ma référence non ;
  2. la formule de la propriété P-19 ignorait une déclaration faite **dans la même période** (corrigée : si une déclaration est retenue à p ou p − 1, le non confirmé doit être 0) ;
  3. trois entrées de garde-fous avaient une déclaration sans son **ajustement visible** (voir la limite 1, section 7) : je les ai **complétées** (ajustements −289,28 / +2 278,06 / −266,96 €), les montants attendus (1 000, 100 et 800 €) **n'ont pas changé** ;
  4. S-233 (a) comparait aussi l'instant de saisie `faiteLe` : nouvelle aide `sansInstants` ;
  5. le test « 2A/2B inchangés » devait aussi retirer `confirmationsHorsPeriodes` ;
  6. des erreurs de types seulement (`continuite?.juste`, un import inutile, un `!` sur un total nullable).
- **Aucun chiffre attendu venant de tes documents n'a été modifié.** Deux assertions de ma propre main ont été retirées ou refaites avant le premier lancement (une assertion R-C3 maladroite ; des principaux attendus faux dans les garde-fous : le mois 5 donne 1 322,32 €). Elles sont dites ici pour ne rien cacher.

## 3. Les scénarios et cas rejoués (45 tests, chiffres de tes documents)

S-50, S-54, S-90 à S-96, S-207, S-230 à S-235, S-255 à S-259, S-267, CP-11. Quelques chiffres que tu peux vérifier à la main :

| Cas | Ce qui est vérifié | Résultat attendu (et obtenu) |
|---|---|---|
| S-232 mois 4 | un déficit ne disparaît jamais au changement de période (R-C3) | principal **244,64 €** (322,32 € avant correction de la V1.36 : faux), non confirmé **322,32 €** à part, total **566,96 €** |
| S-257 | une dépense oubliée de 400,00 € après la confirmation du mois 1 : le confirmé donne 622,32 € au mois 2, les faits en soutiennent 222,32 € (F-6) | principal **222,32 €**, écart de **400,00 €** signalé, historique (300,00 € confirmés, 622,32 € au mois 2) conservé, **aucun** argent ajouté |
| S-258 | l'écart qui s'améliore après « non reporté » (F-5) | **100,00 €** + somme **à vérifier 70,00 €** = 170,00 € ; jamais utilisable sans « Je confirme ces X € » |
| S-267 | sens inverse : les faits dépassent le confirmé | principal **622,32 €** (le confirmé), à vérifier **50,00 €**, total 672,32 € |
| S-233 b | déclaration puis faits plus bas | principal **522,32 €** |
| Situation de sept mois (à la main) | totaux de chaque mois | −77,68 / 200,00 / −77,68 / 244,64 / 556,96 / 879,28 / 1 201,60 € |

Les scénarios qui touchent à R24 (S-249, S-251 à S-254, S-262 à S-265) **ne sont pas** dans ce lot : ils appartiennent au lot 2C-6.

## 4. Les défauts introduits exprès : les tests savent échouer

- **Sept défauts** introduits dans le moteur (puis retirés ; le fichier a été **comparé au caractère près** à la copie saine, `diff -q`) : **tous détectés**. M1 le déficit consomme du non confirmé : 8 tests en échec · M2 l'excédent d'un « non reporté » devient sûr : 6 · M3 l'écart est ajouté au total : 10 · M4 un report inconnu devient zéro : 9 · M5 une déclaration annulée est retenue : 10 · M6 la plus ancienne déclaration est retenue : 8 · M7 un centime perdu : 16.
- **Vingt-sept tests de « défauts volontaires » au niveau du résultat** (`report-defauts-volontaires`) : on fabrique un résultat faux (une part en trop, un centime en moins, un total qui ment, un mot interdit…) et on vérifie que les contrôles le **refusent** ; deux tests vérifient qu'un montant inconnu n'est **jamais** lu comme un zéro.

## 5. Les preuves sur tirages au hasard

- **Exécution normale** : **20 000 chaînes** à chaque lancement (1 000 mondes × 20), graine fixe, environ 18 s : modèle de référence **indépendant** (somme des quatre parts), invariants, annulations (P-21), préfixes (P-22), entrées gelées (P-9), ordre des faits (P-3), recalcul identique (P-4), continuité du total (P-1).
- **Un million de chaînes** (50 000 mondes × 20, `KOMBIEN_CAS_ALEATOIRES=1000000`) : **4 tests sur 4 passent** en 573 s (9 min 33 s), aucun contrôle en défaut.
- **Bout en bout** : 150 mondes calculés par la fonction publique, comparés au calcul en deux temps ; 150 corrections rétroactives (une dépense oubliée à la période k) : **aucune période antérieure à k ne change**, et on retrouve le monde d'avant en la retirant (P-22, S-96).

## 6. Performances (mesure zéro avant, mesure après, mêmes jeux SIM-1 à SIM-4)

*Mesures sur un serveur dans le nuage (Node 22.23 ; Chromium de Playwright, avec processeur ralenti ×4 en émulation). **Ce n'est pas un téléphone.** Le bruit de la machine est de l'ordre de 10 à 20 % : lis les ordres de grandeur.*

**Calcul complet, avant (mesure zéro, `main`) et après (branche), Node, médiane :**

| Jeu | Avant | Après | Le report seul, ajouté au résultat déjà calculé |
|---|---|---|---|
| SIM-1 (1 an, 12 périodes) | 15 ms | 14,7 ms | 0,06 ms |
| SIM-2 (3 ans, 37 périodes) | 95 ms | 90,6 ms | 0,18 ms |
| SIM-3 (5 ans, 130 périodes) | 727 ms | 636,8 ms | 0,57 ms |
| SIM-4 (10 ans, 121 périodes) | 3 175 ms | 3 357 ms | 0,34 ms |

Une déclaration de plus, avec le résultat des budgets déjà en mémoire : 0,08 / 0,2 / 0,85 / 0,88 ms. Corriger une vieille dépense, ajouter une dépense en période courante, confirmer au milieu : **le même coût qu'avant** (l'écart est dans le bruit).

**Chromium, mêmes jeux (calcul complet : budgets seuls → avec report ; report seul, pire mesure) :**

| Jeu | ×1 | ×4 |
|---|---|---|
| SIM-1 | 12 → 15,9 ms ; report 0,2 (pire 0,2) | 54 → 47 ms ; report 0,7 (pire 1,4) |
| SIM-2 | 88 → 80 ms ; report 0,2 (pire 0,5) | 381 → 368 ms ; report 1,3 (pire 2,4) |
| SIM-3 | 560 → 472 ms ; report 0,4 (pire 0,7) | 2 937 → 3 022 ms ; report 3 (pire 8,5) |
| SIM-4 | 2 257 → 2 344 ms ; report 0,5 (pire 1) | 9 844 → 11 339 ms ; report 1,2 (pire 2,7) |

**Lecture honnête** : le report ajoute **moins de 1 ms** sous Node et **moins de 9 ms** même ralenti ×4 ; les écarts « avant / après » du calcul complet sont **dans le bruit** (certains sont même en dessous). **Le report ne rend donc pas l'application plus lente. La lenteur qui existe déjà est dans le code des temps 2B** (SIM-4 : environ 3,2 s sous Node, 10 à 11 s ralenti ×4 ; SIM-3 : 0,7 s et 2,6 à 3 s). D'après le profil de la mesure zéro, elle vient de balayages quadratiques (recherche des tickets ≈ 30 %, filtre de `budgets.ts` ≈ 17 %, coûts nets ≈ 12 %). **Je n'y ai pas touché : ce n'était pas autorisé.** La décision (continuer le 2C-1 puis optimiser après, optimiser d'abord, ou attendre ton Samsung) t'est demandée sur la carte du fil ; **ma recommandation : continuer puis optimiser dans un lot à part**, avec un seuil décidé par écrit avec toi.

- **Mémoire** : résultat sérialisé +0,01 / +0,04 / +0,16 / +0,13 Mo (SIM-4 : 7,54 contre 7,41 Mo) ; pics du processus 145 / 193 / 200 / 302 Mo ; **six parts au plus** par période sur ces jeux.
- **Justesse sur les quatre jeux** : périodes dont le report est connu : **10 sur 12, 35 sur 37, 126 sur 130, 119 sur 121** (les autres sont les périodes de calcul partiel du début des jeux, **volontairement inconnues** : jamais un zéro) ; **aucun problème** de conservation ni de continuité ; côté 2B toujours 0 incohérence K1, 0 part de dépense comptée deux fois ou perdue. Pour ces mesures le jeu reçoit une **déclaration de départ** (sans elle, toutes les périodes seraient « inconnues » et la mesure serait trop belle).
- **Pire cas du report seul** (aucune déclaration jamais faite, donc une part par période d'origine) : 121 périodes : 3,8 ms et 1 Mo ; 484 périodes : 55 ms et 15 Mo ; 1 210 périodes : 0,4 s et 91 Mo (croissance **en carré**, voir la limite 2).
- **Seuils** : aucun seuil n'est inventé ; les repères (100 ms, 1 s, 2,5 s) ne sont **pas** des seuils. **Un seul téléphone (puissant) a jamais été testé ; aucun téléphone n'a été mesuré pour ce lot.**

## 7. Défauts et limites rencontrés

1. **`ajustement` absent (`null`)** : signifie « rien n'a été comparé ». Si le calcul est connu **plus tard** et dépasse ce que l'utilisateur a déclaré, l'excédent est **à vérifier** (jamais perdu, jamais utilisable seul). C'est un choix de ma part, dit ici ; à confirmer par toi.
2. **Taille du résultat** : sans aucune déclaration, la taille croît **comme le carré du nombre de périodes** (voir section 6). Réaliste sur dix ans ; à réexaminer au-delà de trente ans sans jamais déclarer.
3. **« Je confirme ces X € »** (lecture L1) ne s'applique qu'à la somme à vérifier **née dans la période confirmée** ; une somme à vérifier plus ancienne se confirme à **sa** période d'origine.
4. **Les « causes » d'un déficit** sont des montants du moteur des budgets qui **peuvent se recouper** : ce ne sont ni une partition ni une interprétation (R10.7).
5. **Plusieurs déclarations à la même seconde** : l'identifiant le plus grand l'emporte.
6. **Non réalisé volontairement** (D-C19 = A) : niveau « certain » et bornes (2C-2), soldes d'épargne et comptes (2C-3), provisions et bilans (2C-4, 2C-5), projets et propositions R24 (2C-6), lecture **L8** (reportée au 2C-6). **L9 et L10** ne s'appliquent qu'avec des affectations de projets : elles n'ont encore rien à calculer.
7. **Les six points de vigilance obligatoires restent en vigueur** (aucun n'est levé) : (1) double comptage reçu ≠ prévu ; (2) rattachements au-delà de 366 jours ; (3) seuils de détection provisoires ; (4) apport d'épargne saisi aussi comme revenu ; (5) retrait d'espèces saisi aussi comme dépense ; (6) double comptage lié aux remboursements, bons et avoirs.
8. Les chiffres viennent de **tes documents** et de situations **inventées** : la cohérence avec de **vraies saisies** n'est pas prouvée. Aucun écran, aucun texte final.

## 8. Vérification finale

Résultats de ma session, sur le code de la pull request, **le 12 décembre 2026** :

- contrôle des données personnelles OK (210 fichiers), types OK, **1 043 / 1 043 tests unitaires** (928 existants inchangés + 115 nouveaux, 68 fichiers) ;
- un million de situations au hasard : **4 / 4** ; sept défauts volontaires dans le moteur : **tous détectés** ;
- `main` : merge `ce2de2d` (pull request n°18), contrôles verts ; pull request n°19 (documents, D-C16) : contrôle vert, **non fusionnée** ;
- **le résultat des contrôles de la pull request du lot 2C-1 est à lire sur sa page** ; je ne fusionne rien.

## 9. Ce que j'attends de toi

- La décision sur la **lenteur du code existant** (carte du fil).
- La **relecture et la fusion** de la pull request n°19 (documents, D-C16) puis de celle du lot 2C-1, **quand tu le décides** ; aucun lot suivant (2C-2 et suivants) n'est commencé et chacun demandera ton autorisation.
- Ta confirmation de la limite 1 (`ajustement` absent) et de la lecture L1 (limite 3).
