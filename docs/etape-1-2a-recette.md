# Étape 1.2A — Fiche d'essais simple (version 0.1.2)

Cette fiche est destinée au propriétaire. Elle dit **ce que vous avez à faire** (A), **les essais sur ordinateur** (B), **les essais sur téléphone Android** (C),
**le transfert entre appareils** (D), **les essais à ne pas oublier** (E), **ce que les tests automatiques ont déjà vérifié** (F) et **les limites connues** (G).
Cochez au fur et à mesure. En cas de souci, notez **ce que vous avez touché, ce que vous attendiez, ce qui s'est passé** et, si possible,
copiez le texte de Réglages > À propos > « Informations de dépannage » (il ne contient aucune donnée personnelle).

Mot de passe de test conseillé : `essai-kombien-2026` (c'est un essai : n'utilisez pas votre vrai mot de passe).
**Servez-vous d'abord de l'espace « Test »** (Réglages > Espaces de données > Test). Pour les rappels, il faut « Mon budget » :
changez d'abord son nom (Réglages > Nom affiché) en « Essai 1.2 », il n'y a rien d'autre à perdre dans cette version.

## A. Ce que vous avez à faire sur GitHub

- [ ] **A1. Relire la pull request « Étape 1.2A »** et vérifier que le contrôle « Contrôles, tests et construction » est **vert**.
- [ ] **A2. Fusionner vous-même** la pull request (bouton « Merge pull request »). Claude ne fusionne jamais.
- [ ] **A3. Attendre 2 à 3 minutes** : l'onglet « Actions » montre « Publication du site ». Puis ouvrir <https://kmb-studio.github.io/budget-app/>.
- [ ] **A4.** Un bandeau « Une nouvelle version de KOMBIEN est prête » peut apparaître : cliquez sur « Mettre à jour ».
      Tout en bas de l'**Accueil**, vérifiez : **« Version 0.1.2 »**.

## B. Essais sur ordinateur (Chrome ou Edge)

### B1. Sauvegarder mes données
- [ ] Page **Sauvegarde** : trois grandes actions : **Sauvegarder / Transférer / Récupérer mes données**.
- [ ] « Sauvegarder mes données » : choisissez un mot de passe (deux fois) puis **« Créer le fichier »**. Le bouton **« Choisir où l'enregistrer »** apparaît.
- [ ] **Un seul clic** sur ce bouton ouvre la fenêtre « Enregistrer sous » de l'ordinateur. *(C'est le point qui posait problème en 0.1.1 : notez si le premier clic suffit.)*
- [ ] Le nom proposé ressemble à **`KOMBIEN-06-12-26-14h30.kombien`** (jour-mois-année sur 2 chiffres, heure et minutes). Dans l'espace Test : `TEST-…`, dans la démonstration : `DEMO-…`.
- [ ] Après avoir choisi un dossier : **« Enregistré sous « … », dans le dossier que vous avez choisi. »** Ouvrez ce dossier : le fichier y est.
- [ ] Refaites l'essai en **fermant la fenêtre sans rien choisir** : le message dit **« Rien n'a été enregistré »**, et l'Accueil **ne dit pas** « Dernière sauvegarde ».
- [ ] **« Ma dernière sauvegarde »** (page Sauvegarde) affiche la date, le nom du fichier et où il se trouve.

### B2. Récupérer mes données
- [ ] « Récupérer mes données » > **« Choisir un fichier de sauvegarde »** > choisissez le fichier créé.
- [ ] Pendant la lecture, un message **« Lecture du fichier… »** s'affiche (plus de silence).
- [ ] Entrez le mot de passe, puis **« Vérifier la sauvegarde »** : « Mot de passe correct » et le contenu s'affichent, **rien n'est encore remplacé**.
- [ ] **Renommez le fichier** (par exemple « mon essai.kombien ») : il se restaure **quand même**.
- [ ] Choisissez un fichier **plus ancien** que votre dernière sauvegarde : un **avertissement** le dit avant tout remplacement.
- [ ] Après la restauration : **« Annuler la restauration »** n'apparaît **que s'il y a une copie temporaire** ; elle disparaît après annulation ou suppression.
- [ ] « Où est mon fichier ? » (dépliant) explique où chercher (Téléchargements, WhatsApp, e-mail, clé USB).

### B3. Accueil et réglages
- [ ] L'**Accueil** ne montre plus que **Bienvenue, Sauvegarde et Stockage** : plus de cartes « Installation » ni « Sans connexion ».
- [ ] Coupez le Wi-Fi : un petit repère **« Hors connexion · tout fonctionne »** apparaît en haut. Rallumez : il disparaît.
- [ ] Réglages > **Rappels de sauvegarde** : 7, 15 (conseillé), 30 jours, ou « Ne pas me rappeler ». Le choix est gardé après fermeture.
- [ ] Réglages > **À propos** : version, état d'installation, « fonctionne sans connexion », **Informations de dépannage** (bouton « Afficher les informations », « Copier le texte »).
- [ ] Réglages > « Mon budget » : le bouton s'appelle **« Effacer les données de « Mon budget »… »** ; il demande toujours le mot **SUPPRIMER** et dit que vos fichiers de sauvegarde ne sont pas touchés.

## C. Essais sur téléphone Android (vrai téléphone)

*Sur Android, la fenêtre « Enregistrer sous » n'existe pas : le fichier est téléchargé. C'est normal et le texte le dit.*

- [ ] Ouvrez le site (ou l'application installée). Installez-la si ce n'est pas fait ; une fois installée, **l'invitation à installer ne doit plus apparaître** sur l'Accueil.
- [ ] Sauvegarde > « Sauvegarder mes données » > mot de passe > « Créer le fichier » > **« Télécharger le fichier »** (**un seul clic**).
- [ ] Le message dit que le téléchargement est lancé et **où le chercher** (application « Fichiers », dossier « Téléchargements »). Il **ne dit pas** « enregistré » (le navigateur ne le confirme pas).
- [ ] Ouvrez « Fichiers » : le fichier `KOMBIEN-…kombien` (ou `TEST-…`) est bien là. Notez son nom exact.
- [ ] Si rien ne s'est passé : bouton **« Réessayer le téléchargement »**. Notez si c'est nécessaire.
- [ ] « Récupérer mes données » > choisir le fichier. **Notez** : l'écran se fige-t-il ? Combien de temps ? Un message « Lecture du fichier… » s'affiche-t-il ?
- [ ] Si l'application a redémarré pendant le choix du fichier, un message **« KOMBIEN a redémarré pendant le choix du fichier. Choisissez-le de nouveau. »** doit l'expliquer.
- [ ] Réglages > À propos > Informations de dépannage > **copiez le texte** et gardez-le : il aide à comprendre les lenteurs (durées mesurées).

## D. Transférer mes données d'un appareil à l'autre

**À ne pas considérer comme validé tant que vous ne l'avez pas essayé vous-même.**

- [ ] **PC → Android par WhatsApp** : sur le PC, « Transférer mes données », mot de passe, fichier téléchargé ; envoyez-le par WhatsApp (trombone > Document).
      Sur le téléphone, touchez le fichier dans WhatsApp, enregistrez-le, puis « Récupérer mes données » et retrouvez-le (voir « Où est mon fichier ? »).
      **Le mot de passe est donné à part**, jamais dans le même message.
- [ ] **PC → Android par e-mail** ou **clé USB** : même chose.
- [ ] **Android → PC** : même chose en sens inverse.
- [ ] Après un transfert, l'Accueil **ne dit pas** « sauvegarde faite » : transférer n'est pas sauvegarder.
- [ ] Notez ce qui a été **difficile** ou **pas clair**, et le temps nécessaire.

## E. À ne pas oublier

- [ ] **Anciennes sauvegardes** : restaurez un fichier créé avec la version 0.1.1 ou 0.1.0 (ex. `budget-reel-2026-12-05.kombien`) : il doit se restaurer comme avant.
- [ ] **Rappels** (dans « Mon budget », avec un nom changé et au moins une sauvegarde faite) : pour voir un rappel sans attendre, choisissez « Tous les 7 jours » et notez si l'Accueil propose
      « Il est temps de sauvegarder » le moment venu ; **« Me le rappeler demain »** le masque, **« Sauvegarder maintenant »** ouvre l'action. *(Essai long : à faire au fil des jours.)*
- [ ] **Espaces séparés** : dans « Démonstration » et « Test », **aucun rappel** n'est affiché.
- [ ] **iPhone / iPad : non testé** (aucun appareil). Si vous en avez un : « Sauvegarder mes données » doit proposer **« Enregistrer dans Fichiers »** ; l'invitation à installer reste visible tant que l'application n'est pas installée.
      **Ne rien déclarer réussi sans essai.**

## F. Ce que les tests automatiques ont déjà vérifié

- Noms de fichiers (Mon budget / Test / Démonstration, date française, heure locale), restauration d'un fichier renommé, fichiers des versions 0.1.0 et 0.1.1.
- Choix du chemin d'enregistrement (fenêtre, partage, téléchargement) et repli en cas de refus ; annulation sans effet ; messages exacts.
- Trois actions guidées, transfert qui **ne compte pas** comme sauvegarde, rappels (7, 15, 30 jours, désactivés, reportés, horloge douteuse, démonstration et test).
- Accueil épuré, repère hors connexion, application installée sans invitation, invitation iPhone toujours visible et retrouvable dans Réglages.
- Suppressions et protections (mot SUPPRIMER, copies temporaires, fichiers exportés jamais touchés), informations de dépannage sans donnée personnelle.
- Accessibilité automatique (axe-core, thèmes clair et sombre), absence de débordement, fonctionnement hors connexion.

## G. Limites connues

- **Ce qui ne peut pas être testé automatiquement** : la vraie fenêtre « Enregistrer sous », la vraie feuille de partage, WhatsApp, le dossier réel des fichiers téléchargés, Android et iPhone réels.
  Les tests simulent ces fenêtres ; **seuls vos essais prouvent** que cela marche sur vos appareils.
- **Causes non conclues** : le blocage Android au choix d'un fichier et le premier clic sans effet sur PC n'ont pas de cause démontrée. La 0.1.2 les contourne et mesure ; vos essais diront si c'est suffisant.
- **Partage sur Android** : Chrome n'accepte pas le partage direct d'un fichier `.kombien` (liste de types fermée) ; le téléchargement puis l'envoi à la main restent le chemin. L'ouverture directe d'un fichier reçu est prévue en **1.2B**, **non commencée**.
- **Rappels** : seulement quand l'application est ouverte (aucune notification possible sans serveur).
- **Installation** : si le navigateur ne permet pas de savoir si l'application est installée, l'invitation n'est **pas** masquée par prudence.
- **Prise en compte de la mise à jour du manifeste** sur une application déjà installée : jusqu'à 24 h sur Android, à la fermeture des fenêtres sur ordinateur. Sauvegardez avant toute réinstallation.
