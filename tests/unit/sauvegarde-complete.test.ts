import { describe, expect, it } from 'vitest';
import { ErreurSauvegarde } from '../../src/backup/errors';
import { creerSauvegarde } from '../../src/backup/export';
import { annulerRestauration, dateInstantane, examinerFichier, ouvrirSauvegarde, restaurer } from '../../src/backup/restore';
import { ouvrirEspace, ouvrirMeta } from '../../src/storage/spaces';
import type { MigrationDonnees } from '../../src/storage/migrations';

const ITER = 2_000;
const MDP = 'mot-de-passe-test';

async function remplirReel(): Promise<void> {
  const base = ouvrirEspace('reel');
  await base.parametres.bulkPut([
    { cle: 'nomAffiche', valeur: 'Budget de la famille Exemple' },
    { cle: 'date', valeur: new Date('2026-12-04T10:00:00.000Z') },
    { cle: 'binaire', valeur: new Uint8Array([9, 8, 7]) },
    { cle: 'imbrique', valeur: { liste: [1, 2, { x: 'é' }], vide: null } },
  ]);
}

async function toutLire(espace: 'reel' | 'demo' | 'test') {
  return ouvrirEspace(espace).parametres.orderBy('cle').toArray();
}

describe('sauvegarde puis restauration (de bout en bout)', () => {
  it('redonne exactement les mêmes données', async () => {
    await remplirReel();
    const avant = await toutLire('reel');
    const sauvegarde = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: ITER });
    expect(sauvegarde.nomFichier).toMatch(/^KOMBIEN-\d{2}-\d{2}-\d{2}-\d{2}h\d{2}\.kombien$/);
    expect(sauvegarde.resume).toEqual({ parametres: 4 });

    // On abîme les données, puis on restaure.
    await ouvrirEspace('reel').parametres.clear();
    await ouvrirEspace('reel').parametres.put({ cle: 'intrus', valeur: 'à supprimer' });

    const fichier = examinerFichier(sauvegarde.texte, 'reel');
    const ouverte = await ouvrirSauvegarde(fichier, MDP, ouvrirEspace('reel'));
    await restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverte);

    expect(await toutLire('reel')).toEqual(avant);
  });

  it('refuse un mauvais mot de passe sans toucher aux données', async () => {
    await remplirReel();
    const sauvegarde = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: ITER });
    await ouvrirEspace('reel').parametres.put({ cle: 'apres', valeur: 1 });
    const avant = await toutLire('reel');
    const fichier = examinerFichier(sauvegarde.texte, 'reel');
    await expect(ouvrirSauvegarde(fichier, 'mauvais-mot-de-passe', ouvrirEspace('reel'))).rejects.toMatchObject({
      code: 'MOT_DE_PASSE_INCORRECT',
    });
    expect(await toutLire('reel')).toEqual(avant);
  });

  it('refuse de restaurer une sauvegarde de démonstration dans le budget réel', async () => {
    await ouvrirEspace('demo').parametres.put({ cle: 'a', valeur: 1 });
    const sauvegarde = await creerSauvegarde(ouvrirEspace('demo'), 'demo', MDP, { iterations: ITER });
    await remplirReel();
    const avant = await toutLire('reel');
    try {
      examinerFichier(sauvegarde.texte, 'reel');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErreurSauvegarde);
      expect((e as ErreurSauvegarde).code).toBe('ESPACE_DIFFERENT');
      expect((e as ErreurSauvegarde).message).toContain('Démonstration');
    }
    expect(await toutLire('reel')).toEqual(avant);
  });

  it('refuse un fichier modifié (espace changé à la main) même avec le bon mot de passe', async () => {
    await remplirReel();
    const sauvegarde = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: ITER });
    const objet = JSON.parse(sauvegarde.texte) as Record<string, unknown>;
    objet['espace'] = 'test';
    const fichier = examinerFichier(JSON.stringify(objet), 'test');
    await expect(ouvrirSauvegarde(fichier, MDP, ouvrirEspace('test'))).rejects.toMatchObject({
      code: 'MOT_DE_PASSE_INCORRECT',
    });
    expect(await ouvrirEspace('test').parametres.count()).toBe(0);
  });

  it('conserve les données si l\'écriture échoue en cours de route (tout ou rien)', async () => {
    await remplirReel();
    const avant = await toutLire('reel');
    const sauvegarde = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: ITER });
    const ouverte = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'reel'), MDP, ouvrirEspace('reel'));
    // On simule un contenu qui échoue à l'écriture : deux lignes avec la même clé.
    ouverte.tables['parametres'] = [
      { cle: 'x', valeur: 1 },
      { cle: 'x', valeur: 2 },
    ];
    await expect(restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverte)).rejects.toMatchObject({
      code: 'RESTAURATION_ECHOUEE',
    });
    expect(await toutLire('reel')).toEqual(avant);
    expect(await dateInstantane(ouvrirMeta(), 'reel')).toBeNull();
  });

  it('refuse un contenu qui nomme une table inconnue ou une ligne sans clé', async () => {
    await remplirReel();
    const sauvegarde = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: ITER });
    const fichier = examinerFichier(sauvegarde.texte, 'reel');
    const migrationPirate: Record<number, MigrationDonnees> = {
      2: (t) => ({ ...t, tableInconnue: [{ id: 1 }] }),
      3: (t) => ({ ...t, parametres: [{ valeur: 'sans clé' }] }),
    };
    await expect(ouvrirSauvegarde(fichier, MDP, ouvrirEspace('reel'), migrationPirate, 2)).rejects.toMatchObject({ code: 'DONNEES_INCOHERENTES' });
    await expect(
      ouvrirSauvegarde(fichier, MDP, ouvrirEspace('reel'), { 2: (t) => t, 3: migrationPirate[3]! }, 3),
    ).rejects.toMatchObject({ code: 'DONNEES_INCOHERENTES' });
  });

  it('garde la copie de sécurité précédente quand une nouvelle restauration échoue', async () => {
    await remplirReel();
    const sauvegarde = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: ITER });
    const ouverteBonne = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'reel'), MDP, ouvrirEspace('reel'));
    await restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverteBonne, new Date('2026-12-04T09:00:00.000Z'));
    expect(await dateInstantane(ouvrirMeta(), 'reel')).toBe('2026-12-04T09:00:00.000Z');

    const ouverteMauvaise = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'reel'), MDP, ouvrirEspace('reel'));
    ouverteMauvaise.tables['parametres'] = [
      { cle: 'x', valeur: 1 },
      { cle: 'x', valeur: 2 },
    ];
    await expect(
      restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverteMauvaise, new Date('2026-12-04T10:00:00.000Z')),
    ).rejects.toMatchObject({ code: 'RESTAURATION_ECHOUEE' });
    // La copie de sécurité de la première restauration n'a pas été perdue.
    expect(await dateInstantane(ouvrirMeta(), 'reel')).toBe('2026-12-04T09:00:00.000Z');
  });

  it('permet d\'annuler la restauration', async () => {
    await remplirReel();
    const sauvegarde = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: ITER });
    // Données « actuelles » différentes de la sauvegarde :
    await ouvrirEspace('reel').parametres.clear();
    await ouvrirEspace('reel').parametres.put({ cle: 'nouveau', valeur: 'données actuelles' });
    const avantRestauration = await toutLire('reel');

    const ouverte = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'reel'), MDP, ouvrirEspace('reel'));
    await restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverte, new Date('2026-12-04T12:00:00.000Z'));
    expect(await ouvrirEspace('reel').parametres.get('nouveau')).toBeUndefined();
    expect(await dateInstantane(ouvrirMeta(), 'reel')).toBe('2026-12-04T12:00:00.000Z');

    await annulerRestauration(ouvrirEspace('reel'), ouvrirMeta(), 'reel');
    expect(await toutLire('reel')).toEqual(avantRestauration);
    expect(await dateInstantane(ouvrirMeta(), 'reel')).toBeNull();
    await expect(annulerRestauration(ouvrirEspace('reel'), ouvrirMeta(), 'reel')).rejects.toMatchObject({ code: 'AUCUN_INSTANTANE' });
  });

  it('fonctionne aussi avec un espace vide', async () => {
    const sauvegarde = await creerSauvegarde(ouvrirEspace('test'), 'test', MDP, { iterations: ITER });
    expect(sauvegarde.resume).toEqual({ parametres: 0 });
    const ouverte = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'test'), MDP, ouvrirEspace('test'));
    await restaurer(ouvrirEspace('test'), ouvrirMeta(), 'test', ouverte);
    expect(await ouvrirEspace('test').parametres.count()).toBe(0);
  });
});
