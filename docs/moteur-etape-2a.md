# Moteur financier — temps 2A (revenus, périodes, charges)

**Réalisé le 8 décembre 2026**, sur autorisation du propriétaire (« je valide les règles V2.1 et autorise uniquement le temps 2A : revenus, périodes et charges »). Règles : `docs/regles-financieres-v2-1.md` (R1, R2, R3 et les points qui s'y rattachent). Scénarios : `docs/scenarios-etape-2.md`.

**Complété le 8 décembre 2026 (10 h 25 environ, heure de Paris) après les quatre vérifications demandées par le propriétaire** : listes incomplètes, changement de date et versements existants, prévisions de paie à paie, réserves par fréquence. Résultats, preuves et décisions à valider : **`docs/etape-2a-verifications.md`**. Les choix 3, 6, 7 et 10 ci-dessous ont été mis à jour en conséquence.

## Ce que contient le temps 2A

| Sujet | Règle | Où |
|---|---|---|
| **Dates** du calendrier local (AAAA-MM-JJ), années bissextiles, jour 29/30/31 ramené au dernier jour du mois | R2.3 | `src/engine/dates.ts` |
| **Échéances** : une par date prévue, clé stable (règle + date nominale) ; fréquences mensuelle, bimestrielle, trimestrielle, semestrielle, annuelle, personnalisée (jours, semaines, mois), irrégulière ; mois concernés ; jour inconnu = 1er du mois « jour approximatif » ; règles datées (versions) ; début et dernière échéance (crédit qui se termine) | R1, R3, V2-3 | `src/engine/echeances.ts` |
| **Périodes** : mois civil, jour choisi, de paie à paie ; changement de type daté ; période ouverte ; aucun chevauchement ni trou ; **aucun plafond d'échéances** | R2, T1 | `src/engine/periodes.ts` |
| **Lignes** de revenus et de charges : prévue puis réelle sur la même ligne ; acompte et solde ; « c'est complet » ; « non versé » (zéro connu) ; montant inconnu (jamais zéro) ; filet de sécurité « non prévu » ; rentrées occasionnelles ; rattachement choisi à la période voisine ou à la date réelle | R1, R3.4, C1 | `src/engine/calcul.ts` |
| **Bilan d'une période** : revenus, charges, épargne prévue, reste libre « propre » (sans report), calcul partiel, ce qui manque, ce qui est estimé, zéros connus, équation de conservation | R3, R11 | `src/engine/calcul.ts` |
| **Complétude des catégories** (revenus, charges, épargne, budgets) : « à compléter » par défaut ; tant qu'une n'est pas déclarée complète, **aucun reste libre** ; fiabilité « insuffisant » ou « probable » (jamais « certain » au temps 2A) | R19.3 | `src/engine/calcul.ts` |
| **Contrôles de cohérence** « à vérifier » : K1 (totaux), K4 (périodes), K10 (règle impossible), **K12 (proposée)** : versement orphelin avec échéance voisine libre | R19.8 | `src/engine/calcul.ts` |
| **Changement de date et rattachements** : propositions (`rapprochements`), application sans jamais rattacher seul (`appliquerRapprochements`), déplacement d'**une** échéance sans changer sa clé, même résultat quelle que soit la durée | R1, R19.8 | `src/engine/calcul.ts` |
| **Prévisions de paie à paie** (option `avecPrevisions`) : périodes prévisionnelles, jamais enregistrées, aucun revenu inventé | R2.4 | `src/engine/periodes.ts`, `calcul.ts` |
| **Avertissements** A3 (période inhabituelle), A4 (attendu en retard), A5 (date du jour), A6 (zéro ou deux échéances mensuelles) | R2, R19 | `src/engine/calcul.ts` |

Le moteur est **pur** : aucun écran, aucun stockage, aucune horloge (la date du jour est un paramètre), aucun hasard. Le résultat est le même quel que soit l'ordre de saisie et se sérialise en JSON.

## Ce que le temps 2A ne contient PAS

Budgets, dépenses, déplacements d'argent, remboursements, bons d'achat (**temps 2B**) ; report, déficit, provisions, épargne réelle, bilans de période et annuel, mois d'observation, fiabilité « certain / probable / insuffisant » et bornes « au plus / au moins » (**temps 2C**) ; scanner et laboratoire OCR ; questionnaire de l'étape 3 ; tout écran. **Le moteur n'est pas branché sur l'application** : aucune table, aucune sauvegarde, aucun écran n'a changé (un test le vérifie). Les sauvegardes `.kombien` existantes se restaurent comme avant.

## Comment l'utiliser (pour la suite)

```ts
import { calculerBilans } from '../engine';

const resultat = calculerBilans(
  { debutSuivi, reglagesPeriode, regles, statuts, versements, rentreesOccasionnelles },
  { jusquau: '2027-12-31', aujourdhui: '2027-06-15', budgetsReserves: 91000 },
);
resultat.periodes[0].resteLibre; // centimes, ou null = calcul partiel (un montant est inconnu, une liste n'est pas « complète », ou une incohérence)
// Sans `completude: { revenus: 'complete', charges: 'complete', epargne: 'complete', budgets: 'complete' }` (« c'est tout », « aucun »),
// il n'y a JAMAIS de reste libre : l'application ne suppose pas qu'une liste est finie (R19.3).
```

## Choix de réalisation à relire (ce que les règles ne disaient pas mot pour mot)

1. **« C'est complet »** est un fait que l'utilisateur déclare (`complete`). Sans lui, une ligne reçue en plusieurs fois compte le plus grand du prévu et du déjà reçu (R1.6). Une ligne dont la somme reçue atteint le prévu est « reçue ». Une confirmation faite d'un coup (« reçu 1 874,50 € ») doit donc aussi poser « complet ».
2. **Date de décision d'un changement de type de période** (`dateDecision`, facultative, par défaut la date d'effet). C'est ce qui permet CP-03 : décidé en mars avec effet au 1er avril, la période « jour choisi 26 » en cours est **prolongée** jusqu'au 1er avril (34 jours). Un effet exactement au début de la période en cours la remplace ; un effet dans une période déjà terminée est **refusé** (R2.9 : les périodes terminées gardent leurs bornes).
3. **Paie à paie** : la période commence à la **première** réception de l'échéance du revenu principal. Ce revenu appartient à la période **qu'il ouvre** ; tant qu'il n'est pas reçu, il n'est compté dans aucune période (sauf prévision). La période ouverte a pour fin prévue la même durée que la précédente (à défaut, un mois de calendrier) ; si la paie est en retard, elle reste ouverte jusqu'à aujourd'hui. **Les périodes suivantes ne sont calculées que si l'écran le demande** (`avecPrevisions`) : elles sont alors PRÉVISIONNELLES, bornées par les dates habituelles du revenu principal, jamais enregistrées (voir `docs/etape-2a-verifications.md`).
4. **A3 aussi pour une période dont les bornes ont été changées** : CP-03 dit « 34 jours, signalée » alors que 34 jours est sous le seuil de 45 ; le moteur signale donc toute période prolongée ou raccourcie par un changement de type.
5. **Budgets réservés** : en attendant le temps 2B, l'appelant donne la somme des dotations de la période (`budgetsReserves`). Le reste libre « propre » vaut revenus − charges − épargne prévue − budgets réservés.
6. **Calcul partiel sans borne** : dès qu'un montant est inconnu **ou qu'une catégorie n'est pas déclarée complète**, `resteLibre` vaut `null` et `sousTotalConnu` donne le calcul avec les seuls montants connus (jamais à présenter comme le reste libre). Les bornes « au plus / au moins » exigent des conditions (dépenses à jour…) qui viennent au temps 2C. **La fiabilité est « insuffisant » ou « probable », jamais « certain »** au temps 2A.
7. **Un versement n'est jamais perdu** : sans échéance, ou avec une échéance introuvable, il devient une ligne « non prévu » (et le dernier cas est signalé) ; hors de toute période calculée, il est rendu à part dans `versementsHorsPeriodes`. **Si une échéance voisine de la même règle reste libre, le même argent risque d'être compté deux fois : les périodes sont « à vérifier » (K12) et le moteur propose le rattachement.**
8. **Rien n'est préparé avant le début du suivi** (R2.7) : les échéances antérieures ne sont pas générées. Les versements réels antérieurs restent comptés (ce sont des faits, pas des préparations).
9. **A4** : une ligne par revenu ou charge attendu et en retard ; l'écran pourra les regrouper. Sans date du jour, aucun avertissement de retard.
10. **Clé d'échéance = règle + date nominale** : si la date d'une règle change (ou si un « jour approximatif » est précisé), la clé change. **Le moteur détecte et propose le rattachement** (`rapprochements`, `appliquerRapprochements`) et permet de **déplacer une seule échéance sans changer sa clé** (précision `dateNominale`) : la sécurité ne repose plus uniquement sur l'écran de l'étape 3.
11. **Montants** : toujours des centimes entiers, jamais négatifs (un remboursement n'est pas un revenu négatif) ; un versement est toujours positif, le sens vient de la nature de la ligne.

## Les tests (conservés dans le dépôt, critère C5)

`tests/unit/moteur/` : **288 tests** (131 du premier rendu + 103 des quatre vérifications + 54 des corrections du 8 décembre : `saisies-sans-rattachement.test.ts` (18), `rattachement-incertain.test.ts` (4), `completude-datee.test.ts` (13), foyer dans `previsions.test.ts`, défauts volontaires et propriétés), dont :
- les scénarios de l'étape 0 pour 2A (S-20 à S-33), les nouveaux (S-200 à S-202, S-210) et les cas particuliers CP-01 à CP-06, CP-16 et CP-18, avec les chiffres des documents ;
- le **balayage des 961 combinaisons** (jour de période × jour d'échéance, 2027 à 2030) : **46 128 périodes, 46 054 à une échéance, 37 à zéro, 37 à deux, jamais plus de deux** ; 955 combinaisons toujours à une ; les six autres sont celles du document ; **période très longue sans plafond** (47, 84 et 120 jours) ;
- **20 000 situations tirées au hasard** (graine fixe) à chaque exécution : aucun centime perdu, aucun versement perdu ni doublé, aucune échéance perdue, équation de conservation exacte, aucun inconnu compté zéro, prévisions, éléments orphelins, échéances déplacées et listes incomplètes tirés (un million : `KOMBIEN_CAS_ALEATOIRES=1000000 npm test -- proprietes`, réussi le 8 décembre 2026) ;
- **vérifications du 8 décembre** : `completude.test.ts` (30), `dates-et-rattachements.test.ts` (20), `previsions.test.ts` (17), `reserves-frequences.test.ts` (22) ; même résultat quelle que soit la durée (600 situations) ; appliquer les suggestions de rattachement ne crée jamais de double comptage ;
- **ordre de saisie indifférent**, **recalcul identique**, copie JSON identique ;
- **le profil ne change jamais un calcul** (1 080 combinaisons, S-206) ;
- **42 défauts volontaires** (échéance oubliée, double comptage, centime perdu, inconnu compté zéro, chevauchement, plafond à deux, jour 31 qui déborde, 2100 bissextile, classement par date réelle, reste libre malgré une liste incomplète, versement orphelin non signalé, revenu inventé en prévision…) **tous détectés** : les tests savent échouer ;
- les **garde-fous** : moteur pur, sans âge ni profil, non branché sur l'application.

## Ce qui n'est pas prouvé

- Les règles sont celles des documents validés : les tests prouvent que le code les applique, pas qu'elles correspondent à toutes les vies réelles.
- Aucun écran n'utilise le moteur : rien n'a été essayé sur téléphone ou ordinateur pour ce temps.
- Les temps 2B et 2C (dépenses, budgets, report, **calcul des réserves**, fiabilité « certain », bilans) ne sont pas programmés.
- Le rattachement des versements orphelins est **proposé**, jamais fait tout seul : aucun écran ne le présente encore. La complétude peut être non datée (acceptée provisoirement) ou datée (anciens bilans préservés). Une saisie sans échéance qui ressemble à une échéance libre est **détectée** (K13) et proposée au rapprochement ; les **seuils** (45 jours, 15 %, 40 %, 5 %, 15 jours) sont provisoires. L'écran devra aussi proposer le rattachement à la saisie.
