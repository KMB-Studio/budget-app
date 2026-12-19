# KOMBIEN — Temps 2C : les règles à valider (propositions ; décisions D-C1 à D-C18 validées ; rien n'est programmé)

> **STATUT au 16 décembre 2026 (mise à jour documentaire, sans changer le texte d'origine ci-dessous)** : les 16 décisions D-C1 à D-C16 puis D-C17 à D-C28 sont **validées** ; **les textes détaillés R-C2 à R-C7 et les lectures L1 à L7, L9 et L10 sont VALIDÉS** (13 décembre 2026, 15 h 10 UTC) ; **R24 (R24.1 à R24.12) et L8 restent à examiner au lot 2C-6** ; **lot 2C-1 CLOS** (13 décembre 2026, 16 h 36 UTC) ; **lot 2C-2 programmé et fusionné** (pull requests n°29, n°30, n°31, 16 décembre 2026), **bilan définitif validé et lot 2C-2 CLOS officiellement par le propriétaire (16 décembre 2026, 19 h 01 UTC, avec l'intégralité de ses réserves)** (`docs/etape-2c2-bilan-definitif.md`) ; **lots 2C-3 à 2C-7 non autorisés** ; aucun raccordement ; 0 € de frais. Les mentions « proposition » dans ce document décrivent l'état à sa rédaction.

> *Copie, dans le dépôt (D-C16, validée le 11 décembre 2026 ; alignement autorisé par le propriétaire le 12 décembre 2026, 10 h 43 UTC), de les règles du temps 2C (R-C1 à R-C17), propositions validées dans leur principe. Le texte garde la forme d'origine (adressé au propriétaire, à la deuxième personne). **Seul le lot 2C-1 est autorisé** (12 décembre 2026, 10 h 43 UTC) ; les lots 2C-2 à 2C-7 ne le sont pas. Les six points de vigilance obligatoires avant tout raccordement du moteur restent en vigueur (`docs/decisions.md`). Décisions : D-C1 à D-C16 = A (11 décembre), D-C17 = A et D-C18 = B (11 décembre), **D-C19 = A (12 décembre : le lot 2C-1 ne programme que le cas « reste déclaré » ; « période certaine » arrive au lot 2C-2)**.*

**Document du 11 décembre 2026, 17 h UTC. Documents seulement : aucun code, aucun test, aucune branche, aucune pull request.** Deuxième des trois documents du programme du temps 2C (le premier est `docs/temps-2c-programme.md`, le troisième `docs/temps-2c-scenarios.md`). Toujours 0 € de frais, tous les chiffres sont inventés. **Je n'autorise rien à ta place** : tu as demandé la préparation du programme, pas sa programmation.

> **MISE À JOUR du 12 décembre 2026, 10 h UTC environ (cahier V1.38).** Tu as validé **la V1.37 dans son principe** et demandé de **relire intégralement les règles V2.1**, de vérifier **R-C2, R-C7, S-264 et S-266**, et de ne te présenter que **les vraies contradictions et les décisions indispensables au démarrage du lot 2C-1**. **Résultat (détail dans `docs/lot-2c-1-points-de-modele.md`)** : la V2.1 est relue **en entier** (R1 à R22, sections 6 à 8) ; **aucun calcul de la V2.1 n'est mis en défaut par tes décisions, sauf une phrase de R12.3** ; **j'ai trouvé deux erreurs à moi, corrigées ici** (le montant déclaré à la clôture dans S-264 : **100,00 € créés** s'il est écrit 622,32 € ; la base de R24.11 en cours de période) ; **un nœud d'ordre entre les lots 2C-1 et 2C-2** (R-C2 cas 1 a besoin du niveau « certain ») devient la **décision D-C19**. **Rien n'est programmé, aucun lot n'est autorisé, rien n'est fusionné.** Les versions de 09 h 37 UTC (V1.37) sont dans `versions-precedentes/`.

> **MISE À JOUR du 12 décembre 2026, 09 h 37 UTC (V1.37).** Tu as validé **dans leur principe les corrections financières de la V1.36**, avec trois précisions : **F-5** (l'écart reste **à vérifier** et ne devient **jamais utilisable sans ta confirmation explicite**), **F-6** (**le montant soutenu par les faits passe en premier**, l'écart est signalé, **le montant confirmé auparavant reste dans l'historique**, **aucune suggestion d'épargne supplémentaire tant que l'écart n'est pas résolu**) et **R24** (validée dans son principe ; **les propositions successives tiennent compte des affectations déjà acceptées**). **Principe fondamental inscrit** : « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. » **R-C6, R-C7 et R-C15 sont réécrites en conséquence** (nouveaux points **R24.11 et R24.12**) ; **mes lectures de tes mots sont dans le programme, section 9 sexies, à corriger si elles sont fausses**. **Rien n'est programmé, aucun lot n'est autorisé.** La version de 18 h 57 UTC (V1.36) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 18 h 57 UTC (V1.36).** Tu as validé **D-C17 = A** (somme gardée libre **en euros ou en pourcentage, sans valeur par défaut**) et **D-C18 = B** (proposition à la clôture **et à ta demande** en cours de période), et demandé de vérifier **R-C1 à R-C7 et S-232** contre six exigences. **Résultat : j'ai trouvé un défaut dans MA version de R-C3 et de S-232** (un déficit pouvait **disparaître du montant principal au changement de période**), **corrigé** ci-dessous ; **R-C7 est précisée** (annulation, confirmation tardive hors d'ordre, déficit qui s'améliore, écart à reconfirmer) ; **R-C1, R-C2, R-C4, R-C5, R-C6 reçoivent des précisions** ; **R-C15 (R24)** applique tes deux décisions. Le détail est dans `docs/temps-2c-verification-rc1-rc7.md`. **Rien n'est programmé, aucun lot n'est autorisé.** La version de 18 h 34 UTC (V1.35) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 18 h 34 UTC (V1.35).** Tu m'as envoyé la **suite de ton message coupé**. **R-C15 (R24) est maintenant ÉCRITE** : trois sortes d'épargne qui ne se chevauchent jamais, **jamais deux fois le même euro**, **jamais la totalité du reste libre proposée**, **propositions facultatives, jamais appliquées seules**. **Deux décisions NOUVELLES à trancher : D-C17 et D-C18** (je recommande A aux deux ; elles sont dans le programme, section 9 quater). **Rien n'est programmé, aucun lot n'est autorisé.** La version de 17 h 38 UTC (V1.34) est dans `versions-precedentes/`.

> **MISE À JOUR du 11 décembre 2026, 17 h 38 UTC (V1.34).** Tu as répondu **A aux 16 décisions**. **Les règles R-C1 à R-C5 appliquent D-C2 à D-C5, R-C8 D-C6 et D-C7, R-C11 D-C12, R-C12 D-C9, R-C13 D-C10 et D-C11, R-C15 D-C13** : **leurs choix de fond sont donc tranchés**. **Ma lecture (à corriger si elle est fausse) : les textes détaillés restent des propositions que je te présente de nouveau, lot par lot, avant tout code.** **Ajouts du jour** : **R-C17 (montant de départ facultatif, QC-26 = A)** ; **R-C15 marquée « à refaire en partie »** (ton message sur les trois sortes d'épargne est arrivé coupé). La version de 17 h est dans `versions-precedentes/`.

**Comment lire** : chaque règle porte un état. **« Validée » = déjà validée par toi (V2.1 et décisions suivantes), je ne la change pas. « Proposition » = je l'écris pour la première fois ou je la précise : elle ne vaut qu'après ta validation écrite.** Chaque proposition dit **le texte**, **un exemple chiffré**, **ce qu'on testera** et **la décision du programme** (D-C1 à D-C18, **validées : A partout, sauf D-C18 = B**) qu'elle appelle.

---

## A. Ce qui est déjà validé et que le 2C ne change pas

| Sujet | Règle ou décision | Ce que ça impose au 2C |
|---|---|---|
| **Report et déficit** | R10.2 à R10.7 (V2.1) : deux parts (confirmé, non confirmé), montant principal = reste libre − report positif non confirmé, **déficit toujours inclus**, confirmation facultative avec écart = ajustement visible et motif, trois traitements du déficit, causes connues | Le 2C **programme** ces règles, il ne les réécrit pas |
| **Inconnu et fiabilité** | R11 (jamais zéro), R19 (trois niveaux, bornes à 4 et 5 conditions, calcul partiel, tableau K/A) | Le 2C ajoute « certain », les bornes et le calcul partiel **sans en relâcher une condition** |
| **Corrections** | R12.2 et R12.3 : tout est recalculé, **les déplacements, les ajustements décidés et les montants confirmés ne changent pas** ; « votre montant confirmé reste, l'appli signale le nouvel écart et propose de reconfirmer » | R-C7 en tire les conséquences chiffrées |
| **Origine et statut** | R4.14, M6, M10, M11 (2B) : le sûr se consomme d'abord, une somme déplacée garde sa période d'origine, seule une confirmation de dépenses rend une somme sûre, un remboursement ne rend jamais sûr ce qui ne l'était pas | R-C1 à R-C3 les **prolongent** à travers le report |
| **Ordre du même jour** | M4 : dépenses, puis déplacements, puis remboursements ; jamais de déficit masqué ; limite de six validée **définitivement** (11 déc.), sans limiter les déplacements saisis | Inchangé |
| **Épargne, provisions, observation, bilans, prévisions** | R7, R8 (+ D-A5, CP-19 à CP-24), R13, R14 (+ C7), R20, R21 | Le 2C les **programme** ; R-C8 à R-C14 ne font que **combler leurs trous** |
| **Contrôles** | K1 à K18 et A1 à A8 (tableau R19.8 et ajouts des temps 2A et 2B) : ceux déjà programmés sont conservés | R-C16 liste ce qui manque |
| **Principe fondamental (12 déc.)** | « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. » ; **R24 validée dans son principe** ; F-5 et F-6 précisés | **Aucun geste de l'utilisateur n'est bloqué ni culpabilisé** ; **les alertes informent** (R24.12, R-C7) |
| **Garde-fous** | P1 à P5, T1 à T4, C1 à C7, **six points de vigilance obligatoires**, 928 tests, 17 écrans, anciennes sauvegardes, moteur pur non branché | **Aucun n'est levé ni modifié** |

---

## B. Les 17 règles à valider

### R-C1 — Le report est une liste d'origines *(proposition ; D-C2)*

**Texte proposé.** Le report d'une période vers la suivante **n'est pas un seul nombre** : c'est une **liste de parts**. Chaque part dit **sa période d'origine**, **son montant** (positif ou négatif) et **son statut** (sûr ou non confirmé). **Le statut est toujours recalculé à partir des faits (confirmations, déclarations), jamais stocké.** Le **total** du report est la somme des parts. **Le montant principal** d'une période est son **reste libre propre** plus les **parts sûres** du report **et ses parts négatives**, **les déficits étant imputés d'abord aux parts sûres** (R-C3). **Un déficit qui dépasse le sûr est une part négative** (origine : la période du déficit, **sans statut**) : **elle reste dans le montant principal des périodes suivantes** tant qu'une confirmation ou un geste de ta part ne l'a pas couverte. **Les parts positives non confirmées n'entrent pas dans le montant principal** ; elles sont rendues **à part**, avec leur origine. **Un déficit est toujours dans le montant principal** (R10.3).

**Pourquoi.** R10.3 est écrit pour **un seul saut**. Sur trois périodes ou plus, un report peut **mélanger** une part confirmée (mois 1) et une part non confirmée (mois 2). **Sans liste d'origines, S-231 a deux résultats possibles (622,32 € ou 322,32 €).** Avec, il n'en a qu'un : **622,32 €** (D-C2, option A).

**Exemple (S-230)** : trois mois du jeu de départ, rien confirmé. Reste libre propre de chaque mois : 322,32 €. Mois 2 : total **644,64 €** = principal **322,32 €** + non confirmé **322,32 €** (origine mois 1). Mois 3 : total **966,96 €** = principal **322,32 €** + non confirmé **644,64 €** (origines mois 1 et mois 2).

**On testera.** S-50, S-90 à S-94, S-230 ; **propriétés** : le total non confirmé d'une chaîne ne change jamais par un déplacement, un remboursement, **une dépense, un déficit** ou un changement de période (P-2, **P-19**) ; **aucun déficit masqué** au changement de période (**P-18**) ; **défauts volontaires** : report compté deux fois ; **part négative effacée au changement de période** (41).

### R-C2 — Quand une part du report est « sûre » *(proposition ; D-C2, la plus importante)*

**Texte proposé.** Une part du report est **sûre** dans **deux cas seulement** :
1. **sa période d'origine est « certaine »** (R19.2 : tous les montants confirmés, quatre catégories complètes, **dépenses à jour**, aucune incohérence) ; **ou**
2. **le reste de cette période a été déclaré** (R10.5, qui vaut aussi « dépenses à jour », R11.10) : la part sûre est alors **le montant déclaré**, pas le calculé.

**Sinon elle est non confirmée.** *(Aucun des deux cas n'est automatique : le moteur ne confirme jamais à ta place.)*

**Deux précisions (11 décembre, 18 h 57 UTC ; à valider).** (1) **Un déficit n'a pas de statut** : une part négative est **toujours** dans le montant principal. (2) **Déclarer le reste d'une période confirme ce qui est dans son reste libre à cet instant** (toutes ses parts, **d'un seul bloc**, R10.5) ; **les sommes déjà déplacées ailleurs** (budget, épargne) **gardent leur origine et leur statut** (M11) : elles ne deviennent sûres que par la confirmation de **leur** période d'origine (**S-260**). **(3) (12 décembre, relecture V2.1 ; à valider)** **Une déclaration porte sur le reste libre TOTAL affiché au moment où tu la fais** (principal + part non confirmée + sommes à vérifier, **report compris**, **après les affectations et déplacements déjà faits**) : S-255, S-260 et **S-264** le font déjà ; **déclarer le reste d'avant une affectation créerait un écart égal à cette affectation (argent compté deux fois)**. **Une somme déjà déplacée dont l'origine EST la période déclarée devient sûre par cette déclaration** (c'est la confirmation de **sa** période d'origine : les 100,00 € déjà affectés de **S-264**) ; **une somme dont l'origine est une AUTRE période non confirmée reste non confirmée** (S-260). **(4) Ordre des lots (D-C19, à trancher)** : le cas 1 (« période certaine ») suppose le niveau « certain » de R19.2, **programmé au lot 2C-2** ; **si D-C19 = A** (ma recommandation), **le lot 2C-1 ne programme que le cas 2 (reste déclaré) et le statut « à jour » du 2B** : toute part non déclarée est **non confirmée jusqu'au 2C-2** (direction prudente, **aucun chiffre validé ne change**).

**Ce qui ne change pas : une somme venue d'un budget** (somme déplacée, 2B) **garde la règle M6** : elle est sûre dès que **les dépenses de sa période d'origine sont à jour**. Une part du report peut donc contenir **deux natures** (reste libre propre, somme venue d'un budget), **chacune avec sa propre règle** ; **c'est pourquoi la part porte sa nature en plus de son origine**.

**Pourquoi.** Deux sens du mot « confirmé » coexistent : **montant déclaré** (report, R10.5) et **dépenses à jour** (somme déplacée, R4.14). R11.10 dit que la déclaration **vaut** « à jour », **jamais l'inverse**. L'option A les **réconcilie** sans rien changer : **un seul geste** côté écran (« J'ai noté toutes mes dépenses » rend le report sûr **si le reste du calcul est lui-même certain**), le **montant déclaré reste facultatif**.

**Ce que tu dois savoir.** Avec A, « J'ai noté toutes mes dépenses » **seul** ne rend **pas** sûr un reste libre dont, par exemple, la liste des revenus n'est pas déclarée complète : le report reste **non confirmé**, et c'est voulu (un revenu non saisi ferait varier le reste). L'écran de l'étape 3 devra l'**expliquer simplement**.

**Exemple (S-231)** : mois 1 calculé 322,32 €, tu déclares **300,00 €** (écart **− 22,32 €**, ajustement visible, motif « des dépenses non saisies »). Mois 2 : report **sûr 300,00 €** + reste libre propre 322,32 € = **622,32 €**, **entièrement principal**. Mois 3 sans autre geste : total **944,64 €** = principal **622,32 €** (300,00 sûrs + 322,32 propres du mois 2) + non confirmé **322,32 €** (origine mois 2).

**Variante B de D-C2** (report sûr seulement si déclaré) : mois 3 = principal **322,32 €**, non confirmé **622,32 €**. **Variante C** (« à jour » suffit) : un revenu manquant serait ignoré, **déconseillée**.

**On testera.** S-231, S-233 (confirmation tardive) ; **variante « somme venue d'un budget »** (à chiffrer au démarrage du lot 2C-1) ; **défaut volontaire** : report déclaré traité comme non confirmé, et l'inverse.

### R-C3 — Ordre de consommation du report et déficit *(proposition ; D-C3 = A ; **CORRIGÉE le 11 décembre 2026, 18 h 57 UTC** : ma version de 17 h pouvait faire disparaître un déficit au changement de période)*

**Texte proposé (corrigé).**
1. **Quand une période dépense plus que son propre reste libre** (dépenses hors budget, dépassements), **le déficit est imputé d'abord aux parts SÛRES**, la part de la plus ancienne période d'origine d'abord *(D-C3 = A : le sûr d'abord)*.
2. **Ce qui dépasse le sûr reste un DÉFICIT** : une **part négative**, d'**origine la période du déficit**, **toujours dans le montant principal** (R10.3, R-C1). **Les parts non confirmées ne sont JAMAIS consommées par un déficit** : elles restent **entières, à part, avec leur origine**, et **ne couvrent le déficit que par une confirmation** (R10.4 : « il serait couvert si le report est confirmé »).
3. **Une part négative reste dans le montant principal des périodes suivantes** tant qu'**une confirmation** (R-C2) **ou un geste de ta part** (couverture par l'épargne, ajustement « déficit non reporté », R10.6) **ne l'a pas couverte**. **Elle ne disparaît jamais au changement de période.**
4. **Déplacements sortants du reste libre** (vers un budget, vers l'épargne) : **règle M6 inchangée**, le reste libre et l'épargne redonnent **le non confirmé d'abord**, la plus ancienne période d'origine d'abord (S-240). *Mon texte de 17 h rangeait ces déplacements avec les dépenses : c'était ambigu.*

**Précision validée par Sylvain le 19 décembre 2026 (E2, lot 2C-3).** Les sommes d’origine de la **période en cours**, notamment les sommes revenues d’un de ses budgets au reste libre, servent à ses propres dépenses avant tout prélèvement du report sûr. Seul leur reliquat est reporté et il reprend le statut prévu par R-C2/M6. Les parts non confirmées **des périodes antérieures**, y compris celles revenues d’un budget ou de l’épargne dans la période en cours, ne couvrent jamais automatiquement un déficit ; les sommes à vérifier restent protégées quelle que soit leur origine. Le report sûr ancien est consommé selon le point 1, puis le déficit résiduel demeure dans le principal au passage de période. Cette précision ne change ni les règles des déplacements, ni les conditions de confirmation, ni les montants validés.

**Pourquoi la correction.** Ma version de 17 h ajoutait « **puis seulement les parts non confirmées** » : après le sûr, un déficit **consommait** du non confirmé. **Au mois suivant, le « non confirmé » avait baissé et le montant principal était remonté : le déficit avait disparu sans qu'aucune confirmation n'ait eu lieu.** C'est contraire à R10.3 (« un déficit est toujours inclus dans le montant principal »), à R10.4 et à **ta règle du 11 décembre 2026** (ne jamais masquer un déficit, même au changement de période). *Mon modèle de calcul jetable le confirme : sur 20 000 chaînes tirées au hasard, ma version de 17 h masquait un déficit dans **11 610** d'entre elles ; la version corrigée dans **aucune**.*

**Exemple (S-232, corrigé)** : suite de S-231, mois 3 avec **700,00 €** hors budget. Reste libre propre **− 377,68 €**, total **244,64 €**, **montant principal − 77,68 €** (les 300,00 € sûrs absorbent d'abord, il manque 77,68 €), **non confirmé 322,32 € à part**. **Mois 4 : le déficit reste dans le principal** : principal **244,64 €** (322,32 € propres − 77,68 €), **non confirmé 322,32 € inchangé** (origine mois 2), total **566,96 €**, avec « le déficit de 77,68 € du mois 3 serait couvert si le report du mois 2 est confirmé ». *(17 h : principal 322,32 €, non confirmé 244,64 € : abandonné.)*

**On testera.** S-232 (a à d) ; **propriétés P-18 et P-19** ; **défauts volontaires** : non confirmé consommé par un déficit (40) ; part négative effacée au changement de période (41).

### R-C4 — Période incomplète, provisoire ou « à vérifier » : que devient le mois suivant ? *(proposition ; D-C4, D-C5)*

**Texte proposé.**
1. **Une période sans reste libre** (calcul partiel, R19.6, ou « à vérifier ») **n'a pas de montant à reporter**. **Le report vers la suivante est INCONNU : jamais zéro** (R11).
2. **La période suivante** donne alors **son reste libre propre** (un fait connu si ses propres données sont complètes), **le report « inconnu »**, et **ni total ni montant principal** tant que le report est inconnu, **sauf borne justifiée (R-C5) ou déclaration (point 3)**.
3. **Tu peux déclarer le reste** d'une période **qui n'a pas de montant calculé** (« il me reste 300,00 € ») : **aucun écart, aucun ajustement** (il n'y a rien à comparer), **le montant déclaré devient une part sûre** du report. La période garde ses propres manques (ce qui manque reste signalé) ; **la suivante se calcule**.
4. **Première période partielle ou provisoire** (D-A7, R2.7 : suivi commencé en cours de mois, ou période de paie à paie ouverte avant la première paie) : **son reste est reporté comme non confirmé**, avec la mention « **suivi commencé le … ** » ; **elle n'est jamais présentée comme un cycle complet.** **Si ce reste est négatif, c'est un déficit : il est toujours dans le montant principal** (R-C1, **S-259**), jamais mis à part.
5. **Quand les manques sont comblés** (R19.9), le report inconnu **devient connu** sans nouvelle saisie.

**Pourquoi.** Sans cette règle : ou bien **un seul mois sans EDF bloque tous les mois suivants**, ou bien **l'inconnu devient zéro** (interdit). Les points 1 et 2 appliquent R11 ; le point 3 est le **seul geste qui débloque** sans inventer.

**Exemple (S-237, S-239)** : mois 1 avec un revenu et une charge inconnus (sens opposés) : **calcul partiel**. Mois 2 : reste libre propre **322,32 €**, report **inconnu**, **aucun total**. Si tu déclares **300,00 €** pour le mois 1 : mois 2 = **622,32 €**, **sans ajustement**, mois 1 toujours en calcul partiel.

**On testera.** S-235, S-237, S-239 ; **propriété** : aucun total n'est donné quand une part du report est inconnue sans borne justifiée ; **défaut volontaire** : inconnu compté pour zéro.

### R-C5 — Propagation des bornes « au plus / au moins » par le report *(proposition ; D-C4)*

**Texte proposé.** R19.4 dit seulement que le report « **hérite** du sens des manques ». Je précise : **une borne se propage par le report si, et seulement si, les conditions de R19.5 sont vraies pour la période d'origine ET pour la période qui reçoit** (quatre conditions pour « au plus », cinq pour « au moins »). Donc :
- **deux manques de sens opposés** (un « au plus » d'un mois, un « au moins » d'un autre) → **calcul partiel**, jamais une borne ;
- **une borne et une valeur exacte** → **la borne** (« au plus X + valeur exacte ») **seulement** si toutes les conditions tiennent ;
- **une période « à vérifier »** dans la chaîne → **aucune borne** (R-C4) ;
- **aucun montant estimé** ne justifie une borne, **sur aucune période de la chaîne** ;
- **une borne « au plus » négative est un déficit CERTAIN** (d'au moins sa valeur absolue) : **elle est dans le montant principal** et **dite comme un déficit**, jamais « inconnue » (**S-261**).

**Exemple (S-236)** : EDF inconnu au mois 1, **toutes les autres catégories complètes**, aucun montant estimé : mois 1 « **au plus 412,32 €** ». Mois 2 (complet, reste libre propre 322,32 €) : « **au plus 734,64 €** ». Le montant d'EDF est saisi (90,00 €) : mois 1 **322,32 €**, mois 2 **644,64 €** (R19.9 : rien n'est perdu).

**On testera.** S-236, S-237 ; **propriété sur des milliers de cas, avec et sans dépenses à jour** : **aucune borne sans que ses conditions soient vraies sur toute la chaîne** ; **défaut volontaire** : borne propagée sans conditions.

### R-C6 — Continuité entre les périodes *(proposition)*

**Texte proposé.** L'équation de conservation (section 6) est écrite **par période** ; **le report est ce qui les relie**. J'ajoute une **égalité de continuité** : **à la frontière entre deux périodes, rien n'est perdu ni doublé** : le reste libre final d'une période (ajustements compris) **plus les budgets restants** = le report d'entrée **plus les cumulés** de la suivante. **Un écart non résolu** (R-C7) **est toujours nommé** : **le confirmé que les faits ne soutiennent plus est signalé à part (jamais ajouté)**, **ce que les faits soutiennent en plus est une somme à vérifier visible** ; **rien n'est absorbé**. **Elle est vraie aussi quand le type de période change** (mensuel ↔ paie à paie). **Écrite pour toute la chaîne (11 décembre, 18 h 57 UTC)** : **montant principal + part non confirmée + sommes à vérifier = Σ (reste libre propre + ajustements)** de la première à la *n*-ième période, **chaque terme nommé et visible** ; **les écarts signalés (confirmé non soutenu par les faits) sont nommés mais jamais ajoutés** ; **aucun terme caché, ni argent créé, ni argent perdu** (**P-20, version du 12 décembre**).

**Pourquoi.** Une période peut être juste et la **frontière fausse** : c'est la **première chose qu'un moteur de report casse** sans le dire.

**On testera.** **Propriété** sur des milliers de chaînes (3 à 12 périodes, déplacements, remboursements, confirmations, changements de type de période) ; K1 devient **vrai au centime à chaque frontière** ; **défaut volontaire** : un centime perdu à la frontière.

### R-C7 — Corrections rétroactives, confirmations, annulations et ajustements avec report *(proposition ; PRÉCISÉE le 11 décembre 2026, 18 h 57 UTC ; **RÉVISÉE le 12 décembre 2026, 09 h 37 UTC** selon tes précisions F-5 et F-6)*

**Texte proposé.** Sur la base de R12.3 (validée) :
1. **Tout est recalculé à partir des faits**, de la période corrigée jusqu'à la dernière (**et des deux périodes concernées si la date change de période**). **Les périodes antérieures ne changent jamais** (**P-22**). **Recalculer depuis zéro après une correction donne le même résultat que recalculer après coup** (propriété testée).
2. **Un ajustement est un fait de montant fixe** (R10.6) : **il est préservé**. **Si une correction aggrave le déficit, l'ajustement ne change pas** ; **la part aggravée est reportée** et **l'appli l'explique** (S-234). **Si une correction AMÉLIORE le déficit** (**S-258**), **l'ajustement ne change pas non plus, mais il ne peut jamais faire apparaître de l'argent utilisable** : **la part qui dépasse le déficit réel** est une **somme À VÉRIFIER** (positive, origine : la période corrigée), **à part**, **hors du montant principal, hors des bornes « au moins », hors de toute base de proposition**, nommée « écart à vérifier ». **Elle ne devient JAMAIS utilisable sans ta confirmation explicite** *(F-5, tes mots du 12 décembre : « l'écart reste à vérifier et ne devient jamais utilisable sans confirmation explicite »)*.
3. **Un montant confirmé ne change jamais** (R12.3) : **c'est un fait, il reste dans l'historique** (date, montant, ajustement). **Si une correction change ensuite le calcul de la période**, la différence entre **le confirmé** et **le total que les faits soutiennent maintenant (ajustement gelé compris)** est un **écart**, **toujours signalé, nommé, jamais absorbé**. **Une seule règle, deux cas : le montant reporté est le plus PRUDENT des deux** *(F-6, tes mots du 12 décembre : « privilégier le montant soutenu par les faits, signaler l'écart et conserver le montant précédemment confirmé dans l'historique »)* : **(a) le confirmé dépasse ce que les faits soutiennent** (S-233 b, **S-257**) : **le montant principal est celui que les faits soutiennent**, **l'écart est signalé** (« tu avais confirmé X ; les faits n'en soutiennent plus que Y »), **le confirmé reste dans l'historique** ; **(b) les faits soutiennent PLUS que le confirmé** (**S-267**) : **le montant principal reste le confirmé** et **l'excédent est une somme À VÉRIFIER**, comme au point 2. **Jamais plus que les faits, jamais plus que ce que tu as confirmé.** **Tant qu'un écart ou une somme à vérifier n'est pas résolu, KOMBIEN ne suggère AUCUNE épargne supplémentaire tirée du reste libre** (R24.11, **S-266**) ; **il n'empêche rien** (R24.12). **L'écart est résolu quand tu reconfirmes la période** (une nouvelle déclaration, un nouvel ajustement ; **l'ancien est conservé** ; un geste nommé « Je confirme ces X € » est la même chose), **ou quand les faits corrigés le ramènent à zéro**. *(Ma version de 18 h 57 UTC donnait les deux valeurs côte à côte : **remplacée par ton choix**.)*
4. **Annuler une confirmation** (O-8) : **c'est un fait supprimable** (corbeille, R12.5). **La confirmation et son ajustement sont UN seul fait : l'annuler emporte aussi son ajustement** (résultat **identique à ne l'avoir jamais saisie**, **S-256**) ; **un ajustement « déficit non reporté » est un autre fait : il reste**. **Tout est recalculé** : les parts redeviennent non confirmées, **les déplacements déjà faits ne bougent pas** (M11), **le total monte ou baisse de l'ajustement retiré et l'appli le dit**, **une alerte K17 redevient exacte** si un déplacement n'est plus couvert.
5. **Une confirmation ajoutée tardivement** (S-233 a) donne **exactement l'état qu'aurait donné la même confirmation faite à l'heure, SI aucune période postérieure n'a été confirmée entre-temps**. **Sinon** (**S-255**), **les ajustements déjà figés des périodes postérieures ne changent pas** et **chacune montre un écart signalé** (22,32 € dans S-255 : le principal est celui que les faits soutiennent, 577,68 €, et les 600,00 € confirmés restent dans l'historique) : **jamais absorbé, jamais recalculé en silence**. *(Ma version de 17 h disait « exactement » sans cette condition : c'était faux.)*
6. **L'historique est conservé** (ancien, nouveau, date) ; **les statuts des parts ne sont jamais stockés**.

**Exemple (S-233, variante b)** : on part de S-231 (déclaré 300,00 €, écart − 22,32 €), puis on ajoute une **dépense oubliée de 100,00 €** au mois 1 (S-91 : calculé **222,32 €**). **Ce que les faits soutiennent pour le mois 1 : 200,00 €** (222,32 − 22,32) ; **le mois 2 montre 522,32 €** (322,32 + 200,00). **Écart signalé : 100,00 €** (tu avais confirmé 300,00 €). **Le confirmé de 300,00 € et l'ancien montant du mois 2 (622,32 €) restent dans l'historique.** **Rien n'a disparu sans être dit.** **Variante aggravante (S-257)** : dépense oubliée de **400,00 €** : **montant principal 222,32 €**, écart signalé **400,00 €**, historique 300,00 € / 622,32 €. **Variante inverse (S-267)** : une dépense de **50,00 €** est retirée : **montant principal 622,32 €**, **50,00 € à vérifier à part**, total **672,32 €**.

**On testera.** S-96, S-233, S-234, **S-255 à S-258, S-266, S-267** ; **propriétés** « recalcul depuis zéro = recalcul après coup » (P-4), **P-20** (conservation), **P-21** (annuler = ne l'avoir jamais saisie), **P-22** (périodes antérieures inchangées ; confirmation hors d'ordre signalée), **P-24** (somme à vérifier jamais utilisable) ; **défauts volontaires** : ajustement recalculé en silence ; **ajustement laissé derrière une confirmation annulée (42)** ; **écart absorbé après une confirmation tardive (43)** ; **argent créé par un ajustement devenu trop grand (44)** ; **confirmé gelé affiché à la place du montant soutenu, ou confirmé effacé de l'historique (45, 53)** ; **somme à vérifier utilisée sans confirmation (52)** ; **suggestion d'épargne pendant un écart non résolu (54)**.

### R-C8 — Épargne : comptes, soldes, réserves, avertissements *(proposition ; D-C6, D-C7)*

**Texte proposé** (R7 reste intacte ; je comble ses trous) :
1. **Un déplacement vers ou depuis l'épargne peut dire quel compte** (champ **facultatif**, **aucune donnée existante ne change**). **Sans compte indiqué**, il se comporte **comme au 2B**. *(C-5, O-3 : le versement d'épargne prévu peut aussi porter ce champ.)*
2. **Un virement entre deux comptes d'épargne** n'est **ni une économie, ni un apport, ni une dépense** : **il ne change ni le total de l'épargne, ni le reste libre** (O-2, S-243).
3. **Solde daté** : **plusieurs soldes le même jour** → **le dernier saisi gagne** et **le conflit est signalé** ; **solde daté dans le futur** ou **avant le début du suivi** → **accepté, signalé, jamais refusé** ; **compte fermé** → il garde son historique (O-6).
4. **Les soldes déclarés sont de l'information seulement : ils n'entrent dans aucun calcul du reste libre** (R4.11) ; **il en va de même du montant de départ facultatif** (R-C17). Un **écart** avec ce que KOMBIEN a réservé n'est **jamais un revenu, jamais un déficit, jamais un blocage**.
5. **A2** : un retrait **supérieur au solde déclaré** → **avertissement, jamais un refus** (D-C7). **K9** : des **réserves supérieures au solde** de leur compte → **« à vérifier »** (R19.8) **sur l'information d'épargne seulement** ; **elle ne bloque pas le reste libre**.
6. **Objectif** (R7.9) : **atteint** (« il manque 0 », jamais négatif, **dit**) ; **modifié** → la suggestion est **recalculée** ; **date cible dépassée** → **plus de suggestion**, **dit**, **jamais une dette**.

**Exemple (S-243)** : compte A 1 000,00 €, compte B 500,00 €, virement de A vers B de **200,00 €** : A **800,00 €**, B **700,00 €**, total **1 500,00 € inchangé**, **économie 0,00 €**.

**On testera.** S-80 à S-84, S-241 à S-243, CP-12 ; **défauts volontaires** : virement entre comptes compté comme économie ; solde dans le reste libre ; réserve additionnée à son compte.

### R-C9 — L'origine d'une somme non confirmée se conserve à travers l'épargne *(proposition ; ta vérification)*

**Texte proposé.** **Seules les opérations** (déplacements, dépenses, remboursements) **déplacent une origine**. **Une déclaration de solde n'en crée pas, n'en efface pas, n'en change pas.** Une somme non confirmée **versée à l'épargne puis reprise** dans une autre période **garde sa période d'origine** et **devient sûre seulement par la confirmation de cette période**, **où qu'elle se trouve** (reste libre, épargne, budget). **Quand le solde déclaré est inférieur aux parts suivies par les mouvements** (retrait non saisi), **rien n'est effacé** : l'écart est signalé (variation non expliquée, K9) ; **aucune origine n'est modifiée en silence**.

**Précision validée par Sylvain le 19 décembre 2026 (E3, lot 2C-3).** Ajouter ou renommer un compte sans modifier les faits de mouvement, ou modifier une observation de solde, ne change pas les rapports ni les origines. Préciser le compte réellement concerné par un déplacement peut préciser la provenance : un retrait de B ne consomme pas une part certainement localisée dans A (M1). Une part ancienne non confirmée ramenée au reste libre reste protégée (R-C3/E2). À total égal, la répartition peut donc différer lorsque les faits d'attribution diffèrent, notamment l'excédent à vérifier calculé pour un geste « ne pas reporter » qui couvre un déficit propre différent. Ce n'est pas la confirmation d'une somme déjà à vérifier ; aucune somme ancienne n'est rendue sûre par l'attribution, aucun stock inconnu n'est déclaré connu. Aucune modification du calcul pour E3.

**Exemple (S-240)** : mois 1 et mois 2, rien confirmé : **644,64 €** non confirmés (322,32 € de chaque mois). Mois 2 : **300,00 €** du reste libre vers l'épargne (origine mois 1, la plus ancienne) ; mois 3 : **300,00 €** de l'épargne vers « courses ». **Total non confirmé (parts reportées des mois 1 et 2) : 644,64 € avant et après.** On confirme le mois 1 : **22,32 €** (reste libre) **+ 300,00 €** (courses) deviennent sûrs = **322,32 €** ; **il reste 322,32 € non confirmés** (mois 2).

**On testera.** S-240 ; **propriété** « total non confirmé constant » **à travers le report et l'épargne** ; **vérificateur indépendant** (méthode 2B-4) ; **défaut volontaire** : origine perdue en passant par l'épargne.

### R-C10 — Provisions généralisées *(proposition d'écriture de D-A5, validée en principe)*

**Texte proposé** : je mets **par écrit, comme règle R8 bis, les six points déjà validés (D-A5)** et j'ajoute **deux précisions**.
1. **Quelles charges** : écart habituel d'**au moins deux périodes** (bimestrielle à annuelle, « tous les N mois », dates saisies une à une, mois concernés). **Jamais pour une charge mensuelle.**
2. **Toujours un choix**, jamais automatique.
3. **Dotation** = montant ÷ périodes restantes, **au centime, au plus grand reste** (CP-19 à CP-24).
4. **Montant inconnu** : aucune dotation, « à compléter », **jamais 0** ; **estimé** : dotation estimée marquée ; **date sans montant** : aucune dotation pour cette date.
5. **Insuffisance** : traitement de A7 (écart annoncé, compté comme dépassement prévu, suggestion en trois chiffres).
6. **Changement de montant ou de date** : dotations **recalculées pour les périodes restantes** ; **les dotations passées ne changent jamais**.
7. *(précision)* **Régularisation** : facture réelle différente de la provision → **écart annoncé, jamais perdu, jamais compté deux fois** (S-62, S-65).
8. *(précision)* **Somme déjà mise de côté** (R8.12) : elle devient le **cumul de départ** et **réduit l'écart et la suggestion** (CP-17) ; **une réserve ne bouge jamais sans ton accord**.

**On testera.** S-60 à S-66, S-203, S-208, S-213, CP-15, CP-17, CP-19 à CP-24, S-244, S-245 ; **défauts volontaires** : provision **et** charge comptées (K7) ; dotation passée modifiée.

### R-C11 — Aperçu de la période suivante, sans report inventé *(proposition ; D-C12)*

**Texte proposé.** L'aperçu de la période suivante (R21) donne **ses propres flux** (revenus attendus, charges, dotations, épargne prévue) **et son reste libre prévisionnel propre**. **Le report n'y est jamais estimé** : il est **mentionné à part** (« + X € reportés de la période en cours, à confirmer » **si** la période en cours a un reste connu, **« report inconnu »** sinon). **Jamais de total qui cumule des estimations non confirmées** (exigence du 4 décembre).

**Exemple (S-246)** : période en cours en calcul partiel : aperçu **322,32 € propres**, **report inconnu**, **aucun total**. **Si D-C12 = B** (report estimé), le total aurait l'air exact : **déconseillé**.

**On testera.** S-246, S-208, S-213 ; **défaut volontaire** : report estimé inclus dans le total de l'aperçu.

### R-C12 — Équivalents mensuels et coûts annuels *(proposition ; « R21 bis » ; D-C9)*

**Texte proposé** : **information seulement, jamais dans le reste libre**. **Coût annuel** = échéances **des 12 mois suivants** (dates réelles). **Équivalent mensuel** = coût annuel ÷ 12, **exact au centime**, dit « **environ** ». **Un montant inconnu est exclu et signalé** : le total devient « **au moins X** » (R19.5 : seulement si la condition « un inconnu ne peut pas être négatif » tient, **sinon aucun total**). **Un montant estimé est marqué estimé.** **Aucun arrondi caché.**

**Exemple (S-244)** : taxe **600,00 €** (une fois), assurance **2 × 240,00 €**, eau **4 × 90,00 €** : **1 440,00 €** par an, soit **120,00 € par mois « environ »**. Si un abonnement est de montant inconnu : « **au moins 1 440,00 €** » et il est **listé comme manquant**.

**On testera.** S-244 ; **défaut volontaire** : inconnu compté zéro et total présenté complet.

### R-C13 — Mois d'observation : cycle complet et dépenses exceptionnelles *(proposition ; D-C10, D-C11)*

**Texte proposé** (R13 inchangée) :
1. **Cycle complet** = période **terminée**, **non partielle**, **non provisoire**, dépenses **à jour jusqu'au dernier jour** (en paie à paie : **jusqu'à la paie suivante reçue**). **Rien d'autre ne donne de suggestion** (CP-14).
2. **Dépense exceptionnelle** (R13.2) : **c'est toi qui décides** ; l'appli **propose avec un critère visible**. **Je ne fixe aucun seuil dans ce document** : un critère provisoire sera **soumis au démarrage du lot 2C-5** (**aucun critère n'a été validé** ; je n'en invente pas un en silence).
3. **Paie à paie** : cycles de **durées inégales** (28 à 35 jours) → la suggestion reste **par période**, comme les budgets ; **l'écran dit la durée**.
4. **Cycle partiel puis complet** : la suggestion **n'apparaît qu'à la complétion**, **sans extrapolation** (CP-14).

**On testera.** S-130 à S-132, CP-14, S-248 ; **défaut volontaire** : suggestion tirée de quelques jours.

### R-C14 — Bilans : la somme des périodes égale la somme par dates *(proposition)*

**Texte proposé.** R14.2 dit que les deux lectures (par période, par date réelle) donnent **le même total sur la durée**. **Je l'écris comme une égalité testable** : **pour toute plage de dates** couverte par des périodes entières, **somme des bilans de période = bilan par dates réelles** ; **pour une période à cheval sur deux années**, **c'est la date réelle de chaque opération qui décide**. **Chaque remboursement apparaît une fois par lecture** (flux, coût net), **jamais additionné entre les deux**, **jamais dans les revenus**. **Apports d'épargne, déficits non reportés, écarts de confirmation et remboursements restent séparés** des revenus et des dépenses (R14.8).

**Exemple (S-247)** : une période du 20 décembre au 19 janvier ; un salaire reçu le 2 janvier, des courses le 28 décembre : **l'année 2026 compte les courses**, **l'année 2027 compte le salaire** ; **la somme des deux années = la somme des périodes**. *(Les chiffres seront fixés au démarrage du lot 2C-5.)*

**On testera.** CP-07, S-247 ; **propriété sur des milliers de situations** ; **défauts volontaires** : bilan annuel découpé par périodes ; remboursement compté dans les deux lectures.

### R-C15 — Projets et épargne, « R24 » *(ÉCRITE le 11 décembre 2026, 18 h 34 UTC, à ta demande ; **mise à jour à 18 h 57 UTC** : **D-C17 = A et D-C18 = B validées** ; **validée dans son principe le 12 décembre 2026, 09 h 37 UTC** (texte détaillé, R24.11 et R24.12 : à valider) ; D-C13)*

**Ta demande, reçue complète à 18 h 34 UTC** : « KOMBIEN doit pouvoir prendre en compte l'épargne prévue non affectée, l'épargne déjà réservée et une partie du reste libre, sans jamais compter deux fois le même euro. L'utilisateur ne doit jamais être incité à consacrer la totalité de son reste libre à ses projets. Les propositions restent facultatives et ne sont jamais appliquées automatiquement. Intégrer ces précisions à R24 et compléter les scénarios correspondants. »

**Où chaque morceau de ta phrase est traité**

| Ta phrase | Règle | Scénarios | Défauts volontaires |
|---|---|---|---|
| « prendre en compte l'épargne prévue non affectée, l'épargne déjà réservée et une partie du reste libre » | R24.1 à R24.4 | S-249 | 32, 33 |
| « sans jamais compter deux fois le même euro » | R24.1, R24.2, R24.6, R24.7 | S-249 (d), S-251 | 27, 32 à 34, 37 |
| « ne doit jamais être incité à consacrer la totalité de son reste libre à ses projets » | R24.5 (**D-C17**) | S-249 (a, b), S-252 | 35, 36 |
| « facultatives et jamais appliquées automatiquement » | R24.8 (**D-C18**) | S-249 (c, f), S-254 | 38, 39 |

**Ce qui était déjà inscrit (inchangé)** (`docs/etape-2-regles-a-venir.md`, sujet 4) : **un même euro n'est affecté qu'à un seul projet par période** ; **capacité = faits déclarés seulement** (jamais une moyenne) ; **ordre = priorité que tu choisis** ; **« informations insuffisantes » plutôt qu'une promesse** ; **propositions jamais appliquées seules**.

**Les trois sortes d'épargne : jamais deux fois le même euro**

| Sorte | Ce que c'est | Où elle est déjà dans le calcul | Ce que KOMBIEN peut en faire |
|---|---|---|---|
| **1. Épargne prévue non affectée** | Un **versement prévu** (temps 2A) qui n'est rattaché à **aucun projet** | **Déjà retirée du reste libre** (formule R10) | **Proposer** de l'affecter à un projet : **aucun montant de reste libre ne change** |
| **2. Épargne déjà réservée à un projet** | Une **réserve** (R7.4) : **étiquette** sur une partie d'un compte, avec, si tu l'as saisi, un objectif et une date (R7.9) | **Jamais additionnée à son compte** ; **pas dans le reste libre** | L'**afficher**, dire « **il manque X** » ; **ne jamais la déplacer** vers un autre projet sans ton geste |
| **3. Une partie du reste libre** | La part **sûre** du reste libre, **moins la part que tu gardes libre** | **C'est le reste libre** | **Proposer**, à la clôture de la période, d'en mettre **une partie** de côté pour un projet |

**Texte proposé**

- **R24.1 Un euro, une seule sorte, un seul projet.** Un euro est **soit** de l'épargne prévue non affectée, **soit** réservé à **un** projet, **soit** dans le reste libre. **Affecter ne crée ni ne détruit d'argent** : la **somme** (épargne prévue non affectée + réservé + reste libre) est **la même avant et après**.
- **R24.2 Épargne prévue non affectée.** Elle est **déjà retirée du reste libre** : l'affecter **ne change pas le reste libre** et **n'entre jamais dans la capacité tirée du reste libre** (sinon : deux fois le même euro). Le **virement réalisé** (R7.3) **réalise la même ligne** : un virement de 200,00 € vers un compte qui a 200,00 € de prévu **ne retire rien de plus** ; **seul l'excédent** réduit le reste libre ; **s'il est inférieur** et que tu déclares la ligne terminée, **la différence revient** au reste libre. L'euro affecté reste « **prévu** » tant que le virement n'est pas fait, puis « **versé** » : **même euro, même ligne** (nature, R4.14.6).
- **R24.3 Épargne déjà réservée.** Une **étiquette** : **elle n'ajoute pas d'argent à son compte** (R7.4), n'est **pas** dans le reste libre, et **ne passe jamais d'un projet à un autre sans ton geste**. « **Il manque X** » = objectif − réservé, **jamais négatif** (R7.9).
- **R24.4 Une partie du reste libre.** KOMBIEN peut proposer, **à la clôture de la période (une seule fois)** **ou à ta demande en cours de période** (**D-C18 = B** : un geste de ta part, **jamais de lui-même en cours de période**), d'en mettre une partie de côté pour un projet. **Base = la part SÛRE seulement** (R-C1, R-C2 : période « certaine » ou reste déclaré) : **jamais** un report non confirmé, **jamais** une période en calcul partiel (R-C4), **jamais** un déficit. Dans ces cas : **aucune proposition tirée du reste libre** et un message « informations insuffisantes » (mots à l'étape 3), **jamais une promesse**.
- **R24.5 Jamais la totalité (D-C17).** Une proposition tirée du reste libre est **toujours strictement inférieure** au reste libre sûr. **C'est toi qui fixes la somme que tu gardes libre, EN POURCENTAGE OU EN EUROS, à ton choix, SANS valeur par défaut** (**D-C17 = A**, validée le 11 décembre, 18 h 57 UTC ; **un seul réglage actif**, le nouveau remplace l'ancien, l'historique est conservé ; *pourcentage entier de 1 à 99 %, montant au centime : mes précisions, à valider*) ; **tant que tu ne l'as pas fixée, KOMBIEN ne propose RIEN tiré du reste libre**, seulement l'affectation de l'épargne prévue (R24.2). **0 % et 0,00 € sont refusés comme réglage des PROPOSITIONS** (une proposition ne vise jamais la totalité) ; **ce refus ne limite pas tes gestes** : **tu peux toujours affecter toi-même tout ton reste libre** (R24.12). **Plafond proposable : en pourcentage, reste libre sûr × (100 − part gardée) ÷ 100, arrondi à la baisse au centime ; en euros, reste libre sûr − somme gardée, jamais négatif** (**si la somme gardée atteint ou dépasse le reste libre sûr, le plafond est 0,00 € : aucune proposition**) ; **la somme des propositions de TOUS les projets** ne le dépasse jamais. **Aucun pourcentage « conseillé » n'est écrit par KOMBIEN, aucune valeur par défaut.** Chaque proposition affiche **ce qu'il te resterait** (« Il vous resterait 161,16 € » : **le montant principal après affectation**, le non confirmé restant à part) et « **Ne rien faire** » est **aussi visible** que « Accepter ». **Aucun mot qui pousse** (« profitez », « vous pouvez tout mettre », « bravo », « dernier effort »), **aucun compte à rebours**, **aucune comparaison avec d'autres utilisateurs**. **Une proposition refusée ou ignorée ne revient pas dans la même période** (sauf si tu la redemandes toi-même). **Ta liberté reste entière** : tu peux affecter toi-même davantage, même la totalité ; KOMBIEN **ne bloque pas, ne reproche pas**, il montre seulement la conséquence (« Il vous resterait 0,00 € »).
- **R24.6 Ordre.** **Ta priorité** (liste ordonnée). **Sans priorité choisie, aucune répartition** n'est proposée : KOMBIEN la demande d'abord (avec un seul projet, il est prioritaire). Pour chaque projet, dans l'ordre : **d'abord l'épargne prévue non affectée** (elle est déjà prévue pour l'épargne), **puis la part du reste libre**, **sans jamais dépasser son manque**. Un projet **atteint** ne reçoit plus rien ; un projet **sans montant objectif** n'a pas de « manque » calculable : **« à compléter »**, jamais compté zéro. L'épargne prévue **non utilisée** reste « épargne prévue non affectée ».
- **R24.7 Chaque euro garde sa source et son origine.** Un projet montre « dont 200,00 € de l'épargne prévue, 161,16 € du reste libre ». **L'origine non confirmée suit l'euro** (R-C9) ; un euro affecté n'est **jamais** présenté comme « mis de côté réellement » tant qu'aucun virement ne l'a fait (R4.14.2, R7.6).
- **R24.8 Facultatif, jamais automatique.** Rien n'est affecté **sans un geste explicite** : **accepter**, **modifier le montant** (acceptation partielle) ou **refuser**. **Annuler une affectation = ne l'avoir jamais faite** (résultats identiques, comme un déplacement, R6). KOMBIEN **ne déplace aucun argent réel** (P5, P8).
- **R24.9 Date cible.** R7.9 est **inchangée** (« suggéré X par période », manque ÷ périodes restantes) ; **la proposition ne la remplace pas** et n'est **jamais** présentée comme obligatoire. *(Choix que je fais, à corriger : seule ta part gardée libre limite la proposition, pas le rythme de R7.9.)*
- **R24.10 Ce que R24 ne fait pas.** **Aucune moyenne du passé** ; **aucun prélèvement sur le solde non réservé d'un compte** (S-80 : « libre 2 000,00 € » est un **stock**, pas une source ; tu peux l'étiqueter toi-même) ; **aucune connexion bancaire** ; **âge, profil et accompagnement sans effet** (P-10).
- **R24.11 Propositions successives** *(12 décembre, tes mots : « tenir compte des affectations déjà acceptées pour éviter tout double comptage »)*. **Dans une même période, toutes les propositions tirées du reste libre se calculent sur UNE base : le reste libre sûr de la période AVANT toute affectation** (la part **SÛRE** du reste libre actuel **plus** la part **SÛRE** des sommes déjà affectées depuis le reste libre pendant cette période, **le statut de chaque euro étant recalculé aujourd'hui** (R-C1) : **un euro affecté pris sur du non confirmé n'entre pas dans la base** tant que sa période d'origine n'est pas confirmée, **il y entre dès que tu la confirmes**, S-264 d). **Le plafond total est calculé une seule fois sur cette base** (R24.5) ; **ce qui reste proposable = plafond total − ce qui a déjà été accepté**, **jamais plus que le manque du projet** (R24.6). **Il te reste donc toujours au moins la part que tu gardes libre** (S-264). **Une affectation acceptée n'est jamais comptée deux fois** (ni dans le manque, ni dans le plafond) ; **une proposition refusée ne revient pas dans la période**. **D'une période à l'autre**, chaque période repart de **son propre reste libre sûr, déjà net des affectations acceptées** *(choix que je fais : la somme gardée libre d'une période peut être proposée à son tour à la période suivante, selon ta part ; à corriger si tu préfères un plafond cumulé)*. **Tant qu'un écart ou une somme à vérifier n'est pas résolu** (R-C7 points 2 et 3), **aucune proposition tirée du reste libre** (S-266) ; **l'affectation de l'épargne prévue non affectée** (1ʳᵉ sorte) **reste possible** *(ma lecture de « épargne supplémentaire » ; à corriger)*.
- **R24.12 Tu restes libre** *(principe fondamental du 12 décembre : « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. »)*. **Tu peux à tout moment créer, modifier, suspendre ou abandonner un projet, changer tes priorités et répartir ton argent, y compris tes nouvelles rentrées et tes économies existantes** (en les étiquetant toi-même, R7.4). **KOMBIEN informe des conséquences financières** (« Il vous resterait X € », alerte de déficit, K17) **sans jamais bloquer ni culpabiliser** : **aucun geste n'est refusé**, aucun mot de reproche. **Suspendre** = **aucune proposition** pour ce projet, **sa réserve est conservée** ; **abandonner** = **l'étiquette est retirée, l'argent reste sur le compte, non réservé** (**ni reste libre, ni disparu** : la somme est conservée) ; **modifier l'objectif ou la date** = le manque est recalculé ; **changer la priorité** = les propositions **futures** suivent, **aucune affectation acceptée n'est défaite**. **Ce principe n'enlève aucune exigence** : **ne jamais inciter à dépenser**, aucun mot qui pousse, jamais un calcul incohérent présenté comme fiable.

**Exemple chiffré (S-249)** : reste libre **sûr 322,32 €**, **épargne prévue non affectée 200,00 €**, A « vacances » réservé **700,00 €** pour **1 200,00 €**, B « voiture » réservé **300,00 €** pour **900,00 €** ; priorité **A puis B**, part gardée libre **50 %** → plafond **161,16 €**. **A reçoit 200,00 € (épargne prévue) + 161,16 € (reste libre) = 361,16 €** : réservé **1 061,16 €**, **il manque 138,84 €** ; B ne reçoit rien ; **« Il vous resterait 161,16 € »**. **Avant 1 522,32 € = après 1 522,32 €** (700,00 + 300,00 + 200,00 + 322,32 = 1 061,16 + 300,00 + 0,00 + 161,16).

**Ce que ça change par rapport à ma version de 17 h.** Elle prenait **tout le reste libre sûr** comme capacité (S-249 : B recevait 72,32 €, 72,32 €, puis 322,32 €, « il manque 433,04 € »). **C'est contraire à ta phrase du jour** : **abandonnée** (elle reste dans `versions-precedentes/`). **La capacité n'est plus le reste libre, c'est la part que tu laisses proposable.**

**On testera.** S-249, S-251 à S-254, **S-262** (somme en euros), **S-263** (à la demande, en cours de période), **S-264** (propositions successives), **S-265** (tu restes libre), **S-266** (aucune suggestion pendant un écart) ; **propriétés P-15 à P-17, P-23, P-25** ; **défauts volontaires 32 à 39, 49 à 51, 54 à 57**. **Méthode : tests AVANT programmation.**

**Si tu la valides, je la programme au lot 2C-6 ; sinon elle passe à l'étape 4.** **Je ne la programme jamais sans règle écrite et validée.** **Elle est écrite plus tôt que prévu (D-C13 disait « pendant le 2C-5 ») parce que tu l'as demandé** ; **je te la représenterai avec les points de modèle du lot 2C-6**.

### R-C16 — Les contrôles du tableau R19.8 qui manquent dans le code *(proposition d'inventaire ; O-11)*

**Constat.** Le moteur contient **K1, K2, K4, K8, K10 à K18** et **A1, A3 à A6**. **Il manque : K3, K5, K6, K7, K9 et A2, A7, A8.** K3, K5 et K6 sont **peut-être déjà couverts autrement** (le moteur **refuse** un montant négatif ; K3 et K5 dépendent de la saisie).

**Proposition.** **Au démarrage du lot 2C-2, j'écris l'inventaire** (« couvert par… / à programmer / sans objet tant que les écrans n'existent pas ») **et je te le présente avant le code**. **K7, A7 → lot 2C-4 ; K9, A2 → lot 2C-3 ; A8 → lot 2C-2.** **Un test par ligne du tableau**, comme R19.8 l'exige.

---

### R-C17 — Le montant de départ facultatif *(QC-26 ; PO-6 ; option A VALIDÉE le 11 décembre 2026, 17 h 38 UTC ; texte détaillé en proposition)*

**Ta décision** : « Je valide l'option A : le montant de départ est uniquement informatif et n'intervient pas dans les calculs financiers. **Sa saisie reste facultative et son absence ne pénalise jamais l'utilisateur.** »

**Texte proposé.**
1. **Un fait facultatif** : un « montant de départ » (de l'argent à une date, **que l'utilisateur déclare**), de nature **« déclaré par toi »** (R4.14.6).
2. **Information seulement** : il **n'entre dans AUCUN calcul** : ni le **reste libre**, ni l'**argent restant à ce jour**, ni le **reste prévisionnel**, ni les **revenus**, ni l'**équation de conservation** (K1 est vraie sans lui). **Aucun double comptage n'est donc possible.**
3. **Les résultats sont IDENTIQUES avec ou sans lui**, au centime, **fiabilité comprise**.
4. **Son absence ne pénalise jamais** : « je ne sais pas », « je préfère ne pas répondre » et « plus tard » **ne valent jamais zéro** et **ne baissent pas la fiabilité** (R22.7, QC-11).
5. **Aucune question n'impose un solde bancaire** ni le calcul de ce qu'il reste pour vivre (PO-5).
6. **Il ne se confond pas** avec : les **économies existantes** (un stock, écran 13 : **le moteur n'a toujours aucune entrée « économies existantes »**), le **solde bancaire** (jamais demandé), ni le **solde daté d'un compte d'épargne** (R7.1, information seulement lui aussi).
7. **Vocabulaire** : « **montant de départ** », **jamais** « solde » (glossaire QC-14) ; mots définitifs à l'étape 3.
8. *(Précision que je propose, à valider)* : **un seul montant actif** ; en saisir un nouveau **remplace** l'ancien, **l'historique est conservé** (R12.4) ; **date de saisie par défaut**, modifiable.
9. **Où il se saisit** dans le parcours : **à décider avec toi à l'étape 3** (**aucun nouvel écran sans ton accord**).

**Exemple (S-250)** : jeu de départ, milieu de mois (CP-13 / R18) : argent restant à ce jour **1 925,00 €**, reste prévisionnel **1 157,32 €**, reste libre **297,32 €**. Avec un montant de départ de **1 500,00 €** déclaré : **les trois montants sont les mêmes, au centime.** Sans montant de départ : **les mêmes.**

**On testera.** S-250 ; **propriété P-13** (résultats identiques avec ou sans, sur des milliers de situations) ; **défauts volontaires** : montant de départ ajouté au reste libre, compté comme revenu, ou absence qui baisse la fiabilité.

## C. Ce qui reste volontairement ouvert

- **Les mots d'écran** (« Il vous reste », « report », « à confirmer »…) : **étape 3, construits ensemble**, soumis avant usage. Les textes de R10.4 et R10.6 contredisent ta décision du 11 décembre (**jamais « Il vous reste − X »**) : **le moteur ne fournit que des faits**.
- **Le format des nouveaux faits** (confirmation du reste, ajustement, compte, solde, objectif, projet) : **à définir au raccordement**, **les anciennes sauvegardes se restaurent à l'identique** (R12.7).
- **Les seuils provisoires** : K13/K14, doublons, confirmations, **plus, si tu les valides, le critère d'exceptionnel (R-C13) et la détection apport / revenu (D-C8)**.

## D. Comment valider

☐ *(Fait : D-C2 à D-C5 = A.)* Je lis **R-C1 à R-C4** en premier (**le cœur du report**), puis R-C5 à R-C7.
☑ **D-C2 à D-C5 = A** (11 décembre, 17 h 38 UTC) : elles fixent R-C1 à R-C5.
☑ **R24 (R-C15) ÉCRITE le 11 décembre 2026, 18 h 34 UTC**, après la suite de ton message ; ☑ **D-C17 = A et D-C18 = B** (18 h 57 UTC) ; ☐ **à valider : le texte de R24.1 à R24.10, la correction de R-C3 et les précisions de R-C2, R-C4 à R-C7** (vérification du 11 décembre, 18 h 57 UTC) ; **elle ne sera programmée (lot 2C-6) que si tu la valides** (D-C13 = A).
☑ **12 décembre 2026, 09 h 37 UTC : corrections de la V1.36 validées dans leur principe, F-5 et F-6 précisés (R-C7 revue), R24 validée dans son principe, principe fondamental inscrit** ; ☐ **à valider : le texte détaillé de R-C3, R-C7, R24.1 à R24.12 et mes lectures** (programme, section 9 sexies).
☐ **Rien n'est programmé** tant que je n'ai pas **autorisé explicitement un lot**.
