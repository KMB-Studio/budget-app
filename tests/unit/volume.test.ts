import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { creerSauvegarde } from '../../src/backup/export';
import { examinerFichier, ouvrirSauvegarde, restaurer } from '../../src/backup/restore';
import { ouvrirEspace, ouvrirMeta } from '../../src/storage/spaces';

interface JeuSynthetique {
  synthetique: true;
  parametres: Array<{ cle: string; valeur: unknown }>;
}

const jeu = JSON.parse(
  readFileSync(new URL('../fixtures/espace-synthetique.json', import.meta.url), 'utf-8'),
) as JeuSynthetique;

describe('sauvegarde sur des données réalistes (inventées)', () => {
  it('conserve un jeu d\'essai avec accents, listes et valeurs vides', async () => {
    await ouvrirEspace('test').parametres.bulkPut(jeu.parametres);
    const avant = await ouvrirEspace('test').parametres.orderBy('cle').toArray();
    const sauvegarde = await creerSauvegarde(ouvrirEspace('test'), 'test', 'mot-de-passe-test', { iterations: 2_000 });
    await ouvrirEspace('test').parametres.clear();
    const ouverte = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'test'), 'mot-de-passe-test', ouvrirEspace('test'));
    await restaurer(ouvrirEspace('test'), ouvrirMeta(), 'test', ouverte);
    expect(await ouvrirEspace('test').parametres.orderBy('cle').toArray()).toEqual(avant);
  });

  it('gère 20 000 lignes et des données binaires de 2 Mo sans perte', async () => {
    const lignes = Array.from({ length: 20_000 }, (_, i) => ({ cle: `ligne-${String(i).padStart(5, '0')}`, valeur: { n: i, texte: `Valeur inventée n° ${i}` } }));
    const binaire = new Uint8Array(2 * 1024 * 1024).map((_, i) => (i * 7) % 256);
    await ouvrirEspace('test').parametres.bulkPut([...lignes, { cle: 'binaire', valeur: binaire }]);

    const sauvegarde = await creerSauvegarde(ouvrirEspace('test'), 'test', 'mot-de-passe-test', { iterations: 2_000 });
    expect(sauvegarde.resume).toEqual({ parametres: 20_001 });

    await ouvrirEspace('test').parametres.clear();
    const ouverte = await ouvrirSauvegarde(examinerFichier(sauvegarde.texte, 'test'), 'mot-de-passe-test', ouvrirEspace('test'));
    await restaurer(ouvrirEspace('test'), ouvrirMeta(), 'test', ouverte);

    expect(await ouvrirEspace('test').parametres.count()).toBe(20_001);
    const relu = await ouvrirEspace('test').parametres.get('binaire');
    expect(relu?.valeur).toBeInstanceOf(Uint8Array);
    expect(Buffer.from(relu?.valeur as Uint8Array).equals(Buffer.from(binaire))).toBe(true);
    expect((await ouvrirEspace('test').parametres.get('ligne-12345'))?.valeur).toEqual({ n: 12345, texte: 'Valeur inventée n° 12345' });
  }, 60_000);
});
