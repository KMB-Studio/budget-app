// Contenu en clair d'un espace (avant chiffrement / après déchiffrement).

import type Dexie from 'dexie';
import type { BaseKombien } from '../storage/db';
import { VERSION_SCHEMA_ACTUELLE, type TablesDonnees } from '../storage/migrations';
import { ErreurSauvegarde } from './errors';
import { decoderValeur, encoderValeur, type ValeurJson } from './serialisation';

export interface ContenuClair {
  versionSchema: number;
  tables: Record<string, ValeurJson[]>;
}

/** Nombre de lignes par table, pour l'aperçu avant restauration. */
export type ResumeContenu = Record<string, number>;

export function resumer(tables: Record<string, unknown[]>): ResumeContenu {
  const resume: ResumeContenu = {};
  for (const [nom, lignes] of Object.entries(tables)) {
    resume[nom] = lignes.length;
  }
  return resume;
}

/**
 * Lit toutes les tables d'une base en une seule lecture cohérente (aucune modification en cours de route).
 * `versionSchema` est la version de structure de la base lue (elle peut être plus ancienne que celle de l'application).
 */
export async function lireContenuBase(base: Dexie, versionSchema: number): Promise<ContenuClair> {
  const tables: Record<string, ValeurJson[]> = {};
  const lignesParTable = await base.transaction('r', base.tables, async () => {
    const lues: Record<string, unknown[]> = {};
    for (const table of base.tables) {
      lues[table.name] = await table.toArray();
    }
    return lues;
  });
  for (const [nom, lignes] of Object.entries(lignesParTable)) {
    const encodees: ValeurJson[] = [];
    for (const ligne of lignes) {
      encodees.push(await encoderValeur(ligne));
    }
    tables[nom] = encodees;
  }
  return { versionSchema, tables };
}

/** Lit toutes les tables d'un espace (structure à jour). */
export async function lireContenuEspace(base: BaseKombien): Promise<ContenuClair> {
  return lireContenuBase(base, VERSION_SCHEMA_ACTUELLE);
}

export function contenuVersTexte(contenu: ContenuClair): string {
  return JSON.stringify(contenu);
}

/** Lit un contenu en clair. Toute anomalie lève DONNEES_INCOHERENTES. */
export function texteVersContenu(texte: string): ContenuClair {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
  }
  if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
  }
  const o = brut as Record<string, unknown>;
  const version = o['versionSchema'];
  const tables = o['tables'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
  }
  if (tables === null || typeof tables !== 'object' || Array.isArray(tables)) {
    throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
  }
  const resultat: Record<string, ValeurJson[]> = {};
  for (const [nom, lignes] of Object.entries(tables)) {
    if (!Array.isArray(lignes)) {
      throw new ErreurSauvegarde('DONNEES_INCOHERENTES');
    }
    resultat[nom] = lignes as ValeurJson[];
  }
  return { versionSchema: version, tables: resultat };
}

/** Décode les lignes (dates, données binaires…) pour les écrire dans la base. */
export function decoderTables(tables: Record<string, ValeurJson[]>): TablesDonnees {
  const resultat: TablesDonnees = {};
  for (const [nom, lignes] of Object.entries(tables)) {
    resultat[nom] = lignes.map(decoderValeur);
  }
  return resultat;
}
