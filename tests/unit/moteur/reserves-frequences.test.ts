import { describe, expect, it } from 'vitest';
import {
  calculerBilans,
  cleEcheance,
  type Frequence,
  type RegleRecurrente,
  type ResultatMoteur,
} from '../../../src/engine/index';
import { E, faits, jourChoisi, mensuelle, regle } from './aides';
import { verifierInvariants } from './invariants';

// Vérification n° 3 demandée par le propriétaire : « prévoir les réserves pour toutes les fréquences pertinentes, pas
// uniquement les factures annuelles ». Le CALCUL des réserves (provisions) est du temps 2C : il n'est pas programmé ici.
// Ces tests prouvent que le moteur du temps 2A donne, pour CHAQUE fréquence, tout ce qu'une réserve exigera : la date de
// chaque échéance, son montant (connu, estimé ou inconnu), la période qui la contient et donc le nombre de périodes qui la
// séparent de la précédente. La règle étendue (R8 généralisée) est proposée dans docs/etape-2a-verifications.md.

const options = { jusquau: '2029-12-31', budgetsReserves: 0 };

interface Cas {
  nom: string;
  frequence: Frequence;
  /** Nombre d'échéances attendu sur 2027, 2028 et 2029 (36 mois). */
  echeances: number;
  /** Écarts possibles, en périodes (mois civils), entre deux échéances consécutives. */
  ecartsEnPeriodes: number[];
}

const CAS: Cas[] = [
  { nom: 'bimestrielle', frequence: { type: 'bimestrielle', ancrage: '2026-01-15' }, echeances: 18, ecartsEnPeriodes: [2] },
  { nom: 'trimestrielle', frequence: { type: 'trimestrielle', ancrage: '2026-02-10' }, echeances: 12, ecartsEnPeriodes: [3] },
  { nom: 'semestrielle', frequence: { type: 'semestrielle', ancrage: '2026-03-20' }, echeances: 6, ecartsEnPeriodes: [6] },
  { nom: 'annuelle', frequence: { type: 'annuelle', ancrage: '2026-04-15' }, echeances: 3, ecartsEnPeriodes: [12] },
  { nom: 'tous les 4 mois', frequence: { type: 'personnalisee', chaque: 4, unite: 'mois', ancrage: '2026-05-05' }, echeances: 9, ecartsEnPeriodes: [4] },
  { nom: 'tous les 45 jours', frequence: { type: 'personnalisee', chaque: 45, unite: 'jours', ancrage: '2027-01-10' }, echeances: 25, ecartsEnPeriodes: [1, 2] },
  { nom: 'toutes les 6 semaines', frequence: { type: 'personnalisee', chaque: 6, unite: 'semaines', ancrage: '2027-01-04' }, echeances: 27, ecartsEnPeriodes: [1, 2] },
  { nom: 'tous les 18 mois', frequence: { type: 'personnalisee', chaque: 18, unite: 'mois', ancrage: '2027-02-12' }, echeances: 2, ecartsEnPeriodes: [18] },
];

function chargeSelon(frequence: Frequence, options2: { montantInconnu?: boolean; precision?: 'exact' | 'approximatif' } = {}): RegleRecurrente {
  return regle('charge', 'charge', 'Charge non mensuelle', E('360,00'), frequence, options2);
}

/** Les périodes (indices) qui contiennent une ligne de la règle, dans l'ordre. */
function periodesDeLaCharge(resultat: ResultatMoteur): number[] {
  const indices: number[] = [];
  resultat.periodes.forEach((bilan, index) => {
    for (const ligne of bilan.lignes) {
      if (ligne.regleId === 'charge') {
        indices.push(index);
      }
    }
  });
  return indices;
}

describe('moteur — de quoi une réserve a besoin, pour chaque fréquence (R8 généralisée, calcul au temps 2C)', () => {
  for (const cas of CAS) {
    it(`${cas.nom} : ${cas.echeances} échéances en 36 mois, chacune dans la période de sa date, une seule fois, écart de ${cas.ecartsEnPeriodes.join(' ou ')} période(s)`, () => {
      const f = faits({ regles: [chargeSelon(cas.frequence)] });
      const resultat = calculerBilans(f, options);
      expect(verifierInvariants(f, resultat)).toEqual([]);
      const lignes = resultat.periodes.flatMap((b) => b.lignes);
      expect(lignes).toHaveLength(cas.echeances);
      expect(new Set(lignes.map((l) => l.id)).size).toBe(cas.echeances);
      // Chaque ligne est dans la période qui contient sa date nominale : c'est ce qui donne le « nombre de périodes restantes ».
      for (const bilan of resultat.periodes) {
        for (const ligne of bilan.lignes) {
          expect(ligne.dateNominale !== null && ligne.dateNominale >= bilan.periode.debut && ligne.dateNominale < bilan.periode.fin).toBe(true);
          expect(ligne.montantCompte).toBe(E('360,00'));
          expect(ligne.etat).toBe('attendu');
        }
      }
      // Le total sur la durée est exactement le nombre d'échéances × le montant : aucune échéance perdue ni doublée.
      expect(resultat.periodes.reduce((somme, b) => somme + b.charges, 0)).toBe(cas.echeances * E('360,00'));
      // Les écarts entre échéances, en périodes : ce que la réserve répartira.
      const indices = periodesDeLaCharge(resultat);
      for (let i = 1; i < indices.length; i += 1) {
        expect(cas.ecartsEnPeriodes, `échéance ${i}`).toContain((indices[i] ?? 0) - (indices[i - 1] ?? 0));
      }
      // Les périodes sans la charge sont normales : jamais signalées (A6 ne vise que les règles MENSUELLES).
      expect(resultat.periodes.flatMap((b) => b.avertissements).filter((a) => a.code === 'A6')).toEqual([]);
    });

    it(`${cas.nom} : le montant INCONNU n'est jamais zéro (seule la période de l'échéance est partielle), le montant estimé est marqué estimé`, () => {
      const inconnu = faits({ regles: [chargeSelon(cas.frequence, { montantInconnu: true })] });
      const resultatInconnu = calculerBilans(inconnu, options);
      expect(verifierInvariants(inconnu, resultatInconnu)).toEqual([]);
      const partielles = resultatInconnu.periodes.filter((b) => b.calculPartiel);
      expect(partielles).toHaveLength(periodesDeLaCharge(resultatInconnu).length === 0 ? 0 : new Set(periodesDeLaCharge(resultatInconnu)).size);
      for (const bilan of partielles) {
        expect(bilan.resteLibre).toBeNull();
        expect(bilan.manques.every((m) => m.motif === 'montant-inconnu')).toBe(true);
      }
      expect(resultatInconnu.periodes.filter((b) => !b.calculPartiel).every((b) => b.resteLibre === 0)).toBe(true);

      const estime = faits({ regles: [chargeSelon(cas.frequence, { precision: 'approximatif' })] });
      const resultatEstime = calculerBilans(estime, options);
      const avecEstimation = resultatEstime.periodes.filter((b) => b.estimes.length > 0);
      expect(avecEstimation).toHaveLength(new Set(periodesDeLaCharge(resultatEstime)).size);
      expect(avecEstimation.every((b) => b.lignes.every((l) => l.etat === 'estime'))).toBe(true);
    });
  }

  it('périodes « jour choisi » ou salaire du 26 : les mêmes échéances, dans les périodes de leurs dates (les réserves suivent la période choisie)', () => {
    const trimestrielle = chargeSelon({ type: 'trimestrielle', ancrage: '2026-02-10' });
    const f = faits({ regles: [mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 26), trimestrielle], reglagesPeriode: [jourChoisi(26)], debutSuivi: '2027-01-26' });
    const resultat = calculerBilans(f, { jusquau: '2029-01-25', budgetsReserves: 0 });
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const indices = periodesDeLaCharge(resultat);
    expect(indices.length).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < indices.length; i += 1) {
      expect((indices[i] ?? 0) - (indices[i - 1] ?? 0)).toBe(3);
    }
  });

  it('dates saisies une à une (irrégulier), certaines sans montant : une réserve ne se calcule que pour les dates qui ont un montant', () => {
    const dentiste = regle('charge', 'charge', 'Soins dentaires', E('180,00'), {
      type: 'irreguliere',
      dates: [{ date: '2027-03-12' }, { date: '2027-09-20', montant: E('450,00') }, { date: '2028-02-02', montant: null }, { date: '2028-11-30' }],
    });
    const f = faits({ regles: [dentiste] });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const lignes = resultat.periodes.flatMap((b) => b.lignes);
    expect(lignes.map((l) => [l.dateNominale, l.montantPrevu, l.etat])).toEqual([
      ['2027-03-12', E('180,00'), 'attendu'],
      ['2027-09-20', E('450,00'), 'attendu'],
      ['2028-02-02', null, 'inconnu'],
      ['2028-11-30', E('180,00'), 'attendu'],
    ]);
    expect(resultat.periodes.filter((b) => b.calculPartiel).map((b) => b.periode.debut)).toEqual(['2028-02-01']);
  });

  it('changement de montant en cours d\'année : l\'échéance garde le montant de la version en vigueur à sa date (la réserve suit)', () => {
    const assurance: RegleRecurrente = {
      id: 'charge',
      nature: 'charge',
      libelle: 'Assurance annuelle',
      versions: [
        { dateEffet: '2020-01-01', montant: E('600,00'), precision: 'exact', frequence: { type: 'annuelle', ancrage: '2026-04-15' } },
        { dateEffet: '2027-09-01', montant: E('650,00'), precision: 'approximatif', frequence: { type: 'annuelle', ancrage: '2026-04-15' } },
      ],
    };
    const resultat = calculerBilans(faits({ regles: [assurance] }), options);
    const lignes = resultat.periodes.flatMap((b) => b.lignes);
    expect(lignes.map((l) => [l.dateNominale, l.montantCompte, l.etat])).toEqual([
      ['2027-04-15', E('600,00'), 'attendu'],
      ['2028-04-15', E('650,00'), 'estime'],
      ['2029-04-15', E('650,00'), 'estime'],
    ]);
  });

  it('une échéance de fin de mois ne dérive pas (semestrielle ancrée un 31 août : 28 ou 29 février, puis 31 août)', () => {
    const f = faits({ regles: [chargeSelon({ type: 'semestrielle', ancrage: '2026-08-31' })] });
    const resultat = calculerBilans(f, options);
    expect(resultat.periodes.flatMap((b) => b.lignes).map((l) => l.dateNominale)).toEqual([
      '2027-02-28',
      '2027-08-31',
      '2028-02-29',
      '2028-08-31',
      '2029-02-28',
      '2029-08-31',
    ]);
  });

  it('une charge qui ne tombe que certains mois (« mois concernés ») est un zéro connu les autres mois, jamais un inconnu', () => {
    const taxe = regle('charge', 'charge', 'Taxe', E('200,00'), { type: 'mensuelle', ancrage: '2026-10-05' }, { moisConcernes: [10, 11] });
    const f = faits({ regles: [taxe] });
    const resultat = calculerBilans(f, { jusquau: '2027-12-31', budgetsReserves: 0 });
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const avecCharge = resultat.periodes.filter((b) => b.lignes.length > 0).map((b) => b.periode.debut);
    expect(avecCharge).toEqual(['2027-10-01', '2027-11-01']);
    expect(resultat.periodes.filter((b) => b.lignes.length === 0).every((b) => b.zerosConnus.length === 1 && b.resteLibre === 0)).toBe(true);
  });

  it('l\'échéance d\'une réserve est retrouvée avec une longue durée : 10 ans de périodes, 120 mois, une échéance annuelle par an', () => {
    const f = faits({ regles: [chargeSelon({ type: 'annuelle', ancrage: '2026-12-31' })] });
    const resultat = calculerBilans(f, { jusquau: '2036-12-31', budgetsReserves: 0 });
    expect(resultat.periodes).toHaveLength(120);
    expect(resultat.periodes.flatMap((b) => b.lignes)).toHaveLength(10);
    expect(resultat.periodes.flatMap((b) => b.lignes).map((l) => l.id)[0]).toBe(cleEcheance('charge', '2027-12-31'));
  });
});
