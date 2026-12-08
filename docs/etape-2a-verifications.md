# Temps 2A — résultats des quatre vérifications demandées le 8 décembre 2026

Tu as demandé, avant la validation définitive du temps 2A, de vérifier quatre points. Ce document donne **ce qui a été trouvé, ce qui a été changé, les preuves et les décisions à prendre**. Rien n'est fusionné. Les règles validées (`docs/regles-financieres-v2-1.md`, `docs/scenarios-etape-2.md`) **n'ont pas été modifiées** : tout ce qui touche aux règles est écrit ici comme **proposition à valider**.

## En un coup d'œil

| # | Demande | Ce que j'ai trouvé | Ce qui est fait |
|---|---|---|---|
| 1 | Prévisions pour les prochaines périodes, même avec des dates de paie variables, sans inventer de revenus | **De paie à paie, le moteur s'arrêtait à la période ouverte** : aucune prévision au-delà. (Mois civil et jour choisi : déjà possible.) | Option `avecPrevisions` : périodes **prévisionnelles** bornées par les dates habituelles du revenu principal, jamais enregistrées, recalculées à chaque réception. Aucun revenu inventé. |
| 2 | Sécuriser le changement de date d'une échéance et le rattachement des versements existants, sans dépendre de l'écran | **Faille réelle** : après un changement de date, un versement déjà rattaché devenait « non prévu » **et** la nouvelle échéance restait « attendue » : le même loyer était compté **deux fois, sans alerte**. Le résultat d'une période dépendait aussi de la durée demandée. | Le moteur **détecte** le risque (période « à vérifier », aucun reste libre), **propose** le rattachement sans jamais le faire seul, permet de **déplacer une seule échéance sans changer sa clé**, et donne le **même résultat quelle que soit la durée**. |
| 3 | Réserves pour toutes les fréquences pertinentes | La règle R8 est écrite **pour les seules charges annuelles**. Le moteur 2A sait déjà générer les échéances de **toutes** les fréquences. | Tests pour **8 fréquences** (bimestrielle à « tous les 18 mois », dates saisies une à une). **Règle R8 étendue proposée** ci-dessous. Le calcul des réserves reste au temps 2C. |
| 4 | Une liste incomplète ne donne jamais un reste libre « complet et fiable » | **Faille réelle** : le moteur donnait un reste libre chiffré même avec une liste vide ou non terminée. La règle R19.3 (validée) dit pourtant « par défaut, une catégorie est à compléter ». | Les quatre catégories (revenus, charges, épargne, budgets) ont chacune un état de complétude, **« à compléter » par défaut**. Tant qu'une n'est pas déclarée complète : **aucun reste libre**, fiabilité « insuffisant ». |

## Point 4 — Une liste incomplète ne donne plus jamais de reste libre

- Nouveau fait `completude` : pour chaque catégorie, `complete` (« c'est tout » ou « aucun »), `a-completer`, `je-ne-sais-pas`, `prefere-ne-pas-repondre` ou `plus-tard`. **Absent = « à compléter ».** Seul `complete` rend la catégorie complète (R19.3).
- Une catégorie non complète est un **manque** : `resteLibre` vaut `null`, `calculPartiel` est vrai, `categoriesACompleter` la nomme, `fiabilite` vaut `insuffisant`. `sousTotalConnu` reste donné (les faits connus : il ne faut l'afficher qu'avec « il manque… », jamais comme un reste libre).
- Même avec **tout complet et tout confirmé**, `fiabilite` vaut `probable` et **jamais `certain`** au temps 2A : « certain » exige que les dépenses soient à jour (R19.2, temps 2B et 2C).
- Exemples vérifiés par les tests : un couple dont on n'a saisi qu'un salaire (« c'est tout » pas dit) → aucun reste libre, sous-total −50,00 € ; une base vide **sans** déclaration → aucun reste libre ; une base vide déclarée « aucun » partout → zéro connu (reste libre 0,00 €) ; déclarer les catégories une à une → aucun reste libre avant la quatrième, puis 322,32 € **sans rien ressaisir**.
- **Contrôles de cohérence ajoutés** (R19.8, « à vérifier » = aucun reste libre) : K1 (les totaux sont la somme des lignes), K4 (périodes qui se chevauchent ou trou), K10 (dernière échéance avant le début d'une règle : la règle ne produirait rien).
- **Limite assumée** : la complétude n'est **pas datée** (elle vaut pour toutes les périodes). Une complétude « à la date du … » est une évolution possible (décision D-A6).
- Pour les budgets, jusqu'au temps 2B, c'est l'appelant qui déclare leur état (`budgets`) en même temps qu'il donne `budgetsReserves`.

## Point 2 — Changer une date sans compter deux fois le même argent

**Ce qui se passait** (exemple vérifié : loyer 1 100,00 € le 5, payé en janvier et février, puis la date de la règle passe au 10) : les deux versements perdaient leur échéance, devenaient « non prévus », et les loyers du 10 restaient « attendus » : **2 200,00 € de loyer en janvier**, sans aucun avertissement.

**Ce qui est fait dans le moteur** (pas seulement dans l'écran) :

1. **Détection (K12, proposée)** : un versement ou une précision rattaché à une échéance qui n'existe plus, alors qu'une échéance **voisine de la même règle reste libre**, rend les périodes concernées « **à vérifier** » : aucun reste libre, fiabilité « insuffisant », message en français. Sans voisine libre (règle terminée et payée, règle supprimée), il n'y a **pas de fausse alerte** : le versement reste compté une fois, « non prévu », avec son anomalie.
2. **Proposition** : `resultat.rapprochements` donne, pour chaque élément orphelin, les échéances voisines possibles (écart avec l'ancienne date et avec la date du paiement). Une **suggestion** n'est donnée que s'il n'y a **aucune hésitation** (un seul candidat, ou un candidat nettement plus proche de l'ancienne date **et** de la date réelle). Exemple : « jour approximatif » précisé du 1er au 17 mars : le paiement du 17 mars hésite entre le 17 février (12 jours de l'ancienne date) et le 17 mars (le jour du paiement) → **aucune suggestion**, c'est à l'utilisateur de choisir.
3. **Application** : `appliquerRapprochements(faits, choix)` rend de **nouveaux** faits (les faits reçus ne sont jamais modifiés). Le versement garde sa date et son montant, seule sa clé change. « C'est complet » **suit son versement** (sinon la ligne compterait le prévu au lieu de la somme réellement payée). Le choix `null` **détache** un versement (« non prévu », avec sa nature) : un choix visible, jamais automatique.
4. **Déplacer UNE échéance** : une précision `dateNominale` (« cette fois, le loyer tombe le 2 février ») change la période et la date affichée **sans changer la clé** : les versements restent rattachés, le jour n'est plus « approximatif ». C'est le bon geste pour un décalage ponctuel ; modifier la règle sert aux changements durables.
5. **Même résultat quelle que soit la durée** : les échéances sont générées sur **400 jours de marge** au-delà du dernier jour demandé, et le moteur connaît toujours la période qui suit (sans l'afficher). Avant, une échéance payée d'avance ou rattachée à « la période suivante » en bord de durée n'était pas rangée au même endroit selon la durée demandée.
6. Une échéance **déplacée avant le début du suivi** n'est pas préparée (R2.7) : anomalie visible, versement conservé à part, jamais perdu en silence.

**Limites** :
- Le moteur **ne rattache jamais tout seul** (P8). Il propose.
- Rayon des voisines : **45 jours** au moins, ou la moitié de l'écart entre les deux voisines (une charge annuelle déplacée de 2 mois est détectée ; une règle mensuelle déplacée de plus de 45 jours ne l'est pas : le versement reste alors compté « non prévu » avec son anomalie `echeance-introuvable`, comme avant). Seuil provisoire (D-A4).
- Un versement **sans** échéance (filet de sécurité C1) et une échéance attendue peuvent coexister : le moteur ne peut pas deviner qu'ils sont liés. **À la saisie d'un paiement, l'écran devra proposer le rattachement** (étape 3).

## Point 1 — Prévoir les périodes suivantes en paie à paie

- **Avant** : de paie à paie, la période en cours est « ouverte » (sa fin dépend du prochain salaire) et le moteur s'arrêtait là.
- **Maintenant** : `calculerBilans(faits, { jusquau, avecPrevisions: true })` ajoute des périodes **prévisionnelles** (`previsionnelle: true`, `finPrevue: true`) :
  - la première commence à la **fin prévue de la période ouverte** (R2.4, inchangée) ;
  - chacune est **ouverte par une échéance déclarée du revenu principal encore attendue** (`ouvertePar`) et se termine à la **date habituelle de l'échéance suivante** (jamais moins d'un jour) ;
  - **aucun revenu n'est inventé** : une période prévisionnelle ne contient que l'échéance déclarée qui l'ouvre (attendue, jamais reçue, au montant de la règle, « estimé » si la règle est approximative). Montant **inconnu** → calcul partiel, jamais zéro. Règle **terminée** ou sans date saisie → **aucune période** (`horizonCouvert: false`). Salaire « non versé » → il n'ouvre pas de période. Un salaire en retard de plusieurs mois n'invente pas de périodes d'un jour ;
  - **dates de paie variables** : les bornes viennent de la date habituelle ; quand le salaire arrive à une autre date, les bornes se **recalculent** et le salaire n'est **jamais compté deux fois** (test : attendu le 26 avril, reçu le 30) ;
  - les périodes prévisionnelles **ne sont jamais enregistrées** ; reste libre « probable » au mieux ; pas d'avertissement A6 (bornes provisoires).
- **Sans l'option**, le comportement d'origine est conservé et `horizonCouvert: false` dit que la période ouverte n'a pas de suite prévue.
- Mois civil et jour choisi : les périodes de calendrier existent déjà jusqu'au dernier jour demandé, quelles que soient les dates de réception (testé avec des réceptions à des dates différentes chaque mois).

## Point 3 — Réserves : toutes les fréquences pertinentes

**Ce qui est prouvé au temps 2A** (`tests/unit/moteur/reserves-frequences.test.ts`) : pour la bimestrielle, la trimestrielle, la semestrielle, l'annuelle, « tous les 4 mois », « tous les 18 mois », « tous les 45 jours », « toutes les 6 semaines », pour les dates saisies une à une (avec montants différents ou inconnus), pour un changement de montant en cours d'année, pour une échéance de fin de mois (31 août → 28 ou 29 février, sans dérive) et pour les « mois concernés » : le moteur donne **la date de chaque échéance, son montant (connu, estimé ou inconnu), la période qui la contient et donc le nombre de périodes entre deux échéances** : tout ce dont une réserve a besoin. Aucune échéance perdue ni doublée (36 mois, puis 120 mois). Un montant inconnu n'est jamais zéro (seule la période de l'échéance est partielle). Les périodes sans la charge sont normales et jamais signalées.

**Proposition de règle étendue « R8 généralisée »** (à valider ; R8 d'origine inchangée tant que tu n'as pas répondu) :

1. **Quelles charges** : toute règle de charge ou de crédit dont l'**écart habituel entre deux échéances est d'au moins deux périodes** : bimestrielle, trimestrielle, semestrielle, annuelle, « tous les N mois » (N ≥ 2), dates saisies une à une, charges à « mois concernés » (taxe en octobre et novembre). Une charge mensuelle n'a jamais de réserve (chaque période a la sienne). Les cadences courtes (« tous les 45 jours », « toutes les 6 semaines ») ne sont **pas proposées** par défaut, mais l'utilisateur peut les choisir.
2. **Toujours un choix de l'utilisateur**, jamais automatique, comme R8.
3. **Dotation** = montant de la prochaine échéance ÷ nombre de périodes restantes jusqu'à sa date, **au centime, au plus grand reste** (comme R8.7).
4. **Montant inconnu** : aucune dotation calculée, « montant à compléter », jamais 0. **Montant estimé** : dotation estimée, marquée comme telle. **Date saisie sans montant** : aucune dotation pour cette date.
5. **Insuffisance** (P1, A7) : même traitement que pour une facture annuelle (écart annoncé, compté comme dépassement prévu dans la période de l'échéance, suggestion en trois chiffres).
6. **Changement de montant ou de date de la règle** : la dotation est recalculée pour les périodes restantes ; les dotations déjà passées ne sont jamais modifiées.

**Cas particuliers proposés** (vérifiables au centime ; **pas de nouveau scénario** : le catalogue reste à 85) :

| Cas | Situation | Résultat attendu |
|---|---|---|
| CP-19 | Charge trimestrielle de 100,00 € | Trois dotations : **33,34 / 33,33 / 33,33** (au plus grand reste) |
| CP-20 | Charge bimestrielle de 90,00 € | **45,00 €** de dotation chaque période |
| CP-21 | Charge semestrielle de 600,00 € | **100,00 €** de dotation chaque période |
| CP-22 | Dates saisies : 12 mars (180,00 €) et 20 septembre (450,00 €) | Dotations jusqu'à chaque date ; la date sans montant n'a aucune dotation |
| CP-23 | Charge annuelle de montant inconnu | Aucune dotation, « à compléter », jamais 0 |
| CP-24 | « Tous les 18 mois » de 900,00 € | **50,00 €** par période pendant 18 périodes |

## Preuves

- **431 tests unitaires** au premier rendu des vérifications (197 anciens conservés + **234 pour le moteur**, dont 103 nouveaux) ; **485** après les corrections du 8 décembre (`docs/etape-2a-corrections.md`) ; contrôle des données personnelles, types et tests : `npm run verifier` vert.
- **Un million de situations tirées au hasard** : réussi, avec les nouveaux chemins (prévisions, éléments orphelins, échéances déplacées, listes incomplètes). 20 000 à chaque exécution normale.
- **Même résultat quelle que soit la durée** : 600 situations (plus de 800 périodes communes comparées). **Appliquer les suggestions** : plus de 30 situations avec éléments orphelins, aucune ne compte deux fois.
- **30 défauts volontaires détectés** (19 d'avant + 11 nouveaux : reste libre malgré une liste incomplète, résultat « probable » malgré un manque, double comptage non signalé, revenu inventé, prévision sans période ouverte, etc.) : les tests savent échouer.
- Les 197 tests existants, les anciennes sauvegardes et les protections n'ont pas été touchés. Le moteur reste **pur** et **non branché** sur l'application.

## Décisions D-A1 à D-A7 — **validées par le propriétaire le 8 décembre 2026** (11 h 09 UTC), avec les corrections de `docs/etape-2a-corrections.md`

La colonne « Recommandation » est celle qui a été validée. **D-A4** : le rayon de 45 jours reste le seuil de **suggestion** ; au-delà, une échéance libre est quand même **proposée** (jamais suggérée). **D-A6** : la complétude non datée reste acceptée, une complétude **datée** est maintenant possible. **D-A5** : R8 généralisée validée, à écrire au temps 2C (voir `docs/etape-2-regles-a-venir.md`).

| # | Question | Recommandation |
|---|---|---|
| **D-A1** | Début de la première période prévisionnelle : la **fin prévue de la période ouverte** (R2.4) ou la date habituelle du salaire ? | **Fin prévue** (R2.4 déjà validée) ; les suivantes suivent les dates habituelles |
| **D-A2** | Prévisions de paie à paie : **option demandée par l'écran** ou toujours actives ? | **Option** (rien ne change par surprise) |
| **D-A3** | K12 (versement orphelin avec échéance voisine libre) : **aucun reste libre** tant que ce n'est pas traité ? | **Oui** : « à vérifier », comme les autres incohérences de R19.8 |
| **D-A4** | Rayon de recherche des échéances voisines : **45 jours** (ou la moitié de l'écart) | Garder, seuil provisoire comme A3 |
| **D-A5** | R8 généralisée (6 points ci-dessus) et CP-19 à CP-24 | **Valider**, calcul au temps 2C |
| **D-A6** | Complétude **non datée** (valable pour toutes les périodes) | Garder pour le temps 2A ; une complétude datée pourra venir avec l'écran |
| **D-A7** | Première période d'un suivi commencé en cours de période : garder son reste libre avec la mention « suivi commencé le… » (R2.7) | **Garder avec la mention** ; l'écran ne la présente pas comme un reste libre complet |

## Ce qui n'est pas fait (et n'est pas demandé)

Temps 2B (budgets, dépenses, remboursements) et 2C (report, **calcul des réserves**, épargne, bilans, fiabilité « certain », bornes) ; écrans de rattachement ; laboratoire OCR ; questionnaire de l'étape 3 (aucun développement).
