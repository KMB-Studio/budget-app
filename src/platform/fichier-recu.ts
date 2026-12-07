// Réception d'un fichier « .kombien » venu du système, de deux façons :
//  1. double-clic sur ordinateur (lot B1) : « file_handlers » dans le manifeste + « launchQueue » (Chrome et Edge, ordinateur,
//     application installée). Android et iPhone ne gèrent pas cette association de fichiers ;
//  2. « Partager → application » sur Android (lot B2, EXPÉRIMENTAL) : « share_target » dans le manifeste ; le service worker
//     (src/sw.ts) garde le fichier dans un cache temporaire que la page lit puis VIDE aussitôt.
// Dans les deux cas, rien ne se passe pour les appareils qui ne savent pas le faire (le fichier se choisit par « Récupérer mes données »).
//
// RÈGLES DE SÉCURITÉ (décisions du propriétaire, 6 décembre 2026) :
//  - un fichier reçu n'est JAMAIS restauré automatiquement : il arrive exactement comme un fichier choisi à la main
//    (aperçu, mot de passe, vérification, confirmation explicite, copie de sécurité temporaire) ;
//  - rien n'est envoyé sur le réseau ; le fichier reste en MÉMOIRE (double-clic) ou, pour « Partager » seulement, dans un
//    cache temporaire du navigateur effacé dès la lecture et à chaque démarrage normal ;
//  - il est retiré dès qu'il est pris en charge par l'écran « Récupérer mes données ».

import { CHEMIN_BASE } from '../config/app-config';
import { adresseSauvegarde } from '../ui/route';
import { noter } from './depannage';
import {
  CACHE_PARTAGE,
  clePartage,
  ENTETE_NOM,
  ENTETE_NOMBRE,
  ENTETE_RECU_A,
  PARAMETRE_PARTAGE,
  type EchecPartage,
} from './partage-constantes';

/** D'où vient le fichier : double-clic sur ordinateur, ou « Partager » sur Android. */
export type OrigineFichierRecu = 'ordinateur' | 'partage';

/** Deux lancements séparés de moins de ce délai sont considérés comme une seule ouverture de plusieurs fichiers. */
export const FENETRE_LANCEMENTS_MS = 3000;

export interface FichierRecu {
  /** Le fichier ouvert, ou null si le système l'a annoncé sans qu'on puisse le lire. */
  fichier: File | null;
  /** Nombre de fichiers ouverts ensemble (un seul est traité à la fois). */
  nombre: number;
  /** Par défaut : « ordinateur » (double-clic). */
  origine?: OrigineFichierRecu;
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
const ecouteursNombre = new Set<(nombre: number) => void>();

// Windows peut lancer l'application une fois PAR fichier quand on en ouvre plusieurs ensemble : le navigateur nous donne alors
// plusieurs lancements d'un seul fichier au lieu d'un lancement de plusieurs. On les regroupe pour pouvoir prévenir l'utilisateur.
let groupe: { dernier: number; nombre: number; lancements: number } | null = null;

export interface BilanLancement {
  /** Vrai pour le premier lancement d'un groupe : c'est lui dont le fichier est traité. */
  premier: boolean;
  /** Nombre total de fichiers ouverts ensemble jusqu'ici. */
  nombre: number;
  /** Rang du lancement dans le groupe (1, 2, …). */
  rang: number;
  /** Délai depuis le lancement précédent du même groupe, en ms (null pour le premier). */
  delaiMs: number | null;
}

/** Enregistre un lancement de l'application avec `fichiers` fichier(s) et dit s'il fait partie d'une ouverture groupée. */
export function compterLancement(fichiers: number, maintenant: number = Date.now()): BilanLancement {
  if (groupe && maintenant - groupe.dernier >= 0 && maintenant - groupe.dernier < FENETRE_LANCEMENTS_MS) {
    const delaiMs = maintenant - groupe.dernier;
    groupe = { dernier: maintenant, nombre: groupe.nombre + fichiers, lancements: groupe.lancements + 1 };
    return { premier: false, nombre: groupe.nombre, rang: groupe.lancements, delaiMs };
  }
  groupe = { dernier: maintenant, nombre: fichiers, lancements: 1 };
  return { premier: true, nombre: fichiers, rang: 1, delaiMs: null };
}

export function oublierLancements(): void {
  groupe = null;
}

/** Met à jour le nombre de fichiers ouverts ensemble quand un lancement groupé arrive après le premier. */
function actualiserNombre(nombre: number): void {
  if (enAttente) {
    enAttente = { ...enAttente, nombre };
  }
  for (const ecouteur of Array.from(ecouteursNombre)) {
    ecouteur(nombre);
  }
}

/** S'abonne aux changements du nombre de fichiers ouverts ensemble ; retourne la fonction pour se désabonner. */
export function surNombreOuvert(ecouteur: (nombre: number) => void): () => void {
  ecouteursNombre.add(ecouteur);
  return () => void ecouteursNombre.delete(ecouteur);
}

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
    const bilan = compterLancement(poignees.length);
    noter(
      `ouverture directe : lancement n° ${bilan.rang}, ${poignees.length} fichier(s) reçu(s) du système` +
        (bilan.delaiMs === null ? '' : ` (${bilan.delaiMs} ms après le précédent)`),
    );
    if (!bilan.premier) {
      // Ouverture groupée : on garde le premier fichier et on prévient l'utilisateur.
      actualiserNombre(bilan.nombre);
      window.location.hash = adresseSauvegarde('recuperer');
      return;
    }
    let fichier: File | null = null;
    try {
      fichier = await poignees[0]!.getFile();
    } catch {
      noter('ouverture directe : le fichier n\'a pas pu être lu');
    }
    deposerFichierRecu({ fichier, nombre: bilan.nombre, origine: 'ordinateur' });
    // On va à l'écran « Récupérer mes données » : le fichier y attend le mot de passe et la confirmation de l'utilisateur.
    window.location.hash = adresseSauvegarde('recuperer');
  });
  return true;
}

/** Vide le cache temporaire du fichier partagé (sans erreur si le navigateur n'a pas de cache). */
export async function viderPartageRecu(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') {
      await caches.delete(CACHE_PARTAGE);
    }
  } catch {
    // facultatif
  }
}

/**
 * Réception par « Partager → application » (Android, EXPÉRIMENTAL). À appeler UNE fois au démarrage.
 * - démarrage normal (pas de « ?partage= » dans l'adresse) : on vide tout fichier partagé resté dans le cache ;
 * - démarrage après un partage : on lit le fichier, on VIDE le cache aussitôt, on l'offre à « Récupérer mes données ».
 * Rien n'est restauré ici.
 */
export async function installerReceptionPartage(): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }
  const etat = new URLSearchParams(window.location.search).get(PARAMETRE_PARTAGE);
  if (etat === null) {
    await viderPartageRecu();
    return;
  }
  // On retire le paramètre : un rechargement de la page ne doit pas rejouer le partage.
  try {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
  } catch {
    // facultatif
  }
  let fichier: File | null = null;
  let nombre = 1;
  if (etat === '1') {
    try {
      const cache = await caches.open(CACHE_PARTAGE);
      const reponse = await cache.match(clePartage(new URL(CHEMIN_BASE, window.location.origin).href));
      if (reponse) {
        const contenu = await reponse.blob();
        const nom = decodeURIComponent(reponse.headers.get(ENTETE_NOM) ?? 'sauvegarde.kombien');
        nombre = Math.max(1, Number(reponse.headers.get(ENTETE_NOMBRE)) || 1);
        const recuA = Number(reponse.headers.get(ENTETE_RECU_A));
        fichier = new File([contenu], nom, { type: 'application/octet-stream' });
        noter(
          `partage reçu : ${nombre} fichier(s)` + (Number.isFinite(recuA) && recuA > 0 ? ` · lu ${Math.max(0, Date.now() - recuA)} ms après sa réception` : ''),
        );
      } else {
        noter('partage annoncé mais fichier introuvable dans le cache temporaire');
      }
    } catch {
      noter('partage : le fichier n\'a pas pu être lu dans le cache temporaire');
    }
    await viderPartageRecu();
  } else {
    noter(`partage refusé par le service worker (${etat as EchecPartage})`);
    await viderPartageRecu();
  }
  deposerFichierRecu({ fichier, nombre, origine: 'partage' });
  window.location.hash = adresseSauvegarde('recuperer');
}
