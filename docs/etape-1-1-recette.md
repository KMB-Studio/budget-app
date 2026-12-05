# Étape 1.1 — Fiche d'essais simple (version 0.1.1)

Cette fiche est destinée au propriétaire. Elle dit **ce que vous avez à faire** (A), **les essais à faire sur vos appareils** (B),
**ce qui reste en attente** (C), **ce que les tests automatiques ont déjà vérifié** (D) et **les limites connues** (E). Cochez au fur et à mesure.

Mot de passe de test conseillé : `essai-kombien-2026` (c'est un essai : n'utilisez pas votre vrai mot de passe).
Pour tous les essais, **servez-vous d'abord de l'espace « Test »** (Réglages > Espaces de données > Test) : vous ne risquez rien pour « Mon budget ».

## A. Ce que vous avez à faire sur GitHub

- [ ] **A1. Relire la pull request « Étape 1.1 »** et vérifier que le contrôle « Contrôles, tests et construction » est **vert**.
- [ ] **A2. (Recommandé) Rendre ce contrôle obligatoire** : Réglages du dépôt > Rules > Rulesets > règle sur `main` > « Require status checks to pass »
      > ajouter « Contrôles, tests et construction ».
- [ ] **A3. Activer le signalement privé des failles** (une seule fois) : Réglages du dépôt > Code security > « Private vulnerability reporting » > Enable.
      Le fichier `SECURITY.md` s'y réfère.
- [ ] **A4. Fusionner vous-même** la pull request (bouton « Merge pull request »). Claude ne fusionne jamais.
- [ ] **A5. Attendre 2 à 3 minutes** : l'onglet « Actions » montre « Publication du site ». Puis ouvrir
      <https://kmb-studio.github.io/budget-app/>.
- [ ] **A6. Dependabot** : après la fusion, il peut proposer des mises à jour (une pull request par semaine au maximum, 3 en même temps).
      **Il ne fusionne rien.** Vous pouvez ignorer ou fermer ces propositions : rien ne se passe sans votre accord.

## B. Essais sur vos appareils (ordinateur et Android)

Après la publication, ouvrez l'application. Un bandeau « Une nouvelle version de KOMBIEN est prête » peut apparaître : cliquez sur « Mettre à jour ».
Tout en bas de « Réglages », vérifiez : **« KOMBIEN version 0.1.1 »**.

### B1. Nom, slogan et mode sombre
- [ ] Sur l'**Accueil**, sous le titre, le slogan **« Ton argent. Enfin clair. »** est affiché.
- [ ] Réglages > Thème > **Sombre** : le fond est un gris très sombre (pas du noir pur), les cartes sont un peu plus claires, le texte est blanc et lisible.
- [ ] Revenez à « Clair » : tout reste lisible. Le choix est conservé si vous fermez puis rouvrez l'application.
- [ ] Notez tout texte que vous voudriez reformuler.

### B2. Mot de passe de sauvegarde
- [ ] Sauvegarde > « Créer une sauvegarde » : tapez `abc` → le mot **« trop court »** s'affiche (avec un symbole, pas seulement une couleur).
- [ ] Tapez `abcdefgh` → **« faible »**. Tapez `essai-kombien-2026` → un niveau plus élevé. Le bouton n'est **jamais bloqué** dès 8 caractères.
- [ ] Le message dit de **ne jamais joindre le mot de passe au fichier**.

### B3. Les deux sortes de copies
- [ ] La page Sauvegarde explique **« Deux choses différentes »** : *Mes sauvegardes* (vos fichiers) et *Copie de sécurité temporaire* (interne, supprimée toute seule).
- [ ] Créez une sauvegarde (espace Test), enregistrez le fichier. Puis changez le nom de l'espace (Réglages) et **restaurez** le fichier.
- [ ] Une carte **« Copie de sécurité temporaire »** apparaît, avec sa date et la date de **suppression automatique** (30 jours plus tard).
- [ ] « Annuler la restauration » ramène l'ancien nom. Ou bien « Supprimer cette copie » (avec confirmation) la fait disparaître.
- [ ] **Votre fichier de sauvegarde est toujours là** dans Fichiers / Téléchargements : l'application n'y touche jamais.

### B4. Effacer un espace (Démonstration ou Test)
- [ ] Réglages > espace **Test** : saisissez un nom, créez une sauvegarde puis faites une restauration (pour avoir une copie temporaire).
- [ ] « Effacer les données de cet espace » > « Oui, tout effacer » : le nom revient à sa valeur d'origine, la copie temporaire a disparu,
      « dernière sauvegarde » est vide.
- [ ] Passez dans **Démonstration** et dans **Mon budget** : **rien n'a changé** (les autres espaces ne sont jamais touchés).

### B5. Supprimer toutes mes données (Mon budget)
*À faire sans risque : changez d'abord le nom de « Mon budget » en « Essai 1.1 », rien d'autre n'existe encore dans cette version.*
- [ ] Réglages > espace « Mon budget » : la carte **« Supprimer toutes mes données »** est là (et non le simple bouton d'effacement).
- [ ] Le bouton ouvre un avertissement : cela efface aussi **la copie de sécurité temporaire**, mais **pas vos fichiers de sauvegarde**. Une sauvegarde est conseillée.
- [ ] Le bouton de confirmation **reste inactif** tant que vous n'avez pas écrit le mot **SUPPRIMER**. « Ne rien supprimer » annule tout.
- [ ] Après confirmation : le nom d'origine revient. Vos fichiers `.kombien` sont **toujours présents**. Les espaces Démonstration et Test sont **intacts**.

### B6. Anciennes sauvegardes (essai très utile)
- [ ] Si vous avez gardé un fichier `.kombien` créé **avant** cette version (vos essais de l'étape 1), restaurez-le dans l'espace correspondant :
      il doit se restaurer comme avant, avec son ancien nom d'espace. **Aucune perte.**

### B7. Un autre appareil
- [ ] Créez une sauvegarde sur l'ordinateur, copiez-la sur le téléphone (messagerie, câble, partage…), restaurez-la sur le téléphone avec le mot de passe :
      le nom d'espace est identique. Un mauvais mot de passe est refusé, sans rien modifier.

### B8. Mise à jour sans perte
- [ ] Avant la mise à jour, notez le nom de votre espace « Mon budget » sur le téléphone. Après la mise à jour vers 0.1.1, **le nom est conservé**.

### B9. Purge après une longue fermeture (facultatif, pour les curieux)
Le test automatique simule 31 jours de fermeture (voir D). Un essai à la main demande de **changer la date de l'appareil**, ce qui peut perturber d'autres applications :
**ne le faites que si vous êtes à l'aise**, et remettez la date automatique ensuite.
- [ ] Créez une copie temporaire (B3), fermez l'application, avancez la date de l'appareil de 31 jours, rouvrez : la copie a disparu, le fichier enregistré est intact.

## C. En attente : iPhone

**Aucun iPhone n'est disponible : les essais sur iPhone ne sont PAS faits et ne sont PAS déclarés réussis.** Quand un iPhone sera disponible, reprendre
la section B3 de `etape-1-recette.md` (installation, hors ligne, enregistrement et choix d'un fichier `.kombien` dans Fichiers, Union européenne), puis les essais B1 à B8 ci-dessus.

## D. Ce que les tests automatiques ont vérifié

**Tests unitaires (127)**, dont, pour l'étape 1.1 :
identité unique (nom, slogan, couleurs) · palette sombre (contrastes WCAG AA) · robustesse du mot de passe · copies temporaires (date de suppression, purge à 30 jours,
copie datée du futur conservée, date illisible purgée, **jamais** un autre espace, **jamais** un fichier exporté, rien pendant une opération en cours) ·
effacement d'un espace (données, copie, préférences propres ; **autres espaces intacts**) · suppression volontaire (mot exact exigé) ·
migration (diagnostic, **copie avant**, tout ou rien, retour en arrière, refus de données plus récentes) · **une vraie sauvegarde de la version 0.1.0 reste restaurable**.

**Tests dans un vrai navigateur (Chromium, ordinateur puis téléphone Pixel 7 : 80 exécutions)**, dont, pour l'étape 1.1 :
slogan et nom · mode sombre aux couleurs du cahier · réinitialisation du mode Test (y compris la date de dernière sauvegarde) · suppression volontaire de « Mon budget »
(demande de sauvegarde, mot SUPPRIMER, copie effacée, autres espaces et fichier de sauvegarde intacts) · copies visibles et supprimables ·
**purge au retour après 31 jours de fermeture simulée** (rechargement) et **purge à l'application déjà ouverte** (sans rechargement) · indicateur de mot de passe ·
**un appareil vierge restaure un fichier venu d'un autre appareil** · refus de données plus récentes que l'application, sans rien modifier ·
**contrôle d'accessibilité automatique axe-core** (Accueil, Sauvegarde, Réglages, en clair et en sombre, et écrans ouverts : aucune anomalie).

**Autres contrôles** : `npm audit` des composants livrés = 0 alerte · contrôle « aucune donnée personnelle » = OK · construction = OK.

## E. Limites connues (à lire)

- **iPhone / Safari : non vérifié** (voir C).
- **L'écran de mise à jour des données** (« Vos données doivent être mises à jour ») et le bouton « Revenir aux données d'avant la mise à jour » **ne peuvent pas être vus
  dans un vrai navigateur pour l'instant** : il n'existe encore qu'une seule version de la structure des données, donc aucune vraie migration. Ils sont prouvés par des tests unitaires
  avec une fausse migration, et le refus de données trop récentes est testé dans le navigateur. Ils seront exercés pour de vrai dès l'étape 3.
- **Une seule copie temporaire par espace** : la plus récente remplace la précédente (une copie faite avant une migration remplace celle d'une restauration en attente d'annulation).
- **Horloge de l'appareil** : si la date de l'appareil est fausse (dans le futur), la purge peut être retardée ; une copie datée du futur n'est pas supprimée.
- **La purge a lieu quand l'application est ouverte ou revient au premier plan** (aucune tâche de fond n'existe sur le Web). Une copie peut donc rester présente tant que vous n'ouvrez pas l'application.
- **Le délai de 30 jours est provisoire.**
- **Le contrôle d'alerte du mot de passe est une indication** (méthode simple, pas une garantie).
- **Protection contre deux onglets** : le blocage pendant une opération est propre à chaque fenêtre.
- **Alertes `npm audit` des outils de construction** (4, gravité modérée) : elles ne sont pas livrées dans l'application et n'ont pas de correctif compatible aujourd'hui.
