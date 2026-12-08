# Temps 2A — corrections demandées le 8 décembre 2026 (après la validation du cahier V1.9)

Le propriétaire a validé le cahier V1.9, les six propositions QC-01, QC-06, QC-14, QC-16, QC-17 et QC-18, les onze choix de réalisation et les décisions D-A1 à D-A7, **avec cinq corrections à faire avant de clôturer le temps 2A**. Elles sont faites sur la même pull request (n°10). Aucune version, aucun écran, aucune sauvegarde ni aucune table n'ont changé ; le moteur reste **pur** et **non branché**.

## 1. Double comptage d'une prime, d'un 13ᵉ mois, d'une charge saisie sans rattachement (QC-01, nouveau contrôle K13)

**Le défaut** (vérifié avant correction) : une prime prévue 1 200 € puis la même prime saisie à la main comptaient **2 400 €**, sans aucune alerte. Même chose pour un loyer prévu puis payé et saisi « non prévu ».

**Ce que fait le moteur maintenant** (`chercherSaisiesSansRattachement`, code `K13`, proposé) :
- il compare chaque **rentrée occasionnelle** et chaque **versement « non prévu »** aux échéances attendues **encore libres** (aucun versement, pas déclarées « non versées ») de la **même famille** (revenu / charge ou crédit / épargne) ;
- il y a **doute** si l'échéance est à **45 jours au plus** de la date saisie et si les montants se ressemblent (**15 %** pour un montant exact, **40 %** pour un montant approximatif ; montant prévu inconnu : le doute n'est pas écarté) ; la même personne quand les deux la connaissent ; pour chaque règle, l'échéance libre la plus proche avant et celle la plus proche après ;
- en cas de doute : la période de la saisie **et** celles des échéances voisines sont **« à vérifier »**, **aucun reste libre**, résultat « insuffisant » ; une **proposition de rapprochement** est donnée (`rapprochements`, `motif: 'saisie-sans-rattachement'`) et une anomalie `saisie-a-rapprocher` ;
- une **suggestion** n'est faite que si **une seule règle** est candidate, que son échéance est **nettement** la plus proche, à **15 jours au plus**, avec un montant à **5 % près** et connu. Sinon, plusieurs candidats sans suggestion : le moteur ne devine pas ;
- le moteur **ne rattache jamais seul**. `appliquerRapprochements` fait ce que l'utilisateur choisit : rattacher une rentrée (elle devient un versement de l'échéance, **même identifiant, même date, même montant**), rattacher un versement, ou **confirmer « c'est distinct »** (`cle: null`, mémorisé dans `elementsDistincts`, jamais redemandé). L'option `complete` dit « c'est tout ce que j'ai reçu pour cette échéance » ;
- une saisie datée **avant** la première période n'est comptée nulle part (aucun doute) ; une saisie datée **après** la dernière période calculée est signalée sur les échéances voisines calculées, pour que le résultat d'une période **ne dépende jamais de la durée demandée** (défaut trouvé par les tests aléatoires et corrigé).

**Effet à connaître (à confirmer avec l'écran de saisie)** : une dépense « non prévue » dont le montant ressemble à celui d'une charge récurrente encore libre dans les 45 jours sera **proposée au rapprochement**. C'est voulu (mieux vaut une question qu'un faux reste libre), mais les seuils (45 jours, 15 %, 40 %, 5 %, 15 jours) sont **provisoires**. Conséquence sur un test existant : **CP-16** (dernière facture EDF payée en mars alors que l'échéance du 12 février est restée sans versement) demande désormais « c'est une autre facture » (`cle: null`) avant de donner **318,22 €** ; le chiffre est inchangé, la confirmation est nouvelle.

## 2. Un rattachement incertain, même au-delà de 45 jours, ne donne jamais un reste libre trompeur (K12 étendu)

Avant : une échéance voisine libre au-delà du rayon n'était pas proposée, donc le paiement orphelin et l'échéance attendue étaient comptés sans alerte. Maintenant : toute échéance voisine **libre de la même règle, jusqu'à 366 jours**, est un **candidat** ; hors rayon elle porte `eloigne: true` et n'est **jamais suggérée**. Les périodes concernées sont « à vérifier », sans reste libre. Au-delà de 366 jours : aucune proposition (anomalie `echeance-introuvable`, paiement compté « non prévu »). La marge d'échéances générées passe de 400 à **800 jours** pour que le résultat ne dépende pas de la durée.

## 3. Prévisions de paie à paie : autres revenus du foyer

**Vérifié, aucune modification nécessaire** : les périodes prévisionnelles contiennent, en plus du revenu principal qui les ouvre, le **deuxième salaire** et les **primes prévues** déclarés, chacun à son montant et à son degré de certitude (« attendu » ou « estimé »), jamais reçu, jamais inventé. Un deuxième salaire de montant inconnu donne un **calcul partiel**. Test ajouté (`previsions.test.ts`, foyer à deux revenus).

## 4. Complétude non datée acceptée, complétude datée prévue

`completude.<catégorie>` accepte **soit un état** (comme avant : vaut pour toutes les périodes, accepté provisoirement), **soit une liste de déclarations datées** `{ etat, depuis }`. La déclaration en vigueur pour une période est la plus récente dont la date est **avant la fin de la période** ; **même jour** : la plus **prudente** l'emporte ; **aucune déclaration applicable** : « à compléter » (R19.3). Ainsi rouvrir une liste aujourd'hui **ne retire pas** la fiabilité des bilans déjà terminés. Chaque bilan expose `completudeUtilisee`. L'ordre des déclarations est indifférent.

## 5. Refuser de renseigner ses économies existantes

Le moteur n'a **aucune entrée** « économies existantes » : le reste libre ne dépend que des revenus, charges, de l'épargne **prévue** et des budgets (test : même résultat avec ou sans cette réponse). La catégorie `epargne` ne concerne que l'**épargne prévue** (un flux). Refuser de dire **si l'on met de l'argent de côté chaque mois** laisse cette catégorie incomplète (sous-total connu donné, pas de reste libre) : l'écran 14 devra proposer « aucune épargne prévue » (zéro connu) à côté de « je préfère ne pas répondre » (voir QC-11).

## Preuves (8 décembre 2026)

- **485 tests unitaires** : 197 anciens conservés + **288 du moteur** (+54 par rapport au rendu précédent : K13, rayon étendu, foyer, complétude datée, défauts volontaires, propriétés).
- **Un million de situations tirées au hasard** réussi (3 min 51 s), le tirage exerçant désormais les saisies sans rattachement, les confirmations « distinct » et les complétudes datées ; 20 000 à chaque exécution normale.
- **42 défauts volontaires** détectés (30 d'avant + 12 nouveaux) ; **204 essais en navigateur** réussis ; construction du site réussie ; **`npm audit` hors outils de développement : 0** (voir la note de la pull request pour les 4 avis « modérés » récents sur des outils de construction, sans lien avec ce changement).
