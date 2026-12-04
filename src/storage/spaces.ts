// Espaces de données : « Mon budget » (réel), « Démonstration » et « Test ».
// Règle absolue (cahier des charges) : ne jamais mélanger démo, test et données réelles.
// Chaque espace a sa propre base IndexedDB, avec un nom différent.

import { BaseKombien, BaseMeta, NOM_BASE_META } from './db';

export type IdEspace = 'reel' | 'demo' | 'test';

export interface InfoEspace {
  id: IdEspace;
  libelle: string;
  description: string;
  nomBase: string;
  /** Vrai uniquement pour le budget réel. */
  estReel: boolean;
}

export const ESPACES: Record<IdEspace, InfoEspace> = {
  reel: {
    id: 'reel',
    libelle: 'Mon budget',
    description: 'Vos vraies données. C\'est l\'espace à utiliser au quotidien.',
    nomBase: 'kombien-reel',
    estReel: true,
  },
  demo: {
    id: 'demo',
    libelle: 'Démonstration',
    description: 'Pour découvrir l\'application avec des exemples. Rien de réel ici.',
    nomBase: 'kombien-demo',
    estReel: false,
  },
  test: {
    id: 'test',
    libelle: 'Test',
    description: 'Pour essayer librement sans risque pour votre budget réel.',
    nomBase: 'kombien-test',
    estReel: false,
  },
};

export const IDS_ESPACES: IdEspace[] = ['reel', 'demo', 'test'];
export const ESPACE_PAR_DEFAUT: IdEspace = 'reel';

export function estIdEspace(valeur: unknown): valeur is IdEspace {
  return typeof valeur === 'string' && (IDS_ESPACES as string[]).includes(valeur);
}

const basesOuvertes = new Map<IdEspace, BaseKombien>();
let baseMeta: BaseMeta | null = null;

/** Base de données d'un espace (ouverte une seule fois). */
export function ouvrirEspace(id: IdEspace): BaseKombien {
  let base = basesOuvertes.get(id);
  if (!base) {
    base = new BaseKombien(ESPACES[id].nomBase);
    basesOuvertes.set(id, base);
  }
  return base;
}

/** Base des préférences de l'appareil. */
export function ouvrirMeta(): BaseMeta {
  baseMeta ??= new BaseMeta(NOM_BASE_META);
  return baseMeta;
}

/**
 * Efface toutes les données d'un espace de démonstration ou de test.
 * Le budget réel ne peut jamais être effacé par cette fonction.
 */
export async function reinitialiserEspace(id: IdEspace): Promise<void> {
  if (ESPACES[id].estReel) {
    throw new Error('Le budget réel ne peut pas être réinitialisé depuis cet écran.');
  }
  const base = ouvrirEspace(id);
  await base.transaction('rw', base.tables, async () => {
    for (const table of base.tables) {
      await table.clear();
    }
  });
  await ouvrirMeta().instantanes.delete(id);
}

/** Ferme toutes les bases ouvertes (utilisé par les tests). */
export function fermerToutesLesBases(): void {
  for (const base of basesOuvertes.values()) {
    base.close();
  }
  basesOuvertes.clear();
  baseMeta?.close();
  baseMeta = null;
}
