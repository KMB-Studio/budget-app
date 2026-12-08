# Version 0.1.6 — Fiche d'essais simple (retrait du lot B2, sans régression)

Cette fiche est destinée au propriétaire. Le lot B2 (« Partager → KOMBIEN » sur Android) est **abandonné et retiré**. Rien d'autre ne change : récupération manuelle, double-clic ordinateur (B1), corrections de la 0.1.5.
Mot de passe de test conseillé : `essai-kombien-2026`. Servez-vous d'abord de l'espace **« Test »**.

## A. Mise à jour
- [ ] **A1.** **Sauvegardez** « Mon budget » avant de mettre à jour (règle habituelle). Aucune réinstallation n'est nécessaire.
- [ ] **A2.** Relire la pull request (contrôle « Contrôles, tests et construction » vert) et fusionner vous-même (Claude ne fusionne jamais). Attendre 2 à 3 minutes, « Mettre à jour » si le bandeau apparaît, puis vérifier **« Version 0.1.6 »** en bas de l'Accueil.

## B. Vérifier qu'il n'y a pas de régression (quelques minutes)
- [ ] **B1. Android :** « Récupérer mes données » > « Choisir un fichier de sauvegarde » : sélecteur **identique** (référence **60 à 102 ms**), restauration complète avec mot de passe et confirmation.
- [ ] **B2. Android :** Réglages > À propos > Informations de dépannage : **plus de ligne « Réception par « Partager » »** ; l'aide « Où est mon fichier ? » ne parle plus de « Partager ».
- [ ] **B3. Ordinateur :** double-clic sur un fichier `.kombien` : ouverture directe, mot de passe, confirmation (comme en 0.1.4).
- [ ] **B4. Ordinateur :** deux fichiers ouverts ensemble : un seul traité, **avec l'avertissement** (correction de la 0.1.5, à confirmer si pas encore essayée).
- [ ] **B5.** Un fichier invalide : message « son contenu est invalide, abîmé ou modifié », rien de remplacé.
- [ ] **B6.** Sauvegarde et transfert (téléchargement guidé) inchangés.
- [ ] **B7.** Au bout de quelques jours, KOMBIEN **disparaît** du menu « Partager » d'Android (si elle y était apparue) : Android met à jour l'installation à son rythme. Sans importance si ce n'est pas encore le cas.

## C. Essais REPORTÉS à conserver (appareils réels, non faits)
- [ ] Anciennes sauvegardes (0.1.0 et 0.1.1) ouvertes **par double-clic** (compatibilité manuelle déjà validée).
- [ ] **Mesure précise du délai** d'ouverture par double-clic (5 essais, chronomètre).
- [ ] **Simple onglet** (application non installée) : le double-clic n'est pas disponible, « Choisir un fichier » reste la méthode.
- [ ] Lecture du **journal de dépannage** après une ouverture groupée de deux fichiers (lignes « lancement n° … »).
- [ ] **Cinq essais consécutifs** par méthode : sauvegarde PC, sauvegarde Android, récupération Android, transfert PC → Android, transfert Android → PC.
- [ ] **Transfert PC → Android : à valider par vous.**
- [ ] Transfert par **e-mail** et par **clé USB** ; rappel à **15 jours** réels ; purge des copies temporaires à **30 jours** réels.
- [ ] Essai du partage d'un fichier **texte** (B5 de la 0.1.3) si pas encore noté dans le dossier.
- [ ] **iPhone : non testé** ; rien n'y est déclaré réussi.

## D. Ce que les tests automatiques ont vérifié (et leurs limites)
- Le manifeste ne déclare plus de cible de partage ; `file_handlers`, la portée et l'installation sont inchangés ; aucun cache de partage n'est créé ; le sélecteur de fichiers n'a toujours aucun filtre de types ; plus d'aide ni de ligne de dépannage « Partager ».
- Les corrections de la 0.1.5 (avertissement avec deux lancements, message d'un fichier invalide) et tous les essais précédents (B0, B1, sauvegardes, restauration, compatibilité des anciens fichiers) passent toujours.
- **Non prouvé par les tests** : le comportement réel de votre Samsung et de Windows ; seuls vos essais le prouvent.
