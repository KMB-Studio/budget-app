# Moteur financier — étape 2, temps 2B, lot 2B-2 (déplacements d'argent) : notes de réalisation

Lot **autorisé seul** par le propriétaire le 9 décembre 2026 (15 h 38 UTC), puis **programmé** après la validation des quatre points de modèle (M4, M5, M6, M7 = A, A, A, A : `lot-2b-2-points-de-modele.md`) et de trois précisions, le 9 décembre 2026 à 17 h 30 UTC. **Le moteur reste pur et non branché sur l'application** : aucun écran, aucune sauvegarde, aucune table, aucune version modifiée. Les **2B-3** (remboursements, bons, avoirs) et **2B-4** (chaîne complète, preuves) **ne sont pas commencés** : une autorisation explicite chacun.

## Ce que le lot ajoute

| Besoin | Où |
|---|---|
| Déplacements entre le reste libre, les budgets et l'épargne (R6, S-40 à S-49) | `src/engine/budgets.ts` ; types dans `src/engine/budgets-types.ts` (`Deplacement`, `DeplacementPeriode`, `DeplacementsPeriode`) |
| Morceaux d'argent avec leur période d'origine (`Morceau`, `prelever`, `fusionnerMorceaux`) | `src/engine/deplacements.ts` |
| K17 : déplacement non couvert à sa date ; « je garde » (M5) | `budgets.ts` (`gardeCouvertA`, `appliquerChoixDeplacements`) |
| K15 : déplacement vers l'épargne qui ressemble à un versement prévu, proposé, jamais rattaché seul | `budgets.ts` (même contrôle que K13, aucun doublon de code) |
| Annulation (corbeille) distincte du sens inverse | champ `annule`, `appliquerChoixDeplacements` (genre `annuler`) |
| Retrait d'espèces : aucun effet | fait facultatif `especesRetirees` (aucun portefeuille d'espèces) |

## Comment c'est branché (sans toucher au reste)

- Nouveau fait **facultatif** `deplacements` dans `FaitsBudgets` (avec `deplacementsDistincts` et `especesRetirees`) : **sans lui, rien ne change** (les 618 tests existants passent sans aucune modification, aucun n'a été touché).
- Le calcul du temps 2A et l'extension du 2B-1 sont **réutilisés** : un déplacement du reste libre vers l'épargne devient un **versement d'épargne dérivé** (`deplacement:<id>`) que le temps 2A sait déjà traiter (K13) ; K13 est simplement renommé **K15** quand il parle d'un déplacement. Aucun seuil n'est dupliqué.
- **Équation de conservation étendue**, au centime : revenus + cumulés entrants + **apports d'épargne** = charges + épargne prévue + dépenses (dans les budgets et hors budget) + restants + reste libre + **versements budgets → épargne**.
- Un déplacement n'est **jamais** une dépense ni un revenu (R6) : il ne change aucun total de dépenses ni de revenus (vérifié à chaque calcul).

## Le modèle en bref

- **Même jour (M4, validé)** : les **dépenses passent TOUJOURS d'abord**, les déplacements ensuite ; aucun ordre « favorable » n'est cherché entre une dépense et un déplacement. **Entre eux**, des déplacements de la même date (heure inconnue) sont passés dans l'ordre qui les **couvre le mieux** : **tous les ordres sont essayés** (jusqu'à six déplacements à la même date), à égalité l'ordre des identifiants. **Confirmé par le propriétaire le 9 décembre 2026 (19 h 36 UTC) À CONDITION de ne jamais masquer un déficit réel ni modifier les opérations enregistrées** : (1) K17 est donnée **exactement** quand aucun ordre ne couvre tout ; un déficit net est toujours un dépassement exact payé par le reste libre, jamais caché ; (2) l'ordre est **interne au calcul** : date, montant, sens et identifiant d'un déplacement restent ceux qui ont été saisis (faits gelés dans les tests). **Défaut trouvé et corrigé en écrivant ces tests** : la première version passait « le premier déplacement couvert », ce qui pouvait mener à une impasse et donner une **alerte K17 inutile selon les identifiants** (jamais un déficit masqué) ; elle essaie maintenant tous les ordres. **Limite écrite** : au-delà de six déplacements à la même date, l'ordre est glouton (sûr : pas d'alerte ⇒ un ordre couvre tout ; mais l'alerte peut être inutile) : à revoir avec les **chaînes complexes du lot 2B-4**.
- **Origine et statut (M6 + précision 1)** : chaque somme déplacée est faite de **morceaux** (période d'origine, montant). Le statut « sûr » ou « non confirmé » n'est **jamais stocké** : il est recalculé à partir des confirmations de la période d'origine. Un budget donne **le sûr d'abord, le plus ancien d'abord** ; le reste libre et l'épargne redonnent **le non confirmé d'abord**, puis le sûr, puis l'argent « frais » (sans origine : il se comporte comme une dotation de la période du déplacement). Résultat : A → reste libre → épargne → B conserve l'origine et le statut ; seule la confirmation de la période d'origine rend une somme sûre, où qu'elle soit.
- **Couverture (M5)** : un déplacement hors d'un budget qui ne le couvre pas à sa date est expliqué (K17) ; ce que le budget n'a pas est un **dépassement payé par le reste libre** (R4.5), que les déplacements entrants remboursent ; « je garde » (`gardeCouvertA` = la couverture vue) lève l'alerte de ce déplacement **sans changer un chiffre** et **revient** si la couverture change.
- **Reste libre négatif (M7)** : un déplacement hors du reste libre au-delà de son montant est permis, le reste libre est négatif **exact**, avec un avertissement (`avertissementResteLibre`), sans K17. Le « non confirmé » porté par le reste libre est plafonné à `max(0, reste libre)` en fin de période.
- **Annulation (précision 2)** : un déplacement annulé donne **exactement** le résultat de son absence (aucune trace : ni versement, ni K15, ni K17, ni « hors périodes »). Un déplacement en sens inverse est un **nouveau** déplacement : les deux restent dans l'historique et la composition peut changer, le total non confirmé ne change pas.
- **Hors périodes** : un déplacement daté avant le début du suivi ou après les périodes calculées est accepté, **listé à part**, jamais compté. Vers un budget archivé ou inexistant à cette date : **refusé** ; depuis un budget archivé : permis.

## Limites connues (écrites, pas cachées)

- **Les trois points de vigilance du 2A restent obligatoires** (`decisions.md`) : K15 hérite de K13 (rien au-delà de 15 % / 40 % d'écart, 366 jours, seuils provisoires jusqu'aux essais réels).
- **Deux nouveaux points de vigilance obligatoires avant tout raccordement** (décision du 9 décembre 2026, 17 h 30 UTC) : (4) **double comptage d'un apport d'épargne** saisi aussi comme revenu ; (5) **double comptage d'un retrait d'espèces** saisi aussi comme dépense. Le moteur **ne peut pas** les voir : ce sont deux saisies qui ne se ressemblent pas dans les faits. Il faudra les prévenir à l'écran (étape 3) et les tester en saisie réelle.
- **Aucune limite côté épargne avant le temps 2C** (soldes, report) : l'épargne n'est que des mouvements ; un apport d'épargne n'est jamais comparé à un solde.
- L'**heure** d'un déplacement est inconnue (date seule) ; le moteur n'a pas d'horloge.
- **Un versement vers l'épargne qui réalise un versement prévu, puis le déplacement inverse le même jour** : aucun double comptage (reste libre 322,32 + 200,00 = 522,32 € dans l'exemple ; `deplacements-versement-prevu-et-inverse`). Un versement rattaché **inférieur** au prévu laisse le prévu réservé tant que la ligne n'est pas déclarée terminée (R1.6).
- **Hors lot** : le report du déficit (S-50, S-54 : temps 2C) ; remboursements, bons, avoirs (2B-3) ; chaîne complète et preuves (2B-4).

## Limite au-delà de six déplacements le même jour (validée provisoirement)

**Décision du propriétaire du 9 décembre 2026 (19 h 58 UTC)** : la limite est **validée PROVISOIREMENT** ; sa **revue est OBLIGATOIRE au lot 2B-4**, avec la vérification des **performances sur téléphone**. Jusqu'à six déplacements à la même date, **tous les ordres sont essayés** (K17 exacte) ; au-delà, **ordre glouton** : **jamais de déficit masqué** (testé), mais l'**alerte K17 peut être inutile**. Aucune mesure n'a été faite sur téléphone (repère de 1 à 10 ms dans le pire cas sur la machine de développement). Constante : `LIMITE_ORDRE_COMPLET` dans `src/engine/deplacements.ts` ; **rien n'est changé avant la décision du propriétaire**.

**Mise à jour du 11 décembre 2026 (16 h 51 UTC)** : la revue obligatoire a eu lieu au lot 2B-4, le propriétaire a mesuré sur son Samsung et **valide la limite de six**, **sans jamais limiter le nombre de déplacements saisis** (résultats exacts : `docs/decisions.md`). La valeur de `LIMITE_ORDRE_COMPLET` reste 6 ; **le commentaire du code qui dit encore « provisoirement » n'a pas été modifié** (aucun code touché).
