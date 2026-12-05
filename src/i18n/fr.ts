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
      installee: `${NOM_APPLICATION} est installée sur cet appareil.`,
      nonInstallee: `${NOM_APPLICATION} s'utilise pour l'instant dans le navigateur.`,
      nonDisponible: 'L\'installation n\'est pas proposée par ce navigateur.',
      bouton: 'Voir comment installer',
    },
    horsConnexion: {
      titre: 'Sans connexion',
      pret: `${NOM_APPLICATION} fonctionne même sans internet.`,
      enCours: 'La préparation du mode sans connexion est en cours. Elle se termine après la première ouverture.',
      nonDisponible: 'Le mode sans connexion n\'est pas disponible sur ce navigateur.',
      connecte: 'Vous êtes connecté à internet.',
      deconnecte: 'Vous n\'êtes pas connecté à internet.',
    },
    version: (version: string) => `Version ${version}`,
  },

  sauvegarde: {
    titre: 'Sauvegarde',
    deuxFamillesTitre: 'Deux choses différentes sur cette page',
    familleSauvegardes:
      `Mes sauvegardes : les fichiers « .kombien » que vous enregistrez vous-même. ${NOM_APPLICATION} ne les supprime, ne les modifie et ne les déplace jamais.`,
    familleCopie: (jours: number) =>
      `Copie de sécurité temporaire : une copie interne, non chiffrée, faite automatiquement avant une opération risquée. Elle est supprimée toute seule après ${jours} jours.`,
    introCreer:
      'Une sauvegarde est un fichier protégé par un mot de passe. Gardez-le où vous voulez : dans l\'application Fichiers, sur un ordinateur, sur une clé USB.',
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
    enregistreRappel: 'Rappel : ne joignez pas le mot de passe à ce fichier si vous le partagez.',
    enregistreAnnule: 'Enregistrement annulé. Vous pouvez réessayer.',
    contient: (resume: string) => `Contenu : ${resume}`,

    restaurerTitre: 'Restaurer une sauvegarde',
    introRestaurer: `Choisissez un fichier « .kombien » créé par ${NOM_APPLICATION}. Vos données actuelles ne seront remplacées qu'après votre confirmation.`,
    choisirFichier: 'Choisir un fichier de sauvegarde',
    fichierChoisi: 'Fichier choisi',
    apercuTitre: 'Cette sauvegarde',
    apercuEspace: (nom: string) => `Espace : ${nom}`,
    apercuDate: (date: string) => `Créée le ${date}`,
    apercuVersion: (version: string) => `Par ${NOM_APPLICATION} version ${version}`,
    motDePasseSauvegarde: 'Mot de passe de cette sauvegarde',
    boutonVerifier: 'Vérifier la sauvegarde',
    verificationEnCours: 'Vérification en cours…',
    verifieeTitre: 'Mot de passe correct',
    verifieeContenu: (resume: string) => `Cette sauvegarde contient : ${resume}.`,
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
    reinitialiser: 'Effacer les données de cet espace',
    reinitialiserConfirmation: (nom: string) => `Effacer toutes les données de l'espace « ${nom} » ? Cela ne touche pas aux autres espaces.`,
    reinitialiserOui: 'Oui, tout effacer',
    reinitialiserNon: 'Non, garder',
    reinitialiserOk: 'Les données de cet espace sont effacées.',
    aProposTitre: 'À propos',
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
    boutonAnnulerRestauration: 'Annuler la restauration',
    boutonRevenirMiseAJour: 'Revenir aux données d\'avant la mise à jour',
    confirmerRevenir: 'Vos données actuelles seront remplacées par celles de cette copie. Continuer ?',
    confirmerRevenirOui: 'Oui, revenir en arrière',
    boutonSupprimer: 'Supprimer cette copie',
    confirmerSupprimer: 'Supprimer cette copie ? Vous ne pourrez plus revenir en arrière avec elle.',
    confirmerSupprimerOui: 'Oui, supprimer la copie',
    garder: 'Non, la garder',
    supprimeeOk: 'La copie de sécurité temporaire est supprimée.',
    revenueOk: 'Vos données d\'avant sont revenues.',
  },

  suppression: {
    titre: 'Supprimer toutes mes données',
    texte: (nom: string) =>
      `Efface définitivement tout le contenu de « ${nom} » sur cet appareil, y compris sa copie de sécurité temporaire.`,
    bouton: 'Supprimer toutes mes données…',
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
