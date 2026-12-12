# Fiche de relecture — étape 2, temps 2B, lot 2B-4 (chaîne complète et preuves finales)

> **Mise à jour du 11 décembre 2026 : pull request n°17 fusionnée par le propriétaire ; lot 2B-4 OFFICIELLEMENT CLOS (15 h 49 UTC, confirmé à 16 h 26 UTC) avec toutes ses réserves. Limite de six déplacements : option A retenue (10 décembre, 20 h 31 UTC), PROVISOIRE, mesure sur le Samsung du propriétaire OBLIGATOIRE avant toute décision définitive. Mise à jour du 11 décembre 2026 (16 h 51 UTC) : mesure faite sur son Samsung, limite de six VALIDÉE par le propriétaire, sans jamais limiter le nombre de déplacements saisis (résultats exacts : `docs/decisions.md`).** Le texte ci-dessous est la fiche d'origine, conservée.

**À lire en 5 minutes.** Ce lot **ne change aucun code du moteur** : aucun défaut n'a été trouvé, donc rien n'a été « corrigé ». Il ajoute des **tests** (63) et des **mesures**, et il rend compte. Rien ne change dans l'application. Le temps 2C n'est **pas** commencé.

## 1. Ce que tu peux vérifier sans rien installer

- Sur la page de la pull request, le contrôle **« Contrôles, tests et construction »** doit être **vert**.
- **`src/` n'est pas touché** (`git diff --stat origin/main -- src` est vide) ; **aucun test existant n'est modifié** : les **865 tests** de `main` sont conservés, **63 tests** s'y ajoutent (**928** au total), dans quatre fichiers nouveaux de `tests/unit/moteur/` : `scenarios-2b-rejeu` (49), `chaines-remboursements-deplacements` (9), `chaines-proprietes` (2), `chaines-deplacements-longues` (3).
- Résultats de ma session : voir la section 7.

## 2. Le rejeu : les 42 scénarios et les 3 cas particuliers

Le rejeu est l'exécution de **tous** les tests du dépôt. Pour ne rien oublier, `scenarios-2b-rejeu` vérifie que **chacun des 42 scénarios** du programme (le décompte du document `temps-2b-regles-et-scenarios.md`), **CP-08, CP-09, CP-10** et **S-120** (rejoué dès le 2B) porte son numéro dans le titre d'**au moins un test**, et que le document de règles les contient tous ; un scénario sans test, ou un test renommé sans son numéro, fait échouer ce fichier. **Résultat : aucun scénario sans test, aucun test en échec** (928 / 928). Nombre de tests qui portent chaque numéro, tous verts : S-01 à S-05 : 1 chacun · S-40 : 9, S-41 à S-46 : 1 chacun, S-47 : 8, S-48 : 5, S-49 : 6 · S-51, S-52, S-53, S-55 : 1 chacun, S-209 : 5 · S-70 à S-76 : 1 chacun · S-200 : 16, S-201 : 6, S-202 : 16, S-212 : 4 · S-214 : 2, S-215 : 2, S-216 : 7, S-217 : 6, S-218 : 6, S-219 : 5, S-220 : 4, S-221 : 4, S-222 : 6, S-223 : 7, S-224 : 14 · S-120 : 6 · CP-08, CP-09, CP-10 : 10 chacun (ils figurent aussi dans des titres communs).

**Chaîne complète** : appeler le moteur avec **tous** les faits facultatifs présents mais vides (remboursements, bons, confirmations, déplacements, espèces…) donne **exactement** le même résultat (au caractère près) que de ne pas les donner. Les chiffres des scénarios sont ceux de tes documents validés ; **aucun chiffre attendu n'a été modifié dans ce lot**.

## 3. Remboursements partiels et successifs, déplacements intermédiaires, confirmations, origine des sommes non confirmées

**Huit chaînes calculées à la main avant de lancer quoi que ce soit** (`chaines-remboursements-deplacements`, jeu de départ : vêtements 150,00 € par période, février = 150,00 € de dotation sûrs + 150,00 € de janvier non confirmés). Tous les chiffres ci-dessous sont les chiffres écrits **avant** le premier lancement ; le moteur les reproduit **sans qu'aucun ait été changé**.

| Chaîne | Ce qui se passe | Résultat (sûr / non confirmé) |
|---|---|---|
| D1 | dépense de 200,00 € ; remboursements de 50,00 puis 80,00 puis 70,00 € | après 50 : 0 / 150,00 · après 80 : 80,00 / 150,00 · après 70 : **150,00 / 150,00 = la situation sans la dépense** ; coût net 0 ; l'ordre de saisie ne change rien ; 50 + 80 = 130 en une fois |
| D2 | 80,00 € le même mois, puis 120,00 € le mois suivant | février 30,00 / 150,00 (inchangé par la suite) ; mars : **+ 120,00 € au reste libre**, revenus inchangés, coût net 0 |
| D3 | dépense de 100,00 € ; 60,00 puis 60,00 € (dépasse de 20,00 €) | 170,00 / 150,00 ; coût net **− 20,00 €** « à vérifier » ; un avertissement A1 |
| D4 | dépense 200,00 € ; **100,00 € déplacés** vers les imprévus ; remboursement de 200,00 € | vêtements **150,00 / 50,00** ; imprévus 100,00 / 200,00 ; les 100,00 € déplacés restent **non confirmés** de janvier ; total non confirmé = celui du monde sans dépense |
| D5 | un déplacement de 150,00 € **entre** deux remboursements (50,00 puis 150,00 €) | vêtements 150,00 / 0 ; imprévus 100,00 / 250,00 ; total non confirmé identique au monde sans dépense |
| D6 | déplacement vers le **reste libre** entre la dépense et son remboursement | le reste libre porte **100,00 € non confirmés** ; le remboursement ne les rend pas sûrs ; janvier confirmé : tout est sûr |
| D7 | dépense de 250,00 €, déplacement de 100,00 € le 12 (il ne reste que 50,00 €), remboursement de 100,00 € | **le 8** : couvert, pas de K17 · **le 12** (même jour) ou **le 13** : K17, **50,00 € non couverts**, aucun reste libre : **le déficit n'est jamais masqué** |
| D8 | janvier confirmé ; dépense 200,00 € ; remboursement 50,00 € ; février confirmé ; un 2e remboursement de 80,00 € **ajouté après** | mars : **230,00 € sûrs et 150,00 € non confirmés** (février tombe, janvier tient : seule la période d'origine compte) ; saisi **avant** la confirmation : tout sûr (380,00 €) |

**Deux preuves sur des tirages au hasard**, avec des vérificateurs **indépendants du moteur** (`chaines-proprietes`, 20 000 situations à chaque exécution, graine fixe) :

- **A, « jamais de déficit masqué »** : un simulateur à soldes entiers, jour après jour (dépenses, puis déplacement, puis remboursements, M4), dit s'il manque de l'argent à un déplacement. **K17 est donnée exactement dans ce cas** (⇔), aucun reste libre n'est affiché quand il manque de l'argent, et sinon le restant de chaque budget est exactement le solde simulé.
- **B, « l'origine se conserve »** : sur trois mois, avec confirmations de janvier et de février au hasard, des dépenses, des déplacements et des remboursements partiels ou complets (dates différentes) : un remboursement ne rend **jamais plus** que ce que la dépense avait pris (le non confirmé et les restants restent entre « avec la dépense » et « sans la dépense ») ; **complet, il rend exactement le monde sans la dépense** (non confirmé, restants, reste libre) ; **sans déplacement entre les deux, il rend la composition exacte, budget par budget** ; les **opérations enregistrées ne sont jamais modifiées** (les faits sont gelés : toute modification lèverait une erreur ; les déplacements du résultat sont exactement ceux saisis). Les tirages **exercent vraiment** chaque cas (des compteurs de couverture font échouer le test sinon).

**Les tests savent échouer** : quatre défauts introduits exprès dans le moteur (puis retirés) sont **tous détectés** : les remboursements passés **avant** les déplacements du même jour (2 tests en échec), l'origine **blanchie** par un remboursement (7), le retour du **sûr avant le non confirmé** (3), le retour par période d'origine **croissante** (1).

## 4. Chaînes complexes de déplacements et limite de six par jour

`chaines-deplacements-longues` (indépendant du moteur : « un ordre couvre-t-il tout ? » se décide par une **programmation sur les sous-ensembles**, sans énumérer d'ordres) :

- **Jamais de déficit masqué, jusqu'à 9 déplacements le même jour** : **K17 absente ⇒ un ordre couvre vraiment tout**, sur 20 000 situations. **Jusqu'à six : K17 ⇔ aucun ordre ne couvre.**
- **Limite connue, exemple à la main** : 7 déplacements entre deux budgets (a : 0,00 €, b : 10,00 €) : l'ordre m0, m1, m2, m3, m5, m6, m4 couvre tout, mais au-delà de six le moteur passe un ordre **glouton** qui laisse **5,00 € non couverts** : une alerte K17 **inutile** (jamais un déficit masqué). Avec six déplacements, tous les ordres sont essayés : aucune alerte.
- **Chaînes longues sur trois mois** (10 à 20 déplacements entre budgets, reste libre et épargne, confirmations) : conservation vérifiée par les contrôles du lot 2B-2 ; **le total non confirmé des budgets ne change jamais par un déplacement**. **Limite écrite** : la comparaison s'arrête à la fin du premier mois où un déplacement touche le reste libre ou l'épargne, à tout apport d'épargne et à tout déficit : le reste libre **ne se reporte pas avant le temps 2C** et l'épargne **n'a pas de solde**, donc de l'argent qui y est passé n'est plus compté le mois suivant (j'avais d'abord écrit la propriété sans cette restriction : elle échouait à cause de **ma propriété**, pas du moteur, voir section 6).

**Mesures de la limite** (pire cas : aucun budget n'a d'argent, aucune coupe possible, tous les ordres sont essayés ; médiane) :

| Déplacements le même jour | Node, cette machine | Chromium, même machine | Chromium, processeur ralenti ×4 | Chromium, ralenti ×6 |
|---|---|---|---|---|
| 6 (la limite actuelle) | 1,0 ms | 2,0 ms | 7,6 ms | 6,9 ms |
| 7 | 4,1 ms | 5,9 ms | 32 ms | 46 ms |
| 8 | 30 ms | 43 ms | 217 ms | 355 ms |
| 9 | 272 ms | 441 ms | 1,8 s | 3,0 s |
| 10 | 3,5 s | 3,4 s | 17,8 s | (non mesuré) |

**Ce qui est réellement mesuré, et ce qui ne l'est pas** : ces chiffres viennent d'un **serveur dans le nuage** (Node 22, Chromium de Playwright) ; le « ralenti ×4 / ×6 » est une **émulation du processeur** de Chromium, **pas un téléphone** : un vrai téléphone peut être plus lent ou plus rapide (mémoire, chaleur, navigateur). **Aucune mesure sur un vrai téléphone n'existe encore.** Pour en avoir une : j'ai fabriqué une **page de mesure** (aucune donnée, rien n'est envoyé) que tu ouvres sur ton téléphone ; elle chronomètre les mêmes cas et affiche l'appareil. Lien et fichier dans la réponse du fil ; elle est aussi dans `temps-2b/lot-2b-4/mesures/`.

**Ce que coûte la limite** (tirages de plus de six déplacements, ordre glouton comparé à tous les ordres) : à **7** déplacements, une alerte **inutile** dans environ **1,6 %** des cas (6 sur 370) et un manque affiché plus grand que le meilleur ordre dans environ 12 % ; à **8** : 0,4 % (4 sur 982) et 9 %. **Jamais** un déficit masqué (prouvé ci-dessus). Un même jour avec sept déplacements ou plus est, de plus, très rare pour un budget personnel.

**Ma recommandation (décision à toi, par écrit)** : **A, garder six** (aucun changement de code) : le coût de l'ordre complet est multiplié par 4 à 10 à chaque déplacement de plus, le gain est faible (alertes inutiles rares, jamais dangereuses). **B, passer à sept** (pire cas ≈ 32 à 46 ms avec processeur ralenti) ou **C, huit** (≈ 220 à 350 ms) seulement **après** ta mesure sur le vrai téléphone. Je ne modifie rien sans ta décision.

## 5. Les confirmations au milieu d'une chaîne (M11) et l'origine des sommes non confirmées

Couvertes par D6 et D8 (sections 3), par les tirages avec confirmations de janvier et de février (preuve B) et par les tests du lot 2B-3 (`remboursements-m10-m11`). **Rien d'autre n'est vérifié** : aucune mesure de la mémoire, aucun essai sur de vraies saisies.

## 6. Méthode « tests avant programmation » : ce qui s'est vraiment passé

- **Aucun code du moteur n'a été écrit** : les tests (chiffres calculés à la main, ou vérificateurs indépendants) ont été écrits **avant** tout lancement, et le moteur les a satisfaits. Il n'y avait donc **rien à programmer** ; je ne présente pas ce lot comme « rouge puis vert ».
- **Premier lancement : 11 rouges sur 60**, **tous dus à mes propres tests** : (1) pour les 9 chaînes et la preuve B, j'avais appelé le contrôleur du lot 2B-2, qui ne connaît pas les remboursements (sa formule ne contient pas le remboursé) ; le contrôleur du lot 2B-3 les contient déjà : j'ai retiré l'appel inutile ; (2) la preuve A : mon simulateur traitait deux événements tirés au même jour comme deux jours (un remboursement avant un déplacement du même jour), au lieu de respecter M4 : jours dédoublonnés ; (3) la preuve B : j'avais lu le montant d'une dépense au mauvais endroit (aucun remboursement n'était tiré) ; **le garde « le test n'est pas vide » l'a attrapé** ; corrigé. **Après ces corrections de test, aucun chiffre attendu n'a changé** et tout est passé.
- **Troisième fichier** : la propriété « le total non confirmé ne change jamais par un déplacement » a échoué deux fois (graines 3 et 4) **à cause de ma propriété** : elle ignorait que le reste libre ne se reporte pas avant le 2C, que l'épargne n'a pas de solde et qu'un déficit est payé par le reste libre. Je l'ai restreinte aux cas où elle est vraie (limites écrites en section 4). **Ce n'est pas un défaut du moteur.**
- Une **mutation** a montré que les tests détectent les défauts (section 3).

## 7. Vérification finale

Résultats de ma session, sur le code de la pull request, **le 10 décembre 2026** :

- contrôle des données personnelles OK, types OK, **928 / 928 tests unitaires** (865 existants inchangés + 63 nouveaux, 64 fichiers), construction OK, **188 / 188 essais en navigateur** ;
- **un million de situations** tirées au hasard (`KOMBIEN_CAS_ALEATOIRES=1000000`) sur les six fichiers de propriétés (`chaines-proprietes`, `chaines-deplacements-longues`, `remboursements-proprietes`, `budgets-proprietes`, `deplacements-proprietes`, `proprietes`) : **40 tests sur 40 passent** en 31 min 20 s, aucun contrôle en défaut ;
- `src/` identique à `main` (aucun code du moteur modifié) ; `main` : merge 3aa06bb, contrôles verts ;
- le résultat des contrôles de la pull request elle-même est à lire sur sa page : **ne considère pas ce lot comme vert avant de l'y avoir vu**.

## 8. Limites connues

- **Aucune mesure sur un vrai téléphone** (section 4) ; la limite de six reste **provisoire** tant que tu n'as pas décidé. *(Fiche d'origine. Mise à jour du 11 décembre 2026, 16 h 51 UTC : mesure faite sur ton Samsung, limite de six validée par toi ; un seul téléphone testé, d'autres appareils resteront utiles.)*
- Au-delà de six déplacements le même jour : **alerte K17 parfois inutile**, jamais de déficit masqué.
- Le reste libre ne se reporte pas et l'épargne n'a pas de solde **avant le temps 2C** (non commencé).
- Les chiffres viennent de **tes documents** ; la cohérence avec **de vraies saisies** n'est pas prouvée.
- **Les six points de vigilance obligatoires** restent en vigueur avant tout raccordement : (1) double comptage reçu ≠ prévu ; (2) rattachements au-delà de 366 jours ; (3) seuils de détection provisoires ; (4) apport d'épargne saisi aussi comme revenu ; (5) retrait d'espèces saisi aussi comme dépense ; (6) double comptage lié aux remboursements, bons et avoirs. **Aucun n'est levé par ce lot.** Le moteur reste **pur et non branché**.
- Aucun écran, aucun texte final : ce sera l'étape 3 (saisie simple des remboursements : cahier V1.25, section 3 unvicies).
