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
