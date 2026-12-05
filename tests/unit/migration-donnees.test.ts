import { describe, expect, it } from 'vitest';
import { creerSauvegardeDepuisContenu } from '../../src/backup/export';
import { examinerFichier, ouvrirSauvegarde } from '../../src/backup/restore';
import { BaseKombien, type VersionStructure } from '../../src/storage/db';
import { lireCopie } from '../../src/storage/copies';
import {
  appliquerMigration,
  diagnostiquerBase,
  lireContenuAvantMigration,
} from '../../src/storage/migration-donnees';
import { ouvrirMeta } from '../../src/storage/spaces';
import type { MigrationDonnees } from '../../src/storage/migrations';
import { texteVersContenu } from '../../src/backup/contenu';

// Fausse « version 2 » de la structure : une nouvelle table + un champ ajouté aux réglages existants.
const V1: VersionStructure = { version: 1, stores: { parametres: 'cle' } };
const V2: VersionStructure = {
  version: 2,
  stores: { parametres: 'cle', exemples: 'id' },
  upgrade: async (transaction) => {
    await transaction.table('parametres').toCollection().modify((ligne: Record<string, unknown>) => {
      ligne['v2'] = true;
    });
  },
};
const V2_QUI_ECHOUE: VersionStructure = {
  version: 2,
  stores: { parametres: 'cle', exemples: 'id' },
  upgrade: () => {
    throw new Error('migration défectueuse (test)');
  },
};

const NOM = 'kombien-test-migration';
const MAINTENANT = new Date('2026-12-05T10:00:00.000Z');

async function creerBaseV1AvecDonnees(): Promise<void> {
  const v1 = new BaseKombien(NOM, [V1]);
  await v1.parametres.bulkPut([
    { cle: 'nomAffiche', valeur: 'Budget exemple' },
    { cle: 'date', valeur: new Date('2026-12-04T10:00:00.000Z') },
    { cle: 'octets', valeur: new Uint8Array([1, 2, 3]) },
  ]);
  v1.close();
}

describe('diagnostic de la structure des données', () => {
  it('distingue base absente, à jour, à mettre à jour et trop récente', async () => {
    expect((await diagnostiquerBase(NOM, 1)).statut).toBe('absente');
    await creerBaseV1AvecDonnees();
    expect(await diagnostiquerBase(NOM, 1)).toEqual({ statut: 'a-jour', versionInstallee: 1, versionCible: 1 });
    expect(await diagnostiquerBase(NOM, 2)).toEqual({ statut: 'a-migrer', versionInstallee: 1, versionCible: 2 });
    expect((await diagnostiquerBase(NOM, 0)).statut).toBe('trop-recente');
  });

  it('ne modifie rien et ne crée rien en examinant', async () => {
    expect((await diagnostiquerBase('kombien-inexistante', 1)).statut).toBe('absente');
    expect((await diagnostiquerBase('kombien-inexistante', 1)).statut).toBe('absente');
    await creerBaseV1AvecDonnees();
    await diagnostiquerBase(NOM, 2);
    expect(await diagnostiquerBase(NOM, 1)).toMatchObject({ versionInstallee: 1 });
    const v1 = new BaseKombien(NOM, [V1]);
    expect(await v1.parametres.count()).toBe(3);
    v1.close();
  });
});

describe('mise à jour de la structure avec copie de sécurité', () => {
  it('fait une copie temporaire des données d\'AVANT, puis met à jour sans rien perdre', async () => {
    await creerBaseV1AvecDonnees();
    const v2 = new BaseKombien(NOM, [V1, V2]);
    expect(await appliquerMigration('reel', v2, ouvrirMeta(), MAINTENANT, 2)).toBe('migree');

    // La copie existe, elle est marquée « avant la mise à jour », et contient l'ancienne structure et les anciennes données.
    const copie = await lireCopie(ouvrirMeta(), 'reel');
    expect(copie).toMatchObject({ motif: 'migration', creeLe: MAINTENANT.toISOString() });
    const ligne = await ouvrirMeta().instantanes.get('reel');
    const contenu = texteVersContenu(ligne!.contenu);
    expect(contenu.versionSchema).toBe(1);
    expect(contenu.tables['parametres']).toHaveLength(3);
    expect(JSON.stringify(contenu)).toContain('Budget exemple');
    expect(JSON.stringify(contenu)).not.toContain('"v2"');

    // Les données sont toutes là, mises à niveau, avec leurs dates et leurs octets.
    const lignes = await v2.parametres.orderBy('cle').toArray();
    expect(lignes.map((l) => l.cle)).toEqual(['date', 'nomAffiche', 'octets']);
    expect(lignes.every((l) => (l as unknown as Record<string, unknown>)['v2'] === true)).toBe(true);
    expect(lignes.find((l) => l.cle === 'date')?.valeur).toEqual(new Date('2026-12-04T10:00:00.000Z'));
    expect(lignes.find((l) => l.cle === 'octets')?.valeur).toEqual(new Uint8Array([1, 2, 3]));
    expect((await diagnostiquerBase(NOM, 2)).statut).toBe('a-jour');
    v2.close();
  });

  it('si la migration échoue, rien ne change : les données restent à l\'ancienne version et la copie existe', async () => {
    await creerBaseV1AvecDonnees();
    const v2 = new BaseKombien(NOM, [V1, V2_QUI_ECHOUE]);
    await expect(appliquerMigration('reel', v2, ouvrirMeta(), MAINTENANT, 2)).rejects.toMatchObject({ code: 'MIGRATION_ECHOUEE' });

    expect(await diagnostiquerBase(NOM, 2)).toMatchObject({ statut: 'a-migrer', versionInstallee: 1 });
    const v1 = new BaseKombien(NOM, [V1]);
    expect(await v1.parametres.count()).toBe(3);
    expect((await v1.parametres.get('nomAffiche'))?.valeur).toBe('Budget exemple');
    v1.close();
    expect(await lireCopie(ouvrirMeta(), 'reel')).toMatchObject({ motif: 'migration' });
  });

  it('refuse sans rien modifier des données venues d\'une version PLUS RÉCENTE', async () => {
    const v2 = new BaseKombien(NOM, [V1, V2]);
    await v2.parametres.put({ cle: 'nomAffiche', valeur: 'Données du futur' });
    v2.close();

    const ancienne = new BaseKombien(NOM, [V1]);
    await expect(appliquerMigration('reel', ancienne, ouvrirMeta(), MAINTENANT, 1)).rejects.toMatchObject({
      code: 'DONNEES_TROP_RECENTES',
    });
    expect(await lireCopie(ouvrirMeta(), 'reel')).toBeNull();
    expect(await diagnostiquerBase(NOM, 1)).toMatchObject({ statut: 'trop-recente', versionInstallee: 2 });
    const relue = new BaseKombien(NOM, [V1, V2]);
    expect((await relue.parametres.get('nomAffiche'))?.valeur).toBe('Données du futur');
    relue.close();
  });

  it('ne fait rien (et aucune copie) quand les données sont déjà à jour ou n\'existent pas encore', async () => {
    const neuve = new BaseKombien(NOM, [V1]);
    expect(await appliquerMigration('reel', neuve, ouvrirMeta(), MAINTENANT, 1)).toBe('inutile');
    neuve.close();
    expect(await lireCopie(ouvrirMeta(), 'reel')).toBeNull();
  });
});

describe('sauvegarde proposée avant la mise à jour', () => {
  it('une sauvegarde faite sur l\'ancienne structure est restaurable dans la nouvelle', async () => {
    await creerBaseV1AvecDonnees();
    // 1. L'utilisateur crée sa sauvegarde AVANT la mise à jour (lecture à l'ancienne structure).
    const contenuAncien = await lireContenuAvantMigration(NOM);
    expect(contenuAncien.versionSchema).toBe(1);
    const sauvegarde = await creerSauvegardeDepuisContenu(contenuAncien, 'reel', 'mot-de-passe-test', { iterations: 2_000 });

    // 2. La mise à jour a lieu, puis les données sont abîmées.
    const v2 = new BaseKombien(NOM, [V1, V2]);
    await appliquerMigration('reel', v2, ouvrirMeta(), MAINTENANT, 2);
    await v2.parametres.clear();

    // 3. L'ancienne sauvegarde est lue par la nouvelle version : ses données sont mises à niveau (migration des données).
    const migrationDonnees: Record<number, MigrationDonnees> = {
      2: (t) => ({ ...t, parametres: (t['parametres'] ?? []).map((l) => ({ ...(l as object), v2: true })) }),
    };
    const ouverte = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'reel'), 'mot-de-passe-test', v2, migrationDonnees, 2);
    expect(ouverte.entete.versionSchema).toBe(1);
    expect(ouverte.tables['parametres']).toHaveLength(3);
    expect(ouverte.tables['parametres']!.every((l) => (l as Record<string, unknown>)['v2'] === true)).toBe(true);
    v2.close();
  });
});
