// Réception d'un fichier « .kombien » ouvert depuis le système (double-clic sur ordinateur, application installée).
// Technique : « file_handlers » dans le manifeste + « launchQueue » (Chrome et Edge, ordinateur). Android et iPhone ne gèrent pas
// cette association de fichiers : rien ne se passe pour eux (le fichier se choisit par « Récupérer mes données »).
//
// RÈGLES DE SÉCURITÉ (décisions du propriétaire, 6 décembre 2026) :
//  - un fichier reçu n'est JAMAIS restauré automatiquement : il arrive exactement comme un fichier choisi à la main
//    (aperçu, mot de passe, vérification, confirmation explicite, copie de sécurité temporaire) ;
//  - il reste en MÉMOIRE seulement : rien n'est écrit sur l'appareil, rien n'est envoyé sur le réseau ;
//  - il est retiré de la mémoire dès qu'il est pris en charge par l'écran « Récupérer mes données ».

import { adresseSauvegarde } from '../ui/route';
import { noter } from './depannage';

export interface FichierRecu {
  /** Le fichier ouvert, ou null si le système l'a annoncé sans qu'on puisse le lire. */
  fichier: File | null;
  /** Nombre de fichiers ouverts ensemble (un seul est traité à la fois). */
  nombre: number;
}

interface PoigneeFichier {
  getFile: () => Promise<File>;
}

interface ParametresLancement {
  files?: PoigneeFichier[];
}

interface FileAttenteLancement {
  setConsumer: (consommateur: (parametres: ParametresLancement) => void | Promise<void>) => void;
}

let enAttente: FichierRecu | null = null;
const ecouteurs = new Set<() => void>();

/** Dépose un fichier reçu (et prévient l'écran « Récupérer mes données » s'il est ouvert). */
export function deposerFichierRecu(recu: FichierRecu): void {
  enAttente = recu;
  for (const ecouteur of Array.from(ecouteurs)) {
    ecouteur();
  }
}

/** Prend le fichier reçu et l'oublie aussitôt : il ne peut être utilisé qu'une fois. */
export function prendreFichierRecu(): FichierRecu | null {
  const recu = enAttente;
  enAttente = null;
  return recu;
}

export function fichierRecuEnAttente(): boolean {
  return enAttente !== null;
}

/** S'abonne aux arrivées de fichiers ; retourne la fonction pour se désabonner. */
export function surFichierRecu(ecouteur: () => void): () => void {
  ecouteurs.add(ecouteur);
  return () => void ecouteurs.delete(ecouteur);
}

/**
 * Branche la réception des fichiers ouverts par le système. À appeler UNE fois, dès le démarrage (avant l'affichage).
 * Retourne faux si le navigateur ne sait pas le faire.
 */
export function installerReceptionFichiers(): boolean {
  const file = typeof window === 'undefined' ? undefined : (window as unknown as { launchQueue?: FileAttenteLancement }).launchQueue;
  if (!file || typeof file.setConsumer !== 'function') {
    return false;
  }
  file.setConsumer(async (parametres) => {
    const poignees = parametres.files ?? [];
    if (poignees.length === 0) {
      return; // lancement normal (icône, lien) : rien à faire
    }
    noter(`ouverture directe : ${poignees.length} fichier(s) reçu(s) du système`);
    let fichier: File | null = null;
    try {
      fichier = await poignees[0]!.getFile();
    } catch {
      noter('ouverture directe : le fichier n\'a pas pu être lu');
    }
    deposerFichierRecu({ fichier, nombre: poignees.length });
    // On va à l'écran « Récupérer mes données » : le fichier y attend le mot de passe et la confirmation de l'utilisateur.
    window.location.hash = adresseSauvegarde('recuperer');
  });
  return true;
}
