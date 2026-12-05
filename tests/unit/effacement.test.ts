import { describe, expect, it } from 'vitest';
import { creerSauvegarde } from '../../src/backup/export';
import { examinerFichier, ouvrirSauvegarde, restaurer } from '../../src/backup/restore';
import { lireCopie } from '../../src/storage/copies';
import { ecrireDerniereSauvegarde, ecrireTheme, lireDerniereSauvegarde, lireTheme } from '../../src/storage/preferences';
import {
  confirmationSuppressionValide,
  estPreferenceDeLEspace,
  MOT_CONFIRMATION_SUPPRESSION,
  ouvrirEspace,
  ouvrirMeta,
  reinitialiserEspace,
  supprimerDonneesReelles,
  type IdEspace,
} from '../../src/storage/spaces';

const MDP = 'mot-de-passe-test';

/** Remplit les trois espaces de données, de copies temporaires et de dates de sauvegarde. */
async function toutRemplir(): Promise<void> {
  for (const id of ['reel', 'demo', 'test'] as IdEspace[]) {
    await ouvrirEspace(id).parametres.bulkPut([
      { cle: 'nomAffiche', valeur: `Nom ${id}` },
      { cle: 'autre', valeur: id },
    ]);
    await ouvrirMeta().instantanes.put({
      espace: id,
      creeLe: '2026-12-04T10:00:00.000Z',
      contenu: `{"versionSchema":1,"tables":{"parametres":[{"cle":"secret-${id}","valeur":1}]}}`,
      motif: 'restauration',
    });
    await ecrireDerniereSauvegarde(id, '2026-12-04T09:00:00.000Z');
  }
  await ecrireTheme('sombre');
}

async function etat(id: IdEspace) {
  return {
    donnees: await ouvrirEspace(id).parametres.count(),
    copie: await lireCopie(ouvrirMeta(), id),
    derniereSauvegarde: await lireDerniereSauvegarde(id),
  };
}

describe('réinitialisation d\'un espace de démonstration ou de test', () => {
  it('efface TOUT ce qui concerne l\'espace : données, copie temporaire et date de dernière sauvegarde', async () => {
    await toutRemplir();
    await reinitialiserEspace('test');
    expect(await etat('test')).toEqual({ donnees: 0, copie: null, derniereSauvegarde: null });
  });

  it('ne touche jamais aux autres espaces ni aux réglages communs de l\'appareil', async () => {
    await toutRemplir();
    const reelAvant = await etat('reel');
    const demoAvant = await etat('demo');
    await reinitialiserEspace('test');
    expect(await etat('reel')).toEqual(reelAvant);
    expect(await etat('demo')).toEqual(demoAvant);
    expect(await lireTheme()).toBe('sombre');
    expect((await etat('reel')).donnees).toBe(2);
    expect((await etat('reel')).derniereSauvegarde).toBe('2026-12-04T09:00:00.000Z');
  });

  it('fonctionne de la même façon pour la démonstration', async () => {
    await toutRemplir();
    await reinitialiserEspace('demo');
    expect(await etat('demo')).toEqual({ donnees: 0, copie: null, derniereSauvegarde: null });
    expect((await etat('test')).donnees).toBe(2);
    expect((await etat('reel')).donnees).toBe(2);
  });

  it('reconnaît les préférences propres à un espace d\'après leur nom, et seulement celles-là', () => {
    expect(estPreferenceDeLEspace('derniereSauvegarde:test', 'test')).toBe(true);
    expect(estPreferenceDeLEspace('derniereSauvegarde:test', 'reel')).toBe(false);
    expect(estPreferenceDeLEspace('theme', 'test')).toBe(false);
    expect(estPreferenceDeLEspace('espaceActif', 'test')).toBe(false);
  });
});

describe('suppression volontaire des données de « Mon budget »', () => {
  it('exige le mot de confirmation (majuscules et espaces autour ignorés)', () => {
    expect(MOT_CONFIRMATION_SUPPRESSION).toBe('SUPPRIMER');
    expect(confirmationSuppressionValide('SUPPRIMER')).toBe(true);
    expect(confirmationSuppressionValide('  supprimer ')).toBe(true);
    for (const faux of ['', 'supprime', 'OUI', 'SUPPRIMER TOUT', 'SUPP RIMER']) {
      expect(confirmationSuppressionValide(faux), faux).toBe(false);
    }
  });

  it('ne supprime rien sans la bonne confirmation', async () => {
    await toutRemplir();
    const avant = await etat('reel');
    await expect(supprimerDonneesReelles('')).rejects.toThrow();
    await expect(supprimerDonneesReelles('non')).rejects.toThrow();
    expect(await etat('reel')).toEqual(avant);
  });

  it('efface les données, la copie de sécurité temporaire (qui contient les données supprimées) et la date de sauvegarde', async () => {
    await toutRemplir();
    await supprimerDonneesReelles('supprimer');
    expect(await etat('reel')).toEqual({ donnees: 0, copie: null, derniereSauvegarde: null });
    // Aucune trace des données supprimées ne reste dans la base de l'appareil.
    expect(JSON.stringify(await ouvrirMeta().instantanes.toArray())).not.toContain('secret-reel');
  });

  it('ne touche ni à la démonstration, ni au test, ni à leurs copies, ni aux réglages communs', async () => {
    await toutRemplir();
    const demoAvant = await etat('demo');
    const testAvant = await etat('test');
    await supprimerDonneesReelles('SUPPRIMER');
    expect(await etat('demo')).toEqual(demoAvant);
    expect(await etat('test')).toEqual(testAvant);
    expect(demoAvant.donnees).toBe(2);
    expect(demoAvant.copie).not.toBeNull();
    expect(await lireTheme()).toBe('sombre');
  });

  it('ne touche pas aux sauvegardes enregistrées : le fichier exporté avant reste restaurable après la suppression', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'nomAffiche', valeur: 'Budget à retrouver' });
    const fichier = await creerSauvegarde(ouvrirEspace('reel'), 'reel', MDP, { iterations: 2_000 });
    await supprimerDonneesReelles('SUPPRIMER');
    expect(await ouvrirEspace('reel').parametres.count()).toBe(0);

    const ouverte = await ouvrirSauvegarde(examinerFichier(fichier.texte, 'reel'), MDP, ouvrirEspace('reel'));
    await restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverte);
    expect((await ouvrirEspace('reel').parametres.get('nomAffiche'))?.valeur).toBe('Budget à retrouver');
  });
});
