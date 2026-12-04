// Bases de données locales (IndexedDB, via Dexie).
// Une base par espace (budget réel, démonstration, test) + une petite base « meta »
// pour les préférences de l'appareil. Les noms sont distincts : les espaces ne se mélangent jamais.

import Dexie, { type Table } from 'dexie';

/** Réglage propre à un espace (fait partie des données sauvegardées). */
export interface Parametre {
  cle: string;
  valeur: unknown;
}

/** Base de données d'un espace. Les tables métier (revenus, dépenses…) arriveront aux étapes suivantes. */
export class BaseKombien extends Dexie {
  parametres!: Table<Parametre, string>;

  constructor(nom: string) {
    super(nom);
    // Version 1 de la structure. Pour la faire évoluer, voir migrations/index.ts.
    this.version(1).stores({
      parametres: 'cle',
    });
  }
}

/** Préférence propre à l'appareil (thème, taille du texte, espace actif, dates de sauvegarde…). */
export interface Preference {
  cle: string;
  valeur: unknown;
}

/** Copie de sécurité faite juste avant une restauration, pour pouvoir l'annuler. */
export interface Instantane {
  espace: string;
  creeLe: string;
  /** Contenu complet de l'espace avant restauration (format interne, non chiffré, sur l'appareil seulement). */
  contenu: string;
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
