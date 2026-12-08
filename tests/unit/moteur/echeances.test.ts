import { describe, expect, it } from 'vitest';
import { cleEcheance, ErreurMoteur, genererEcheances, lireCleEcheance } from '../../../src/engine/index';
import { E, mensuelle, regle } from './aides';

const dates = (r: ReturnType<typeof mensuelle>, debut: string, fin: string): string[] =>
  genererEcheances(r, debut, fin).map((e) => e.dateNominale);

describe('moteur — échéances : une par date prévue (C1)', () => {
  it('une règle mensuelle donne exactement une échéance par mois, le jour voulu', () => {
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('650,00'), 5);
    expect(dates(loyer, '2027-01-01', '2027-04-01')).toEqual(['2027-01-05', '2027-02-05', '2027-03-05']);
  });

  it('jour 29, 30, 31 : le dernier jour des mois plus courts, sans dérive d\'un mois à l\'autre', () => {
    const fin31 = mensuelle('s', 'revenu', 'Salaire', E('2 000,00'), 31);
    expect(dates(fin31, '2027-01-01', '2027-06-01')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
    expect(dates(fin31, '2028-02-01', '2028-03-01')).toEqual(['2028-02-29']);
    const le30 = mensuelle('l', 'charge', 'Loyer', E('650,00'), 30);
    expect(dates(le30, '2027-02-01', '2027-04-01')).toEqual(['2027-02-28', '2027-03-30']);
  });

  it('l\'échéance a une clé stable (règle + date nominale) : la même règle donne toujours les mêmes clés', () => {
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('650,00'), 5);
    const a = genererEcheances(loyer, '2027-01-01', '2027-04-01');
    const b = genererEcheances(loyer, '2027-01-01', '2027-04-01');
    expect(a.map((e) => e.cle)).toEqual(b.map((e) => e.cle));
    expect(a[0]?.cle).toBe(cleEcheance('loyer', '2027-01-05'));
    expect(lireCleEcheance(cleEcheance('loyer', '2027-01-05'))).toEqual({ regleId: 'loyer', dateNominale: '2027-01-05' });
    expect(lireCleEcheance('sans-separateur')).toBeNull();
    // Générer par morceaux ou d'un seul coup donne le même ensemble, sans doublon ni oubli.
    const morceaux = [...genererEcheances(loyer, '2027-01-01', '2027-02-10'), ...genererEcheances(loyer, '2027-02-10', '2027-04-01')];
    expect(morceaux.map((e) => e.cle)).toEqual(a.map((e) => e.cle));
  });

  it('bimestrielle, trimestrielle, semestrielle et annuelle : le mois d\'ancrage donne le rythme', () => {
    const eau = regle('eau', 'charge', 'Eau', E('60,00'), { type: 'bimestrielle', ancrage: '2027-01-10' });
    expect(genererEcheances(eau, '2027-01-01', '2028-01-01').map((e) => e.dateNominale)).toEqual([
      '2027-01-10', '2027-03-10', '2027-05-10', '2027-07-10', '2027-09-10', '2027-11-10',
    ]);
    const trimestre = regle('t', 'charge', 'Trimestre', E('120,00'), { type: 'trimestrielle', ancrage: '2026-03-15' });
    expect(genererEcheances(trimestre, '2027-01-01', '2028-01-01').map((e) => e.dateNominale)).toEqual([
      '2027-03-15', '2027-06-15', '2027-09-15', '2027-12-15',
    ]);
    const taxe = regle('taxe', 'charge', 'Taxe', E('300,00'), { type: 'semestrielle', ancrage: '2027-03-01' });
    expect(genererEcheances(taxe, '2027-01-01', '2028-06-01').map((e) => e.dateNominale)).toEqual(['2027-03-01', '2027-09-01', '2028-03-01']);
    const annuelle = regle('a', 'charge', 'Assurance', E('600,00'), { type: 'annuelle', ancrage: '2026-12-15' });
    expect(genererEcheances(annuelle, '2027-01-01', '2029-01-01').map((e) => e.dateNominale)).toEqual(['2027-12-15', '2028-12-15']);
  });

  it('annuelle le 29 février : le 28 février les années non bissextiles', () => {
    const r = regle('a', 'charge', 'Annuelle', E('10,00'), { type: 'annuelle', ancrage: '2028-02-29' });
    expect(genererEcheances(r, '2027-01-01', '2030-01-01').map((e) => e.dateNominale)).toEqual(['2027-02-28', '2028-02-29', '2029-02-28']);
  });

  it('chaque lundi : 4 ou 5 échéances selon le mois (S-200)', () => {
    const poche = regle('poche', 'revenu', 'Argent de poche', E('10,00'), { type: 'personnalisee', chaque: 1, unite: 'semaines', ancrage: '2027-02-01' });
    const compte = (a: string, b: string): number => genererEcheances(poche, a, b).length;
    expect(compte('2027-02-01', '2027-03-01')).toBe(4);
    expect(compte('2027-03-01', '2027-04-01')).toBe(5);
    expect(compte('2027-04-01', '2027-05-01')).toBe(4);
    // Le rythme se prolonge avant la date d'ancrage.
    expect(genererEcheances(poche, '2027-01-20', '2027-02-02').map((e) => e.dateNominale)).toEqual(['2027-01-25', '2027-02-01']);
  });

  it('personnalisée : tous les 10 jours, toutes les 6 semaines, tous les 4 mois', () => {
    const jours = regle('j', 'charge', 'Tous les 10 jours', E('5,00'), { type: 'personnalisee', chaque: 10, unite: 'jours', ancrage: '2027-01-01' });
    expect(genererEcheances(jours, '2027-01-01', '2027-02-01').map((e) => e.dateNominale)).toEqual(['2027-01-01', '2027-01-11', '2027-01-21', '2027-01-31']);
    const semaines = regle('s', 'charge', 'Six semaines', E('5,00'), { type: 'personnalisee', chaque: 6, unite: 'semaines', ancrage: '2027-01-04' });
    expect(genererEcheances(semaines, '2027-01-01', '2027-04-01').map((e) => e.dateNominale)).toEqual(['2027-01-04', '2027-02-15', '2027-03-29']);
    const mois = regle('m', 'charge', 'Quatre mois', E('5,00'), { type: 'personnalisee', chaque: 4, unite: 'mois', ancrage: '2027-01-31' });
    expect(genererEcheances(mois, '2027-01-01', '2028-02-01').map((e) => e.dateNominale)).toEqual(['2027-01-31', '2027-05-31', '2027-09-30', '2028-01-31']);
  });

  it('irrégulière : les dates saisies une à une, chacune avec son montant ou celui de la règle', () => {
    const visite = regle('visite', 'charge', 'Visite d\'entretien', E('80,00'), {
      type: 'irreguliere',
      dates: [
        { date: '2027-02-12' },
        { date: '2027-06-03', montant: E('45,00') },
        { date: '2027-11-20', montant: E('110,00') },
        { date: '2028-01-05', montant: null },
      ],
    });
    const echeances = genererEcheances(visite, '2027-01-01', '2028-12-31');
    expect(echeances.map((e) => [e.dateNominale, e.montantPrevu])).toEqual([
      ['2027-02-12', E('80,00')],
      ['2027-06-03', E('45,00')],
      ['2027-11-20', E('110,00')],
      ['2028-01-05', null],
    ]);
    expect(genererEcheances(visite, '2027-03-01', '2027-07-01').map((e) => e.dateNominale)).toEqual(['2027-06-03']);
  });

  it('irrégulière : deux échéances le même jour sont refusées (une échéance par date)', () => {
    const doublon = regle('d', 'charge', 'Doublon', E('1,00'), { type: 'irreguliere', dates: [{ date: '2027-02-12' }, { date: '2027-02-12' }] });
    expect(() => genererEcheances(doublon, '2027-01-01', '2028-01-01')).toThrow(ErreurMoteur);
  });

  it('mois concernés : une bourse de septembre à juin n\'a aucune échéance en juillet ni en août (S-202)', () => {
    const bourse = mensuelle('bourse', 'revenu', 'Bourse', E('400,00'), 5, { moisConcernes: [9, 10, 11, 12, 1, 2, 3, 4, 5, 6] });
    const mois = genererEcheances(bourse, '2027-01-01', '2028-01-01').map((e) => e.dateNominale.slice(5, 7));
    expect(mois).toEqual(['01', '02', '03', '04', '05', '06', '09', '10', '11', '12']);
  });

  it('jour inconnu : le 1er du mois, marqué « jour approximatif » (V2-3) ; le montant n\'est jamais deviné', () => {
    const r = mensuelle('s', 'revenu', 'Salaire', E('1 900,00'), 26, { jourInconnu: true, precision: 'approximatif' });
    const echeances = genererEcheances(r, '2027-03-01', '2027-05-01');
    expect(echeances.map((e) => e.dateNominale)).toEqual(['2027-03-01', '2027-04-01']);
    expect(echeances.every((e) => e.jourApproximatif)).toBe(true);
    const connu = genererEcheances(mensuelle('c', 'revenu', 'Salaire', E('1 900,00'), 26), '2027-03-01', '2027-05-01');
    expect(connu.every((e) => !e.jourApproximatif)).toBe(true);
  });

  it('début et dernière échéance : rien avant le début, rien après la dernière (crédit qui se termine)', () => {
    const credit = mensuelle('c', 'credit', 'Crédit', E('250,00'), 5, { debut: '2027-02-01', derniereEcheance: '2027-04-05' });
    expect(dates(credit, '2027-01-01', '2027-12-31')).toEqual(['2027-02-05', '2027-03-05', '2027-04-05']);
  });

  it('une règle datée : chaque version s\'applique de sa date d\'effet jusqu\'à la suivante, l\'ancienne n\'est jamais effacée', () => {
    const edf = mensuelle('edf', 'charge', 'EDF', E('90,00'), 12);
    edf.versions = [
      { ...edf.versions[0]!, dateEffet: '2020-01-01', montant: E('90,00') },
      { ...edf.versions[0]!, dateEffet: '2027-03-01', montant: E('96,00') },
    ];
    const echeances = genererEcheances(edf, '2027-01-01', '2027-05-01');
    expect(echeances.map((e) => [e.dateNominale, e.montantPrevu])).toEqual([
      ['2027-01-12', E('90,00')],
      ['2027-02-12', E('90,00')],
      ['2027-03-12', E('96,00')],
      ['2027-04-12', E('96,00')],
    ]);
  });

  it('refuse les données inutilisables avec un message qui dit quoi corriger', () => {
    const base = mensuelle('r', 'charge', 'Loyer', E('650,00'), 5);
    expect(() => genererEcheances({ ...base, versions: [] }, '2027-01-01', '2027-02-01')).toThrow(/au moins une version/);
    expect(() => genererEcheances(regle('x', 'charge', 'X', 12.5, { type: 'mensuelle', ancrage: '2027-01-05' }), '2027-01-01', '2027-02-01')).toThrow(/entier de centimes/);
    expect(() => genererEcheances(regle('x', 'revenu', 'X', -100, { type: 'mensuelle', ancrage: '2027-01-05' }), '2027-01-01', '2027-02-01')).toThrow(/négatif/);
    expect(() => genererEcheances(regle('x', 'charge', 'X', 100, { type: 'personnalisee', chaque: 0, unite: 'jours', ancrage: '2027-01-05' }), '2027-01-01', '2027-02-01')).toThrow(/au moins égal à 1/);
    expect(() => genererEcheances(regle('x', 'charge', 'X', 100, { type: 'mensuelle', ancrage: '2027-02-30' }), '2027-01-01', '2027-02-01')).toThrow(/date valide/);
    expect(() => genererEcheances(mensuelle('x', 'charge', 'X', 100, 5, { moisConcernes: [13] }), '2027-01-01', '2027-02-01')).toThrow(/entre 1 et 12/);
  });
});
