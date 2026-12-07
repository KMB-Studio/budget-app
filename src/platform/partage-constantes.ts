// Constantes partagées entre l'application et son service worker pour la réception d'un fichier par « Partager » (Android).
// Aucun import d'interface ici : ce fichier est aussi chargé par le service worker.

/** Taille maximale d'un fichier de sauvegarde accepté (même limite pour un fichier choisi, ouvert ou partagé). */
export const TAILLE_MAX_FICHIER = 500 * 1024 * 1024;

/** Adresse (relative à la portée de l'application) à laquelle Android envoie le fichier partagé ; le service worker l'intercepte. */
export const CHEMIN_PARTAGE = 'partage-recu';

/** Paramètre d'adresse ajouté par le service worker : « 1 » = fichier gardé, sinon nom de l'échec. */
export const PARAMETRE_PARTAGE = 'partage';

/** Nom du champ du formulaire de partage (déclaré dans le manifeste). */
export const CHAMP_PARTAGE = 'fichier';

/** Cache temporaire où le service worker pose le fichier partagé, le temps que la page le lise. Vidé dès la lecture et à chaque démarrage normal. */
export const CACHE_PARTAGE = 'kombien-partage-recu';

export type EchecPartage = 'vide' | 'trop-gros' | 'erreur';

export function clePartage(portee: string): string {
  return new URL(`${CHEMIN_PARTAGE}/fichier`, portee).href;
}

export const ENTETE_NOM = 'x-kombien-nom';
export const ENTETE_NOMBRE = 'x-kombien-nombre';
export const ENTETE_RECU_A = 'x-kombien-recu-a';
