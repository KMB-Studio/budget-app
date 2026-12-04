# Étape 1 — Fiche d'essais et actions à réaliser

Cette fiche est destinée au propriétaire. Elle liste **ce que vous devez faire** (A), **les essais à faire sur vos appareils** (B)
et **ce que les tests automatiques ont déjà vérifié** (C). Cochez au fur et à mesure.

## A. Actions de mise en place (une seule fois)

- [ ] **A1. Installer l'application GitHub « Claude » sur l'organisation KMB-Studio**, avec accès au dépôt `budget-app` :
      <https://github.com/apps/claude/installations/select_target>. Sans cela, Claude ne peut pas envoyer son travail dans le dépôt.
- [ ] **A2. Créer la branche `main`** (le dépôt est vide) : sur la page du dépôt, cliquez sur « Add a README » puis « Commit changes ».
      `main` reste ainsi entièrement entre vos mains.
- [ ] **A3. Activer GitHub Pages** : Réglages du dépôt > **Pages** > Source : **« GitHub Actions »**.
      À faire **avant** de fusionner la pull request (sinon la première publication échoue, sans gravité : relancez-la ensuite).
- [ ] **A4. (Recommandé) Protéger `main`** : Réglages > Rules > Rulesets > nouveau ruleset sur `main` : « Require a pull request before merging »
      et « Require status checks to pass » avec le contrôle **« Contrôles, tests et construction »**. Ainsi rien ne peut entrer dans `main` sans vérification.
- [ ] **A5. Relire la pull request**, vérifier que les contrôles automatiques sont verts, puis **vous seul** décidez de la fusionner
      (bouton « Merge pull request »). Claude ne fusionne jamais.
- [ ] **A6. Après la fusion**, attendre 2 à 3 minutes : l'onglet « Actions » montre « Publication du site » ; l'application est alors visible sur
      <https://kmb-studio.github.io/budget-app/>.

## B. Essais sur vos appareils (après la publication)

Mot de passe de test conseillé : `essai-kombien-2026` (c'est un essai : n'utilisez pas votre vrai mot de passe).

### B1. Ordinateur (Chrome ou Edge)
- [ ] La page s'ouvre en français, avec les 4 cartes (Sauvegarde, Stockage, Installation, Sans connexion).
- [ ] Une icône d'installation apparaît dans la barre d'adresse (ou bouton « Installer l'application ») ; l'installation ouvre une fenêtre d'application.
- [ ] Coupez internet (mode avion ou onglet Réseau > Hors connexion), rechargez : l'application s'ouvre quand même.

### B2. Android (Chrome)
- [ ] Ouvrir l'adresse. Le bouton « Installer l'application » apparaît ; après installation, l'icône « K » est sur l'écran d'accueil.
- [ ] Ouvrir depuis l'icône : plein écran, sans barre d'adresse.
- [ ] Mode avion : l'application s'ouvre.

### B3. iPhone (Safari) — **essai le plus important**
- [ ] Ouvrir l'adresse dans **Safari**. Les instructions « Pour installer KOMBIEN sur iPhone ou iPad » s'affichent.
- [ ] Partager > « Sur l'écran d'accueil » > Ajouter. L'icône « K » est présente.
- [ ] Ouvrir depuis l'icône : plein écran. Les instructions d'installation ont disparu et la carte « Installation » indique « KOMBIEN est installée ».
- [ ] Mode avion : l'application s'ouvre.
- [ ] Réglages : changer le nom de l'espace en « Essai iPhone », fermer complètement l'application (la balayer), la rouvrir : **le nom est conservé**.
- [ ] Sauvegarde : créer une sauvegarde avec le mot de passe de test, puis « Enregistrer le fichier » : la feuille de partage s'ouvre ;
      choisir **« Enregistrer dans Fichiers »**. Le fichier `budget-reel-….kombien` est visible dans l'application Fichiers.
- [ ] Changer le nom en « Autre nom », puis Sauvegarde > « Choisir un fichier de sauvegarde » > choisir le fichier `.kombien` dans Fichiers.
      **Si le fichier est grisé et impossible à choisir, notez-le : c'est une information importante.**
- [ ] Un mauvais mot de passe affiche un message clair ; le bon mot de passe affiche un aperçu puis demande confirmation avant de remplacer.
- [ ] Après restauration, le nom « Essai iPhone » est revenu ; « Annuler la restauration » ramène « Autre nom ».
- [ ] **Union européenne :** si vous êtes dans l'UE, vérifier que l'application installée s'ouvre bien en plein écran (comme application) et
      garde ses données après plusieurs jours sans l'ouvrir. Notez le résultat : ce point n'a pas pu être vérifié sans iPhone.

### B4. Sauvegarde et restauration entre deux appareils
- [ ] Créer une sauvegarde sur l'ordinateur, la copier sur le téléphone (messagerie, câble…), la restaurer : le nom de l'espace est identique.
- [ ] Essayer de restaurer le même fichier avec un mauvais mot de passe : refus, rien n'est modifié.
- [ ] Ouvrir un fichier quelconque (une photo renommée en `.kombien`) : message « Ce fichier n'est pas une sauvegarde KOMBIEN valide ».

### B5. Espaces
- [ ] Réglages > Démonstration : un bandeau jaune « ESPACE DE DÉMONSTRATION » reste visible sur toutes les pages.
- [ ] Revenir à « Mon budget » : le nom que vous aviez saisi est intact.
- [ ] Créer une sauvegarde en Démonstration, passer à « Mon budget » et essayer de la restaurer : refus expliqué.

### B6. Confort de lecture
- [ ] Réglages > Taille du texte > « Très grande » : tout reste lisible, rien ne déborde de l'écran.
- [ ] Thème « Sombre » puis « Clair » : textes lisibles ; le choix est conservé après fermeture.
- [ ] Pour chaque message : le texte est clair, court, sans jargon. **Notez tout texte que vous voudriez reformuler.**

### B7. Mise à jour de l'application (à refaire lors d'une prochaine publication)
- [ ] Après une nouvelle publication, rouvrir l'application : un bandeau « Une nouvelle version de KOMBIEN est prête » propose « Mettre à jour ».
      Vos données sont inchangées après la mise à jour.

### B8. Vérification du dépôt
- [ ] Dans le dépôt GitHub, aucun fichier personnel (relevé, photo de ticket, sauvegarde `.kombien`) : le contrôle automatique « Contrôler l'absence de données personnelles » est vert.
- [ ] Le dépôt est public, l'adresse `https://github.com/KMB-Studio/budget-app` ne contient aucune donnée financière personnelle.

## C. Ce que les tests automatiques ont vérifié

**Tests unitaires (81)** : chiffrement (bon / mauvais mot de passe, fichier modifié, en-tête modifié, accents), lecture du fichier (versions trop récentes,
paramètres suspects, fichiers invalides), sérialisation sans perte (dates, données binaires), sauvegarde puis restauration de bout en bout,
restauration « tout ou rien », annulation, espaces isolés, préférences, migrations, droits d'accès (rien de verrouillé), contrôle des données personnelles,
liste des licences, contrastes des couleurs (norme WCAG AA), volume (20 000 lignes et 2 Mo de données binaires).

**Tests dans un vrai navigateur (Chromium : 19 scénarios, joués sur ordinateur puis sur téléphone Pixel 7, soit 38 exécutions)** : accueil en français sans erreur, manifeste et icônes valides,
fonctionnement **sans connexion**, aucun débordement à 360 px de large, étiquettes des champs, espaces et bandeaux, thème et taille du texte mémorisés,
page Licences, invitation d'installation (iPhone simulé et bouton Android/ordinateur simulé), création / restauration / annulation d'une sauvegarde,
refus d'un mauvais mot de passe, d'un fichier invalide, d'un fichier d'un autre espace et d'un fichier modifié, et le **cycle complet de mise à jour** (nouvelle version détectée, proposée sans être imposée, appliquée après accord, données conservées).

## D. Ce qui n'a PAS pu être testé (limites)

- Un **vrai iPhone** (Safari, installation sur l'écran d'accueil, feuille de partage, sélection d'un fichier `.kombien` dans Fichiers, comportement dans l'UE) : section B3.
- Un **vrai Android** et l'invitation d'installation officielle de Chrome : section B2 (l'événement a seulement été simulé).
- La **mise à jour réelle** sur GitHub Pages et sur iPhone : section B7 (le cycle est testé dans Chromium avec un serveur de test, pas sur Safari).
- La **publication sur GitHub Pages** elle-même : elle ne peut se vérifier qu'après les actions A1 à A6.
