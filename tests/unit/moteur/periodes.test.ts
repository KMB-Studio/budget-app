import { describe, expect, it } from 'vitest';
import { cleEcheance, ErreurMoteur, genererPeriodes, indexPeriodeContenant, type Periode } from '../../../src/engine/index';
import { jourChoisi, MOIS_CIVIL } from './aides';

const bornes = (periodes: Periode[]): string[] => periodes.map((p) => `${p.debut}→${p.fin}`);

describe('moteur — périodes (R2)', () => {
  it('mois civil : du 1er inclus au 1er suivant exclu', () => {
    const periodes = genererPeriodes({ debutSuivi: '2027-01-15', reglagesPeriode: [MOIS_CIVIL] }, '2027-04-10');
    expect(bornes(periodes)).toEqual(['2027-01-01→2027-02-01', '2027-02-01→2027-03-01', '2027-03-01→2027-04-01', '2027-04-01→2027-05-01']);
    expect(periodes.map((p) => p.nombreDeJours)).toEqual([31, 28, 31, 30]);
    // La première période est incomplète : le suivi a commencé le 15 janvier.
    expect(periodes[0]?.suiviCommenceLe).toBe('2027-01-15');
    expect(periodes[1]?.suiviCommenceLe).toBeNull();
  });

  it('CP-02 — jour choisi 31 en 2027 : 31 janv. → 28 févr. → 31 mars → 30 avr.', () => {
    const periodes = genererPeriodes({ debutSuivi: '2027-01-31', reglagesPeriode: [jourChoisi(31)] }, '2027-05-15');
    expect(bornes(periodes)).toEqual(['2027-01-31→2027-02-28', '2027-02-28→2027-03-31', '2027-03-31→2027-04-30', '2027-04-30→2027-05-31']);
    expect(periodes.map((p) => p.nombreDeJours)).toEqual([28, 31, 30, 31]);
  });

  it('CP-02 — jour choisi 31 en 2028 (bissextile) : 31 janv. → 29 févr.', () => {
    const periodes = genererPeriodes({ debutSuivi: '2028-01-31', reglagesPeriode: [jourChoisi(31)] }, '2028-03-15');
    expect(bornes(periodes).slice(0, 2)).toEqual(['2028-01-31→2028-02-29', '2028-02-29→2028-03-31']);
    expect(periodes[0]?.nombreDeJours).toBe(29);
  });

  it('jour choisi 29 et 30 : le dernier jour de février, en année normale et bissextile', () => {
    expect(bornes(genererPeriodes({ debutSuivi: '2027-01-29', reglagesPeriode: [jourChoisi(29)] }, '2027-03-30')).slice(0, 3)).toEqual([
      '2027-01-29→2027-02-28', '2027-02-28→2027-03-29', '2027-03-29→2027-04-29',
    ]);
    expect(bornes(genererPeriodes({ debutSuivi: '2028-01-30', reglagesPeriode: [jourChoisi(30)] }, '2028-03-31')).slice(0, 3)).toEqual([
      '2028-01-30→2028-02-29', '2028-02-29→2028-03-30', '2028-03-30→2028-04-30',
    ]);
  });

  it('jour choisi 26 : 31 jours puis 28 jours (S-21) ; le début du suivi tombe dans la période précédente', () => {
    const periodes = genererPeriodes({ debutSuivi: '2027-01-26', reglagesPeriode: [jourChoisi(26)] }, '2027-04-26');
    expect(bornes(periodes)).toEqual(['2027-01-26→2027-02-26', '2027-02-26→2027-03-26', '2027-03-26→2027-04-26', '2027-04-26→2027-05-26']);
    const milieu = genererPeriodes({ debutSuivi: '2027-01-10', reglagesPeriode: [jourChoisi(26)] }, '2027-02-01');
    expect(milieu[0]).toMatchObject({ debut: '2026-12-26', fin: '2027-01-26', suiviCommenceLe: '2027-01-10' });
  });

  it('aucun chevauchement, aucun trou : pour chaque jour choisi de 1 à 31, de 2027 à 2030 et de 2099 à 2101', () => {
    for (let jour = 1; jour <= 31; jour += 1) {
      for (const [debutSuivi, jusquau] of [['2027-01-01', '2030-12-31'], ['2099-06-01', '2101-12-31']] as const) {
        const periodes = genererPeriodes({ debutSuivi, reglagesPeriode: [jourChoisi(jour)] }, jusquau);
        for (let i = 1; i < periodes.length; i += 1) {
          expect(periodes[i]?.debut, `jour ${jour}`).toBe(periodes[i - 1]?.fin);
        }
        for (const p of periodes) {
          expect(p.nombreDeJours).toBeGreaterThanOrEqual(28);
          expect(p.nombreDeJours).toBeLessThanOrEqual(31);
        }
        // Chaque jour couvert appartient à exactement une période.
        expect(indexPeriodeContenant(periodes, debutSuivi)).toBeGreaterThanOrEqual(0);
        expect(indexPeriodeContenant(periodes, jusquau)).toBe(periodes.length - 1);
      }
    }
  });

  it('CP-03 — changement de type : la période en cours à la décision se termine à la date d\'effet (prolongée à 34 jours)', () => {
    const periodes = genererPeriodes(
      {
        debutSuivi: '2027-01-26',
        reglagesPeriode: [jourChoisi(26), { type: 'mois-civil', dateEffet: '2027-04-01', dateDecision: '2027-03-15' }],
      },
      '2027-05-10',
    );
    expect(bornes(periodes)).toEqual([
      '2027-01-26→2027-02-26',
      '2027-02-26→2027-04-01',
      '2027-04-01→2027-05-01',
      '2027-05-01→2027-06-01',
    ]);
    expect(periodes[1]).toMatchObject({ nombreDeJours: 34, bornesModifiees: 'prolongee', type: 'jour-choisi' });
    expect(periodes[2]).toMatchObject({ type: 'mois-civil', bornesModifiees: null });
    // Les périodes déjà terminées gardent leurs bornes.
    expect(periodes[0]?.bornesModifiees).toBeNull();
  });

  it('changement de type sans date de décision : la période qui contient la date d\'effet est raccourcie (jamais fusionnée)', () => {
    const periodes = genererPeriodes(
      { debutSuivi: '2027-01-26', reglagesPeriode: [jourChoisi(26), { type: 'mois-civil', dateEffet: '2027-03-10' }] },
      '2027-04-15',
    );
    expect(bornes(periodes)).toEqual(['2027-01-26→2027-02-26', '2027-02-26→2027-03-10', '2027-03-10→2027-04-01', '2027-04-01→2027-05-01']);
    expect(periodes[1]).toMatchObject({ nombreDeJours: 12, bornesModifiees: 'raccourcie' });
  });

  it('un changement de type ne peut pas prendre effet dans une période déjà terminée', () => {
    // Effet exactement au début de la période en cours (26 février) : elle est remplacée par celles du nouveau type.
    const periodes = genererPeriodes(
      { debutSuivi: '2027-01-26', reglagesPeriode: [jourChoisi(26), { type: 'mois-civil', dateEffet: '2027-02-26', dateDecision: '2027-03-01' }] },
      '2027-04-15',
    );
    expect(bornes(periodes)).toEqual(['2027-01-26→2027-02-26', '2027-02-26→2027-03-01', '2027-03-01→2027-04-01', '2027-04-01→2027-05-01']);
    // Effet le 10 février : cette date est dans la période terminée du 26 janvier au 26 février, qui garde ses bornes.
    expect(() =>
      genererPeriodes(
        { debutSuivi: '2027-01-26', reglagesPeriode: [jourChoisi(26), { type: 'mois-civil', dateEffet: '2027-02-10', dateDecision: '2027-03-01' }] },
        '2027-05-01',
      ),
    ).toThrow(/gardent leurs bornes/);
  });

  describe('de paie à paie', () => {
    const paie = (recues: string[]) =>
      genererPeriodes(
        {
          debutSuivi: '2027-01-01',
          reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2027-01-01', regleRevenuPrincipalId: 'alice' }],
          receptionsParRegle: { alice: recues },
        },
        '2027-12-31',
        '2027-03-30',
      );

    it('la période commence à la réception du revenu principal et finit à la suivante (S-22)', () => {
      const periodes = paie(['2027-01-26', '2027-02-26', '2027-03-27']);
      expect(bornes(periodes).slice(0, 2)).toEqual(['2027-01-26→2027-02-26', '2027-02-26→2027-03-27']);
      expect(periodes.slice(0, 2).map((p) => p.nombreDeJours)).toEqual([31, 29]);
    });

    it('tant que le revenu suivant n\'est pas reçu, la période est OUVERTE, de la même durée que la précédente', () => {
      const periodes = paie(['2027-01-26', '2027-02-26', '2027-03-27']);
      const derniere = periodes[periodes.length - 1];
      expect(derniere).toMatchObject({ debut: '2027-03-27', fin: '2027-04-25', ouverte: true, finPrevue: true, nombreDeJours: 29 });
      expect(periodes).toHaveLength(3); // on ne prévoit pas les périodes suivantes
    });

    it('si la paie est en retard, la période reste ouverte jusqu\'à aujourd\'hui', () => {
      const periodes = genererPeriodes(
        {
          debutSuivi: '2027-01-01',
          reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2027-01-01', regleRevenuPrincipalId: 'alice' }],
          receptionsParRegle: { alice: ['2027-01-26', '2027-02-26'] },
        },
        '2027-12-31',
        '2027-04-10',
      );
      expect(periodes[periodes.length - 1]).toMatchObject({ debut: '2027-02-26', fin: '2027-04-11', ouverte: true });
    });

    it('sans aucune réception : une seule période ouverte d\'un mois à partir du début du suivi', () => {
      const periodes = genererPeriodes(
        {
          debutSuivi: '2027-01-10',
          reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2027-01-10', regleRevenuPrincipalId: 'alice' }],
        },
        '2027-12-31',
        '2027-01-20',
      );
      expect(bornes(periodes)).toEqual(['2027-01-10→2027-02-10']);
      expect(periodes[0]?.ouverte).toBe(true);
    });

    it('CP-01 — 47 jours puis 84 jours puis 120 jours : la durée n\'est jamais plafonnée', () => {
      for (const [suivante, jours] of [['2027-03-14', 47], ['2027-04-20', 84], ['2027-05-26', 120]] as const) {
        const periodes = paie(['2027-01-26', suivante]);
        expect(periodes[0]?.nombreDeJours).toBe(jours);
      }
    });
  });

  it('refuse les réglages inutilisables', () => {
    const base = { debutSuivi: '2027-01-01' } as const;
    expect(() => genererPeriodes({ ...base, reglagesPeriode: [] }, '2027-02-01')).toThrow(/réglage de période est nécessaire/);
    expect(() => genererPeriodes({ ...base, reglagesPeriode: [jourChoisi(32)] }, '2027-02-01')).toThrow(/1 à 31/);
    expect(() => genererPeriodes({ ...base, reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2027-01-01' }] }, '2027-02-01')).toThrow(/revenu principal/);
    expect(() => genererPeriodes({ ...base, reglagesPeriode: [{ type: 'mois-civil', dateEffet: '2027-02-01' }] }, '2027-03-01')).toThrow(/au plus tard au début du suivi/);
    expect(() => genererPeriodes({ ...base, reglagesPeriode: [MOIS_CIVIL, { type: 'mois-civil', dateEffet: '2020-01-01' }] }, '2027-03-01')).toThrow(/même jour/);
    expect(() => genererPeriodes({ debutSuivi: '2027-02-30', reglagesPeriode: [MOIS_CIVIL] }, '2027-03-01')).toThrow(ErreurMoteur);
    expect(cleEcheance('a', '2027-01-01')).toBe('a@2027-01-01');
  });
});
