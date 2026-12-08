# Fiche de relecture — étape 2, temps 2A (revenus, périodes, charges)

**À lire en 5 minutes.** Ce temps ne change **rien** dans l'application : aucun écran, aucune sauvegarde, aucune table, aucune version. C'est le **calculateur** (le « moteur ») qui est écrit et testé, **sans être branché**. Il n'y a donc **rien à essayer sur ton téléphone ni sur ton ordinateur** ; ce qu'il faut regarder, ce sont les **résultats des tests**.

## 1. Ce que tu peux vérifier sans rien installer

- Sur la page de la pull request, le contrôle **« Contrôles, tests et construction »** doit être **vert**. Il lance : le contrôle des données personnelles, les types, **tous les tests** (les anciens et les nouveaux), la construction du site et les essais en navigateur.
- Les **anciens tests sont tous conservés** (197 avant ce temps) ; **288 tests du moteur** s'y ajoutent (**485** au total : 131 du premier rendu, 103 des quatre vérifications du 8 décembre et 54 des corrections du 8 décembre après ta validation du cahier V1.9).

## 2. Les chiffres de tes documents sont-ils reproduits ?

| Ce que tu as validé | Résultat attendu | Test |
|---|---|---|
| Jeu de départ commun (S-01 en partie) | reste libre **322,32 €** chaque mois | `charges.test.ts` |
| Couple, mois civil (S-20) | **554,50 € · 722,40 € · 600,00 €** | `revenus.test.ts` |
| Couple, jour choisi 26 (S-21) | **554,50 € · 722,40 € · 600,00 €** (31 et 28 jours) | `revenus.test.ts` |
| Couple, de paie à paie (S-22) | mêmes résultats (31 et 29 jours) | `revenus.test.ts` |
| Paie en avance (S-23), estimer puis confirmer (S-24), acompte et solde (S-25) | **722,40 / 600,00** · **600,00 → 574,50** · **600,00 puis 580,00** | `revenus.test.ts` |
| Rattachement par date réelle (S-26), total identique (S-27) | **− 789,90 / 2 112,30** · **10 276,90 €** des deux façons | `revenus.test.ts` |
| Aide au logement (S-28, S-29) | même reste libre **600,00 €** | `revenus.test.ts` |
| Fin d'un crédit (S-30, S-31), trimestrielle (S-32), annuelle (S-33) | **572,32 €** et **3 000,00 €** · **322,32 €** · **202,32 €** · **− 277,68 €** | `charges.test.ts` |
| Argent de poche chaque lundi (S-200) | **4 puis 5** versements : **10,00 €** puis **20,00 €** | `revenus.test.ts` |
| Cadeau imprévu (S-201), étudiant et bourse (S-202) | **70,00 €** · août **− 200,00 €**, septembre **− 100,00 €** | `revenus.test.ts` |
| Zéro ou deux échéances (S-210) | **1 600,00 € puis 300,00 €**, moyenne **950,00 €** ; avec rattachement : **950,00 €** deux fois | `charges.test.ts` |
| Période très longue, sans plafond (CP-01, T1) | **2 loyers : − 800,00 €** ; **3 : − 1 900,00 €** ; **4 : − 3 000,00 €** | `charges.test.ts` |
| Changement de type de période (CP-03) | **300,00 € · 2 200,00 € (34 jours) · 300,00 €** | `charges.test.ts` |
| Salaire reçu avant l'ouverture (CP-04), revenu nul (CP-05), dates inconnues (CP-06) | **554,50 / 722,40** · **− 1 300,00 €** · **600,00 €** | `revenus.test.ts` |
| Paiement sans échéance (CP-16) | **318,22 €** des deux façons (après confirmation « c'est une autre facture », K13) | `charges.test.ts` |
| Factures de toute périodicité (CP-18) | **11 échéances, 1 195,00 €** sur l'année | `charges.test.ts` |
| **Balayage des 961 combinaisons** (S-210 d) | **46 128 périodes : 46 054 à une échéance, 37 à zéro, 37 à deux** ; 955 combinaisons toujours à une | `proprietes.test.ts` |

## 3. Les garanties vérifiées à chaque exécution

- **Aucun centime perdu, aucun versement perdu ou compté deux fois, aucune échéance oubliée** : **20 000 situations tirées au hasard** à chaque exécution (graine fixe, donc reproductibles) ; **un million** a aussi été exécuté avec succès le 8 décembre (après les corrections aussi).
- **Un montant inconnu n'est jamais compté zéro** (calcul partiel, avec ce qui manque) ; **un zéro connu se calcule**.
- **L'ordre de saisie est indifférent** ; **recalculer donne le même résultat** ; **le profil ne change jamais un calcul** (1 080 combinaisons).
- **Les tests savent échouer** : 42 défauts fabriqués exprès (échéance oubliée, double comptage, centime perdu, inconnu compté zéro, plafond à deux, reste libre malgré une liste incomplète, versement orphelin non signalé, revenu inventé, prime saisie doublée non signalée, complétude datée mal appliquée…) sont **tous détectés**.
- **Le moteur est pur et non branché** : ni horloge, ni hasard, ni stockage, ni écran, ni âge ni profil ; **aucun fichier de l'application ne l'utilise** ; **aucune dépendance ajoutée**.

## 3 bis. Les quatre vérifications que tu as demandées (8 décembre)

Détail, preuves et décisions : **`docs/etape-2a-verifications.md`**. En bref :
1. **Prévisions** : de paie à paie, les périodes suivantes peuvent être calculées (option `avecPrevisions`), avec des bornes **prévisionnelles** tirées des dates habituelles du salaire, **sans inventer de revenu**, recalculées quand le salaire arrive à une autre date.
2. **Changement de date** : si la date d'une règle change après des paiements, le moteur **voit** que le même argent risque d'être compté deux fois (période « à vérifier », aucun reste libre), **propose** le rattachement sans le faire seul, et permet de **déplacer une seule échéance sans changer sa clé**. Le résultat ne dépend plus de la durée demandée.
3. **Réserves** : le moteur donne, pour **toutes** les fréquences (bimestrielle, trimestrielle, semestrielle, annuelle, tous les N mois, dates saisies), ce qu'une réserve exigera. Le **calcul** reste au temps 2C ; une **règle R8 étendue** est proposée.
4. **Listes incomplètes** : sans « c'est tout » (ou « aucun ») pour les revenus, les charges, l'épargne et les budgets, **il n'y a jamais de reste libre** ; la fiabilité n'est jamais « certaine » à ce stade.

## 3 ter. Les corrections que tu as demandées après la V1.9 (8 décembre, 11 h 09 UTC)

Détail : **`docs/etape-2a-corrections.md`**. En bref :
1. **Primes, 13ᵉ mois, charges saisies à la main** : si une prime est prévue puis saisie, ou une charge payée sans être rattachée, le moteur le **voit** (K13), **n'affiche aucun reste libre** et **propose** le rattachement ; il ne l'impose jamais ; « c'est une autre rentrée » se confirme une fois pour toutes.
2. **Au-delà de 45 jours** : une échéance voisine libre, même éloignée (jusqu'à 366 jours), est **proposée** (jamais suggérée) et la période reste « à vérifier ».
3. **Prévisions de paie à paie** : les autres revenus du foyer (deuxième salaire, primes prévues) y sont déjà pris en compte ; test ajouté.
4. **Complétude** : sans date, acceptée comme avant ; avec des **déclarations datées**, les anciens bilans gardent leur fiabilité quand une liste est rouverte.
5. **Économies existantes** : le moteur n'en a pas besoin ; les refuser ne bloque jamais le budget courant.

## 4. Ce que je te demande de relire (11 choix de réalisation + 7 décisions)

Ce sont des détails que les règles ne donnaient pas mot pour mot. Ils sont listés dans `docs/moteur-etape-2a.md`, section « Choix de réalisation à relire ». Les trois qui comptent le plus :
1. **« C'est complet »** : c'est **toi** qui le dis (un geste), comme pour l'acompte et le solde.
2. **Changement de type de période** : la période en cours est **prolongée ou raccourcie** jusqu'à la date d'effet ; un effet dans une période **déjà terminée est refusé**.
3. **Paie à paie** : le revenu principal **ouvre** sa période ; les périodes suivantes ne sont calculées que si l'écran le demande, avec des bornes **prévisionnelles** (décision D-A2).

Les sept décisions **D-A1 à D-A7** (prévisions, K12, rayon de 45 jours, règle R8 étendue, complétude non datée, première période partielle) sont dans `docs/etape-2a-verifications.md` ; tu les as validées le 8 décembre avec les corrections ci-dessus. Les **seuils de K13** (45 jours, 15 %, 40 %, 5 %, 15 jours) sont **provisoires** : à confirmer avec l'écran de saisie.

## 5. Ce qui n'est PAS fait (volontairement)

Budgets, dépenses, déplacements, remboursements, bons d'achat (temps 2B) · report, provisions, épargne réelle, bilans, fiabilité et bornes (temps 2C) · les sept sujets inscrits dans `docs/etape-2-regles-a-venir.md` · laboratoire OCR · questionnaire · écrans. **Rien de tout cela ne démarre sans ton autorisation.** Aucune fusion n'est faite à ta place.
