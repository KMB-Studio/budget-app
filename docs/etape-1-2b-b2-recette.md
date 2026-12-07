# Version 0.1.5 — Fiche d'essais simple (corrections du lot B1 et expérimentation B2)

Cette fiche est destinée au propriétaire. **B2 est une expérimentation** : si elle n'est pas assez fiable, nous l'abandonnons et la récupération manuelle (« Choisir un fichier de sauvegarde ») reste la méthode. **L'étape 2 n'est pas commencée.**
Mot de passe de test conseillé : `essai-kombien-2026`. Servez-vous d'abord de l'espace **« Test »**. Fichiers d'essai authentiques (0.1.0 et 0.1.1) : dossier `fichiers-essai/` du projet.

## A. Avant de commencer (sécurité)
- [ ] **A1.** **Sauvegardez** « Mon budget » avant toute mise à jour. **Ne réinstallez jamais l'application sans sauvegarde.**
- [ ] **A2.** Relire la pull request : le contrôle « Contrôles, tests et construction » doit être **vert**. Fusionner vous-même (Claude ne fusionne jamais).
- [ ] **A3.** Ouvrir l'application (2 à 3 minutes après la publication), appuyer sur **« Mettre à jour »** si le bandeau apparaît, puis vérifier **« Version 0.1.5 »**. Sans cette mise à jour, le service worker qui reçoit les partages n'est pas actif.
- [ ] **A4. Android : mise à jour de l'installation.** Le manifeste change (nouvelle cible de partage) : Android met à jour l'application installée (« WebAPK ») **à son rythme** (au lancement, au plus une fois par jour environ, téléphone en charge et sur Wi-Fi). **Notez** quand « KOMBIEN » apparaît (ou non) dans la feuille de partage. **Ne désinstallez pas** sans sauvegarde ; si rien n'apparaît après 24 à 48 h, dites-le-moi avant toute réinstallation.

## B. Les deux corrections (ordinateur)
- [ ] **B1. Deux fichiers ouverts ensemble.** Sélectionnez deux fichiers `.kombien` > Entrée (ou clic droit > Ouvrir). L'écran « Récupérer mes données » montre **un seul** fichier **avec l'avertissement** « Plusieurs fichiers ont été ouverts ensemble… ». Même si l'avertissement arrive une fraction de seconde après le fichier, c'est normal.
- [ ] **B2. Journal de dépannage** (Réglages > À propos > Informations de dépannage, juste après B1) : copiez les lignes « ouverture directe : lancement n° … ». Elles disent si Windows a lancé l'application **deux fois** (« lancement n° 2 … ms après le précédent ») ou **une seule fois avec deux fichiers**. **Si aucune ligne n° 2 n'apparaît et qu'aucun avertissement n'est affiché, le navigateur ne nous a livré qu'un seul fichier : l'application ne peut alors rien afficher (limite du navigateur).**
- [ ] **B3. Fichier invalide.** Ouvrez (double-clic ou « Choisir un fichier ») un fichier qui n'est pas une sauvegarde : le message doit dire que **le contenu est invalide, abîmé ou modifié**, que vos données n'ont pas été modifiées, et **ne plus demander** de choisir un fichier « .kombien ».

## C. B2 : « Partager → KOMBIEN » sur Android (le plus important)
Rappel : rien n'est restauré tout seul. Le fichier arrive à l'étape « mot de passe » (aperçu, mot de passe, vérification, confirmation).
- [ ] **C1. Depuis WhatsApp.** Recevez un fichier `.kombien` dans WhatsApp > touchez-le > **Partager** (ou « Transférer / Ouvrir avec ») > choisissez **KOMBIEN**. Notez : KOMBIEN apparaît-il dans la liste ? Combien de temps jusqu'à « Récupérer mes données » ?
- [ ] **C2. Depuis l'application « Fichiers »** (Téléchargements) : appui long sur le fichier > Partager > KOMBIEN.
- [ ] **C3. Depuis un e-mail** (pièce jointe) : Partager > KOMBIEN.
- [ ] **C4.** À l'arrivée : le bandeau « Ce fichier a été reçu par « Partager ». Rien n'est remplacé sans votre mot de passe et votre confirmation. », le nom du fichier, l'aperçu, **« Étape 2 sur 3 »**. Vos données sont **inchangées** à ce stade.
- [ ] **C5.** Mauvais mot de passe : message clair, rien de remplacé. Bon mot de passe : confirmation obligatoire ; testez aussi **l'annulation** de la restauration.
- [ ] **C6.** Partager une **photo ou un autre fichier** vers KOMBIEN (si l'application apparaît) : message « son contenu est invalide », rien de modifié.
- [ ] **C7.** Partager **deux fichiers à la fois** : un seul est traité, avec l'avertissement.
- [ ] **C8.** **Sans connexion Internet** (mode avion) : le partage fonctionne de la même façon.
- [ ] **C9.** KOMBIEN **déjà ouvert** (en arrière-plan) puis partage : le fichier arrive-t-il bien ? Notez le comportement.
- [ ] **C10. Fermeture avant lecture** : si possible, partagez puis fermez aussitôt l'application ; rouvrez : aucun fichier ne doit rester (le cache temporaire est vidé au démarrage).
- [ ] **C11. Fiabilité.** Refaites **cinq essais consécutifs** par origine (WhatsApp, Fichiers, e-mail) : réussi / échoué / durée. **Critère proposé : B2 est conservé seulement si les cinq essais réussissent, sans blocage, et sans réinstallation imposée ; sinon il est abandonné.** (À confirmer par vous.)
- [ ] **C12.** Informations de dépannage : la ligne « Réception par « Partager » » dit « prévue sur Android (essai en cours…) ». Après un partage, le journal contient « partage reçu : 1 fichier(s) · lu … ms après sa réception ». **Copiez ces lignes** (aucun nom de fichier ni donnée).
- [ ] **C13. En cas de problème** : notez ce qui s'affiche (page blanche, erreur du navigateur, « page introuvable ») et copiez le journal.

## D. Ce qui ne doit PAS changer
- [ ] **D1.** Android : « Choisir un fichier de sauvegarde » : le sélecteur est **identique** (durée de lecture de référence **60 à 102 ms**), aucun blocage.
- [ ] **D2.** Ordinateur : double-clic (B1) toujours fonctionnel ; « Enregistrer sous » et « Transférer » inchangés.
- [ ] **D3.** Sur ordinateur, l'aide « Partager » n'est **pas** affichée ; sur Android, l'aide dit « essai en cours ». (Sur Windows, KOMBIEN installée peut, selon la version, apparaître aussi dans la feuille de partage : notez-le si c'est le cas.)

## E. Essais REPORTÉS à conserver (appareils réels, non faits)
- [ ] **Anciens fichiers par double-clic** : fichiers authentiques 0.1.0 et 0.1.1 (dossier `fichiers-essai/`) ouverts par double-clic, puis restaurés avec leur mot de passe (la compatibilité manuelle est déjà validée).
- [ ] **Mesure précise du délai** du double-clic (de l'ouverture jusqu'à l'écran « Récupérer mes données »), avec un chronomètre, sur 5 essais.
- [ ] **Simple onglet** : le double-clic n'est pas disponible hors de l'application installée ; « Choisir un fichier » reste la méthode (à vérifier).
- [ ] **Cinq essais consécutifs** par méthode : sauvegarde PC, sauvegarde Android, récupération Android, transfert PC → Android, transfert Android → PC (réussi / échoué / durée). Le **transfert PC → Android n'est pas validé** tant que vous ne l'avez pas essayé.
- [ ] Transfert par **e-mail** et par **clé USB** ; rappel à **15 jours** réels ; purge des copies temporaires à **30 jours** réels.
- [ ] Essai du partage d'un fichier **texte** (B5 de la 0.1.3) si pas encore noté dans le dossier.
- [ ] **iPhone : non testé** ; rien n'y est déclaré réussi.

## F. Ce que les tests automatiques ont vérifié (et leurs limites)
- **Corrections** : deux lancements d'un fichier (cas supposé de Windows) donnent un seul fichier traité et l'avertissement, même si le second arrive après ; un lancement plus tardif (plus de 3 s) est une nouvelle ouverture ; le message d'un fichier invalide.
- **B2, dans un vrai navigateur** : un vrai formulaire multipart est envoyé au service worker : le fichier arrive à l'étape du mot de passe, **rien n'est remplacé avant la confirmation**, le cache temporaire est **vidé dès la lecture**, un rechargement ne rejoue pas le partage, un fichier oublié dans le cache est supprimé au démarrage, un partage sans fichier ou avec un mauvais fichier est refusé clairement, plusieurs fichiers = le premier avec avertissement, **sans connexion**, accessibilité, journal sans nom de fichier ni donnée. Le manifeste déclare la cible de partage dans la portée.
- **Non prouvé par les tests** : la vraie feuille de partage d'Android, le WebAPK installé (et sa mise à jour), WhatsApp, Gmail, « Fichiers », le vrai double-clic de Windows avec plusieurs fichiers, iPhone. **Seuls vos essais le prouvent.**
