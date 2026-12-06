import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ErreurSauvegarde } from '../../src/backup/errors';
import { examinerFichier, ouvrirSauvegarde, restaurer } from '../../src/backup/restore';
import { ouvrirEspace, ouvrirMeta } from '../../src/storage/spaces';

// Une VRAIE sauvegarde créée par la version 0.1.0 (étape 1), avec des données inventées, doit rester restaurable
// par toutes les versions suivantes. Ce fichier ne doit jamais être régénéré avec un code plus récent.

interface Fixture {
  synthetique: boolean;
  creeAvecVersion: string;
  espace: 'reel';
  motDePasseDeTest: string;
  fichier: string;
  contenuAttendu: { parametres: Array<{ cle: string; valeur: unknown }> };
}

const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/sauvegarde-etape-1.json', import.meta.url), 'utf-8'),
) as Fixture;

describe('compatibilité avec les anciennes sauvegardes', () => {
  it('le jeu d\'essai est bien un fichier de la version 0.1.0, chiffré avec les réglages d\'origine', () => {
    const fichier = examinerFichier(fixture.fichier, 'reel');
    expect(fichier.entete.versionApplication).toBe('0.1.0');
    expect(fichier.entete.versionSchema).toBe(1);
    expect(fichier.entete.derivation.iterations).toBe(600_000);
    expect(fixture.fichier).not.toContain('Budget de la famille Exemple');
  });

  it('une sauvegarde de la version 0.1.0 se restaure exactement, avec toutes ses valeurs (texte, date, octets, listes)', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'a-remplacer', valeur: 'données actuelles' });
    const ouverte = await ouvrirSauvegarde(
      examinerFichier(fixture.fichier, 'reel'),
      fixture.motDePasseDeTest,
      ouvrirEspace('reel'),
    );
    await restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverte);

    const lignes = await ouvrirEspace('reel').parametres.orderBy('cle').toArray();
    expect(lignes.map((l) => l.cle)).toEqual(['binaire', 'date', 'imbrique', 'nomAffiche']);
    expect(lignes.find((l) => l.cle === 'nomAffiche')?.valeur).toBe('Budget de la famille Exemple');
    expect(lignes.find((l) => l.cle === 'date')?.valeur).toEqual(new Date('2026-12-04T10:00:00.000Z'));
    expect(lignes.find((l) => l.cle === 'binaire')?.valeur).toEqual(new Uint8Array([9, 8, 7]));
    expect(lignes.find((l) => l.cle === 'imbrique')?.valeur).toEqual({ liste: [1, 2, { x: 'é' }], vide: null });
  });

  it('refuse toujours un mauvais mot de passe sur une ancienne sauvegarde, sans toucher aux données', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'a-garder', valeur: 1 });
    await expect(
      ouvrirSauvegarde(examinerFichier(fixture.fichier, 'reel'), 'mauvais-mot-de-passe', ouvrirEspace('reel')),
    ).rejects.toMatchObject({ code: 'MOT_DE_PASSE_INCORRECT' });
    expect(await ouvrirEspace('reel').parametres.count()).toBe(1);
  });

  it('refuse toujours de la restaurer dans un autre espace', () => {
    expect(() => examinerFichier(fixture.fichier, 'demo')).toThrow(ErreurSauvegarde);
  });
});

// Une sauvegarde PRODUITE PAR LE CODE de la version 0.1.1 (avant la simplification des sauvegardes de l'étape 1.2A) : ni le nouveau nom de fichier,
// ni le nouveau parcours ne changent le format. Le nom du fichier n'est jamais lu à la restauration.
interface Fixture011 {
  creeAvecVersion: string;
  motDePasseDeTest: string;
  fichier: string;
  contenuAttendu: { parametres: Array<{ cle: string; valeur: unknown }> };
}

const fixture011 = JSON.parse(
  readFileSync(new URL('../fixtures/sauvegarde-etape-1-1.json', import.meta.url), 'utf-8'),
) as Fixture011;

describe('compatibilité avec les sauvegardes de la version 0.1.1', () => {
  it('se restaure exactement, quel que soit le nom sous lequel le fichier a été rangé ou renommé', async () => {
    const fichier = examinerFichier(fixture011.fichier, 'reel');
    expect(fichier.entete.versionApplication).toBe('0.1.1');
    expect(fichier.entete.versionFormat).toBe(1);
    const ouverte = await ouvrirSauvegarde(fichier, fixture011.motDePasseDeTest, ouvrirEspace('reel'));
    await restaurer(ouvrirEspace('reel'), ouvrirMeta(), 'reel', ouverte);
    const lignes = await ouvrirEspace('reel').parametres.orderBy('cle').toArray();
    expect(lignes.map((l) => l.cle)).toEqual(['date', 'nomAffiche']);
    expect(lignes.find((l) => l.cle === 'nomAffiche')?.valeur).toBe('Budget Exemple Réel 0.1.1');
    expect(lignes.find((l) => l.cle === 'date')?.valeur).toEqual(new Date('2026-12-05T10:00:00.000Z'));
  });

  it('refuse un mauvais mot de passe sans toucher aux données, et ne contient rien de lisible en clair', async () => {
    await ouvrirEspace('reel').parametres.put({ cle: 'a-garder', valeur: 1 });
    expect(fixture011.fichier).not.toContain('Budget Exemple');
    await expect(
      ouvrirSauvegarde(examinerFichier(fixture011.fichier, 'reel'), 'mauvais-mot-de-passe', ouvrirEspace('reel')),
    ).rejects.toMatchObject({ code: 'MOT_DE_PASSE_INCORRECT' });
    expect(await ouvrirEspace('reel').parametres.count()).toBe(1);
  });
});
