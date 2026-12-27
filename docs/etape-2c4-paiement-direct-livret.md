# Lot 2C-4 — facture payée directement depuis un livret, sans double comptage (candidat V1.86)

**Statut : proposition de correctif, NON fusionnée, rien publié.** Travail fait sur une copie isolée du candidat V1.86 (323 fichiers, vérifiés par
`SHA256SUMS`). Aucune donnée réelle : tous les montants sont inventés. Aucun ancien test, aucun fichier de références
(`non-regression-references.json`, SHA-256 `31cc50ec…3b30b` inchangé) et aucune règle financière validée n'ont été modifiés.

Ce document remplace la version du premier envoi (candidat 871ec14). Les corrections E1 (localisation des provisions sur un livret), M5 (cumul
initial) et les règles d'annulation de V1.86 sont **conservées telles quelles** : le correctif ne s'y ajoute que lorsque le nouveau fait existe.

## Problème

Une facture déjà provisionnée est payée directement depuis le livret. Sans geste dédié, le seul contournement (un apport livret → reste libre ou →
budget) compte la facture deux fois : une fois par la provision, une fois par l'apport (+600,00 € fantômes sur l'exemple de 600,00 € démontré au premier
envoi). Depuis E1, une seconde difficulté s'ajoute : si la réserve de la provision est **déjà localisée** sur ce livret, le paiement direct doit consommer
cette localisation, pas une autre, et jamais deux fois.

## Modèle retenu

1. **Un seul paiement.** La facture est déjà saisie comme versement de la charge. Il consomme la provision **une fois** (R8.4, S-60) ou, sans provision,
   compte comme charge **une fois** (S-33). Le fait « payé depuis l'épargne » **ne change aucun montant du budget**.
2. **Fait explicite** : `FaitsEpargne.paiementsDepuisEpargne: { id, versementId, compteId }[]` (facultatif, distinct de `Versement.compteEpargneId`).
   Le compte débité n'est jamais deviné.
3. **Réalité du paiement = état D-C29 du versement** (`preparerEtatsVersements`) : un paiement futur, annulé (jamais saisi) ou anticipé non confirmé ne
   consomme rien. Il est listé `non-realise`.
4. **Consommation de provenance (E1)** : pour un paiement réalisé, le budget est celui de la provision liée à l'échéance payée. Si le montant est ≤ part
   localisée de ce budget sur le compte débité, la localisation diminue du montant payé (origines les plus anciennes d'abord, comme un retour lié). Le
   résultat budgétaire est alors **identique** à « retour lié de la réserve puis paiement depuis le compte courant », sans apport ni revenu.
5. **Gardes (jamais de chiffre fiable inventé)** : `paiement-depasse-localisation` (paiement > part localisée de CETTE provision, ou du compte débité),
   `ordre-paiement-meme-jour` (même jour qu'une localisation, un retour ou un autre paiement de la même réserve), `paiement-direct-a-verifier` (fait
   introuvable, incompatible ou dupliqué), `origine-localisee-consommee-a-ventiler` (compte débité différent de celui de la réserve), `sortie-non-ventilee`
   (sortie du livret non expliquée avant le paiement).
6. **R7.7 inchangé** : un paiement direct n'est ni un apport libre ni une économie négative. `economiesPeriode` n'est pas réduite ; l'indicateur séparé
   `situationEpargne.paiementsDirectsPeriode` n'apparaît que s'il y a au moins un fait.

Sortie additive : `paiementsDirects?: PaiementLocalise[]` (`mouvementId, versementId, budgetId|null, compteId|null, date, montant,
etat:'ventile'|'non-realise', localise, ordinaire|null`), présent seulement si un fait existe.

## Fichiers (additif : sans le nouveau fait, résultats strictement identiques)

Modifiés (8) : `epargne-types.ts`, `epargne.ts`, `epargne-controle-stock.ts`, `epargne-integration.ts`, `fiabilite.ts` (`preparerEtatsVersements`),
`provisions-mise-de-cote.ts` (lecture S-213 via `paiementIds` ; motifs `paiement-introuvable|reutilise|incompatible|non-cite` ajoutés à `historique-incomplet` de M5),
`provisions-localisation.ts` (E1), `index.ts` (export `PaiementLocalise`). Nouveau : `epargne-paiements-directs.ts`.
Tests nouveaux (78) : `paiement-direct-livret.test.ts` (30), `paiement-direct-livret-proprietes.test.ts` (3), `paiement-direct-localisation.test.ts` (20),
`paiement-direct-localisation-proprietes.test.ts` (2), `paiement-direct-lecture-s213.test.ts` (20), `paiement-direct-lecture-s213-proprietes.test.ts` (3),
aide `aides-paiement-direct.ts`.

## Cas vérifiés (attendus tirés des règles, pas d'une sortie du moteur)

| Cas | Attendu indépendant | Test |
|---|---|---|
| 280 € localisés, facture 280 € payée du livret | une consommation ; stock −280 ; localisation épuisée ; libre = témoin ; apports 0 | R1 |
| virement 300 € = 280 localisés + 20 ordinaires, paiement 280 | stock 20 ; réserve 0 ; seul l'ordinaire réduit le libre (L03) ; = « retour lié + paiement courant » | R2 |
| partiel 100 € puis solde | localisation 180 puis 0 à chaque date ; rien recréé | R3 |
| deux réserves sur un livret | payer l'une ne touche jamais l'autre ; dépassement → garde | R4a, R4b |
| même provision, deux livrets | compte débité explicite ; mauvais compte, dépassement, ordre inverse → garde | R4c |
| double attribution, fait introuvable ou compte vide | garde / erreur de saisie, jamais un chiffre | R4d |
| même jour que localisation, retour ou autre paiement | garde `ordre-…` | R4e |
| sortie du livret non expliquée avant paiement | garde `sortie-non-ventilee` | R4f |
| facture 600 : 300 payés, 100 remboursés le même mois | 300 restent à payer ; 100 rendus à la réserve ; remboursement jamais localisé | R5a |
| remboursement d'un autre mois / supérieur à la facture | R9.3 : libre du mois de réception ; A1 conservé | R5b, R5c |
| paiement futur ou anticipé non confirmé | rien consommé, `non-realise` | R6a |
| montant, date ou compte corrigés après coup | la lecture suit le fait corrigé | R6b |
| annulation d'une provision déjà localisée | aucune libération ni consommation automatique ; autre livret → réserve archivée intacte | R7a, R7b |
| sans le fait (absent ou liste vide) | E1/M5/annulations inchangés champ pour champ | R8, R8b |
| économies du mois | R7.7 inchangé | R9 |
| 400 mondes tirés au sort | = « retour lié + paiement courant », stock et localisation conservés, ordre de saisie indifférent | propriétés |

Un paiement « annulé » est, dans ce moteur, un versement jamais saisi (corbeille) : sans le fait, parité (R8) ; fait orphelin, garde (R4d). Il n'existe pas
d'attribut `annule` sur un versement.

## Retour indépendant du 27 décembre : deux défauts de la lecture « mis de côté » (S-213) corrigés

Seule la lecture S-213 (`provisions-mise-de-cote.ts`) change. E1, M5, les annulations, R7.7, le calcul de localisation et tous les montants du budget sont
inchangés (différentiel : 0 écart ; 0 résultat budgétaire modifié sur 1 200 mondes avec paiements directs).

1. **Un même paiement lu deux fois.** Deux faits désignant le même versement de 600,00 € (avertissement `paiement-direct-duplique`), cités tous les deux dans un
   lien, donnaient `utilise` 1 200,00 € et `excedentPaye` 650,00 €. Le paiement normalisé n'est maintenant lu **qu'une fois** par lien, quel que soit le nombre de
   faits ou de références, dans n'importe quel ordre : `utilise` 600,00 €, `excedentPaye` 50,00 €. Cité par deux liens (références différentes) : `paiement-reutilise`
   (déjà le cas, désormais testé). Deux comptes différents : `paiement-incompatible` (déjà le cas, désormais testé). L'avertissement de doublon reste visible.
2. **Paiement direct non cité, livret suffisant.** 1 000,00 € ordinaires, 550,00 € mis de côté, facture de 600,00 € payée depuis le livret, lien qui ne la cite pas :
   le stock (950,00 €) est exact, mais la somme consommée n'est pas prouvée ; la lecture annonçait un « surplus » certain de 550,00 €. Nouveau motif
   **`paiement-non-cite`** : la lecture passe à « à vérifier », sans aucun chiffre. Le motif s'applique à une provision dont le lien est lu `chiffre` quand un paiement
   (a) est **réalisé** à la date du calcul, (b) est **débité du compte du lien** (ou d'un compte non connu, doublon A/B), (c) paie une échéance **liée à CETTE provision**,
   (d) est daté **du jour du premier virement rattaché ou après** (même fenêtre que `sortie-a-ventiler` : un paiement antérieur n'a pas pu consommer ces virements),
   (e) n'est cité par **aucune** des références du lien (liste absente ou vide comprises). Les autres provisions du même livret ne sont pas touchées : leur lecture est
   identique à celle d'un monde où ce paiement n'existerait pas. Les anciens motifs (`stock-a-verifier`, etc.) sont conservés ; sans le fait, rien ne change.

| Cas | Attendu | Test |
|---|---|---|
| deux références vers le même versement, un lien / ordre inverse / une seule référence / trois faits | `utilise` 600,00 € une fois, un seul paiement lu | `paiement-direct-lecture-s213` |
| même paiement cité par deux liens ; deux comptes | `paiement-reutilise` ; `paiement-incompatible` | idem |
| paiement non cité, liste de citations absente ou vide | `a-verifier`, `paiement-non-cite`, aucun chiffre | idem |
| acompte cité, solde non cité | `a-verifier` | idem |
| deux provisions sur le livret, l'une non citée | seule celle-là est à vérifier, l'autre est inchangée | idem |
| paiement avant le premier virement / futur / non confirmé / autre livret | lecture inchangée | idem |
| paiement le jour du premier virement ; doublon sur deux livrets | garde | idem |
| 400 mondes tirés au sort, oracle écrit à partir des faits | garde exactement quand l'oracle l'exige, jamais sans cause ; lecture de l'autre provision indépendante ; doublons = fait unique | `…-proprietes` |

**Conflit avec un ancien test, signalé et NON résolu en silence.** Le test de propriétés du premier envoi `paiement-direct-livret-proprietes.test.ts`
(« P3 et P4 », 1 200 mondes) suppose qu'un lien sans citation est lu `chiffre` tant que le livret suffit : c'est précisément le défaut n° 2. Il échoue donc (graine 20 :
facture de 5,00 € payée depuis le livret, lien sans citation) dans 124 lectures sur 2 400 (121 mondes sur 1 200). **Aucun ancien test n'a été modifié.** Un ajustement
de l'oracle de ce seul test (il attend `a-verifier` + `paiement-non-cite` quand le modèle indépendant le prévoit) est fourni à part (`ajustement-propose-test-ancien-P3-P4.diff`),
non appliqué : rendu à 3/3 avec lui. C'est au propriétaire de l'accepter ou de dire autrement.

**Écarts à la méthode.** Mon attendu du premier test (solde du livret 0) était faux : 1 000 + 550 − 600 = 950,00 € ; corrigé avant tout autre essai. Ma mutation « sans fenêtre
avant le premier virement » a d'abord été appliquée à la mauvaise ligne (`sortie-a-ventiler`) et n'a rien détecté ; refaite sur la bonne, elle est détectée.

**Décisions à valider.** (a) Plusieurs faits pour un même versement : le paiement est compté une fois et l'avertissement reste (cohérent avec la propriété « doublon idempotent » du
premier envoi), plutôt qu'une garde. (b) Un paiement antérieur au premier virement rattaché ne rend pas la lecture à vérifier. (c) Un paiement dont le livret n'est pas connu (doublon sur deux livrets)
est traité comme pouvant venir du livret du lien : garde.

## Écarts à la méthode (dits)

- Tests écrits **avant** le code : 15 des 19 tests E1 alors écrits échouent (journaux fournis) ; les 4 autres (R7a, R7b, R8, R8b) sont des tests de
  non-régression et de caractérisation.
- Après la première exécution du code, **mes propres attentes ont été corrigées** car elles reposaient sur une hypothèse fausse de ma part, pas sur un
  défaut du moteur : R4c (un paiement partiel sans solde laisse la réserve « à ventiler » car le moteur consomme le reste dû à l'échéance : refait avec deux
  paiements et des cas de garde) ; R6a/R6b (facture échue : refaite avec une échéance en mars) ; R8 (n'affirme les champs que si le calcul aboutit) ;
  la propriété a été **durcie** après avoir vu 400/400 mondes calculés. R4f a été ajouté après la première exécution. Lot 1 : trois attentes corrigées de la
  même façon (déjà dit).
- La campagne complète n'existait pas sur V1.86 (LIRE_EN_PREMIER) : la mienne sur V1.86 intacte donne 139 fichiers, 2 142/2 142.

## Décisions à valider par le propriétaire

1. Noms `paiementsDepuisEpargne`, `paiementIds`, `paiementsDirects`.
2. Les paiements directs ne sont **pas** retranchés de `economiesPeriode` (R7.7 inchangé).
3. Contrôle du livret partagé sur le net (après paiements).
4. Fait non cité par le lien d'une provision : « à vérifier » plutôt que deviné.
5. **Paiement supérieur à la part localisée** (facture plus grande que la réserve) : garde `paiement-depasse-localisation`. Le surplus payé sur l'épargne
   ordinaire serait une seconde déduction : il faut un geste explicite (apport ou décision) que je n'invente pas.
6. Un remboursement n'est jamais localisé ni recrédité au livret sans destination prouvée.
7. Compte inconnu : stocks ambigus ; paiement avant le début du suivi : ignoré.

## Limites restantes

- Autres limites E1 (affectations tardives, annulation après acompte, changements de solde, transferts internes) : **non traitées**, non anticipées.
- Origine de plusieurs livrets : le moteur consomme l'origine la plus ancienne ; payer d'abord du livret portant l'origine la plus récente est refusé
  (`origine-localisee-consommee-a-ventiler`), documenté par R4c.
- Aucun écran ; mesures de performance sous Node uniquement (jamais sur téléphone). Les six vigilances obligatoires restent en vigueur.
- Optimisation `fusionnerMorceaux` : **non appliquée**, fournie à part (`optimisation-non-appliquee/`).
