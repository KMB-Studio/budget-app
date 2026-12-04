import { describe, expect, it } from 'vitest';
import {
  ecrireDerniereSauvegarde,
  ecrireEspaceActif,
  ecrireTailleTexte,
  ecrireTheme,
  lireDerniereSauvegarde,
  lireEspaceActif,
  lireTailleTexte,
  lireTheme,
} from '../../src/storage/preferences';
import {
  ESPACES,
  estIdEspace,
  IDS_ESPACES,
  ouvrirEspace,
  reinitialiserEspace,
} from '../../src/storage/spaces';

describe('espaces de données', () => {
  it('ont chacun une base de données différente', () => {
    const noms = IDS_ESPACES.map((id) => ESPACES[id].nomBase);
    expect(new Set(noms).size).toBe(3);
    expect(ouvrirEspace('reel').name).toBe('kombien-reel');
    expect(ouvrirEspace('demo').name).toBe('kombien-demo');
    expect(ouvrirEspace('test').name).toBe('kombien-test');
  });

  it('ne partagent aucune donnée', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'nomAffiche', valeur: 'Budget réel' });
    await ouvrirEspace('demo').parametres.put({ cle: 'nomAffiche', valeur: 'Budget démo' });
    expect((await ouvrirEspace('reel').parametres.get('nomAffiche'))?.valeur).toBe('Budget réel');
    expect((await ouvrirEspace('demo').parametres.get('nomAffiche'))?.valeur).toBe('Budget démo');
    expect(await ouvrirEspace('test').parametres.get('nomAffiche')).toBeUndefined();
  });

  it('seul le budget réel est marqué comme réel', () => {
    expect(ESPACES.reel.estReel).toBe(true);
    expect(ESPACES.demo.estReel).toBe(false);
    expect(ESPACES.test.estReel).toBe(false);
  });

  it('reconnaissent uniquement les identifiants valides', () => {
    expect(estIdEspace('reel')).toBe(true);
    expect(estIdEspace('production')).toBe(false);
    expect(estIdEspace(undefined)).toBe(false);
  });

  it('permettent d\'effacer la démo sans toucher au budget réel', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'a', valeur: 1 });
    await ouvrirEspace('demo').parametres.put({ cle: 'a', valeur: 2 });
    await reinitialiserEspace('demo');
    expect(await ouvrirEspace('demo').parametres.count()).toBe(0);
    expect(await ouvrirEspace('reel').parametres.count()).toBe(1);
  });

  it('refusent d\'effacer le budget réel', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'a', valeur: 1 });
    await expect(reinitialiserEspace('reel')).rejects.toThrow();
    expect(await ouvrirEspace('reel').parametres.count()).toBe(1);
  });
});

describe('préférences de l\'appareil', () => {
  it('ont des valeurs par défaut sûres', async () => {
    expect(await lireEspaceActif()).toBe('reel');
    expect(await lireTheme()).toBe('systeme');
    expect(await lireTailleTexte()).toBe('normale');
    expect(await lireDerniereSauvegarde('reel')).toBeNull();
  });

  it('se souviennent de l\'espace actif, du thème et de la taille du texte', async () => {
    await ecrireEspaceActif('demo');
    await ecrireTheme('sombre');
    await ecrireTailleTexte('tres-grande');
    expect(await lireEspaceActif()).toBe('demo');
    expect(await lireTheme()).toBe('sombre');
    expect(await lireTailleTexte()).toBe('tres-grande');
  });

  it('gardent une date de dernière sauvegarde par espace', async () => {
    await ecrireDerniereSauvegarde('reel', '2026-12-04T10:00:00.000Z');
    expect(await lireDerniereSauvegarde('reel')).toBe('2026-12-04T10:00:00.000Z');
    expect(await lireDerniereSauvegarde('demo')).toBeNull();
  });
});
