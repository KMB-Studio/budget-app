# Étape 2 — règles à écrire plus tard (inscrites le 8 décembre 2026, **rien n'est programmé**)

Demande du propriétaire (8 décembre 2026) : inscrire ces sept sujets **pour les prochaines étapes**, sans les programmer maintenant. Chacun devra d'abord devenir une **règle écrite et validée**, avec ses scénarios, avant tout code. Les références (QC-xx) sont celles du cahier des charges V1.9 / V1.10, section 3 quinquies. Temps 2B et 2C : **pas sans autorisation explicite.**

| # | Sujet | Temps prévu | Ce que la règle devra garantir |
|---|---|---|---|
| 1 | **Provisions généralisées à toutes les fréquences pertinentes** (R8 généralisée, D-A5 validée, QC-06) : bimestrielle, trimestrielle, semestrielle, annuelle, tous les N mois, dates saisies une à une ; cas CP-19 à CP-24 | 2C | Tenir compte des **sommes déjà mises de côté** (R8.12), des **dates réelles** de paiement et des **régularisations** (facture réelle différente de la provision : écart annoncé, jamais perdu ni compté deux fois) ; une réserve ne bouge jamais sans l'accord de l'utilisateur |
| 2 | **Équivalents mensuels et coûts annuels** (« R21 bis », QC-05) | 2C | Coût annuel = échéances des 12 mois suivants ; équivalent mensuel « environ » ; montants inconnus exclus et signalés, estimés marqués ; **information seulement**, jamais dans le reste libre |
| 3 | **Remboursements liés aux charges** (régularisations en faveur de l'utilisateur, QC-07) | 2B | Jamais un revenu négatif ; remboursement lié à une charge : même période, il la réduit ; autre période, enregistré à sa date, coût net conservé (comme R9.3) |
| 4 | **Analyse simultanée des projets** (« R24 », QC-12) | 2C (le plus lourd) | **Un même euro n'est affecté qu'à un projet par période** ; capacité = faits déclarés seulement (jamais une moyenne) ; ordre = priorité choisie ; « informations insuffisantes » plutôt qu'une promesse ; propositions jamais appliquées seules |
| 5 | **Rattachement d'un ticket retrouvé à une dépense existante** (« R5.8 », QC-13) | 2B (le scanner lui-même : étape 6) | Le ticket **complète** la dépense (jamais une seconde) ; si total ou date diffèrent, l'utilisateur choisit ; correction rétroactive R12 ; jamais rattaché à deux dépenses |
| 6 | **Observation sur un cycle complet** (précision de R13, QC-09) | 2C | Une **première période partielle n'est pas une observation** : aucune suggestion tirée de quelques jours (sauf choix explicite, marqué « sur N jours ») ; aucune conclusion trompeuse (R21.2 : aucune extrapolation) |
| 7 | **Proposition facultative d'une première sauvegarde à la fin du questionnaire** (QC-22) | Étape 3 (écran, sans code de moteur) | Proposée, **jamais imposée ni bloquante** ; utilise la sauvegarde chiffrée existante ; ne promet ni durée ni synchronisation ; rappel de 15 jours inchangé |

## Principes communs (déjà validés)
- Le moteur **n'impose rien** : il détecte, propose, et l'utilisateur choisit (comme `appliquerRapprochements`).
- Un montant **inconnu n'est jamais zéro** ; une règle incertaine ne donne **jamais** un reste libre présenté comme fiable.
- Le profil, l'âge et le niveau d'accompagnement **n'entrent dans aucun calcul** (R22).
- Les règles V2.1 validées ne sont **pas** modifiées par ce document : il ne fait que **lister** ce qui reste à écrire.
