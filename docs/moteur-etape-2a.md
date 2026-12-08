# Moteur financier — temps 2A (revenus, périodes, charges)

**Réalisé le 8 décembre 2026**, sur autorisation du propriétaire (« je valide les règles V2.1 et autorise uniquement le temps 2A : revenus, périodes et charges »). Règles : `docs/regles-financieres-v2-1.md` (R1, R2, R3 et les points qui s'y rattachent). Scénarios : `docs/scenarios-etape-2.md`.

## Ce que contient le temps 2A

| Sujet | Règle | Où |
|---|---|---|
| **Dates** du calendrier local (AAAA-MM-JJ), années bissextiles, jour 29/30/31 ramené au dernier jour du mois | R2.3 | `src/engine/dates.ts` |
| **Échéances** : une par date prévue, clé stable (règle + date nominale) ; fréquences mensuelle, bimestrielle, trimestrielle, semestrielle, annuelle, personnalisée (jours, semaines, mois), irrégulière ; mois concernés ; jour inconnu = 1er du mois « jour approximatif » ; règles datées (versions) ; début et dernière échéance (crédit qui se termine) | R1, R3, V2-3 | `src/engine/echeances.ts` |
| **Périodes** : mois civil, jour choisi, de paie à paie ; changement de type daté ; période ouverte ; aucun chevauchement ni trou ; **aucun plafond d'échéances** | R2, T1 | `src/engine/periodes.ts` |
| **Lignes** de revenus et de charges : prévue puis réelle sur la même ligne ; acompte et solde ; « c'est complet » ; « non versé » (zéro connu) ; montant inconnu (jamais zéro) ; filet de sécurité « non prévu » ; rentrées occasionnelles ; rattachement choisi à la période voisine ou à la date réelle | R1, R3.4, C1 | `src/engine/calcul.ts` |
| **Bilan d'une période** : revenus, charges, épargne prévue, reste libre « propre » (sans report), calcul partiel, ce qui manque, ce qui est estimé, zéros connus, équation de conservation | R3, R11 | `src/engine/calcul.ts` |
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
resultat.periodes[0].resteLibre; // centimes, ou null = calcul partiel (un montant est inconnu)
```

## Choix de réalisation à relire (ce que les règles ne disaient pas mot pour mot)

1. **« C'est complet »** est un fait que l'utilisateur déclare (`complete`). Sans lui, une ligne reçue en plusieurs fois compte le plus grand du prévu et du déjà reçu (R1.6). Une ligne dont la somme reçue atteint le prévu est « reçue ». Une confirmation faite d'un coup (« reçu 1 874,50 € ») doit donc aussi poser « complet ».
2. **Date de décision d'un changement de type de période** (`dateDecision`, facultative, par défaut la date d'effet). C'est ce qui permet CP-03 : décidé en mars avec effet au 1er avril, la période « jour choisi 26 » en cours est **prolongée** jusqu'au 1er avril (34 jours). Un effet exactement au début de la période en cours la remplace ; un effet dans une période déjà terminée est **refusé** (R2.9 : les périodes terminées gardent leurs bornes).
3. **Paie à paie** : la période commence à la **première** réception de l'échéance du revenu principal. Ce revenu appartient à la période **qu'il ouvre** ; tant qu'il n'est pas reçu, il n'est compté dans aucune période. La période ouverte a pour fin prévue la même durée que la précédente (à défaut, un mois de calendrier) ; si la paie est en retard, elle reste ouverte jusqu'à aujourd'hui. **Les périodes suivantes ne sont pas prévues.**
4. **A3 aussi pour une période dont les bornes ont été changées** : CP-03 dit « 34 jours, signalée » alors que 34 jours est sous le seuil de 45 ; le moteur signale donc toute période prolongée ou raccourcie par un changement de type.
5. **Budgets réservés** : en attendant le temps 2B, l'appelant donne la somme des dotations de la période (`budgetsReserves`). Le reste libre « propre » vaut revenus − charges − épargne prévue − budgets réservés.
6. **Calcul partiel sans borne** : dès qu'un montant est inconnu, `resteLibre` vaut `null` et `sousTotalConnu` donne le calcul avec les seuls montants connus (jamais à présenter comme le reste libre). Les bornes « au plus / au moins » exigent des conditions (dépenses à jour…) qui viennent au temps 2C.
7. **Un versement n'est jamais perdu** : sans échéance, ou avec une échéance introuvable, il devient une ligne « non prévu » (et le dernier cas est signalé) ; hors de toute période calculée, il est rendu à part dans `versementsHorsPeriodes`.
8. **Rien n'est préparé avant le début du suivi** (R2.7) : les échéances antérieures ne sont pas générées. Les versements réels antérieurs restent comptés (ce sont des faits, pas des préparations).
9. **A4** : une ligne par revenu ou charge attendu et en retard ; l'écran pourra les regrouper. Sans date du jour, aucun avertissement de retard.
10. **Clé d'échéance = règle + date nominale** : si l'utilisateur précise plus tard un « jour approximatif », la clé change ; l'écran de l'étape 3 devra **rattacher à nouveau** les versements déjà enregistrés (sinon ils deviennent « non prévus », avec une anomalie, mais sans rien perdre).
11. **Montants** : toujours des centimes entiers, jamais négatifs (un remboursement n'est pas un revenu négatif) ; un versement est toujours positif, le sens vient de la nature de la ligne.

## Les tests (conservés dans le dépôt, critère C5)

`tests/unit/moteur/` : **131 tests**, dont :
- les scénarios de l'étape 0 pour 2A (S-20 à S-33), les nouveaux (S-200 à S-202, S-210) et les cas particuliers CP-01 à CP-06, CP-16 et CP-18, avec les chiffres des documents ;
- le **balayage des 961 combinaisons** (jour de période × jour d'échéance, 2027 à 2030) : **46 128 périodes, 46 054 à une échéance, 37 à zéro, 37 à deux, jamais plus de deux** ; 955 combinaisons toujours à une ; les six autres sont celles du document ; **période très longue sans plafond** (47, 84 et 120 jours) ;
- **20 000 situations tirées au hasard** (graine fixe) à chaque exécution : aucun centime perdu, aucun versement perdu ni doublé, aucune échéance perdue, équation de conservation exacte, aucun inconnu compté zéro (un million : `KOMBIEN_CAS_ALEATOIRES=1000000 npm test -- proprietes`) ;
- **ordre de saisie indifférent**, **recalcul identique**, copie JSON identique ;
- **le profil ne change jamais un calcul** (1 080 combinaisons, S-206) ;
- **19 défauts volontaires** (échéance oubliée, double comptage, centime perdu, inconnu compté zéro, chevauchement, plafond à deux, jour 31 qui déborde, 2100 bissextile, classement par date réelle…) **tous détectés** : les tests savent échouer ;
- les **garde-fous** : moteur pur, sans âge ni profil, non branché sur l'application.

## Ce qui n'est pas prouvé

- Les règles sont celles des documents validés : les tests prouvent que le code les applique, pas qu'elles correspondent à toutes les vies réelles.
- Aucun écran n'utilise le moteur : rien n'a été essayé sur téléphone ou ordinateur pour ce temps.
- Les temps 2B et 2C (dépenses, budgets, report, provisions, fiabilité, bilans) ne sont pas programmés.
