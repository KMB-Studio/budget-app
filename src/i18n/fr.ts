// Tous les textes visibles de l'application, en français simple, sans jargon financier.
// Les textes sont regroupés ici pour être relus et corrigés facilement.

export const fr = {
  appNom: 'KOMBIEN',
  slogan: 'Votre budget, sur votre appareil.',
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
    disponible: 'Une nouvelle version de KOMBIEN est prête.',
    precision: 'Vos données ne changent pas. Appliquez la mise à jour quand cela vous convient.',
    bouton: 'Mettre à jour',
  },

  installation: {
    titre: 'Installer KOMBIEN sur cet appareil',
    explication: 'Installée, l\'application s\'ouvre comme une vraie application et protège mieux vos données.',
    boutonInstaller: 'Installer l\'application',
    plusTard: 'Plus tard',
    iosTitre: 'Pour installer KOMBIEN sur iPhone ou iPad',
    iosEtapes: [
      'Touchez le bouton Partager (le carré avec une flèche vers le haut), en bas ou en haut de l\'écran.',
      'Faites défiler le menu puis touchez « Sur l\'écran d\'accueil ».',
      'Touchez « Ajouter ». Ouvrez ensuite KOMBIEN depuis l\'icône sur votre écran d\'accueil.',
    ],
    iosPourquoi:
      'Important sur iPhone : sans cette installation, Safari peut effacer les données d\'un site peu utilisé. Une application installée est mieux protégée.',
  },

  accueil: {
    titre: 'Accueil',
    bienvenueTitre: 'Bienvenue dans KOMBIEN',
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
      jamais: 'Aucune sauvegarde pour l\'instant.',
      derniere: (date: string) => `Dernière sauvegarde : ${date}`,
      ancienne: (jours: number) => `Cela fait plus de ${jours} jours. Pensez à en faire une nouvelle.`,
      bouton: 'Aller à la sauvegarde',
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
    installation: {
      titre: 'Installation',
      installee: 'KOMBIEN est installée sur cet appareil.',
      nonInstallee: 'KOMBIEN s\'utilise pour l\'instant dans le navigateur.',
      nonDisponible: 'L\'installation n\'est pas proposée par ce navigateur.',
      bouton: 'Voir comment installer',
    },
    horsConnexion: {
      titre: 'Sans connexion',
      pret: 'KOMBIEN fonctionne même sans internet.',
      enCours: 'La préparation du mode sans connexion est en cours. Elle se termine après la première ouverture.',
      nonDisponible: 'Le mode sans connexion n\'est pas disponible sur ce navigateur.',
      connecte: 'Vous êtes connecté à internet.',
      deconnecte: 'Vous n\'êtes pas connecté à internet.',
    },
    version: (version: string) => `Version ${version}`,
  },

  sauvegarde: {
    titre: 'Sauvegarde',
    introCreer:
      'Une sauvegarde est un fichier protégé par un mot de passe. Gardez-le où vous voulez : dans l\'application Fichiers, sur un ordinateur, sur une clé USB.',
    alerteMotDePasse:
      'Notez bien votre mot de passe. Si vous l\'oubliez, personne ne pourra rouvrir la sauvegarde, pas même nous.',
    creerTitre: 'Créer une sauvegarde',
    motDePasse: 'Mot de passe (8 caractères au minimum)',
    confirmation: 'Confirmez le mot de passe',
    afficher: 'Afficher les mots de passe',
    motsDePasseDifferents: 'Les deux mots de passe ne sont pas identiques.',
    boutonCreer: 'Créer la sauvegarde',
    creationEnCours: 'Chiffrement en cours… Cela peut prendre quelques secondes.',
    pret: (nom: string) => `Sauvegarde prête : ${nom}`,
    boutonEnregistrer: 'Enregistrer le fichier',
    enregistreOk: 'Fichier enregistré. Gardez-le en lieu sûr.',
    enregistreAnnule: 'Enregistrement annulé. Vous pouvez réessayer.',
    contient: (resume: string) => `Contenu : ${resume}`,

    restaurerTitre: 'Restaurer une sauvegarde',
    introRestaurer: 'Choisissez un fichier « .kombien » créé par KOMBIEN. Vos données actuelles ne seront remplacées qu\'après votre confirmation.',
    choisirFichier: 'Choisir un fichier de sauvegarde',
    fichierChoisi: 'Fichier choisi',
    apercuTitre: 'Cette sauvegarde',
    apercuEspace: (nom: string) => `Espace : ${nom}`,
    apercuDate: (date: string) => `Créée le ${date}`,
    apercuVersion: (version: string) => `Par KOMBIEN version ${version}`,
    motDePasseSauvegarde: 'Mot de passe de cette sauvegarde',
    boutonVerifier: 'Vérifier la sauvegarde',
    verificationEnCours: 'Vérification en cours…',
    verifieeTitre: 'Mot de passe correct',
    verifieeContenu: (resume: string) => `Cette sauvegarde contient : ${resume}.`,
    avertissementRemplacement: (espace: string) =>
      `Attention : cela va remplacer toutes les données actuelles de l'espace « ${espace} ». Une copie de sécurité est gardée pour pouvoir annuler.`,
    boutonRemplacer: 'Remplacer mes données',
    restaureeOk: 'La sauvegarde est restaurée.',
    annulerTitre: 'Annuler la dernière restauration',
    annulerTexte: (date: string) => `Une copie de sécurité de vos données d'avant, faite le ${date}, est disponible.`,
    boutonAnnuler: 'Annuler la restauration',
    annuleeOk: 'La restauration est annulée : vos données d\'avant sont revenues.',
    aucunContenu: 'aucune donnée pour l\'instant',
    tableParametres: 'réglages',
    elements: (n: number) => (n === 1 ? '1 élément' : `${n} éléments`),
    boutonAutreFichier: 'Choisir un autre fichier',
    fichierTropGros: 'Ce fichier est trop volumineux pour être une sauvegarde KOMBIEN.',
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
    reinitialiser: 'Effacer les données de cet espace',
    reinitialiserConfirmation: (nom: string) => `Effacer toutes les données de l'espace « ${nom} » ? Cela ne touche pas aux autres espaces.`,
    reinitialiserOui: 'Oui, tout effacer',
    reinitialiserNon: 'Non, garder',
    reinitialiserOk: 'Les données de cet espace sont effacées.',
    reelProtege: 'Les données de « Mon budget » ne peuvent pas être effacées depuis cet écran.',
    aProposTitre: 'À propos',
    licences: 'Licences et mentions légales',
    versionAppli: (version: string) => `KOMBIEN version ${version}`,
    donneesLocales: 'Vos données restent sur cet appareil. Aucun compte, aucun lien avec votre banque.',
  },

  licences: {
    titre: 'Licences',
    retour: 'Retour aux réglages',
    droitsTitre: 'Droits d\'auteur',
    droitsTexte:
      'Le code de KOMBIEN est la propriété de KMB-Studio. Il n\'est pas sous licence libre : toute réutilisation nécessite un accord écrit.',
    tiersTitre: 'Composants libres utilisés',
    tiersTexte:
      'KOMBIEN s\'appuie sur les composants libres ci-dessous. Chacun reste soumis à sa propre licence, dont voici le texte.',
    licence: 'Licence',
    afficherTexte: 'Afficher le texte de la licence',
    sourceCode: 'Code source',
  },

  etat: {
    chargement: 'Chargement…',
    erreurDemarrage:
      'KOMBIEN n\'a pas pu ouvrir le stockage de cet appareil. Si vous utilisez la navigation privée, ouvrez l\'application dans une fenêtre normale.',
    erreurInattendue: 'Une erreur inattendue est survenue.',
    fermer: 'Fermer',
  },
} as const;
