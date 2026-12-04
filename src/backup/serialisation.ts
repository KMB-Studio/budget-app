// Conversion des lignes de la base en texte JSON, sans perte.
// JSON ne sait pas écrire les dates ni les données binaires (photos de tickets plus tard) :
// elles sont donc « étiquetées » avec la clé spéciale $kombien.

import { base64VersOctets, octetsVersBase64 } from './base64';
import { ErreurSauvegarde } from './errors';

export type ValeurJson = null | boolean | number | string | ValeurJson[] | { [cle: string]: ValeurJson };

const ETIQUETTE = '$kombien';

export async function encoderValeur(valeur: unknown): Promise<ValeurJson> {
  if (valeur === null || valeur === undefined) {
    return null;
  }
  switch (typeof valeur) {
    case 'boolean':
    case 'string':
      return valeur;
    case 'number':
      if (!Number.isFinite(valeur)) {
        throw new ErreurSauvegarde('DONNEES_INCOHERENTES', 'Une valeur numérique impossible à sauvegarder a été trouvée.');
      }
      return valeur;
    case 'object':
      break;
    default:
      throw new ErreurSauvegarde('DONNEES_INCOHERENTES', 'Un type de donnée impossible à sauvegarder a été trouvé.');
  }

  if (valeur instanceof Date) {
    if (Number.isNaN(valeur.getTime())) {
      throw new ErreurSauvegarde('DONNEES_INCOHERENTES', 'Une date invalide a été trouvée.');
    }
    return { [ETIQUETTE]: 'date', v: valeur.toISOString() };
  }
  if (valeur instanceof Uint8Array) {
    return { [ETIQUETTE]: 'octets', v: octetsVersBase64(valeur) };
  }
  if (valeur instanceof ArrayBuffer) {
    return { [ETIQUETTE]: 'octets', v: octetsVersBase64(new Uint8Array(valeur)) };
  }
  if (typeof Blob !== 'undefined' && valeur instanceof Blob) {
    const octets = new Uint8Array(await valeur.arrayBuffer());
    return { [ETIQUETTE]: 'blob', type: valeur.type, v: octetsVersBase64(octets) };
  }
  if (Array.isArray(valeur)) {
    const resultat: ValeurJson[] = [];
    for (const element of valeur) {
      resultat.push(await encoderValeur(element));
    }
    return resultat;
  }

  const objet = valeur as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(objet, ETIQUETTE)) {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES', `Le nom de champ « ${ETIQUETTE} » est réservé.`);
  }
  const resultat: { [cle: string]: ValeurJson } = {};
  for (const [cle, element] of Object.entries(objet)) {
    if (element === undefined) {
      continue;
    }
    verifierNomDeChamp(cle);
    resultat[cle] = await encoderValeur(element);
  }
  return resultat;
}

export function decoderValeur(valeur: ValeurJson): unknown {
  if (valeur === null || typeof valeur !== 'object') {
    return valeur;
  }
  if (Array.isArray(valeur)) {
    return valeur.map(decoderValeur);
  }
  const etiquette = valeur[ETIQUETTE];
  if (etiquette !== undefined) {
    const contenu = valeur['v'];
    if (etiquette === 'date' && typeof contenu === 'string') {
      const date = new Date(contenu);
      if (Number.isNaN(date.getTime())) {
        throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
      }
      return date;
    }
    if ((etiquette === 'octets' || etiquette === 'blob') && typeof contenu === 'string') {
      const octets = base64VersOctets(contenu);
      if (!octets) {
        throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
      }
      if (etiquette === 'octets') {
        return octets;
      }
      const type = valeur['type'];
      return new Blob([octets as BlobPart], { type: typeof type === 'string' ? type : '' });
    }
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
  }
  const resultat: Record<string, unknown> = {};
  for (const [cle, element] of Object.entries(valeur)) {
    verifierNomDeChamp(cle);
    resultat[cle] = decoderValeur(element);
  }
  return resultat;
}

/** Refuse les noms de champ dangereux (un fichier modifié à la main ne doit pas pouvoir fausser les objets). */
function verifierNomDeChamp(cle: string): void {
  if (cle === '__proto__' || cle === 'constructor' || cle === 'prototype') {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES', `Le nom de champ « ${cle} » est interdit.`);
  }
}
