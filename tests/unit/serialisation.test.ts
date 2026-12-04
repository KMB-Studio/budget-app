import { describe, expect, it } from 'vitest';
import { ErreurSauvegarde } from '../../src/backup/errors';
import { decoderValeur, encoderValeur } from '../../src/backup/serialisation';

async function aller_retour(valeur: unknown): Promise<unknown> {
  const texte = JSON.stringify(await encoderValeur(valeur));
  return decoderValeur(JSON.parse(texte));
}

describe('sérialisation sans perte', () => {
  it('conserve textes, nombres, booléens, listes et objets imbriqués', async () => {
    const valeur = { a: 'é', b: 12345, c: true, d: [1, 'deux', { trois: 3 }], e: { f: { g: null } }, h: -0.5 };
    expect(await aller_retour(valeur)).toEqual(valeur);
  });

  it('conserve les dates', async () => {
    const date = new Date('2026-12-04T10:20:30.000Z');
    const relu = (await aller_retour({ date })) as { date: Date };
    expect(relu.date).toBeInstanceOf(Date);
    expect(relu.date.getTime()).toBe(date.getTime());
  });

  it('conserve les données binaires (photos de tickets plus tard)', async () => {
    const octets = new Uint8Array(100_000).map((_, i) => i % 251);
    const relu = (await aller_retour({ octets })) as { octets: Uint8Array };
    expect(relu.octets).toBeInstanceOf(Uint8Array);
    expect(Array.from(relu.octets)).toEqual(Array.from(octets));
  });

  it('conserve les blobs avec leur type', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/jpeg' });
    const relu = (await aller_retour({ blob })) as { blob: Blob };
    expect(relu.blob).toBeInstanceOf(Blob);
    expect(relu.blob.type).toBe('image/jpeg');
    expect(Array.from(new Uint8Array(await relu.blob.arrayBuffer()))).toEqual([1, 2, 3, 4]);
  });

  it('refuse les valeurs qui se perdraient en silence', async () => {
    await expect(encoderValeur({ x: Number.NaN })).rejects.toBeInstanceOf(ErreurSauvegarde);
    await expect(encoderValeur({ x: Infinity })).rejects.toBeInstanceOf(ErreurSauvegarde);
    await expect(encoderValeur({ x: new Date('n\'importe quoi') })).rejects.toBeInstanceOf(ErreurSauvegarde);
    await expect(encoderValeur({ x: () => 1 })).rejects.toBeInstanceOf(ErreurSauvegarde);
    await expect(encoderValeur({ $kombien: 'pirate' })).rejects.toBeInstanceOf(ErreurSauvegarde);
  });

  it('refuse les noms de champ dangereux dans un fichier modifié à la main', () => {
    const piege = JSON.parse('{"__proto__": {"admin": true}}') as never;
    expect(() => decoderValeur(piege)).toThrow(ErreurSauvegarde);
    expect(({} as Record<string, unknown>)['admin']).toBeUndefined();
  });

  it('refuse une étiquette inconnue ou un contenu binaire invalide', () => {
    expect(() => decoderValeur({ $kombien: 'inconnu', v: 'x' })).toThrow(ErreurSauvegarde);
    expect(() => decoderValeur({ $kombien: 'octets', v: '!!!' })).toThrow(ErreurSauvegarde);
    expect(() => decoderValeur({ $kombien: 'date', v: 'pas une date' })).toThrow(ErreurSauvegarde);
  });
});
