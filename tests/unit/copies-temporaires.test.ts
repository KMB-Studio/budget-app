import { describe, expect, it } from 'vitest';
import { JOURS_CONSERVATION_COPIES_TEMPORAIRES } from '../../src/config/app-config';
import { creerSauvegarde } from '../../src/backup/export';
import { examinerFichier, ouvrirSauvegarde, restaurer } from '../../src/backup/restore';
import {
  dateSuppressionPrevue,
  estPerimee,
  lireCopie,
  purgerCopiesPerimees,
  supprimerCopie,
} from '../../src/storage/copies';
import { avecOperationProtegee } from '../../src/storage/operations';
import { ouvrirEspace, ouvrirMeta, type IdEspace } from '../../src/storage/spaces';

const JOUR = 24 * 60 * 60 * 1000;
const DEBUT = new Date('2026-12-04T10:00:00.000Z');
const apres = (jours: number, base: Date = DEBUT): Date => new Date(base.getTime() + jours * JOUR);

async function poserCopie(espace: IdEspace, creeLe: Date | string, motif?: 'restauration' | 'migration'): Promise<void> {
  await ouvrirMeta().instantanes.put({
    espace,
    creeLe: typeof creeLe === 'string' ? creeLe : creeLe.toISOString(),
    contenu: '{"versionSchema":1,"tables":{"parametres":[]}}',
    ...(motif ? { motif } : {}),
  });
}

describe('durée de vie des copies de sécurité temporaires', () => {
  it('la durée est de 30 jours (valeur provisoire du propriétaire)', () => {
    expect(JOURS_CONSERVATION_COPIES_TEMPORAIRES).toBe(30);
  });

  it('annonce la date de suppression automatique : 30 jours après la création', () => {
    expect(dateSuppressionPrevue('2026-12-04T10:00:00.000Z')).toBe('2027-01-03T10:00:00.000Z');
    expect(dateSuppressionPrevue('pas une date')).toBeNull();
  });

  it('une copie est périmée à 30 jours exactement, pas avant', () => {
    expect(estPerimee(DEBUT.toISOString(), apres(0))).toBe(false);
    expect(estPerimee(DEBUT.toISOString(), apres(29.99))).toBe(false);
    expect(estPerimee(DEBUT.toISOString(), apres(30))).toBe(true);
    expect(estPerimee(DEBUT.toISOString(), apres(400))).toBe(true);
  });

  it('une date illisible est périmée ; une date dans le futur ne l\'est pas (horloge douteuse)', () => {
    expect(estPerimee('abîmée', DEBUT)).toBe(true);
    expect(estPerimee(apres(5).toISOString(), DEBUT)).toBe(false);
  });
});

describe('nettoyage automatique des copies temporaires', () => {
  it('supprime les copies périmées et garde les récentes, dans chaque espace', async () => {
    await poserCopie('reel', apres(-31));
    await poserCopie('demo', apres(-29));
    await poserCopie('test', apres(-100), 'migration');
    const purgees = await purgerCopiesPerimees(ouvrirMeta(), DEBUT);
    expect(purgees).toEqual(['reel', 'test']);
    expect(await lireCopie(ouvrirMeta(), 'reel')).toBeNull();
    expect(await lireCopie(ouvrirMeta(), 'test')).toBeNull();
    expect(await lireCopie(ouvrirMeta(), 'demo')).not.toBeNull();
  });

  it('fonctionne au retour dans l\'application après une très longue fermeture (un an)', async () => {
    await poserCopie('reel', DEBUT);
    await poserCopie('demo', apres(1));
    // Aucun minuteur n'a tourné pendant un an : le contrôle se fait simplement à la réouverture.
    const purgees = await purgerCopiesPerimees(ouvrirMeta(), apres(365));
    expect(purgees).toEqual(['reel', 'demo']);
    expect(await ouvrirMeta().instantanes.count()).toBe(0);
  });

  it('ne supprime rien tant que l\'horloge n\'a pas atteint la date', async () => {
    await poserCopie('reel', DEBUT);
    expect(await purgerCopiesPerimees(ouvrirMeta(), apres(29))).toEqual([]);
    expect(await lireCopie(ouvrirMeta(), 'reel')).not.toBeNull();
  });

  it('ne supprime jamais une copie pendant l\'opération qu\'elle protège', async () => {
    await poserCopie('reel', DEBUT);
    let pendant: string[] | undefined;
    await avecOperationProtegee(async () => {
      pendant = await purgerCopiesPerimees(ouvrirMeta(), apres(365));
    });
    expect(pendant).toEqual([]);
    expect(await lireCopie(ouvrirMeta(), 'reel')).not.toBeNull();
    // L'opération terminée, le nettoyage reprend normalement.
    expect(await purgerCopiesPerimees(ouvrirMeta(), apres(365))).toEqual(['reel']);
  });

  it('le nettoyage reprend même si l\'opération protégée a échoué', async () => {
    await poserCopie('reel', DEBUT);
    await expect(avecOperationProtegee(() => Promise.reject(new Error('échec')))).rejects.toThrow('échec');
    expect(await purgerCopiesPerimees(ouvrirMeta(), apres(365))).toEqual(['reel']);
  });

  it('permet de supprimer une copie à la main', async () => {
    await poserCopie('reel', DEBUT);
    await supprimerCopie(ouvrirMeta(), 'reel');
    expect(await lireCopie(ouvrirMeta(), 'reel')).toBeNull();
  });

  it('décrit les copies : motif, date de création et date de suppression ; les copies de la version 0.1.0 sont des copies d\'avant restauration', async () => {
    await poserCopie('reel', DEBUT);
    await poserCopie('demo', DEBUT, 'migration');
    expect(await lireCopie(ouvrirMeta(), 'reel')).toEqual({
      espace: 'reel',
      creeLe: DEBUT.toISOString(),
      supprimeLe: '2027-01-03T10:00:00.000Z',
      motif: 'restauration',
    });
    expect((await lireCopie(ouvrirMeta(), 'demo'))?.motif).toBe('migration');
    expect(await lireCopie(ouvrirMeta(), 'test')).toBeNull();
  });
});

describe('les sauvegardes personnelles exportées ne sont JAMAIS touchées par le nettoyage', () => {
  it('un fichier de sauvegarde très ancien reste restaurable après le nettoyage', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'nomAffiche', valeur: 'Budget exemple' });
    const fichier = await creerSauvegarde(ouvrirEspace('reel'), 'reel', 'mot-de-passe-test', { iterations: 2_000, maintenant: DEBUT });
    const texteAvant = fichier.texte;

    // Une copie temporaire existe aussi ; dix ans plus tard, elle est supprimée, le fichier non.
    await poserCopie('reel', DEBUT);
    expect(await purgerCopiesPerimees(ouvrirMeta(), apres(3650))).toEqual(['reel']);
    expect(fichier.texte).toBe(texteAvant);

    await ouvrirEspace('reel').parametres.clear();
    const ouverte = await ouvrirSauvegarde(examinerFichier(fichier.texte, 'reel'), 'mot-de-passe-test', ouvrirEspace('reel'));
    await restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverte, apres(3650));
    expect((await ouvrirEspace('reel').parametres.get('nomAffiche'))?.valeur).toBe('Budget exemple');
  });

  it('le nettoyage ne modifie ni les données des espaces ni les préférences de l\'appareil', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'a', valeur: 1 });
    await ouvrirEspace('demo').parametres.put({ cle: 'b', valeur: 2 });
    await ouvrirMeta().preferences.bulkPut([
      { cle: 'theme', valeur: 'sombre' },
      { cle: 'derniereSauvegarde:reel', valeur: DEBUT.toISOString() },
    ]);
    await poserCopie('reel', DEBUT);
    await purgerCopiesPerimees(ouvrirMeta(), apres(365));
    expect(await ouvrirEspace('reel').parametres.toArray()).toEqual([{ cle: 'a', valeur: 1 }]);
    expect(await ouvrirEspace('demo').parametres.toArray()).toEqual([{ cle: 'b', valeur: 2 }]);
    expect((await ouvrirMeta().preferences.toArray()).map((p) => p.cle).sort()).toEqual(['derniereSauvegarde:reel', 'theme']);
  });
});
