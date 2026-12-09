> **Validé par le propriétaire le 9 décembre 2026 à 17 h 30 UTC : M4 = A, M5 = A, M6 = A, M7 = A**, avec trois précisions ajoutées (conservation de l'origine et du statut des sommes non confirmées sur plusieurs déplacements successifs, y compris par le reste libre et l'épargne ; annulation d'un déplacement ≠ déplacement en sens inverse ; double comptage d'un apport d'épargne comme revenu et d'un retrait d'espèces comme dépense inscrits comme points de vigilance obligatoires). Document copié dans le dépôt au démarrage du lot 2B-2 ; les décisions sont dans `decisions.md`.

# KOMBIEN — Lot 2B-2 (déplacements d'argent) : les points de modèle à valider avant toute programmation

**Document du 9 décembre 2026.** Tu as clos le lot 2B-1 et autorisé le lot 2B-2 **seul** (déplacements d'argent), en me demandant de vérifier `main` et de te présenter les choix techniques **avant toute programmation**. **Je n'ai écrit aucun code, aucun test, aucune branche.** Je ne fusionne rien. Toujours **0 € de frais**, **aucune connexion bancaire**. Tes **trois points de vigilance** restent obligatoires avant tout raccordement du moteur, et **les 618 tests existants** restent intacts.

*Aucune règle validée n'est modifiée. Les quatre points ci-dessous précisent des détails que R6, R4.14, R4.5 et R12.8 laissent ouverts. Tous les chiffres sont **calculés à la main** à partir du jeu de départ (reste libre 322,32 € ; courses 500, vêtements 150, carburant 100, achats personnels 60, imprévus 100) ; le vrai moteur les recalculera et ils deviendront des tests.*

---

## 0. Ce que j'ai vérifié sur `main` avant de commencer

| Contrôle | Résultat |
|---|---|
| Dernier commit de `main` | **9d53bca**, fusion de la pull request n°12 (par toi, 15 h 34 UTC) ; **version 0.1.6** ; contenu identique au dernier commit de la branche du lot (873c705) |
| Contrôles GitHub | **Tous verts** : « Vérifications » (dont « Contrôles, tests et construction »), « Publication du site » (dont « Vérifier et construire », avec les **essais en navigateur** ordinateur et téléphone) et la publication sur GitHub Pages |
| Relancé chez moi sur ce commit | Contrôle des données personnelles, types, **618 tests unitaires sur 618**, construction : **sans erreur** |
| Pull requests ouvertes | Deux mises à jour automatiques **Dependabot** (n°4 et n°11) : **non touchées**, à examiner à part |

---

## 1. Ce que le lot 2B-2 contient, et ce qui est déjà décidé

**Contenu (programme validé)** : toutes les directions de **R6** (reste libre, budgets, épargne), le **retrait d'espèces**, la **réaffectation d'un cumulé**, le **sûr qui se consomme d'abord** (R4.14), le déplacement qui **réalise un versement prévu** (**K15**) et le déplacement **supérieur au restant** (**K17**). **13 scénarios** : S-40 à S-49, S-53, S-216 et S-219 ; **plus** deux morceaux que le lot 2B-1 avait laissés : **S-224 (g)** (un déplacement qui n'est plus couvert après une correction de date) et **la variante de S-223 où tu déplaces les 25,00 € restants** (« Quotidien » : restant 145,00 €, reste libre 582,32 €).

**Déjà validé, je l'applique sans te le redemander** :
1. **Un déplacement n'est jamais une dépense ni un revenu** ; son effet se déduit de la **source** et de la **destination** (tableau de R6).
2. **Le sûr se consomme d'abord, le non confirmé suit l'argent** (R4.14) : déplacée vers un budget, une somme non confirmée **y reste non confirmée** ; vers le reste libre ou l'épargne, elle est **signalée** et **jamais « réellement disponible »** ni « mise de côté réellement ».
3. **Un déplacement qui dépasse le restant d'un budget n'est jamais refusé par le moteur** (R6.4) : il est **enregistré** ; s'il dépasse le restant du budget **à sa date**, la période est **« à vérifier » (K17), sans reste libre**. Ce que le budget n'a pas est un **dépassement payé par le reste libre** (M1 et R4.5, que tu as validés).
4. **Une somme vers l'épargne qui ressemble à un versement prévu** est **proposée, jamais rattachée seule** (K15, mêmes seuils provisoires que K13).
5. **L'épargne n'est que des mouvements** (D-B2) : **aucun solde, aucun compte d'épargne** (ils sont du temps 2C) ; la limite « plus que le solde du compte » n'existe donc pas encore.
6. **Un déplacement fait à une date n'est jamais modifié par une correction ultérieure** (R12.3) ; une correction qui le rend non couvert est **expliquée**, jamais bloquée (R12.8.8).

---

## 2. Les quatre points à valider

### Point M4 — Un déplacement et une dépense le même jour : lequel passe en premier ?

**Le problème.** Pour savoir si un déplacement est **couvert** (K17), il faut regarder le budget **à la date** du déplacement, jour par jour (c'est ce que fait S-224 (g), déjà validé). Mais une date n'a **pas d'heure** : si une dépense et un déplacement tombent le **même jour**, l'ordre est inconnu.

**Ma proposition (recommandée).** Le déplacement est jugé **après toutes les dépenses de ce jour** : prudent, car il **signale** le cas douteux au lieu de le laisser passer en silence. Les **chiffres** ne changent pas (le dépassement se calcule sur la période entière) ; seule **l'alerte** change.

**Exemple.** Le 10, tu saisis **courses 420,00 €** et tu déplaces **100,00 €** de courses vers vêtements (courses a 500,00 €).
- **A (recommandé)** : à la fin du 10, il reste 80,00 € dans courses : le déplacement n'est couvert qu'à **80,00 €**. **K17** : « le déplacement de 100,00 € du 10 n'est couvert qu'à hauteur de 80,00 € ». Tu fais **un geste** (point M5) et tout est calculé : courses **0,00 €** (dépassement **20,00 €**), vêtements **250,00 €**, reste libre **322,32 − 20,00 = 302,32 €**.
- **B** : le déplacement passe d'abord : courses 400,00 €, puis la dépense de 420,00 € dépasse de 20,00 € : **les mêmes chiffres (302,32 €)**, **mais aucune alerte** : le cas douteux passe sans que tu le voies.

**À toi de choisir** : **A (recommandé)** dépenses du jour d'abord, alerte si le déplacement n'est plus couvert ; **B** déplacement d'abord, jamais d'alerte pour un même jour.

---

### Point M5 — « Garder » un déplacement qui n'est plus couvert

**Le problème.** R12.8.8 dit que, devant un déplacement non couvert, **« tu décides : corriger la date, annuler le déplacement, ou le garder »**. Corriger ou annuler change un fait ; **« le garder » ne change rien**, donc **l'alerte reviendrait à chaque calcul** et la période n'aurait **jamais de reste libre**. Tu as demandé qu'il n'y ait **pas d'alertes répétitives** (K18).

**Ma proposition (recommandée).** Un **geste explicite « je garde ce déplacement »**, enregistré avec le déplacement, **lève l'alerte K17 pour lui seul** et **n'est jamais redemandé** (même principe que « c'est distinct » pour les doublons). **Rien n'est changé dans les chiffres** : le déplacement reste compté **en entier**, la part que le budget n'avait pas reste un **dépassement payé par le reste libre** (visible, expliqué). Si une correction ultérieure change encore la couverture, l'alerte **revient** (le geste valait pour la situation que tu avais sous les yeux).

**Exemple (S-224 (g)).** Courses 300,00 € par période, cumulé d'avril 50,00 € (350,00 € en mai) ; dépense de 420,00 € ramenée au **10 mai** ; déplacement de **40,00 € vers le reste libre le 15 mai** (le budget est déjà épuisé).
- **Sans ton geste** : période « à vérifier », **aucun reste libre**, message « le déplacement de 40,00 € du 15 mai n'est plus couvert à hauteur de 40,00 € ».
- **Avec « je garde »** : reste libre de mai **862,32 €** (932,32 − 110,00 de dépassement + 40,00 déplacés). **Si tu corriges la date** à la place (dépense remise au 25 mai) : **862,32 € aussi**, plus d'alerte.

**À toi de choisir** : **A (recommandé)** le geste « je garde » existe, une fois par déplacement ; **B** pas de geste : l'alerte reste tant que tu n'as pas corrigé ou annulé (plus strict, mais tu ne peux jamais passer outre).

---

### Point M6 — Une somme déplacée garde-t-elle sa période d'origine ?

**Le problème.** Au lot 2B-1 (M1), le statut sûr ou non confirmé d'une somme est **celui de sa période d'origine**, **recalculé** à chaque calcul. Quand une somme **change de budget**, il faut dire quelle période d'origine elle emporte. Et quand elle **vient du reste libre ou de l'épargne**, elle n'a pas de période d'origine de budget.

**Ma proposition (recommandée).**
1. **Une somme déplacée d'un budget à un autre garde sa période d'origine** : sa part sûre reste sûre, sa part non confirmée reste non confirmée, et **elle redevient sûre si, et seulement si, tu confirmes la période d'origine** (R4.14.4 : seule une confirmation rend une somme sûre).
2. **Une somme qui vient du reste libre ou de l'épargne et entre dans un budget se comporte comme une dotation de la période du déplacement** : sûre dans sa période, puis, à la fin de la période, elle suit le statut de cette période (comme le reste d'une dotation). Une somme non confirmée que le reste libre portait (S-216 (c)) la **garde avec son origine** quand elle repart vers un budget.
3. **Le total non confirmé ne change jamais** par un déplacement (testé sur des milliers de cas).

**Exemple.** Un budget **archivé « Anciennes courses »** garde **500,00 €** : **200,00 € d'avril (confirmé)** et **300,00 € de mars (non confirmé)**. En mai tu déplaces **350,00 €** vers « Quotidien » : le moteur prend **le sûr d'abord** : **200,00 € d'avril** puis **150,00 € de mars**. « Quotidien » reçoit **350,00 €, dont 150,00 € non confirmés (origine mars)** ; « Anciennes courses » garde **150,00 € non confirmés** ; total non confirmé **300,00 € avant et après**. Le 3 juin tu **confirmes mars** : les **150,00 € de « Quotidien » et les 150,00 € restants deviennent sûrs** (réellement disponible **+ 150,00 €** dans « Quotidien »).

**Autre option B** : une somme déplacée devient « non confirmée » **sans origine** : **plus simple**, mais **confirmer mars ne la rendrait jamais sûre** : tu aurais confirmé tes dépenses de mars sans effet sur de l'argent qui en vient.

**À toi de choisir** : **A (recommandé)** la somme garde sa période d'origine, et celle qui vient du reste libre ou de l'épargne se comporte comme une dotation ; **B** non confirmé sans origine.

---

### Point M7 — Un déplacement hors du reste libre qui dépasse ce que le reste libre contient

**Le problème.** R6 limite un déplacement hors d'un **budget** (son restant) et hors d'un **compte d'épargne** (son solde, temps 2C). Elle ne dit **rien** d'un déplacement hors du **reste libre**.

**Ma proposition (recommandée).** **Permis, sans alerte bloquante** : le reste libre devient **négatif et exact** (jamais ramené à zéro, comme tu l'as validé pour les déficits) et le résultat porte un **simple avertissement** « ce déplacement dépasse ce qu'il restait de reste libre ». **Pas de K17 pour le reste libre** : le reste libre est un **résultat de la période entière** (il compte déjà les revenus des jours à venir), **pas une réserve qui se vide jour par jour** comme un budget.

**Exemple.** Reste libre 322,32 € ; le 12 tu déplaces **400,00 €** du reste libre vers l'épargne (non prévu) : reste libre **− 77,68 €** (322,32 − 400,00), avertissement affiché, période **non** « à vérifier ».

**Autre option B** : étendre K17 au reste libre : période « à vérifier », sans reste libre. **Plus strict**, mais elle signalerait comme **anormal** un cas normal (prévoir un virement avant l'arrivée de la paie) et **ferait taire** un déficit que tu as demandé de voir **exactement**.

**À toi de choisir** : **A (recommandé)** déficit exact et avertissement ; **B** K17 étendu au reste libre.

---

## 3. Mes choix de réalisation *(sans question : réversibles, à relire dans la fiche de fin de lot)*

1. **Un seul nouveau fait « déplacement »** : identifiant stable, date, montant positif, source, destination (reste libre, budget, épargne ou espèces), rattachement à une échéance d'épargne facultatif, corbeille (jamais compté, récupérable, comme les dépenses). Le champ est **facultatif** : **les 618 tests existants passent sans être touchés**, `calculerBilans` ne change pas.
2. **« Reste libre → épargne » est un versement d'épargne du temps 2A** (même logique, aucun doublon de code). **Vérifié aujourd'hui sur le moteur actuel** : 100,00 € non prévus donnent **222,32 €** (S-43), 250,00 € pour un prévu de 200,00 € donnent **272,32 €** (S-49), et 200,00 € le jour du prévu **sans rattachement** sont déjà **proposés au rapprochement** (K13). K15 est ce même contrôle vu depuis le déplacement, avec les **mêmes seuils provisoires**, **jamais rattaché seul**.
3. **L'équation de conservation** reçoit deux termes : **apports d'épargne** (à gauche : de l'argent qui entre dans KOMBIEN sans être un revenu, S-44, S-46) et **versements vers l'épargne depuis les budgets** (à droite, S-45). Elle reste **vraie au centime dans chaque période** quand il y a un reste libre.
4. **Un déplacement n'est pas une dépense** : il **ne fait jamais tomber une confirmation** (R11.10 parle des dépenses) et **ne la rétablit jamais**.
5. **Dates et budgets** : un déplacement daté **avant le début du suivi** ou **après les périodes calculées** est **listé à part**, jamais compté, jamais perdu. **Vers** un budget qui n'existe pas encore à cette date, ou qui est **archivé**, il est **refusé avec un message** (comme M2). **Depuis** un budget archivé, il est **permis** (c'est ainsi que tu récupères ses sommes, S-223 et R4.15.4).
6. **Retrait d'espèces** : **aucun effet** sur aucun calcul, **aucune dépense créée** (S-47) ; il est **listé**. **Je ne crée pas de « portefeuille d'espèces »** : ce serait un solde (R4.14.6). Les achats en espèces se saisissent comme des dépenses.
7. **Ordre de saisie indifférent, recalcul identique, résultat indépendant de la durée demandée**, et **un déplacement puis son contraire le même jour redonnent exactement le point de départ**.

**Tests (écrits avant le code)** : les **13 scénarios** et les deux morceaux laissés au 2B-1, **au centime** ; sur **au moins 20 000 cas aléatoires** à chaque exécution : l'équation de conservation, **le total non confirmé jamais changé par un déplacement**, **aucune somme non confirmée jamais « réellement disponible »**, **un déplacement ne change jamais le total des dépenses ni des revenus** ; des **défauts volontaires** (ils doivent tous être détectés). **Aucun test, aucune sauvegarde, aucune protection existants touchés.**

---

## 4. Ce que ce lot ne fait pas, et ce que je ne peux pas prouver

- **Pas d'écran, pas de raccordement, pas de version, pas de table, pas de sauvegarde.** **Pas de 2B-3 ni de 2B-4.** **Aucune fusion à ta place** : le lot sera une pull request que **tu** fusionnes et clos.
- **Les trois points de vigilance restent obligatoires** : K15 **hérite** des limites de K13 (**un virement très différent du prévu, au-delà de 15 % ou 40 %, n'est pas détecté** : point 1 ; **rien au-delà de 366 jours** : point 2 ; **seuils provisoires** : point 3).
- **Ce que le moteur ne peut pas voir** : un **apport d'épargne** saisi **aussi** comme un revenu, ou un **retrait d'espèces** saisi **aussi** comme une dépense, serait compté **deux fois** sans alerte (le moteur ne devine pas, comme pour K14). Je ne propose pas de détecteur : il n'est dans aucune règle validée.
- **Aucune limite côté épargne** avant le temps 2C : on peut déplacer **plus** que ce qu'un compte contient sans que le moteur le sache (D-B2).
- **L'heure d'un déplacement est inconnue** (point M4) : c'est pourquoi le même jour est jugé prudemment.

---

## 5. Ce que j'attends de toi

Réponds **« A, A, A, A »** si tu valides mes quatre recommandations (M4, M5, M6, M7), ou dis-moi ce que tu changes. **Sans tes réponses, le lot 2B-2 ne commence pas** (ni test, ni code, ni branche). Après ta validation : j'écris les tests, puis le code, sur **une pull request séparée, non fusionnée**, et je te remets le résultat en une page, la fiche de relecture et **ce que je n'ai pas pu prouver**.
