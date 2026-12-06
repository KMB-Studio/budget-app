import { describe, expect, it } from 'vitest';
import { chiffrerSauvegarde } from '../../src/backup/crypto';
import { ErreurSauvegarde } from '../../src/backup/errors';
import {
  dateLocaleIso,
  ecrireFichier,
  ITERATIONS_MAX,
  ITERATIONS_MIN,
  lireFichier,
  nomFichierSauvegarde,
  prefixeFichier,
} from '../../src/backup/format';

async function exemple(): Promise<Record<string, unknown>> {
  const fichier = await chiffrerSauvegarde({
    clair: new Uint8Array([1, 2, 3]),
    motDePasse: 'mot-de-passe-test',
    espace: 'reel',
    versionSchema: 1,
    versionApplication: '0.0.0-test',
    iterations: 2_000,
  });
  return JSON.parse(ecrireFichier(fichier)) as Record<string, unknown>;
}

function code(texte: string): string {
  try {
    lireFichier(texte);
  } catch (e) {
    return e instanceof ErreurSauvegarde ? e.code : 'AUTRE';
  }
  return 'AUCUNE';
}

describe('lecture du fichier de sauvegarde', () => {
  it('accepte un fichier valide', async () => {
    const objet = await exemple();
    expect(code(JSON.stringify(objet))).toBe('AUCUNE');
  });

  it('refuse ce qui n\'est pas une sauvegarde', () => {
    expect(code('pas du json')).toBe('FICHIER_INVALIDE');
    expect(code('[]')).toBe('FICHIER_INVALIDE');
    expect(code('null')).toBe('FICHIER_INVALIDE');
    expect(code('{}')).toBe('FICHIER_INVALIDE');
    expect(code('{"format":"autre"}')).toBe('FICHIER_INVALIDE');
  });

  it('refuse un format plus récent que l\'application', async () => {
    const objet = { ...(await exemple()), versionFormat: 2 };
    expect(code(JSON.stringify(objet))).toBe('FORMAT_TROP_RECENT');
  });

  it('refuse des données plus récentes que l\'application', async () => {
    const objet = { ...(await exemple()), versionSchema: 99 };
    expect(code(JSON.stringify(objet))).toBe('SCHEMA_TROP_RECENT');
  });

  it('refuse un espace inconnu', async () => {
    const objet = { ...(await exemple()), espace: 'inconnu' };
    expect(code(JSON.stringify(objet))).toBe('FICHIER_INVALIDE');
  });

  it('refuse un algorithme ou une compression inattendus', async () => {
    const base = await exemple();
    expect(code(JSON.stringify({ ...base, algorithme: 'AES-128-CBC' }))).toBe('PARAMETRES_REFUSES');
    expect(code(JSON.stringify({ ...base, compression: 'gzip' }))).toBe('PARAMETRES_REFUSES');
  });

  it('refuse un nombre d\'itérations hors des bornes', async () => {
    const base = await exemple();
    const derivation = base['derivation'] as Record<string, unknown>;
    expect(code(JSON.stringify({ ...base, derivation: { ...derivation, iterations: ITERATIONS_MIN - 1 } }))).toBe('PARAMETRES_REFUSES');
    expect(code(JSON.stringify({ ...base, derivation: { ...derivation, iterations: ITERATIONS_MAX + 1 } }))).toBe('PARAMETRES_REFUSES');
    expect(code(JSON.stringify({ ...base, derivation: { ...derivation, iterations: 'beaucoup' } }))).toBe('FICHIER_INVALIDE');
  });

  it('refuse un sel, un vecteur ou un contenu mal formés', async () => {
    const base = await exemple();
    const derivation = base['derivation'] as Record<string, unknown>;
    expect(code(JSON.stringify({ ...base, iv: 'AAAA' }))).toBe('FICHIER_INVALIDE');
    expect(code(JSON.stringify({ ...base, derivation: { ...derivation, sel: '!!!' } }))).toBe('FICHIER_INVALIDE');
    expect(code(JSON.stringify({ ...base, contenu: 'pas du base64 !' }))).toBe('FICHIER_INVALIDE');
    expect(code(JSON.stringify({ ...base, contenu: '' }))).toBe('FICHIER_INVALIDE');
  });
});

describe('nom du fichier', () => {
  it('utilise la date française et l\'heure du calendrier LOCAL, jamais l\'heure UTC', () => {
    const date = new Date(2026, 11, 4, 23, 59); // 4 décembre 2026, 23 h 59, heure locale
    expect(dateLocaleIso(date)).toBe('2026-12-04');
    expect(nomFichierSauvegarde('reel', date)).toBe('KOMBIEN-04-12-26-23h59.kombien');
  });

  it('suit exactement les exemples validés par le propriétaire (6 décembre 2026, 14 h 30)', () => {
    const date = new Date(2026, 11, 6, 14, 30);
    expect(nomFichierSauvegarde('reel', date)).toBe('KOMBIEN-06-12-26-14h30.kombien');
    expect(nomFichierSauvegarde('test', date)).toBe('TEST-06-12-26-14h30.kombien');
    expect(nomFichierSauvegarde('demo', date)).toBe('DEMO-06-12-26-14h30.kombien');
  });

  it('complète les nombres à deux chiffres (minuit, 1er janvier, année 2027)', () => {
    expect(nomFichierSauvegarde('reel', new Date(2027, 0, 5, 0, 5))).toBe('KOMBIEN-05-01-27-00h05.kombien');
  });

  it('ne contient que des caractères sûrs : lettres, chiffres, tirets, « h » et l\'extension', () => {
    for (const espace of ['reel', 'demo', 'test'] as const) {
      const nom = nomFichierSauvegarde(espace, new Date(2026, 11, 6, 9, 7));
      expect(nom).toMatch(/^[A-Z]+-\d{2}-\d{2}-\d{2}-\d{2}h\d{2}\.kombien$/);
    }
  });

  it('deux sauvegardes à des minutes différentes ont des noms différents et se classent dans l\'ordre du nom pour une même journée', () => {
    const a = nomFichierSauvegarde('reel', new Date(2026, 11, 6, 9, 5));
    const b = nomFichierSauvegarde('reel', new Date(2026, 11, 6, 14, 30));
    expect(a).not.toBe(b);
    expect([b, a].sort()).toEqual([a, b]);
  });

  it('ne dépend d\'aucune information personnelle : seul l\'espace (réel, démonstration, test) change le début du nom', () => {
    expect(prefixeFichier('reel')).toBe('KOMBIEN');
    expect(prefixeFichier('demo')).toBe('DEMO');
    expect(prefixeFichier('test')).toBe('TEST');
  });
});
