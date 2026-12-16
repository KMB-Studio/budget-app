# KOMBIEN : bilan définitif du lot 2C-2 (16 décembre 2026)

**À lire en cinq minutes.** Documents seulement. **Ce bilan a été VALIDÉ et le lot 2C-2 a été CLOS OFFICIELLEMENT par le propriétaire le 16 décembre 2026 (19 h 01 UTC), avec l'intégralité de ses réserves : voir la section 12 ; le texte des sections 1 à 11 est celui présenté avant cette clôture.** Rien n'est programmé, **aucune fusion de ma part**, lot 2C-3 non autorisé, aucun raccordement du moteur, 0 € de frais supplémentaires.

> KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.

## 1. En une phrase

Le lot 2C-2 (fiabilité des montants, bornes « au plus / au moins », trois montants, faits datés plus tard) est **programmé, fusionné en trois pull requests (n°29, n°30, n°31), prouvé, et `main` est vert avec 1 588 tests sur 1 588**. Le lot a été **clos officiellement** le 16 décembre 2026 (19 h 01 UTC) ; il reste à **valider textuellement trois variantes de texte** à l'étape 3, avant tout affichage, et à **décider de la suite** (lot 2C-3 : non autorisé).

## 2. État vérifié de `main` (16 décembre 2026, 18 h 45 UTC)

| Contrôle | Résultat |
|---|---|
| Commit | `183870f` (merge de la pull request n°31, par toi, 18 h 32 UTC) = `main` |
| Contrôles GitHub de `main` | **3 sur 3 réussis** : « Contrôles, tests et construction » (fin 18 h 37), « Vérifier et construire » (18 h 38), « Publier sur GitHub Pages » (18 h 38) |
| Tests relancés en local sur `main` | **93 fichiers, 1 588 tests sur 1 588 réussis** (116 s) ; journal : `lot-2c-2/d-c30-d-c34/journaux/suite-complete-main-183870f.json` |
| Données personnelles / types | **OK** (258 fichiers vérifiés ; `tsc --noEmit` sans erreur) |
| Diff de tests et de code depuis la PR n°30 (`e60c8df`) | **3 fichiers de `src/engine/` modifiés** (`types.ts`, `fiabilite-types.ts`, `fiabilite.ts`) et **9 fichiers de tests ajoutés**, **aucun test existant modifié**, `non-regression-references.json` **non touché** |
| Site publié | **non vérifiable d'ici** (réseau) ; le moteur n'est de toute façon pas branché sur l'application |

## 3. Chronologie (UTC)

| Date | Fait |
|---|---|
| 13 déc., 16 h 36 | Tu valides la V1.48 et **clos officiellement le lot 2C-1** (avec ses réserves). |
| 15 déc., 07 h 26 | Relecture seule : programme actualisé du lot 2C-2 ; je trouve que R18.1 n'a aucun terme pour un fait daté après la date du calcul : **D-C29**. |
| 15 déc., 13 h 12 | Tu **autorises le lot 2C-2 seul** (D-C29 = A, tests avant le code, 1 106 tests intacts, etc.). **PR n°29** ouverte. |
| 15 déc., 15 h 28 → 16 déc., 10 h 03 | Tu valides les **sept réserves** de la reprise, tu précises D-C29 : **une opération déclarée payée par anticipation doit être confirmée effectivement**, le passage de sa date ne suffit pas. |
| 16 déc., 10 h 04 | Tu **fusionnes la PR n°29** (`5e78537`) et **autorises la correction D-C29 en pull request séparée**. **PR n°30** ouverte. |
| 16 déc., 11 h 30 → 11 h 58 | Tes vérifications avant fusion : je trouve **trois anomalies réelles** (A-1 la confirmation ne tombe que sur le montant et la date ; A-2 `argentRestant + report` sans fiabilité propre ; A-3 un fait modifié puis remis à l'identique redevient valide). Tu valides D-C30 = A, D-C31 = A et demandes quatre vérifications. |
| 16 déc., 15 h 11 et 15 h 29 | Tu valides D-C32 (5 textes d'A9), D-C33 = A, D-C34 = A + B, puis P-1 à P-4 ; tu **autorises la programmation de D-C30 à D-C34 après la fusion de la n°30**. |
| 16 déc., 15 h 38 | Tu **fusionnes la PR n°30** (`e60c8df`), `main` vert ; je lance la programmation : **PR n°31** (tests, code, optimisation, documents). |
| 16 déc., 18 h 18 | **Avis favorable** à D-C30 à D-C34 ; tu demandes de préserver toutes les preuves hors dépôt. |
| 16 déc., 18 h 32 | Tu **fusionnes la PR n°31** (`183870f`). |
| 16 déc., 18 h 43 | Tu demandes ce bilan, la mise à jour des documents, l'archive des preuves et **annonces une transition anticipée vers Codex**. |

## 4. Ce que le lot devait livrer, et ce qui a été livré

| Prévu | Résultat |
|---|---|
| Niveaux de fiabilité (exact, probable, borne « au plus / au moins », partiel, estimé) et **niveau « certain » en option désactivée par défaut** (D-C25) | **Oui** (PR n°29). Sans l'option, le résultat est **identique** à celui du lot 2C-1 hors le champ additif `fiabiliteDetaillee`. |
| Trois montants (argent restant, reste prévisionnel, reste libre) et **chaîne qui se referme au centime** (CP-13 : 1 925,00 → 1 157,32 → 297,32) | **Oui.** |
| Bornes, « dépenses à jour », échéance passée non saisie jamais prise pour un paiement | **Oui.** |
| Faits datés après la date du calcul : « prévus », jamais réalisés (D-C29 = A) | **Oui.** |
| **Correction D-C29** : un paiement déclaré par anticipation attend une confirmation effective ; borne prudente ; sens opposés = calcul partiel ; avertissement A9 | **Oui** (PR n°30). |
| **Trois anomalies A-1, A-2, A-3** : empreinte de la réalité, fiabilité de « argent restant + report », numéro de révision financière | **Corrigées** (D-C30 à D-C34, PR n°31). |
| Les tests existants jamais modifiés, `non-regression-references.json` jamais régénéré | **Oui.** |
| Rien branché, aucun écran, aucune OCR, aucun questionnaire | **Oui.** |

## 5. Les preuves, pull request par pull request

| | PR n°29 (lot) | PR n°30 (D-C29) | PR n°31 (D-C30 à D-C34) |
|---|---|---|---|
| Fusion | 16 déc., 10 h 04 (`5e78537`) | 16 déc., 15 h 38 (`e60c8df`) | 16 déc., 18 h 32 (`183870f`) |
| Tests neufs, **écrits avant le code** | 195 (167 échecs avant le code) | 111 (74 échecs, 37 gardes-fous) | 176 (109 échecs, 67 gardes-fous) |
| Total après la pull request | **1 301** | **1 412** | **1 588** |
| Tests existants intacts | 1 106 | 1 301 | 1 412 |
| Un million de cas aléatoires | 40 sur 40 | 22 sur 22 (3 fichiers) | **27 sur 27** (4 fichiers, deux fois : 2 698 s puis 2 585 s) |
| Défauts volontaires détectés | 22 sur 22 | 22 sur 22 | **20 nouveaux sur 20** ; les anciens restent détectés |
| Mutations du moteur attrapées | : | 12 sur 12 | **22 sur 22** |
| Performances (Node, **pas un téléphone**) | aucun recul | aucun recul (pire cas SIM-4 fiabilité 4,9 → 32 ms) | aucun recul important (voir 6) |

**Sur `main` aujourd'hui** : 1 588 = 1 106 (avant le lot) + 195 + 111 + 176.

## 6. Performances et taille de la dernière pull request (Node, séries alternées avant / après, médianes)

| Mesure (ms) | SIM-1 | SIM-2 | SIM-3 | SIM-4 |
|---|---|---|---|---|
| Fiabilité seule, avant → après | 0,56 → 0,45 | 1,72 → 1,18 | 3,19 → 2,52 | 4,32 → 3,79 |
| Calcul complet sans option, SIM-4 | | | | 331 → 336 |
| Pire cas SIM-4 (tous les faits marqués et confirmés) | | | | 29,3 → 23,6 |

**Taille** du résultat : +0,00 à +0,02 Mo (SIM-4 : 7,73 → 7,74 Mo ; avec un fait sur vingt à confirmer : 8,16 → 8,21 Mo). **Pic de mémoire SIM-4 : 417 → 435 Mo (+4 %).** **Le bruit de cette machine est de ±15 à ±38 %** (même le calcul du lot 2C-1, que ce code n'appelle pas, varie autant). Première série : la fiabilité seule paraissait plus lente de 22 à 48 % ; un profil du processeur a montré des copies d'objets inutiles, **corrigées sans changer un résultat** (commit `dcc5378`). **Aucune mesure sur un téléphone n'a été refaite pour le lot 2C-2** (voir la réserve 9).

## 7. Écarts à la méthode « tests avant programmation » (tous dits avant fusion)

1. **PR n°29** : deux tests ajoutés après le code (déplacement non confirmé ; « difficulté signalée »), chiffres calculés à la main ; quatre erreurs de lecture et deux jeux de données corrigés dans **mes** tests, **aucun chiffre de document changé**.
2. **PR n°30** : deux retouches de fichiers de tests après leur commit (typage, générateur), **aucun chiffre changé**.
3. **PR n°31** : trois corrections de **mes** tests neufs après le code (invariant faux « le nombre est toujours présent » ; mutation sans effet ; nullabilité), **aucun chiffre changé**. **Tu as accepté ces écarts le 16 décembre (18 h 18 UTC).**

## 8. Réserves restantes (rien n'est caché)

### A. Propres au lot 2C-2

| # | Réserve | Statut / qui décide |
|---|---|---|
| 1 | **Les variantes d'A9 pour une rentrée, un remboursement et un déplacement** sont **dérivées par moi** des cinq textes validés du paiement. | **Principe validé le 16 déc. ; validation TEXTUELLE par toi AVANT tout affichage (réserve ouverte).** |
| 2 | **Difficulté signalée** : avec l'option « certain », une part sûre absorbe d'abord un déficit ; l'excédent d'un « ne pas reporter » devient « à vérifier » (exemple : 44,64 €, période du 1er février 2027, statut « à vérifier »). Le total ne change jamais, aucun déficit n'est masqué. | **Ne pas modifier avant le réexamen obligatoire au lot 2C-6.** |
| 3 | **Option `niveauCertain` désactivée par défaut.** | **L'activer avant le raccordement demande ta décision écrite.** |
| 4 | **« Certain » ne veut pas dire « exact »** : les vigilances 1, 4, 5 et 6 sont invisibles au moteur. | Les six vigilances restent obligatoires. |
| 5 | **Sommes « à vérifier »** : elles naissent de **deux gestes seulement** (une déclaration plus basse que ce que les faits soutiennent ; un « ne pas reporter » au-delà du déficit), sont **déjà comprises** dans l'entrant, le reste libre avec report et l'argent restant (jamais en plus, jamais comptées deux fois), **jamais disponibles**, **jamais utilisées pour une suggestion d'épargne**. | **Lecture prudente de `aVerifier` validée le 16 déc.** ; le lot qui produira des suggestions (R24, lot 2C-6) **doit** les exclure et lire `ecartNonResolu`. |
| 6 | **Le moteur seul ne peut pas voir une modification passée** si l'application ne met pas à jour `revisionFinanciere` (compteur **distinct** du `revision` du stockage ; +1 par enregistrement qui change la réalité ; confirmation remise à « aucune » dans le même enregistrement). | **Obligation de l'étape 3** (fiche, 11.7 et 12.5). |
| 7 | **Anciennes confirmations** (sans empreinte ni numéro) : valides sur le montant et la date **seulement** ; elles ne voient pas un changement de nature ni une remise à l'identique (D-C31 = A). Une confirmation créée par l'étape 3 est **complète**. | **Limite écrite, acceptée.** |
| 8 | **Conséquences à connaître** : corriger le **budget source ou destination** d'un déplacement confirmé fait **tomber** sa confirmation ; **`empreintesAConfirmer` est une liste parallèle** de `faitsAConfirmer` (à lire par identifiant, même ordre). | **Voulu / validé le 16 déc.** |
| 9 | **Performances mesurées sur Node seulement.** Aucune mesure sur téléphone pour le lot 2C-2 (ni pour D-C29 à D-C34). Pic de mémoire +4 % sur SIM-4 (Node). | **La mesure sur téléphones, y compris moins puissants, reste une condition du raccordement** ; à refaire si le temps recule de façon importante. |
| 10 | **Chiffres issus de tes documents et de situations inventées** : cohérence avec de **vraies saisies** non prouvée. | Vrai jusqu'aux essais de saisie réels. |

### B. Réserves générales qui restent en vigueur (aucune n'est levée par ce lot)

- **Six points de vigilance obligatoires avant tout raccordement** : (1) double comptage reçu ≠ prévu ; (2) rattachements au-delà de 366 jours ; (3) seuils de doublons ; (4) apport d'épargne saisi aussi comme revenu ; (5) retrait d'espèces saisi aussi comme dépense ; (6) double comptage lié aux remboursements, bons et avoirs.
- **Seuils provisoires** (K14 : 15 % / 40 % / 366 jours ; doublons ; confirmations) jusqu'aux essais de saisie réels.
- **Lot 2C-1** : limite **mémoire** provisoire (vérifications obligatoires avant le raccordement, notamment sur des téléphones moins puissants), taille du résultat en carré sans déclaration, causes d'un déficit qui peuvent se recouper, **rang des déclarations à gérer à l'étape 3**, temps de calcul non linéaire.
- **Textes du report** : R24 (R24.1 à R24.12) et L8 **à examiner au lot 2C-6**.
- **Pas de seuil de fluidité décidé** par écrit.
- **Limite de six déplacements** : définitive, ne limite jamais les déplacements saisis.
- **Lots 2C-3 à 2C-7, étape 2D, questionnaire, OCR, raccordement : non autorisés.** D13 et la règle des 0 € en vigueur ; GitHub Pages conservé pour le développement.
- **Dependabot n°4** (`@types/node`) : toujours ouverte, non touchée.

## 9. Ce que le lot n'a pas fait, volontairement

Comptes et soldes d'épargne (2C-3), provisions et prévisions (2C-4), bilans (2C-5), projets et R24 (2C-6), chaîne complète finale (2C-7), raccordement du moteur à l'application, écrans, textes à l'écran. **Aucun n'est autorisé.**

## 10. Où sont les preuves (pour toi et pour Codex)

- **Dans le dépôt** : `CLAUDE.md`, `docs/etape-2c2-recette.md`, **`docs/etape-2c2-d-c29-recette.md` (à lire en premier, sections 10 à 12)**, `docs/moteur-etape-2c2.md`, `docs/decisions.md`, **ce bilan** (`docs/etape-2c2-bilan-definitif.md`).
- **Hors dépôt** : `/mnt/project-files/kombien/temps-2c/lot-2c-2/` ; **index : `PASSATION_CODEX.md`** ; **manifeste d'intégrité : `MANIFESTE_SHA256.txt`** ; **archive téléchargeable** (preuves, scripts, journaux et mesures) : `/mnt/project-files/kombien/archives/` avec son empreinte SHA-256.

## 11. Pour clore le lot

Dis-moi : (a) **tu clos le lot 2C-2** (ou ce qui manque) ; (b) **les trois variantes d'A9** : tu les valides telles quelles, tu les corriges, ou tu attends l'étape 3 ; (c) **si tu veux que les obligations de l'étape 3** (fiche, 12.5) **soient reprises telles quelles dans le futur cahier de l'étape 3**. **Aucune de ces réponses n'est nécessaire pour la transition vers Codex.** Le lot 2C-3 ne commence jamais sans ton autorisation explicite.

## 12. Clôture officielle (16 décembre 2026, 19 h 01 UTC)

Le propriétaire a **validé la V1.49 et ce bilan définitif** et a **clos officiellement le lot 2C-2 avec l'intégralité de ses réserves** (réserves A et B de la section 8, six points de vigilance, limites écrites : rien n'est levé). Ses précisions :

1. **Les variantes textuelles d'A9** (rentrée, remboursement, déplacement) **seront validées à l'étape 3, avant affichage** : la réserve du 16 décembre 2026 (18 h 18 UTC) est **reportée à l'étape 3, elle n'est pas levée**.
2. **Toutes les obligations de la section 12.5** de `docs/etape-2c2-d-c29-recette.md` **devront être reprises dans le futur cahier de l'étape 3**.
3. **L'archive des preuves hors dépôt a été ouverte et ses empreintes internes SHA-256 vérifiées par ChatGPT : aucune différence détectée.** L'empreinte SHA-256 **externe** de l'archive est fournie dans le fichier `.sha256` voisin de l'archive (`/mnt/project-files/kombien/archives/`).
4. **Suite annoncée, non commencée** : le propriétaire transmettra les dernières orientations du produit (complément du cahier des charges) puis la passation définitive à Codex (notamment `AGENTS.md`).

**Aucune nouvelle programmation. Lot 2C-3 non autorisé. Aucun raccordement du moteur. 0 € de frais supplémentaires. Aucune fusion de ma part** (la pull request n°32, documents seulement, est à relire et à fusionner par le propriétaire).
