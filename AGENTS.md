# KOMBIEN — consignes de travail pour Codex

> Fichier de consignes racine pour la reprise du projet par Codex, validé par Sylvain le 16 décembre 2026 pour intégration dans une PR exclusivement documentaire qu'il fusionnera lui-même. Aucune programmation ni fusion n'est autorisée à l'assistant ; aucune règle existante n'est remplacée.

## 1. Autorité et lecture obligatoire

- Sylvain est le propriétaire et le seul décideur du périmètre, des choix produit et des fusions. S'exprimer en français, clairement, sans jargon inutile ; messages concis ; lui demander une décision lorsqu'elle manque ou qu'une règle se contredit.
- **Avant le moindre travail de développement**, lire intégralement `CLAUDE.md` (consignes historiques conservées), `docs/decisions.md`, `docs/etape-2c2-bilan-definitif.md` (réserves et section 12), `docs/etape-2c2-d-c29-recette.md` (notamment 10 à 12), `docs/temps-2c-programme.md`, `docs/temps-2c-regles.md`, `docs/regles-financieres-v2-1.md` et les documents applicables au lot. Dans les consignes, les décisions explicites plus récentes priment sur un état historique contradictoire ; aucune règle financière ne peut être modifiée par interprétation d'un résumé.
- Obtenir et lire le cahier des charges le plus récent validé par Sylvain et la note de reprise du dossier de passation conservé hors dépôt. Le dossier hors dépôt contient les preuves, scripts, journaux et mesures ; respecter le manifeste d'origine, ne jamais publier cette archive dans le dépôt. Adapter les chemins absolus Claude à l'environnement actuel sans altérer les preuves d'origine.
- Si les documents nécessaires ne sont pas accessibles, signaler le manque et attendre. Ne pas prétendre avoir lu un fichier inaccessible.
- À chaque première reprise, vérifier `git status`, branche, commit de `main`, pull requests ouvertes et contrôles GitHub ; ne pas supposer que cet état figé est encore actuel. Ne faire aucune modification tant que le périmètre n'est pas autorisé.

## 2. Situation de référence au 16 décembre 2026

- Dépôt `KMB-Studio/budget-app`, application PWA ; le moteur financier est pur, non raccordé.
- `main` vérifié : `b902284c1288aa8d111936f97753a1681108bb60`, fusion PR 32 (documents seulement), trois contrôles réussis. PR 29, 30, 31 et 32 fusionnées par Sylvain. Lot 2C-2 officiellement clos le 16 décembre 2026 à 19 h 01 UTC, avec l'intégralité de ses réserves. Référence locale archivée : 1 588/1 588 tests réussis sur `183870f` (PR 31). Ce n'est pas une nouvelle exécution des tests.
- Lot 2C-3 **NON AUTORISÉ** ; les lots 2C-4 à 2C-7, étape 2D, étape 3, OCR, questionnaire et raccordement ne sont pas autorisés. PR Dependabot n°4 en attente, aucun traitement sans autorisation.
- La séquence future est le temps 2C (lots restants), puis étape 2D « Sécurité, confidentialité et pérennité de l'application », avant l'étape 3, sauf décision écrite ultérieure de Sylvain. Cette description n'est pas un ordre de commencer.

## 3. Autorisations, branches, tests et comptes rendus

- **Jamais de programmation ni d'étude hors périmètre sans autorisation explicite du propriétaire.** Une autorisation portant sur un lot ne couvre aucun autre lot. En cas d'anomalie hors périmètre : la signaler et proposer des options ; attendre l'accord.
- **Ne jamais fusionner soi-même**, modifier directement `main`, ni forcer une réécriture de l'historique. Créer une branche et une PR par périmètre autorisé. Le propriétaire fusionne ; vérifier ensuite `main`, le commit et les contrôles. Aucune conclusion de clôture sans sa décision. Pas de modification de fonctionnalités, tests existants ou protections sans autorisation spécifique.
- Tests avant le code : prendre les résultats attendus dans les règles et scénarios validés ou les calculer indépendamment ; montrer l'échec attendu des nouveaux tests avant programmation ; jamais ajuster un attendu pour faire passer le code. Conserver intégralement les tests existants et `tests/unit/moteur/non-regression-references.json` (ne jamais le régénérer). Documenter tout écart avant fusion.
- Utiliser Node 22 conformément au dépôt ; vérifier les scripts de `package.json` avant d'exécuter : `npm ci`, `npm run garde-donnees`, `npm run verifier`, `npm run build` et, lorsque pertinent/autorisé, `npm run test:e2e`. Rapporter les nombres de tests, le commit, les commandes, les résultats, les fichiers modifiés et les limites. Ne jamais annoncer une exécution qui n'a pas eu lieu.
- Séparer la preuve d'un comportement, les limites d'un test et une proposition. Conserver les mesures et journaux reproductibles, manifeste SHA-256 hors dépôt ; utiliser uniquement des données fictives. Les scripts de mutation qui modifient temporairement le code doivent restaurer leur état, être exécutés isolément et faire l'objet d'un contrôle Git.
- À la fin de chaque tâche réellement achevée, écrire « ✅ TERMINÉ » en dernière ligne. Si une validation ou une action de Sylvain reste nécessaire, l'indiquer avant cette mention. Ne jamais utiliser cette mention pour une tâche inachevée.

## 4. Exigences non négociables

- **0 € de frais supplémentaires**, pas d'achat, d'abonnement à un service, d'API payante, d'hébergement payant ni de nouvelle dépendance commerciale sans décision écrite. GitHub Pages pour le développement ; toute commercialisation est facultative.
- **D13** : aucun paiement, abonnement ni verrou Premium en V1 ; l'architecture seule prépare les offres. L'éducation financière, la sécurité et l'accessibilité restent toujours gratuites.
- **Aucune connexion bancaire**. Aucune donnée personnelle ou financière réelle dans GitHub (dépôt public), aucune donnée de santé enregistrée ou déduite, aucun secret exposé ; isoler démonstration, test et données réelles. Préserver toutes les protections, les sauvegardes chiffrées, leur compatibilité et le droit d'exporter ses données. Pas de promesse absolue de sécurité, pas de revente de données.
- Montants en centimes entiers, calendrier local, identifiants stables, moteur pur sans stockage, horloge, écran ou hasard ; date du calcul passée explicitement. Les mêmes règles et chiffres pour tous les profils. Aucun montant incertain présenté comme disponible, aucun déficit masqué, aucun double comptage. Ne jamais présenter le reste calculé comme un solde bancaire.
- Aucune opération future ne compte comme réalisée sur la seule foi de la date. La déclaration d'un paiement anticipé doit être confirmée effectivement. Respecter les priorités de correction des faits (F-5, F-6), `revisionFinanciere` distinct du compteur de stockage, les empreintes des faits et les confirmations. Les obligations exactes de 11.7 et 12.5 de la fiche D-C29 sont requises à l'étape 3. Les anciennes confirmations incomplètes gardent les limites documentées. Les variantes d'A9 (rentrée, remboursement, déplacement) restent à valider textuellement à l'étape 3 avant affichage.
- Les sommes « à vérifier » sont déjà incluses dans les montants calculés selon leurs règles : jamais les ajouter une seconde fois, les dire disponibles ou les utiliser pour une suggestion d'épargne. R24/L8 à reprendre au lot 2C-6 ; jamais de suggestion si écart non résolu selon les règles validées. Le niveau « certain » reste une option désactivée par défaut ; « certain » ne signifie pas « exact ». La correction des déclarations à la même seconde reste activée par défaut.

## 5. Réserves et vigilances obligatoires

Avant tout raccordement, maintenir les six vigilances :
1. Double comptage lorsque les montants reçus diffèrent des montants prévus.
2. Rattachements incertains au-delà de 366 jours.
3. Seuils de détection des doublons à vérifier sur de vraies saisies.
4. Apport d'épargne également saisi comme revenu.
5. Retrait d'espèces également saisi comme dépense.
6. Double comptage des remboursements, bons d'achat et avoirs.

Toutes les réserves A et B du bilan de clôture du lot 2C-2 restent en vigueur, ainsi que celles du lot 2C-1, notamment limite mémoire provisoire, taille du résultat en carré sans déclaration, recoupement des causes de déficit et rang des déclarations à gérer à l'étape 3. Les performances du 2C-2 ont été mesurées sur Node uniquement ; aucune mesure de ce lot sur téléphone, un seul téléphone pour les mesures antérieures. Refaire les mesures sur des téléphones moins puissants avant raccordement, ne pas inventer de seuil de fluidité. Les résultats fictifs ne prouvent pas la fiabilité en saisie réelle.

## 6. Vision du produit et futur périmètre

- Nom KOMBIEN provisoire ; slogan officiel « Gère mieux. Vis plus. ». Aucun changement de nom, texte validé ou identité sans autorisation. Vérifier la disponibilité juridique au moment décidé.
- « L'application doit simplifier la vie de ses utilisateurs, mais également celle de son créateur. » « KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider. » Aider à mieux vivre avec son argent, jamais à ne plus vivre ; accessibilité cognitive, textes courts, aucune pression, aucune incitation à dépenser, aucune culpabilisation, aucune décision financière automatique. Simplifier sans appauvrir les fonctionnalités. Ne jamais faire passer une économie potentielle pour de l'argent disponible.
- Version gratuite réellement utile, Premium facultatif avec valeur ajoutée ; découverte intégrale de 15 jours sans engagement, carte bancaire ni abonnement automatique, données toujours conservées, consultables et exportables. D13 et 0 € restent applicables : rien à programmer ici.
- Les trois orientations complémentaires V1.50 sont validées dans le cahier V1.50 : motivation ludique facultative et progressivement moins fréquente, découverte progressive non bloquante, aucune suggestion spontanée de résilier ou changer un abonnement. Elles constituent des exigences documentaires ; aucune programmation immédiate.
- Les idées futures (mode courses, coach, scanner, comparaisons, assistant de courses, simulateur de vie, détecteur d'économies, menus économiques, panier intelligent, suivi des remboursements attendus, synchronisation future, etc.) restent dans le cahier. Aucun travail sur elles sans accord écrit, aucune modification du calendrier ou décision de gratuit/Premium. Chaque étude autorisée vérifie l'utilité, la fiabilité, le coût et la maintenance ; une seule amélioration majeure à la fois.

