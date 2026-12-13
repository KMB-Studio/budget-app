# Correction du lot 2C-1 : plusieurs déclarations à la même seconde (fiche de relecture)

**Pull request technique séparée, NON fusionnée : le propriétaire la relit et la fusionne.** Autorisée le 13 décembre 2026 (13 h 28 UTC) : *« Garantir la priorité à la dernière déclaration réellement enregistrée, y compris après restauration. Ne pas inventer un ordre pour les anciennes données ambiguës. »* (limite 5 de `docs/etape-2c1-recette.md`). Méthode « tests avant programmation ». **Le moteur reste pur et non branché ; aucun écran ; 0 € de frais.**

## 1. Le problème

Deux déclarations « il me reste X € » d'une même période faites **à la même seconde** étaient départagées par **l'identifiant le plus grand**. Or un identifiant est un UUID tiré au hasard : **il ne dit rien de l'ordre d'enregistrement**. La mauvaise somme pouvait être retenue, sans que rien ne le signale.

## 2. La règle (option `ordreDesDeclarations: 'enregistrement'`)

- **Nouveau champ `rang`** sur la déclaration : **numéro d'enregistrement**, entier ≥ 1, croissant, **jamais réutilisé** (même après une annulation), **conservé par les sauvegardes**. Absent ou `null` sur les anciennes données. Refusé s'il n'est pas un entier ≥ 1.
- **`prochainRangDeclaration(déclarations)`** donne le numéro de la suivante (le plus grand + 1, annulées comprises, 1 s'il n'y en a aucun). **À utiliser aussi après une restauration** : la déclaration faite ensuite est toujours la dernière.
- **Retenue = la dernière enregistrée**, parmi les déclarations **non annulées** (une annulée n'a jamais existé, P-21) :
  1. si **toutes** portent un numéro : **le numéro le plus élevé** (l'horloge du téléphone n'y change rien) ;
  2. sinon : **l'instant le plus récent**, et, à instant égal, le numéro le plus élevé **si toutes celles qui sont à égalité sont numérotées**.
- **Ce que rien ne départage est AMBIGU** : **aucune déclaration n'est retenue**, **aucun ordre n'est inventé**. La période se calcule **exactement comme sans déclaration** (report non confirmé ; **jamais un déficit masqué**, jamais un des montants préféré). La situation est **dite** : `declarationsAmbigues` (identifiants en ordre alphabétique, **affichage seulement**, pas un ordre d'enregistrement), état `ambigue` dans l'historique, `ecartNonResolu` vrai (aucune suggestion d'épargne supplémentaire, F-6) tant qu'une déclaration plus récente n'a pas tout remplacé. **Une nouvelle déclaration, ou l'annulation de l'une des deux, lève l'ambiguïté.** Aucun geste n'est refusé (principe fondamental).
- **Rien d'une déclaration n'est perdu** : toutes restent dans l'historique, avec leur numéro.

## 3. Choix de ma part, à confirmer par le propriétaire

1. **Option désactivée par défaut.** Les **1 055 tests existants** (dont un qui fixe l'ancien départage par identifiant) ne bougent pas. **Conséquence : tant que l'option n'est pas la règle, une égalité est encore départagée par l'identifiant.** Le moteur n'étant pas branché, aucune donnée réelle n'est concernée. **Avant le raccordement, l'option doit devenir la règle par défaut**, ce qui **changerait 9 tests existants dans 3 fichiers** (`report-garde-fous.test.ts` : 1 ; `report-proprietes.test.ts` : 3 ; `non-regression-indexation.test.ts` : 5, dont les références du moteur de main, car le résultat gagne le champ `declarationsAmbigues`), plus le modèle de référence de `aides-report.ts`. **Je n'en modifie aucun sans son accord écrit.**
2. **Le numéro passe avant l'instant quand toutes les déclarations sont numérotées** (protège contre une horloge de téléphone reculée). Sinon l'instant reste premier : mélanger deux critères sur un même ensemble donnerait un ordre qui n'est pas cohérent.
3. **Une donnée ancienne (sans numéro) à égalité avec une déclaration numérotée est ambiguë**, au lieu de supposer qu'une déclaration numérotée est postérieure. Cas pratiquement impossible (même seconde) ; aucune supposition.
4. **L'ambiguïté vaut « aucune déclaration »**, pas « l'avant-dernière » : l'une des deux a certainement remplacé les plus anciennes.
5. **Prérequis de l'étape 3 (pas ici)** : l'application doit donner un `rang` à **chaque** déclaration enregistrée (`prochainRangDeclaration`), le conserver dans la sauvegarde, et **proposer à l'utilisateur de résoudre une ambiguïté** (refaire sa déclaration ou en annuler une), jamais de la résoudre à sa place.

## 4. Tests (écrits AVANT le code)

- **44 tests** dans `report-ordre-declarations.test.ts` (40) et `report-ordre-declarations-proprietes.test.ts` (4 preuves au hasard, graine fixe, 20 000 tirages chacune par défaut, vérificateur écrit autrement que le moteur : candidats explicites, aucun tri).
- **Avant le code : 36 en échec, 8 qui passent** (ils épinglent ce qui doit rester vrai : comportement par défaut inchangé, entrées jamais modifiées, déclarations hors période conservées, résultat indépendant de l'ordre des faits).
- Chiffres attendus pris des documents validés (reste libre propre 322,32 € par mois ; S-232 : 322,32 − 400,00 = − 77,68 € ; S-238 : 322,32 puis 644,64 €) ou calculés à la main. **Aucun chiffre attendu n'a changé après le code.**
- **Écart à la méthode (dit)** : un défaut volontaire (« `null` compté comme numéro 0 ») n'était pas détecté ; **j'ai complété un test après le code** (numéro `null` face à un numéro).
- **Défauts volontaires : 18 essayés dans le moteur, 18 détectés** (numéro le plus bas, égalité départagée par l'identifiant ou par la première de la liste, numéro qui ne passe jamais devant l'instant, absent compté comme 0 ou `null` comme 0, annulées dans le départage, option par défaut inversée, état « ambigue » jamais écrit, ambiguïté jamais levée ou sans effet sur l'écart non résolu, `prochainRangDeclaration` sans +1 ou qui ignore les annulées, refus de numéros ou d'options retirés, ancien ordre d'affichage, champ écrit par défaut).
- **Propriétés** : O-1 (retenue ou ambiguës = la règle, états de l'historique) et O-2 (l'ordre des faits ne change aucun chiffre) ; O-3 (sans égalité ni numéro : le résultat de toujours) ; O-4 (après une restauration, la suivante est la dernière) ; O-5 (une ambiguïté vaut « aucune déclaration »).

## 5. Vérifications

- `npm run verifier` : contrôle des données, types, **1 099 / 1 099 tests** (1 055 existants **intacts** + 44), `npm run build` OK.
- **Performance** (mêmes scripts que la mesure zéro, serveur de développement, Node) : report seul 0,09 / 0,19 / 0,64 / 0,49 ms pour 1, 3, 5 et 10 ans ; calcul complet avec report SIM-4 : 0,30 s ; taille sérialisée du résultat avec report de SIM-4 : 7,54 Mo, **identique** à avant. **Aucun recul** (le chemin par défaut n'a pas changé, il n'y a qu'un tri de plus quand l'option est active).

## 6. Limites

- **Provisoire** tant que l'option n'est pas la règle par défaut (section 3, point 1). **Pas encore prouvé avec de vraies saisies.**
- La **qualité du numéro dépend de l'application** (étape 3) : le moteur ne peut pas savoir si un numéro a été donné correctement ; il refuse seulement un numéro invalide.
- **Les six points de vigilance obligatoires avant tout raccordement restent en vigueur** (aucun n'est levé).
