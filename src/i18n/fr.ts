// Tous les textes visibles de l'application, en français simple, sans jargon financier.
// Les textes sont regroupés ici pour être relus et corrigés facilement.
// Le nom de l'application n'est jamais écrit en dur : il vient de src/config/identite.ts.

import { NOM_APPLICATION } from '../config/identite';

export const fr = {
  appNom: NOM_APPLICATION,
  lienEvitement: 'Aller au contenu',

  nav: {
    principale: 'Navigation principale',
    accueil: 'Accueil',
    sauvegarde: 'Sauvegarde',
    reglages: 'Réglages',
  },

  espace: {
    bandeauDemo: 'ESPACE DE DÉMONSTRATION',
    bandeauTest: 'ESPACE DE TEST',
    bandeauPrecision: 'Ce que vous faites ici n\'a aucun effet sur votre vrai budget.',
    revenirAuReel: 'Revenir à mon budget',
    nomParDefaut: 'Mon budget',
  },

  miseAJour: {
    disponible: `Une nouvelle version de ${NOM_APPLICATION} est prête.`,
    precision: 'Vos données ne changent pas. Appliquez la mise à jour quand cela vous convient.',
    bouton: 'Mettre à jour',
  },

  installation: {
    titre: `Installer ${NOM_APPLICATION} sur cet appareil`,
    explication: 'Installée, l\'application s\'ouvre comme une vraie application et protège mieux vos données.',
    boutonInstaller: 'Installer l\'application',
    plusTard: 'Plus tard',
    iosTitre: `Pour installer ${NOM_APPLICATION} sur iPhone ou iPad`,
    iosEtapes: [
      'Touchez le bouton Partager (le carré avec une flèche vers le haut), en bas ou en haut de l\'écran.',
      'Faites défiler le menu puis touchez « Sur l\'écran d\'accueil ».',
      `Touchez « Ajouter ». Ouvrez ensuite ${NOM_APPLICATION} depuis l'icône sur votre écran d'accueil.`,
    ],
    iosPourquoi:
      'Important sur iPhone : sans cette installation, Safari peut effacer les données d\'un site peu utilisé. Une application installée est mieux protégée.',
  },

  accueil: {
    titre: 'Accueil',
    bienvenueTitre: `Bienvenue dans ${NOM_APPLICATION}`,
    bienvenueTexte:
      'Le suivi de votre budget arrive aux prochaines étapes. Pour l\'instant, l\'application s\'installe, fonctionne sans connexion et sait sauvegarder vos données en toute sécurité.',
    etatTitre: 'Où en êtes-vous ?',
    statuts: {
      ok: 'OK',
      aFaire: 'À faire',
      info: 'Info',
    },
    sauvegarde: {
      titre: 'Sauvegarde',
      derniere: (date: string) => `Dernière sauvegarde : ${date}`,
      prochainRappel: (date: string) => `Prochain rappel : ${date}`,
      jamais: 'Vous n\'avez pas encore sauvegardé vos données.',
      du: (jours: number) => (jours <= 1 ? 'Il est temps de sauvegarder : cela fait 1 jour.' : `Il est temps de sauvegarder : cela fait ${jours} jours.`),
      boutonMaintenant: 'Sauvegarder maintenant',
      boutonPlusTard: 'Me le rappeler demain',
      reporte: 'Rappel reporté à demain.',
      desactive: 'Les rappels sont désactivés. Vous pouvez sauvegarder quand vous voulez.',
      rien: 'Il n\'y a rien à sauvegarder pour l\'instant.',
      sansObjet: (espace: string) => `Les rappels ne concernent que « ${espace} ».`,
      horloge: 'L\'heure de votre appareil semble décalée : le rappel est suspendu.',
    },
    stockage: {
      titre: 'Stockage sur cet appareil',
      durable: 'Vos données sont protégées contre l\'effacement automatique.',
      nonDurable: 'Le navigateur pourrait effacer vos données s\'il manque de place. Faites des sauvegardes.',
      inconnu: 'L\'état du stockage n\'est pas connu sur ce navigateur. Faites des sauvegardes.',
      utilise: (utilise: string, total: string) => `Place utilisée : ${utilise} sur ${total} disponibles.`,
      boutonProteger: 'Protéger mes données',
      protegeSucces: 'C\'est fait : vos données sont protégées.',
      protegeRefus: 'Le navigateur n\'a pas accepté pour le moment. Installer l\'application aide souvent.',
    },
    version: (version: string) => `Version ${version}`,
  },

  horsConnexion: {
    repere: 'Hors connexion',
    repereRassurant: 'Hors connexion · tout fonctionne',
    pret: `${NOM_APPLICATION} fonctionne même sans internet.`,
    enCours: 'La préparation du mode sans connexion est en cours. Elle se termine après la première ouverture.',
    nonDisponible: 'Le mode sans connexion n\'est pas disponible sur ce navigateur.',
  },

  sauvegarde: {
    titre: 'Sauvegarde',
    retour: '← Retour',
    etape: (n: number, total: number) => `Étape ${n} sur ${total}`,
    actions: {
      sauvegarder: { titre: 'Sauvegarder mes données', aide: 'Je garde une copie de sécurité de mes données.' },
      transferer: { titre: 'Transférer mes données', aide: 'Je les envoie vers un autre de mes appareils.' },
      recuperer: { titre: 'Récupérer mes données', aide: 'Je remets mes données à partir d\'un fichier.' },
    },
    deuxFamillesTitre: 'Mes copies et ce que ' + NOM_APPLICATION + ' peut supprimer',
    familleCopie: (jours: number) =>
      `Copie temporaire : une copie interne, sans mot de passe, faite avant une restauration ou une mise à jour. ${NOM_APPLICATION} peut la supprimer (elle disparaît toute seule après ${jours} jours).`,
    familleEspace:
      'Données d\'un espace : ce que vous avez saisi dans « Mon budget », « Démonstration » ou « Test ». Vous pouvez les effacer dans les Réglages, sans jamais toucher aux autres espaces.',
    familleSauvegardes:
      `Fichier de sauvegarde : le fichier « .kombien » que vous avez rangé. ${NOM_APPLICATION} ne le supprime, ne le modifie et ne le déplace jamais. Pour l'effacer, faites-le vous-même là où il se trouve (Fichiers, Téléchargements, WhatsApp, e-mail, clé USB).`,

    derniereTitre: 'Ma dernière sauvegarde',
    derniereDate: (date: string) => `Faite le ${date}`,
    derniereFichier: (nom: string) => `Fichier : ${nom}`,
    derniereLieu: {
      fenetre: 'Rangé dans le dossier que vous avez choisi.',
      partage: 'Envoyé par la feuille de partage (par exemple vers « Fichiers »).',
      telechargement: 'Téléchargé : cherchez-le dans le dossier « Téléchargements ».',
    },

    // Création d'un fichier (sauvegarder / transférer)
    etapeMotDePasse: 'Choisissez un mot de passe',
    introSauvegarder: 'Votre fichier sera protégé par un mot de passe. Notez-le : il sera demandé pour récupérer vos données.',
    introTransferer:
      'Votre fichier sera protégé par un mot de passe. Vous le donnerez séparément, jamais avec le fichier.',
    alerteMotDePasse:
      'Notez bien votre mot de passe. Si vous l\'oubliez, personne ne pourra rouvrir la sauvegarde, pas même nous.',
    rappelEnvoi:
      'Ne joignez jamais le mot de passe au fichier (même message, même e-mail). Si vous partagez le fichier, donnez le mot de passe par un autre moyen, ou gardez-le pour vous.',
    conseilPhrase:
      'Astuce : une phrase de quelques mots que vous retiendrez facilement est plus solide et plus simple à retenir qu\'un mot compliqué.',
    robustesse: 'Robustesse du mot de passe',
    niveauxRobustesse: {
      'trop-court': 'trop court',
      faible: 'faible',
      correct: 'correct',
      solide: 'solide',
    },
    symbolesRobustesse: { 'trop-court': '✕', faible: '!', correct: '✓', solide: '✓✓' },
    motDePasse: 'Mot de passe (8 caractères au minimum)',
    confirmation: 'Confirmez le mot de passe',
    afficher: 'Afficher les mots de passe',
    motsDePasseDifferents: 'Les deux mots de passe ne sont pas identiques.',
    boutonCreer: 'Créer le fichier',
    etapePreparation: `${NOM_APPLICATION} prépare votre fichier`,
    creationEnCours: 'Chiffrement en cours… Cela peut prendre quelques secondes.',
    etapeRanger: 'Rangez votre fichier',
    etapeEnvoyer: 'Envoyez votre fichier',
    pret: (nom: string) => `Votre fichier est prêt : ${nom}`,
    contient: (resume: string) => `Contenu : ${resume}`,
    boutons: {
      fenetre: 'Choisir où l\'enregistrer',
      telechargement: 'Télécharger le fichier',
      partageSauvegarde: 'Enregistrer dans Fichiers',
      partageEnvoi: 'Envoyer le fichier',
    },
    avantClic: {
      fenetre: 'Une fenêtre s\'ouvre : choisissez le dossier, puis validez.',
      telechargement: {
        android: 'Le fichier ira dans le dossier « Téléchargements » de votre téléphone (application « Fichiers »).',
        ios: 'Le fichier ira dans l\'application « Fichiers », dossier « Téléchargements ».',
        ordinateur: 'Le fichier ira dans le dossier « Téléchargements » de votre ordinateur (ou celui choisi dans votre navigateur).',
      },
      partageSauvegarde: 'Une feuille s\'ouvre : choisissez « Enregistrer dans Fichiers », puis un dossier.',
      partageEnvoi: 'Une feuille s\'ouvre : choisissez l\'application (messagerie, e-mail…).',
    },
    repliTransfert: [
      'Téléchargez le fichier (bouton ci-dessous).',
      'Envoyez-le vous-même : dans WhatsApp, touchez le trombone puis « Document » et choisissez ce fichier ; ou joignez-le à un e-mail ; ou copiez-le sur une clé USB.',
      `Sur l'autre appareil : ouvrez ${NOM_APPLICATION}, touchez « Récupérer mes données » puis choisissez le fichier.`,
    ],
    enregistrementEnCours: 'Un instant…',
    annule: 'Rien n\'a été enregistré. Vous pouvez réessayer.',
    termineTitre: 'C\'est terminé',
    fini: {
      fenetre: (nom: string) => `Enregistré sous « ${nom} », dans le dossier que vous avez choisi.`,
      telechargement: (nom: string, lieu: string) => `Le téléchargement de « ${nom} » est lancé. Vous le trouverez ${lieu}.`,
      partageSauvegarde: 'La feuille de partage est terminée. Si vous avez choisi « Enregistrer dans Fichiers », votre fichier est dans le dossier choisi.',
      partageEnvoi: 'La feuille de partage est terminée. Si vous avez choisi une application, elle a reçu le fichier.',
      lieux: {
        android: 'dans l\'application « Fichiers », dossier « Téléchargements »',
        ios: 'dans l\'application « Fichiers », dossier « Téléchargements »',
        ordinateur: 'dans le dossier « Téléchargements » de votre ordinateur (ou celui choisi dans votre navigateur)',
      },
      rienVu: 'Rien ne s\'est passé ?',
      reessayer: 'Réessayer le téléchargement',
      relance: 'Le téléchargement a été relancé.',
      verifier: `${NOM_APPLICATION} ne peut pas vérifier que le fichier est bien rangé. Pour en être sûr, utilisez « Récupérer mes données » et choisissez ce fichier : rien n'est remplacé sans votre confirmation.`,
      gardezMotDePasse: 'Gardez bien votre mot de passe : sans lui, personne ne pourra rouvrir ce fichier.',
      suiteTransfert: `Sur l'autre appareil : ouvrez ${NOM_APPLICATION}, puis « Récupérer mes données ». Donnez le mot de passe par un autre moyen que le fichier.`,
      terminer: 'Terminer',
    },

    // Récupération
    etapeFichier: 'Choisissez le fichier',
    etapeMotDePasseRestauration: 'Entrez le mot de passe',
    etapeConfirmer: 'Confirmez',
    introRestaurer: `Choisissez un fichier « .kombien » créé par ${NOM_APPLICATION}. Vos données actuelles ne seront remplacées qu'après votre confirmation.`,
    choisirFichier: 'Choisir un fichier de sauvegarde',
    lectureEnCours: 'Lecture du fichier… Cela peut durer quelques secondes, surtout si le fichier vient d\'internet.',
    redemarre: `${NOM_APPLICATION} a redémarré pendant le choix du fichier. Choisissez-le de nouveau.`,
    ouvertDepuisOrdinateur: 'Ce fichier a été ouvert depuis votre ordinateur. Rien n\'est remplacé sans votre mot de passe et votre confirmation.',
    plusieursFichiersOuverts: `Plusieurs fichiers ont été ouverts ensemble. ${NOM_APPLICATION} en traite un seul à la fois : voici le premier. Rouvrez les autres ensuite.`,
    recuParPartage: `Ce fichier a été reçu par « Partager ». Rien n'est remplacé sans votre mot de passe et votre confirmation.`,
    partageImpossible: `Le fichier partagé n'a pas pu être reçu. Enregistrez-le sur votre téléphone, puis choisissez-le avec le bouton ci-dessous.`,
    ouvertureImpossible: 'Le fichier n\'a pas pu être lu (il a peut-être été déplacé ou supprimé). Choisissez-le avec le bouton ci-dessous.',
    ouEstMonFichier: 'Où est mon fichier ?',
    aideFichier: {
      whatsapp:
        'Reçu par WhatsApp : ouvrez la conversation et touchez le fichier pour l\'enregistrer sur votre appareil. WhatsApp range souvent ses fichiers dans son propre dossier (par exemple « WhatsApp Documents »), pas dans « Téléchargements ».',
      email: 'Reçu par e-mail : ouvrez le message et enregistrez la pièce jointe sur votre appareil.',
      telecharge: {
        android: `Téléchargé depuis ${NOM_APPLICATION} : application « Fichiers », dossier « Téléchargements ».`,
        ios: `Enregistré depuis ${NOM_APPLICATION} : application « Fichiers », là où vous l'avez rangé.`,
        ordinateur: `Téléchargé depuis ${NOM_APPLICATION} : dossier « Téléchargements » de votre ordinateur, ou celui que vous avez choisi.`,
      },
      cle: 'Sur une clé USB ou dans un cloud : copiez-le d\'abord sur cet appareil.',
      partager: `Sur Android, avec ${NOM_APPLICATION} installée (essai en cours) : depuis WhatsApp ou « Fichiers », touchez « Partager », puis ${NOM_APPLICATION} dans la liste. Le bouton ci-dessous fonctionne toujours.`,
      doubleClic: `Sur ordinateur, avec ${NOM_APPLICATION} installée : double-cliquez sur le fichier « .kombien » pour l'ouvrir directement ici.`,
      nom: 'Le nom du fichier n\'a pas d\'importance : la date et l\'heure de création sont lues à l\'intérieur et affichées avant tout remplacement.',
    },
    apercuTitre: 'Cette sauvegarde',
    apercuEspace: (nom: string) => `Espace : ${nom}`,
    apercuDate: (date: string) => `Créée le ${date}`,
    apercuVersion: (version: string) => `Par ${NOM_APPLICATION} version ${version}`,
    plusAncienne: 'Attention : cette sauvegarde est plus ancienne que votre dernière sauvegarde sur cet appareil.',
    motDePasseSauvegarde: 'Mot de passe de cette sauvegarde',
    boutonVerifier: 'Vérifier la sauvegarde',
    verificationEnCours: 'Vérification en cours… (quelques secondes sur un téléphone)',
    verifieeTitre: 'Mot de passe correct',
    verifieeContenu: (resume: string) => `Cette sauvegarde contient : ${resume}.`,
    rienChange: 'Rien n\'est encore remplacé.',
    avertissementRemplacement: (espace: string) =>
      `Attention : cela va remplacer toutes les données actuelles de l'espace « ${espace} ». Une copie de sécurité temporaire est gardée pour pouvoir annuler.`,
    boutonRemplacer: 'Remplacer mes données',
    restaureeOk: 'La sauvegarde est restaurée.',
    annuleeOk: 'La restauration est annulée : vos données d\'avant sont revenues.',
    aucunContenu: 'aucune donnée pour l\'instant',
    tableParametres: 'réglages',
    elements: (n: number) => (n === 1 ? '1 élément' : `${n} éléments`),
    boutonAutreFichier: 'Choisir un autre fichier',
    fichierTropGros: `Ce fichier est trop volumineux pour être une sauvegarde ${NOM_APPLICATION}.`,
    extensionAttendue: (extension: string) => `Extension attendue : ${extension}`,
  },

  reglages: {
    titre: 'Réglages',
    apparenceTitre: 'Apparence',
    theme: 'Thème',
    themes: { systeme: 'Selon mon appareil', clair: 'Clair', sombre: 'Sombre' },
    tailleTexte: 'Taille du texte',
    tailles: { normale: 'Normale', grande: 'Grande', 'tres-grande': 'Très grande' },
    espacesTitre: 'Espaces de données',
    espacesTexte:
      'Trois espaces séparés ne se mélangent jamais. Utilisez « Démonstration » pour découvrir et « Test » pour essayer sans risque.',
    espaceActif: 'Espace utilisé',
    nomEspaceTitre: 'Nom affiché',
    nomEspaceLabel: 'Nom de cet espace',
    nomEspaceAide: 'Il s\'affiche en haut de l\'écran. Il fait partie de vos données sauvegardées.',
    nomEspaceBouton: 'Enregistrer le nom',
    nomEspaceOk: 'Nom enregistré.',
    reinitialiser: (libelle: string) => `Effacer les données de « ${libelle} »`,
    reinitialiserConfirmation: (nom: string) => `Effacer toutes les données de l'espace « ${nom} » ? Cela ne touche pas aux autres espaces.`,
    reinitialiserOui: 'Oui, tout effacer',
    reinitialiserNon: 'Non, garder',
    reinitialiserOk: 'Les données de cet espace sont effacées.',
    rappelsTitre: 'Rappels de sauvegarde',
    rappelsTexte: `Ces rappels s'affichent dans l'application quand vous l'ouvrez. Ils ne concernent que « Mon budget ». La sauvegarde manuelle reste toujours possible.`,
    rappelsChoix: {
      7: 'Tous les 7 jours',
      15: 'Tous les 15 jours (conseillé)',
      30: 'Tous les 30 jours',
      0: 'Ne pas me rappeler',
    } as Record<number, string>,
    rappelsLegende: 'Fréquence des rappels',
    aProposTitre: 'À propos',
    installee: `${NOM_APPLICATION} est installée sur cet appareil.`,
    nonInstallee: `${NOM_APPLICATION} s'utilise pour l'instant dans le navigateur.`,
    voirInstallation: 'Voir comment installer',
    depannageTitre: 'Informations de dépannage',
    depannageTexte:
      'Un résumé de ce que votre appareil sait faire et des dernières actions. Il ne contient aucune donnée personnelle et n\'est envoyé nulle part : c\'est vous qui décidez de le copier pour le montrer.',
    depannageAfficher: 'Afficher les informations',
    depannageCopier: 'Copier le texte',
    depannageCopie: 'Texte copié.',
    depannageCopieImpossible: 'La copie automatique n\'a pas fonctionné : sélectionnez le texte ci-dessus et copiez-le.',
    depannageVider: 'Effacer ce journal',
    depannageCalcul: 'Calcul en cours…',
    essaiPartageTitre: 'Essai du partage',
    essaiPartageTexte:
      'Ouvre la feuille de partage de votre appareil avec un tout petit fichier texte, sans aucune donnée. Rien n\'est envoyé si vous fermez la feuille. C\'est un essai technique pour comprendre ce que votre navigateur accepte : il ne sert pas à transférer vos données.',
    essaiPartageBouton: 'Essayer le partage d\'un fichier texte',
    essaiPartageReussi: 'Partage réussi : la feuille s\'est ouverte et un choix a été fait.',
    essaiPartageAnnule: 'Partage annulé : la feuille s\'est ouverte puis a été fermée sans choix.',
    essaiPartageRefuse: (erreur: string) => `Partage refusé par le navigateur${erreur ? ` (${erreur})` : ''}.`,
    licences: 'Licences et mentions légales',
    versionAppli: (version: string) => `${NOM_APPLICATION} version ${version}`,
    donneesLocales: 'Vos données restent sur cet appareil. Aucun compte, aucun lien avec votre banque.',
  },

  copie: {
    titre: 'Copie de sécurité temporaire',
    explication: (jours: number) =>
      `Avant une opération risquée, ${NOM_APPLICATION} garde sur cet appareil une copie de vos données d'avant, pour pouvoir revenir en arrière. Cette copie n'est pas protégée par un mot de passe : elle est donc supprimée automatiquement après ${jours} jours, et vous pouvez la supprimer vous-même quand vous voulez. Elle n'a aucun lien avec vos sauvegardes enregistrées, qui ne sont jamais touchées.`,
    aucune: 'Aucune copie de sécurité temporaire pour cet espace.',
    motifs: {
      restauration: 'faite avant une restauration',
      migration: 'faite avant la mise à jour de vos données',
    },
    description: (date: string, motif: string) => `Copie du ${date}, ${motif}.`,
    suppressionPrevue: (date: string) => `Suppression automatique prévue le ${date}.`,
    annulationJusqua: (date: string) => `Vous pouvez annuler jusqu'au ${date}.`,
    boutonAnnulerRestauration: 'Annuler la restauration',
    boutonRevenirMiseAJour: 'Revenir aux données d\'avant la mise à jour',
    confirmerRevenir: 'Vos données actuelles seront remplacées par celles de cette copie. Continuer ?',
    confirmerRevenirOui: 'Oui, revenir en arrière',
    boutonSupprimer: 'Supprimer la copie temporaire',
    confirmerSupprimer: 'Supprimer la copie temporaire ? Vous ne pourrez plus revenir en arrière avec elle.',
    confirmerSupprimerOui: 'Oui, supprimer la copie',
    garder: 'Non, la garder',
    supprimeeOk: 'La copie de sécurité temporaire est supprimée.',
    revenueOk: 'Vos données d\'avant sont revenues.',
  },

  suppression: {
    titre: (libelle: string) => `Effacer les données de « ${libelle} »`,
    texte: (nom: string) =>
      `Efface définitivement tout le contenu de « ${nom} » sur cet appareil, y compris sa copie de sécurité temporaire. Cela ne touche ni aux autres espaces, ni à vos fichiers de sauvegarde.`,
    bouton: (libelle: string) => `Effacer les données de « ${libelle} »…`,
    avertissement: (nom: string) =>
      `Cette action est définitive. Elle efface tout le contenu de « ${nom} » sur cet appareil. Elle ne touche ni à « Démonstration », ni à « Test », ni aux fichiers de sauvegarde que vous avez enregistrés.`,
    sauvegardeAvant: 'Avant de continuer, nous vous conseillons de faire une sauvegarde : c\'est le seul moyen de retrouver vos données ensuite.',
    derniere: (date: string) => `Dernière sauvegarde : ${date}`,
    aucuneSauvegarde: 'Aucune sauvegarde n\'a été enregistrée pour cet espace.',
    boutonSauvegarder: 'Créer une sauvegarde d\'abord',
    fichiersEnregistres:
      'Vos fichiers de sauvegarde ne sont pas supprimés. Si vous voulez aussi les effacer, faites-le vous-même depuis l\'endroit où vous les avez rangés.',
    champ: (mot: string) => `Pour confirmer, écrivez le mot ${mot}`,
    boutonConfirmer: 'Supprimer définitivement mes données',
    boutonAnnuler: 'Ne rien supprimer',
    terminee:
      'Toutes vos données ont été supprimées de cet appareil. Les fichiers de sauvegarde que vous avez enregistrés n\'ont pas été touchés.',
    echec: 'La suppression a échoué. Réessayez, ou fermez puis rouvrez l\'application.',
  },

  migration: {
    titre: 'Vos données doivent être mises à jour',
    texte: `${NOM_APPLICATION} vient d'être mis à jour. Pour continuer, vos données doivent être adaptées à cette nouvelle version. Cela ne prend que quelques instants.`,
    sauvegardeConseil:
      'Nous vous conseillons de créer d\'abord une sauvegarde : c\'est la meilleure protection si quelque chose se passait mal.',
    copieAuto: (jours: number) =>
      `Dans tous les cas, une copie de sécurité temporaire est faite automatiquement avant la mise à jour (elle est supprimée après ${jours} jours).`,
    boutonSauvegarder: 'Créer une sauvegarde d\'abord',
    sauvegardeFaite: 'Votre sauvegarde est enregistrée. Vous pouvez mettre à jour vos données.',
    boutonMettreAJour: 'Mettre à jour mes données',
    enCours: 'Mise à jour en cours…',
    erreurTitre: 'Mise à jour impossible',
  },

  licences: {
    titre: 'Licences',
    retour: 'Retour aux réglages',
    droitsTitre: 'Droits d\'auteur',
    droitsTexte:
      `Le code de ${NOM_APPLICATION} est la propriété de KMB-Studio. Il n'est pas sous licence libre : toute réutilisation nécessite un accord écrit.`,
    tiersTitre: 'Composants libres utilisés',
    tiersTexte:
      `${NOM_APPLICATION} s'appuie sur les composants libres ci-dessous. Chacun reste soumis à sa propre licence, dont voici le texte.`,
    licence: 'Licence',
    afficherTexte: 'Afficher le texte de la licence',
    sourceCode: 'Code source',
  },

  etat: {
    chargement: 'Chargement…',
    erreurDemarrage:
      `${NOM_APPLICATION} n'a pas pu ouvrir le stockage de cet appareil. Si vous utilisez la navigation privée, ouvrez l'application dans une fenêtre normale.`,
    erreurInattendue: 'Une erreur inattendue est survenue.',
    fermer: 'Fermer',
  },
} as const;
