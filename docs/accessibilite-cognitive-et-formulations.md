# Accessibilité cognitive, formulation des montants et essais utilisateurs

> **Exigence fondamentale du propriétaire (10 et 11 décembre 2026).** Ce document **résume, dans le dépôt**, ce que le cahier des charges (V1.28 à V1.31) enregistre en détail. **Rien n'est développé** : ce sont des règles à appliquer à **chaque écran de l'étape 3** et à **chaque texte**. Les **mots exacts** et la **présentation définitive** sont **construits ensemble avec le propriétaire** ; **toute nouvelle formulation lui est soumise avant son utilisation définitive**. Les 17 écrans validés, les 928 tests, les anciennes sauvegardes et les protections sont conservés.

## 1. Principe

KOMBIEN est conçu **dès le départ** pour être **facilement compréhensible et utilisable par tous**, **notamment** par les personnes ayant un TDAH, un TSA, des difficultés de concentration, de compréhension ou de gestion financière. C'est une exigence **transversale et gratuite** : elle s'applique à **tous les écrans** et à **toutes les étapes de conception**, y compris les futures évolutions.

- **Aucun mode spécifique** : une seule application, les mêmes fonctions pour tous.
- **Aucun diagnostic médical demandé ; aucun trouble déduit du comportement de l'utilisateur ; aucune donnée de santé enregistrée.**
- Le moteur financier ne connaît **aucun besoin d'accessibilité** : ces besoins adaptent la **présentation**, jamais un montant ni une règle de calcul.

## 2. Grille de vérification en huit points *(validée par le propriétaire)*

À passer **sur chaque écran avant sa validation** :

1. **Essentiel d'abord** : le montant ou l'information principale est visible **sans défiler** ; le reste est derrière une action claire (« Comprendre ce montant », « Voir le détail »).
2. **Une idée, une action principale** par écran ou par question.
3. **Stable et prévisible** : la même chose a le même nom, la même place et le même geste partout ; rien ne bouge pendant la lecture ou le toucher ; pas de fenêtre surprise.
4. **Textes courts, mots simples**, sans jargon ; chaque mot financier est expliqué à la demande ; une phrase = une idée.
5. **Aucune pression de temps** : pas de compte à rebours, pas de message qui disparaît seul, pas d'obligation de finir en une fois ; la progression est conservée.
6. **Actions importantes protégées et réversibles** : confirmation claire quand c'est utile, annulation toujours possible, message d'erreur qui dit ce qui s'est passé et quoi faire.
7. **Peu de sollicitations** : rappels discrets et désactivables ; rien qui s'accumule ou qui culpabilise.
8. **Lisibilité** : gros montants, texte agrandissable, bons contrastes, jamais la couleur seule, boutons larges, mouvement réduit.

**Principe fondamental** : **simplifier l'utilisation sans jamais appauvrir les fonctionnalités.** Les utilisateurs expérimentés doivent pouvoir accéder aux analyses détaillées, tandis que les débutants peuvent se concentrer sur l'essentiel. Cette exigence concerne l'ensemble de KOMBIEN, y compris ses futures évolutions. *(Deux niveaux de lecture sur les mêmes écrans, pas deux modes. Contrôle complémentaire proposé, à valider : pour chaque écran, écrire ce que voit d'abord un débutant et ce qu'un expérimenté peut atteindre.)*

## 3. Éducation financière progressive

**Gratuite, facultative, désactivable, progressive, concrète, encourageante, non infantilisante.** Phrase de principe : **« KOMBIEN doit apprendre à l'utilisateur à mieux gérer son argent, sans lui donner l'impression d'être à l'école. »** **Aucun cours obligatoire, aucune évaluation imposée, aucune fonctionnalité bloquée en fonction des connaissances financières.**

## 4. Ne jamais inciter à dépenser ; le mot « dépense »

- **KOMBIEN n'incite jamais à dépenser.** Le **mot « dépense » reste utilisable** (dépenses, « Ajouter une dépense », « d'après vos dépenses saisies ») : **c'est l'incitation à dépenser qui doit disparaître**. Le critère est **l'effet de la phrase**, pas le mot.
- **À éviter** : « vous pouvez (encore) dépenser », « à dépenser librement », « combien puis-je dépenser », « profitez-en » ; « disponible » pour un reste libre ou une borne ; « en banque » pour un montant calculé.
- **À préférer** : « il vous reste », « prévu », « réservé », « estimé d'après vos saisies », « montant à compléter ».

## 5. Montant principal de l'accueil *(décision du 11 décembre 2026, 15 h 36 UTC)*

Exemple fictif donné par le propriétaire :

> **Il vous reste**  
> **425,80 €**  
> jusqu'au 25 décembre  
> Montant estimé d'après vos saisies.  
> Ce n'est pas votre solde bancaire.

- **« Il vous reste »** remplace « Il vous reste pour finir le mois » ; **« Montant estimé d'après vos saisies. Ce n'est pas votre solde bancaire. »** remplace « Montant estimé selon vos informations » ; **« Comprendre ce montant » reste accessible** ; « En plus de vos budgets réservés » est conservé. **« Reste libre » reste le nom technique** (moteur, règles, tests).
- **La date de fin s'adapte à la période budgétaire choisie.** *(Propositions à valider à l'étape 3 : « jusqu'au 31 décembre » pour un mois civil ; « jusqu'à votre prochaine paie, prévue le 25 décembre » pour un paie à paie en cours, la date étant dite « prévue » ; aucune date en période provisoire ; reste à décider : dernier jour compris ou date de la prochaine période.)*
- **Toutes les indications de fiabilité sont conservées et adaptées à la situation réelle** (règles R17, R19 et R10 inchangées). **Aucun montant n'est affiché lorsque les règles de calcul ne le permettent pas.**
- *Propositions de présentation selon la situation financière, **à étudier ensemble à l'étape 3** :* certain, probable (« estimé »), borne justifiée (« Il vous reste au plus 800,00 € », « au moins 200,00 € » ; une borne basse négative se dit « Il manque au plus 925,50 € »), calcul partiel et catégories non déclarées complètes (**aucun montant** : « Montant à compléter »), incohérence (« À vérifier : … », aucun montant unique), **déficit** (« Il manque 150,00 € pour couvrir ce qui est prévu », **jamais** « Il vous reste − 150,00 € », avec ses causes connues, sans reproche), report non confirmé et période provisoire (inchangés).

## 6. Textes publicitaires

- **Phrase validée le 11 décembre 2026** : **« Votre banque vous montre votre argent. KOMBIEN vous aide à le comprendre, à le gérer et à économiser. »** Elle remplace la phrase du 8 décembre (« … combien vous pouvez dépenser. »).
- **Conservés** : slogan officiel **« Ton argent. Enfin clair. »** ; accroche de bienvenue **« Moins de calculs. Plus de vie. »**.
- **Tout nouveau texte publicitaire est soumis à la validation écrite du propriétaire avant tout usage.**

## 7. Essais utilisateurs

- **Volontaires, gratuits (0 €), dès les premiers écrans de l'étape 3**, **sans donnée personnelle ni financière réelle dans GitHub**, résultats présentés au propriétaire qui décide des changements.
- **Diversité des profils** : personnes **expérimentées ou non**, personnes **qui n'aiment pas faire leurs comptes**, **adolescents**, **jeunes adultes**, **personnes âgées**, personnes ayant des **difficultés de concentration ou de compréhension**. **Respecter les précautions applicables aux mineurs** (voir le cahier, section 2 bis.2 point 5 : règles à faire vérifier par un professionnel ; aucun avis juridique n'est donné ici).
- **Objectif : l'utilisation sans assistance extérieure** : un testeur réalise les tâches essentielles seul, sans qu'une autre personne l'aide pendant l'essai ; les aides de l'application elle-même restent permises.
- **Principe** : **si plusieurs testeurs ne comprennent pas une fonctionnalité, privilégier une amélioration de sa conception plutôt que l'ajout systématique d'explications** (d'abord rendre la fonction plus claire, ensuite seulement l'expliquer).

## 8. Où trouver le détail

Cahier des charges **V1.31** (sections 2 ter à 2 septies, 3 quatervicies à 3 septvicies) et sa note de lecture ; règles de calcul `docs/regles-financieres-v2-1.md` (R10, R17, R18, R19) ; décisions datées dans `docs/decisions.md`.
