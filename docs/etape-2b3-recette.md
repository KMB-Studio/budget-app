# Fiche de relecture — étape 2, temps 2B, lot 2B-3 (remboursements, bons d'achat, avoirs)

**À lire en 5 minutes.** Ce lot ne change **rien** dans l'application : aucun écran, aucune sauvegarde, aucune table, aucune version. Le moteur reçoit deux faits facultatifs (`remboursements`, `bons`) et un champ facultatif sur une dépense (`paiementsParBon`), et reste **pur et non branché**. Il n'y a donc **rien à essayer sur ton téléphone** : tout se vérifie par les tests et par ce document. Le lot 2B-4 n'est **pas commencé**.

## 1. Ce que tu peux vérifier sans rien installer

- Sur la page de la pull request, le contrôle **« Contrôles, tests et construction »** doit être **vert**.
- **Les 768 tests existants sont conservés, sans aucune modification** (aucun fichier de test existant n'est touché : `git diff --stat origin/main -- tests` ne montre que des fichiers **nouveaux**) ; **97 tests** s'y ajoutent (**865** au total), dans six fichiers nouveaux de `tests/unit/moteur/` (plus un fichier d'aides) : `remboursements-scenarios` (30), `remboursements-m10-m11` (20), `remboursements-ventilation` (14), `remboursements-defauts-volontaires` (13), `remboursements-proprietes` (8), `remboursements-cas-limites` (12).
- Résultats de ma session : voir la section 7 (chiffres de la vérification finale).

## 2. Les scénarios du lot reproduisent tes chiffres (jeu de départ : reste libre 322,32 €)

| Scénario | Résultat attendu (copié de tes documents validés) |
|---|---|
| S-70 | chaussures 80,00 € remboursées 80,00 € le même mois : dépensé net **0,00 €**, reste libre **322,32 €** |
| S-71 | même remboursement reçu le mois suivant : **+ 80,00 €** au reste libre de ce mois (**402,32 €**), revenus inchangés, la période d'origine ne bouge pas |
| S-72 | promotion (yaourts 4,00 € avec 1,00 € de remise) : dépense de **3,00 €**, **aucun** remboursement |
| S-73 | pharmacie 40,00 € + mutuelle 25,00 € : coût net **15,00 €**, reste libre **307,32 €** |
| S-74 | remboursement **sans** dépense d'origine : accepté, signalé, jamais un revenu, jamais « à vérifier » |
| S-75 | un ami rembourse 20,00 € d'un restaurant de 60,00 € : coût net **40,00 €** |
| S-76 | remboursement supérieur à la dépense : avertissement A1, tout compté, coût net négatif « à vérifier » |
| S-221 | 40,00 € + 25,00 € + 10,00 € : coût net **5,00 €**, reste libre **317,32 €** · (a) 55,00 € > 40,00 € : A1, coût net **− 15,00 €**, reste libre **337,32 €** · (b) deux dépenses : **K8**, aucun reste libre · (c) dépense à la corbeille : les remboursements restent, rien n'est perdu |
| S-220 | électricité 94,10 € : (a) même mois : charge payée **94,10 €**, coût net **34,10 €**, charges **2 011,78 €**, reste libre **378,22 €** · (b) mois suivant : **318,22 €** puis **382,32 €**, coût net 34,10 € · (c) sans charge d'origine : signalé, dépense négative hors budget |
| S-212 / M12 | ticket de 92,50 € payé 20,00 € par bon et 72,50 € par carte : une dépense de **72,50 €** ventilée **50,94 + 11,76 + 9,80** ; remboursement de 10,00 € au prorata : **7,03 + 1,62 + 1,35** ; « pour cette part » : 5,00 € rendus aux vêtements seuls → **4,80 €** |
| CP-08 | courses de 50,00 € payées 20,00 € par bon cadeau + 30,00 € par carte : **30,00 €** dans les courses, reste libre **322,32 €** ; le même bon **acheté** : 20,00 + 30,00 comptés **une seule fois**, reste libre **302,32 €** |
| CP-09 | chaussures 80,00 € rendues contre un avoir : **aucun** remboursement, dépense toujours 80,00 € ; pull de 120,00 € payé 80,00 € d'avoir + 40,00 € par carte : argent sorti **120,00 €** (80,00 + 40,00 dans les vêtements), avoir entièrement utilisé, crédit **0,00 €** |
| CP-10 | jean de 60,00 € retourné et remboursé : coût net **0,00 €** ; des yaourts en promotion ne sont jamais un remboursement |
| K2, K11 | parts = total − bons (50,00 − 20,00 = 30,00 €) sinon « à vérifier » ; bons > total : K11 ; usages > montant du bon : K11 ; crédit jamais négatif |

## 3. Tes six choix (M8 à M13 = A) sont testés

- **M8** : un remboursement est un **fait à part**, montant positif, jamais dans les revenus (propriété tirée au hasard : revenus identiques avec et sans remboursements).
- **M9** : la charge reste **payée à son montant réel** ; même non déclarée « complète », le remboursement a son effet.
- **M10 (corrigé, voir section 4)** : l'argent libéré rend d'abord le dépassement payé par le reste libre, puis le consommé dans l'ordre **inverse** (non confirmé d'abord, puis sûr), jamais plus que le consommé ; l'excédent (A1) va à la période en cours.
- **M11** : un remboursement ajouté, modifié, daté autrement ou supprimé **après** une confirmation, dans sa couverture, la fait tomber (120,00 € reportés **non confirmés** au lieu de 110,00 € sûrs) ; avant la confirmation ou hors couverture, elle tient.
- **M12** : prorata au plus grand reste (centime exact), « pour cette part » **sur choix seulement**.
- **M13** : le total du ticket est conservé, les parts sont l'argent payé, K2 compare à total − bons, K11 dans les deux cas.

## 4. Un défaut de MON texte de M10, trouvé par la vérification que tu as demandée

Tu as demandé de vérifier M10 contre la dotation de la période en cours et les sommes confirmées. **Résultat : mon exemple de M10 était faux.** J'avais écrit que l'argent libéré retourne « dans la tranche du mois du remboursement » et j'avais classé 500,00 € de cette période comme « non confirmés ». Or ta règle validée R4.14 dit que **la dotation de la période en cours est toujours sûre**, et le moteur validé (lots 2B-1 et 2B-2) le fait. Appliquer mon texte tel quel aurait pu **rendre sûr de l'argent qui ne l'était pas**, ou classer comme non confirmé de l'argent de la période en cours.

**Règle corrigée (appliquée et testée)** : voir la section 3. **Les deux garanties que tu avais validées avec M10 sont conservées** : un remboursement ne rend **jamais sûr** de l'argent qui ne l'était pas ; il ne **cache jamais** un déficit. Le texte de `docs/lot-2b-3-points-de-modele.md` porte la correction ; le document livré sous le même nom dans le dossier des documents est conservé tel qu'il était (avec l'ancien exemple), une note de correction l'accompagne.

**Un choix de réalisation à confirmer** (non présenté avant) : le même jour, l'ordre est **dépenses, puis déplacements, puis remboursements**. C'est le choix **prudent** : un remboursement reçu le même jour ne peut **jamais** couvrir un déplacement qui, au moment de le faire, n'avait pas l'argent (jamais de déficit masqué) ; K17 reste possible et « je garde » la lève sans changer un chiffre (tests `remboursements-m10-m11`).

## 5. Les garanties vérifiées à chaque exécution

- **20 000 situations tirées au hasard** à chaque exécution (graine fixe ; modifiable avec `KOMBIEN_CAS_ALEATOIRES`), avec remboursements, bons, déplacements, confirmations : équation de conservation **vraie au centime**, jamais un remboursement dans les revenus, jamais plus de sûr qu'avant, jamais une part négative, crédit jamais négatif, ordre des faits indifférent, **annuler = ne l'avoir jamais saisi**, un remboursement d'une **autre** période ne bouge pas la période d'origine, un remboursement complet = le monde où la dépense n'existe pas. Les tirages **exercent vraiment** chaque cas (des compteurs de couverture font échouer le test sinon, y compris un garde contre les tests « vides »).
- **Les tests savent échouer** : **13 vérifications** (dont **12 familles de défauts fabriqués exprès** : centime perdu, remboursement compté comme revenu, restant ou coût net faux, remboursement perdu ou doublé, A1 effacée ou inventée, K8 ou K11 avec un reste libre, crédit négatif, argent « blanchi » en sûr, budget négatif, mots interdits…) : tous les défauts sont **détectés**.
- **Contrôle par mutation sur le moteur lui-même** (moteur modifié temporairement, puis restauré) : ordre de retour **croissant** (a survécu au premier essai → j'ai ajouté un test d'ordre d'origine, il est maintenant attrapé) ; retour dans la période en cours (l'ancien M10) : 4 tests en échec ; dépassement non rendu en premier : 2 ; confirmation qui ignore les remboursements : 4 ; reste libre qui ne soustrait pas un remboursement hors budget : 19.
- **Des faits invalides sont refusés** avec un message clair (montant nul, négatif ou non entier, identifiant en double, date invalide, part inconnue, double lien, bon inconnu ou sans montant, bon sans total de ticket).

## 6. Méthode « tests avant programmation » : ce qui s'est vraiment passé

- Les tests ont été écrits **avant** le moteur et lancés **avant** lui (commit `b327093`). Chiffres attendus pris dans tes documents validés ou calculés à la main, jamais recopiés de la sortie du moteur.
- **Nombre de tests rouges avant programmation : 82 sur 85** (les 3 autres décrivent un comportement qui existait déjà : l'alerte K17 sans remboursement, la confirmation de référence sans remboursement, S-72 qui n'est pas un remboursement). **Le message du commit `b327093` dit « 53 rouges sur 55 » : c'est inexact.** Un fichier (les scénarios) appelait une fonction au chargement : tout le fichier s'arrêtait avant d'exécuter ses 30 tests, qui n'étaient donc pas comptés ; en plus, 4 tests tirés au hasard passaient « à vide » (une erreur égale à une erreur). J'ai recompté dans une copie propre du commit après ces deux corrections de **tests** : 82 / 85. Les 4 tests « à vide » ont reçu des gardes.
- **Aucun chiffre attendu n'a été modifié pour suivre le moteur.** Deux **entrées** de tests ont été ajustées (pas un chiffre attendu) : (1) l'appel de la ventilation a été rendu paresseux (corrige l'arrêt au chargement) ; (2) CP-08 « bon acheté » : la dépense d'achat de 20,00 € sans catégorie ressemblait, selon la règle **déjà validée** K14, à l'échéance « Téléphone » de 19,99 € et rendait le reste libre inconnu ; je lui ai donné la catégorie « cadeaux », le chiffre attendu (**302,32 €**) est resté le même.
- **12 tests de durcissement ont été écrits APRÈS le code** (`remboursements-cas-limites`) : dépense qui paie une charge, remboursement daté avant sa dépense, deux remboursements le même jour, A1 sur une charge, charge non payée, A1 dans la période qui fait dépasser, `parts: []`, bon qui revient après suppression d'une dépense, bons refusés, ticket avec bon entièrement remboursé, périodes antérieures inchangées, ordre d'origine de M10. Ils ont tous passé du premier coup ; je le dis car ils ne suivent pas la méthode (ils complètent les tests écrits avant).

## 7. Vérification finale

Résultats de ma session, sur le code de la pull request, **le 10 décembre 2026** :

- contrôle des données personnelles OK (196 fichiers), types OK, **865 / 865 tests unitaires** (768 existants inchangés + 97 nouveaux, 60 fichiers), construction OK, **188 / 188 essais en navigateur** ;
- **un million de situations** tirées au hasard (`KOMBIEN_CAS_ALEATOIRES=1000000`) sur les quatre fichiers de propriétés (`remboursements-proprietes`, `budgets-proprietes`, `deplacements-proprietes`, `proprietes`) : **35 tests sur 35 passent** en 13 min 35 s, aucun contrôle en défaut ;
- `main` (commit e13d50b, contrôles verts) n'a pas bougé : la branche est à jour ;
- le résultat des contrôles de la pull request elle-même est à lire sur sa page : **ne considère pas ce lot comme vert avant de l'y avoir vu**.

## 8. Ce que ces tests ne prouvent pas

- Les chiffres viennent de **tes documents** ; la cohérence avec **de vraies saisies** n'est pas prouvée.
- **Les six points de vigilance obligatoires** restent en vigueur avant tout raccordement : (1) double comptage reçu ≠ prévu (K13 / K14 / K15 / K18 aveugles au-delà de 15 % / 40 %) ; (2) rattachements au-delà de 366 jours ; (3) seuils de détection provisoires ; (4) apport d'épargne saisi aussi comme revenu ; (5) retrait d'espèces saisi aussi comme dépense ; **(6) double comptage lié aux remboursements, bons et avoirs : (a) remboursement saisi aussi comme revenu, (b) bon acheté puis ticket saisi au montant complet sans déclarer le bon, (c) retour contre avoir saisi aussi comme remboursement.** Le moteur ne voit **ni (a) ni (b)** ; ils doivent être traités à l'écran (étape 3) et essayés en saisie réelle.
- **Lot 2B-4 (non autorisé)** : revue de la limite de six déplacements avec mesures sur téléphone, chaînes complexes de déplacements, **et les enchaînements remboursements × déplacements × confirmations** (inscrits sur ta demande). Le moteur les gère et les tirages au hasard en contiennent, mais la preuve d'ensemble est le travail du 2B-4.
- Un remboursement d'une dépense dont une part paie une charge est traité comme un remboursement de charge (même période) ou une dépense négative (autre période) ; la charge ne reçoit pas de coût net propre dans ce cas.
- Aucune date limite de bon (aucune règle validée) ; aucun solde de bon dans le reste libre.
- Aucun écran, aucun texte final, aucune interface : ce sera l'étape 3.
