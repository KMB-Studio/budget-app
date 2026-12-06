import { afterEach, describe, expect, it, vi } from 'vitest';
import { essayerPartageTexte, NOM_FICHIER_ESSAI, partageDisponible, TEXTE_FICHIER_ESSAI } from '../../src/platform/essai-partage';
import { lireDernierPartage } from '../../src/storage/preferences';

afterEach(() => vi.unstubAllGlobals());

function navigateur(share: ((donnees: { files: File[] }) => Promise<void>) | undefined): void {
  vi.stubGlobal('navigator', { share, userAgent: 'Navigateur de test' });
}

describe('essai technique du partage (informations de dépannage)', () => {
  it('partage un petit fichier TEXTE sans aucune donnée de l\'utilisateur, et retient « réussi »', async () => {
    const recus: File[] = [];
    navigateur(async (d) => void recus.push(...d.files));
    const essai = await essayerPartageTexte();
    expect(essai).toMatchObject({ nature: 'essai-texte', resultat: 'reussi', erreur: null });
    expect(recus).toHaveLength(1);
    expect(recus[0]!.name).toBe(NOM_FICHIER_ESSAI);
    expect(recus[0]!.type).toBe('text/plain');
    expect(await recus[0]!.text()).toBe(TEXTE_FICHIER_ESSAI);
    expect(await lireDernierPartage()).toMatchObject({ nature: 'essai-texte', resultat: 'reussi' });
  });

  it('feuille fermée sans choix : « annulé » ; refus du navigateur : « refusé » avec le nom de l\'erreur', async () => {
    navigateur(async () => { throw new DOMException('fermé', 'AbortError'); });
    expect((await essayerPartageTexte()).resultat).toBe('annule');
    navigateur(async () => { throw new DOMException('refusé', 'NotAllowedError'); });
    expect(await essayerPartageTexte()).toMatchObject({ resultat: 'refuse', erreur: 'NotAllowedError' });
    expect(await lireDernierPartage()).toMatchObject({ resultat: 'refuse', erreur: 'NotAllowedError' });
  });

  it('n\'est proposé que si le navigateur sait partager', () => {
    navigateur(undefined);
    expect(partageDisponible()).toBe(false);
    navigateur(async () => undefined);
    expect(partageDisponible()).toBe(true);
  });

  it('ne touche jamais au fichier de sauvegarde : ni son type ni son extension ne changent (pas de contournement par un .txt)', async () => {
    const { creerFichier } = await import('../../src/ui/enregistrer-fichier');
    const fichier = creerFichier('x', 'KOMBIEN-06-12-26-14h30.kombien');
    expect(fichier.type).toBe('application/octet-stream');
    expect(fichier.name.endsWith('.kombien')).toBe(true);
    expect(NOM_FICHIER_ESSAI).not.toMatch(/kombien$/);
  });
});
