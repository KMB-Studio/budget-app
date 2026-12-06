// Rangement d'un fichier de sauvegarde sur l'appareil, par le meilleur chemin DISPONIBLE :
//  1. la fenêtre « Enregistrer sous » du système (ordinateur, Chrome ou Edge) : l'utilisateur choisit le dossier ;
//  2. la feuille de partage du système, SEULEMENT sur iPhone et iPad (« Enregistrer dans Fichiers » / « Envoyer ») ;
//  3. sinon un téléchargement classique, guidé.
// Chrome et Edge n'autorisent la feuille de partage que pour une liste fermée de types de fichiers
// (le fichier « .kombien » n'en fait pas partie) : `canShare()` répond pourtant « oui » puis `share()` refuse
// (constaté sur un Samsung Android, version 0.1.2). On ne propose donc plus ce partage hors iPhone/iPad ; on ne
// contourne pas la restriction en changeant le type du fichier (décision du propriétaire, 6 décembre 2026).
// Aucun navigateur ne dit où va un fichier téléchargé : on ne le déclare « enregistré » que si on en est certain.

import { chronometre, noter } from '../platform/depannage';
import { ecrireDernierPartage } from '../storage/preferences';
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
 * (« Enregistrer dans Fichiers ») ; sinon téléchargement. « Transférer » : feuille de partage sur iPhone et iPad seulement
 * (si le navigateur l'accepte) ; partout ailleurs, téléchargement guidé (Chrome et Edge refusent ce type de fichier).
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
  return dispo.partage && plateforme === 'ios' ? 'partage' : 'telechargement';
}

/** Retient le résultat d'un partage réel pour les informations de dépannage (sans aucune donnée personnelle). */
function retenirPartage(resultat: 'reussi' | 'annule' | 'refuse', erreur: string | null, dureeMs: number): void {
  void ecrireDernierPartage({ date: new Date().toISOString(), nature: 'sauvegarde', resultat, erreur, dureeMs }).catch(() => undefined);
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
      retenirPartage('reussi', null, duree());
      return { issue: 'partage', moyen: 'partage', nom: fichier.name };
    }
  } catch (erreur) {
    if (estAnnulation(erreur)) {
      noter(`enregistrement : annulé par l'utilisateur (${duree()} ms)`);
      if (moyen === 'partage') {
        retenirPartage('annule', null, duree());
      }
      return { issue: 'annule', moyen, nom: fichier.name };
    }
    noter(`enregistrement : ${moyen} refusé (${decrireErreur(erreur)}, ${duree()} ms) → téléchargement`);
    if (moyen === 'partage') {
      retenirPartage('refuse', decrireErreur(erreur), duree());
    }
  }
  const resultat = telecharger(fichier);
  noter(`enregistrement : téléchargement lancé (${duree()} ms)`);
  return resultat;
}
