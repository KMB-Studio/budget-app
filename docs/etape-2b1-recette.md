# Fiche de relecture — étape 2, temps 2B, lot 2B-1 (budgets et dépenses)

**À lire en 5 minutes.** Ce lot ne change **rien** dans l'application : aucun écran, aucune sauvegarde, aucune table, aucune version. Le moteur reçoit de nouveaux faits (budgets, dépenses, confirmations) et reste **pur et non branché**. Il n'y a donc **rien à essayer sur ton téléphone** : tout se vérifie par les tests et par la page de la pull request.

## 1. Ce que tu peux vérifier sans rien installer

- Sur la page de la pull request, le contrôle **« Contrôles, tests et construction »** doit être **vert** (types, contrôle des données personnelles, tous les tests, construction, essais en navigateur).
- **Les 479 tests existants sont conservés, sans aucune modification** ; **139 tests** s'y ajoutent (**618** au total) : 108 pour le lot, 31 après la vérification du 9 décembre 2026 (dont 2 tests de bornes pour R5.9 : 366 / 367 jours et 45 / 46 jours). Huit fichiers nouveaux dans `tests/unit/moteur/` : `budgets-scenarios-base`, `budgets-scenarios-nouveaux`, `budgets-methodes-et-dates`, `budgets-proprietes`, `budgets-defauts-volontaires`, `budgets-garde-fous`, `budgets-verifications-cloture` et l'aide `aides-budgets`.

## 2. Les 19 scénarios du lot reproduisent tes chiffres

| Scénario | Résultat attendu (copié de tes documents) | Test |
|---|---|---|
| S-01 | reste libre **322,32 €** | `budgets-scenarios-base` |
| S-02, S-03 | courses **450,00 €** · hors budget **297,32 €** | `budgets-scenarios-base` |
| S-04, S-05 | dépassement **60,00 €**, reste libre **262,32 €** (équation **3 500,00 €** à la main) · **237,32 €** | `budgets-scenarios-base` |
| S-51, S-52, S-55 | cumul **150 / 300 / 450**, **600,00 €** disponibles · restant **200,00 €** · **120,00 €** restent affectés au budget archivé | `budgets-scenarios-base` |
| S-200, S-201, S-202 (part budgets) | **10,00 € puis 20,00 €** · **70,00 €** · août **− 200,00 €**, septembre **− 100,00 €** | `budgets-scenarios-base` |
| S-209 (a à d) | courses **1 320,00 €** dont **900,00 €** non confirmés ; **840,00 €** ; **320,00 €** ; confirmation de mai qui tombe | `budgets-scenarios-nouveaux` |
| S-214, S-215 | K16, aucun reste libre, puis imprévus **70,00 €**, **322,32 €** · budgets **850,00 €**, **382,32 €**, **357,32 €**, **60,00 €** restent affectés | `budgets-scenarios-nouveaux` |
| S-217 (a à e) | **318,22 €** · **228,22 €** · aucune alerte · à 80 jours sans suggestion · dépense ventilée part par part (**94,10 + 65,90 = 160,00 €**) | `budgets-scenarios-nouveaux` |
| S-218 (a à f) | restant **453,20 €**, doublon sans effet sur le reste libre, un groupe une alerte, rien supprimé seul | `budgets-scenarios-nouveaux` |
| S-222 et S-120 | ticket de **92,50 €** : courses **435,00 €**, achats personnels **45,00 €**, vêtements **137,50 €** | `budgets-scenarios-nouveaux` |
| S-223 | **392,72 € · 580,82 € · 577,32 € · 582,32 €** ; historique inchangé au centime ; **3 525,00 €** | `budgets-methodes-et-dates` |
| S-224 (a à f) | **260 + 600 = 860,00 €**, réellement disponible **560,00 €** ; mai **+ 70,00 €** ; retour en arrière à l'identique | `budgets-methodes-et-dates` |

**Pas dans ce lot** (c'est le 2B-2) : S-216 et S-224 (g) (déplacements, K17) ; la variante de S-223 où tu déplaces les 25,00 € restants.

## 3. Tes trois choix (A, A, A) et tes deux précisions sont testés

- **Tranches de période** (point 1) : exemples 1 et 2 ; une dépense entame le sûr d'abord, puis le non confirmé ; le temps ne rend rien sûr.
- **Date d'effet** (point 2) : le 20 mai est **refusé** (jamais décalé) ; « la courante » 432,32 → 522,32 € (+ 90,00 €), « la suivante » 582,32 € ; **sur 1 500 situations**, changer de budgets ne modifie jamais une période terminée.
- **Dépense avant le début du suivi** (point 3) : 105,00 € listés à part, rattachables sur ton choix, **vraie date conservée**, retour à l'identique, total identique.
- **Un budget n'est pas un compte** : aucun champ « solde » accepté, chaque montant porte sa nature, aucune formule « en banque » (contrôle du code et de **chaque** résultat des tirages au hasard).

## 4. Les garanties vérifiées à chaque exécution

- **20 000 situations tirées au hasard** (graine fixe) : aucune dépense perdue ni comptée deux fois, aucun montant négatif, le non confirmé jamais plus grand que le cumulé, le cumulé d'une période est le restant de la précédente, l'équation de conservation vraie au centime. Les tirages **exercent vraiment** dépassements, non confirmé, dépenses à part, K14, K16 et doublons (le test échoue sinon).
- **Six propriétés de plus** : l'ordre des faits est indifférent ; le résultat d'une période ne dépend pas de la durée demandée ; les confirmations ne changent **jamais** le total, le reste libre, les dépassements ni les restants ; tout confirmer remet le non confirmé à zéro ; un changement de budgets ne touche pas les périodes closes ; compter une dépense dans la première période est réversible.
- **Les tests savent échouer** : **27 défauts fabriqués exprès** (dépense perdue ou doublée, centime perdu, date modifiée, restant négatif, dépassement non payé, somme non confirmée présentée comme sûre, « en banque », fiabilité « certain »…) sont tous **détectés**.
- **Des faits invalides sont refusés** avec un message clair (dotation négative, part nulle, date impossible, instant invalide, ticket inconnu, champ inconnu, date d'effet au milieu d'une période…).

## 5. Ce que ces tests ne prouvent pas

- Les chiffres viennent de **tes documents** ; la cohérence de ces chiffres avec **de vraies saisies** n'est pas prouvée.
- **Les trois points de vigilance restent obligatoires** : K14 ne voit rien au-delà de 15 % / 40 % d'écart ; rien n'est proposé au-delà de 366 jours ; **tous les seuils sont provisoires**, à vérifier sur de **vraies saisies** avant tout raccordement.
- Une charge **sans catégorie** rend la période « à vérifier » (K18) dès qu'une dépense avec catégorie y est comptée : **à confirmer** par toi (voir `decisions.md`, 9 décembre) ; K16 est levé dès qu'un chevauchement existe, même sans dépense.
- De paie à paie, **tant qu'aucune paie n'est saisie**, une période **provisoire** (marquée `periodeProvisoire`) est ouverte par le temps 2A et y compte les dépenses ; une fois la paie saisie, les dépenses d'avant passent « à part » avec leur vraie date : à expliquer à l'écran.
- Le report du déficit (S-50, S-54) est le temps 2C : au 2B-1, un reste libre négatif reste dans sa période.
- Aucun écran, aucun texte final, aucune interface : ce sera l'étape 3.

## 6. Vérification du 9 décembre 2026 (avant clôture) — `budgets-verifications-cloture`

- **A. Avant la première paie** : 300 dates de dépense tirées avant, dans et après les périodes, avec ou sans le choix « première période », dans quatre configurations (mois civil, jour choisi, paie à paie sans paie saisie, paie à paie avec paie saisie) : **jamais une période de plus, de moins, étendue ou déplacée** ; la vraie date est toujours conservée.
- **B. Charges sans catégorie** : le trou existait (aucune alerte) ; les tests **échouent sur l'ancien moteur et passent sur le nouveau** (6 tests rouges avant correction). Un contrôle indépendant (`verifierInvariantsBudgets`) vérifie après **chaque** calcul des 20 000 tirages qu'aucun reste libre n'est donné dans ce cas.
- **C. Déficits** : reste libre négatif exact (− 77,68 €, − 97,68 €, − 171,78 €, − 267,68 €), équation vraie au centime, restants de budgets jamais négatifs, causes lisibles, aucun report automatique, `null` jamais confondu avec un déficit ; les tirages au hasard contiennent des restes libres négatifs (le test échoue sinon).
- **Tes deux conditions sur K18 (9 décembre, 14 h 59 UTC)** : la saisie n'est **jamais** bloquée (toutes les dépenses sont acceptées et comptées, seul le reste libre est retenu) ; **une seule alerte par charge**, même sur plusieurs périodes (un défaut trouvé et corrigé : deux alertes dans une période longue qui contient deux échéances de la même charge) ; **un geste** (indiquer la catégorie de la charge) lève tout partout ; la période provisoire est marquée à chaque calcul. Le reste est une exigence d'écran (cahier V1.16, section 3 duodecies.3).
