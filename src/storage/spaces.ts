// Espaces de données : « Mon budget » (réel), « Démonstration » et « Test ».
// Règle absolue (cahier des charges) : ne jamais mélanger démo, test et données réelles.
// Chaque espace a sa propre base IndexedDB, avec un nom différent.

import { BaseKombien, BaseMeta, NOM_BASE_META } from './db';
import { avecOperationProtegee } from './operations';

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
 * Les préférences de l'appareil liées à UN espace portent un nom qui se termine par « :<identifiant> »
 * (exemple : « derniereSauvegarde:reel »). Cette règle permet de les effacer avec leur espace, et seulement avec lui.
 */
export function estPreferenceDeLEspace(cle: string, id: IdEspace): boolean {
  return cle.endsWith(`:${id}`);
}

/**
 * Efface TOUT ce qui appartient à un espace, et rien d'autre :
 *  1. ses copies de sécurité temporaires (elles contiennent les données à effacer) ;
 *  2. ses données ;
 *  3. ses préférences propres (date de dernière sauvegarde…).
 * Les autres espaces, les réglages communs de l'appareil (thème, taille du texte) et les fichiers de
 * sauvegarde enregistrés par l'utilisateur ne sont jamais touchés.
 * Les copies sont supprimées en premier : si l'opération s'arrête en route, il reste au pire des données
 * (à effacer de nouveau), jamais une copie de données déjà effacées.
 */
async function effacerEspace(id: IdEspace): Promise<void> {
  await avecOperationProtegee(async () => {
    const meta = ouvrirMeta();
    await meta.instantanes.delete(id);
    const base = ouvrirEspace(id);
    await base.transaction('rw', base.tables, async () => {
      for (const table of base.tables) {
        await table.clear();
      }
    });
    const cles = (await meta.preferences.toCollection().primaryKeys()) as string[];
    await meta.preferences.bulkDelete(cles.filter((cle) => estPreferenceDeLEspace(cle, id)));
  });
}

/**
 * Réinitialise un espace de démonstration ou de test (données, copies temporaires et réglages propres à cet espace).
 * Le budget réel ne peut jamais être effacé par cette fonction : voir supprimerDonneesReelles.
 */
export async function reinitialiserEspace(id: IdEspace): Promise<void> {
  if (ESPACES[id].estReel) {
    throw new Error('Le budget réel ne peut pas être réinitialisé depuis cet écran.');
  }
  await effacerEspace(id);
}

/** Mot à écrire pour confirmer la suppression volontaire des données du budget réel. */
export const MOT_CONFIRMATION_SUPPRESSION = 'SUPPRIMER';

/** Vrai si la saisie est exactement le mot demandé (espaces autour et majuscules ignorés). */
export function confirmationSuppressionValide(saisie: string): boolean {
  return saisie.trim().toLocaleUpperCase('fr-FR') === MOT_CONFIRMATION_SUPPRESSION;
}

/**
 * Suppression VOLONTAIRE des données du budget réel (cahier des charges §15).
 * Exige la confirmation écrite, même si l'écran l'a déjà demandée : on ne l'appelle jamais « par erreur ».
 * Efface aussi les copies de sécurité temporaires de cet espace. Ne touche ni aux autres espaces, ni aux
 * fichiers de sauvegarde enregistrés par l'utilisateur.
 */
export async function supprimerDonneesReelles(confirmation: string): Promise<void> {
  if (!confirmationSuppressionValide(confirmation)) {
    throw new Error('Confirmation manquante : les données n\'ont pas été supprimées.');
  }
  await effacerEspace('reel');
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
