// Chiffrement des sauvegardes : AES-256-GCM, clé dérivée du mot de passe par PBKDF2-HMAC-SHA256.
// Tout se passe sur l'appareil avec l'API WebCrypto du navigateur : aucune bibliothèque, aucun serveur.
// Sans le mot de passe, la sauvegarde est impossible à rouvrir (même pour nous).

import { octetsVersBase64, base64VersOctets } from './base64';
import { ErreurSauvegarde } from './errors';
import {
  enteteCanonique,
  ITERATIONS_PAR_DEFAUT,
  LONGUEUR_IV,
  LONGUEUR_MIN_MOT_DE_PASSE,
  LONGUEUR_SEL,
  NOM_ALGORITHME,
  NOM_DERIVATION,
  NOM_FORMAT,
  VERSION_FORMAT,
  type EnteteSauvegarde,
  type FichierSauvegarde,
} from './format';
import type { IdEspace } from '../storage/spaces';

const encodeur = new TextEncoder();

function subtle(): SubtleCrypto {
  const api = globalThis.crypto?.subtle;
  if (!api) {
    throw new ErreurSauvegarde('CHIFFREMENT_INDISPONIBLE');
  }
  return api;
}

/** Vérifie la longueur minimale du mot de passe (8 caractères). */
export function verifierMotDePasse(motDePasse: string): void {
  if ([...motDePasse].length < LONGUEUR_MIN_MOT_DE_PASSE) {
    throw new ErreurSauvegarde('MOT_DE_PASSE_TROP_COURT');
  }
}

async function deriverCle(motDePasse: string, sel: Uint8Array, iterations: number): Promise<CryptoKey> {
  const api = subtle();
  // Normalisation Unicode : un « é » saisi sur iPhone ou sur PC donne exactement la même clé.
  const matiere = await api.importKey('raw', encodeur.encode(motDePasse.normalize('NFKC')), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return api.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sel as BufferSource, iterations },
    matiere,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export interface OptionsChiffrement {
  clair: Uint8Array;
  motDePasse: string;
  espace: IdEspace;
  versionSchema: number;
  versionApplication: string;
  /** Réservé aux tests (rapidité). En production : 600 000. */
  iterations?: number;
  maintenant?: Date;
}

export async function chiffrerSauvegarde(options: OptionsChiffrement): Promise<FichierSauvegarde> {
  verifierMotDePasse(options.motDePasse);
  const api = subtle();
  const iterations = options.iterations ?? ITERATIONS_PAR_DEFAUT;
  const sel = globalThis.crypto.getRandomValues(new Uint8Array(LONGUEUR_SEL));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(LONGUEUR_IV));

  const entete: EnteteSauvegarde = {
    format: NOM_FORMAT,
    versionFormat: VERSION_FORMAT,
    algorithme: NOM_ALGORITHME,
    derivation: { nom: NOM_DERIVATION, iterations, sel: octetsVersBase64(sel) },
    iv: octetsVersBase64(iv),
    compression: 'aucune',
    espace: options.espace,
    versionSchema: options.versionSchema,
    versionApplication: options.versionApplication,
    creeLe: (options.maintenant ?? new Date()).toISOString(),
  };

  const cle = await deriverCle(options.motDePasse, sel, iterations);
  const chiffre = await api.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
      additionalData: encodeur.encode(enteteCanonique(entete)),
      tagLength: 128,
    },
    cle,
    options.clair as BufferSource,
  );
  return { entete, contenu: octetsVersBase64(new Uint8Array(chiffre)) };
}

/**
 * Déchiffre le contenu. Un mauvais mot de passe, un contenu abîmé ou un en-tête modifié
 * donnent tous la même erreur (c'est voulu : on ne révèle rien de plus).
 */
export async function dechiffrerSauvegarde(fichier: FichierSauvegarde, motDePasse: string): Promise<Uint8Array> {
  const api = subtle();
  const { entete } = fichier;
  const sel = base64VersOctets(entete.derivation.sel);
  const iv = base64VersOctets(entete.iv);
  const chiffre = base64VersOctets(fichier.contenu);
  if (!sel || !iv || !chiffre) {
    throw new ErreurSauvegarde('FICHIER_INVALIDE');
  }
  const cle = await deriverCle(motDePasse, sel, entete.derivation.iterations);
  try {
    const clair = await api.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as BufferSource,
        additionalData: encodeur.encode(enteteCanonique(entete)),
        tagLength: 128,
      },
      cle,
      chiffre as BufferSource,
    );
    return new Uint8Array(clair);
  } catch {
    throw new ErreurSauvegarde('MOT_DE_PASSE_INCORRECT');
  }
}
