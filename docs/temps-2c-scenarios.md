# KOMBIEN — Temps 2C : les scénarios de test (propositions ; rien n'est programmé)

> *Copie, dans le dépôt (D-C16, validée le 11 décembre 2026 ; alignement autorisé par le propriétaire le 12 décembre 2026, 10 h 43 UTC), de les scénarios du temps 2C (S-230 à S-267, SIM-1 à SIM-4, propriétés, défauts volontaires). Le texte garde la forme d'origine (adressé au propriétaire, à la deuxième personne). **Seul le lot 2C-1 est autorisé** (12 décembre 2026, 10 h 43 UTC) ; les lots 2C-2 à 2C-7 ne le sont pas. Les six points de vigilance obligatoires avant tout raccordement du moteur restent en vigueur (`docs/decisions.md`). Décisions : D-C1 à D-C16 = A (11 décembre), D-C17 = A et D-C18 = B (11 décembre), **D-C19 = A (12 décembre : le lot 2C-1 ne programme que le cas « reste déclaré » ; « période certaine » arrive au lot 2C-2)**.*

**Document du 11 décembre 2026, 17 h UTC. Documents seulement : aucun code, aucun test, aucune branche, aucune pull request.** Troisième des trois documents du programme du temps 2C (voir `docs/temps-2c-programme.md` et `docs/temps-2c-regles.md`). Toujours 0 € de frais, **tous les chiffres sont inventés**.

> **MISE À JOUR du 12 décembre 2026, 10 h UTC environ (cahier V1.38).** Tu as validé **la V1.37 dans son principe** et demandé de **relire intégralement les règles V2.1**, de vérifier **R-C2, R-C7, S-264 et S-266**, et de ne te présenter que **les vraies contradictions et les décisions indispensables au démarrage du lot 2C-1**. **Résultat (détail dans `docs/lot-2c-1-points-de-modele.md`)** : la V2.1 est relue **en entier** (R1 à R22, sections 6 à 8) ; **aucun calcul de la V2.1 n'est mis en défaut par tes décisions, sauf une phrase de R12.3** ; **j'ai trouvé deux erreurs à moi, corrigées ici** (le montant déclaré à la clôture dans S-264 : **100,00 € créés** s'il est écrit 622,32 € ; la base de R24.11 en cours de période) ; **un nœud d'ordre entre les lots 2C-1 et 2C-2** (R-C2 cas 1 a besoin du niveau « certain ») devient la **décision D-C19**. **Rien n'est programmé, aucun lot n'est autorisé, rien n'est fusionné.** Les versions de 09 h 37 UTC (V1.37) sont dans `versions-precedentes/`.

> **MISE À JOUR du 12 décembre 2026, 09 h 37 UTC (V1.37).** **S-257 est REFAIT** (F-6 : le montant soutenu par les faits passe en premier, l'écart est signalé, le confirmé reste dans l'historique), **S-258 est PRÉCISÉ** (F-5 : l'écart reste à vérifier), **S-233 (b) est corrigé** en conséquence ; **ajoutés : S-264 à S-267** (propositions successives, tu restes libre, aucune suggestion tant qu'un écart n'est pas résolu, dépense retirée après une confirmation), **propriétés P-23 à P-25** (**P-20 réécrite**), **sept défauts volontaires** (51 à 57). **Nouveau total : 38 scénarios nouveaux** (S-230 à S-267), **catalogue 96 + 38 = 134**, **tests estimés 400 à 593** (somme des lignes du plan). Chiffres **calculés à la main** et **vérifiés par un modèle jetable hors dépôt** (20 000 chaînes avec corrections après confirmations : conservation, aucun déficit masqué, jamais plus que les faits ni que le confirmé) : **il prouve la cohérence de mes formules, pas que le futur moteur les respectera**. **Principe fondamental inscrit** : « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. » (S-265 : aucun geste refusé, aucun reproche). La version de 18 h 57 UTC (V1.36) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 18 h 57 UTC (V1.36).** **S-232 est CORRIGÉ** (mois 4 : le déficit de 77,68 € ne disparaît plus du montant principal) ; **S-233, S-234, S-235 reçoivent des renvois** ; **ajoutés : S-255 à S-263** (confirmation tardive hors d'ordre, annulation d'une confirmation, correction aggravante, déficit qui s'améliore, première période en déficit, déclaration et sommes déjà déplacées, borne « au plus » négative, **somme gardée en euros** et **proposition à la demande**), **propriétés P-18 à P-22**, **onze défauts volontaires** (40 à 50). **Nouveau total : 34 scénarios nouveaux** (S-230 à S-263), **catalogue 96 + 34 = 130**, **tests estimés 385 à 570**. Chiffres **calculés à la main** et **vérifiés par un modèle jetable hors dépôt**. La version de 18 h 34 UTC (V1.35) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 18 h 34 UTC (V1.35).** **S-249 est REFAITE** (trois sortes d'épargne : l'ancienne version comptait tout le reste libre comme capacité, contraire à ta phrase du jour). **Ajoutés** : **S-251 à S-254**, **propriétés P-15 à P-17**, **huit défauts volontaires** (32 à 39). **Nouveau total : 25 scénarios nouveaux** (S-230 à S-254), **catalogue 96 + 25 = 121**, **tests estimés 335 à 495** à 18 h 34 UTC, **385 à 570 depuis 18 h 57 UTC** (somme des lignes du plan ; mon total de 17 h 38 UTC, 310 à 470, **n'était pas la somme de ses lignes, 320 à 475 : corrigé**). Chiffres **calculés à la main**, **vérifiés par un modèle jetable hors dépôt**. La version de 17 h 38 UTC (V1.34) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 17 h 38 UTC (V1.34).** **Ajoutés** : **S-250** (montant de départ facultatif, QC-26 = A), **quatre simulations sur plusieurs années SIM-1 à SIM-4** (D-C15 complétée), **propriétés P-13 et P-14**, **trois défauts volontaires** (29 à 31). **À refaire en partie** : **S-249** (ton message sur les trois sortes d'épargne est arrivé coupé). La version de 17 h est dans `versions-precedentes/`.

**Méthode (inchangée, obligatoire)** : **tests AVANT programmation**. Les chiffres attendus viennent **des documents validés** ou sont **calculés à la main** ; **jamais recopiés de la sortie du moteur**. Les tests sont lancés **avant** le code et **doivent échouer** ; toute correction d'un chiffre attendu est **dite dans la fiche de relecture**. **Les 928 tests existants ne sont jamais modifiés.**

---

## 1. Ce qui existe déjà : 39 scénarios et 13 cas particuliers, rangés par lot

*Ces résultats sont **ceux que tu as validés** (V2.1, `docs/scenarios-etape-2.md`, `docs/etape-2a-verifications.md`). Je ne les modifie pas. Chacun doit **porter son numéro dans le titre d'au moins un test** (méthode du 2B-4).*

### Lot 2C-1 — Report, confirmation, déficit, ajustements

| N° | Situation | Résultat attendu (déjà validé) |
|---|---|---|
| S-50 | Reste libre non touché : mois 1 **322,32 €**, mois 2 mêmes chiffres | Mois 2 : total **644,64 €** = principal **322,32 €** + report non confirmé **322,32 €** à part |
| S-54 | Déficit : revenus 2 000,00 €, charges 1 500,00 €, budget 400,00 €, hors budget 250,00 € | Reste libre **− 150,00 €** ; mois suivant : **− 50,00 €** (reporté), **+ 100,00 €** (couvert par l'épargne), **+ 100,00 €** avec ajustement visible de **150,00 €** (non reporté) |
| S-90 | Mois 1 **322,32 €** ; mois 2 **644,64 €** | Situation de départ |
| S-91 | Dépense oubliée de **100,00 €** au mois 1 | Mois 1 **222,32 €** ; mois 2 **544,64 €** |
| S-92 | Déplacement de **300,00 €** vers l'épargne au mois 2 | Mois 2 **344,64 €** |
| S-93 | Même cas + dépense oubliée de **100,00 €** | Mois 2 **244,64 €** |
| S-94 | Même cas + dépense oubliée de **400,00 €** | Mois 1 **− 77,68 €** ; mois 2 **− 55,36 €**, avec le message d'explication |
| S-95 | EDF 90 → 96 € « depuis janvier » | **− 6,00 €** par mois ; cumul **− 12,00 €** fin février |
| S-96 | Suppression puis annulation (corbeille) | Dépense **restituée à l'identique** |
| S-207 | Actualisation automatique après une longue absence (Camille) | Périodes préparées **dans l'ordre**, aucune dépense inventée |
| CP-11 | Confirmation « il me reste 300,00 € » (calculé 322,32 €) | Écart **− 22,32 €**, ajustement visible ; mois 2 : **322,32 + 300,00 = 622,32 €** (sans confirmation : 322,32 + 322,32 non confirmés = **644,64 €**) |

### Lot 2C-2 — Fiabilité « certain », bornes, calcul partiel

| N° | Situation | Résultat attendu (déjà validé) |
|---|---|---|
| S-100 | EDF inconnu, toutes les autres catégories complètes, aucun montant estimé | « **Au plus 412,32 €**, il manque EDF » |
| S-101 | EDF estimé à 90,00 € | **322,32 €**, « estimé » |
| S-102 | EDF payé 94,10 € | **318,22 €** |
| S-103 | Revenu de Bob inconnu (Alice 1 874,50 €) | « **Au moins − 925,50 €** » **seulement si les dépenses sont à jour** ; sinon calcul partiel |
| S-104 | Date de réception inconnue | Ligne dans sa période, **signalée** dans le bilan annuel |
| S-105 | Aucune dépense saisie pendant une période | **Bilan incomplet**, jamais « 0 € dépensé » |
| S-106 | Prix ou quantité manquant sur une ligne de ticket | La ligne n'entre pas dans les prix unitaires |
| S-204 | « Au plus 800 € » | Même résultat **seulement si la liste des revenus est déclarée complète** ; sinon calcul partiel |
| S-205 | « Au moins 200 € » | Même résultat **avec ses conditions** ; variante b (sens opposés) : calcul partiel |
| S-211 | Dépenses peut-être non saisies | « Au plus 412,32 € » **reste valable** (« d'après vos dépenses saisies ») ; revenu de Bob inconnu + dépenses non à jour = **calcul partiel** |
| CP-13 | Les trois montants en milieu de période | Argent restant à ce jour **1 925,00 €**, « probable au mieux » ; **certain seulement avec dépenses à jour** |

### Lot 2C-3 — Épargne

| N° | Situation | Résultat attendu (déjà validé) |
|---|---|---|
| S-80 | Livret **3 200,00 €** dont réserves **700,00 € + 500,00 €** | Épargne **3 200,00 €** ; réservé **1 200,00 €** ; libre **2 000,00 €** |
| S-81 | Solde 1 000,00 € + 2 virements de 200,00 € → solde déclaré 1 400,00 € | Variation **400,00 €**, **expliquée** |
| S-82 | Même cas, solde déclaré **1 450,00 €** | **50,00 € non expliqués**, jamais une économie |
| S-83 | Apport d'épargne de 100,00 € | **Jamais un revenu**, listé à part |
| S-84 | Solde manquant à la date de fin | **Variation inconnue**, jamais 0 |
| CP-12 | Réserve « vacances » 700,00 €, objectif 1 200,00 € au 31 juillet 2027 | **Il manque 500,00 €** ; 8 périodes ; **suggestion 62,50 €** par période |

### Lot 2C-4 — Provisions, prévisions, équivalents mensuels

| N° | Situation | Résultat attendu (déjà validé) |
|---|---|---|
| S-60 | Assurance de 600,00 € en décembre, **50,00 € par mois** | Reste libre **272,32 €** chaque mois ; total de l'année **600,00 €** |
| S-61 | Double comptage évité | Un calcul faux donnerait **1 200,00 €** |
| S-62 | Payée **630,00 €** | Dépassement **30,00 €** ; reste libre décembre **242,32 €** |
| S-63 | Provision commencée en avril (9 mois) | **66,67 € × 6 + 66,66 € × 3 = 600,00 €** |
| S-64 | Payée en octobre (7 dotations) | Provision **466,68 €** ; dépassement **133,32 €** ; dotations suivantes arrêtées |
| S-65 | Payée **580,00 €** | **20,00 €** restent dans la provision |
| S-66 | Provision annulée avec 300,00 € cumulés | Les **300,00 €** restent affectés ; tu les déplaces toi-même |
| S-203 | Retraité : revenus de natures différentes, provision sans double comptage | Mêmes résultats, plus octobre (taxe) et novembre |
| S-208 | Provision insuffisante avant une facture annuelle | A7 : écart, date, suggestion en trois chiffres |
| S-213 | Une provision confirmée n'est pas de l'argent mis de côté | Réservation ≠ virement réel |
| CP-15 | Provision pour une charge annuelle : la suggestion | Dotation suggérée au centime, au plus grand reste |
| CP-17 | Somme déjà mise de côté avant la première dotation (taxe 600,00 €, 300,00 € déclarés) | Le déclaré devient le **cumul de départ** ; écart et suggestion réduits |
| CP-19 à CP-24 *(dans `docs/etape-2a-verifications.md`)* | Trimestrielle 100,00 € ; bimestrielle 90,00 € ; semestrielle 600,00 € ; dates une à une ; annuelle de montant inconnu ; « tous les 18 mois » 900,00 € | **33,34 / 33,33 / 33,33** ; **45,00 €** ; **100,00 €** ; dotation jusqu'à chaque date ; **aucune dotation, « à compléter »** ; **50,00 € × 18** |

### Lot 2C-5 — Observation et bilans

| N° | Situation | Résultat attendu (déjà validé) |
|---|---|---|
| S-130 | Courses 438,20 €, carburant 91,50 €, restaurants 120,00 €, manteau 189,90 € (exceptionnel) | Suggestions **440 €**, **90 €**, **120 €** ; manteau écarté ; total **650 €** |
| S-131 | Ressources de 1 232,32 € | **Marge 582,32 €** |
| S-132 | Ressources de 600,00 € | « **Il manque 50,00 €** » ; **aucun budget inventé** |
| CP-07 | Chaussures 80,00 € (20 déc. 2027), remboursées 80,00 € (10 janv. 2028) | Flux 2027 : sortie **80,00 €** ; flux 2028 : remboursement **80,00 €** (pas un revenu) ; coût net **0,00 €** chaque année |
| CP-14 | Observation de 30 jours, jour 20, 300,00 € de courses | **Aucune suggestion**, aucun « à ce rythme » |

### Lot 2C-7 — Preuves finales

| N° | Situation | Résultat attendu (déjà validé) |
|---|---|---|
| S-206 | Le profil ne change jamais un calcul (1 080 combinaisons) | **Aucune différence**, y compris sur les messages |

**Compte** : **10 + 10 + 5 + 10 + 3 + 0 + 1 = 39 scénarios** ; **1 + 1 + 1 + 8 + 2 = 13 cas particuliers** (CP-11 ; CP-13 ; CP-12 ; CP-15, CP-17, CP-19 à CP-24 ; CP-07, CP-14).

---

## 2. Les 38 scénarios nouveaux, S-230 à S-267 (propositions)

**Jeu de départ commun** : revenus **3 500,00 €**, charges **2 067,68 €**, budgets **910,00 €**, épargne prévue **200,00 €** → **reste libre propre 322,32 €** par mois (comme S-50). **Chaque chiffre ci-dessous a été recalculé** par un petit modèle arithmétique jetable (hors dépôt, **pas le moteur**) : **il prouve la cohérence de mes formules, pas que le futur moteur les respectera**, c'est le rôle des tests. **« Chiffré »** = calculé et vérifié ; **« à fixer »** = le principe est écrit, les chiffres exacts seront **calculés à la main et soumis** avant le code du lot.

### Lot 2C-1

**S-230 — Trois mois, rien n'est confirmé** *(R-C1 ; chiffré)*
Reste libre propre **322,32 €** chaque mois. **Mois 1** : 322,32 €. **Mois 2** : total **644,64 €** = principal **322,32 €** + non confirmé **322,32 €** (origine mois 1). **Mois 3** : total **966,96 €** = principal **322,32 €** + non confirmé **644,64 €** (origines mois 1 et 2).

**S-231 — On confirme le mois 1, pas le mois 2** *(R-C1, R-C2 ; chiffré ; décide D-C2)*
Mois 1 calculé 322,32 €, **déclaré 300,00 €** : **écart − 22,32 €**, ajustement visible. **Mois 2** : **622,32 €**, entièrement principal (300,00 sûrs + 322,32 propres). **Mois 3** : total **944,64 €**, **principal 622,32 €**, **non confirmé 322,32 €** (origine mois 2). *Option B de D-C2 : principal 322,32 €, non confirmé 622,32 €.* **Variante c (à fixer)** : une somme venue d'un budget garde la règle M6 à travers le report.

**S-232 — Un déficit absorbe d'abord le sûr, puis reste un déficit** *(R-C3 ; chiffré ; **CORRIGÉ le 11 décembre, 18 h 57 UTC**)*
Suite de S-231, mois 3 avec **700,00 €** hors budget : reste libre propre **− 377,68 €**, total **244,64 €**, **principal − 77,68 €** (les 300,00 € sûrs absorbent d'abord, il manque 77,68 €), **non confirmé 322,32 € à part** (« couvert si confirmé », R10.4).
- **(a) Mois 4 (corrigé)** : **le déficit de 77,68 € reste dans le principal** : principal **244,64 €** (322,32 € propres − 77,68 €), **non confirmé 322,32 €** (origine mois 2, **inchangé**), total **566,96 €**. L'appli dit : « le déficit de 77,68 € du mois 3 serait couvert si le report du mois 2 est confirmé ». **Jamais de déficit masqué.**
- **(b) On confirme ensuite le mois 2** (déclaré **622,32 €**, aucun écart) : mois 3 principal **244,64 €**, non confirmé **0,00 €** ; mois 4 principal **566,96 €** = total.
- **(c) On déclare 600,00 € pour le mois 2** (écart − 22,32 €, ajustement visible) : mois 4 principal et total **544,64 €**.
- **(d) Sans aucune confirmation** (S-230 + 700,00 € au mois 3) : principal **− 377,68 €**, non confirmé **644,64 €**, total **266,96 €**. **On confirme tard le mois 1** (300,00 €) : on retrouve **exactement (a)** pour le mois 3 (− 77,68 € / 322,32 € / 244,64 €). **On annule** cette confirmation : retour **exact** à − 377,68 € / 644,64 € / 266,96 € (le total remonte de 22,32 € : l'ajustement part avec la confirmation, **dit**).
*(Ma version de 17 h donnait au mois 4 « principal 322,32 €, non confirmé 244,64 € » : **le déficit disparaissait du principal sans qu'aucune confirmation n'ait eu lieu**. Contraire à R10.3, R10.4 et à ta règle du jour : **abandonnée**, conservée dans `versions-precedentes/`.)*

**S-233 — Confirmation tardive, puis correction après confirmation** *(R-C7 ; chiffré)*
**(a)** On confirme le mois 1 **après** avoir vécu les mois 2 et 3 : **même état exactement** que S-231 **(si aucun mois postérieur n'a été confirmé entre-temps ; sinon S-255)**. **(b)** À partir de S-231, on ajoute une **dépense oubliée de 100,00 €** au mois 1 (calculé **222,32 €**) : **ce que les faits soutiennent pour le mois 1 est 200,00 €** (222,32 − 22,32), **le mois 2 montre 522,32 €** (322,32 + 200,00), **écart signalé 100,00 €** (tu avais confirmé 300,00 €), **le confirmé de 300,00 € et l'ancien montant du mois 2 (622,32 €) restent dans l'historique**, **dit, jamais absorbé**. **(c) Correction aggravante (400,00 €) : S-257. (d) Correction qui retire une dépense : S-267.**

**S-234 — Déficit non reporté, puis correction qui l'aggrave** *(R-C7 ; chiffré)*
S-54 : reste libre **− 150,00 €** non reporté (**ajustement 150,00 €**, motif), mois suivant propre **100,00 €** → total **100,00 €**. **Correction rétroactive : + 70,00 € de dépenses** au mois 1 : déficit **− 220,00 €**, **l'ajustement reste 150,00 €**, mois suivant **30,00 €** (les 70,00 € sont reportés), **l'appli l'explique** et propose d'ajuster à nouveau. **Variante : correction qui améliore le déficit : S-258 (chiffrée).**

**S-235 — Première période partielle** *(R-C4 point 4 ; à fixer)*
Suivi commencé le 18 du mois : la période est **marquée partielle** ; son reste libre (calculé sur les faits depuis le début du suivi) est **reporté comme non confirmé** avec « **suivi commencé le 18** » ; **jamais présentée comme un cycle complet**, **aucune suggestion d'observation** ; **son bilan porte la même marque** (R14.5, QC-28). *(Se vérifie aussi pour la période de paie à paie ouverte avant la première paie.)* **Variante en déficit : S-259.**

**S-255 — Confirmation tardive d'un mois antérieur à un mois déjà confirmé** *(R-C7 point 5 ; chiffré)*
Trois mois du jeu de départ. **À l'heure** : mois 1 déclaré **300,00 €** (ajustement − 22,32 €), puis mois 2 déclaré **600,00 €** (calcul 622,32 €, ajustement − 22,32 €) : mois 2 **600,00 €**, écart **0,00 €**. **Hors d'ordre** : on déclare **d'abord le mois 2** (**600,00 €** sur un calcul de 644,64 € : ajustement **− 44,64 €, figé**), **puis, plus tard, le mois 1** (300,00 €) : le calcul du mois 2 devient 622,32 €, **l'ajustement figé ne change pas**, mois 2 **577,68 €** et **écart signalé 22,32 €** (600,00 − 577,68 ; **le principal est celui que les faits soutiennent, 577,68 €**, les 600,00 € confirmés restent dans l'historique), **dit, jamais absorbé**. *(Ce n'est PAS l'état de l'heure : le mot « exactement » ne vaut que sans confirmation postérieure.)*

**S-256 — Annuler une confirmation = ne l'avoir jamais saisie** *(R-C7 point 4 ; chiffré)*
S-231 (mois 1 déclaré 300,00 €, ajustement − 22,32 €) : mois 2 **622,32 €**. **On annule la confirmation** : **l'ajustement part avec elle** ; retour **exact** à S-230 : mois 2 total **644,64 €** = principal **322,32 €** + non confirmé **322,32 €**. **On la saisit de nouveau** : retour exact à S-231. **Avec S-232 (700,00 € au mois 3)** : annuler fait passer le principal de **− 77,68 €** à **− 377,68 €** et le total de **244,64 €** à **266,96 €** (+ 22,32 € : l'ajustement retiré, **dit**) ; **les déplacements déjà faits ne bougent pas** et **un déplacement que la confirmation couvrait peut ne plus l'être : l'alerte K17 redevient exacte**, jamais masquée. **Défaut visé** : l'ajustement reste quand la confirmation est annulée.

**S-257 — Correction aggravante après une confirmation : le montant soutenu par les faits passe en premier** *(R-C7 point 3 a ; chiffré ; **REFAIT le 12 décembre, 09 h 37 UTC** selon F-6)*
S-231, puis **dépense oubliée de 400,00 €** au mois 1 (calculé − 77,68 €). **Le confirmé de 300,00 € reste un fait de l'historique** (R12.3). **Ce que les faits soutiennent pour le mois 1 : − 77,68 − 22,32 = − 100,00 €.** **Le mois 2 montre 222,32 €** (322,32 − 100,00) : **c'est le montant principal**. **Écart signalé : 400,00 €** (300,00 − [− 100,00]) : « tu avais confirmé 300,00 € pour le mois 1 ; les faits n'en soutiennent plus que − 100,00 € ». **L'ancien montant du mois 2 (622,32 €) et le confirmé de 300,00 € restent dans l'historique.** **Aucune suggestion d'épargne supplémentaire** tant que l'écart n'est pas résolu (S-266). **Tu le résous** en reconfirmant le mois 1 (nouvelle déclaration, nouvel ajustement, l'ancien conservé) ou en corrigeant la saisie. *(Ma version du 11 décembre donnait les deux valeurs côte à côte, 622,32 € « confirmé gelé » et 222,32 € « soutenu » : **remplacée par ton choix**, conservée dans `versions-precedentes/`.)* **Défaut visé** : le confirmé gelé (622,32 €) affiché comme montant principal, ou effacé de l'historique.

**S-258 — Un déficit qui s'améliore après un « déficit non reporté » : l'écart reste à vérifier** *(R-C7 point 2 ; chiffré ; **PRÉCISÉ le 12 décembre, 09 h 37 UTC** selon F-5)*
S-54 : reste libre **− 150,00 €**, déficit **non reporté** (ajustement **+ 150,00 €**, motif), mois suivant propre **100,00 €** → total **100,00 €**. **Correction rétroactive : on retire 70,00 € de dépenses** : le déficit réel est **− 80,00 €**. **L'ajustement reste 150,00 € (préservé, fait de ta part)** mais **il ne couvre que 80,00 €** : **70,00 € apparaîtraient** (− 80,00 + 150,00). **Règle (tes mots : « l'écart reste à vérifier et ne devient jamais utilisable sans confirmation explicite »)** : ces **70,00 €** sont une **somme À VÉRIFIER**, **à part** : mois suivant **montant principal 100,00 €**, **à vérifier 70,00 €**, **total 170,00 €**. **Elle n'entre ni dans le principal, ni dans une borne « au moins », ni dans une base de proposition**, **jusqu'à ta confirmation explicite** (nouvelle déclaration du mois 1, ou « Je confirme ces 70,00 € »). **Défaut visé** : les 70,00 € comptés dans le montant principal, ou utilisés sans confirmation (argent créé).

**S-259 — Première période partielle en déficit** *(R-C4 point 4, D-C5 ; chiffré)*
Suivi commencé le 18 : depuis le début du suivi, charges **120,00 €** et aucun revenu (la paie date d'avant) : reste **− 120,00 €**, **marqué « suivi commencé le 18 »**. Mois suivant : propre **322,32 €** ; **le déficit est dans le montant principal** : principal **202,32 €** (322,32 − 120,00), total **202,32 €**. **Jamais** « non confirmé, donc à part » : un déficit n'est jamais mis à part.

**S-267 — Une dépense est retirée après une confirmation : les faits soutiennent PLUS que le confirmé** *(R-C7 point 3 b ; chiffré ; nouveau, 12 décembre)*
S-231 (mois 1 déclaré **300,00 €**, ajustement − 22,32 €), puis **une dépense de 50,00 € est retirée** du mois 1 (calculé **372,32 €**). **Les faits soutiennent 350,00 €** (372,32 − 22,32), **le confirmé est 300,00 €** : **écart signalé − 50,00 €** (les faits soutiennent 50,00 € de plus). **Le mois 2 montre : montant principal 622,32 €** (322,32 + 300,00, **jamais plus que ce que tu as confirmé**), **50,00 € À VÉRIFIER à part**, **total 672,32 €**. **Les 50,00 € ne sont utilisables qu'après ta confirmation explicite** (reconfirmer le mois 1 à 350,00 €) ; **aucune suggestion d'épargne supplémentaire d'ici là**. **Sans cette règle**, la version du 11 décembre reportait 300,00 € et **50,00 € disparaissaient** du total (622,32 € au lieu de 672,32 €). **Défaut visé** : argent perdu, ou argent utilisé sans confirmation.

### Lot 2C-2

**S-236 — « Au plus » à travers le report** *(R-C5 ; chiffré)*
EDF inconnu au mois 1, **toutes les autres catégories complètes**, aucun montant estimé : mois 1 « **au plus 412,32 €** ». Mois 2 (complet, propre 322,32 €) : « **au plus 734,64 €** ». EDF saisi à 90,00 € : mois 1 **322,32 €**, mois 2 **644,64 €** (rien n'est perdu, R19.9).

**S-237 — Sens opposés : calcul partiel qui se propage** *(R-C4, R-C5 ; chiffré)*
Mois 1 : un revenu **et** une charge inconnus (sens opposés) : **calcul partiel**, aucune borne. **Mois 2** : propre **322,32 €**, **report inconnu**, **aucun total**, **aucune borne**. *(Jamais le report compté pour zéro.)*

**S-238 — « Certain » à travers le report** *(R-C2 ; chiffré)*
Mois 1 **certain** (tout confirmé, quatre catégories complètes, dépenses à jour) : report **sûr 322,32 €**. Mois 2 certain lui aussi : principal **644,64 €**, fiabilité **« certain »**. **Variante** : mois 1 **sans dépenses à jour** → principal **322,32 €** + non confirmé **322,32 €**, fiabilité **« probable » au mieux** (jamais « certain » tant qu'une part non confirmée est portée).

**S-239 — La déclaration qui débloque, puis la complétion** *(R-C4, R-C7 ; chiffré)*
Mois 1 en calcul partiel (S-237). Tu déclares **« il me reste 300,00 € »** : **aucun écart, aucun ajustement** ; mois 2 : **622,32 €**, **sans borne ni inconnu**. **Plus tard**, les montants manquants sont saisis : mois 1 calculé **322,32 €** ; **le déclaré reste** (mois 2 **622,32 €** inchangé), **écart signalé − 22,32 €** (les faits soutiennent 22,32 € de plus que ton déclaré) : **22,32 € À VÉRIFIER à part**, total **644,64 €** (R-C7 point 3 b, F-5), **dit**.

**S-261 — Une borne « au plus » négative est un déficit certain** *(R-C5 ; chiffré)*
Mois 1 : revenus **3 500,00 €** (complets), charges connues **2 900,00 €**, budgets **910,00 €**, épargne prévue **200,00 €**, **EDF inconnu** (toutes les autres catégories complètes, aucun montant estimé) : « **au plus − 510,00 €** » : **déficit certain d'au moins 510,00 €**, affiché comme **déficit**, **jamais « inconnu »**. **Mois 2** (complet, propre **322,32 €**) : « **au plus − 187,68 €** » (− 510,00 + 322,32), **dans le montant principal**. EDF saisi à 90,00 € : mois 1 **− 600,00 €**, mois 2 **− 277,68 €** (rien n'est perdu, R19.9).

### Lot 2C-3

**S-240 — L'origine à travers l'épargne** *(R-C9 ; chiffré)*
Mois 1 et mois 2 : rien confirmé : parts reportées **322,32 € + 322,32 €** non confirmées = **644,64 €**. Mois 2 : **300,00 €** du reste libre vers l'épargne (origine **mois 1**, la plus ancienne). Mois 3 : **300,00 €** de l'épargne vers « courses ». **Total non confirmé : 644,64 € avant et après.** On **confirme le mois 1** : **22,32 €** (reste libre) **+ 300,00 €** (courses) = **322,32 € sûrs** ; **il reste 322,32 € non confirmés** (mois 2).

**S-241 — Retrait supérieur au solde déclaré** *(R-C8 ; chiffré)*
Livret **1 000,00 €** déclaré ; retrait de **1 300,00 €** vers le reste libre : **jamais refusé**, **avertissement A2 : 300,00 € de plus que le solde déclaré**, le reste libre reçoit **1 300,00 €** comme **apport (jamais un revenu)**.

**S-242 — Réserves supérieures au solde** *(R-C8 ; chiffré)*
Livret **1 000,00 €**, réserves **700,00 € + 500,00 € = 1 200,00 €** : **K9 « à vérifier »**, **200,00 €** de réserves sans solde ; **aucun montant « libre » d'épargne affiché** ; **le reste libre n'est pas touché**.

**S-243 — Virement entre deux comptes d'épargne** *(R-C8 ; chiffré)*
Compte A **1 000,00 €**, compte B **500,00 €**, virement de A vers B **200,00 €** : A **800,00 €**, B **700,00 €**, **total 1 500,00 € inchangé**, **économie 0,00 €**, **ni apport, ni dépense, reste libre inchangé**.

**S-260 — Déclarer un reste libre ne change pas l'origine des sommes déjà déplacées** *(R-C2 ; chiffré ; suite de S-240)*
État de S-240 au mois 3 : reste libre **666,96 €** (22,32 € du mois 1 + 322,32 € du mois 2 + 322,32 € propres) ; **300,00 €** de l'épargne sont allés dans « courses » (origine mois 1, non confirmés). **Tu déclares 650,00 €** : ajustement **− 16,96 €**, **tout le reste libre devient sûr d'un seul bloc (650,00 €)**. **Les 300,00 € de « courses » restent non confirmés** (origine mois 1 : le mois 1 n'est pas confirmé). **On confirme ensuite le mois 1** : les 300,00 € deviennent sûrs.

**S-250 — Montant de départ facultatif : aucun résultat ne change** *(R-C17 ; QC-26 = A ; chiffré à partir de CP-13 et R18)*
Jeu de départ, milieu de mois : argent restant à ce jour **1 925,00 €**, reste prévisionnel **1 157,32 €**, reste libre **297,32 €**. **(a)** Tu déclares un **montant de départ de 1 500,00 €** : **les trois montants sont identiques au centime**, il porte la nature **« déclaré par toi »**, **n'est ajouté ni aux revenus ni à l'argent restant**, et **l'équation de conservation est vraie sans lui**. **(b)** Tu ne le renseignes pas, ou tu réponds « je préfère ne pas répondre » : **mêmes chiffres, même fiabilité** (jamais zéro, jamais une baisse de fiabilité). **(c)** Tu le modifies (1 500,00 → 1 800,00 €) : **toujours les mêmes chiffres** ; l'ancien reste dans l'historique *(proposition)*.

### Lot 2C-4

**S-244 — Équivalents mensuels et coût annuel** *(R-C12 ; chiffré)*
Taxe **600,00 €** (une fois), assurance **2 × 240,00 €**, eau **4 × 90,00 €** : coût annuel **1 440,00 €**, équivalent mensuel **120,00 € « environ »**. **Variante** : un abonnement de montant inconnu → « **au moins 1 440,00 €** », il est **listé comme manquant**.

**S-245 — Provision de 50,00 € par mois sur 12 mois, sans report inventé** *(R-C10, R-C1 ; chiffré)*
Provision de **50,00 €** par mois, rien dépensé hors prévu, rien confirmé : reste libre propre **272,32 €** ; **12 mois cumulés : 3 267,84 €** = 12 × 322,32 € − **600,00 €** (une provision n'est **pas** comptée deux fois).

**S-246 — Aperçu de la période suivante sans report inventé** *(R-C11 ; chiffré)*
Période en cours en calcul partiel : l'aperçu donne **322,32 € propres**, **report inconnu**, **aucun total**. *(Si le report était estimé, le total aurait l'air exact : refusé.)*

### Lot 2C-5

**S-247 — Bilan annuel d'une période à cheval sur deux années** *(R-C14 ; chiffré)*
Période du **20 décembre au 19 janvier** ; courses **90,00 €** le 28 décembre, salaire **1 800,00 €** le 2 janvier, courses **60,00 €** le 5 janvier. **2026** : **− 90,00 €**. **2027** : **+ 1 740,00 €** (1 800,00 − 60,00). **Somme des deux années = 1 650,00 € = bilan de la période** (1 800,00 − 150,00). Chaque remboursement une fois par lecture.

**S-248 — Observation partielle puis complète** *(R-C13 ; chiffré à partir de CP-14 et S-130)*
Jour 20 sur 30 : **300,00 € de courses saisis**, **aucune suggestion**. Période **terminée**, « J'ai noté toutes mes dépenses de cette période » : **courses 438,20 €** → suggestion **440 €** (S-130) ; carburant **90 €**, restaurants **120 €**, manteau écarté, **total 650 €**.

### Lot 2C-6 *(seulement si R24 est validée)*

**S-249 — Trois sortes d'épargne, deux projets, chaque euro une seule fois** *(R-C15 ; chiffré ; **REFAITE le 11 décembre, 18 h 34 UTC**)*
Fin de période. Reste libre **sûr 322,32 €** (3 500,00 − 2 067,68 − 910,00 − 200,00) ; **épargne prévue non affectée 200,00 €** (**déjà retirée** du reste libre) ; projet **A « vacances »** réservé **700,00 €**, objectif **1 200,00 €** (manque **500,00 €**) ; projet **B « voiture »** réservé **300,00 €**, objectif **900,00 €** (manque **600,00 €**). **Tu as choisi** : priorité **A puis B**, part gardée libre **50 %** → plafond proposable **161,16 €** (322,32 × 50 ÷ 100).
- **(a) Proposition.** A reçoit **200,00 €** (épargne prévue) **+ 161,16 €** (reste libre) = **361,16 €** → A réservé **1 061,16 €**, **il manque 138,84 €**. B : **0,00 €**, réservé **300,00 €**, manque **600,00 €**. Reste libre après : **161,16 €** (« Il vous resterait 161,16 € »). **Conservation** : avant **700,00 + 300,00 + 200,00 + 322,32 = 1 522,32 €** ; après **1 061,16 + 300,00 + 0,00 + 161,16 = 1 522,32 €**.
- **(b) Tu n'as pas fixé de part gardée libre** : **seule l'épargne prévue** va à A (A réservé **900,00 €**, manque **300,00 €**) ; **rien n'est tiré du reste libre** (**322,32 €**, intact).
- **(c) Tu n'as pas choisi de priorité** : **aucune répartition** ; KOMBIEN demande d'abord la priorité.
- **(d)** La réserve de **B (300,00 €)** n'est **jamais** prise pour A, même si A manque encore **138,84 €**.
- **(e) A a déjà atteint 1 200,00 €** : il ne reçoit plus rien ; **B reçoit 200,00 + 161,16 = 361,16 €** → B réservé **661,16 €**, **il manque 238,84 €**.
- **(f) Tu acceptes seulement 100,00 € du reste libre** : A réservé **1 000,00 €** (700,00 + 200,00 + 100,00), reste libre **222,32 €**, conservation **1 522,32 €**. **Tu refuses tout** : **rien ne change** et la proposition **ne revient pas** dans cette période.
*(L'ancienne version de 17 h donnait à B « 72,32 €, 72,32 €, puis 322,32 €, il manque 433,04 € » parce qu'elle comptait **la totalité** du reste libre comme capacité : **contraire à ta règle du jour, abandonnée** ; conservée dans `versions-precedentes/`.)*

**S-251 — Le même euro n'est jamais compté deux fois (épargne prévue, virement, affectation)** *(R-C15, R7.3 ; chiffré)*
Même départ que S-249. **Tu affectes les 200,00 € d'épargne prévue au projet A, puis tu fais le virement de 200,00 €** : **le reste libre reste 322,32 €** (pas 122,32 €) ; la **capacité tirée du reste libre reste 322,32 €** (pas 522,32 €) ; **A est à 900,00 €**, une seule fois (pas 1 100,00 €). **Variante b** : tu vires **250,00 €** pour 200,00 € prévus : **seul l'excédent de 50,00 €** réduit le reste libre → **272,32 €** ; l'excédent est de l'**épargne versée non affectée** ; conservation **900,00 + 300,00 + 50,00 + 272,32 = 1 522,32 €**. **Variante c** : tu vires **150,00 €** et déclares la ligne terminée : **la différence de 50,00 € revient** au reste libre → **372,32 €** ; A à **850,00 €** ; conservation **850,00 + 300,00 + 372,32 = 1 522,32 €**.

**S-252 — Jamais la totalité du reste libre n'est proposée** *(R-C15 ; chiffré)*
Reste libre sûr **322,32 €**, part gardée libre **50 %** : proposition **≤ 161,16 €**, avec « **Il vous resterait 161,16 €** » et « Ne rien faire » **aussi visible**. **Pour toute part gardée de 1 % à 99 %**, la proposition est **strictement inférieure** à 322,32 € (arrondie **à la baisse**). **Une part gardée de 0 % est refusée comme réglage.** **Plusieurs projets** : la **somme** de leurs propositions ≤ **161,16 €** (pas 161,16 € **chacun**). **Si tu affectes toi-même 322,32 € à B** : **permis** ; l'écran montre seulement « **Il vous resterait 0,00 €** », **sans reproche ni blocage** ; le reste libre est **0,00 €** (un fait, pas un déficit).

**S-253 — La proposition ne s'appuie que sur la part sûre** *(R-C15, R-C2 ; chiffré ; suite de S-231 et S-230)*
Fin du **mois 2** de S-231 : reste libre **622,32 €** = **300,00 € sûrs** (report déclaré) + **322,32 € de ce mois, non confirmés**. Part gardée libre **50 %** : plafond **150,00 €** (50 % de **300,00 €**), **pas 311,16 €** (50 % de 622,32 €). **Tu confirmes le mois 2** : base **622,32 €**, plafond **311,16 €**. **Variante (S-230, rien n'est confirmé)** : base **0,00 €** → **aucune proposition** tirée du reste libre, « informations insuffisantes », **jamais un montant estimé**.

**S-254 — Pas de proposition tirée du reste libre en cas de déficit ou de calcul partiel** *(R-C15, R-C3, R-C4 ; chiffré ; suite de S-232 et S-237)*
**Mois 3 de S-232** : principal **− 77,68 €** : **aucune proposition** tirée du reste libre ; **jamais** un déficit « financé » par de l'épargne. **L'épargne prévue (200,00 €) peut toujours être affectée à un projet** : elle ne touche pas au reste libre. **Mois 2 de S-237 (calcul partiel)** : **aucune proposition**, « informations insuffisantes ».

**S-262 — La somme gardée libre se fixe en euros** *(R-C15, D-C17 = A ; chiffré)*
Même départ que S-249 (reste libre sûr **322,32 €**, épargne prévue **200,00 €**, A **700,00 € / 1 200,00 €**, B **300,00 € / 900,00 €**, priorité A puis B). **Tu fixes « je garde 200,00 € »** (en euros, pas en pourcentage) : plafond **122,32 €** (322,32 − 200,00) ; **A reçoit 200,00 € + 122,32 € = 322,32 €** → réservé **1 022,32 €**, manque **177,68 €** ; reste libre après **200,00 €** (« Il vous resterait 200,00 € ») ; **conservation 1 022,32 + 300,00 + 0,00 + 200,00 = 1 522,32 €**. **Variantes** : (b) tu gardes **322,32 € ou plus** : plafond **0,00 €**, aucune proposition tirée du reste libre ; (c) **0,00 €** (ou 0 %) : **refusé** ; (d) **un seul réglage actif** : en saisir un en pourcentage remplace celui en euros (historique conservé) ; (e) **aucun réglage** : rien tiré du reste libre (S-249 b).

**S-263 — Proposition à la demande, en cours de période** *(R-C15, D-C18 = B ; chiffré ; suite de S-231)*
**Mois 2 de S-231, période en cours** : principal **622,32 €** = **300,00 € sûrs** + 322,32 € propres **non confirmés**. Tu as fixé **50 %** et tu **demandes** une proposition (un geste de ta part) : **base sûre = 300,00 €** (les 322,32 € propres du mois ne comptent pas), plafond **150,00 €** ; A reçoit **200,00 € (épargne prévue) + 150,00 €** ; principal après **472,32 €** (« Il vous resterait 472,32 € »). **Rien n'est proposé de lui-même.** **Puis une dépense de 700,00 € hors budget le même mois** : reste libre propre **− 377,68 €**, sûr restant **150,00 €**, **principal − 227,68 €** : **déficit exact, jamais masqué** ; **le moteur ne défait pas l'affectation** (tu peux l'annuler : « ne l'avoir jamais faite », R24.8). **Sans confirmation (S-230)** : base **0,00 €** → « informations insuffisantes » (S-253).

**S-264 — Propositions successives : les affectations déjà acceptées sont comptées une seule fois** *(R-C15, R24.11 ; chiffré ; suite de S-263 ; **CORRIGÉ le 12 décembre, relecture V2.1** : le montant déclaré à la clôture)*
Mois 2 de S-231, part gardée libre **50 %**, A « vacances » **700,00 € / 1 200,00 €**. **À mi-période** : base sûre **300,00 €**, plafond **150,00 €** ; **tu acceptes 100,00 €** pour A (acceptation partielle) : A **800,00 €** (manque **400,00 €**), principal **522,32 €**. **À la clôture, tu déclares le reste du mois : 522,32 €** (**le reste libre affiché, après les 100,00 € déjà affectés**, jamais 622,32 € : **aucun écart**) ; **ta déclaration confirme le mois 2**, donc **les 100,00 € déjà affectés, dont l'origine est ce mois, deviennent sûrs** ; **la base de la période est 622,32 €** (522,32 + les 100,00 € déjà affectés, **avant toute affectation de la période**) ; **plafond total 311,16 €** ; **reste proposable 311,16 − 100,00 = 211,16 €** ; **A reçoit 211,16 €** (≤ son manque de 400,00 €) : A **1 011,16 €** (manque **188,84 €**), « Il vous resterait **311,16 €** » = **exactement la part que tu gardes**. **Conservation : 800,00 + 522,32 = 1 011,16 + 311,16 = 1 322,32 €.** **Variante (b)** : tu avais accepté **150,00 €** (tout le plafond) à mi-période : à la clôture **tu déclares 472,32 €** (622,32 − 150,00), la base est **622,32 €** et il reste **161,16 €** proposables, « Il vous resterait **311,16 €** ». **Variante (c)** : une proposition **refusée** à mi-période **ne revient pas** (R24.5) : la clôture ne la repropose pas. **Variante (d), en cours de période** *(relecture V2.1)* : **avant la clôture**, les 100,00 € acceptés ont été pris **sur le non confirmé** du mois (le reste libre redonne le non confirmé d'abord, R-C3 point 4) : **la base reste 300,00 €** (le sûr), plafond **150,00 €**, **il reste 50,00 € proposables** ; **jamais 400,00 € de base ni 100,00 € proposables** (compter un euro non confirmé comme sûr). **Défauts visés** : plafond recalculé sur le reste libre **déjà réduit** (50 % de 522,32 € = 261,16 € : « Il vous resterait **261,16 €** », soit **50,00 € de moins** que la part que tu gardes) ; affectation acceptée comptée deux fois ; **déclaration de 622,32 € sur un reste libre affiché de 522,32 €** (écart de + 100,00 €, **100,00 € créés**, conservation 1 422,32 € au lieu de 1 322,32 €) ; **euro affecté pris sur du non confirmé compté comme sûr** dans la base.

**S-265 — Tu restes libre : créer, modifier, suspendre, abandonner, changer de priorité, répartir tes économies** *(R-C15, R24.12 ; chiffré ; suite de S-249)*
Même départ que S-249 (reste libre sûr **322,32 €**, épargne prévue non affectée **200,00 €**, A **700,00 € / 1 200,00 €**, B **300,00 € / 900,00 €**, part gardée **50 %** ; **somme 1 522,32 €**). **(a) Tu suspends B** : B ne reçoit **aucune proposition** et **garde sa réserve de 300,00 €** ; A reçoit 200,00 € + 161,16 € = **361,16 €** (1 061,16 €) ; **somme 1 061,16 + 300,00 + 161,16 = 1 522,32 €**. **(b) Tu abandonnes A** : **l'étiquette est retirée**, **les 700,00 € restent sur le compte, non réservés** (**ni reste libre, ni disparus**, R24.10) ; B reçoit 200,00 € + 161,16 € = **361,16 €** (réservé **661,16 €**, manque **238,84 €**) ; **somme 661,16 + 700,00 + 161,16 = 1 522,32 €**. **(c) Tu répartis toi-même tes économies existantes** : tu affectes **238,84 €** de ces 700,00 € à B (objectif **900,00 €** atteint), **sans plafond ni blocage** ; **somme 900,00 + 461,16 + 161,16 = 1 522,32 €**. **(d) Tu affectes toi-même tout le reste libre à A** (au-delà du plafond) : **permis**, A **1 022,32 €**, « Il vous resterait **0,00 €** » **est une information, jamais un refus ni un reproche** ; **si un déficit apparaît plus tard, l'alerte le dit** (R10.4, K17), **sans rien bloquer**. **(e) Tu changes ta priorité** : les propositions **futures** suivent la nouvelle priorité ; **une affectation déjà acceptée n'est jamais défaite**. **Défauts visés** : un geste refusé, un message qui culpabilise, une réserve abandonnée qui devient du reste libre (argent créé) ou disparaît (argent perdu), un projet suspendu qui reçoit encore des propositions.

**S-266 — Aucune suggestion d'épargne supplémentaire tant qu'un écart n'est pas résolu** *(R-C7 point 3, R24.11 ; chiffré ; suite de S-258)*
Suite de S-258 : **le mois 2 avait été déclaré 100,00 €** (aucun écart) **avant** la correction qui retire 70,00 € de dépenses du mois 1 ; **les faits soutiennent maintenant 170,00 €** et **le confirmé reste 100,00 €** (R-C7 point 3 b) : principal **100,00 €**, **70,00 € à vérifier** à part, part gardée **50 %**. **Sans écart**, la base sûre de 100,00 € donnerait un plafond de **50,00 €**. **Avec 70,00 € à vérifier non résolus : aucune proposition tirée du reste libre** (« Un écart de 70,00 € est à vérifier avant toute suggestion d'épargne » : mots à l'étape 3) ; **l'affectation de l'épargne prévue non affectée reste possible** (ce n'est pas une épargne « supplémentaire » : à corriger si ta phrase la vise aussi) ; **tu peux toujours affecter toi-même, sans blocage**. **Tu confirmes explicitement** (nouvelle déclaration du mois 2 à **170,00 €** : une déclaration porte sur **le reste libre total affiché**, 100,00 + 70,00, **aucun écart**, l'ancienne est conservée) : base sûre **170,00 €**, plafond **85,00 €**. **Tu peux aussi écarter les 70,00 €** : nouvelle déclaration à **100,00 €** (écart − 70,00 €, ajustement visible, motif) : l'écart est résolu, base sûre **100,00 €**, plafond **50,00 €**. **Même règle avec S-257** (écart de 400,00 €). **Défaut visé** : une suggestion d'épargne tirée du reste libre pendant que l'écart n'est pas résolu.

*Compte : 12 + 5 + 6 + 3 + 2 + 10 = **38** (lot 2C-1 : S-230 à S-235, S-255 à S-259 et S-267 ; 2C-2 : S-236 à S-239 et S-261 ; 2C-3 : S-240 à S-243, S-250 et S-260 ; 2C-4 : S-244 à S-246 ; 2C-5 : S-247 et S-248 ; 2C-6 : S-249, S-251 à S-254 et S-262 à S-266). Après le 2C, le catalogue compterait **96 + 38 = 134** scénarios numérotés.*

---

## 3. Tests de propriété (milliers de situations tirées au hasard, vérificateur indépendant du moteur)

| # | Propriété | Lot |
|---|---|---|
| P-1 | **Continuité** : à chaque frontière de période, rien n'est perdu ni doublé (R-C6), **y compris quand le type de période change** | 2C-1 |
| P-2 | **Conservation de l'origine** : le **total non confirmé** ne change jamais par un déplacement, un remboursement, un changement de période, **ni par l'épargne, ni par une dépense ou un déficit** ; **confirmer une période d'origine rend sûre exactement sa part** | 2C-1, 2C-3 |
| P-3 | **Ordre de saisie indifférent** : saisir les mêmes faits dans un autre ordre donne **le même résultat** | 2C-1 |
| P-4 | **Recalcul** : « depuis zéro » = « après correction » ; **idempotent** | 2C-1 |
| P-5 | **Jamais de déficit masqué** à travers les périodes | 2C-1, 2C-7 |
| P-6 | **Aucune borne sans ses conditions** (4 pour « au plus », 5 pour « au moins »), **sur toute la chaîne**, **avec et sans dépenses à jour** | 2C-2 |
| P-7 | **Aucun total** quand une part du report est inconnue sans borne justifiée | 2C-2 |
| P-8 | **Annuel = somme des dates** : somme des périodes = bilan par dates réelles | 2C-5 |
| P-9 | **Aucune opération enregistrée n'est modifiée** par le moteur | tous |
| P-10 | **Profil, âge et accompagnement n'ont aucun effet** (S-206 rejoué sur le report) | 2C-7 |
| P-11 | **Un solde déclaré n'entre dans aucun calcul du reste libre** | 2C-3 |
| P-12 | **Épargne** : les virements entre comptes ne changent ni le total ni le reste libre | 2C-3 |
| P-13 | **Montant de départ** : les résultats sont **identiques avec ou sans lui**, **fiabilité comprise** ; il n'entre dans aucune somme | 2C-3 |
| P-14 | **Sur plusieurs années** : **continuité, origine, total non confirmé constant et aucun centime perdu** à chacune des 120 à 130 frontières (SIM-2 à SIM-4) | 2C-1, 2C-3, 2C-7 |
| P-15 | **Conservation (R24)** : épargne prévue non affectée + réservé + reste libre = **la même somme avant et après** toute affectation, acceptation partielle ou annulation ; **un virement réalisé = une seule ligne** (R7.3) | 2C-6 |
| P-16 | **Jamais deux fois le même euro, jamais la totalité** : aucun euro dans deux sortes ni dans deux projets ; **somme des propositions ≤ plafond < reste libre sûr** (pour toute part gardée de 1 % à 99 %, **et pour toute somme gardée en euros**) ; chaque projet ≤ son manque ; **aucune proposition** si la base est nulle, un déficit ou un calcul partiel | 2C-6 |
| P-17 | **Rien d'appliqué sans geste** : le moteur ne produit que des **propositions** ; **les opérations enregistrées ne changent jamais** ; **sans priorité ou sans part gardée choisie, rien n'est tiré du reste libre** ; une proposition refusée ne revient pas | 2C-6 |
| P-18 | **Aucun déficit masqué au changement de période** : si le principal d'une période est négatif et qu'elle n'est pas confirmée, **le principal suivant ≤ son propre reste libre + le principal précédent** (hors ajustement visible) ; **20 000 chaînes en exécution normale** | 2C-1 |
| P-19 | **Le total non confirmé ne baisse jamais sans confirmation** : ni par une dépense, ni par un déficit, ni par un changement de période | 2C-1 |
| P-20 | **Conservation visible** : à chaque période, **montant principal + part non confirmée + sommes à vérifier = Σ (propre + ajustements)** ; **les écarts signalés (confirmé que les faits ne soutiennent plus) sont nommés mais jamais ajoutés** ; aucun terme caché (version du 12 décembre) | 2C-1 |
| P-21 | **Annuler une confirmation = ne l'avoir jamais saisie** (l'ajustement part avec elle) ; **la ressaisir = retour exact** ; **une confirmation tardive hors d'ordre laisse un écart signalé** | 2C-1 |
| P-22 | **Une correction à la période k ne change aucune période antérieure à k** ; recalcul depuis zéro = recalcul après coup ; **une date qui change de période recalcule les deux** | 2C-1 |
| P-23 | **Propositions successives** : dans une période, **la somme tirée du reste libre par toutes les propositions acceptées ≤ le plafond calculé sur la base **sûre** de la période avant toute affectation (**le statut de chaque euro est recalculé aujourd'hui**)** ; **il reste toujours au moins la part gardée libre** ; une affectation acceptée n'est jamais comptée deux fois | 2C-6 |
| P-24 | **Une somme à vérifier n'est jamais utilisable sans confirmation explicite** : jamais dans le montant principal, une borne « au moins » ou une base de proposition ; **principal ≤ ce que les faits soutiennent ET ≤ ce que tu as confirmé** ; **le confirmé précédent reste dans l'historique** ; **aucune suggestion d'épargne supplémentaire tant qu'un écart n'est pas résolu** ; **20 000 chaînes avec corrections après confirmations** | 2C-1, 2C-6 |
| P-25 | **Liberté de l'utilisateur** : **aucune** affectation, aucun déplacement, aucune création, modification, suspension ou abandon de projet, aucun changement de priorité **n'est refusé** par le moteur (seulement signalé) ; **suspendre ou abandonner ne crée ni ne détruit d'argent** ; **un changement de priorité ne défait aucune affectation acceptée** | 2C-6 |

## 3 bis. Simulations sur plusieurs années d'utilisation (D-C15 complétée, 11 décembre 2026)

*Ta demande : « ajouter des simulations portant sur plusieurs années d'utilisation, avec un volume important de données. KOMBIEN doit rester fluide, y compris sur des téléphones moins puissants. » Le raisonnement, les mesures et les seuils sont dans le **programme, section 9 bis**. Ici : les jeux et ce qu'ils vérifient. **Les volumes sont des propositions de départ**, données **inventées**, **graine fixe**.*

| Jeu | Durée | Périodes | Opérations par période | Total | Rôle |
| --- | --- | --- | --- | --- | --- |
| **SIM-1** | 1 an | 12 mensuelles | 60 | 720 | Usage normal (**version légère dans l'exécution normale**) |
| **SIM-2** | 3 ans | 36 mensuelles | 100 | 3 600 | Usage soutenu |
| **SIM-3** | 5 ans | 130 périodes de deux semaines | 80 | 10 400 | Périodes courtes et nombreuses |
| **SIM-4** | 10 ans | 120 mensuelles | 200 | 24 000 | Cas extrême |

**Chaque jeu vérifie** : **justesse** (P-1, P-2, P-5, P-14 par le vérificateur indépendant) **et vitesse** (calcul complet depuis zéro ; recalcul après une correction très ancienne ; ajout d'une dépense dans la période en cours ; confirmation ajoutée ou retirée au milieu ; mémoire). **Aucun seuil n'est fixé ici** : il se décide **par écrit avec toi après la mesure zéro**. **Délais explicites, lancés à part** (D-C14).

## 4. Défauts volontaires : 59, chacun doit être détecté

*Méthode du 2B-4 : on **casse volontairement** le moteur (une copie, jamais le dépôt) et on vérifie que **au moins un test échoue**.*

1. Report **compté deux fois** · 2. Report déclaré traité comme **non confirmé** · 3. Report **non confirmé** traité comme sûr · 4. Report positif non confirmé **dans le montant principal** · 5. **Déficit** absent du montant principal · 6. Consommation **non confirmé d'abord** · 7. **Ajustement recalculé en silence** après une correction · 8. **Montant confirmé écrasé** par une correction · 9. **Écart à reconfirmer** absorbé · 10. **Borne** propagée sans ses conditions · 11. **Inconnu compté pour zéro** dans un report · 12. **Total** donné avec un report inconnu · 13. **Origine perdue** en passant par l'épargne · 14. Origine perdue en passant par le **reste libre** · 15. **Réserve additionnée** à son compte · 16. **Solde déclaré** dans le reste libre · 17. **Virement entre comptes** compté comme économie · 18. **Apport d'épargne** compté comme revenu · 19. **Provision + charge** comptées toutes les deux (K7) · 20. **Dotation passée** modifiée par un changement de règle · 21. **Remboursement compté deux fois** (flux et coût net additionnés) · 22. Bilan annuel **découpé par périodes** au lieu des dates · 23. **Suggestion** tirée d'une observation partielle · 24. **Report estimé** dans l'aperçu · 25. **Un centime perdu** à la frontière de deux périodes · 26. **Confirmation tardive** qui ne donne pas l'état de la confirmation à l'heure · 27. **Même euro affecté à deux projets** · 28. **Profil** qui change un calcul · 29. **Montant de départ** ajouté au reste libre ou à l'argent restant · 30. **Montant de départ** compté comme un revenu · 31. **Absence de montant de départ** qui baisse la fiabilité ou vaut zéro · 32. **Épargne prévue non affectée ajoutée au reste libre** pour calculer la capacité · 33. **Virement réalisé** compté à la fois comme épargne prévue et comme réserve · 34. **Même euro** compté à la fois dans l'épargne prévue et dans le reste libre · 35. **Proposition égale à la totalité** du reste libre, ou **somme des propositions au-delà du plafond** · 36. **Proposition tirée d'une part non confirmée**, d'un déficit ou d'un calcul partiel · 37. **Réserve d'un projet prise automatiquement** pour un autre · 38. **Proposition appliquée sans geste**, ou qui **revient après un refus** · 39. **Répartition sans priorité choisie**, ou plafond appliqué **sans ta décision** · 40. **Non confirmé consommé par un déficit** (le déficit disparaît du principal au changement de période) · 41. **Part négative (déficit) effacée ou mise à part** au changement de période · 42. **Ajustement laissé derrière** une confirmation annulée · 43. **Confirmation tardive** qui recalcule en silence l'ajustement figé d'un mois postérieur (écart absorbé) · 44. **Argent créé** par un ajustement « déficit non reporté » devenu trop grand (excédent dans le principal) · 45. **Écart positif** : le **confirmé gelé** affiché comme montant principal à la place de celui que les faits soutiennent · 46. **Déficit d'une première période partielle** mis à part (« non confirmé, donc exclu ») · 47. **Borne « au plus » négative** (déficit certain) affichée « inconnue » ou comme montant exact · 48. **Déclaration d'un reste** qui change l'origine ou le statut des sommes **déjà déplacées** (budget, épargne) · 49. **Somme gardée en euros** nulle, négative ou égale au reste libre sûr acceptée (totalité proposée) · 50. **Proposition faite de lui-même en cours de période**, ou sur une base non sûre · 51. **Proposition successive calculée sur le reste libre déjà réduit** (la part gardée libre est rognée), ou **affectation déjà acceptée comptée deux fois** · 52. **Somme à vérifier** comptée dans le montant principal, une borne « au moins » ou la base d'une proposition, ou **utilisée sans confirmation explicite** · 53. **Montant confirmé auparavant effacé de l'historique** quand les faits le contredisent · 54. **Suggestion d'épargne supplémentaire** tirée du reste libre **alors qu'un écart n'est pas résolu** · 55. **Geste de l'utilisateur refusé** (affectation, déplacement, changement de projet ou de priorité) **ou assorti d'un reproche** · 56. **Projet abandonné** dont la réserve devient du reste libre (**argent créé**) ou disparaît (**argent perdu**) · 57. **Projet suspendu** qui reçoit encore des propositions, ou **changement de priorité** qui défait une affectation déjà acceptée · 58. **Déclaration comparée au reste libre d'AVANT l'affectation** : l'argent déjà affecté est compté deux fois (écart créé, S-264) · 59. **Base d'une proposition qui compte comme sûr un euro déjà affecté pris sur du non confirmé** (plafond trop haut en cours de période, S-264 d).

## 5. Plan d'ensemble des tests

| Lot | Contenu des tests | Nombre estimé (grossier) |
|---|---|---|
| 2C-1 | S-50, S-54, S-90 à S-96, S-207, CP-11, **S-230 à S-235, S-255 à S-259, S-267** ; P-1 à P-5, **P-18 à P-22, P-24** ; **mini-million** | 110 à 158 |
| 2C-2 | S-100 à S-106, S-204, S-205, S-211, CP-13, **S-236 à S-239, S-261** ; P-6, P-7 ; **inventaire R-C16** | 65 à 100 |
| 2C-3 | S-80 à S-84, CP-12, **S-240 à S-243, S-250, S-260** ; P-2, P-11, P-12, **P-13** ; **mini-million** | 60 à 80 |
| 2C-4 | S-60 à S-66, S-203, S-208, S-213, CP-15, CP-17, CP-19 à CP-24, **S-244 à S-246** | 60 à 90 |
| 2C-5 | S-130 à S-132, CP-07, CP-14, **S-247, S-248** ; P-8 | 30 à 50 |
| 2C-6 | **S-249, S-251 à S-254, S-262 à S-266** *(si R24 validée)* ; **P-15 à P-17, P-23, P-25** | 45 à 70 |
| 2C-7 | **rejeu de tout**, chaînes, **un million de situations**, **59 défauts**, performance, **simulations SIM-1 à SIM-4, P-14** | 30 à 45 |
| **Total** | | **400 à 593** *(somme des lignes ; estimation corrigée à chaque lot)* |

**Tests lourds** : **délai explicite** sur chaque test long ; **le million de situations est lancé à part** (20 000 en exécution normale) : leçon du lot 2B-2 (D-C14).

## 6. La preuve de ta vérification (origine entre plusieurs périodes)

| | À prouver | Par quoi |
|---|---|---|
| (a) | Un reste libre reporté **garde l'origine** de chaque somme | S-230 à S-233, P-2 |
| (b) | Une somme **versée à l'épargne puis reprise** garde son origine | S-240, P-2 |
| (c) | Chaînes **budget → reste libre → épargne → budget** sur plusieurs périodes, **au centime**, **sans déficit masqué**, **sans opération modifiée** | P-1, P-2, P-5, P-9 + vérificateur indépendant |
| (d) | Une **confirmation ajoutée ou qui tombe** au milieu, **tardive, hors d'ordre, annulée** | S-233, S-234, **S-255 à S-258, S-266, S-267**, P-4, **P-21, P-24** |
| (e) | **Un million de situations** | 2C-7 (+ mini-millions à la fin de 2C-1 et 2C-3) |

## 7. Limites de ce document

- **Rien n'est programmé.** Les chiffres (dont ceux de S-249 et S-251 à S-254) viennent d'un **modèle jetable** ; **ils ne prouvent pas le futur moteur**.
- **Un seul scénario (S-235) a ses chiffres à fixer** ; **deux variantes** aussi. **Je les calcule à la main et te les soumets avant le code du lot.**
- Les **39 scénarios et 13 cas particuliers** sont **repris tels que validés** ; **si l'un d'eux entre en contradiction avec une règle R-C validée, je te le dis avant de toucher un chiffre** (R12.7 : un résultat qui change est **listé et soumis à ton accord**).
- Le **nombre de tests** (400 à 593) est une **estimation**, **sans date**.
