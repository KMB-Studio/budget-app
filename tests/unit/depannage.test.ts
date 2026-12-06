import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  construireRapport,
  lireJournal,
  noter,
  noterFinSelecteur,
  noterOuvertureSelecteur,
  redemarreePendantSelecteur,
  viderJournal,
} from '../../src/platform/depannage';

function fausseSession(): void {
  const m = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
}

beforeEach(() => fausseSession());
afterEach(() => vi.unstubAllGlobals());

describe('journal de dépannage', () => {
  it('garde les dernières actions avec l\'heure, et peut être vidé', () => {
    noter('première', new Date(2026, 11, 6, 14, 30, 5));
    noter('deuxième', new Date(2026, 11, 6, 14, 30, 9));
    expect(lireJournal()).toEqual(['14:30:05  première', '14:30:09  deuxième']);
    viderJournal();
    expect(lireJournal()).toEqual([]);
  });

  it('ne garde que les 40 dernières lignes', () => {
    for (let i = 0; i < 55; i += 1) {
      noter(`action ${i}`);
    }
    const journal = lireJournal();
    expect(journal).toHaveLength(40);
    expect(journal.at(-1)).toContain('action 54');
  });

  it('ne gêne jamais l\'application quand le stockage de session est indisponible', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => { throw new Error('bloqué'); },
      setItem: () => { throw new Error('bloqué'); },
      removeItem: () => { throw new Error('bloqué'); },
    });
    expect(() => noter('x')).not.toThrow();
    expect(lireJournal()).toEqual([]);
  });
});

describe('redémarrage pendant le choix d\'un fichier (Android)', () => {
  it('détecte un redémarrage peu après l\'ouverture du sélecteur, une seule fois', () => {
    noterOuvertureSelecteur(1_000_000);
    expect(redemarreePendantSelecteur(1_030_000)).toBe(true);
    expect(redemarreePendantSelecteur(1_030_001)).toBe(false);
  });

  it('un fichier bien choisi efface le repère : pas de fausse alerte', () => {
    noterOuvertureSelecteur(1_000_000);
    noterFinSelecteur();
    expect(redemarreePendantSelecteur(1_010_000)).toBe(false);
  });

  it('un vieux repère (sélecteur annulé il y a longtemps) n\'est pas attribué au sélecteur', () => {
    noterOuvertureSelecteur(1_000_000);
    expect(redemarreePendantSelecteur(1_000_000 + 10 * 60 * 1000)).toBe(false);
  });
});

describe('rapport de dépannage', () => {
  it('résume les capacités de l\'appareil sans aucune donnée personnelle', async () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('navigator', { userAgent: 'Navigateur de test', onLine: false, canShare: () => false, share: () => Promise.resolve() });
    noter('enregistrement : téléchargement lancé (12 ms)');
    const rapport = await construireRapport({ pretHorsConnexion: true, installee: false });
    expect(rapport).toContain('Version de l\'application');
    expect(rapport).toContain('refusé pour un fichier .kombien');
    expect(rapport).toContain('Fenêtre « Enregistrer sous » : non disponible');
    expect(rapport).toContain('réseau annoncé : non');
    expect(rapport).toContain('téléchargement lancé (12 ms)');
    expect(rapport).not.toMatch(/mot de passe|@/i);
  });
});
