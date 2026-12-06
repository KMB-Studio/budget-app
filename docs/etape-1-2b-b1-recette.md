# Étape 1.2B, lot B1 — Fiche d'essais simple (version 0.1.4)

Cette fiche est destinée au propriétaire. Seul le lot **B1** (ouverture directe d'un fichier `.kombien` par **double-clic sur ordinateur**) est livré : **pas** de « Partager → KOMBIEN » sur Android (B2), **pas** d'étape 2.
Mot de passe de test conseillé : `essai-kombien-2026`. Servez-vous d'abord de l'espace **« Test »**. Fichiers d'essai authentiques (0.1.0 et 0.1.1) : dossier `fichiers-essai/` du projet.

## A. Avant de commencer (sécurité)
- [ ] **A1.** **Faites une sauvegarde** de votre espace « Mon budget » (« Sauvegarder mes données »). Ne réinstallez jamais l'application sans sauvegarde.
- [ ] **A2.** Relire la pull request « Étape 1.2B, lot B1 » : le contrôle « Contrôles, tests et construction » doit être **vert**. Fusionner vous-même (Claude ne fusionne jamais).
- [ ] **A3.** Attendre 2 à 3 minutes, ouvrir l'application, « Mettre à jour » si le bandeau apparaît, puis vérifier **« Version 0.1.4 »** en bas de l'Accueil.

## B. Mise en place sur ordinateur (Chrome ou Edge, application installée)
- [ ] **B1.** L'application doit être **installée** (icône dans le menu Démarrer / barre des tâches), pas seulement ouverte dans un onglet.
- [ ] **B2.** **Fermez toutes les fenêtres** de l'application, puis rouvrez-la : le navigateur applique ainsi la nouvelle déclaration d'association de fichiers (peut prendre un moment).
- [ ] **B3.** Réglages > À propos > Informations de dépannage : « Ouverture d'un fichier par double-clic : **possible avec ce navigateur** ».

## C. Double-clic réel (le plus important)
- [ ] **C1.** Double-cliquez sur un fichier `.kombien` (ex. une sauvegarde faite en A1 ou un fichier d'essai). **Première fois** : le navigateur ou Windows peut demander une autorisation ou « Ouvrir avec » > choisir l'application ; **notez ce qui s'affiche**.
- [ ] **C2.** L'application s'ouvre directement sur **« Récupérer mes données »** avec le bandeau « Ce fichier a été ouvert depuis votre ordinateur. Rien n'est remplacé sans votre mot de passe et votre confirmation. ».
- [ ] **C3.** **Rien n'est restauré tout seul.** Contrôlez : aperçu du contenu, demande du **mot de passe**, vérification, puis **confirmation explicite**. Annulez à la fin : vos données doivent être inchangées.
- [ ] **C4.** Mauvais mot de passe : message clair, rien n'est remplacé.
- [ ] **C5.** Double-cliquez sur un fichier **qui n'est pas une sauvegarde** renommé en `.kombien` : message de refus clair, aucune donnée touchée.
- [ ] **C6.** Sélectionnez **deux** fichiers `.kombien` > clic droit > Ouvrir : un message indique qu'un seul est traité (le premier).
- [ ] **C7.** Ouvrez un fichier alors que l'application est **déjà ouverte** (autre page) : elle passe à « Récupérer mes données » sans perdre ce que vous faisiez ailleurs de façon inattendue ; notez le comportement.
- [ ] **C8.** **Hors connexion** (coupez le réseau) : le double-clic fonctionne de la même façon.
- [ ] **C9.** Anciens fichiers : fichiers authentiques **0.1.0** et **0.1.1** ouverts par double-clic, puis restaurés avec leur mot de passe.
- [ ] **C10.** Notez la **durée** entre le double-clic et l'écran « Récupérer mes données ».

## D. Ce qui ne doit PAS changer
- [ ] **D1. Android** : le sélecteur de fichiers est identique à la 0.1.3 (durée de lecture de référence **60 à 102 ms**) ; il n'y a **pas** de double-clic sur Android (ce sera B2, non commencé).
- [ ] **D2.** « Sauvegarder mes données » : « Enregistrer sous » s'ouvre en un clic ; « Transférer » reste un téléchargement guidé.
- [ ] **D3.** Choisir un fichier à la main avec le bouton fonctionne comme avant, sur ordinateur et sur téléphone.
- [ ] **D4.** Dans un **simple onglet** (application non installée), le double-clic n'est pas disponible : le bouton « Choisir un fichier » reste la méthode.

## E. À ne pas oublier (appareils réels, hors B1)
- [ ] **Cinq essais consécutifs** par méthode : sauvegarde PC, sauvegarde Android, récupération Android, transfert PC → Android, transfert Android → PC (réussi / échoué / durée). Le transfert PC → Android n'est **pas validé** tant que vous ne l'avez pas essayé.
- [ ] Transfert par e-mail et clé USB ; rappel à 15 jours réels ; purge à 30 jours réels (au fil du temps).
- [ ] **iPhone : non testé** ; rien n'y est déclaré réussi.

## F. Ce que les tests automatiques ont vérifié (et leurs limites)
- Un faux `launchQueue` (simulé dans Chrome sous Linux) remet un fichier : l'application ouvre « Récupérer mes données », prend le fichier **une seule fois**, **ne restaure rien** sans mot de passe et confirmation ; mauvais mot de passe, fichier invalide, fichier illisible, plusieurs fichiers et lancement sans fichier sont traités.
- Le manifeste contient `file_handlers` pour `.kombien` ; le sélecteur de fichiers (sans filtre de types) et les protections existantes sont inchangés ; fichiers 0.1.1 authentiques toujours restaurables.
- **Non prouvé par les tests** : le vrai double-clic de Windows/macOS, l'invite d'autorisation du navigateur, l'application installée réelle, le comportement sur Android et iPhone. Seuls vos essais le prouvent.
