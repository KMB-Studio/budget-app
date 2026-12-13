# KOMBIEN — Vérification de R-C1 à R-C7 et de S-232

> *Copie, dans le dépôt (D-C16, validée le 11 décembre 2026 ; alignement autorisé par le propriétaire le 12 décembre 2026, 10 h 43 UTC), de la vérification de R-C1 à R-C7 et de S-232. Le texte garde la forme d'origine (adressé au propriétaire, à la deuxième personne). **Seul le lot 2C-1 est autorisé** (12 décembre 2026, 10 h 43 UTC) ; les lots 2C-2 à 2C-7 ne le sont pas. Les six points de vigilance obligatoires avant tout raccordement du moteur restent en vigueur (`docs/decisions.md`). Décisions : D-C1 à D-C16 = A (11 décembre), D-C17 = A et D-C18 = B (11 décembre), **D-C19 = A (12 décembre : le lot 2C-1 ne programme que le cas « reste déclaré » ; « période certaine » arrive au lot 2C-2)**.*

**Document de relecture, 11 décembre 2026, 19 h UTC (cahier V1.36). Documents seulement : rien n'est programmé, aucun test n'est écrit, rien n'est fusionné, aucun lot du temps 2C n'est autorisé.**

> **MISE À JOUR du 12 décembre 2026, 09 h 37 UTC (V1.37).** Tu as validé ces corrections dans leur principe et **réglé F-5 et F-6** : F-5 (l'écart reste **à vérifier**, jamais utilisable sans ta confirmation explicite) ; **F-6 : le montant soutenu par les faits passe en premier, l'écart est signalé, le confirmé reste dans l'historique** (ma proposition des « deux valeurs côte à côte » est **remplacée**). **Les sections 5 (F-5, F-6) et 6 ci-dessous restent comme trace datée du 11 décembre** ; **le texte à jour est dans R-C7 et dans le programme, section 9 sexies.** La version de 18 h 57 UTC est dans `versions-precedentes/`.

## 1. Ta demande

> Je valide D-C17 = A et D-C18 = B.
> Le choix de la somme à conserver doit être possible en euros ou en pourcentage, sans valeur par défaut.
> Je confirme également les exigences suivantes :
>
> * Ne jamais masquer un déficit, même au changement de période.
> * Conserver l'origine et le statut des sommes.
> * Recalculer les périodes concernées par une correction.
> * Ne jamais créer ni faire disparaître artificiellement de l'argent.
> * Préserver les opérations, confirmations et ajustements.
> * Tester les confirmations tardives et leurs annulations.
>
> Vérifier particulièrement R-C1 à R-C7 et S-232.
> Merci de confirmer la réception intégrale de ce message.
> Aucune programmation ni fusion pour le moment.

**Réception : ton message m'est arrivé complet**, de « Je valide D-C17 = A et D-C18 = B » jusqu'à « Aucune programmation ni fusion pour le moment ».

## 2. Le résultat en dix lignes

1. **J'ai trouvé un défaut sérieux, dans MA version** : R-C3 et S-232 (mois 4), tels que je les avais écrits à 17 h, laissaient **un déficit disparaître du montant principal au changement de période**, sans qu'aucune confirmation n'ait eu lieu. C'est contraire à R10.3, à R10.4 et à ta première exigence. **Il est corrigé** dans les documents.
2. Mesure sur mon modèle de calcul jetable : sur **20 000 chaînes tirées au hasard**, mon texte de 17 h masquait un déficit ou consommait du non confirmé dans **11 610** chaînes ; le texte corrigé, dans **aucune**.
3. **R-C7** avait deux trous (annuler une confirmation, confirmer tard hors d'ordre) et une phrase fausse (« exactement l'état de l'heure »). Corrigés.
4. **Deux points sont des PROPOSITIONS de ma part, pas des corrections** : un déficit qui s'améliore après un « déficit non reporté » (S-258) et un écart positif à reconfirmer (S-257). **Tu les valides ou tu les refuses.**
5. **R-C1** (le report est une liste d'origines) et le recalcul de **R-C7 point 1** étaient déjà justes.
6. **Ajoutés** : S-255 à S-263 (neuf scénarios chiffrés), P-18 à P-22 (cinq propriétés), défauts volontaires 40 à 50.
7. **D-C17 = A et D-C18 = B** sont intégrées à R-C15 (R24), avec S-262 (somme en euros) et S-263 (proposition à la demande).
8. **Total de tests estimé** : 385 à 570 (somme des lignes du plan ; il était de 335 à 495).
9. **Limites** : mes chiffres viennent d'un **modèle jetable, pas du moteur**. Ils prouvent que mes règles sont cohérentes entre elles, **pas que le futur moteur les respectera** : c'est le rôle des tests, écrits avant le code.
10. **Rien n'est adopté tant que tu n'as pas validé** le texte corrigé de R-C3 et de R-C7, et rien n'est programmé sans ton autorisation d'un lot.

## 3. Méthode et limites

- **Relecture ligne à ligne** de R-C1 à R-C7, de S-230 à S-239, et des règles validées qui s'y rattachent : R10 (formule, report, déficit), R12.3 (déplacements, ajustements et montants confirmés ne changent pas), R19 (bornes), R7.3, R7.4, R7.9, M6, M10, M11, K17.
- **Un modèle de calcul jetable**, écrit pour ce document, **hors du dépôt**, qui représente le report comme une liste de parts (origine, montant) et recalcule tout depuis les faits, avec **deux variantes** : mon texte de 17 h et le texte corrigé. Il rejoue S-230 à S-232 et **20 000 chaînes** de trois à dix mois (revenus, dépenses, confirmations dans le désordre, déclarations, annulations, corrections).
- **Vérificateurs indépendants** dans ce modèle : conservation (le total d'une période est la somme de ses termes visibles), périodes antérieures inchangées, aucun déficit masqué, total non confirmé qui ne baisse jamais sans confirmation, retour exact après annulation.
- **Ce que cela prouve** : mes règles écrites sont cohérentes entre elles et avec R10. **Ce que cela ne prouve pas** : que le moteur futur les respectera, ni que les textes d'écran seront compris. **Je n'ai pas non plus relu les 129 Ko de règles V2.1 ligne par ligne** : une contradiction hors des passages relus reste possible.
- **Les confirmations tardives et leurs annulations** : dans un modèle qui recalcule tout depuis les faits, elles se comportent bien par construction. **Le risque était dans le TEXTE** (« exactement », ajustement oublié), pas dans le calcul : c'est là que j'ai trouvé les trous.

## 4. Tes six exigences, règle par règle

| Ton exigence | Où elle s'applique | Verdict avant | Verdict après |
|---|---|---|---|
| **1. Ne jamais masquer un déficit, même au changement de période** | R-C3, R-C4 (point 4), R-C5, R-C7 (point 3) | **Non respectée** par R-C3 de 17 h (F-1) ; trous aux bords (F-7, F-8) | Respectée : un déficit au-delà du sûr est une **part négative, toujours dans le montant principal** ; P-18 |
| **2. Conserver l'origine et le statut des sommes** | R-C1, R-C2, R-C3, R-C6 | R-C1 juste ; R-C2 et R-C3 ambigus (F-2, F-9) | Respectée : statuts **jamais stockés**, recalculés ; une déclaration ne change pas l'origine des sommes déjà déplacées (S-260) ; P-19, P-20 |
| **3. Recalculer les périodes concernées par une correction** | R-C7 (point 1), R-C6 | **Juste** : périodes antérieures inchangées dans 20 000 chaînes sur 20 000 | Précisée : **deux périodes** recalculées si une date change de période ; P-22 |
| **4. Ne jamais créer ni faire disparaître artificiellement de l'argent** | R-C3, R-C6, R-C7 (point 2) | **Disparaît** (F-1) ; **peut apparaître** (F-5) ; conservation limitée à deux périodes (F-10) | Corrigée (F-1) ; **proposition** à valider (F-5, S-258) ; conservation écrite pour **toute la chaîne** (P-20) |
| **5. Préserver les opérations, confirmations et ajustements** | R-C7 (points 2 à 4), R10.6, R12.3 | Annulation : sort de l'ajustement non précisé (F-4) | **Une confirmation et son ajustement sont UN seul fait** ; un « déficit non reporté » est un autre fait et reste ; aucun fait modifié |
| **6. Tester les confirmations tardives et leurs annulations** | R-C7 (points 4 et 5) | **Aucun scénario ni test** ; phrase « exactement » fausse (F-3, F-4) | **S-255, S-256, S-232 (d)** ; P-21, P-22 ; défauts 42 et 43 |

## 5. Les dix constats

### F-1 (sérieux, corrigé) — Un déficit disparaissait au changement de période
**Ma version de 17 h** (R-C3) : après les parts sûres, un déficit consommait « seulement ensuite » des parts non confirmées. **S-232, mois 4** donnait : principal **322,32 €**, non confirmé **244,64 €**.
**Pourquoi c'est faux** : au mois 3, le principal était **− 77,68 €**. Au mois 4, il remontait à 322,32 € **sans qu'aucune confirmation n'ait eu lieu** : le déficit de 77,68 € avait été « payé » par le non confirmé. R10.3 dit qu'un déficit est **toujours** inclus dans le principal ; R10.4 dit qu'il serait **couvert si** le report est confirmé.
**Corrigé** : le sûr absorbe d'abord ; **ce qui dépasse reste un déficit** (part négative, origine la période du déficit), **toujours dans le principal** ; **le non confirmé n'est jamais consommé par un déficit**. **S-232, mois 4 corrigé** : principal **244,64 €**, non confirmé **322,32 €** (inchangé), total **566,96 €** (le total est le même qu'avant : seule la répartition était fausse). Preuve : 11 610 chaînes sur 20 000 avant, 0 après.

### F-2 (corrigé) — « Déplacements sortants » ambigu
Mon texte rangeait les déplacements sortants du reste libre avec les dépenses. **La règle M6 (validée)** dit que le reste libre et l'épargne redonnent **le non confirmé d'abord**. **Précisé** dans R-C3 ; S-240 était déjà juste et **n'a pas changé**.

### F-3 (corrigé) — « Exactement l'état de l'heure » était faux
R-C7 disait qu'une confirmation tardive donne **exactement** l'état d'une confirmation faite à l'heure. **Faux si un mois postérieur a déjà été confirmé** : son ajustement est figé. **S-255** : on déclare d'abord le mois 2 (600,00 € sur 644,64 €, ajustement − 44,64 €), puis le mois 1 (300,00 €) ; le calcul du mois 2 devient 622,32 €, l'ajustement figé ne bouge pas, le mois 2 vaut **577,68 €** et **l'écart à reconfirmer est 22,32 €**, dit, jamais absorbé. « Exactement » ne vaut que sans confirmation postérieure.

### F-4 (corrigé) — Annuler une confirmation : rien d'écrit, rien de testé
**S-256** : annuler la confirmation du mois 1 **emporte son ajustement** (retour exact à S-230 : 644,64 € = 322,32 € + 322,32 €) ; la ressaisir redonne exactement S-231. Avec S-232 : le principal passe de − 77,68 € à **− 377,68 €**, le total de 244,64 € à **266,96 €** (+ 22,32 € : l'ajustement retiré, dit). **Les déplacements déjà faits ne bougent pas** (M11) et **l'alerte K17 redevient exacte** si l'un d'eux n'est plus couvert.

### F-5 (PROPOSITION à valider) — Un déficit qui s'améliore ne doit pas créer d'argent
S-54 : reste libre − 150,00 €, déficit **non reporté** (ajustement + 150,00 €), mois suivant 100,00 €. Si une correction retire 70,00 € de dépenses, le déficit réel n'est plus que − 80,00 € : **l'ajustement figé (150,00 €) ferait apparaître 70,00 €**. **Ma proposition (S-258)** : l'ajustement est **préservé**, mais ces 70,00 € deviennent une **part positive NON CONFIRMÉE à part**, hors du principal : principal 100,00 €, non confirmé 70,00 €, total 170,00 €. **Alternative** : recalculer l'ajustement en silence (refusée : elle modifie un fait que tu as posé, contraire à ton exigence 5).

### F-6 (PROPOSITION à valider) — Un écart positif à reconfirmer donne deux valeurs
S-257 : après la confirmation du mois 1 (300,00 €), une dépense oubliée de 400,00 € est ajoutée. **Le confirmé reste 300,00 €** (R12.3) : mois 2 = **622,32 €** « confirmé gelé ». Mais les faits ne soutiennent plus que **222,32 €**. **Le moteur rend les deux, côte à côte** (écart 400,00 € = 622,32 − 222,32) : l'écran ne peut jamais montrer l'un sans pouvoir dire l'autre.

### F-7 (précisé) — Première période partielle en déficit
**S-259** : suivi commencé le 18, charges 120,00 € et aucun revenu : reste − 120,00 €, « suivi commencé le 18 ». Au mois suivant : principal **202,32 €** (322,32 − 120,00). **Un déficit n'est jamais « non confirmé, donc à part ».**

### F-8 (précisé) — Une borne « au plus » négative
**S-261** : une borne « au plus » qui devient négative est **un déficit certain** (jamais « inconnu »). Exemple : 3 500 − 2 900 − 910 − 200 = **− 510,00 €** ; le mois suivant − 187,68 € ; avec une charge de 90,00 € de plus : − 600,00 € puis − 277,68 €.

### F-9 (précisé) — Une déclaration confirme ce qui est dans le reste libre à ce moment
**S-260** : déclarer un reste libre **ne change pas l'origine ni le statut des sommes déjà déplacées ailleurs** (budget, épargne). Exemple (suite de S-240, mois 3) : reste libre 666,96 € (22,32 € du mois 1 + 322,32 € du mois 2 + 322,32 € propres), 300,00 € déjà allés dans « courses » (origine mois 1, non confirmés). Tu déclares 650,00 € : ajustement − 16,96 €, **tout le reste libre devient sûr d'un seul bloc (650,00 €)**, mais **les 300,00 € de « courses » restent non confirmés** ; ils deviennent sûrs seulement quand le mois 1 est confirmé.

### F-10 (précisé) — La conservation vaut pour toute la chaîne
R-C6 était écrite pour deux périodes consécutives. **Écrite pour toute la chaîne** : total de la période *n* = Σ (reste libre propre + ajustements + écarts à reconfirmer) de toutes les périodes jusqu'à *n*. **Aucun terme caché** (P-20).

### Ce qui était déjà juste
- **R-C1** : le report est une liste d'origines (origine, montant) ; les statuts ne sont jamais stockés.
- **R-C6** : l'égalité de continuité entre deux périodes consécutives.
- **R-C7 point 1** : tout est recalculé depuis les faits ; **les périodes antérieures à la correction ne changent jamais** (20 000 chaînes sur 20 000).

## 6. Corrections et propositions : ce que tu as à trancher

| Point | Nature | Ce que ça change si tu refuses |
|---|---|---|
| F-1, R-C3 corrigée, S-232 mois 4 | **Correction exigée par R10.3, R10.4 et ta règle du jour** | Il faudrait me dire dans quel sens, ou lever ta première exigence : le déficit pourrait de nouveau disparaître |
| F-2, F-3, F-4, F-7 à F-10 | Précisions et corrections de texte, sans nouveau choix de fond | Rien de gros : je reviens au texte précédent |
| **F-5 (S-258)** | **Proposition** | L'ajustement figé créerait de l'argent à l'amélioration du déficit : à écarter seulement si tu préfères une autre règle |
| **F-6 (S-257)** | **Proposition** | Une seule valeur montrée : l'écran pourrait cacher l'écart |

## 7. Ce qui est ajouté aux documents

- **Scénarios** : S-232 réécrit (a à d) ; **S-255 à S-263** (neuf, chiffrés) ; renvois dans S-233, S-234, S-235. **34 scénarios nouveaux** au total (S-230 à S-263), catalogue de **130** scénarios.
- **Propriétés** : **P-18 à P-22** (22 au total).
- **Défauts volontaires** : **40 à 50** (50 au total).
- **Tests** : **385 à 570** (somme des lignes du plan).
- **Programme** : contradictions **C-8, C-9, C-10**, oubli **O-16**, section 9 quinquies.
- **D-C17 = A et D-C18 = B** : R-C15 (R24.4, R24.5), S-262 (somme gardée en euros), S-263 (proposition à la demande, en cours de période), défauts 49 et 50.
- **Les versions de 17 h 38 UTC et 18 h 34 UTC sont conservées** dans `versions-precedentes/`.

## 7 bis. D-C17 et D-C18, ce que j'ai écrit

- **D-C17 = A** : **tu fixes la somme à garder libre, en euros OU en pourcentage, sans valeur par défaut** ; tant que tu ne l'as pas fixée, **rien n'est proposé** depuis le reste libre.
- **D-C18 = B** : proposition **à la clôture** (une seule fois) **et à ta demande** en cours de période (un bouton) ; **jamais de lui-même** en cours de période ; **base toujours la part sûre**.
- **Précisions à valider** (elles n'étaient pas dans ton message) : un seul réglage actif (le nouveau remplace l'ancien, l'historique est conservé) ; pourcentage entier de 1 à 99 % ; montant en euros au centime, supérieur à zéro ; si la somme gardée atteint ou dépasse le reste libre sûr, le plafond est 0,00 € et **rien n'est proposé** ; plafond en pourcentage = reste libre sûr × (100 − part gardée) ÷ 100, arrondi à la baisse ; plafond en euros = reste libre sûr − somme gardée, jamais négatif.
- **S-262** : reste libre sûr 322,32 €, somme gardée 200,00 € en euros : plafond **122,32 €** (322,32 − 200,00) ; le projet A reçoit 200,00 € (épargne prévue) + 122,32 € = 322,32 €, soit **1 022,32 €** réservés, il manque 177,68 € ; **conservation 1 522,32 €**. Une somme gardée de 322,32 € ou plus donne un plafond de 0,00 € et aucune proposition ; 0,00 € ou 0 % est refusé.
- **S-263** : à la demande en cours de période (mois 2 de S-231, principal 622,32 € dont 300,00 € sûrs), 50 % gardés : la base est **300,00 €** (les 322,32 € propres non confirmés ne comptent pas), plafond **150,00 €** ; « il vous resterait » **472,32 €** ; puis 700,00 € hors budget : principal **− 227,68 €**, le déficit n'est pas masqué et l'affectation reste annulable. Sans confirmation (S-230) : base 0,00 €, « informations insuffisantes ».

## 8. Ce que je n'ai pas vérifié

- **Le moteur** : rien n'est programmé ; mes chiffres sont ceux d'un modèle jetable.
- **Les 129 Ko de règles V2.1 ligne par ligne** : j'ai relu les passages qui touchent le report, le déficit, les confirmations, les bornes et les déplacements.
- **Les textes d'écran** : étape 3, construits ensemble.
- **L'usage réel** : comment tu veux confirmer un mois dans l'application reste une inconnue de l'étape 3 (D-C2 en dépend).
- **Les performances** sur plusieurs années : mesure zéro au premier lot autorisé, seuils décidés par écrit avec toi.

## 9. Pour valider

☐ Le texte corrigé de **R-C3** (et S-232, mois 4).
☐ Les précisions de **R-C2, R-C4, R-C5, R-C6** et les points 1, 3 (hors écart positif), 4 et 5 de **R-C7**.
☐ **F-5 (S-258)** : oui / non / autre règle.
☐ **F-6 (S-257)** : oui / non.
☐ Les précisions de **D-C17** (section 7 bis).
☐ **Aucun lot n'est autorisé** : je ne programme rien tant que tu ne l'as pas écrit, lot par lot.
