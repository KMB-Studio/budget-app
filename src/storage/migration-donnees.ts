// Mise à jour de la STRUCTURE des données d'un espace quand l'application évolue (« migration »).
//
// Garanties (cahier des charges §15 : « mises à jour sans perte de données », « sauvegarde avant migration ») :
//  - on examine la base SANS la modifier ; on refuse sans rien changer si elle vient d'une version PLUS RÉCENTE ;
//  - avant toute migration, une copie de sécurité temporaire est faite (voir copies.ts) ;
//  - la migration est « tout ou rien » (transaction du navigateur) : si elle échoue, la base reste telle quelle ;
//  - l'utilisateur peut, pour le budget réel, créer d'abord une sauvegarde chiffrée (écran de mise à jour).
//
// Il n'existe pour l'instant qu'UNE version de structure : aucune migration réelle n'a encore lieu.
// Ce mécanisme sert dès la première (étape 3) et est testé avec une fausse migration (tests/unit/migration-donnees.test.ts).

import Dexie from 'dexie';
import { contenuVersTexte, lireContenuBase, type ContenuClair } from '../backup/contenu';
import { ErreurSauvegarde } from '../backup/errors';
import type { BaseKombien, BaseMeta } from './db';
import { VERSION_SCHEMA_ACTUELLE } from './migrations';
import { avecOperationProtegee } from './operations';
import { ESPACES, IDS_ESPACES, ouvrirEspace, ouvrirMeta, type IdEspace } from './spaces';

export type StatutBase = 'absente' | 'a-jour' | 'a-migrer' | 'trop-recente';

export interface DiagnosticBase {
  statut: StatutBase;
  /** Version de structure trouvée sur l'appareil, ou null si la base n'existe pas encore. */
  versionInstallee: number | null;
  versionCible: number;
}

/** Ouvre la base telle qu'elle est (sans la modifier ni la créer) et lit sa version de structure. */
async function lireVersionInstallee(nomBase: string): Promise<number | null> {
  if (!(await Dexie.exists(nomBase))) {
    return null;
  }
  const brute = new Dexie(nomBase);
  try {
    await brute.open();
    return brute.verno;
  } finally {
    brute.close();
  }
}

/** Compare la structure trouvée sur l'appareil à celle que l'application attend. N'écrit rien. */
export async function diagnostiquerBase(
  nomBase: string,
  versionCible: number = VERSION_SCHEMA_ACTUELLE,
): Promise<DiagnosticBase> {
  const versionInstallee = await lireVersionInstallee(nomBase);
  let statut: StatutBase = 'a-jour';
  if (versionInstallee === null) {
    statut = 'absente';
  } else if (versionInstallee > versionCible) {
    statut = 'trop-recente';
  } else if (versionInstallee < versionCible) {
    statut = 'a-migrer';
  }
  return { statut, versionInstallee, versionCible };
}

/** Diagnostic des trois espaces. */
export async function diagnostiquerEspaces(
  versionCible: number = VERSION_SCHEMA_ACTUELLE,
): Promise<Record<IdEspace, DiagnosticBase>> {
  const [reel, demo, test] = await Promise.all(
    IDS_ESPACES.map((id) => diagnostiquerBase(ESPACES[id].nomBase, versionCible)),
  );
  return { reel: reel!, demo: demo!, test: test! };
}

/** Lit le contenu d'une base AVEC SON ANCIENNE STRUCTURE (avant migration), pour le sauvegarder. */
export async function lireContenuAvantMigration(nomBase: string): Promise<ContenuClair> {
  const brute = new Dexie(nomBase);
  try {
    await brute.open();
    return await lireContenuBase(brute, brute.verno);
  } finally {
    brute.close();
  }
}

/**
 * Applique la migration d'un espace : copie de sécurité temporaire d'abord, puis ouverture de la base à la
 * nouvelle structure (le navigateur applique alors la migration, tout ou rien).
 * `base` doit être la base de cet espace, pas encore ouverte.
 */
export async function appliquerMigration(
  espace: IdEspace,
  base: BaseKombien,
  meta: BaseMeta = ouvrirMeta(),
  maintenant: Date = new Date(),
  versionCible: number = VERSION_SCHEMA_ACTUELLE,
): Promise<'migree' | 'inutile'> {
  const diagnostic = await diagnostiquerBase(base.name, versionCible);
  if (diagnostic.statut === 'trop-recente') {
    throw new ErreurSauvegarde('DONNEES_TROP_RECENTES');
  }
  if (diagnostic.statut !== 'a-migrer') {
    return 'inutile';
  }
  return avecOperationProtegee(async () => {
    const contenu = await lireContenuAvantMigration(base.name);
    await meta.instantanes.put({
      espace,
      creeLe: maintenant.toISOString(),
      contenu: contenuVersTexte(contenu),
      motif: 'migration',
    });
    try {
      await base.open();
    } catch {
      base.close();
      throw new ErreurSauvegarde('MIGRATION_ECHOUEE');
    }
    return 'migree' as const;
  });
}

/** Migre un espace avec les réglages de l'application. */
export function migrerEspace(espace: IdEspace): Promise<'migree' | 'inutile'> {
  return appliquerMigration(espace, ouvrirEspace(espace));
}
