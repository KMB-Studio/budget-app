# Fiche de relecture — étape 2, temps 2B, lot 2B-2 (déplacements d'argent)

**À lire en 5 minutes.** Ce lot ne change **rien** dans l'application : aucun écran, aucune sauvegarde, aucune table, aucune version. Le moteur reçoit un nouveau fait facultatif (les déplacements) et reste **pur et non branché**. Il n'y a donc **rien à essayer sur ton téléphone** : tout se vérifie par les tests et par ce document. Les lots 2B-3 et 2B-4 ne sont **pas commencés**.

## 1. Ce que tu peux vérifier sans rien installer

- Sur la page de la pull request, le contrôle **« Contrôles, tests et construction »** doit être **vert** (types, contrôle des données personnelles, tous les tests, construction, essais en navigateur).
- **Les 618 tests existants sont conservés, sans aucune modification** (aucun fichier de test existant n'est touché) ; **150 tests** s'y ajoutent (**768** au total), répartis en cinq fichiers nouveaux dans `tests/unit/moteur/` (plus un fichier d'aides) : `deplacements-scenarios` (36), `deplacements-origine-et-annulation` (13), `deplacements-garde-fous` (22), `deplacements-versement-prevu-et-inverse` (7), `deplacements-ordre-et-deficit` (9), `deplacements-proprietes` (9), `deplacements-defauts-volontaires` (54).
- Résultats de ma session : contrôle des données OK, types OK, **768 / 768** tests unitaires (à confirmer sur la pull request), construction OK, **188 / 188** essais en navigateur.

## 2. Les scénarios du lot reproduisent tes chiffres (jeu de départ : reste libre 322,32 €)

| Scénario | Résultat attendu (copié de tes documents) | Test |
|---|---|---|
| S-40, S-41, S-42 | reste libre **272,32 €**, courses **550,00 €** · **362,32 €**, courses **460,00 €** · reste libre **inchangé**, courses **470,00 €**, vêtements **180,00 €** | `deplacements-scenarios` |
| S-43, S-44 | **222,32 €**, épargne + 100,00 €, aucune dépense · **422,32 €**, revenus inchangés (un apport d'épargne n'est pas un revenu) | `deplacements-scenarios` |
| S-45, S-46 | imprévus **0,00 €**, reste libre **inchangé** · courses **580,00 €**, reste libre **inchangé** | `deplacements-scenarios` |
| S-47 | retrait d'espèces : **aucun effet, aucune dépense** | `deplacements-scenarios` |
| S-48, S-49 | **322,32 €** (le calcul faux donnerait 122,32 €) · **272,32 €** | `deplacements-scenarios` |
| S-219 (a, b, c) | proposé avec suggestion (K15), rien de rattaché seul ; **322,32 €** · **122,32 €** (« c'est distinct ») · **272,32 €** | `deplacements-scenarios` |
| S-53 | vêtements **350,00 €**, courses + 100,00 €, reste libre inchangé | `deplacements-scenarios` |
| S-216 (a à f) | courses **1 320,00 €** dont **900,00 €** non confirmés, réellement disponible **420,00 €** ; le sûr part d'abord ; reste libre **372,32 €** puis **22,32 €** | `deplacements-scenarios` |
| S-223 (variante) | « Quotidien » **145,00 €**, reste libre **582,32 €** ; périodes 1 à 3 inchangées au centime | `deplacements-scenarios` |
| S-224 (g) | reste libre de mai **862,32 €** ; après la correction de date : K17, aucun reste libre, déplacement **non modifié** (R12.3) | `deplacements-scenarios` |

## 3. Tes quatre choix (A, A, A, A) sont testés

- **M4 (même jour)** : les dépenses d'abord ; chiffres identiques quel que soit l'ordre (302,32 € dans les deux cas), seule l'alerte K17 change.
- **M5 (« je garde »)** : lève l'alerte de ce déplacement **seul**, **aucun chiffre ne change** (862,32 €) ; elle **revient** si la couverture change (30,00 € au lieu de 0,00 €) ; corriger la date ou annuler redonne 862,32 €.
- **M6 (origine)** : 350,00 € vers « Quotidien » = 200,00 € sûrs d'avril puis 150,00 € non confirmés de mars ; confirmer mars rend tout sûr ; une somme venue du reste libre se comporte comme une dotation de la période du déplacement.
- **M7 (reste libre négatif)** : 400,00 € du reste libre (322,32 €) → **− 77,68 €** exact, avertissement, **pas de K17**, période pas « à vérifier ».

## 4. Tes trois précisions du 9 décembre 2026 (17 h 30 UTC)

- **Origine et statut sur plusieurs déplacements successifs** (`deplacements-origine-et-annulation`) : A → B → C ; A → reste libre → B ; **par l'épargne d'un mois à l'autre** ; une chaîne **budget → reste libre → épargne → budget → budget** où le total non confirmé reste **300,00 €** à chaque étape ; **seule la confirmation de la période d'origine rend une somme sûre**, où qu'elle soit.
- **Annuler ≠ sens inverse** : annuler rend **exactement** les périodes d'avant (identiques au caractère près, et sur 20 000 tirages) ; un déplacement en sens inverse laisse les **deux** dans l'historique et la composition peut changer (le sûr repart d'abord).
- **Double comptage** (nouveaux points de vigilance obligatoires, `decisions.md`) : un **apport d'épargne** saisi aussi comme revenu, un **retrait d'espèces** saisi aussi comme dépense. Le moteur ne peut **pas** les voir (deux saisies qui ne se ressemblent pas) : ils sont **écrits**, pas résolus.

## 4 bis. Vérification demandée le 9 décembre 2026 (18 h 19 UTC) : un versement qui réalise le prévu, puis le déplacement inverse le même jour

`deplacements-versement-prevu-et-inverse` (7 tests, chiffres calculés à la main **avant** de lancer les tests) : **aucun double comptage**.

- **Rattaché au prévu (200,00 €) puis 200,00 € rendus** : reste libre **522,32 €** (322,32 + 200,00 : l'argent prévu a été mis de côté, puis repris), **une seule ligne d'épargne** (200,00 €), apport d'épargne **200,00 €**, équation vraie au centime, aucune alerte, résultat identique quel que soit l'ordre des identifiants.
- **Sans réponse** : seul le **premier** est proposé (K15), jamais l'inverse, aucun reste libre ; **tu rattaches** : 522,32 € ; **« c'est distinct »** : 322,32 € (le prévu et le versement distinct comptés **une fois** chacun).
- **Balayage** (montants 50,00 / 200,00 / 250,00 / 400,00 €, trois jours) : rattaché ≥ prévu : **522,32 €** ; rattaché **inférieur** au prévu (ligne non terminée, règle R1.6) : 322,32 + m, le prévu reste réservé ; distinct ou sans ressemblance : **322,32 €**.
- **Annuler le versement** n'est pas faire l'inverse : le prévu redevient « à faire » (322,32 €), sans apport ni alerte ; annuler les deux = jamais saisis.
- **Au passage, une erreur de MON calcul à la main** (pas du moteur) : pour un versement rattaché **inférieur** au prévu, j'avais compté que la différence revenait dans le reste libre ; la règle validée R1.6 dit que le prévu reste réservé tant que la ligne n'est pas déclarée terminée. Le moteur appliquait la règle ; j'ai corrigé mon attendu.
- Les tirages au hasard comparent aussi « reste libre → épargne puis retour » à la situation sans les deux (montants identiques).
- **Limite écrite** : un apport d'épargne dont le versement a été annulé reste permis (aucune limite côté épargne avant le temps 2C).

## 4 ter. Condition du propriétaire sur l'ordre des déplacements (9 décembre 2026, 19 h 36 UTC) : jamais de déficit masqué, jamais d'opération modifiée

`deplacements-ordre-et-deficit` (9 tests, écrits **avant** toute correction ; chiffres calculés par un simulateur indépendant qui essaie **tous les ordres**) :

- **K17 est donnée exactement quand aucun ordre ne couvre tout** (4 000 situations de 1 à 5 déplacements, identifiants renommés) ; un **déficit net** est toujours un **dépassement exact** payé par le reste libre, avec une alerte et **aucun reste libre affiché** ; un cycle sans argent (« A → B » puis « B → A », A et B vides) **ne crée aucun argent** ; un déficit du **reste libre** reste exact et avertit, dans les deux ordres d'identifiants.
- **Les opérations enregistrées ne sont jamais modifiées** : faits **entièrement gelés** (toute modification lèverait une erreur), 2 000 situations ; chaque déplacement du résultat a **exactement** la date, le montant, le sens et l'identifiant saisis, aucun n'est perdu ni ajouté ; « je garde », « rattacher » et « annuler » rendent de **nouveaux** faits.
- **Un défaut trouvé par ces tests, et corrigé** : mon ordre « le premier déplacement couvert » pouvait mener à une **impasse** et donner une **alerte K17 inutile selon les identifiants** (4 déplacements, 3 budgets : A 20,00 €, B 60,00 €, C 20,00 € ; A → C 25,00 ; B → A 30,00 ; A → B 40,00 ; C → A 30,00 ; un ordre couvre tout et laisse A 15,00 €, B 70,00 €, C 15,00 €). **Jamais un déficit masqué** (une alerte absente prouvait toujours qu'un ordre existait), mais **mon affirmation « K17 ne signale que ce qu'aucun ordre ne couvrirait » était fausse** au moment où tu as confirmé ton choix. Le moteur essaie maintenant **tous les ordres** ; le test était rouge avant la correction, vert après.
- **Limite écrite** : au-delà de **six** déplacements à la même date, l'ordre est glouton : **jamais de déficit masqué** (testé), mais l'alerte peut être inutile ; à revoir avec les **chaînes complexes du lot 2B-4** (inscrites).

## 5. Les garanties vérifiées à chaque exécution

- **20 000 situations tirées au hasard** à chaque exécution (graine fixe ; modifiable avec `KOMBIEN_CAS_ALEATOIRES`) ; **un million** a été essayé lors de la vérification (6 minutes) **sans aucun contrôle en défaut** : équation de conservation vraie au centime, reste libre exact, couverture toujours dite (K17), aucun déplacement perdu ni compté deux fois, **jamais une somme non confirmée devenue sûre**, jamais un montant négatif dans un budget. Les tirages **exercent vraiment** K17, K15, les apports d'épargne, les versements budgets → épargne, le non confirmé, l'annulation, les déplacements hors périodes, l'avertissement, « je garde », le rattachement et le reste libre négatif (le test échoue sinon).
- **Huit propriétés de plus** : l'ordre des faits est indifférent ; le résultat d'une période ne dépend pas de la durée demandée ; **annuler = ne l'avoir jamais saisi** ; un déplacement n'est **jamais** une dépense ni un revenu ; les confirmations ne changent que la répartition sûr / non confirmé ; « je garde » ne change aucun chiffre ; le total non confirmé ne change jamais par un déplacement ; **un déplacement puis son contraire le même jour redonnent les montants de départ** (restants, reste libre, dépassements) tout en gardant les deux dans l'historique.
- **Les tests savent échouer** : **54 vérifications** (dont **52 défauts fabriqués exprès**) : centime perdu, budget négatif, somme non confirmée devenue « réellement disponible » ou « blanchie », origine perdue, déplacement compté comme dépense ou comme revenu, apport d'épargne oublié dans l'équation, espèces comptées comme dépense, déplacement perdu, doublé, annulé qui laisse une trace, K17 effacée ou inventée, K15 effacée, déplacement rattaché seul, « en banque », fiabilité « certain »… sont tous **détectés**. En les écrivant, **deux contrôles se sont révélés trop faibles** (un déplacement annulé proposé au rapprochement ; une alerte K15 effacée ; une somme non confirmée « blanchie » par un déplacement sortant) : ils ont été **renforcés dans le contrôleur de test**, sans toucher au moteur.
- **Des faits invalides sont refusés** avec un message clair (montant nul, négatif ou non entier, identifiant en double, extrémité inconnue, budget inexistant ou archivé comme destination, champ inconnu, « solde »…).
- **Le code lui-même** est contrôlé : le nouveau fichier n'importe que du moteur, ne divise jamais un montant et n'emploie aucun mot interdit (« en banque », profil, âge, objectif…).

## 6. Ce que ces tests ne prouvent pas — et un écart de méthode

- **Écart de méthode à connaître** : dans ma séance, j'ai écrit le moteur **avant** les tests (je t'avais annoncé « tests d'abord »). Les chiffres attendus des scénarios viennent de **tes documents validés** et de mon calcul à la main fait **avant** de regarder la sortie du moteur ; **aucun chiffre attendu n'a été modifié pour suivre le moteur** (les erreurs corrigées en cours de route étaient des erreurs de calcul ou d'écriture dans mes propres tests, pas dans les chiffres validés). Je te le dis pour que tu puisses en tenir compte dans ta relecture.
- Les chiffres viennent de **tes documents** ; la cohérence avec **de vraies saisies** n'est pas prouvée.
- **Les cinq points de vigilance obligatoires** restent en vigueur avant tout raccordement : (1) double comptage reçu ≠ prévu (K13 / K14 / K15 / K18 aveugles au-delà de 15 % / 40 %) ; (2) rattachements au-delà de 366 jours ; (3) seuils de détection provisoires ; **(4) apport d'épargne saisi aussi comme revenu ; (5) retrait d'espèces saisi aussi comme dépense.**
- Aucune limite côté épargne avant le temps 2C (pas de solde) ; l'heure d'un déplacement est inconnue.
- **M4 et l'ordre d'un même jour : deux choses distinctes (clarification du 9 décembre 2026, 18 h 19 UTC).** (1) **M4, validé** : le même jour, les **dépenses passent TOUJOURS avant** les déplacements ; le moteur ne cherche **jamais** un ordre favorable entre une dépense et un déplacement (exemple testé : un budget de 500,00 €, une dépense de 450,00 € et un déplacement de 100,00 € le même jour : le déplacement n'est couvert qu'à 50,00 € et K17 le signale, alors que passé en premier il aurait été couvert). (2) **Autre chose, que M4 ne dit pas** : quand **plusieurs déplacements** portent la **même date** (l'heure est inconnue), le moteur les passe dans l'ordre qui les couvre le mieux (à égalité : l'ordre des identifiants), pour ne signaler en K17 que ce qu'**aucun ordre** ne couvrirait. C'est un **choix de réalisation** que je n'avais pas présenté avant la programmation ; **confirmé par le propriétaire le 9 décembre 2026 (19 h 36 UTC) à condition de ne jamais masquer un déficit réel ni modifier les opérations enregistrées** (section 4 ter). Le mot « favorable » de la version précédente de cette fiche mélangeait les deux, d'où l'apparente contradiction ; **le code applique M4 tel que validé**.
- Aucun écran, aucun texte final, aucune interface : ce sera l'étape 3.
