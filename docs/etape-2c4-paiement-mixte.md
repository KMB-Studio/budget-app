# Lot 2C-4 — paiement MIXTE d'une facture depuis un livret (réserve localisée + épargne ordinaire), mission V1.90

**Statut : proposition de correctif local, NON fusionnée, rien publié.** Travail fait sur une copie isolée du candidat V1.88 (332 fichiers, vérifiés par le
manifeste de la mission). Aucune donnée réelle : tous les montants sont inventés. Aucun ancien test, aucun fichier de références
(`non-regression-references.json`, SHA-256 `31cc50ec…3b30b` inchangé) et aucune règle financière validée n'ont été modifiés. Aucun écran, aucun lot 2D, aucune
optimisation de `fusionnerMorceaux`.

Ce document complète `docs/etape-2c4-paiement-direct-livret.md` ; il ne le remplace pas.

## Le cas validé (cahier V1.90, réponse « oui » de Sylvain)

Réserve de la provision localisée sur un livret : 280,00 €. Épargne ordinaire sur le même livret : 100,00 €. Facture réelle : 300,00 €, payée depuis ce livret
(KOMBIEN ne fait aucun virement : il enregistre et analyse un paiement réel). KOMBIEN **propose** de couvrir 20,00 € par l'épargne ordinaire. Après la
**confirmation explicite** de l'utilisateur :

| Élément | Avant | Après |
|---|---|---|
| Stock du livret | 380,00 € | 80,00 € |
| Réserve localisée de la provision | 280,00 € | 0,00 € |
| Épargne ordinaire du livret | 100,00 € | 80,00 € |
| Paiements comptés | — | 1 (300,00 €), jamais deux |
| Autre réserve localisée sur le livret | intacte | intacte |
| Apport / revenu | — | aucun (R7.7 inchangé : `apportsPeriode` = 0, `economiesPeriode` non réduite) |

Sans confirmation, le comportement reste celui du lot précédent : le paiement réel est enregistrable, mais le montant qui dépasse la réserve localisée est « à
vérifier » (garde `paiement-depasse-localisation`), sans scission automatique ni revenu.

## Modèle retenu : un fait distinct, explicite, rattaché à UN paiement

`FaitsEpargne.confirmationsPaiementMixte?: ConfirmationPaiementMixte[]` (facultatif ; absent ou vide = comportement strictement identique à V1.88).

| Champ | Rôle |
|---|---|
| `id` | identifiant unique de la confirmation (vide ou réutilisé : erreur de forme) |
| `paiementId` | `PaiementDepuisEpargne.id` du paiement confirmé |
| `versementId`, `budgetId`, `compteId`, `date`, `montant` | **instantané** du paiement : versement payé, provision de l'échéance, livret débité, date, montant TOTAL |
| `montantOrdinaire` | part couverte par l'épargne ordinaire, **confirmée par l'utilisateur**, en centimes |
| `faiteLe` | jour de la confirmation : jamais avant la date du paiement, jamais après la date du calcul |
| `revisionFinanciere?` | révision financière du versement (absente = 0, comme D-C29) |

Ce fait n'est ni le fait de paiement, ni un lien S-213, ni un virement, ni une localisation. Il ne crée aucun mouvement.

Une confirmation n'est **appliquée que si tout correspond, au centime**, aux faits actuels : même paiement, même versement, même provision, même compte, même
date, même montant total, même révision financière, et `montantOrdinaire` strictement entre 0 et le montant ET **exactement égal** à ce que la réserve
localisée de cette provision, sur ce livret, ne couvre pas (19,99 € ou 20,01 € au lieu de 20,00 € : refusé, jamais arrondi). Dès qu'un élément change
(compte, date, montant, révision, provision), la confirmation est périmée : jamais réappliquée. Elle vaut pour UN paiement ; deux acomptes demandent deux
confirmations ; une confirmation qui désigne un autre paiement, ou en double, est refusée.

## Ce que le moteur fait (E1, `calculerBilansAvecLocalisationsProvisions`)

**Preuves exigées le jour du paiement, toutes ensemble :**
1. le paiement est réalisé (état D-C29 du versement, date ≤ date du calcul) : un paiement futur, anticipé non confirmé, ou un virement de réserve futur,
   annulé ou anticipé non confirmé ne consomme rien, la confirmation reste sans effet ;
2. la réserve de la provision vue **la veille, dans la même période**, est exactement la part localisée sur CE livret (aucune partie « virtuelle » restée
   ailleurs, aucune part sur un autre livret), et le paiement l'épuise ; sinon `paiement-mixte-reserve-virtuelle` ;
3. aucun remboursement lié à cette facture : où irait sa part (réserve ou épargne ordinaire) n'est pas décidé ; garde `paiement-mixte-remboursement-a-ventiler` ;
4. le stock du soir ne peut pas être inférieur aux réserves encore localisées sur le livret, ni négatif : l'épargne ordinaire doit être là CE jour-là
   (les gardes de stock existantes : `stock-historique-insuffisant`, `stock-ou-reserves-a-ventiler`, `nouveau-solde-a-ventiler`, `sortie-non-ventilee`,
   `ordre-paiement-meme-jour`, restent intactes) ; l'argent d'une AUTRE réserve du livret n'est jamais consommé, même si le solde total paraît suffisant.

**Côté physique** : la réserve localisée de cette provision est consommée en entier, l'épargne ordinaire du livret diminue de la part confirmée, le stock
diminue du montant du paiement. Rien n'est créé : ni apport, ni revenu, ni virement.

**Côté budget** : le paiement consomme la provision UNE fois (comme avant). Le dépassement de la ligne de budget (ici 20,00 €) existe toujours dans la
ligne ; mais il n'a pas été payé par le compte courant. Pour que le reste libre ne le supporte pas, la projection financière interne ajoute, à la date du
paiement, **un apport interne dérivé** du livret vers le reste libre, du montant confirmé (jamais enregistré, absent des flux physiques). C'est exactement ce
que produit le geste de référence « retour lié de la réserve + retour ordinaire + paiement depuis le compte courant », sans avoir besoin de ce retour fictif.
Résultat : reste libre = celui d'une facture payée depuis le compte courant, **plus** les 20,00 € qui n'ont pas été payés par lui, une seule fois, jamais 280 ni
300 €.

## Preuves (voir les journaux du ZIP)

* Oracle indépendant, sans le nouveau fait : « retour lié 280 € + retour ordinaire 20 € (un apport) + paiement depuis le compte courant » calculé par le
  moteur V1.88 INTACT. 1 500 mondes tirés au sort (acompte ou paiement unique, seconde réserve sur le même livret) : même reste libre, mêmes lignes de
  budget, même stock ; V1.88 intact refusait chacun (`paiement-depasse-localisation`) ; sans confirmation, résultat identique à V1.88 ; confirmation fausse
  d'un centime : refusée dans les 1 500 mondes.
* 32 tests nouveaux : 25 rouges sur V1.88 intact, 7 verts (invariants du comportement d'avant), 32 verts avec le correctif. Campagne complète : 147
  fichiers, 2 266 tests.
* Sans le fait : 15 900 mondes (anciens, S-213, M5, E1, annulations, paiements directs entièrement localisés) V1.88 intact contre correctif : 0 écart ;
  main 51095cf contre correctif sans provision : 2 500 mondes, 0 écart.
* 27 mutations détectées sur 28 ; la survivante est équivalente (garde de typage `part===undefined`, inatteignable car la part ordinaire exacte impose une
  part localisée).

## Limites (non traitées, non décidées)

* Paiement APRÈS l'échéance : la facture due consomme déjà la réserve ; la localisation restée active reste gardée (`origine-localisee-consommee-a-ventiler`).
* Paiement le **premier jour d'une période** : la réserve de la veille, hors période, est inobservable ; garde `paiement-mixte-reserve-virtuelle`.
* Second acompte quand plus aucune réserve n'est localisée, ou facture payée du livret sans aucune réserve localisée : comportement du lot précédent, inchangé
  (la part au-delà de la réserve pèse sur le reste libre ; aucune neutralisation).
* Remboursement lié, réserve répartie sur plusieurs livrets ou en partie hors du livret, affectation tardive, annulation après acompte, changements de solde,
  virements internes, plusieurs livrets, M5 : non déclarés réglés ; seules les interactions inévitables sont gardées.
* La confirmation devenue inutile (par exemple le paiement est désormais entièrement couvert par la réserve) est refusée (`paiement-mixte-confirmation-invalide`)
  plutôt qu'ignorée : choix prudent, à valider.
* Aucun écran, aucune mesure sur téléphone ; mesures Node seulement.

## Mission V1.91 — deux défauts trouvés par la relecture indépendante (corrigés, rien d'autre modifié)

Le candidat V1.90 (337 fichiers) a été relu indépendamment : les 32 tests V1.90 passaient, mais quatre tests d'observation (D1 à D4) ont montré deux défauts
supplémentaires. Un seul fichier moteur est modifié (`src/engine/provisions-localisation.ts`), aucun ancien test, aucune référence, aucun délai, aucune règle
financière. Les quatre tests indépendants sont conservés **à l'octet près** (`paiement-mixte-relecture-independante.test.ts`).

**Défaut 1 — le stock du soir ne prouve pas la disponibilité de la part ordinaire AU MOMENT du paiement (D1).** Réserve localisée 280 €, aucune épargne
ordinaire, facture de 300 € payée le 20, dépôt ordinaire de 20 € le même jour : le stock du soir est nul et V1.90 acceptait la confirmation. Or les dépenses
passent avant les déplacements du même jour (M4) : le dépôt du jour ne finance pas le paiement. Règle ajoutée, limitée aux jours de paiement mixte confirmé :
*le stock de la VEILLE, une fois retirés tous les paiements du jour depuis ce livret, doit encore couvrir les réserves localisées qui restent sur ce livret
après ces paiements*. Cela revient, au centime, à exiger que la part ordinaire confirmée était déjà là avant le jour du paiement (les autres réserves du livret
s'annulent des deux côtés : elles ne financent jamais le paiement, même provisoirement). Motif : `paiement-mixte-disponibilite-non-prouvee` (mouvement = le
paiement). D2 (dépôt la veille) reste calculé ; un dépôt le jour même reste sans effet si la veille suffisait déjà. Les gardes de stock existantes passent
d'abord, leurs motifs sont inchangés. Seuls les paiements du même livret comptent comme débits possibles avant le paiement (les virements et retours sont des
déplacements, donc après, M4) : à valider (question 5).

**Défaut 2 — une confirmation ignorée en silence quand aucune localisation réelle n'existe (D3, D4).** Deux retours anticipés de la fonction ne regardaient jamais
les confirmations :
* `liens.length===0` (le lien de localisation a été supprimé après la confirmation) : une confirmation qui désigne un paiement **réel** (réalisé, daté au plus
  tard aujourd'hui) ne peut plus s'appliquer : `paiement-mixte-confirmation-invalide` ; une confirmation **orpheline** (aucun fait de paiement connu) :
  `paiement-mixte-a-verifier` ; sans date du jour ou sans période observable, rien ne peut être jugé : `stock-non-observable`. Une confirmation d'un paiement
  futur ou anticipé non confirmé reste sans effet, comme avant. Sans confirmation, le résultat est **octet pour octet** celui de V1.90 (même chemin).
* `!reelles.length` (liens présents, mais aucun mouvement lié réalisé : localisation future, annulée ou anticipée) : une confirmation **orpheline** est maintenant
  signalée (`paiement-mixte-a-verifier`). La confirmation d'un paiement **réel** y reste sans effet, **exactement comme l'exigent les anciens tests P6 et P7**
  (leur attendu : même résultat que sans confirmation). C'est un conflit démontré avec ces tests, non tranché : question 5.
Le paiement réel reste toujours enregistrable (le calcul général n'est jamais refusé).

**Preuves** (journaux du ZIP). Quatre tests indépendants rejoués avant : D1, D3, D4 rouges, D2 vert ; après : 4/4 verts. 20 tests écrits AVANT le code (12 rouges, 8 verts
= invariants), puis 3 tests ajoutés après le code pour des mutants survivants. Campagne complète : voir le LISEZMOI. Mutations : 20 mutants, 18 détectés, 2 équivalents (la
condition de date redondante avec l'état « réalisé », et l'identifiant du mouvement d'un refus pour une confirmation orpheline, qui n'en a pas). Différentiels : sans le
nouveau fait V1.90 = V1.91 sur 15 900 mondes et main 51095cf sur 2 500 mondes ; avec confirmations : 1 500 mondes mixtes identiques à V1.90 et au geste équivalent ; 1 500
mondes de preuve du jour jugés par un oracle arithmétique indépendant (192 calculs que V1.90 acceptait à tort sont refusés) ; 1 500 mondes sans localisation réelle jugés par un
oracle indépendant (689 confirmations signalées, 811 inchangées) ; 0 écart d'oracle.

## Questions précises pour Sylvain

1. **Représentation du reste libre** : la part ordinaire confirmée est représentée en interne par un apport dérivé du livret vers le reste libre, à la date du
   paiement (identifiant `paiement-mixte:<paiement>`, libellé « Part ordinaire d’un paiement mixte »). Il apparaît dans la liste des déplacements de la
   projection budgétaire et compte dans « apports vers le reste libre » de la période, mais jamais dans `apportsPeriode` ni `economiesPeriode` (R7.7 inchangé).
   Acceptez-vous cette représentation, ou préférez-vous qu'il n'apparaisse jamais dans cette liste (un champ dédié) ?
2. **Part au-delà d'une réserve épuisée** : si le livret ne porte plus (ou pas) de réserve localisée de cette facture, la part payée par l'épargne ordinaire
   reste « à la charge du reste libre » (comportement du lot précédent). Faut-il la même confirmation explicite pour ce cas ?
3. **Remboursement d'une facture payée de façon mixte** (ex. 100,00 € remboursés sur 300,00 €) : retourne-t-il d'abord à la réserve (puis à l'épargne
   ordinaire), d'abord à l'épargne ordinaire, ou au prorata ? Tant que ce n'est pas tranché, garde explicite.
4. **Confirmation devenue inutile** : refus (actuel) ou oubli silencieux ?
5. **Confirmation d'un paiement RÉEL dont la localisation est seulement future, annulée ou anticipée non confirmée** (liens présents, aucun mouvement lié réalisé) : sans
   effet (comportement V1.90, imposé par les anciens tests P6 et P7) ou « à vérifier » comme quand les liens sont supprimés ? Changer cela exige de modifier P6/P7 : non fait.
   De même, la preuve de disponibilité compte comme débits possibles avant le paiement les autres paiements du même livret, jamais un virement ni un retour du jour : à confirmer.


## Décision de Sylvain V1.92 (27 décembre 2026) — réponse à la question 5

La question 5 historique ci-dessus est tranchée : si le paiement est réel, une confirmation de paiement mixte sans localisation réalisée (virement futur, annulé ou anticipé non confirmé) est « à vérifier », comme lorsque le lien est supprimé. Ne jamais annuler le paiement réel, créer une localisation ou utiliser l'épargne ordinaire sans preuve. Si le paiement lui-même est futur/non réalisé, confirmation sans effet. Sans confirmation, chemin antérieur inchangé. Le motif est identique à celui du paiement réel sans lien : `paiement-mixte-confirmation-invalide`. Sylvain a autorisé exclusivement les actualisations concernées de P6/P7 puis de D2-i, leurs versions originales conservées dans les preuves. Les quatre autres questions et l'arbitrage complémentaire de preuve du jour restent ouverts ; aucune autre politique modifiée.


## Mission V1.93 — quatre décisions validées (27 décembre 2026)

Base : le candidat **V1.92 exact** (339 fichiers, empreinte du manifeste `d673e11c…1e46`). Quatre correctifs, séparés, chacun avec ses tests écrits avant le code. Terme technique
retenu : **couverture par l'épargne** (une part d'un paiement réel payée par l'épargne ordinaire du livret, jamais un virement).

### Décision 1 (A) — la couverture n'est plus un faux virement
- Payer une facture de 300 € avec 280 € de réserve localisée + 20 € d'épargne ordinaire = **un seul paiement réel**, avec l'information « 20 € payés depuis l'épargne ».
- La projection interne ne fabrique plus un apport du livret vers le reste libre : il n'y a plus d'identifiant `paiement-mixte:…` dans `periodes[].budgets.deplacements.liste`, rien dans
  `apportsEpargne`, aucune opération ni revenu ni apport présenté. L'information vit dans un champ dédié `periodes[].budgets.deplacements.couverturesParEpargne`
  (`{id, date, budgetId, compteId, montant, rendu}`), présent seulement quand une période en contient.
- Le reste libre est inchangé au centime par rapport à V1.92 (donc égal au geste équivalent « retour lié + retour ordinaire + paiement courant ») ; l'équation de la période compte la
  couverture comme une entrée qui annule le dépassement ; la fiabilité la compte comme un flux réel (jamais un solde bancaire inventé) ; `situationEpargne` (mis de côté, apports,
  économies : R7.7), les soldes et les flux physiques ne changent pas.
- Virement réel ≠ correction de financement : un virement saisi par l'utilisateur reste une opération et un apport ; une couverture est calculée, jamais sauvegardée, jamais saisie.

### Décision 2 (B) — réserve épuisée, reliquat payé par l'épargne ordinaire
- Nouveau fait explicite, distinct de la confirmation « mixte » : `FaitsEpargne.confirmationsPaiementOrdinaire` (`ConfirmationPaiementOrdinaire`) : même instantané (paiement, versement,
  provision, livret, date, montant total, révision, jour de confirmation), sans `montantOrdinaire` (tout le paiement est ordinaire).
- Appliquée seulement si : la réserve de la provision est **nulle la veille ET après le paiement** (réserve existante mais non localisée ici, localisée ailleurs ou inconnue : jamais
  « épuisée » → à vérifier) ; aucune part localisée ne subsiste sur ce livret ; une trace de localisation de cette provision existe sur ce livret ; aucun remboursement non résolu ; le
  stock de la **veille**, une fois les paiements du jour retirés, couvre les autres réserves (M4 : un dépôt du jour même ne finance rien). Un seul paiement, une seule dépense, pas de
  deuxième déduction du reste libre, aucun revenu artificiel, aucune autre réserve consommée.
- Motifs : `paiement-ordinaire-confirmation-invalide`, `paiement-ordinaire-reserve-non-epuisee`, `paiement-ordinaire-a-verifier` (orpheline). Une confirmation mixte n'est jamais convertie
  en confirmation ordinaire (ni l'inverse), les deux sur un même paiement sont refusées.
- Sans confirmation : chemin historique conservé tel quel (voir limite 3 ci-dessous).

### Décision 3 (C) — remboursement reçu le même mois après un paiement confirmé
- Ordre de restitution : d'abord la part que la provision avait financée (jusqu'à son montant), puis seulement l'excédent défait la couverture par l'épargne (« ordinaire »), la plus
  récente d'abord. Exemples : 300 € payés (280 + 20), 100 € remboursés → provision +100 €, ordinaire +0 € ; 290 € cumulés → provision +280 €, ordinaire +10 €. Jamais deux fois la même part.
- Le reste libre n'est jamais crédité par ce remboursement. Le champ `couverturesParEpargne` porte `montant` (net restant) et `rendu` (cumul rendu).
- Admis seulement : même période réelle que le(s) paiement(s), date ≥ celle du paiement, au plus tard aujourd'hui, jamais lié à une dépense ni anticipé, cumul ≤ ce que la facture a
  reçu, rendu en entier au budget de la provision par le calcul historique, aucun autre paiement ni localisation de cette provision après le 1er remboursement. Tout le reste garde le refus
  d'avant : autre mois, avant le paiement, futur, supérieur aux paiements, entre deux paiements, doute.
  Pour une confirmation ordinaire (cas B), cette garde est vérifiée **avant** le contrôle de réserve : un remboursement non admis donne toujours le motif
  `paiement-mixte-remboursement-a-ventiler`, quel que soit son jour (test C-18).
- Acompte : 600 € dont 300 € payés (280 + 20) puis 100 € remboursés → 300 € restent à payer (règle antérieure inchangée), la provision reçoit +100 €.
- Aucun lieu physique supposé : un remboursement n'a pas de compte dans le modèle ; stock, flux, localisations et `situationEpargne` sont inchangés ; aucun faux virement ; aucune ventilation inventée.
- Conflit avec un ancien test : R1 (`paiement-mixte.test.ts`) attendait le refus pour le **même mois** ; ce refus est précisément ce que la décision 3 lève. R1 n'est pas modifié ; un
  ajustement séparé (`ajustements-proposes/`) est soumis à l'autorisation de Sylvain.

### Décision 4 (D) — si les faits changent, « à vérifier », jamais l'ancienne confirmation
- Une confirmation (mixte ou ordinaire) est un instantané : dès qu'un champ du paiement, du versement, de la provision, du livret ou de la révision change, ou que la réserve de la
  provision ne correspond plus (par exemple la provision suffit finalement), elle est périmée : le résultat est « à vérifier » avec le motif et le paiement concerné, le calcul n'applique
  jamais l'ancienne confirmation et le paiement réel reste enregistré. Aucune consommation nouvelle sans preuve. Aucune ligne de moteur de plus que A, B et C : la logique de V1.91/V1.92
  couvrait déjà ces cas pour la confirmation mixte et le correctif B l'étend à la nouvelle sorte ; D est livré avec ses tests d'attestation.

### Réponses aux questions 1 à 4 de la mission V1.90 (décisions validées avec le cahier V1.93)
1. Représentation du reste libre : **champ dédié** (décision 1), plus jamais un apport dans la liste des déplacements.
2. Part au-delà d'une réserve épuisée : **confirmation explicite** (décision 2).
3. Remboursement d'une facture payée de façon mixte : d'abord la provision (dans la limite de ce qu'elle a financé), puis l'ordinaire (décision 3), pour le même mois.
4. Confirmation devenue inutile : **jamais oubliée en silence**, « à vérifier » (décision 4).

### Limites connues (non traitées, non décidées)
1. **Autre mois** : un remboursement reçu un autre mois qu'un paiement confirmé garde le refus (`paiement-mixte-remboursement-a-ventiler`). La règle « reste libre du mois de réception » existe
   pour les factures sans confirmation ; l'appliquer aussi à la part ordinaire n'est pas décidé : question à Sylvain.
2. **Remboursement supérieur aux paiements**, avant le paiement, futur, reçu entre deux paiements, en période provisoire de paie à paie : garde conservée. Le cas de la période provisoire est
   conservateur et n'a pas de monde de test dédié.
3. **Sans confirmation**, un reliquat payé du livret alors que la réserve est épuisée garde le chemin historique (double déduction du reste libre et du livret) : l'ancien test A2 l'exige et le
   moteur ne demande pas la confirmation de lui-même. Faire ressortir « à vérifier » exigerait de modifier A2 : non fait.
4. La confirmation ordinaire exige une **trace de localisation de cette provision sur ce livret** (une provision jamais localisée nulle part n'a pas de réserve observable : jamais jugée épuisée).
   Une provision localisée ailleurs puis retirée, sans trace sur ce livret : refusée.
5. Aucun lieu physique n'est supposé pour un remboursement (le modèle n'a pas de compte pour lui) : le stock, les flux physiques et `situationEpargne` ne changent pas ; la part « rendue à
   l'ordinaire » est une restitution comptable de la couverture, jamais un virement.
6. Ordre inconnu entre un paiement confirmé et d'autres faits du même jour : refusé comme avant (`ordre-paiement-meme-jour`, M4).
7. Plusieurs couvertures d'une même provision dans la période : la plus récente est défaite en premier (convention déterministe, à confirmer).

## V1.95 — quatre décisions complémentaires (cahier V1.95, « ben voila on valide »)

Quatre sous-correctifs identifiables (A, B, C, D), chacun écrit tests d'abord. Aucun fait nouveau n'est obligatoire : sans lui, tout monde non visé garde le calcul d'avant.

### A — Remboursement reçu une AUTRE période qu'un paiement confirmé
- Règle déjà validée, maintenant appliquée aussi aux paiements confirmés (mixte ou intégralement ordinaire) : un remboursement réel reçu un autre mois augmente le reste libre du mois de
  **réception** (traitement `depense-negative-hors-budget` du calcul historique), sans toucher le mois du paiement, la couverture, la provision ni le montant restant à payer.
  Témoin : février 182,32 € inchangé, mars 322,32 € → 422,32 € pour 100 € reçus le 5 mars. Même mois : provision d'abord, ordinaire ensuite (décision 3, inchangée).
- Admis seulement si : les paiements de la facture sont tous dans une même période non provisoire et datés au plus tard du premier remboursement ; remboursements réels (≤ aujourd'hui), sans
  dépense liée, non anticipés ; cumul de tous les remboursements ≤ ce que la facture a reçu. Sinon `paiement-mixte-remboursement-a-ventiler` comme avant (300,01 € pour 300,00 € payés).
- Anciens tests actualisés (autorisés) : R1, C-5, C-6, C-16, seulement leurs branches « autre mois » ; originaux conservés dans la livraison.

### B — Reliquat réel non confirmé
- Facture provisionnée dont la réserve est **démontrée épuisée** (nulle la veille et le jour du paiement), localisée auparavant sur CE livret, payée depuis ce livret sans confirmation ordinaire :
  « à vérifier », motif `paiement-ordinaire-a-confirmer` ; le paiement reste enregistré par le calcul général, aucune répartition automatique. Avec la confirmation du seul paiement de 50 € : un
  paiement, aucune double déduction. Hors de ce cas (réserve non prouvée, jamais localisée, autre livret, dépense non provisionnée, paiement futur) : chemin d'avant.
- Anciens tests actualisés (autorisés) : A2 et B-3, seulement leurs attendus d'avant confirmation ; les assertions sur la première part et sur l'invalidité d'une confirmation mixte périmée sont gardées.

### C — Compte réellement crédité par un remboursement
- Fait additif facultatif `FaitsEpargne.destinationsRemboursement` : `{id, remboursementId, destination: {genre:'courant'} | {genre:'epargne', compteId}, date, montant, echeanceCle, depenseIds?, faiteLe,
  revisionFinanciere?}`. Un fait = UN remboursement réel ; instantané complet comme les confirmations. **Jamais** déduit de la facture, du compte débité, d'un libellé ou d'un solde.
- Effet : destination livret → un mouvement d'entrée `remboursement` sur CE livret (stock +montant, une fois) ; courant → aucun livret ne bouge. Ni virement, ni apport, ni revenu, ni second
  remboursement ; `misDeCotePeriode`, `apportsPeriode`, `economiesPeriode` (R7.7) inchangés. Le résultat budgétaire (règle du mois, reste libre, couverture) ne dépend JAMAIS du compte crédité.
- Aucun fait : aucun mouvement inventé ; pour un remboursement réel d'une facture payée depuis un livret, la lecture E1 ajoute `remboursementsADestinationInconnue` (localisation « à vérifier »,
  sans compte supposé). Rien n'est ajouté à `situationEpargne` dans ce cas (les tests V1.93 C-1/C-2 exigent cette situation inchangée).
- Fait périmé ou impossible (corbeille, remboursement introuvable, date/montant/facture/révision changés, livret inconnu, jour de confirmation hors bornes) : aucun mouvement, avertissement
  `remboursement-destination-introuvable|incompatible` ; deux destinations différentes : `remboursement-destination-ambigue` (aucune retenue) ; deux faits identiques : comptés une fois. Un
  remboursement non réalisé (futur, anticipé non confirmé) : sans effet, sans avertissement.
- Aucune réservation n'est créée par le stock : la provision restituée au budget n'est rattachée à aucun livret (limite, question 3).

### D — Plusieurs livrets, attribution non démontrée
- Quand des couvertures par l'épargne ordinaire de livrets DISTINCTS existent et qu'un remboursement du même mois n'en rend qu'une partie (ni rien, ni tout), le moteur ne choisit plus « le dernier
  paiement d'abord » : « à vérifier », motif `paiement-mixte-attribution-a-preciser`. Un seul livret (aucun impact physique) : comportement d'avant conservé, sans nouvelle convention.
- Preuve explicite : fait additif `FaitsEpargne.attributionsRemboursement` `{id, remboursementId, parts:[{compteId, montant}], instantané du remboursement…}`, par livret, **distinct** du compte
  crédité. Chaque livret rend exactement sa part (jamais plus que ce qu'il a financé), la somme est exactement ce que le remboursement rend à l'ordinaire après la part de la provision ;
  la preuve doit couvrir tous les remboursements de provision du jour. Sinon `paiement-mixte-attribution-incoherente` ; preuve périmée/impossible : `paiement-mixte-attribution-invalide`.
  Le reste libre, les localisations, les autres réserves, les stocks ne changent pas.
- Motifs de garde nouveaux : `paiement-ordinaire-a-confirmer` (B), `paiement-mixte-attribution-a-preciser|incoherente|invalide` (D).

### Questions ouvertes pour Sylvain (V1.95)
1. Un remboursement sans fait de destination doit-il aussi rendre le stock du livret « à vérifier » dans l'affichage (cela réclamerait un ajustement séparé de C-1/C-2 de la V1.93) ?
2. La preuve D est donnée par livret (pas par paiement) : est-ce la bonne granularité ?
3. Après un remboursement perçu sur le livret A, faut-il proposer de re-localiser la provision restituée sur A (aujourd'hui : stock seulement, aucune localisation automatique) ?
4. Remboursement reçu en période provisoire ou entre deux paiements : toujours refusé (inchangé).

### Tests complémentaires et mutations (V1.95)
- 73 mutants des conditions clés (admission A, garde B, stock et instantanés C, ambiguïté et preuve D) : 47 tués par les tests A à D, 9 de plus par 13 tests écrits **après** le code
  (`paiement-mixte-v195-e-complements-apres-mutations.test.ts`, E-1…E-13), 17 survivants classés : équivalents démontrés par rejeu du différentiel sous mutation (7), redondances lues dans le code (5),
  comportement figé par une autre garde (3), deux branches de défense non atteintes par un monde constructible (2). Détail dans le LISEZMOI de la livraison.
