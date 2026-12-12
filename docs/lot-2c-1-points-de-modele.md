# KOMBIEN — Temps 2C : relecture de la V2.1 et points de modèle du lot 2C-1 (propositions ; rien n'est programmé)

> *Copie, dans le dépôt (D-C16, validée le 11 décembre 2026 ; alignement autorisé par le propriétaire le 12 décembre 2026, 10 h 43 UTC), de la relecture de la V2.1 et les points de modèle du lot 2C-1. Le texte garde la forme d'origine (adressé au propriétaire, à la deuxième personne). **Seul le lot 2C-1 est autorisé** (12 décembre 2026, 10 h 43 UTC) ; les lots 2C-2 à 2C-7 ne le sont pas. Les six points de vigilance obligatoires avant tout raccordement du moteur restent en vigueur (`docs/decisions.md`). Décisions : D-C1 à D-C16 = A (11 décembre), D-C17 = A et D-C18 = B (11 décembre), **D-C19 = A (12 décembre : le lot 2C-1 ne programme que le cas « reste déclaré » ; « période certaine » arrive au lot 2C-2)**.*

**Document du 12 décembre 2026, 10 h UTC environ. Documents seulement : aucun code, aucun test, aucune branche, aucune pull request, rien de fusionné.** Réponse à ton message de 09 h 53 UTC. Toujours **0 € de frais supplémentaires**, tous les chiffres sont inventés. **Aucun lot n'est autorisé.**

## 1. En une phrase

**La V2.1 tient avec tes décisions, sauf une phrase (R12.3).** J'ai trouvé **deux erreurs à moi** dans les documents du 2C (corrigées), **un nœud d'ordre entre le lot 2C-1 et le lot 2C-2** (une décision à toi, **D-C19**) et **deux résidus de vocabulaire** dans R18.

## 2. Ce que j'ai fait

- **Relu la V2.1 en entier** (890 lignes : R1 à R22, sections 6 à 8), puis mes trois documents du 2C.
- **Recalculé** avec un petit modèle jetable, **hors dépôt, pas le moteur** : il prouve que **mes formules sont cohérentes entre elles**, pas que le futur moteur les respectera (c'est le rôle des tests, écrits avant le code). **20 000 chaînes tirées au hasard** avec des corrections après confirmations.

## 3. Les vraies contradictions (quatre) et ce que j'en fais

| N° | Ce que j'ai trouvé | Preuve | Traitement |
|---|---|---|---|
| **C-12** | **Ordre des lots.** R-C2 (lot 2C-1) dit « sûr si la période est *certaine* », mais **le niveau « certain » n'existe pas dans le moteur** (le temps 2A ne le donne jamais) et **il est programmé au lot 2C-2**, qui dépend du 2C-1 | lecture du programme (sections 3.1 et 3.2) | **Décision D-C19** (section 5) |
| **C-13** | **Deux erreurs à moi.** **(1) S-264** : « déclaré 622,32 € » à la clôture alors que **le reste libre affiché après les 100,00 € affectés est 522,32 €** ; déclarer 622,32 € crée un **écart de + 100,00 €** : **1 422,32 € au lieu de 1 322,32 €, 100,00 € comptés deux fois**. **(2) R24.11** : sa parenthèse comptait comme sûr un euro affecté **pris sur du non confirmé** (base de 400,00 € au lieu de 300,00 € en cours de période) | modèle jetable ; S-264 et R24.11 relus ligne à ligne | **Corrigées** : S-264 (déclaré 522,32 €, variante (d) en cours de période), R24.11 réécrite, R-C2 point (3), **défauts volontaires 58 et 59** |
| **C-14** | **R12.3 (V2.1) contre sa propre section 6** : « votre montant confirmé reste » reporte le confirmé **même quand les faits ne le soutiennent plus**, alors que la section 6 et R18.6 disent que **le report est le reste libre de la période précédente** (l'équation n'a aucun terme « écart »). **C'est C-11, vu du côté de la V2.1** | **12 627 chaînes sur 20 000** cassent l'égalité à une frontière avec la lecture à la lettre ; **0 sur 20 000** avec ton choix F-6 | **Ton choix F-6 règle la contradiction.** À reporter dans `docs/` (D-C16) **après ta fusion de la n°18** : R12.3 dernière phrase, et **R10.2 / R10.5** (« devient report confirmé » vaut **au moment de la déclaration**). Aucun chiffre validé ne change |
| **C-15** | **Deux résidus de vocabulaire** dans la V2.1 déjà alignée par la n°18 : R18 « Pourquoi » (« ce qu'il peut réellement dépenser ») et R18.5 (« le reste libre (disponible) »). Aucun calcul n'est touché | grep de « disponible » et « dépenser » | À corriger dans la **pull request de documents D-C16**, **pas** dans la n°18 (je ne la touche pas pendant que tu la relis) |

## 4. Ce que j'ai vérifié et qui TIENT

- **R-C2 et fiabilité.** R11.10 (« à jour » retombe à la première correction dans la couverture) et R12.3 (le montant déclaré reste un fait) **ne se contredisent pas** : l'un parle de l'**état des dépenses**, l'autre du **montant déclaré**. Après une correction : la période redevient **« probable »** (jamais « certaine ») tant que tu ne reconfirmes pas, l'écart est signalé, le confirmé reste dans l'historique.
- **R-C7 et conservation.** **Principal + non confirmé + à vérifier = Σ (propre + ajustements)** à chaque période : **0 échec sur 20 000 chaînes** (corrections avant et après confirmations, confirmations faites dans un ordre quelconque). *Les annulations seront testées dans le vrai moteur (propriété P-21) : mon modèle ne peut pas les démontrer, il les redonne par construction.*
- **S-266.** Les chiffres tiennent (aucune proposition tant que 70,00 € sont à vérifier ; 85,00 € de plafond après ta confirmation). **J'ai précisé la séquence** : le mois 2 avait été déclaré 100,00 € **avant** la correction ; **tu résous l'écart** soit en déclarant 170,00 € (les 70,00 € deviennent sûrs), soit en déclarant 100,00 € (écart − 70,00 €, ajustement visible, les 70,00 € sont écartés).
- **Les 85 scénarios validés de la V2.1** : **aucun ne confirme puis corrige** : **aucun résultat figé ne change** (R12.7 b respectée).
- **« À vérifier ».** Ton « l'écart reste à vérifier » est **une étiquette sur une somme**, pas l'état « À vérifier » de R19.8 (qui retire tout montant) : sinon F-6 serait impossible (le principal doit rester affiché).

## 5. La seule décision indispensable avant le lot 2C-1 : D-C19

**Que programme le lot 2C-1 pour « sûr » ?** **A** *(ma recommandation)* : **seulement le cas « reste déclaré »** (R10.5) et le « à jour » du 2B ; **le cas « période certaine » arrive au lot 2C-2** avec le niveau « certain » ; en attendant, **toute part non déclarée est non confirmée** (direction prudente, aucun chiffre validé ne change, le lot le plus risqué reste le plus petit). **B** : avancer le niveau « certain » (sans bornes) dans le 2C-1 (le lot grossit de 20 à 30 tests). **C** : abandonner le cas « période certaine » (**contraire à D-C2 = A** que tu as validée).

**Questions du 2C-2 que je ne te pose PAS maintenant** : « période certaine » = ses propres faits ou aussi son report (je recommanderai : ses propres faits) ; si une période est à la fois certaine et déclarée, **la déclaration l'emporte** (F-5).

## 6. Mes lectures appliquées par défaut (à corriger si elles sont fausses)

**L1 à L7** (programme, section 9 sexies) **et deux nouvelles** : **L9** une déclaration porte sur **le reste libre total affiché** (report compris, après les affectations déjà faites) ; **L10** une somme déjà déplacée dont l'origine **est** la période déclarée devient sûre par cette déclaration, une somme d'**une autre** période non confirmée reste non confirmée (S-260). **L8** (répartir les économies existantes, à ta demande) : **reportée au lot 2C-6**, comme tu l'as dit.

## 7. Ce que contiendrait le lot 2C-1 (si tu l'autorises)

**Contenu** : le report en deux parts et par période d'origine (R-C1), « sûr » (R-C2, selon D-C19), l'ordre de consommation et le déficit qui reste dans le principal (R-C3), la confirmation du reste et l'ajustement (R10.5), les trois traitements du déficit (R10.6), la continuité entre périodes (R-C6), les corrections avec report (R-C7), le report chaîné après une absence (R20.5). **Ne contient pas** : bornes, calcul partiel, épargne, provisions, bilans, projets (lots suivants), écrans, raccordement.
**Méthode** : **mesure zéro du moteur actuel d'abord** (les seuils de fluidité se décident par écrit avec toi après), **tests écrits avant le code**, **les 928 tests existants inchangés**, moteur **pur et non branché**, **six points de vigilance obligatoires**.

## 8. Pour démarrer le lot 2C-1, il faut

1. **ton autorisation écrite du lot 2C-1 seul** ;
2. **ta réponse sur D-C19** ;
3. *(pas nécessaires)* la fusion de la n°18, la question L8 (lot 2C-6), les seuils de fluidité (après la mesure zéro).

## 9. Pull request n°18

État vérifié le 12 décembre : **ouverte, non fusionnée, prête** (voir la réponse du fil pour le détail et les gestes). **Je n'y ai pas touché.**
