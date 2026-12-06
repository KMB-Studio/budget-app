# Étape 1.2B, lot B0 — Fiche d'essais simple (version 0.1.3)

Cette fiche est destinée au propriétaire. Seul le lot **B0** est livré : **pas** de double-clic sur ordinateur (B1), **pas** de « Partager → KOMBIEN » sur Android (B2).
Mot de passe de test conseillé : `essai-kombien-2026`. Servez-vous d'abord de l'espace **« Test »**.

## A. GitHub
- [ ] **A1.** Relire la pull request « Étape 1.2B, lot B0 » : le contrôle « Contrôles, tests et construction » doit être **vert**.
- [ ] **A2.** Fusionner vous-même (Claude ne fusionne jamais). Attendre 2 à 3 minutes, ouvrir l'application, « Mettre à jour » si le bandeau apparaît, puis vérifier **« Version 0.1.3 »** en bas de l'Accueil.

## B. Essais sur le téléphone Android (le plus important)
- [ ] **B1. Transférer sans fausse promesse.** Sauvegarde > « Transférer mes données » > mot de passe > « Créer le fichier ». On doit voir **directement le bouton « Télécharger le fichier »** et les **trois étapes** (télécharger, envoyer à la main, récupérer). **Plus de bouton « Envoyer le fichier »**, plus de texte annonçant une feuille de partage.
- [ ] **B2.** Un clic sur « Télécharger le fichier » : le fichier `KOMBIEN-…` (ou `TEST-…`) est dans « Téléchargements ». Envoyez-le par WhatsApp à la main comme avant : cela doit marcher.
- [ ] **B3. Sélecteur de fichiers (à préserver).** « Récupérer mes données » > « Choisir un fichier de sauvegarde » : le téléphone propose directement les documents, comme dans la 0.1.2. Notez la **durée de lecture** dans les informations de dépannage (référence : **60 à 102 ms**) et tout blocage.
- [ ] **B4. Informations de dépannage** (Réglages > À propos) > « Afficher les informations » :
  - « Feuille de partage : **annoncée possible… (ce n'est pas une garantie)** » (et non plus « accepté ») ;
  - « Dernier partage réel : aucun essai enregistré » (ou le dernier résultat) ;
  - « Ouverture d'un fichier par double-clic : **non prise en charge sur cet appareil** » (sur Android).
- [ ] **B5. Essai du partage (mesure, pas un transfert).** Touchez **« Essayer le partage d'un fichier texte »** : la feuille de partage d'Android doit s'ouvrir avec un petit fichier `essai-kombien.txt`. **Fermez-la** (ou choisissez une application pour voir) puis notez le message affiché et, après « Afficher les informations », la ligne « Dernier partage réel ».
  - **Si la feuille s'ouvre** : cela confirme que Chrome accepte un type de fichier autorisé, donc que le refus du fichier `.kombien` vient de la **liste de types**, et non de l'activation du clic.
  - **Si le partage est refusé** (NotAllowedError) alors que ce fichier est un simple texte : notez-le, c'est une information importante pour la suite.
  - Si une feuille « Google / Google Wallet » apparaît, **copiez tout le texte** des informations de dépannage et transmettez-le.

## C. Essais sur ordinateur (Chrome ou Edge)
- [ ] **C1.** « Transférer mes données » : bouton **« Télécharger le fichier »** et trois étapes (comme sur le téléphone). Le fichier est téléchargé.
- [ ] **C2.** « Sauvegarder mes données » : la fenêtre « Enregistrer sous » s'ouvre toujours en **un clic** (rien n'a changé).
- [ ] **C3.** Informations de dépannage : « Ouverture d'un fichier par double-clic : **possible avec ce navigateur** » (le double-clic lui-même n'est pas encore actif : c'est le lot B1).
- [ ] **C4.** Essai du partage d'un fichier texte : notez le résultat (feuille de Windows ou refus).

## D. À ne pas oublier (appareils réels)
- [ ] Anciennes sauvegardes 0.1.0 et 0.1.1 : déjà réussies sur ordinateur (6 déc.) ; à refaire sur le téléphone si vous voulez.
- [ ] **Cinq essais consécutifs** par méthode : sauvegarde PC, sauvegarde Android, récupération Android, transfert PC → Android, transfert Android → PC (réussi / échoué / durée).
- [ ] Transfert par **e-mail** et par **clé USB** ; rappel à **15 jours** réels ; purge des copies temporaires à **30 jours** réels (au fil du temps).
- [ ] **iPhone : non testé.** Le partage y reste proposé (« Enregistrer dans Fichiers », « Envoyer le fichier ») ; rien n'est déclaré réussi sans essai.

## E. Ce que les tests automatiques ont vérifié
- Hors iPhone/iPad, « Transférer » choisit toujours le téléchargement, même si le navigateur annonce que le partage est possible ; sur iPhone/iPad (simulé), le partage reste proposé avec repli sur le téléchargement.
- Le fichier de sauvegarde garde son type et son extension ; l'essai technique n'emploie qu'un petit fichier texte sans donnée et ne modifie ni les données ni la dernière sauvegarde.
- Libellés de dépannage et mémorisation du dernier partage (sans donnée personnelle).
- Fichier **produit par le vrai code 0.1.1** restauré par la version actuelle ; mauvais mot de passe refusé.
- Sélecteur de fichiers : aucun filtre de types, étiquette, bouton, message de lecture, refus clair d'un fichier invalide.
- Les vraies feuilles de partage, WhatsApp et le sélecteur réel d'Android **ne sont pas testables ici** : seuls vos essais le prouvent.
