import { describe, expect, it } from 'vitest';
import {
  ajouterJours,
  ajouterMois,
  dateDepuisNumero,
  dateDuMois,
  differenceEnJours,
  ecrireDate,
  estBissextile,
  estDateValide,
  jourDeLaSemaine,
  joursDansLeMois,
  libelleDate,
  lireDate,
  numeroDeJour,
  ErreurMoteur,
} from '../../../src/engine/index';

describe('moteur — dates du calendrier local', () => {
  it('années bissextiles : 2028 oui, 2100 non, 2000 oui, 2027 non', () => {
    expect(estBissextile(2028)).toBe(true);
    expect(estBissextile(2100)).toBe(false);
    expect(estBissextile(2000)).toBe(true);
    expect(estBissextile(2027)).toBe(false);
    expect(joursDansLeMois(2028, 2)).toBe(29);
    expect(joursDansLeMois(2027, 2)).toBe(28);
    expect(joursDansLeMois(2100, 2)).toBe(28);
  });

  it('le numéro de jour est celui du calendrier (comparé à l\'objet Date, pour chaque jour de 1900 à 2200)', () => {
    const debut = Date.UTC(1900, 0, 1) / 86_400_000;
    const fin = Date.UTC(2200, 11, 31) / 86_400_000;
    for (let n = debut; n <= fin; n += 1) {
      const d = new Date(n * 86_400_000);
      const attendu = `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
      expect(dateDepuisNumero(n)).toBe(attendu);
      expect(numeroDeJour(attendu)).toBe(n);
    }
  });

  it('jour de la semaine : le 1er février 2027 est un lundi', () => {
    expect(jourDeLaSemaine('2027-02-01')).toBe(1);
    expect(jourDeLaSemaine('2027-02-07')).toBe(7);
    expect(jourDeLaSemaine('2000-01-01')).toBe(6); // samedi
  });

  it('refuse une date qui n\'existe pas, sans la corriger', () => {
    for (const mauvaise of ['2027-02-29', '2027-13-01', '2027-00-10', '2027-04-31', '27-01-01', '2027-1-1', '', '2027-01-01T00:00']) {
      expect(estDateValide(mauvaise), mauvaise).toBe(false);
      expect(() => lireDate(mauvaise), mauvaise).toThrow(ErreurMoteur);
    }
    expect(estDateValide('2028-02-29')).toBe(true);
    expect(() => ecrireDate(2027, 2, 29)).toThrow(ErreurMoteur);
  });

  it('un jour qui n\'existe pas dans le mois devient le dernier jour du mois (R2.3)', () => {
    expect(dateDuMois(2027, 2, 31)).toBe('2027-02-28');
    expect(dateDuMois(2028, 2, 31)).toBe('2028-02-29');
    expect(dateDuMois(2027, 4, 31)).toBe('2027-04-30');
    expect(dateDuMois(2027, 1, 31)).toBe('2027-01-31');
    expect(dateDuMois(2027, 2, 29)).toBe('2027-02-28');
  });

  it('ajouter des mois garde le jour voulu sans dérive (le 31 janvier + 1 mois = 28 février, + 2 mois = 31 mars)', () => {
    expect(ajouterMois('2027-01-31', 1)).toBe('2027-02-28');
    expect(ajouterMois('2027-01-31', 2)).toBe('2027-03-31');
    expect(ajouterMois('2027-01-31', 13)).toBe('2028-02-29');
    expect(ajouterMois('2027-03-15', -3)).toBe('2026-12-15');
  });

  it('ajouter des jours et mesurer une durée', () => {
    expect(ajouterJours('2027-02-28', 1)).toBe('2027-03-01');
    expect(ajouterJours('2028-02-28', 1)).toBe('2028-02-29');
    expect(ajouterJours('2027-01-01', -1)).toBe('2026-12-31');
    expect(differenceEnJours('2027-01-26', '2027-03-14')).toBe(47);
    expect(differenceEnJours('2027-01-26', '2027-04-20')).toBe(84);
  });

  it('écrit les dates pour les messages', () => {
    expect(libelleDate('2027-03-01')).toBe('1er mars 2027');
    expect(libelleDate('2027-12-26')).toBe('26 décembre 2027');
  });
});
