// Format du fichier de sauvegarde « .kombien ».
// C'est un fichier texte JSON : un en-tête lisible (versions, algorithme, espace, date)
// puis le contenu chiffré. L'en-tête est « authentifié » : si quelqu'un le modifie,
// le déchiffrement échoue. Description complète : docs/format-sauvegarde.md

import { base64VersOctets } from './base64';
import { NOM_APPLICATION } from '../config/identite';
import { ErreurSauvegarde } from './errors';
import { estIdEspace, type IdEspace } from '../storage/spaces';
import { VERSION_SCHEMA_ACTUELLE } from '../storage/migrations';

export const NOM_FORMAT = 'kombien-sauvegarde';
export const VERSION_FORMAT = 1;
export const EXTENSION_FICHIER = '.kombien';
export const NOM_ALGORITHME = 'AES-256-GCM';
export const NOM_DERIVATION = 'PBKDF2-HMAC-SHA256';

/** Nombre d'itérations de dérivation recommandé (OWASP 2023 pour PBKDF2-HMAC-SHA256). */
export const ITERATIONS_PAR_DEFAUT = 600_000;
/** Bornes acceptées à la lecture d'un fichier (protège contre un fichier piégé qui bloquerait l'appareil). */
export const ITERATIONS_MIN = 1_000;
export const ITERATIONS_MAX = 10_000_000;

export const LONGUEUR_SEL = 16;
export const LONGUEUR_IV = 12;
export const LONGUEUR_MIN_MOT_DE_PASSE = 8;

export interface EnteteSauvegarde {
  format: typeof NOM_FORMAT;
  versionFormat: number;
  algorithme: typeof NOM_ALGORITHME;
  derivation: {
    nom: typeof NOM_DERIVATION;
    iterations: number;
    /** Sel aléatoire, en base64. */
    sel: string;
  };
  /** Vecteur d'initialisation aléatoire, en base64. */
  iv: string;
  compression: 'aucune';
  espace: IdEspace;
  versionSchema: number;
  versionApplication: string;
  creeLe: string;
}

export interface FichierSauvegarde {
  entete: EnteteSauvegarde;
  /** Données chiffrées (avec leur code d'authentification), en base64. */
  contenu: string;
}

/**
 * Écriture canonique de l'en-tête : ordre des champs fixe, quel que soit l'ordre dans le fichier.
 * C'est ce texte qui est « authentifié » lors du chiffrement.
 */
export function enteteCanonique(entete: EnteteSauvegarde): string {
  return JSON.stringify({
    format: entete.format,
    versionFormat: entete.versionFormat,
    algorithme: entete.algorithme,
    derivation: {
      nom: entete.derivation.nom,
      iterations: entete.derivation.iterations,
      sel: entete.derivation.sel,
    },
    iv: entete.iv,
    compression: entete.compression,
    espace: entete.espace,
    versionSchema: entete.versionSchema,
    versionApplication: entete.versionApplication,
    creeLe: entete.creeLe,
  });
}

/** Texte du fichier à enregistrer. */
export function ecrireFichier(fichier: FichierSauvegarde): string {
  const e = fichier.entete;
  return JSON.stringify(
    {
      format: e.format,
      versionFormat: e.versionFormat,
      algorithme: e.algorithme,
      derivation: { nom: e.derivation.nom, iterations: e.derivation.iterations, sel: e.derivation.sel },
      iv: e.iv,
      compression: e.compression,
      espace: e.espace,
      versionSchema: e.versionSchema,
      versionApplication: e.versionApplication,
      creeLe: e.creeLe,
      contenu: fichier.contenu,
    },
    null,
    1,
  );
}

function invalide(): never {
  throw new ErreurSauvegarde('FICHIER_INVALIDE');
}

function texteNonVide(valeur: unknown): string {
  return typeof valeur === 'string' && valeur.length > 0 ? valeur : invalide();
}

function entierPositif(valeur: unknown): number {
  return typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= 1 ? valeur : invalide();
}

function exigerLongueurBase64(texte: string, longueur: number): void {
  const octets = base64VersOctets(texte);
  if (!octets || octets.length !== longueur) {
    invalide();
  }
}

/**
 * Lit et vérifie un fichier de sauvegarde SANS mot de passe.
 * Refuse les fichiers invalides, trop récents ou aux réglages suspects.
 */
export function lireFichier(texte: string): FichierSauvegarde {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return invalide();
  }
  if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) {
    return invalide();
  }
  const o = brut as Record<string, unknown>;

  if (o['format'] !== NOM_FORMAT) {
    return invalide();
  }
  const versionFormat = entierPositif(o['versionFormat']);
  if (versionFormat > VERSION_FORMAT) {
    throw new ErreurSauvegarde('FORMAT_TROP_RECENT');
  }
  if (o['algorithme'] !== NOM_ALGORITHME || o['compression'] !== 'aucune') {
    throw new ErreurSauvegarde('PARAMETRES_REFUSES');
  }

  const derivation = o['derivation'];
  if (derivation === null || typeof derivation !== 'object') {
    return invalide();
  }
  const d = derivation as Record<string, unknown>;
  if (d['nom'] !== NOM_DERIVATION) {
    throw new ErreurSauvegarde('PARAMETRES_REFUSES');
  }
  const iterations = entierPositif(d['iterations']);
  if (iterations < ITERATIONS_MIN || iterations > ITERATIONS_MAX) {
    throw new ErreurSauvegarde('PARAMETRES_REFUSES');
  }
  const sel = texteNonVide(d['sel']);
  exigerLongueurBase64(sel, LONGUEUR_SEL);
  const iv = texteNonVide(o['iv']);
  exigerLongueurBase64(iv, LONGUEUR_IV);

  const espace = o['espace'];
  if (!estIdEspace(espace)) {
    return invalide();
  }
  const versionSchema = entierPositif(o['versionSchema']);
  if (versionSchema > VERSION_SCHEMA_ACTUELLE) {
    throw new ErreurSauvegarde('SCHEMA_TROP_RECENT');
  }
  const versionApplication = texteNonVide(o['versionApplication']);
  const creeLe = texteNonVide(o['creeLe']);
  if (Number.isNaN(new Date(creeLe).getTime())) {
    return invalide();
  }
  const contenu = texteNonVide(o['contenu']);
  if (!base64VersOctets(contenu)) {
    return invalide();
  }

  return {
    entete: {
      format: NOM_FORMAT,
      versionFormat,
      algorithme: NOM_ALGORITHME,
      derivation: { nom: NOM_DERIVATION, iterations, sel },
      iv,
      compression: 'aucune',
      espace,
      versionSchema,
      versionApplication,
      creeLe,
    },
    contenu,
  };
}

function deuxChiffres(n: number): string {
  return String(n).padStart(2, '0');
}

/** Date du calendrier LOCAL de l'utilisateur au format AAAA-MM-JJ (jamais l'heure UTC). */
export function dateLocaleIso(date: Date): string {
  return `${date.getFullYear()}-${deuxChiffres(date.getMonth() + 1)}-${deuxChiffres(date.getDate())}`;
}

/** Début du nom de fichier selon l'espace : « KOMBIEN » (Mon budget), « DEMO » ou « TEST ». Jamais le nom personnalisé de l'espace. */
export function prefixeFichier(espace: IdEspace): string {
  if (espace === 'demo') {
    return 'DEMO';
  }
  if (espace === 'test') {
    return 'TEST';
  }
  return NOM_APPLICATION.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Nom du fichier proposé à l'enregistrement, avec la date française (JJ-MM-AA) et l'heure LOCALES,
 * par exemple « KOMBIEN-06-12-26-14h30.kombien », « TEST-06-12-26-14h30.kombien » ou « DEMO-06-12-26-14h30.kombien ».
 * Aucune information personnelle : ni nom d'espace choisi par l'utilisateur, ni montant, ni nom d'appareil.
 */
export function nomFichierSauvegarde(espace: IdEspace, date: Date): string {
  const jour = deuxChiffres(date.getDate());
  const mois = deuxChiffres(date.getMonth() + 1);
  const annee = deuxChiffres(date.getFullYear() % 100);
  const heure = deuxChiffres(date.getHours());
  const minute = deuxChiffres(date.getMinutes());
  return `${prefixeFichier(espace)}-${jour}-${mois}-${annee}-${heure}h${minute}${EXTENSION_FICHIER}`;
}
