// Essai technique de la feuille de partage, réservé aux informations de dépannage (Réglages > À propos).
// Il partage un TOUT PETIT fichier texte, sans aucune donnée de l'utilisateur, pour savoir si le navigateur ouvre la
// feuille de partage quand le type de fichier est autorisé. Il sert à comprendre l'appareil ; il n'est JAMAIS utilisé
// pour transférer des données (le fichier de sauvegarde garde son type et son extension : pas de contournement).
// Doit être appelé DIRECTEMENT par un clic (le navigateur l'exige pour ouvrir la feuille de partage).

import { NOM_APPLICATION } from '../config/identite';
import { ecrireDernierPartage, type DernierPartage } from '../storage/preferences';
import { chronometre, noter } from './depannage';

export const NOM_FICHIER_ESSAI = 'essai-kombien.txt';
export const TEXTE_FICHIER_ESSAI = `Essai de partage de ${NOM_APPLICATION}. Ce fichier ne contient aucune donnée.`;

export function partageDisponible(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

function nomErreur(erreur: unknown): string {
  return erreur instanceof DOMException ? erreur.name : erreur instanceof Error ? erreur.name : 'erreur';
}

export async function essayerPartageTexte(): Promise<DernierPartage> {
  const duree = chronometre();
  const fichier = new File([TEXTE_FICHIER_ESSAI], NOM_FICHIER_ESSAI, { type: 'text/plain' });
  noter('essai de partage (fichier texte) : clic reçu');
  let resultat: DernierPartage['resultat'] = 'reussi';
  let erreur: string | null = null;
  try {
    await navigator.share({ files: [fichier], title: NOM_FICHIER_ESSAI });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      resultat = 'annule';
    } else {
      resultat = 'refuse';
      erreur = nomErreur(e);
    }
  }
  const essai: DernierPartage = { date: new Date().toISOString(), nature: 'essai-texte', resultat, erreur, dureeMs: duree() };
  noter(`essai de partage (fichier texte) : ${resultat}${erreur ? ` (${erreur})` : ''}, ${essai.dureeMs} ms`);
  await ecrireDernierPartage(essai).catch(() => undefined);
  return essai;
}
