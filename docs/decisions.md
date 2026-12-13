# Décisions du projet KOMBIEN

Ce document résume les décisions du propriétaire (4 et 5 décembre 2026) et les choix techniques des étapes 1 et 1.1.
En cas de conflit avec `regles-financieres-v1.md`, **les corrections C1 à C7 ci-dessous priment** (la version 2 de ce document de règles les intégrera).

## Contraintes non négociables

0 € de frais supplémentaires · aucune connexion bancaire · aucune donnée financière personnelle dans GitHub · aucune suppression
de fonctionnalité sans accord · architecture évolutive dès la version 1 · application simple et accessible à tous.

## D1 à D14 (étude technique)

| Id | Décision |
| --- | --- |
| D1 | Organisation GitHub gratuite dédiée (**KMB-Studio**), dépôt neutre **budget-app**, code **propriétaire** (aucune licence libre), licences des composants tiers respectées (page « Licences » dans l'application). |
| D2 | Trois types de périodes ; tester les couples à salaires variables ; estimer puis confirmer sans doublon ; bilan annuel sur les dates réelles. |
| D3 | Garder le libellé « **Il vous reste pour finir le mois** » + « **Montant estimé selon vos informations** » + « Comprendre ce montant » (ni solde bancaire, ni garantie). **Libellé modifié par le propriétaire le 11 décembre 2026 (15 h 36 UTC) : « Il vous reste » + « jusqu'au [date de fin de la période choisie] » + « Montant estimé d'après vos saisies. Ce n'est pas votre solde bancaire. » ; voir la section « Décisions des 10 et 11 décembre 2026 » ci-dessous.** |
| D4 | Remboursements : option B ; distinguer remboursements, revenus et promotions. |
| D5 | **Pas de pot « À décider »** : l'argent reste affecté tant qu'il n'est pas déplacé ; cumul, épargne, réaffectation libre ; distinguer « cumulé » et « dotation du mois ». |
| D6 | Aides au logement : question « à qui l'aide est-elle versée ? ». |
| D7 | Laboratoire OCR par paliers (petit échantillon puis 40 tickets), seuils validés après tests, articles incertains exclus des statistiques de prix, tickets longs / remises / quantités / prix au kilo. |
| D8 | Photos de tickets **facultatives**. |
| D9 | Sauvegardes **chiffrées** ; le verrou de l'application n'est **pas** présenté comme un chiffrement. |
| D10 | **Un appareil principal** en V1 (pas de synchronisation), architecture prête pour la synchronisation. |
| D11 | Visite guidée facultative et rejouable. |
| D12 | Démonstration isolée, export CSV, corbeille, annulation, modèles de dépenses ; recalage sur le solde bancaire **reporté**. |
| D13 | Architecture Gratuit / Premium **sans paiement ni verrou en V1**. |
| D14 | Tests locaux sur de vrais tickets, **jamais dans GitHub**. |

Points obligatoires supplémentaires : la fin d'un crédit libère automatiquement le montant (sans décision obligatoire) ; report des
déficits ; provisions sans double compte ; corrections rétroactives ; « inconnu » n'est pas « zéro » ; ne jamais mélanger démonstration,
test et réel ; identité visuelle ; 0 €.

## Q1 à Q9 (étape 0, validées le 4 décembre 2026)

- Q2 : une charge réelle n'est **jamais** oubliée (périodes très longues, charges dues plusieurs fois, revenus retardés : à tester).
- Q3 : un déficit non reporté est un ajustement **explicite et justifié**.
- Q4 : les budgets inutilisés sont conservés.
- Q5 : photos de tickets non conservées par défaut.
- Q6 : bons d'achat : on tient compte du montant **réellement payé**.
- Q7 : seuils d'inflation provisoires.
- Q8 : texte court : « Ce montant est calculé à partir de vos revenus et dépenses renseignés. Il ne correspond pas au solde de votre compte bancaire. »
- Q9 : organisation **KMB-Studio**, dépôt **budget-app**.

Exigences ajoutées : confirmation facultative du montant restant en fin de mois (jamais cumuler des estimations non confirmées comme
disponibles) ; mois d'observation partiel ; recherche de produits dans l'historique (prix, quantités, dates, magasins) ; versements
récurrents non mensuels et revenus multiples ; remboursements dans les bilans annuels ; retour de marchandise différent d'une baisse
de prix ; exemples chiffrés précisant si le report est inclus ; pas de borne trompeuse quand revenus et charges sont inconnus ;
tests financiers conservés dans le dépôt ; aucun paiement ni Premium en V1.

## C1 à C7 (validées le 4 décembre 2026)

| Id | Résolution |
| --- | --- |
| C1 | **Une ligne par échéance** (pas par période), avec filet de sécurité pour un paiement réel sans échéance prévue et test de couverture. |
| C2 | Le report **non confirmé** est affiché **à part** ; confirmation facultative en fin de mois, avec écart justifié. |
| C3 | **Pas de borne** quand des inconnus vont dans des sens opposés : afficher « calcul partiel ». |
| C4 | Aide en langage simple : le montant estimé **ne correspond pas forcément à l'argent réellement disponible sur le compte bancaire** (« garantie de trésorerie » abandonné). |
| C5 | Programmes et scénarios de test financiers **conservés dans le dépôt** (réécrits à l'étape 2). |
| C6 | Bon d'achat / avoir = **moyen de paiement** ; la dépense = montant réellement payé ; retour contre avoir = pas de remboursement ; coupon de réduction = promotion. Aucune erreur de prix liée aux bons d'achat. |
| C7 | Bilan annuel : deux lectures (**flux de l'année** et **coût net**) **sans double comptage** des remboursements. |

## Décisions du 5 décembre 2026 (vision, étape 1.1 et étape 2)

Le propriétaire a validé le cahier des charges **V1.1** et la feuille de route (documents de l'étape 1 hors dépôt). Il **n'ajoute plus de nouvelle fonctionnalité pour
le moment** : on se concentre sur la réalisation, une étape à la fois.

| Id | Décision |
| --- | --- |
| a | Faire l'**étape 1.1** (corrections) avant l'étape 2. Elle est **autorisée seule** ; l'étape 2 attend une validation explicite. |
| b | Étape 2 en quatre temps (2.0, 2A, 2B, 2C). |
| c | Premier essai du scanner de tickets sur **8 tickets** : c'est un **premier essai seulement** ; la validation définitive attend des tests plus importants. |
| d | Purge automatique après **30 jours** (durée provisoire) des **copies de sécurité temporaires internes uniquement**. **Jamais** les sauvegardes exportées par l'utilisateur. |
| e | Format de sauvegarde **v2** (clé de secours) après l'étape 3. Les fichiers v1 restent restaurables. |
| f | Outil de test d'accessibilité **axe-core** autorisé (test uniquement, licence MPL-2.0, non livré dans l'application). |
| g | **OUI** : le cahier peut demander une **tranche d'âge large** et une **situation en grandes catégories**, facultatives ; jamais l'âge exact, l'employeur, la profession ni l'état civil. |
| h | Découper l'étape 3 en 3A (questionnaire et profil) et 3B (Accueil, Budget, Ajouter) : **reporté à la fin de l'étape 2**. |

Vision : une seule application pour tous les âges (aucun mode « Jeune » séparé, aucune restriction liée à l'âge), trois profils d'usage
(sait faire ses comptes / ne sait pas / n'a pas envie), accompagnement adaptable et modifiable, jamais de pression, KOMBIEN fait les calculs sans connexion bancaire.
Les règles pour les mineurs (CNIL : consentement d'un parent sous 15 ans) sont à **faire vérifier avant** toute création de comptes ou commercialisation.

### Ce que l'étape 1.1 applique (version 0.1.1)

- **Deux familles de copies, jamais mélangées** : « Mes sauvegardes » = fichiers exportés par l'utilisateur, **jamais lus, déplacés ni supprimés** par l'application ;
  « Copies de sécurité temporaires » = copies internes non chiffrées, visibles dans l'application, supprimables à tout moment, purgées au bout de 30 jours.
- **Purge vérifiée au retour dans l'application**, même après une très longue fermeture : au démarrage, puis à chaque retour au premier plan.
  Une copie datée du futur (horloge de l'appareil déréglée) n'est pas purgée ; une copie dont la date est illisible l'est.
- **Suppression volontaire des données réelles** : mot à saisir (« SUPPRIMER »), sauvegarde conseillée avant, et **les copies internes contenant ces données sont supprimées aussi**.
  Les sauvegardes exportées ne sont pas touchées. Les réglages de l'appareil (thème, taille du texte) sont conservés.
- **Réinitialiser un espace n'affecte jamais les autres espaces** (ni leurs données, ni leurs copies, ni leurs préférences).
- **Aucune perte de données lors des mises à jour** : avant toute migration de la structure, copie de sécurité temporaire ; migration « tout ou rien » ;
  données plus récentes que l'application refusées sans rien modifier ; retour aux données d'avant la mise à jour proposé.
- **Compatibilité des anciennes sauvegardes** : une vraie sauvegarde de la version 0.1.0 (données inventées, `tests/fixtures/sauvegarde-etape-1.json`)
  doit rester restaurable après chaque évolution. Ne jamais la régénérer avec une version plus récente.
- **Identité** (nom, slogan, couleurs de fond) à un seul endroit : `src/config/identite.ts`.
- **Mode sombre** conforme au cahier ; contrôle d'accessibilité automatique (axe-core) dans les tests navigateur.
- **Indicateur de robustesse du mot de passe** : une indication seulement, jamais bloquante au-delà de 8 caractères.
- **Hygiène GitHub** : `SECURITY.md` (signalement privé), Dependabot (propose seulement), `npm audit` de la production dans la CI.

## Étape 1.2A — sauvegardes simples et accueil épuré (version 0.1.2)

Décisions D1 à D10 **validées par le propriétaire le 6 décembre 2026** (proposition : `KOMBIEN_Proposition_Etape_1_2.md`). Seul le lot **1.2A** est autorisé ;
**1.2B** (ouverture directe d'un fichier reçu, version 0.1.3) et l'étape 2 ne commencent **pas** sans son autorisation explicite.

| N° | Décision | Réponse | Ce que fait la 0.1.2 |
| --- | --- | --- | --- |
| D1 | Deux lots : 1.2A puis 1.2B | OUI | 1.2A seule livrée. |
| D2 | Trois actions guidées | OUI | « Sauvegarder mes données », « Transférer mes données », « Récupérer mes données », chacune en 3 étapes au plus. |
| D3 | Nom du fichier | OUI **modifiée** : noms courts | `KOMBIEN-JJ-MM-AA-HHhMM.kombien` (Mon budget), `TEST-…`, `DEMO-…`. Date française, heure locale, **aucune information personnelle** (ni nom d'espace personnalisé). Exemple : `KOMBIEN-06-12-26-14h30.kombien`. |
| D4 | Choisir l'emplacement quand l'appareil le permet | OUI | Fenêtre « Enregistrer sous » (ordinateur Chrome/Edge) ; sinon feuille de partage (iPhone) ; sinon téléchargement. Le message dit « Enregistré sous… » **seulement quand c'est certain**. |
| D5 | Format `.kombien` conservé | OUI | Format v1 **inchangé** ; seul le nom change. La restauration ne lit jamais le nom du fichier. |
| D6 | Rappels personnalisables | OUI | 15 jours par défaut ; 7 / 15 / 30 jours ou désactivés ; seulement dans l'application ; « Mon budget » seulement ; « Me le rappeler demain » ; **Transférer n'est pas une sauvegarde** (ne remet pas le compteur à zéro). |
| D7 | Accueil épuré, informations au bon moment | OUI | Cartes « Installation » et « Sans connexion » retirées de l'accueil ; repère discret « Hors connexion » seulement sans réseau ; installation et mode sans connexion expliqués dans Réglages > À propos ; invitation iPhone conservée tant que l'application n'est pas installée. |
| D8 | Informations de dépannage | OUI | Réglages > À propos : texte local copiable, **sans donnée personnelle**, rien n'est envoyé. |
| D9 | Suppressions plus claires, protections intactes | OUI | « Effacer les données de « Mon budget » » (mot SUPPRIMER conservé) ; trois choses distinguées (copie temporaire, données d'un espace, fichier de sauvegarde) ; « Annuler la restauration » seulement quand une copie existe. |
| D10 | Versions | OUI | 0.1.2 pour 1.2A ; 0.1.3 pour 1.2B. |

### Points de vigilance de la 1.2A

- **Le transfert PC → Android n'est pas considéré comme validé.** Un test automatique prouve seulement qu'un fichier de transfert se restaure sur un
  navigateur vierge ; l'envoi réel (WhatsApp, e-mail, clé USB) se vérifie sur vrais appareils (`docs/etape-1-2a-recette.md`).
- **iPhone : toujours « non testé »** (pas d'appareil). Ne jamais le déclarer réussi.
- **Causes non conclues** des problèmes de la 0.1.1 (blocage Android au choix d'un fichier, premier clic sans effet sur PC) : hypothèses seulement.
  La 0.1.2 les contourne (indicateur de lecture, boutons bloqués pendant l'action, fenêtre « Enregistrer sous », message exact) et ajoute un journal
  de dépannage avec les durées, pour les mesurer sur les vrais appareils.
- **Partage de fichiers** : Chrome et Edge n'acceptent la feuille de partage que pour une liste fermée de types de fichiers ; `.kombien` n'en fait pas partie.
  Sur Android, le téléchargement est donc le chemin normal. Le navigateur ne dit jamais où va un fichier téléchargé : l'application le dit honnêtement.
- **Rappels** : impossibles quand l'application est fermée (pas de serveur, pas de notification fiable) ; ils s'affichent à l'ouverture ou au retour dans l'application.
- **Reconnaissance de l'installation** : fiable seulement quand l'application est ouverte en mode installé, ou par `getInstalledRelatedApps`
  (Android Chrome, ordinateur Chrome/Edge récent) ; sinon l'invitation n'est pas masquée par prudence.
- **Mise à jour du manifeste** (`related_applications`) : sur une application déjà installée, la prise en compte peut demander jusqu'à 24 heures (Android) ou la
  fermeture des fenêtres (ordinateur). Aucune perte de données : rien ne change dans le stockage.

## Étape 1.2B — réception directe : décisions du 6 décembre 2026 et lot B0 (version 0.1.3)

Recette de la 0.1.2 (Windows et Samsung Android) : tout validé, sauf le partage direct « Envoyer le fichier », refusé par Chrome (`NotAllowedError`, 10 à 33 ms)
puis remplacé par le téléchargement. Cause la plus probable (lue dans le code de Chromium, **non prouvée**) : liste fermée de types de fichiers autorisés pour `share()`,
alors que `canShare()` répond « oui ». Analyse complète : `KOMBIEN_Analyse_Recette_0_1_2_et_Proposition_1_2B.md` (dossier du projet).

| N° | Décision | Réponse | Effet |
| --- | --- | --- | --- |
| Q1 | Corrections du lot B0 | OUI | Livrées en 0.1.3 (ci-dessous). |
| Q2 | « Transférer » : téléchargement guidé sous Chrome et Edge | OUI | La feuille de partage n'est plus proposée sur Android ni sur ordinateur ; seul **iPhone/iPad** la garde (non testé). |
| Q3 | Ouverture directe par double-clic sur ordinateur (lot B1) | OUI | Autorisé le 6 déc. (20:28Z) après les essais du B0 ; livré en **0.1.4** (ci-dessous). |
| Q4 | Réception par « Partager → KOMBIEN » sur Android (lot B2) : expérimentation, puis validation selon les résultats | OUI | Expérimentation livrée en **0.1.5**, puis **ABANDONNÉE** par le propriétaire le 8 déc. 2026 (KOMBIEN n'apparaît pas dans le menu de partage de son Samsung) et **retirée en 0.1.6** (ci-dessous). |
| Q5 | Option « Passer à Mon budget et continuer » | **Retirée** | Non développée. |

Consignes impératives du propriétaire : préserver le **sélecteur de fichiers Android actuel** ; conserver le **format `.kombien`** et sa compatibilité ; maintenir **toutes les protections** ;
**ne jamais restaurer automatiquement** des données (aperçu, mot de passe, confirmation explicite, copie temporaire) ; préserver le **fonctionnement hors connexion** ;
**ne pas réinstaller l'application sans sauvegarde préalable** ; **ne pas contourner les restrictions avec des fichiers `.txt`** ; aucun frais ; aucune fonctionnalité non demandée ;
pas d'étape 2 sans autorisation ; ne jamais fusionner à la place du propriétaire.

### Lot B0 (livré en 0.1.3, fusionné)
- **A1** : « Transférer » ne tente plus le partage direct hors iPhone/iPad ; téléchargement guidé en trois étapes (déjà validé). Aucun changement du fichier : type `application/octet-stream`, extension `.kombien`.
- **A2** : dépannage : « Feuille de partage : annoncée possible… (ce n'est pas une garantie) » au lieu d'« accepté » ; ligne « Dernier partage réel » (date, nature, résultat, nom de l'erreur, durée ; **aucune donnée personnelle**).
- **A3** : dépannage : « Ouverture d'un fichier par double-clic » annoncée seulement sur ordinateur (Chrome pour Android ne gère pas l'association de fichiers).
- **Essai technique du partage** (Réglages > À propos > Informations de dépannage) : partage d'un tout petit fichier **texte sans donnée** pour mesurer ce que le navigateur accepte. Il **ne sert jamais à transférer** des données : ce n'est pas un contournement.
- **A5** : fichier de test authentique **produit par le code de la 0.1.1** (en remplacement d'une copie recréée) + test de refus d'un mauvais mot de passe.
- **A6** : tests de non-régression du sélecteur de fichiers (aucun filtre de types, étiquette, bouton visible, message de lecture, refus clair d'un mauvais fichier).
- **Version** : une version par lot publié. B0 = **0.1.3** ; B1 et B2 (si autorisés) auront les versions suivantes (ajustement de D10, qui prévoyait 0.1.3 pour toute la 1.2B).

### Limites et points de vigilance du lot B0
- Les vraies feuilles de partage et WhatsApp ne sont pas testables automatiquement : les tests les **simulent**.
- La feuille « Google / Google Wallet » observée sur Android reste **inexpliquée** (un partage refusé en 10 ms ne devrait rien afficher) : journal complet demandé au propriétaire.
- iPhone : **non testé** ; le transfert par e-mail ou clé USB, le rappel à échéance réelle, la purge à 30 jours et les **cinq essais consécutifs** par méthode restent à faire sur appareils réels.

### Lot B1 — ouverture directe sur ordinateur (version 0.1.4)

Autorisé par le propriétaire le 6 décembre 2026 (20:28Z). **B2 et l'étape 2 ne sont pas commencés.**
- **Manifeste** : `file_handlers` déclare l'extension `.kombien` (ordinateur Chrome/Edge 102+, application installée). Aucun effet sur Android ni iPhone.
- **Réception** (`src/platform/fichier-recu.ts`) : `launchQueue` remet le fichier **en mémoire seulement** (jamais enregistré, aucun réseau). La page « Récupérer mes données » le prend **une seule fois**.
- **Aucune restauration automatique** : le fichier ouvert suit exactement le même parcours qu'un fichier choisi à la main (aperçu du contenu, mot de passe, vérification, confirmation explicite, copie de sécurité temporaire).
  Un fichier invalide, un mauvais mot de passe ou plusieurs fichiers à la fois sont traités avec un message clair (seul le premier fichier est pris).
- **Sélecteur de fichiers inchangé** (Android compris) : mêmes champ, étiquette et absence de filtre de types ; le code de lecture a seulement été extrait en une fonction commune.
- **Format, chiffrement, restauration, migration** : inchangés depuis la 0.1.1. Compatibilité des anciennes sauvegardes conservée (tests existants).
- **Dépannage** : l'ancienne ligne « Ouverture d'un fichier par double-clic » reste valable ; un événement d'ouverture est noté dans le journal local (sans nom de fichier ni donnée personnelle).
- **Mise à jour d'une application déjà installée** : le navigateur applique le nouveau manifeste à la **fermeture de toutes les fenêtres** ; la première ouverture par double-clic peut demander une autorisation, et Windows peut demander « Ouvrir avec ». **Sauvegarder avant toute réinstallation.**
- **Limites** : le vrai double-clic du système d'exploitation n'est **pas testable automatiquement** (simulé par un faux `launchQueue`) ; seuls les essais du propriétaire le prouvent. Android : pas d'association de fichiers dans Chrome (B2 = « Partager → application », non commencé). iPhone : non testé.
- **Version** : 0.1.4 (une version par lot).

### Version 0.1.5 — deux petites corrections du lot B1 (conservées) et expérimentation du lot B2 (abandonnée, retirée en 0.1.6)

Essais B1 du propriétaire (6 déc., Windows + Samsung Android) : 14 essais réussis. Autorisation du 6 décembre (21:17Z) : corriger les deux petites anomalies **sans multiplier les versions** (donc dans la 0.1.5), et **expérimenter B2**. **L'étape 2 n'est pas commencée.**

**Correction 1 — deux fichiers ouverts ensemble, aucun avertissement.** Cause **non démontrée** ; hypothèse : sous Windows, ouvrir deux fichiers à la fois lance l'application une fois **par fichier** ; le navigateur donne alors **deux lancements d'un seul fichier** (et non un lancement de deux fichiers), si bien que le seul cas prévu en 0.1.4 (« plusieurs fichiers dans un lancement ») ne se déclenchait pas. Correctif : les lancements séparés de **moins de 3 secondes** sont regroupés ; le **premier fichier est gardé** et un avertissement apparaît (même si le fichier est déjà affiché). Chaque lancement est noté dans le journal de dépannage (rang, nombre de fichiers, délai depuis le précédent) pour **mesurer** la cause à la prochaine ouverture groupée. Si le navigateur ne livre en réalité qu'un seul des deux lancements, l'application ne peut pas le savoir : aucun avertissement n'est alors possible.

**Correction 2 — message d'un fichier invalide.** « Ce fichier n'est pas une sauvegarde KOMBIEN valide : son contenu est invalide, abîmé ou modifié. Vos données actuelles n'ont pas été modifiées. » (l'ancienne consigne « Choisissez un fichier se terminant par .kombien » est supprimée).

**Lot B2 — « Partager → KOMBIEN » sur Android (EXPÉRIMENTAL).**
- **Manifeste** : `share_target` (POST multipart, champ `fichier`, extension `.kombien` et type `application/octet-stream`). Le type générique fait apparaître KOMBIEN pour d'autres fichiers sans type connu : ils sont refusés clairement (contenu invalide).
- **Service worker** (`src/sw.ts`) : intercepte l'envoi (GitHub Pages ne peut pas le traiter), **sans aucun réseau**, pose le **premier fichier** dans un **cache temporaire** (`kombien-partage-recu`) puis redirige vers « Récupérer mes données ». Le service worker ne restaure rien.
- **Page** (`src/platform/fichier-recu.ts`) : lit le fichier, **vide le cache aussitôt**, retire le paramètre technique de l'adresse, puis applique le **même parcours** qu'un fichier choisi à la main (aperçu, mot de passe, vérification, confirmation explicite, copie de sécurité temporaire). **Jamais de restauration automatique.** À **chaque démarrage normal**, tout fichier resté dans ce cache est supprimé.
- **Écart assumé avec le double-clic** : le fichier partagé passe brièvement (quelques secondes, jusqu'à la lecture par la page) par un **cache du navigateur**, car la page ne peut pas recevoir directement le fichier d'un envoi POST. Il s'agit du fichier **déjà chiffré** de l'utilisateur ; il n'est jamais envoyé nulle part. Si l'application est fermée avant la lecture, il est supprimé au démarrage suivant.
- **Inchangés** : sélecteur de fichiers Android, format `.kombien`, chiffrement, migrations, hors connexion, bouton « Choisir un fichier ». Pas de `.txt`, pas de contournement.
- **Critères d'abandon** (à confirmer par le propriétaire d'après ses essais) : si KOMBIEN n'apparaît pas dans la feuille de partage, si le fichier n'arrive pas de façon régulière (par exemple 5 essais consécutifs par application d'origine : WhatsApp, Fichiers, Gmail), ou si la mise à jour de l'application installée l'oblige à la réinstaller, **B2 est abandonné** et la récupération manuelle reste la méthode. Ce serait alors du code à retirer sans toucher au reste.
- **Limites** : la vraie feuille de partage d'Android, le WebAPK, WhatsApp et la mise à jour de l'application installée **ne sont pas testables ici** ; mes tests envoient un vrai formulaire multipart au service worker (réception, cache, redirection, vidage, hors connexion) mais **ne prouvent pas** la fiabilité sur le téléphone. L'application installée doit d'abord être **mise à jour** (bouton « Mettre à jour »), puis Android met à jour l'installation à son rythme (au lancement, au plus une fois par jour environ, téléphone en charge et sur Wi-Fi). **Ne jamais réinstaller sans sauvegarde.**
- **Version** : 0.1.5 (corrections + B2, une seule version).

### Version 0.1.6 — retrait du lot B2 (abandon décidé le 8 décembre 2026)

Le propriétaire a **validé le critère des cinq essais consécutifs** mais, KOMBIEN n'apparaissant **toujours pas** dans le menu de partage de son Samsung (même après fermeture et réouverture de l'application, avant la fin du délai possible de 48 h),
il **abandonne cette fonctionnalité facultative** : « notre priorité reste la gestion du budget et les économies, pas le partage des sauvegardes ». **La cause de l'absence dans le menu n'a pas été établie** (mise à jour de l'installation Android non encore appliquée, ou type de fichier non reconnu) : elle ne sera pas recherchée.
- **Retiré** : `share_target` du manifeste, interception du service worker (`src/sw.ts` revenu à son état de la 0.1.4), réception et cache temporaire (`src/platform/partage-constantes.ts` supprimé, fonctions de réception par partage supprimées de `src/platform/fichier-recu.ts`), textes et aide « Partager », ligne de dépannage « Réception par « Partager » », fiche d'essais B2.
- **Conservé tel quel** : la **récupération manuelle** (sélecteur de fichiers Android identique, qui fonctionne parfaitement), le lot **B0** (0.1.3), le lot **B1** (double-clic ordinateur, validé), les **deux corrections de la 0.1.5** (avertissement quand plusieurs lancements, message d'un fichier invalide), le format `.kombien`, les protections, le hors connexion.
- **Effet sur les appareils** : la mise à jour retire la cible de partage du manifeste ; Android met à jour l'installation à son rythme. Aucun fichier partagé n'a jamais été reçu (le cache temporaire n'est créé que par un partage) ; **aucune donnée n'est touchée**. Aucune réinstallation n'est nécessaire.
- **Version** : 0.1.6. **Étape 2 : pas commencée.**

### Points de vigilance à respecter pour les règles financières v2 (étape 2)

Demandés par le propriétaire le 5 décembre 2026 ; à vérifier **lors de la rédaction** des règles v2, puis par les tests de l'étape 2 :

1. **Bornes « au moins » et « au plus »** : chaque borne doit être **réellement justifiée par les données connues**. Sans justification, pas de borne (voir aussi C3).
2. **Trois montants à bien distinguer** à l'écran et dans les règles : **l'argent restant**, **le reste libre après les budgets réservés** et **le reste prévisionnel**,
   pour que l'utilisateur comprenne ce qu'il peut réellement dépenser.
3. **Ne jamais présenter un calcul incohérent comme un montant fiable** : afficher « calcul partiel » ou « informations insuffisantes » (certain / probable / insuffisant).
4. **Compatibilité des anciennes sauvegardes** conservée à chaque évolution de la structure ou du format.

## Étape 2, temps 2A — clôture et points de vigilance obligatoires avant le raccordement du moteur (8 décembre 2026)

Le propriétaire a **validé le cahier V1.10 et les résultats du temps 2A** (485 tests, un million de situations, contrôle GitHub vert) et **clôture le temps 2A** (message du 8 décembre 2026, 11 h 48 UTC). Le moteur reste **pur et non branché**. **Avant tout raccordement du moteur à l'application**, ces trois points de vigilance sont **obligatoires** : le raccordement ne commence pas tant qu'ils n'ont pas été traités et validés par le propriétaire.

1. **Double comptage quand les montants réellement reçus diffèrent fortement des montants prévus.** Le contrôle K13 ne propose un rapprochement que si le montant saisi est proche de celui de l'échéance libre (15 % pour un montant exact, 40 % pour un montant approximatif). Une prime prévue 1 200 € et reçue 300 € (ou 1 500 €), ou un salaire estimé 1 900 € et reçu 2 800 €, saisis **à la main sans rattachement**, ne sont **pas** signalés (vérifié) : les deux lignes sont comptées et un reste libre est donné. À traiter avant le raccordement : l'écran de saisie propose **toujours** le rattachement à une échéance libre de même nature, **quel que soit l'écart de montant** ; décider avec le propriétaire si le moteur doit aussi demander confirmation au-delà des seuils ; essais avec de grands écarts (acompte, prime partielle, salaire exceptionnel, régularisation).
2. **Rattachements incertains au-delà de 366 jours.** Au-delà de 366 jours, aucune échéance voisine n'est proposée : le versement est compté « non prévu » avec seulement l'anomalie `echeance-introuvable` (vérifié : aucune période n'est « à vérifier » et un reste libre est donné). À traiter avant le raccordement : l'anomalie doit être **visible et traitée à l'écran** ; décider si ce cas doit aussi rendre la période « à vérifier » ; essais avec des règles annuelles ou irrégulières très espacées.
3. **Seuils de détection des doublons à vérifier lors d'essais de saisie réels.** Les seuils (45 jours, rayon local d'au moins 45 jours, 15 % et 40 % d'écart de montant, 5 % et 15 jours pour une suggestion) sont **provisoires**. À mesurer avec le propriétaire sur de **vraies saisies** : alertes inutiles (une dépense « non prévue » voisine d'une charge récurrente), doublons manqués, clarté des questions. Les seuils se règlent dans `src/engine/calcul.ts` ; aucun changement sans son accord.

Détail du moteur : `docs/etape-2a-corrections.md`. Ordre des fusions et programme du temps 2B : documents remis au propriétaire (rien n'est fusionné, le temps 2B n'est pas commencé).

## Étape 2, temps 2B, lot 2B-1 — décisions du propriétaire du 8 décembre 2026 (14 h 24 UTC)

Le propriétaire a **validé le cahier V1.14, le programme 2B (révision c) et les trois points de modèle recommandés (A, A, A)**, et **autorisé la programmation du lot 2B-1 seul** (budgets et dépenses). Les lots 2B-2, 2B-3 et 2B-4 restent **sans autorisation**. Détail des points : `docs/lot-2b-1-points-de-modele.md` ; règles : `docs/temps-2b-regles-et-scenarios.md` ; notes de réalisation : `docs/moteur-etape-2b1.md`.

1. **Point 1 (A) : la part non confirmée d'un budget se répartit par tranches de période.** Chaque période laisse à son budget une tranche (ce qui reste de sa dotation après ses dépenses). Le statut d'une tranche est celui de sa période : **sûre** seulement si une confirmation valide couvre **jusqu'au dernier jour** de la période (une confirmation partielle ne suffit pas) ; la dotation de la période en cours est sûre pour sa propre période. Les dépenses prennent **d'abord dans le sûr, le plus ancien d'abord, puis dans le non confirmé**, jamais plus que ce qu'il y a (le reste est un dépassement payé par le reste libre, R4.5). **Le statut n'est jamais enregistré : il est recalculé** à chaque calcul. Seule une confirmation rend une tranche sûre.
2. **Point 2 (A) : une date d'effet est toujours le début d'une période.** Début d'un budget, archivage, version de dotation : **refusés** avec un message clair s'ils ne sont pas un début de période connu (jamais décalés). « La courante » = recalcul de la seule période ouverte ; les périodes terminées sont **inchangées au centime** (`comparerBudgets` le vérifie et explique l'ancien et le nouveau reste libre). Première mise en place : début de la période en cours. Un budget abandonné est **archivé** : ses sommes restantes restent affectées, sans mouvement automatique.
3. **Point 3 (A) : une dépense datée avant le début du suivi.** Si une période la contient (mois civil, jour choisi), elle y est comptée comme un fait. Sinon elle est **acceptée et listée à part** (« avant le début du suivi »), **hors de tout budget, reste libre et observation**. L'utilisateur peut la **rattacher à la première période** (un choix, **jamais automatique**, réversible) ; **elle garde sa vraie date**. Rien n'est perdu ni compté deux fois. *Constat : de paie à paie, avant la réception de la première paie, le calcul des périodes (temps 2A) ouvre déjà une période dès le début du suivi ; une fois la première paie reçue, la période commence à la paie et les dépenses antérieures passent « à part ». À expliquer à l'écran (étape 3).*
4. **Précision 1 : un budget n'est pas un compte.** Aucun solde bancaire n'entre dans le moteur (tout champ inconnu, « solde » compris, est refusé). Chaque montant porte sa **nature** (`NATURES_DES_MONTANTS`) : réservation, réservation confirmée (« réellement disponible »), calculé d'après les saisies (reste libre), saisi. Aucune formule du moteur ne parle d'argent « en banque » ou « sur le compte » (un test le vérifie).
5. **Précision 2 : une dépense antérieure à la première paie garde sa vraie date**, même rattachée volontairement (un test le vérifie sur des milliers de cas).

**Seuils et choix PROVISOIRES du lot 2B-1** (à vérifier aux essais de saisie réels ; aucun n'est « validé », point de vigilance n°3) :
- **K14** (dépense ou part de dépense qui ressemble à une charge attendue) : même catégorie que la charge ; montant à **15 %** (prévu exact) ou **40 %** (approximatif), prévu inconnu = doute ; échéance libre jusqu'à **366 jours** (proposée mais **jamais suggérée** au-delà de **45 jours**, comme S-217 d) ; suggestion seulement avec une seule règle, **15 jours** et **5 %** au plus. *Le texte de R5.9.1 dit « 45 jours ou moins » et celui de S-217 (d) / R5.9.4 « jusqu'à 366 » : j'ai suivi le scénario validé (le plus prudent) ; **tranché le 9 décembre 2026 : 366 jours, rédaction de R5.9 harmonisée (révision d).** Une règle de charge **sans catégorie ne déclenche jamais K14** (le moteur ne devine pas).
- **K16** (catégorie dans deux budgets à la même date) : dès qu'un chevauchement existe dans une période, **même sans dépense dans cette catégorie**, la période est « à vérifier » ; une dépense de cette catégorie n'est rangée dans aucun des deux budgets.
- **Doublons** (R5.10) : même date, même total au centime, même libellé ou magasin (casse, accents, espaces ignorés), **aucune tolérance** ; avertissement seulement, jamais de suppression, jamais de relance.
- **Confirmation** (R11.10, R12.8) : une confirmation tombe si une dépense a été ajoutée, modifiée ou supprimée **après elle** dans sa couverture, ou en est **sortie** (date précédente dans la couverture). Les instants sont des **faits reçus** (aucune horloge).

**Les trois points de vigilance du temps 2A restent OBLIGATOIRES et ne sont levés par aucun test du lot** : K14 hérite de la même limite que K13 (au-delà de 15 % / 40 % d'écart, rien n'est détecté), les rattachements incertains au-delà de 366 jours restent sans proposition, et tous les seuils ci-dessus sont à vérifier sur de vraies saisies **avant tout raccordement du moteur à l'application**.

## Étape 2, temps 2B, lot 2B-1 — vérification avant clôture (9 décembre 2026)

Avant de clôturer le lot, le propriétaire a demandé cinq vérifications (développement terminé, état des contrôles, dépenses avant la première paie, charges sans catégorie, déficits). Deux trous ont été trouvés et **corrigés dans le périmètre du lot** (aucun lot suivant n'est commencé). **Les deux choix ci-dessous sont à confirmer par le propriétaire** : ils sont réversibles en une fonction chacun.

1. **Charge ou crédit SANS catégorie : nouveau contrôle K18.** Avant, une règle sans catégorie ne déclenchait jamais K14 : une dépense « EDF 94,10 € » saisie en plus de l'échéance « EDF 90,00 € » était comptée deux fois **sans aucun signal** et la période gardait un reste libre. Maintenant, la période où cette charge a une échéance **libre** (ni payée ni rattachée) ET où une dépense **avec catégorie** est comptée est « à vérifier » (K18, aucun reste libre), avec un message qui nomme la charge. Le prérequis pour l'étape 3 : **chaque charge reçoit une catégorie à sa création** (liste proposée par l'écran, « autre » comprise). *Écarté* : comparer les seuls montants quand la catégorie manque (un plein de courses de 240 € ressemble à un crédit de 250 € : essayé, cette comparaison a fait changer de résultat 17 des tests de scénarios du jeu de départ, signe d'un bruit trop grand). *Alternative* : un simple avertissement sans blocage (plus doux, mais le reste libre resterait présenté comme fiable).
2. **Dépense SANS catégorie (part sans catégorie) : comparée sur le montant et la date.** Elle est comparée à toutes les charges libres à **45 jours au plus**, mêmes seuils de montant (15 % / 40 %), **montant prévu connu**, et n'est **jamais suggérée** (`categorieComparee: false`). Deux catégories connues et différentes : aucune alerte (R5.9.5 inchangée).
3. **Dépenses avant la première paie : aucune période n'est inventée.** Les dépenses ne créent, n'étendent ni ne déplacent **aucune** période (vérifié sur 300 dates dans quatre configurations). Quand la première paie est saisie, la première période commence à cette paie et les dépenses plus anciennes passent « avant le début du suivi », avec leur vraie date. **Écart avec l'exemple de M3** : tant qu'**aucune paie n'est saisie**, le temps 2A (règle R2.4, clos) ouvre déjà **une période provisoire** au début du suivi, et les dépenses datées dedans y sont **comptées** (le reste libre n'est jamais trop optimiste). Elle est désormais **marquée** (`periodeProvisoire: true`) : un écran ne doit jamais la présenter comme un cycle de paie. *Alternative* : lister ces dépenses à part dès le début ; **non retenue** car un reste libre qui ignorerait les dépenses d'un utilisateur qui n'a pas encore saisi sa paie serait trop optimiste.
4. **Déficits** : un reste libre négatif est exact (jamais ramené à zéro), reste dans sa période, l'équation reste vraie, les budgets restent à zéro minimum, et « aucun reste libre » (doute non levé, `null`) n'est jamais confondu avec un déficit. Le report du déficit, sa couverture par l'épargne et l'ajustement (S-50, S-54) sont le **temps 2C**, non programmé.

**Limites qui restent** : l'écart **R5.9.1 (45 jours) / S-217 (d) (366 jours)** est **tranché le 9 décembre 2026 à 15 h 19 UTC** (voir la décision ci-dessous) ; K14 et K18 ne voient rien au-delà de 15 % / 40 % d'écart de montant ; une charge sans catégorie dont l'échéance est **déjà payée** ne bloque rien (plus de double comptage possible) ; les trois points de vigilance restent obligatoires.

**Décision du propriétaire du 9 décembre 2026 (14 h 59 UTC)** : il trouve les résultats satisfaisants et se déclare **favorable à K18**, **à deux conditions** : (1) l'utilisateur résout facilement l'anomalie, **sans que la saisie de ses dépenses soit bloquée** et **sans alertes répétitives** ; (2) la **période provisoire** avant la première paie est **clairement identifiable** et **jamais présentée comme un cycle complet**. Le moteur les respecte et c'est testé : toutes les dépenses restent acceptées et comptées (seul le reste libre de la période est retenu) ; **une seule alerte par charge** (`chargesSansCategorie`, une entrée par charge avec ses périodes ; une anomalie ; une incohérence K18 par charge et par période, même dans une période longue qui contient deux échéances) ; **un geste suffit** : indiquer la catégorie de la charge (« autre » est une catégorie) lève l'alerte dans toutes les périodes ; `periodeProvisoire` à chaque calcul. Le reste est une **exigence d'écran de l'étape 3** (cahier V1.16, section 3 duodecies.3) : jamais d'erreur à l'enregistrement d'une dépense, un seul message par charge avec un bouton « Indiquer la catégorie », aucune charge créée sans catégorie, libellé « Période provisoire, en attendant votre première paie ».

**Décision du propriétaire du 9 décembre 2026 (15 h 19 UTC)** : il **valide le cahier des charges V1.16** et tranche l'écart de rédaction de **R5.9** : (1) **la détection reste à 366 jours**, avec une **proposition sans suggestion au-delà de 45 jours** (entre 46 et 366 jours) ; au-delà de 366 jours rien n'est proposé (point de vigilance n°2) ; (2) **la règle est harmonisée avec le scénario S-217 (d)** : `docs/temps-2b-regles-et-scenarios.md` passe en **révision d** (R5.9.1 et R5.9.4 réécrits, points R5.9.7 et R5.9.8 ajoutés ; la révision c est archivée) ; **le code ne change pas** (il suivait déjà S-217 d), deux tests de bornes l'épinglent (366 jours : proposée, jamais suggérée ; 367 jours : rien ; 45 jours : proposée sans réserve ; 46 jours : proposée sans suggestion) ; (3) **les seuils restent provisoires jusqu'aux essais de saisie réels** (366 jours, 45 jours, 15 %, 40 %, 5 %, 15 jours) : ils ne deviennent définitifs que par une décision écrite du propriétaire après ces essais ; (4) **les catégories restent personnalisables dans l'interface** (créer, renommer, masquer, archiver ; renommer une catégorie ne rompt jamais le lien avec une charge ni avec des dépenses : identifiant stable) : inscrit au cahier V1.17, section 3 terdecies. Le lot 2B-2 n'est **pas** commencé et **rien n'est fusionné**.

## Étape 2, temps 2B, lot 2B-2 — déplacements d'argent : décisions du propriétaire du 9 décembre 2026 (17 h 30 UTC)

Le propriétaire a **clos le lot 2B-1** (PR n°12 fusionnée par lui, `main` = 9d53bca, 618 tests, contrôles verts), **autorisé le lot 2B-2 seul** (15 h 38 UTC), puis **validé le cahier des charges V1.18 et les quatre points de modèle : M4 = A, M5 = A, M6 = A, M7 = A** (`lot-2b-2-points-de-modele.md`), et **autorisé la programmation du lot 2B-2 seul**. **2B-3 et 2B-4 : une autorisation explicite chacun. Aucune fusion à sa place. 0 € de frais.**

- **M4 — même jour** : les dépenses passent d'abord ; le déplacement est jugé ensuite (alerte K17 s'il n'est pas couvert) ; les chiffres sont les mêmes quel que soit l'ordre.
- **M5 — « je garde ce déplacement »** : geste explicite, par déplacement, qui lève K17 **sans changer aucun chiffre** (l'excédent est un dépassement payé par le reste libre, R4.5) ; l'alerte **revient** si la couverture change.
- **M6 — origine** : une somme déplacée de budget à budget **garde sa période d'origine** (elle redevient sûre seulement si cette période est confirmée) ; l'argent venu du reste libre ou de l'épargne se comporte comme une dotation de la période du déplacement.
- **M7 — reste libre** : un déplacement hors du reste libre au-delà de son montant est **permis** (reste libre négatif exact, avertissement, pas de K17) ; le reste libre est un résultat de période, pas un stock.

**Trois précisions du propriétaire** (toutes programmées et testées) : (1) **l'origine et le statut des sommes non confirmées se conservent** sur plusieurs déplacements successifs, y compris par le reste libre et l'épargne ; (2) **annuler un déplacement rétablit exactement la situation précédente**, ce qui est distinct d'un nouveau déplacement en sens inverse (les deux restent dans l'historique) ; (3) **deux nouveaux points de vigilance obligatoires** (ci-dessous).

**Points de vigilance OBLIGATOIRES avant tout raccordement du moteur** (les trois du 2A, `Étape 2, temps 2A — clôture…`, restent en vigueur ; K15 en hérite) :

4. **Double comptage d'un apport d'épargne saisi aussi comme revenu.** Un déplacement « épargne → reste libre » (ou → budget) est un apport d'épargne : **ce n'est pas un revenu**. Si l'utilisateur saisit aussi la même somme comme un revenu, elle est comptée deux fois, et le moteur **ne peut pas le voir** (deux saisies qui ne se ressemblent pas dans les faits). À traiter avant le raccordement : le dire à l'écran (étape 3) au moment du geste, proposer le déplacement plutôt que le revenu, et vérifier en saisie réelle.
5. **Double comptage d'un retrait d'espèces saisi aussi comme dépense.** Un retrait au distributeur (`especesRetirees`) n'a **aucun effet** et ne crée **aucune dépense** (S-47, aucun portefeuille d'espèces) : si l'utilisateur le saisit aussi comme une dépense, la somme est comptée deux fois, et le moteur **ne peut pas le voir**. Même traitement : à l'écran, puis en saisie réelle.

**Décision du propriétaire du 9 décembre 2026 (18 h 19 UTC), après la programmation du lot 2B-2** : il trouve **les résultats satisfaisants** et **valide le cahier V1.19 dans son principe**. **Avant la fusion** : (1) **clarifier** la contradiction apparente entre **M4** (dépenses d'abord) et la formulation « ordre le plus favorable » de la fiche de relecture : **fait** (le code applique M4 tel que validé ; l'ordre des déplacements **entre eux** le même jour est un choix de réalisation distinct, à confirmer) ; (2) **vérifier** qu'un déplacement vers l'épargne qui réalise un versement prévu, suivi d'un déplacement inverse le même jour, ne produit **aucun double comptage** : **fait, testé** (`deplacements-versement-prevu-et-inverse`) ; (3) **pour les prochains lots : la méthode « tests avant programmation »** (voir ci-dessous) ; (4) **conserver les cinq points de vigilance obligatoires**. **Ne rien fusionner, ne pas commencer le lot 2B-3.**

**Décision du propriétaire du 9 décembre 2026 (19 h 36 UTC)** : il **valide le cahier V1.20 et les résultats du lot 2B-2**, et **confirme le choix de l'ordre des déplacements entre eux le même jour À CONDITION de ne jamais masquer un déficit réel ni modifier les opérations enregistrées** (condition permanente : tests `deplacements-ordre-et-deficit`). **À vérifier au lot 2B-4 : les chaînes complexes de déplacements.** Conserver les tests, les exigences et les cinq points de vigilance ; **tests avant programmation** ; ne rien fusionner, ne pas commencer le lot 2B-3. *En écrivant les tests de cette condition, un défaut a été trouvé et corrigé : l'ordre glouton pouvait donner une alerte K17 inutile selon les identifiants (jamais un déficit masqué) ; le moteur essaie maintenant tous les ordres, jusqu'à six déplacements à la même date.*

**Décision du propriétaire du 9 décembre 2026 (19 h 58 UTC)** : il **valide le cahier V1.21 et les résultats de la correction** (pull request n°14), et **valide PROVISOIREMENT la limite au-delà de six déplacements le même jour** (ordre glouton : jamais de déficit masqué, alerte parfois inutile), **à revoir OBLIGATOIREMENT au lot 2B-4, en vérifiant également les performances sur téléphone**. Conserver les 768 tests, toutes les exigences et les cinq points de vigilance ; ne rien fusionner, ne pas commencer le lot 2B-3. *Rien n'a été mesuré sur téléphone : seul un repère de 1 à 10 ms a été relevé le 9 décembre 2026 sur la machine de développement, dans le pire cas essayé (déplacements en cercle, tous les ordres essayés, six ou sept déplacements le même jour, 1 à 36 mois) ; ce repère ne remplace pas la revue du lot 2B-4. Le seuil de six vient de la croissance du nombre d'ordres (720 pour six déplacements, 5 040 pour sept), pas d'une mesure.* *(→ Revue faite au lot 2B-4 ; limite VALIDÉE le 11 décembre 2026, 16 h 51 UTC, après la mesure sur le Samsung : voir la section « Décisions des 10 et 11 décembre 2026 ».)*

**Méthode pour les prochains lots (2B-3, 2B-4, 2C…)** : **les tests sont écrits AVANT la programmation** — chiffres attendus pris dans les documents validés ou calculés à la main, tests lancés **avant** le code (ils doivent échouer), puis le code, puis les tests passent **sans changer un chiffre attendu**. Si un chiffre attendu se révèle faux, la correction est **dite** (document de relecture) et non faite en silence. *(Dans le lot 2B-2, le moteur a été écrit avant les tests : écart annoncé au propriétaire.)*

Détail du moteur : `docs/moteur-etape-2b2.md` ; fiche de relecture : `docs/etape-2b2-recette.md`. Aucune règle validée n'est modifiée ; les seuils de K15 (hérités de K13 : 15 % / 40 %, 366 jours) restent **provisoires jusqu'aux essais de saisie réels**.

## Étape 2, temps 2B, lot 2B-3 — remboursements, bons d'achat, avoirs (10 décembre 2026)

**Décisions du propriétaire du 10 décembre 2026 (15 h 38 UTC)** : après la fusion de la pull request n°15 et `main` vert (« Vérifications » et « Publication du site » verts, merge e13d50b), il **valide le cahier V1.23**, **valide M8 à M13 = A, A, A, A, A, A** (`docs/lot-2b-3-points-de-modele.md`), **valide le sixième point de vigilance obligatoire**, demande de **vérifier la cohérence de M10** avec les règles validées sur la dotation de la période en cours et les sommes confirmées, **inscrit au lot 2B-4 la vérification des enchaînements entre remboursements, déplacements et confirmations**, **autorise la programmation du lot 2B-3 uniquement** (pas le 2B-4), conserve les **768 tests**, toutes les exigences et les protections, impose la méthode **« tests avant programmation »**, et demande de ne rien fusionner à sa place.

- **M8** : un remboursement est un **fait à part** (`remboursements`, montant positif) ; **M9** : un remboursement de charge laisse la charge payée à son montant réel (ajustement lié) ; **M10** : l'argent libéré retourne dans l'**ordre inverse** de sa consommation ; **M11** : un remboursement fait tomber une confirmation comme une dépense ; **M12** : prorata au plus grand reste, option « pour cette part » ; **M13** : le total du ticket est conservé, le bon se déclare sur la dépense, les parts sont l'argent payé, K11.
- **Correction de M10, trouvée par la vérification demandée** : mon exemple du 9 décembre (500,00 € du mois en cours « non confirmés ») et ma formulation (« tranche du mois du remboursement ») contredisaient R4.14 (la dotation de la période en cours est **toujours sûre**) et auraient pu **rendre sûr** de l'argent non confirmé consommé. **Règle appliquée** : d'abord le dépassement payé par le reste libre, puis l'ordre inverse de la consommation (non confirmé d'abord, puis sûr, période d'origine la plus récente d'abord), borné par le consommé ; l'excédent (A1) va à la période en cours. Aucune règle validée n'est modifiée ; les garanties annoncées (jamais de sûr créé, jamais de déficit masqué) sont **conservées** et testées.
- **Choix du développeur, à connaître** : le même jour, **dépenses → déplacements → remboursements** (jamais un remboursement avant un déplacement : il pourrait effacer K17, ce qui masquerait un déficit réel). Un remboursement daté avant sa dépense a l'effet qu'il aurait le jour de la dépense, signalé.
- **Sixième point de vigilance obligatoire avant tout raccordement du moteur** : double comptage lié aux remboursements, bons et avoirs — (a) un **remboursement saisi aussi comme revenu** ; (b) un **bon acheté** (dépense à l'achat) puis le **ticket saisi au montant complet** sans déclarer le bon ; (c) un **retour contre avoir saisi aussi comme remboursement**. Le moteur **ne voit ni (a) ni (b)** ; à traiter à l'écran (étape 3) et à essayer en saisie réelle. **Il y a désormais six points de vigilance** : les trois du temps 2A, l'apport d'épargne saisi aussi comme revenu, le retrait d'espèces saisi aussi comme dépense, et celui-ci.
- **Lot 2B-4 (non autorisé)** : s'ajoutent à ses vérifications (limite de six déplacements avec performances sur téléphone, chaînes complexes de déplacements) **les enchaînements entre remboursements, déplacements et confirmations**.
- **Méthode appliquée** : tests écrits **avant** le code (85 tests, **82 rouges** avant la programmation, les 3 autres décrivent le comportement existant), puis le code, puis les tests passent **sans changer un chiffre attendu** (voir la fiche de relecture pour les deux ajustements de données d'entrée et les tests de durcissement ajoutés après).

Détail du moteur : `docs/moteur-etape-2b3.md` ; fiche de relecture : `docs/etape-2b3-recette.md`. Le moteur reste **pur et non branché**.

## Étape 2, temps 2B, lot 2B-4 — chaîne complète et preuves finales (10 décembre 2026)

**Décisions du propriétaire du 10 décembre 2026 (16 h 42 et 17 h 01 UTC)** : cahier V1.24 et résultats du lot 2B-3 validés, **correction de M10 validée**, **ordre du même jour validé : dépenses, déplacements, remboursements** ; cahier V1.25 validé ; pull request n°16 fusionnée, `main` vert ; **lot 2B-3 clos officiellement ; lot 2B-4 autorisé SEUL** (vérifications) : rejeu des 42 scénarios et des 3 cas particuliers, chaînes complexes de déplacements, revue de la limite de six déplacements avec mesures sur téléphone, remboursements partiels et successifs, déplacements intermédiaires, confirmations, conservation de l'origine des sommes non confirmées, jamais de déficit masqué ni d'opération modifiée, un million de situations ; 865 tests, six points de vigilance et toutes les exigences conservés ; méthode « tests avant programmation » ; **rien n'est fusionné à sa place ; le temps 2C n'est pas commencé**.

- **Résultat** : aucun défaut du moteur trouvé, `src/` inchangé ; 63 tests ajoutés (928 au total) ; quatre défauts introduits exprès dans le moteur sont détectés ; détail et limites dans `docs/etape-2b4-recette.md`.
- **Limite de six déplacements le même jour** : toujours **provisoire**. Pire cas mesuré (médiane) : 6 → 1,0 ms (Node, serveur), 7 → 4,1 ms, 8 → 30 ms, 9 → 272 ms, 10 → 3,5 s ; avec processeur ralenti ×4 dans Chromium : 7,6 ms, 32 ms, 217 ms, 1,8 s, 17,8 s. **Aucune mesure sur un vrai téléphone** (page de mesure fournie). Au-delà de six, l'ordre glouton ne masque jamais un déficit (prouvé jusqu'à 9) mais donne parfois une alerte inutile (≈ 1,6 % à 7, 0,4 % à 8). **Options pour le propriétaire** : A garder six (recommandé), B sept, C huit, seulement après une mesure sur un vrai téléphone ; **décision écrite attendue**. *(→ Option A retenue le 10 décembre 2026 ; limite de six VALIDÉE le 11 décembre 2026 à 16 h 51 UTC après la mesure sur le Samsung : voir la section « Décisions des 10 et 11 décembre 2026 ».)*
- **Points de vigilance** : les **six** restent obligatoires avant tout raccordement ; aucun n'est levé.

## Décisions des 10 et 11 décembre 2026 — clôture du lot 2B-4, accessibilité cognitive, formulation des montants

**Documents seulement : aucun code, aucun test modifié (928 tests), aucun raccordement du moteur, aucune fusion à la place du propriétaire, temps 2C non commencé, 0 € de frais supplémentaires.** Détail et sources : `docs/accessibilite-cognitive-et-formulations.md` ; cahier des charges V1.27 à V1.31.

- **Limite de six déplacements le même jour** (10 décembre 2026, 20 h 31 UTC) : **option A retenue** — calcul exhaustif **provisoirement à six**, **sans limiter le nombre de déplacements saisis** par l'utilisateur (aucun n'est refusé ; au-delà de six, ordre glouton, jamais de déficit masqué). **La limite reste PROVISOIRE : la mesure sur le Samsung du propriétaire est OBLIGATOIRE avant toute décision définitive** (aucune mesure sur un vrai téléphone à ce jour). Aucun code modifié : la limite actuelle (`LIMITE_ORDRE_COMPLET = 6`) est l'option A. *(→ Mesure faite et limite VALIDÉE le 11 décembre 2026, 16 h 51 UTC : voir le point « Limite de six déplacements : mesure sur le Samsung et décision » ci-dessous.)*
- **Vérification inscrite pour le temps 2C** (10 décembre 2026) : conservation de l'origine des sommes non confirmées **entre plusieurs périodes**, notamment par le reste libre et l'épargne (le lot 2B-4 ne l'a prouvée qu'entre budgets : le reste libre ne se reporte pas et l'épargne n'a pas de solde avant le temps 2C).
- **Lot 2B-4 officiellement CLOS** (propriétaire, 11 décembre 2026, 15 h 49 UTC, **confirmé à 16 h 26 UTC**) **avec toutes ses réserves** : limite de six provisoire, mesure sur le Samsung obligatoire, **six points de vigilance** toujours obligatoires avant tout raccordement (aucun levé), limites écrites, seuils provisoires. **Les lots 2B-1 à 2B-4 sont clos ; cela n'autorise pas le temps 2C** (autorisation explicite requise). *(→ Depuis le 11 décembre 2026, 16 h 51 UTC : les réserves « limite de six provisoire » et « mesure sur le Samsung » sont levées, voir le point suivant ; les six points de vigilance, les limites écrites et les seuils provisoires restent.)*
- **Limite de six déplacements : mesure sur le Samsung et décision** (propriétaire, 11 décembre 2026, 16 h 51 UTC) : après sa mesure sur son téléphone et une analyse de son côté, il **valide la limite technique de six déplacements pour le calcul exhaustif**, « afin de privilégier la fluidité, notamment sur les téléphones moins puissants ». **Cette décision ne doit jamais limiter le nombre de déplacements que l'utilisateur peut enregistrer** (aucun n'est refusé ; au-delà de six, ordre glouton, jamais de déficit masqué, alerte K17 parfois inutile). **Un seul téléphone réel a été testé ; des vérifications sur d'autres appareils resteront utiles** (inscrites comme utiles, pas comme une condition). **Résultats exacts** (pire cas, page de mesure ; 2 à 7 déplacements : médiane de 5 mesures, 8 : de 3, 9 et 10 : une seule mesure) : 2 → 0,20 ms ; 3 → 0,10 ms ; 4 → 1,10 ms ; 5 → 2,30 ms ; 6 → 5,00 ms ; 7 → 5,90 ms ; 8 → 45 ms ; 9 → 372 ms ; 10 → 3 534 ms ; arrêt volontaire de la page après 10. Appareil : `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36` ; processeurs : 10. **Lecture** (à titre indicatif, sans valeur de règle) : ce téléphone est environ cinq fois plus rapide que l'émulation « processeur ralenti ×4 » de 2B-4 et du même ordre que le serveur de développement à partir de 7 déplacements ; la croissance de 7 à 10 déplacements (×7,6, ×8,3, ×9,5) suit celle du nombre d'ordres à essayer (×8, ×9, ×10) ; les valeurs de 2 à 5 déplacements, sous 3 ms, sont peu précises. **Aucun code modifié** (`LIMITE_ORDRE_COMPLET = 6`), **928 tests inchangés**, **temps 2C non commencé**, **six points de vigilance conservés**. Les commentaires de code et les titres de tests qui disent encore « provisoire » (`src/engine/deplacements.ts`, `tests/unit/moteur/chaines-deplacements-longues.test.ts`) **ne sont pas modifiés** : une mise à jour de ces textes demande l'autorisation du propriétaire.
- **Exigence fondamentale d'accessibilité cognitive et d'éducation financière progressive** (10 décembre 2026, 20 h 42 UTC ; grille en huit points validée le 11 décembre) : pour tous, **sans mode spécifique, sans diagnostic demandé, sans trouble déduit, sans donnée de santé enregistrée** ; **simplifier sans jamais appauvrir les fonctionnalités** ; **ne jamais inciter à dépenser** (le mot « dépense » reste utilisable) ; éducation financière **gratuite, facultative, désactivable**, sans cours obligatoire, sans évaluation imposée, sans fonctionnalité bloquée ; **essais utilisateurs volontaires** de profils variés (dont adolescents, jeunes adultes, personnes âgées, personnes ayant des difficultés de concentration ou de compréhension ; précautions applicables aux mineurs), objectif d'utilisation sans assistance extérieure, amélioration de la conception avant l'ajout d'explications.
- **Formulation du montant principal de l'accueil** (11 décembre 2026, 15 h 36 UTC ; **modifie D3**) : **« Il vous reste »** + **« jusqu'au [date de fin de la période choisie] »** + **« Montant estimé d'après vos saisies. Ce n'est pas votre solde bancaire. »** + « Comprendre ce montant » ; **toutes les indications de fiabilité conservées et adaptées** ; **aucun montant affiché quand les règles de calcul ne le permettent pas** ; présentation définitive **construite ensemble à l'étape 3**. L'option « Vous disposez encore de » (validée à 13 h 36 UTC) est **remplacée**. « Reste libre » reste le nom technique.
- **Phrase publicitaire** (11 décembre 2026) : **« Votre banque vous montre votre argent. KOMBIEN vous aide à le comprendre, à le gérer et à économiser. »** ; slogan « Ton argent. Enfin clair. » et accroche « Moins de calculs. Plus de vie. » conservés ; **tout nouveau texte publicitaire est soumis à la validation écrite du propriétaire avant usage**.
- **Harmonisation complète des textes** (11 décembre 2026, 16 h 26 UTC) : validée ; **le propriétaire a autorisé l'alignement des documents du dépôt** (règles V2.1, scénarios, décisions, `CLAUDE.md`) **sans modifier le code** ; **les nouvelles formulations lui sont soumises avant leur utilisation définitive** (revue de la pull request, puis écrans de l'étape 3).

## Décisions du temps 2C (11 et 12 décembre 2026) — programme, principe fondamental, D-C19 et autorisation du lot 2C-1

Documents (copies de travail dans le dépôt, D-C16) : `docs/temps-2c-programme.md`, `docs/temps-2c-regles.md`, `docs/temps-2c-scenarios.md`, `docs/temps-2c-verification-rc1-rc7.md`, `docs/lot-2c-1-points-de-modele.md`. **Documents seulement : rien du temps 2C n'est branché ni programmé hors du lot 2C-1.**

- **11 décembre 2026 (17 h 38 UTC)** : le propriétaire valide le cahier V1.33 et le programme 2C dans leur principe ; **D-C1 à D-C16 = A**. **D-C15 complétée** : simulations sur **plusieurs années d'utilisation**, gros volume, fluidité **y compris sur des téléphones moins puissants** (SIM-1 à SIM-4 ; **aucun seuil inventé** : à décider par écrit avec lui après la mesure zéro). **QC-26** : le montant de départ est **informatif**, **hors calculs**, **facultatif** (option A), son absence ne pénalise jamais l'utilisateur.
- **11 décembre 2026 (18 h 34 UTC)** : projets et épargne (R24) : distinguer **l'épargne prévue non affectée**, **l'épargne déjà réservée** et **une partie du reste libre**, **sans jamais compter deux fois le même euro** ; l'utilisateur n'est **jamais incité** à consacrer la totalité de son reste libre à ses projets ; les propositions sont **facultatives et jamais appliquées automatiquement**.
- **11 décembre 2026 (18 h 57 UTC)** : **D-C17 = A** (la somme gardée libre se règle **en euros ou en pourcentage, sans valeur par défaut**), **D-C18 = B** (proposition à la clôture **et** à la demande de l'utilisateur, jamais d'elle-même). Six exigences confirmées : ne jamais masquer un déficit, même au changement de période ; conserver l'origine et le statut des sommes ; recalculer les périodes concernées par une correction ; ne jamais créer ni faire disparaître d'argent ; préserver opérations, confirmations et ajustements ; tester les confirmations tardives et leurs annulations.
- **12 décembre 2026 (09 h 37 UTC)** : **F-5** (l'écart reste « à vérifier » et ne devient jamais utilisable sans confirmation explicite), **F-6** (privilégier le montant soutenu par les faits, signaler l'écart, conserver le confirmé précédent dans l'historique, aucune suggestion d'épargne supplémentaire tant que l'écart n'est pas résolu), **R24** validée dans son principe (les propositions successives tiennent compte des affectations déjà acceptées). **Principe fondamental** : « **KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.** » (voir `CLAUDE.md`).
- **12 décembre 2026 (10 h 43 UTC)** : le propriétaire valide le cahier **V1.38** et **D-C19 = A** : le lot 2C-1 ne programme que le cas **« reste déclaré »** (R10.5) et le « à jour » du temps 2B ; **« période certaine »** (qui exige le niveau « certain ») arrive **au lot 2C-2** ; **en attendant, toute part non déclarée est non confirmée** (direction prudente, aucun chiffre validé ne change). La pull request n°18 est **fusionnée par lui** (`ce2de2d`). Il **autorise** (1) l'**alignement des documents du dépôt (D-C16)** dans une pull request séparée ; (2) la **programmation du lot 2C-1 seul**, **mesure zéro du moteur avant la programmation**, **nouveaux tests écrits avant le code** ; **aucun autre lot, aucun raccordement du moteur, aucun développement du questionnaire ni de l'OCR** ; les 928 tests, les 17 écrans, les anciennes sauvegardes, les protections et les six points de vigilance sont conservés ; **0 € de frais supplémentaires ; aucune fusion à sa place**.
- **Lectures appliquées par défaut (à corriger par le propriétaire si elles sont fausses)** : L1 à L7 (programme, section 9 sexies), **L9** (une déclaration porte sur le reste libre **total affiché**, après les affectations) et **L10** (une somme déjà déplacée dont l'origine **est** la période déclarée devient sûre par cette déclaration). **L8** (répartir les économies existantes, à sa demande) est reportée au lot 2C-6.
- **Annotations de la V2.1 (D-C16)** : `docs/regles-financieres-v2-1.md` — R12.3 (dernière phrase), R10.2 et R10.5 sont **annotées** (« confirmé » vaut au moment de la déclaration ; le principal suit les faits, le confirmé reste dans l'historique) et deux **résidus de vocabulaire** de R18 sont corrigés. **Aucun calcul, aucune règle de fiabilité ni aucun des 85 scénarios figés ne change.**

## Décisions du 13 décembre 2026 — lot 2C-1 fusionné, D-C20, D-C21 et optimisation du moteur par indexation

- **13 décembre 2026 (07 h 42 UTC)** : le propriétaire a **fusionné lui-même** la pull request n°19 (documents D-C16, merge `5888ef7`) puis la n°20 (lot 2C-1, merge `6585fb0`) ; les contrôles de `main` sont verts. Il valide **les deux choix techniques proposés pour le lot 2C-1, option A dans les deux cas** (lecture appliquée : les deux choix de la fiche `docs/etape-2c1-recette.md`, limites 1 et 3) :
  - **D-C20** : une déclaration « il me reste X » **sans ajustement** (`ajustement` absent) veut dire **« rien n'a été comparé »**, jamais « zéro ». Si le calcul devient connu plus tard et dépasse le montant déclaré, l'excédent devient une somme **« à vérifier »**, jamais utilisable sans confirmation explicite (F-5).
  - **D-C21** : le geste « **Je confirme ces X €** » s'applique **par période d'origine** (lecture L1), jamais en bloc sur plusieurs périodes d'origine.
- **Optimisation du moteur par indexation : AUTORISÉE**, dans une **pull request technique séparée**, aux conditions du propriétaire : (1) les **1 043 tests existants sont conservés** ; (2) **résultats financiers strictement identiques** avant et après ; (3) **comparaison intégrale des quatre simulations** (1, 3, 5 et 10 ans) ; (4) **mesure des performances et de la consommation mémoire** ; (5) **surveillance particulière de l'accumulation des sommes non confirmées** ; (6) **nouvelle mesure sur téléphone avant le raccordement du moteur** (condition du **raccordement**, pas de la fusion de cette pull request). Les gains réels et les limites sont présentés dans `docs/optimisation-indexation-recette.md`.
- **Le lot 2C-2 n'est pas autorisé.** Aucune fusion sans l'accord du propriétaire ; toujours 0 € de frais supplémentaires ; les six points de vigilance obligatoires avant raccordement restent en vigueur.

## Décisions du 13 décembre 2026 (13 h 08 et 13 h 28 UTC) — mesures sur Samsung, D-C22 à D-C28, limites du lot 2C-1, correction « même seconde »

- **Pull request n°21 (optimisation par indexation)** : **fusionnée par le propriétaire** (merge `46401dc`, 13 décembre 2026, 13 h 01 UTC), contrôles de `main` verts, **1 055 tests**.
- **Mesures du propriétaire sur son Samsung (13 h 08 UTC)** : **résultats identiques aux références** ; calcul complet des quatre simulations, ancien moteur contre moteur actuel : **SIM-1 23,6 → 12,7 ms (1,9 fois) ; SIM-2 137,1 → 42 ms (3,3 fois) ; SIM-3 961,6 → 164,9 ms (5,8 fois) ; SIM-4 (10 ans) 4 540,6 → 362,2 ms (12,5 fois)**. Le propriétaire **valide les performances obtenues sur son Samsung**. **Lecture de Claude (à corriger par le propriétaire)** : une **base de référence** pour ces quatre simulations sur ce téléphone, **ni un seuil de fluidité** (aucun n'est décidé), **ni la levée de la condition « mesure sur téléphone » pour des appareils moins puissants**, **ni une autorisation de raccordement ou du lot 2C-2** ; après chaque lot du temps 2C, les quatre simulations sont refaites et le lot s'arrête si le temps recule de façon importante (D-C15).
- **Limites de ces mesures** : un seul téléphone (modèle non communiqué) ; le calcul seul (ni affichage ni stockage) ; mémoire non mesurée sur téléphone ; nombre de répétitions variable (moteur actuel : médiane de 5 mesures pour 1 et 3 ans, de 3 pour 5 et 10 ans ; ancien moteur : médiane de 3, puis une seule mesure pour 5 et 10 ans) ; données inventées ; temps non linéaire (de 10 à 20 ans : ×4,5, cause : le modèle).
- **Cahier des charges V1.42 validé dans son principe (13 h 28 UTC).** **D-C22 à D-C28 : option A partout** (lot 2C-2 **non autorisé**, rien n'est programmé) : **D-C22** « période certaine » rend une part sûre sur **ses propres faits** (le total « certain » exige en plus un report sûr) ; **D-C23** une période certaine **et** déclarée : **la déclaration l'emporte** ; **D-C24** une somme « à vérifier » ne change pas la fiabilité de la période, mais **le total n'est jamais « certain »** tant qu'il porte une somme non confirmée ou à vérifier ; **D-C25** « certain » entre dans le moteur par **un champ additif et une option désactivée par défaut** (les 1 055 tests ne changent pas) ; **D-C26** « argent restant à ce jour » et « reste prévisionnel » (R18, CP-13) **programmés dans le lot 2C-2** ; **D-C27** A5 reste un avertissement (K5 annoté, pas ajouté), **A8 programmé** ; **D-C28** S-104 (seconde moitié) et S-105 reclassés au lot 2C-5, S-106 à l'étape des tickets. **Précisions du propriétaire** : (1) **les corrections factuelles restent prioritaires, conformément à F-6** ; (2) **aucun paiement futur ne doit être considéré comme déjà réalisé** (lecture de Claude : vaut pour « argent restant à ce jour », pour le niveau « certain » et pour D-C27 : une date future n'est jamais un fait accompli) ; (3) **tester aussi le moteur avec le nouveau niveau de fiabilité activé**.
- **Bilan du lot 2C-1** : **limite mémoire** (taille du résultat sans aucune déclaration, croissance en carré) **acceptée provisoirement, avec vérifications OBLIGATOIRES avant le raccordement, notamment sur des téléphones moins puissants ; aucune suppression automatique des anciennes données** ; **causes du déficit** (qui peuvent se recouper) : présentation **à travailler à l'étape 3**, **sans double comptage ni culpabilisation** ; **déclarations à la même seconde : correction demandée** (voir ci-dessous).
- **Correction « plusieurs déclarations à la même seconde » : AUTORISÉE dans une pull request séparée, tests avant le code.** Principe du propriétaire : **garantir la priorité à la dernière déclaration réellement enregistrée, y compris après restauration ; ne pas inventer un ordre pour les anciennes données ambiguës.** **Réalisée dans la pull request n°22** (`docs/etape-2c1-correction-ordre-declarations-recette.md`) : champ `rang` (numéro d'enregistrement), `prochainRangDeclaration`, option `ordreDesDeclarations: 'enregistrement'`, déclarations à égalité **ambiguës** (aucune retenue, la période se calcule comme sans déclaration, jamais un déficit masqué). **L'option est désactivée par défaut** pour conserver les 1 055 tests ; **la rendre règle par défaut avant le raccordement changerait 9 tests existants (3 fichiers) : décision écrite du propriétaire nécessaire.**
- **La clôture définitive du lot 2C-1 interviendra après la vérification de cette correction.** Les textes détaillés restant à valider (R-C2 à R-C7, R24.1 à R24.12, lectures L2 à L7, L9, L10, L8) lui sont présentés.
- **Le lot 2C-2 n'est pas autorisé.** Aucune fusion sans l'accord du propriétaire ; toujours 0 € de frais supplémentaires ; **les six points de vigilance obligatoires avant raccordement restent en vigueur** ; 1 055 tests, 17 écrans, protections et sauvegardes conservés.

## Choix techniques de l'étape 1

| Sujet | Choix | Raison |
| --- | --- | --- |
| Langage et interface | TypeScript strict, Preact | Petit (environ 55 Ko compressés), rapide sur téléphone d'entrée de gamme. |
| Construction | Vite, `vite-plugin-pwa` (service worker écrit à la main) | Gratuit, standard ; la mise à jour de l'application reste sous contrôle. |
| Données locales | IndexedDB via Dexie (Apache-2.0) | Fonctionne sur PC, Android et iPhone, sans serveur. |
| Navigation | Adresses à base de `#` | Aucune règle serveur nécessaire sur GitHub Pages. |
| Chiffrement | WebCrypto : AES-256-GCM + PBKDF2 (600 000 itérations) | Aucune bibliothèque tierce. Voir `format-sauvegarde.md`. |
| Tests | Vitest (unitaires), Playwright + Chromium (navigateur) | Gratuits ; exécutés par GitHub Actions avant toute publication. |
| Publication | GitHub Actions → GitHub Pages (source « GitHub Actions ») | Les tests passent **avant** la publication. |
| Paiement futur | Hors GitHub Pages | Les conditions d'utilisation de GitHub Pages excluent les sites dont l'objet principal est de faciliter des transactions commerciales ou de fournir un service commercial. |

### Points à connaître

- **Adresse du site** : `https://kmb-studio.github.io/budget-app/`. Les données locales sont rattachées à cette adresse : renommer l'organisation
  ou le dépôt ferait perdre les données déjà saisies sur les appareils (sauvegardes indispensables avant tout renommage).
- **iPhone** : les applications installées sur l'écran d'accueil ne subissent pas l'effacement automatique après 7 jours d'inactivité
  qui peut toucher un site ouvert simplement dans Safari. L'installation est donc fortement recommandée, et les sauvegardes restent nécessaires.
  Le comportement exact en Union européenne est à vérifier sur un vrai iPhone (voir `etape-1-recette.md`).
- **Alertes `npm audit`** : 4 alertes de gravité « modérée » concernent `glob` et `minimatch`, utilisés uniquement par l'outil de construction
  (`workbox-build`). Ils ne sont **pas** livrés dans l'application et ne traitent aucune donnée de l'utilisateur.
- **Icône** : provisoire (un « K » vert sur fond sombre), à remplacer par l'identité visuelle définitive (`npm run icones`).
- **Nom « KOMBIEN » et slogan** : provisoires ; centralisés dans `src/config/identite.ts` (repris automatiquement par `index.html`, le manifeste et les textes de l'application).

## Orientations du produit et étape 2D (décisions des 13 décembre 2026, 13 h 59 et 14 h 16 UTC)

**Documents seulement.** Aucun code, aucun test, aucun moteur, aucune sauvegarde ni protection n'est modifié. Cahier des charges V1.44 (inscription) et V1.45 (validation des lectures de Claude). **Cette section est placée en fin de fichier pour ne pas chevaucher la pull request n°23 ; elle fait suite chronologiquement à « Décisions du 13 décembre 2026 (13 h 08 et 13 h 28 UTC) ».**

- **Slogan (14 h 16 UTC)** : **« Gère mieux. Vis plus. » est le slogan officiel** ; **l'ancien slogan « Ton argent. Enfin clair. » reste uniquement dans l'historique** ; **l'accroche publicitaire actuelle** (lecture de Claude, à corriger : la phrase validée le 11 décembre, « Votre banque vous montre votre argent… ») **et le message de bienvenue « Moins de calculs. Plus de vie. » sont conservés** ; KOMBIEN reste le **nom provisoire**. **L'application affiche encore l'ancien slogan** : `src/config/identite.ts`, `tests/unit/identite.test.ts` et `tests/e2e/etape-1-1.spec.ts` l'exigent, et `README.md` et plusieurs documents le citent. **Les changer demande l'autorisation écrite du propriétaire ; elle n'est pas donnée.** « Vis plus » pourra être lu par certains comme une incitation à dépenser : l'effet de la phrase se vérifie aux essais volontaires.
- **Offre (13 h 59 et 14 h 16 UTC)** : version gratuite **réellement satisfaisante** ; Premium **facultatif** avec une **véritable valeur ajoutée** ; **aucun tarif ni partage définitif** des fonctions gratuites et payantes ; **D13 reste en vigueur** (aucun paiement, abonnement ni verrou Premium en version 1).
- **Découverte intégrale de 15 jours** : **sans carte bancaire, sans engagement, sans abonnement automatique** ; **toutes les données restent conservées, consultables et exportables après cette période** ; **aucun rappel commercial insistant** ; **un passage ultérieur au Premium ne nécessite pas de recommencer ses comptes**. **Décidée, non programmée.** Conséquence tirée par Claude (à valider) : **aucune fonction ne doit enregistrer des données que la version gratuite ne saurait ni afficher ni exporter**.
- **Gratuités définitives** : **éducation financière, sécurité et accessibilité sont définitivement gratuites, même après la version 1** (complète la décision du 11 décembre 2026 sur l'éducation financière).
- **Transparence et données** : (1) **transparence sur les protections réellement mises en place et vérifiées** ; (2) **données locales ou transmises dites clairement** ; (3) **information de l'utilisateur en cas d'incident affectant ses données** ; (4) **aucune revente de données personnelles ou financières** ; **aucune promesse de sécurité absolue**.
- **Assistant intelligent de courses** (économies potentielles, alternatives moins chères, simulations, accompagnement alimentaire facultatif, sans jugement) et **quatre pistes** (simulateur de vie, détecteur d'économies, menus économiques, panier intelligent) : **inscrits sans étude ni développement avant l'autorisation du propriétaire** ; **utilité, fiabilité, coût et maintenance seront étudiés individuellement**.
- **Principe fondamental** : **l'application doit simplifier la vie de ses utilisateurs, mais également celle de son créateur.**
- **Étape 2D — « Sécurité, confidentialité et pérennité de l'application »** : nom officiel et **placement A validés** : **étude documentaire gratuite après le moteur financier et avant l'étape 3** ; **mise en œuvre progressive des protections nécessaires, sans attendre la commercialisation** ; **la sécurité reste une exigence transversale**. Contenu proposé : sécurité, confidentialité, hébergement, automatisation, maîtrise des coûts, réduction de la maintenance humaine. **Lecture de Claude (à corriger) : « après le moteur financier » veut dire après la fin du temps 2C.** **L'étape n'est ni commencée ni autorisée.**
- **Commercialisation** : **facultative** ; **sa compatibilité avec l'activité professionnelle du propriétaire sera vérifiée par lui avant toute décision commerciale** (Claude ne peut pas la vérifier).
- **Ce qui est conservé** : **0 € de frais supplémentaires** ; **lot 2C-2 non autorisé** ; **aucune modification du moteur** ; **aucune fusion sans l'accord du propriétaire** ; **1 055 tests, 17 écrans, protections, sauvegardes et six points de vigilance** conservés.
- **Écarts relevés, NON tranchés** (cahier V1.44, section 2 undevicies.4 ; état dans la V1.45) : **qui lève D13 et à quelle condition** ; **qui lève le 0 €** (« économiques » n'est pas « gratuits ») ; **conditions de GitHub Pages** (pas de transactions commerciales ni de logiciel commercial en ligne, pas de mots de passe ni de cartes bancaires) à vérifier avant tout Premium payant ; **critère de « version gratuite satisfaisante »** ; **comment faire respecter 15 jours sans compte ni serveur** ; **frontière entre éducation financière (toujours gratuite) et coach pédagogique** ; **surveillance automatique et aucune collecte** ; **accompagnement alimentaire et interdiction de toute donnée de santé** ; **source des prix pour des alternatives moins chères** ; **comment informer d'un incident sans compte ni adresse**.

## Décisions du 13 décembre 2026 (14 h 40 UTC) : D13, GitHub Pages, slogan, étape 2D, activation par défaut

**Documents seulement dans cette pull request.** Cahier des charges V1.46.

1. **D13 et la règle des 0 € restent applicables jusqu'à l'autorisation écrite du propriétaire. Toute commercialisation reste facultative.** (Tranche deux écarts ouverts de la V1.45 : qui lève D13 et qui lève le 0 € : lui, par écrit.)
2. **GitHub Pages est conservé pour le développement.** Ses conditions (pas de transactions commerciales ni de logiciel commercial en ligne) ne bloquent rien tant qu'aucun Premium payant n'existe. **Les alternatives compatibles avec une utilisation commerciale seront étudiées à l'étape 2D, avec une migration sans perte de données** (sauvegardes exportables, formats lisibles, aucun changement d'adresse sans plan de reprise des données locales, qui sont rattachées à l'adresse du site).
3. **Slogan** : le propriétaire autorise une **petite pull request séparée** pour remplacer l'ancien slogan par « Gère mieux. Vis plus. ». **Seuls le slogan et les deux tests concernés peuvent être modifiés** : `src/config/identite.ts`, `tests/unit/identite.test.ts`, `tests/e2e/etape-1-1.spec.ts`. Réalisée dans la pull request n°25 (tests d'abord, 1 055 tests, non fusionnée au moment de l'écriture). Le `README.md` (ligne 3) a été autorisé ensuite (15 h 10 UTC) et ajouté à cette pull request (une seule ligne).
4. **Placement de l'étape 2D confirmé** : après la fin du temps 2C et avant l'étape 3. Lecture de Claude : « la fin du temps 2C » = les sept lots du 2C (seul le 2C-1 est fait).
5. **Priorité demandée** : finaliser l'activation par défaut de la correction des déclarations, vérifier la conformité du moteur avec les dernières précisions financières, présenter l'état des pull requests et l'ordre recommandé des fusions. **Aucun autre développement, aucune fusion à la place du propriétaire, aucun frais supplémentaire, lot 2C-2 non autorisé.**
   - **Activation par défaut** (pull request n°26, empilée sur la n°22) : sans option, ordre « enregistrement » ; le champ `declarationsAmbigues` n'existe que s'il y a une ambiguïté ; l'ancien départage reste disponible à la demande. **Quatre tests existants modifiés** (un dans `report-garde-fous.test.ts`, trois dans `report-proprietes.test.ts` : ils demandent explicitement l'ancien départage, corps et chiffres inchangés) au lieu des neuf annoncés : les cinq tests de non-régression et leurs références ne sont pas touchés. Lecture de Claude : sa phrase du 13 décembre 2026 (14 h 40 UTC), donnée après l'annonce de ces modifications, vaut accord écrit ; fermer la pull request suffirait s'il en décidait autrement.
   - **Conformité du moteur** : tout ce qui est programmé est conforme (F-5, F-6, déficit jamais masqué, aucun argent créé ni perdu, annulation, confirmation tardive) ; détail dans `CLAUDE.md` et le cahier V1.46. **Un écart, tranché le 13 décembre 2026 (15 h 10 UTC) : option A**, traitement des faits datés après la date du jour au lot 2C-2 (non autorisé), avec distinction entre opérations réalisées et prévisionnelles.

## Décisions du 13 décembre 2026 (15 h 10 UTC) : opérations futures, quatre tests, README, textes du report

**Documents seulement dans cette pull request.** Cahier des charges V1.47.

1. **Option A** : les opérations datées après la date du jour sont traitées **au lot 2C-2** (non autorisé), **avec distinction entre opérations réalisées et prévisionnelles**. Rien n'est changé d'ici là.
2. **Quatre modifications de tests validées** (pull request n°26) : historique conservé (commit isolé `414b177` ; `git diff dd0ef39 414b177 -- tests/unit/moteur/report-garde-fous.test.ts tests/unit/moteur/report-proprietes.test.ts`), propriétés financières vérifiées avec la correction activée par défaut (`tests/unit/moteur/report-proprietes-ordre-defaut.test.ts`, 20 000 et 100 000 chaînes, trois défauts volontaires détectés).
3. **`README.md`** : nouveau slogan autorisé, fait dans la pull request n°25.
4. **Textes détaillés du report validés avec les précédentes précisions** (R-C2 à R-C7, L1 à L7, L9, L10) ; **R24 et L8 à examiner au lot 2C-6**. Les anciennes mentions « restent des propositions » (`docs/temps-2c-programme.md`, `docs/temps-2c-regles.md`) sont des textes historiques conservés : **cette section fait foi**. Pas de clôture définitive du lot 2C-1 ni d'autorisation du lot 2C-2 dans ce message.
5. **Aucune fusion sans l'accord du propriétaire ; 0 € de frais supplémentaires.**
