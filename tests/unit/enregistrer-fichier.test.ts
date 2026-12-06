import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  choisirMoyen,
  creerFichier,
  enregistrerFichier,
  moyensDisponibles,
  type MoyensDisponibles,
} from '../../src/ui/enregistrer-fichier';
import { lireJournal, viderJournal } from '../../src/platform/depannage';
import { lireDernierPartage } from '../../src/storage/preferences';

const NOM = 'KOMBIEN-06-12-26-14h30.kombien';

function erreur(nom: string): DOMException {
  return new DOMException('simulé', nom);
}

/** Navigateur factice : on y branche seulement ce que chaque test veut simuler. */
function installerNavigateur(options: {
  fenetre?: () => Promise<unknown>;
  canShare?: boolean;
  share?: () => Promise<void>;
}): { telechargements: string[]; clics: number } {
  const suivi = { telechargements: [] as string[], clics: 0 };
  const lien = { href: '', download: '', rel: '', click: () => { suivi.clics += 1; suivi.telechargements.push(lien.download); }, remove: () => undefined };
  vi.stubGlobal('window', { showSaveFilePicker: options.fenetre, setTimeout: () => 0 });
  vi.stubGlobal('document', { createElement: () => lien, body: { appendChild: () => undefined } });
  vi.stubGlobal('navigator', {
    canShare: options.canShare === undefined ? undefined : () => options.canShare,
    share: options.share,
  });
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:essai', revokeObjectURL: () => undefined });
  return suivi;
}

beforeEach(() => viderJournal());
afterEach(() => vi.unstubAllGlobals());

describe('choix du chemin d\'enregistrement', () => {
  const dispo = (fenetre: boolean, partage: boolean): MoyensDisponibles => ({ fenetre, partage });

  it('sauvegarder : la fenêtre « Enregistrer sous » passe avant tout le reste', () => {
    expect(choisirMoyen('sauvegarder', dispo(true, true), 'ordinateur')).toBe('fenetre');
    expect(choisirMoyen('sauvegarder', dispo(true, false), 'android')).toBe('fenetre');
  });

  it('sauvegarder sur iPhone : la feuille de partage (Enregistrer dans Fichiers) si le navigateur l\'accepte', () => {
    expect(choisirMoyen('sauvegarder', dispo(false, true), 'ios')).toBe('partage');
    expect(choisirMoyen('sauvegarder', dispo(false, false), 'ios')).toBe('telechargement');
  });

  it('sauvegarder ailleurs (Android, Firefox, Mac) : téléchargement, même si le partage est possible', () => {
    expect(choisirMoyen('sauvegarder', dispo(false, true), 'ordinateur')).toBe('telechargement');
    expect(choisirMoyen('sauvegarder', dispo(false, true), 'android')).toBe('telechargement');
  });

  it('transférer sur iPhone et iPad : feuille de partage si le navigateur l\'accepte, sinon téléchargement', () => {
    expect(choisirMoyen('transferer', dispo(false, true), 'ios')).toBe('partage');
    expect(choisirMoyen('transferer', dispo(false, false), 'ios')).toBe('telechargement');
  });

  it('transférer sur Android et ordinateur : toujours le téléchargement guidé, même si canShare() répond « oui » (Chrome refuse ensuite ce type de fichier)', () => {
    for (const plateforme of ['android', 'ordinateur'] as const) {
      expect(choisirMoyen('transferer', dispo(true, true), plateforme)).toBe('telechargement');
      expect(choisirMoyen('transferer', dispo(false, true), plateforme)).toBe('telechargement');
      expect(choisirMoyen('transferer', dispo(false, false), plateforme)).toBe('telechargement');
    }
  });

  it('détecte ce que sait faire l\'appareil', () => {
    installerNavigateur({ fenetre: async () => ({}), canShare: false });
    expect(moyensDisponibles(creerFichier('x', NOM))).toEqual({ fenetre: true, partage: false });
    vi.unstubAllGlobals();
    installerNavigateur({});
    expect(moyensDisponibles(creerFichier('x', NOM))).toEqual({ fenetre: false, partage: false });
  });
});

describe('enregistrement', () => {
  it('fenêtre « Enregistrer sous » : écrit le fichier et ne le déclare enregistré qu\'ensuite, avec le nom choisi', async () => {
    const ecrits: Blob[] = [];
    let ferme = false;
    installerNavigateur({
      fenetre: async () => ({
        name: 'Ma sauvegarde.kombien',
        createWritable: async () => ({ write: async (b: Blob) => void ecrits.push(b), close: async () => void (ferme = true) }),
      }),
    });
    const resultat = await enregistrerFichier(creerFichier('contenu', NOM), 'fenetre');
    expect(resultat).toEqual({ issue: 'enregistre', moyen: 'fenetre', nom: 'Ma sauvegarde.kombien' });
    expect(ecrits).toHaveLength(1);
    expect(await ecrits[0]!.text()).toBe('contenu');
    expect(ferme).toBe(true);
  });

  it('fenêtre annulée : rien n\'est enregistré, rien n\'est téléchargé, issue « annulé »', async () => {
    const suivi = installerNavigateur({ fenetre: async () => { throw erreur('AbortError'); } });
    const resultat = await enregistrerFichier(creerFichier('x', NOM), 'fenetre');
    expect(resultat.issue).toBe('annule');
    expect(suivi.clics).toBe(0);
  });

  it('fenêtre refusée par le navigateur : retombe sur le téléchargement, et le dit', async () => {
    const suivi = installerNavigateur({ fenetre: async () => { throw erreur('SecurityError'); } });
    const resultat = await enregistrerFichier(creerFichier('x', NOM), 'fenetre');
    expect(resultat).toEqual({ issue: 'lance', moyen: 'telechargement', nom: NOM });
    expect(suivi.clics).toBe(1);
  });

  it('partage réussi : issue « partage » (on ne prétend pas savoir si le fichier est rangé)', async () => {
    const partages: unknown[] = [];
    installerNavigateur({ canShare: true, share: async () => void partages.push(1) });
    const resultat = await enregistrerFichier(creerFichier('x', NOM), 'partage');
    expect(resultat).toEqual({ issue: 'partage', moyen: 'partage', nom: NOM });
    expect(partages).toHaveLength(1);
  });

  it('partage annulé : issue « annulé », aucun téléchargement', async () => {
    const suivi = installerNavigateur({ canShare: true, share: async () => { throw erreur('AbortError'); } });
    expect((await enregistrerFichier(creerFichier('x', NOM), 'partage')).issue).toBe('annule');
    expect(suivi.clics).toBe(0);
  });

  it('partage refusé (type de fichier non autorisé par Chrome) ou déjà en cours : téléchargement à la place', async () => {
    for (const nom of ['NotAllowedError', 'InvalidStateError']) {
      const suivi = installerNavigateur({ canShare: true, share: async () => { throw erreur(nom); } });
      const resultat = await enregistrerFichier(creerFichier('x', NOM), 'partage');
      expect(resultat).toEqual({ issue: 'lance', moyen: 'telechargement', nom: NOM });
      expect(suivi.clics).toBe(1);
      vi.unstubAllGlobals();
    }
  });

  it('retient le résultat d\'un partage réel pour les informations de dépannage, sans donnée personnelle', async () => {
    installerNavigateur({ canShare: true, share: async () => { throw erreur('NotAllowedError'); } });
    await enregistrerFichier(creerFichier('contenu secret', NOM), 'partage');
    await vi.waitFor(async () => {
      const dernier = await lireDernierPartage();
      expect(dernier).toMatchObject({ nature: 'sauvegarde', resultat: 'refuse', erreur: 'NotAllowedError' });
      expect(JSON.stringify(dernier)).not.toContain('contenu secret');
      expect(JSON.stringify(dernier)).not.toContain(NOM);
    });
  });

  it('un téléchargement ou une fenêtre « Enregistrer sous » ne comptent pas comme un partage', async () => {
    installerNavigateur({});
    await enregistrerFichier(creerFichier('x', NOM), 'telechargement');
    await new Promise((r) => setTimeout(r, 20));
    expect(await lireDernierPartage()).toBeNull();
  });

  it('téléchargement : un seul clic sur le lien, avec le bon nom, issue « lancé » (jamais « enregistré »)', async () => {
    const suivi = installerNavigateur({});
    const resultat = await enregistrerFichier(creerFichier('x', NOM), 'telechargement');
    expect(resultat).toEqual({ issue: 'lance', moyen: 'telechargement', nom: NOM });
    expect(suivi.telechargements).toEqual([NOM]);
  });

  it('le fichier a le type générique et l\'extension attendue', () => {
    const fichier = creerFichier('x', NOM);
    expect(fichier.type).toBe('application/octet-stream');
    expect(fichier.name.endsWith('.kombien')).toBe(true);
  });

  it('note dans le journal de dépannage ce qui s\'est passé, sans donnée personnelle', async () => {
    vi.stubGlobal('sessionStorage', (() => {
      const m = new Map<string, string>();
      return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    })());
    installerNavigateur({ canShare: true, share: async () => { throw erreur('NotAllowedError'); } });
    await enregistrerFichier(creerFichier('contenu secret', NOM), 'partage');
    const journal = lireJournal().join('\n');
    expect(journal).toContain('chemin prévu = partage');
    expect(journal).toContain('NotAllowedError');
    expect(journal).toContain('téléchargement lancé');
    expect(journal).not.toContain('contenu secret');
  });
});
