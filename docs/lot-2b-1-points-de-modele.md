> **Validé par le propriétaire le 8 décembre 2026 à 14 h 24 UTC : A, A, A** (modèle par tranches de période ; date d'effet = début de période, refusée sinon ; dépense avant le début du suivi : à part, rattachable sur choix, avec sa vraie date). Document copié dans le dépôt au démarrage du lot 2B-1 ; les « je n'ai écrit aucun code » ci-dessous décrivent l'état au moment de la présentation.

# KOMBIEN — Lot 2B-1 : les trois points de modèle à valider avant toute programmation

**Document du 8 décembre 2026, 14 h UTC.** Tu as autorisé le lot 2B-1 **seul** et demandé de voir ces trois points **avant toute programmation**. **Je n'ai écrit aucun code, aucun test, aucune branche.** Je ne fusionne rien. Toujours **0 € de frais**, **aucune connexion bancaire**, et tes **trois points de vigilance** restent obligatoires avant tout raccordement du moteur.

*Les trois points concernent des détails que tes règles validées (R4.5, R4.10, R4.14, R4.15, R2.5, R2.7) laissent ouverts. Aucune règle validée n'est modifiée. Tous les chiffres ci-dessous sont **calculés à la main** ; le vrai moteur les recalculera et ils deviendront des tests.*

---

## 0. Ce que j'ai vérifié sur `main` avant de commencer

- **`main` est au commit 1e9acb0** (la fusion de la pull request n°10), **version 0.1.6**.
- Sur GitHub, **tous les contrôles sont verts** : « Vérifications », « Publication du site » (site republié), et le contrôle obligatoire « Contrôles, tests et construction ».
- Je l'ai aussi **relancé chez moi sur ce commit** : types, contrôle des données personnelles et **479 tests unitaires sur 479** passent.
- **Deux mises à jour automatiques Dependabot sont ouvertes** (#4 et #11). Elles ne sont pas de moi, **je n'y touche pas** : elles se regardent à part.

---

## 1. Point 1 — Comment la part « non confirmée » d'un budget se répartit, période par période

**Le problème.** Tes règles disent qu'une somme non confirmée n'est **jamais** « réellement disponible » (R4.14) et que **les dépenses prennent d'abord dans le sûr**. Elles ne disent pas **comment** on sait, pour un budget qui cumule plusieurs périodes, **quelle part** est sûre et quelle part ne l'est pas.

**Ma proposition (recommandée).** Chaque période laisse à son budget une **tranche** : ce qui reste de sa dotation une fois ses dépenses passées.
1. **Le statut d'une tranche est celui de sa période** : **sûre** si tu as confirmé « j'ai noté toutes mes dépenses » **jusqu'au dernier jour de la période**, sinon **non confirmée**. Une confirmation **partielle** (« jusqu'au 20 juin ») ne rend pas sûre la période de juin tant qu'elle ne couvre pas son dernier jour. La **période en cours** compte comme sûre pour **sa propre** dotation.
2. **Une dépense ou un déplacement prend d'abord dans le sûr** (le plus ancien d'abord), **puis seulement dans le non confirmé** (le plus ancien d'abord), **jamais plus que ce qu'il y a** : le reste est un dépassement, payé par le reste libre (R4.5).
3. **Le statut n'est jamais enregistré** : il est **recalculé** à chaque fois d'après tes confirmations et tes dépenses (T4). Seule une confirmation rend une tranche sûre ; **ni le temps, ni un déplacement, ni une correction ne le font**.
4. **Le total ne change jamais** : seule la **répartition** entre sûr et non confirmé dépend de ce modèle.

**Exemple 1** (celui de S-224 après correction). Budget **courses 300 € par période**, créé en avril. **Avril confirmé, mai et juin non confirmés.** Une dépense de **40 € le 3 juin**. Au 1ᵉʳ juillet : tranches **avril 300 (sûre), mai 300 (non confirmée), juin 300 (non confirmée)** ; la dépense prend dans le sûr : **avril 260**. Cumulé **860 € = 260 sûrs + 600 non confirmés**. Juillet : 300 + 860 = **1 160 € disponibles**, dont 600 non confirmés, **réellement disponibles 560 €**.

**Exemple 2** (pourquoi on garde « ce qui reste de chaque période »). **Avril non confirmé**, dépense de **100 € le 10 avril** ; **mai confirmé**, aucune dépense. Tranche d'avril : 300 − 100 = **200 (non confirmée)** ; tranche de mai : **300 (sûre)**. Au 1ᵉʳ juin : cumulé **500 € = 300 sûrs + 200 non confirmés**.

**Pourquoi pas plus simple ?** (a) *« Tout est non confirmé dès qu'une période ne l'est pas »* : **contredit S-209** que tu as validé (120 € confirmés et 900 € non confirmés pour les courses de Camille). (b) *« Non confirmé = somme des dotations des périodes non confirmées »* : donnerait dans l'exemple 2 **300 non confirmés et 200 sûrs**, ce qui est **faux** : les 100 € d'avril ne peuvent pas avoir été pris dans l'argent de mai, qui n'existait pas encore. **Mon modèle retrouve exactement S-209** (900 / 120 ; variante a : 600 ; variante b : 320 sûrs, plus rien de non confirmé) **et S-224**.

**Ce que je testerai** : S-209, S-216, S-224 au centime ; sur des milliers de cas aléatoires : **le total ne dépend pas du modèle**, **le non confirmé n'est jamais négatif ni supérieur au cumulé**, **tout confirmer remet le non confirmé à zéro**, **un déplacement ne change jamais le total non confirmé**.

**À toi de choisir** : **A (recommandé)** le modèle par tranches ci-dessus ; **B** un autre modèle (dis-moi lequel : il devra encore retrouver S-209 et S-224).

---

## 2. Point 2 — À partir de quelle date un changement de méthode prend effet

**Le problème.** R4.15 dit que le changement a lieu à **un début de période, la courante ou la suivante, au choix**, **jamais au milieu**. Reste à fixer **ce que le moteur fait exactement** de ce choix.

**Ma proposition (recommandée).**
1. **Le moteur refuse toute date d'effet qui n'est pas le début d'une période** (« la date d'effet doit être le début d'une période : 1ᵉʳ mai ou 1ᵉʳ juin »). **Il ne la décale jamais tout seul.** Chaque budget a une date de début et, s'il est abandonné, une date d'archivage.
2. **« La suivante »** : rien ne change avant ; la période en cours **garde ses budgets** jusqu'à sa fin.
3. **« La courante »** : **seule la période ouverte est recalculée**, comme si les nouveaux budgets existaient depuis son premier jour ; **les périodes closes ne bougent pas, au centime** ; le moteur **explique ce qui a changé** (ancien et nouveau reste libre). Les dépenses déjà saisies dans la période suivent les **nouveaux** budgets selon leur catégorie.
4. **Les déplacements déjà faits dans la période courante entre anciens budgets** ne sont **pas modifiés** ; si un budget archivé n'existe plus à leur date, la période est **« à vérifier »** (comme S-224, variante g).
5. **Toute première mise en place** (aucun budget avant) : effet au **début de la période en cours**.
6. **Les sommes restantes des anciens budgets restent affectées** aux budgets archivés (R4.15.4), **tu peux les déplacer**, elles ne se libèrent jamais seules. La **complétude des budgets est déclarée à la même date** (R4.15.5).

**Exemple** (ressources 1 232,32 € : revenus 3 500 − charges 2 067,68 − épargne 200). **Mai** : budget **global de 800 €**, dépenses déjà saisies **courses 280 €** et **restaurants 60 €**. Le 20 mai tu passes à deux budgets **courses 500 € et loisirs 150 €**.
- **Avec effet « la courante » (1ᵉʳ mai)** : courses 500 (dépensé 280, restant 220), loisirs 150, **restaurants 60 € hors budget**. Reste libre de mai : 1 232,32 − 650 − 60 = **522,32 €** (avant : 1 232,32 − 800 = **432,32 €**, soit **+ 90,00 €**, expliqués). Équation de conservation vraie avant et après (3 500,00 €).
- **Avec effet « la suivante » (1ᵉʳ juin)** : **mai reste à 432,32 €** ; juin commence avec courses 500 et loisirs 150 : reste libre de juin **582,32 €** (sans dépense).
- **Date d'effet le 20 mai** : **refusée**, avec le message ci-dessus.

**Autre option B** : **toujours la période suivante** (on retire le choix « la courante », sauf la première mise en place). **Plus simple** à prouver, rien de la période ouverte ne bouge après coup ; mais **cela change ce que tu as validé** (R4.15.2 : « la courante ou la suivante, au choix ») et force à attendre jusqu'à la fin de la période pour qu'un budget corrigé s'applique.

**Ce que je testerai** : S-223 (les quatre méthodes à la suite, passé inchangé au centime), la date refusée, les déplacements « à vérifier », l'équation de conservation, et sur des cas aléatoires : **changer de méthode ne change jamais une période close**.

**À toi de choisir** : **A (recommandé)** ce qui précède ; **B** toujours la période suivante.

---

## 3. Point 3 — Une dépense saisie avant le début du suivi

**Le problème.** Ta décision de première ouverture : on peut **enregistrer des dépenses tout de suite**, même si le cycle complet ne commence qu'à la prochaine paie. Le moteur du temps 2A ne prépare **rien** avant le début du suivi (R2.7) et garde déjà **à part** les versements qu'aucune période ne contient. Pour une **dépense**, il faut dire où elle va.

**Ma proposition (recommandée).**
1. **Une période contient déjà la date** (mois civil, jour choisi : première période partielle, marquée « suivi commencé le … ») : la dépense y est **comptée comme un fait**, comme un versement réel antérieur au début du suivi.
2. **Aucune période ne contient la date** (par exemple « de paie à paie » avant la première paie) : la dépense est **acceptée, conservée et listée à part, « avant le début du suivi »**, avec son total visible (un fait certain, R22.6). **Aucune période n'est inventée.** Elle **n'entre dans aucun budget, aucun reste libre, aucune observation**.
3. **Tu peux la rattacher à la première période, par un choix** (un indicateur « compter dans la première période » ; **la dépense garde sa vraie date**). **Jamais automatiquement.** Tu peux aussi défaire ce choix.
4. **Rien n'est perdu ni compté deux fois** : une dépense est **dans une seule place** à la fois.

**Pourquoi ne pas la rattacher d'office ?** Une dépense du 12 ou du 15 décembre, **avant une paie du 26**, a été payée avec l'argent **d'avant** la paie. La compter dans le premier cycle **ferait baisser à tort son reste libre** et pourrait faire croire à un budget déjà dépassé : c'est **compter deux fois** de l'argent (ta décision PO-9). Le rattachement n'a de sens que si **tu** sais que cet argent vient du nouveau cycle.

**Exemple.** Paie à paie, première paie attendue le 26 décembre. Tu ouvres KOMBIEN le 8 et saisis **courses 45,00 € (12 décembre)** et **carburant 60,00 € (15 décembre)**. **105,00 €** sont listés **« avant le début du suivi »** ; le 26, la période s'ouvre avec **ses budgets intacts**. Si tu rattaches les 105 €, ils entrent dans la période (courses 45, carburant 60) ; **le total des dépenses est le même** qu'avant, **l'équation de conservation reste vraie**.

**Autres options.** **B** : **toujours à part, jamais rattachable** (le plus simple, mais tu ne peux pas les inclure même si tu le veux). **C** : **rattachement automatique à la première période** (simple, mais **compte deux fois** l'argent d'avant la paie, comme expliqué).

**Ce que je testerai** : le total des dépenses est le même avant et après le début du suivi ; le rattachement se défait **à l'identique** ; l'équation de conservation reste vraie ; **aucune période inventée** ; cas aléatoires.

**À toi de choisir** : **A (recommandé)** à part + rattachable sur ton choix ; **B** à part, jamais rattachable ; **C** rattachement automatique.

---

## 4. Ce qui se passe quand tu as répondu

1. **Je crée la branche du lot 2B-1 à partir de `main`** et j'y copie les documents du temps 2B dans `docs/` (**ils n'y sont pas encore**), avec **tes trois choix** inscrits dans `docs/decisions.md` et les **seuils provisoires** de K14 et K16 (**à vérifier à tes essais de saisie réels**, point de vigilance n°3).
2. **J'écris les tests avant le code**, scénario par scénario (les **19 scénarios** du lot : S-01 à S-05, S-51, S-52, S-55, S-200 à S-202 (part budgets), S-209, S-214, S-215, S-217, S-218, S-222, S-223, S-224), puis le moteur dans `src/engine/`, **pur, non branché sur l'application**, avec **au moins 20 000 cas aléatoires** et des **défauts volontaires**.
3. **Aucun test, aucune sauvegarde, aucune protection existants ne sont touchés** ; **aucun écran, aucune version, aucune table**.
4. **Je te présente le résultat en une page** (tests, ce qui a été trouvé et corrigé, ce que je n'ai pas pu prouver) dans une pull request **non fusionnée par moi** ; **tu la fusionnes et tu clôtures le lot toi-même**.

**Pour répondre**, tu peux écrire simplement : « **Je valide les trois points tels que recommandés** » (A, A, A), ou dire **lequel** tu veux changer.
