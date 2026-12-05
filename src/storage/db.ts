// Bases de données locales (IndexedDB, via Dexie).
// Une base par espace (budget réel, démonstration, test) + une petite base « meta »
// pour les préférences de l'appareil. Les noms sont distincts : les espaces ne se mélangent jamais.

import Dexie, { type Table, type Transaction } from 'dexie';

/** Réglage propre à un espace (fait partie des données sauvegardées). */
export interface Parametre {
  cle: string;
  valeur: unknown;
}

/** Une version de la structure d'un espace (tables et index), avec la mise à jour des données qui l'accompagne. */
export interface VersionStructure {
  version: number;
  stores: Record<string, string | null>;
  /** Transforme les données de la version précédente. Tout ou rien : si elle échoue, rien ne change. */
  upgrade?: (transaction: Transaction) => void | Promise<void>;
}

/**
 * Versions de la structure d'un espace, de la plus ancienne à la plus récente.
 * Pour la faire évoluer, voir migrations/index.ts. Le paramètre `versions` du constructeur
 * ne sert qu'aux tests (fausse migration).
 */
export const VERSIONS_STRUCTURE: VersionStructure[] = [{ version: 1, stores: { parametres: 'cle' } }];

/** Base de données d'un espace. Les tables métier (revenus, dépenses…) arriveront aux étapes suivantes. */
export class BaseKombien extends Dexie {
  parametres!: Table<Parametre, string>;

  constructor(nom: string, versions: VersionStructure[] = VERSIONS_STRUCTURE) {
    super(nom);
    for (const declaration of versions) {
      const version = this.version(declaration.version).stores(declaration.stores);
      if (declaration.upgrade) {
        version.upgrade(declaration.upgrade);
      }
    }
  }
}

/** Préférence propre à l'appareil (thème, taille du texte, espace actif, dates de sauvegarde…). */
export interface Preference {
  cle: string;
  valeur: unknown;
}

/** Raison pour laquelle une copie de sécurité temporaire a été faite. */
export type MotifCopie = 'restauration' | 'migration';

/**
 * Copie de sécurité TEMPORAIRE, faite par l'application juste avant une opération risquée
 * (restauration, mise à jour de la structure des données), pour pouvoir revenir en arrière.
 * Elle n'a rien à voir avec les sauvegardes que l'utilisateur enregistre lui-même : celles-ci
 * ne sont jamais lues, déplacées ni supprimées par l'application.
 * Supprimée automatiquement après JOURS_CONSERVATION_COPIES_TEMPORAIRES jours.
 */
export interface Instantane {
  espace: string;
  creeLe: string;
  /** Contenu complet de l'espace avant l'opération (format interne, NON chiffré, sur l'appareil seulement). */
  contenu: string;
  /** Absent sur les copies faites par la version 0.1.0 : c'étaient toutes des copies d'avant restauration. */
  motif?: MotifCopie;
}

/** Base « meta » : réglages de l'appareil, indépendants des espaces. */
export class BaseMeta extends Dexie {
  preferences!: Table<Preference, string>;
  instantanes!: Table<Instantane, string>;

  constructor(nom: string) {
    super(nom);
    this.version(1).stores({
      preferences: 'cle',
      instantanes: 'espace',
    });
  }
}

export const NOM_BASE_META = 'kombien-meta';
