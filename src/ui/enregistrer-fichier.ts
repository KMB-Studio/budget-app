// Rangement d'un fichier de sauvegarde sur l'appareil, par le meilleur chemin DISPONIBLE :
//  1. la fenêtre « Enregistrer sous » du système (ordinateur, Chrome ou Edge) : l'utilisateur choisit le dossier ;
//  2. la feuille de partage du système, si le navigateur accepte ce fichier (iPhone notamment) ;
//  3. sinon un téléchargement classique.
// Chrome et Edge n'autorisent la feuille de partage que pour une liste fermée de types de fichiers
// (le fichier « .kombien » n'en fait pas partie) : le téléchargement est donc souvent le chemin réel.
// Aucun navigateur ne dit où va un fichier téléchargé : on ne le déclare « enregistré » que si on en est certain.

import { chronometre, noter } from '../platform/depannage';
import { peutPartagerUnFichier, type Plateforme } from '../platform/capabilities';

export type Moyen = 'fenetre' | 'partage' | 'telechargement';
export type Action = 'sauvegarder' | 'transferer';

export interface MoyensDisponibles {
  /** Fenêtre « Enregistrer sous » du système. */
  fenetre: boolean;
  /** Feuille de partage acceptant ce fichier. */
  partage: boolean;
}

/** Issue d'un enregistrement : « enregistre » = écriture CERTAINE ; « lance » = téléchargement lancé ; « partage » = feuille de partage terminée. */
export type Issue = 'enregistre' | 'lance' | 'partage' | 'annule';

export interface ResultatEnregistrement {
  issue: Issue;
  /** Chemin réellement utilisé (peut différer du chemin prévu si le premier a échoué). */
  moyen: Moyen;
  /** Nom du fichier tel que le système l'a enregistré (le nom choisi dans la fenêtre « Enregistrer sous »). */
  nom: string;
}

interface FenetreEnregistrerSous {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<{ name: string; createWritable: () => Promise<{ write: (donnees: Blob) => Promise<void>; close: () => Promise<void> }> }>;
}

export function creerFichier(texte: string, nomFichier: string): File {
  return new File([texte], nomFichier, { type: 'application/octet-stream' });
}

export function moyensDisponibles(fichier: File): MoyensDisponibles {
  const fenetre = typeof window !== 'undefined' && typeof (window as FenetreEnregistrerSous).showSaveFilePicker === 'function';
  return { fenetre, partage: peutPartagerUnFichier(fichier) };
}

/**
 * Chemin prévu. « Sauvegarder » : fenêtre « Enregistrer sous » si possible ; sur iPhone et iPad, la feuille de partage
 * (« Enregistrer dans Fichiers ») ; sinon téléchargement. « Transférer » : feuille de partage si le navigateur l'accepte, sinon téléchargement.
 */
export function choisirMoyen(action: Action, dispo: MoyensDisponibles, plateforme: Plateforme): Moyen {
  if (action === 'sauvegarder') {
    if (dispo.fenetre) {
      return 'fenetre';
    }
    if (dispo.partage && plateforme === 'ios') {
      return 'partage';
    }
    return 'telechargement';
  }
  return dispo.partage ? 'partage' : 'telechargement';
}

function estAnnulation(erreur: unknown): boolean {
  return erreur instanceof DOMException && erreur.name === 'AbortError';
}

function decrireErreur(erreur: unknown): string {
  return erreur instanceof DOMException ? erreur.name : erreur instanceof Error ? erreur.name : 'erreur';
}

async function enregistrerAvecFenetre(fichier: File): Promise<ResultatEnregistrement> {
  const choisir = (window as FenetreEnregistrerSous).showSaveFilePicker!;
  const poignee = await choisir({
    suggestedName: fichier.name,
    types: [{ description: 'Sauvegarde', accept: { 'application/octet-stream': ['.kombien'] } }],
  });
  const ecriture = await poignee.createWritable();
  await ecriture.write(fichier);
  await ecriture.close();
  return { issue: 'enregistre', moyen: 'fenetre', nom: poignee.name };
}

function telecharger(fichier: File): ResultatEnregistrement {
  const adresse = URL.createObjectURL(fichier);
  const lien = document.createElement('a');
  lien.href = adresse;
  lien.download = fichier.name;
  lien.rel = 'noopener';
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  window.setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
  return { issue: 'lance', moyen: 'telechargement', nom: fichier.name };
}

/**
 * Range le fichier par le chemin demandé ; si ce chemin échoue (autre chose qu'une annulation),
 * retombe sur le téléchargement. Doit être appelée DIRECTEMENT par un clic (le navigateur l'exige).
 */
export async function enregistrerFichier(fichier: File, moyen: Moyen): Promise<ResultatEnregistrement> {
  const duree = chronometre();
  noter(`enregistrement : clic reçu, chemin prévu = ${moyen}`);
  try {
    if (moyen === 'fenetre') {
      const resultat = await enregistrerAvecFenetre(fichier);
      noter(`enregistrement : fenêtre « Enregistrer sous » terminée (${duree()} ms)`);
      return resultat;
    }
    if (moyen === 'partage') {
      await navigator.share({ files: [fichier], title: fichier.name });
      noter(`enregistrement : feuille de partage terminée (${duree()} ms)`);
      return { issue: 'partage', moyen: 'partage', nom: fichier.name };
    }
  } catch (erreur) {
    if (estAnnulation(erreur)) {
      noter(`enregistrement : annulé par l'utilisateur (${duree()} ms)`);
      return { issue: 'annule', moyen, nom: fichier.name };
    }
    noter(`enregistrement : ${moyen} refusé (${decrireErreur(erreur)}, ${duree()} ms) → téléchargement`);
  }
  const resultat = telecharger(fichier);
  noter(`enregistrement : téléchargement lancé (${duree()} ms)`);
  return resultat;
}
