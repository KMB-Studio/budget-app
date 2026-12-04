import { describe, expect, it } from 'vitest';
import { chiffrerSauvegarde, dechiffrerSauvegarde, verifierMotDePasse } from '../../src/backup/crypto';
import { ErreurSauvegarde } from '../../src/backup/errors';
import { ecrireFichier, enteteCanonique, lireFichier } from '../../src/backup/format';

const ITER = 2_000; // rapide pour les tests ; la production utilise 600 000
const CLAIR = new TextEncoder().encode('{"exemple":"données synthétiques é à ç — 12,34 €"}');

async function chiffrer(motDePasse = 'mot-de-passe-test') {
  return chiffrerSauvegarde({
    clair: CLAIR,
    motDePasse,
    espace: 'reel',
    versionSchema: 1,
    versionApplication: '0.0.0-test',
    iterations: ITER,
    maintenant: new Date('2026-12-04T10:00:00.000Z'),
  });
}

async function codeErreur(promesse: Promise<unknown>): Promise<string> {
  try {
    await promesse;
  } catch (e) {
    return e instanceof ErreurSauvegarde ? e.code : `AUTRE:${String(e)}`;
  }
  return 'AUCUNE';
}

describe('chiffrement des sauvegardes', () => {
  it('rend exactement les mêmes données avec le bon mot de passe', async () => {
    const fichier = await chiffrer();
    const clair = await dechiffrerSauvegarde(fichier, 'mot-de-passe-test');
    expect(new TextDecoder().decode(clair)).toBe(new TextDecoder().decode(CLAIR));
  });

  it('ne contient pas les données en clair dans le fichier', async () => {
    const texte = ecrireFichier(await chiffrer());
    expect(texte).not.toContain('synthétiques');
    expect(texte).not.toContain('exemple');
  });

  it('refuse un mauvais mot de passe', async () => {
    const fichier = await chiffrer();
    expect(await codeErreur(dechiffrerSauvegarde(fichier, 'autre-mot-de-passe'))).toBe('MOT_DE_PASSE_INCORRECT');
  });

  it('refuse un mot de passe trop court', async () => {
    expect(() => verifierMotDePasse('1234567')).toThrow(ErreurSauvegarde);
    expect(() => verifierMotDePasse('12345678')).not.toThrow();
    expect(await codeErreur(chiffrer('court'))).toBe('MOT_DE_PASSE_TROP_COURT');
  });

  it('donne un résultat différent à chaque sauvegarde (sel et vecteur aléatoires)', async () => {
    const a = await chiffrer();
    const b = await chiffrer();
    expect(a.entete.derivation.sel).not.toBe(b.entete.derivation.sel);
    expect(a.entete.iv).not.toBe(b.entete.iv);
    expect(a.contenu).not.toBe(b.contenu);
  });

  it('détecte la modification du contenu chiffré', async () => {
    const fichier = await chiffrer();
    const octets = atob(fichier.contenu).split('');
    octets[3] = String.fromCharCode(octets[3]!.charCodeAt(0) ^ 1);
    const modifie = { ...fichier, contenu: btoa(octets.join('')) };
    expect(await codeErreur(dechiffrerSauvegarde(modifie, 'mot-de-passe-test'))).toBe('MOT_DE_PASSE_INCORRECT');
  });

  it('détecte la modification de l\'en-tête (espace, date, version)', async () => {
    const fichier = await chiffrer();
    for (const champ of [{ espace: 'demo' as const }, { creeLe: '2020-01-01T00:00:00.000Z' }, { versionSchema: 2 }]) {
      const modifie = { ...fichier, entete: { ...fichier.entete, ...champ } };
      expect(await codeErreur(dechiffrerSauvegarde(modifie, 'mot-de-passe-test'))).toBe('MOT_DE_PASSE_INCORRECT');
    }
  });

  it('fonctionne quel que soit l\'ordre des champs dans le fichier', async () => {
    const fichier = await chiffrer();
    const texte = ecrireFichier(fichier);
    const objet = JSON.parse(texte) as Record<string, unknown>;
    const inverse = Object.fromEntries(Object.entries(objet).reverse());
    const relu = lireFichier(JSON.stringify(inverse));
    expect(enteteCanonique(relu.entete)).toBe(enteteCanonique(fichier.entete));
    const clair = await dechiffrerSauvegarde(relu, 'mot-de-passe-test');
    expect(clair.length).toBe(CLAIR.length);
  });

  it('donne la même clé pour un accent écrit de deux façons (é ou e + accent)', async () => {
    const fichier = await chiffrer('café-secret-1');
    const clair = await dechiffrerSauvegarde(fichier, 'café-secret-1');
    expect(clair.length).toBe(CLAIR.length);
  });
});
