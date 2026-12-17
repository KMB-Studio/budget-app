# Lot 2C-3 — état intermédiaire, NE PAS FUSIONNER

## Autorisation et référence

Sylvain a validé V1–V6, puis M1–M3 du document « Points de modèle avant code » (version 0.4) et a explicitement autorisé la programmation du seul lot 2C-3 le 16 décembre 2026. Aucune autre étape, aucun raccordement, aucune fusion ne sont autorisés.

Référence locale de départ : `main` à `3ad8df2df92978f21ddfac4af7d8ce4e4628f581`. Node 22.24.0, `npm ci`, `npm run verifier` : 93 fichiers de tests, 1 588 tests réussis avant modification. Les anciens tests, leurs références et les protections ne sont pas modifiés.

## Ce qui a été programmé à titre intermédiaire

- Nouveau calcul pur des soldes et réserves par compte, modes soldes/mouvements, variations expliquées ou non, A2 et K9, montant de départ informatif, rapprochements D-C8 et M3, calcul arithmétique des cibles datées.
- Nouvelle gestion des identités de comptes dans les déplacements ; transfert interne distinct des apports, sorties et versements ; registre local d'origines avec possibilité de localisation incertaine.
- Intégration additive `calculerBilansAvecEpargne` : projection d'épargne fondée sur les faits réels et sur les mêmes confirmations que la fiabilité, sans créer de versement supplémentaire. L'interface et le stockage ne sont pas raccordés.
- Conservation de l'ancienne empreinte lorsqu'aucun compte n'est désigné ; empreinte des déplacements nommés étendue aux identités de compte (D-C30). La couverture exhaustive des confirmations, modifications et révisions reste à faire.

## Preuves intermédiaires

25 nouveaux cas de la projection, 5 nouveaux cas de provenance locale et 6 nouveaux cas d'intégration ont été écrits et exécutés avant implémentation (rouges), puis exécutés après leur implémentation (verts). Le registre local réel a subi un contrôle supplémentaire de 20 000 chaînes à 12 opérations, soit 240 000 opérations fictives, conservation au centime par origine. Ce contrôle ne porte pas sur le moteur financier complet. Les journaux sont conservés hors dépôt. Les deux tests S-240/S-260 restent volontairement actifs en échec, et non ignorés.

## Blocage technique constaté, pas une décision produit

Le moteur 2B calcule les déplacements avant le report 2C-1. Le stock de reste libre avec provenance est réinitialisé à chaque période dans `construireModele`, puis le report est calculé dans une passe distincte. Un déplacement du reste libre du mois 2 vers un compte ne peut donc pas consommer la part du mois 1 comme la recette le demande.

- S-240 : total 666,96 € correct ; les 300,00 € sont attribués, à tort, au 1er février au lieu du 1er janvier. Le test exige également la ventilation correcte du report restant et la provenance dans le budget de courses.
- S-260 : total déclaré 650,00 € correct ; l'origine des 300,00 € arrivés dans courses est encore février et non janvier. La confirmation ultérieure de l'origine doit changer son statut sans changer son origine.
- Ne pas simplement renommer une origine dans le résultat : la ventilation du report, les budgets, les déficits, les remboursements et les réexamens doivent conserver les mêmes parts et ne jamais compter deux fois une somme. Il faut relier les deux calculs, en conservant les résultats des anciennes interfaces et les tests existants. La suite doit également examiner l'absence de compte, les comptes fermés/observations contradictoires, les paiements anticipés et les révisions pour chaque type de mouvement, les écarts non résolus et la provenance réelle (pas les stocks déclarés).

## Reste à faire

Résoudre S-240 et S-260, couvrir **tous** les scénarios 2C-3 du programme (dont S-80 à S-84 et CP-12), vérifier P-2/P-11/P-12/P-13 dans le moteur complet, les limites et les incohérences stock/provenance, effectuer les mutations prévues, le mini-million et les mesures de performance, relire et simplifier le code, contrôler à nouveau tous les tests et la compilation de production. Aucune réserve antérieure ni vigilance n'est levée. Ce document ne constitue pas un bilan définitif, ni une demande de fusion.

## Contrôle de l'état intermédiaire

`npm run verifier` (après correction du vocabulaire technique, sans modification des garde-fous existants) : contrôle données personnelles OK, TypeScript OK, 98 fichiers dont 97 réussis ; 1 625 tests réussis, 2 en échec, sur 1 627. Les 1 588 anciens tests passent ; 37 nouveaux passent (dont la propriété du registre) ; les deux seuls échecs sont S-240 et S-260. Le contrôle global est donc **rouge**. Les nouveaux calculs ne sont pas déclarés livrés, ni autorisés à la fusion.

## Mise à jour du 17 décembre 2026 — correction du pont de provenance

L'état rouge ci-dessus est historique. S-240 et S-260 passent maintenant : une première passe établit les montants, puis le report et les déplacements avancent ensemble avec un même stock de parts. La partition restante permet de recalculer la ventilation sans additionner de nouveau le report. Les pièces issues du report et celles du budget sont distinguées en interne. Les anciennes interfaces et les 1 588 anciens tests restent inchangés.

Tests complémentaires : deux virements successifs, aller-retour, montant à vérifier exclu de la provenance disponible, consommation par la période courante, K15 et déclaration tardive (jours distincts). Le nouveau test de deux virements de 200 € déclare explicitement ces opérations distinctes de l'échéance prévue : sans ce fait, K15 rend le report inconnu. Le test K15 couvre cette protection séparément. Aucun attendu financier n'a été changé.

`npm run verifier` sur Node 22.24.0 : contrôle des données personnelles et TypeScript OK, **99 fichiers et 1 634/1 634 tests réussis** (46 nouveaux). `npm run build` réussi. Propriété complémentaire : 20 000 chaînes de 12 périodes avec un modèle FIFO indépendant, uniquement des mouvements couverts entre le reste libre et deux comptes, sans dépense, déficit, déclaration ou horaire ambigu. Dans un sous-ensemble de 1 000 chaînes, neutralité des soldes et du montant de départ vérifiée sur l'intégralité du résultat financier. Il ne s'agit pas d'une preuve exhaustive du moteur complet.

**Brouillon maintenu, ne pas fusionner.** Les vérifications restantes incluent notamment les déclarations tardives couvrant plusieurs origines, les confirmations effectuées le même jour (pas d'heure connue des déplacements), les versements directs, les incohérences stock/provenance, les scénarios restants, les mutations, le mini-million et les mesures de performance. La double passe a un coût à mesurer. Aucun raccordement, aucune réserve antérieure levée.

## Mise à jour du 17 décembre 2026 — contrôle du stock et versements directs

- R-C9 : le nouveau contrôle compare le solde observé à une borne basse de la provenance localisée par les mouvements réellement effectués. Un solde déclaré trop bas ne détruit ni ne crée de morceaux. Par exemple 300 € suivis puis un solde déclaré de 100 € signalent un écart de 200 €, sans modifier les montants ou les origines. Une observation et un mouvement le même jour déclenchent un avertissement d'ordre inconnu, pas un écart chiffré inventé.
- R7.3 : la projection utilise la nature réellement comptée par le moteur, exclut les lignes purement informatives et conserve le compte effectif du versement. Un versement direct déjà compris dans une ligne financière transmet sa provenance au registre sans produire une seconde ligne ni un second débit. Le retour en février de 300 € versés en janvier conserve l'origine de janvier.
- Tests ajoutés avant code : 7 de contrôle du stock et 5 d'intégration directe. Échecs initiaux consignés hors dépôt, puis 43/43 tests ciblés réussis. Vérification complète : contrôle des données personnelles et TypeScript OK, **99 fichiers et 1 646/1 646 tests réussis** (58 nouveaux depuis main) ; compilation de production réussie. Aucune référence de non-régression ni ancien test changé.

**Limites à ce stade :** la borne du stock peut être insuffisante pour établir un écart lorsque des opérations anonymes ou de même date rendent leur localisation incertaine ; une absence d'avertissement n'est pas une preuve d'exactitude du solde. Pour la provenance des versements directs de même date que des déplacements explicites, la convention technique provisoire applique les déplacements d'abord, puis les versements par identifiant (sans prétendre connaître l'heure réelle). Il reste à démontrer le traitement de cette ambiguïté, les confirmations et révisions exhaustives (y compris les versements directs), les propriétés avec déficits et remboursements, le mini-million, les mutations, et les mesures complètes sur les jeux SIM. Aucune autorisation de fusion, aucun raccordement, aucune réserve antérieure levée.

**Première mesure exploratoire (pas la recette D-C15 complète)** : sur Node 22.24.0, les jeux de référence SIM-1 à SIM-4, avec les mouvements d'épargne localisés sur un compte fictif, 3 répétitions successives de chaque chemin dans la même session, donnent les médianes suivantes (ms) : 15,42 → 18,55 ; 37,39 → 94,49 ; 120,31 → 303,54 ; 225,43 → 667,58. Les couples reste libre / à vérifier concordent dans chaque période des quatre jeux. Le ralentissement sur 10 ans est proche de ×3 ; c'est un point de vigilance à traiter avant toute conclusion ou fusion. La mesure n'est pas celle du Samsung, ne porte pas sur la mémoire, les gestes de correction et les confirmations, ni trois comptes ou toutes les variantes du lot ; elle ne permet pas de fixer un seuil de fluidité. Les scripts et journaux sont conservés hors dépôt. La comparaison porte sur les deux chemins du moteur courant dans une session, non sur deux versions de l'application installée.

## Mise à jour du 17 décembre 2026 — optimisation mesurée, sans changer les résultats

Profil Node : les coûts principaux sont le modèle des budgets, les prélèvements/fusions des morceaux et les allocations. Les deux appels au modèle restent indispensables à cette architecture provisoire. Optimisation sans cache persistant : index des attributions par période et des dépenses par ticket, regroupement des faits par jour, accès aux statuts du pont par rang numérique. Chronologie, règles de choix, contrôles et résultats inchangés.

Mesures sur une copie de référence (arbre 60370c5ed60b9a515ab7d6bf7ed28d432bb3fe8d) et le moteur modifié, même machine, 5 mesures alternées par jeu ; les résultats complets des quatre jeux sont strictement égaux. Le vérificateur de parité a été créé et exécuté avant modification ; il vérifie la non-régression, pas une nouvelle règle. Les premières mesures d'indexation étaient mixtes, le passage aux rangs numériques améliore la dernière série :

| Jeu | Avant optimisation (ms, médiane) | Après (ms, médiane) |
| --- | ---: | ---: |
| SIM-1 | 17,31 | 16,82 |
| SIM-2 | 79,55 | 65,98 |
| SIM-3 | 272,35 | 239,72 |
| SIM-4 | 567,57 | 476,20 |

Sur SIM-4, environ 16 % de diminution dans cette série (pire 795,52 → 534,68 ms). Une autre série (3 répétitions, comparaison des deux chemins *après* optimisation) mesure encore 227,14 ms sans le calcul d'épargne contre 384,10 ms avec ce calcul, médianes de la même session, soit un surcoût d'environ 69 %. Les séries ne sont pas directement comparables entre elles. Le ralentissement n'est donc pas entièrement résolu ; pas de seuil de fluidité décidé. Une mesure de mémoire isolée et les mesures complètes de D-C15 restent à réaliser. Jeu d'épargne fictif avec un compte nommé et mouvements de référence, non représentatif de toutes les variantes du lot ; pas de mesure sur téléphone.

Contrôles supplémentaires : 12 variantes SIM (correction ancienne, ajout en période courante, confirmation intermédiaire, niveau certain) et 300 mondes pseudo-aléatoires, **312 égalités profondes**, dont 7 refus identiques. Ce contrôle de parité n'est pas le vérificateur financier indépendant. `npm run verifier` : garde données OK, TypeScript OK, **1 646 tests sur 1 646, 99 fichiers** ; `npm run build` OK. Aucune modification des anciens tests, aucun raccordement, aucune fusion. Les limites de la recette précédente sont maintenues, notamment les ambiguïtés de même date et le mini-million complet. Journaux, profil et scripts conservés hors dépôt.

## Mise à jour du 17 décembre 2026 — confirmations nommées et nouveau blocage à traiter

**D-C29, D-C30, D-C34.** Quatre nouveaux tests échouaient : la réalité du versement nommé était utilisée pour vérifier la confirmation, mais l'empreinte remise au futur geste de confirmation omettait son compte ou ses extrémités ; un ancien champ compte pouvait également écraser la nature effective d'une ligne devenue revenu. Correction : une seule réalité effective sert aux deux usages, le compte ne remplace jamais la nature réellement comptée. La confirmation d'un transfert interne ne crée aucun flux net ; sa demande est exposée séparément dans le nouveau champ technique facultatif `situationEpargne.transfertsInternesAConfirmer`, avec les deux comptes, le motif et la révision courante, sans raccordement à l'interface. Deux tests échouaient sur l'absence de cette demande, avant implémentation. Après correction, **152/152 tests ciblés** (dont les dix nouveaux de `epargne-confirmations.test.ts`) réussissent.

**Nouveau test rouge R-C9, non ignoré :** `epargne-confirmations-tardives.test.ts`. Un exemple indépendant : 322,32 € propres en janvier, 322,32 € propres en février ; en mars 300 € versés depuis le reste libre vers l'épargne puis repris dans un budget, origine janvier. Une déclaration de février de 644,64 €, faite le 31 mars *après* ces déplacements, ne doit pas changer l'origine janvier des 300 € déplacés ni les rendre sûrs (la déclaration ne porte pas sur leur période d'origine). Le moteur les réattribue pourtant à février et les classe sûrs. L'annulation de la déclaration restitue les mouvements et le total antérieurs (second test vert). Avant tout nouveau changement, il faut distinguer le report historique calculé avec les déclarations, l'ordre des événements au jour du mouvement, et la confirmation de ce qui reste dans le reste libre. Le bloc de report créé par une déclaration de plusieurs origines ne permet actuellement pas de retrouver celles que les mouvements avaient déjà consommées. **Il serait incorrect de simplement changer le libellé de l'origine dans le résultat** : le stock de morceaux, les statuts, le report et les budgets doivent rester cohérents à chaque frontière. Les événements le même jour dont l'ordre est inconnu nécessitent également un traitement explicite ; ne pas inventer d'heure.

Ce diagnostic est une limite du lot 2C-3 en développement, pas une nouvelle règle produit. Les résultats financiers historiques et les protections existantes doivent être conservés. Le test rouge est actif ; aucune conclusion de recette ni fusion. L'optimisation publiée précédemment ne règle pas ce cas. Les propriétés indépendantes complètes, mutations, mini-million et mesures restent ouverts.

Contrôle complet de cet état : garde des données OK, TypeScript OK, **100 fichiers réussis sur 101 ; 1 657 tests réussis, 1 échec sur 1 658** (le nouveau test tardif cité ci-dessus). Les 1 588 historiques passent. `npm run build` OK. Le résultat global est volontairement signalé **ROUGE**, même si la compilation est verte. Aucun test historique ni son attendu n'a été changé.
