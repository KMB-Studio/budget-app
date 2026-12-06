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
import { ecrireDernierPartage } from '../../src/storage/preferences';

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
    expect(rapport).toContain('Feuille de partage : refusée pour un fichier .kombien');
    expect(rapport).toContain('Dernier partage réel : aucun essai enregistré');
    expect(rapport).toContain('Fenêtre « Enregistrer sous » : non disponible');
    expect(rapport).toContain('réseau annoncé : non');
    expect(rapport).toContain('téléchargement lancé (12 ms)');
    expect(rapport).not.toMatch(/mot de passe|@/i);
  });

  it('ne dit plus « accepté » sans réserve : canShare() annonce, il ne garantit rien', async () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('navigator', { userAgent: 'Navigateur de test', onLine: true, canShare: () => true, share: () => Promise.resolve() });
    const rapport = await construireRapport({ pretHorsConnexion: true, installee: false });
    expect(rapport).toContain('annoncée possible pour un fichier .kombien');
    expect(rapport).toContain('ce n\'est pas une garantie');
    expect(rapport).not.toMatch(/accepté pour un fichier/);
  });

  it('affiche le dernier partage réel : date, nature, résultat, nom de l\'erreur, durée', async () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('navigator', { userAgent: 'Navigateur de test', onLine: true });
    await ecrireDernierPartage({ date: new Date(2026, 11, 6, 15, 57, 32).toISOString(), nature: 'sauvegarde', resultat: 'refuse', erreur: 'NotAllowedError', dureeMs: 10 });
    const rapport = await construireRapport({ pretHorsConnexion: true, installee: false });
    expect(rapport).toContain('Dernier partage réel : 06/12/2026 15:57 · fichier de sauvegarde · refusé (NotAllowedError) · 10 ms');
  });

  it('« ouverture par double-clic » n\'est annoncée que sur ordinateur, jamais sur Android (où elle n\'existe pas)', async () => {
    const androidChrome = 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
    const ordinateur = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), launchQueue: {} });
    vi.stubGlobal('navigator', { userAgent: androidChrome, onLine: true, maxTouchPoints: 5 });
    expect(await construireRapport({ pretHorsConnexion: true, installee: true })).toContain('Ouverture d\'un fichier par double-clic : non prise en charge sur cet appareil');
    vi.stubGlobal('navigator', { userAgent: ordinateur, onLine: true, maxTouchPoints: 0 });
    expect(await construireRapport({ pretHorsConnexion: true, installee: true })).toContain('Ouverture d\'un fichier par double-clic : possible avec ce navigateur');
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(await construireRapport({ pretHorsConnexion: true, installee: true })).toContain('non prise en charge sur cet appareil');
  });
});
