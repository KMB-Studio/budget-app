import { describe, expect, it } from 'vitest';
import { calculerRappel, espaceContientDonnees, type EntreesRappel } from '../../src/backup/rappels';
import { FREQUENCE_RAPPEL_PAR_DEFAUT, FREQUENCES_RAPPEL } from '../../src/config/app-config';
import {
  ecrireDernierFichier,
  ecrireFrequenceRappel,
  ecrireRappelReporteJusqua,
  lireDernierFichier,
  lireFrequenceRappel,
  lireRappelReporteJusqua,
} from '../../src/storage/preferences';
import { ouvrirEspace, ouvrirMeta, reinitialiserEspace } from '../../src/storage/spaces';

const JOUR = 24 * 60 * 60 * 1000;
const MAINTENANT = new Date('2026-12-06T10:00:00.000Z');
const ilYa = (jours: number): string => new Date(MAINTENANT.getTime() - jours * JOUR).toISOString();

function entrees(surcharge: Partial<EntreesRappel> = {}): EntreesRappel {
  return {
    espace: 'reel',
    frequence: 15,
    derniereSauvegarde: ilYa(3),
    contientDonnees: true,
    reporteJusqua: null,
    maintenant: MAINTENANT,
    ...surcharge,
  };
}

describe('réglage des rappels', () => {
  it('propose 7, 15 et 30 jours, ou aucun rappel ; 15 jours par défaut', () => {
    expect([...FREQUENCES_RAPPEL]).toEqual([7, 15, 30, 0]);
    expect(FREQUENCE_RAPPEL_PAR_DEFAUT).toBe(15);
  });

  it('un appareil sans réglage (ancienne version) reçoit 15 jours ; le choix est conservé, y compris « aucun rappel »', async () => {
    expect(await lireFrequenceRappel()).toBe(15);
    await ecrireFrequenceRappel(7);
    expect(await lireFrequenceRappel()).toBe(7);
    await ecrireFrequenceRappel(0);
    expect(await lireFrequenceRappel()).toBe(0);
    await ouvrirMeta().preferences.put({ cle: 'rappelFrequenceJours', valeur: 12 });
    expect(await lireFrequenceRappel()).toBe(15);
  });
});

describe('quand faut-il rappeler ?', () => {
  it('à jour tant que la fréquence n\'est pas atteinte, puis dû le jour dit', () => {
    expect(calculerRappel(entrees({ derniereSauvegarde: ilYa(14) }))).toMatchObject({ type: 'a-jour', du: false, jours: 14 });
    expect(calculerRappel(entrees({ derniereSauvegarde: ilYa(15) }))).toMatchObject({ type: 'du', du: true, jours: 15 });
    expect(calculerRappel(entrees({ derniereSauvegarde: ilYa(40) }))).toMatchObject({ type: 'du', du: true });
  });

  it('respecte chaque fréquence : 7, 15 et 30 jours', () => {
    for (const frequence of [7, 15, 30] as const) {
      expect(calculerRappel(entrees({ frequence, derniereSauvegarde: ilYa(frequence - 1) })).du).toBe(false);
      expect(calculerRappel(entrees({ frequence, derniereSauvegarde: ilYa(frequence) })).du).toBe(true);
    }
  });

  it('annonce la date du prochain rappel', () => {
    const etat = calculerRappel(entrees({ derniereSauvegarde: '2026-12-01T10:00:00.000Z', frequence: 15 }));
    expect(etat.prochainLe).toBe('2026-12-16T10:00:00.000Z');
  });

  it('rappels désactivés : jamais « à faire », même sans sauvegarde ou très ancienne', () => {
    expect(calculerRappel(entrees({ frequence: 0, derniereSauvegarde: ilYa(400) }))).toMatchObject({ type: 'desactive', du: false });
    expect(calculerRappel(entrees({ frequence: 0, derniereSauvegarde: null }))).toMatchObject({ type: 'desactive', du: false });
  });

  it('jamais sauvegardé : rappel seulement s\'il y a quelque chose à protéger', () => {
    expect(calculerRappel(entrees({ derniereSauvegarde: null, contientDonnees: true }))).toMatchObject({ type: 'jamais', du: true });
    expect(calculerRappel(entrees({ derniereSauvegarde: null, contientDonnees: false }))).toMatchObject({
      type: 'rien-a-sauvegarder',
      du: false,
    });
  });

  it('seul « Mon budget » est concerné : jamais de rappel pour la démonstration et le test', () => {
    for (const espace of ['demo', 'test'] as const) {
      expect(calculerRappel(entrees({ espace, derniereSauvegarde: null }))).toMatchObject({ type: 'sans-objet', du: false });
      expect(calculerRappel(entrees({ espace, derniereSauvegarde: ilYa(400) }))).toMatchObject({ type: 'sans-objet', du: false });
    }
  });

  it('« Me le rappeler demain » suspend le rappel jusqu\'à la date, puis il revient', () => {
    const du = entrees({ derniereSauvegarde: ilYa(20) });
    const demain = new Date(MAINTENANT.getTime() + JOUR / 2).toISOString();
    expect(calculerRappel({ ...du, reporteJusqua: demain })).toMatchObject({ type: 'reporte', du: false });
    expect(calculerRappel({ ...du, reporteJusqua: ilYa(0.1) })).toMatchObject({ type: 'du', du: true });
  });

  it('un report beaucoup trop lointain (horloge déréglée) n\'est pas cru', () => {
    const lointain = new Date(MAINTENANT.getTime() + 60 * JOUR).toISOString();
    expect(calculerRappel(entrees({ derniereSauvegarde: ilYa(20), reporteJusqua: lointain })).type).toBe('du');
  });

  it('horloge douteuse : une date de sauvegarde dans le futur ne donne ni faux rappel ni faux « tout va bien »', () => {
    const futur = new Date(MAINTENANT.getTime() + 3 * JOUR).toISOString();
    expect(calculerRappel(entrees({ derniereSauvegarde: futur }))).toMatchObject({ type: 'horloge-douteuse', du: false });
    expect(calculerRappel(entrees({ derniereSauvegarde: 'pas une date' }))).toMatchObject({ type: 'horloge-douteuse', du: false });
  });

  it('quelques minutes d\'écart d\'horloge sont tolérées', () => {
    const presque = new Date(MAINTENANT.getTime() + 60 * 1000).toISOString();
    expect(calculerRappel(entrees({ derniereSauvegarde: presque })).type).toBe('a-jour');
  });
});

describe('contenu à protéger et réglages propres à un espace', () => {
  it('détecte si un espace contient quelque chose', async () => {
    expect(await espaceContientDonnees(ouvrirEspace('reel'))).toBe(false);
    await ouvrirEspace('reel').parametres.put({ cle: 'nomAffiche', valeur: 'Budget de test' });
    expect(await espaceContientDonnees(ouvrirEspace('reel'))).toBe(true);
  });

  it('le dernier fichier et le report du rappel sont propres à l\'espace et effacés avec lui, sans toucher aux autres', async () => {
    await ecrireDernierFichier('test', { nom: 'TEST-06-12-26-14h30.kombien', moyen: 'telechargement' });
    await ecrireDernierFichier('demo', { nom: 'DEMO-06-12-26-14h30.kombien', moyen: 'fenetre' });
    await ecrireRappelReporteJusqua('test', MAINTENANT.toISOString());
    await ecrireFrequenceRappel(30);
    await reinitialiserEspace('test');
    expect(await lireDernierFichier('test')).toBeNull();
    expect(await lireRappelReporteJusqua('test')).toBeNull();
    expect(await lireDernierFichier('demo')).toEqual({ nom: 'DEMO-06-12-26-14h30.kombien', moyen: 'fenetre' });
    expect(await lireFrequenceRappel()).toBe(30);
  });

  it('ignore un « dernier fichier » abîmé', async () => {
    await ouvrirMeta().preferences.put({ cle: 'dernierFichier:reel', valeur: { nom: 12, moyen: 'autre' } });
    expect(await lireDernierFichier('reel')).toBeNull();
  });
});
