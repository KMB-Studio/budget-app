import { describe, expect, it } from 'vitest';
import { type FaitsBudgets } from '../../../src/engine/index';
import { E, faits, mensuelle, regle } from './aides';
import {
  bilanDu,
  budget,
  budgetsJeuDeDepart,
  calculerB,
  depense,
  faitsJeuDeDepart,
  ligneDe,
  verifierInvariantsBudgets,
} from './aides-budgets';

// Temps 2B-1, scénarios de l'étape 0 (S-01 à S-05, S-51, S-52, S-55) et part « budgets et dépenses » de S-200 à S-202.
// Les chiffres attendus sont ceux des documents validés par le propriétaire (copiés ici, jamais recalculés avec le moteur).
// S-02 à S-05 sont des scénarios d'UNE période : on les joue en janvier, quand aucun cumulé des périodes précédentes n'entre en jeu.

const JANVIER = { jusquau: '2027-01-31', aujourdhui: '2027-01-31' };

function jeu(depenses: FaitsBudgets['depenses'] = [], supplement: Partial<FaitsBudgets> = {}): { f: ReturnType<typeof faitsJeuDeDepart>; b: FaitsBudgets } {
  return { f: faitsJeuDeDepart(), b: { budgets: budgetsJeuDeDepart(), depenses, ...supplement } };
}

function sain(f: ReturnType<typeof faitsJeuDeDepart>, b: FaitsBudgets, resultat: ReturnType<typeof calculerB>): void {
  expect(verifierInvariantsBudgets(f, b, resultat)).toEqual([]);
}

describe('2B-1 — scénarios de l\'étape 0 : budgets et dépenses', () => {
  it('S-01 : le jeu de départ donne un reste libre de 322,32 € chaque mois', () => {
    const { f, b } = jeu();
    const r = calculerB(f, b);
    expect(r.periodes.map((p) => p.resteLibre)).toEqual([E('322,32'), E('322,32'), E('322,32')]);
    expect(bilanDu(r, '2027-01-01').budgetsReserves).toBe(E('910,00'));
    expect(bilanDu(r, '2027-01-01').budgets.equation).toEqual({ gauche: E('3 500,00'), droite: E('3 500,00'), juste: true });
    sain(f, b, r);
  });

  it('S-02 : des courses de 50,00 € dans le budget courses : restant 450,00 € ; reste libre 322,32 €', () => {
    const { f, b } = jeu([depense('d1', '2027-01-10', E('50,00'), 'courses')]);
    const r = calculerB(f, b, JANVIER);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('450,00'));
    expect(bilanDu(r, '2027-01-01').resteLibre).toBe(E('322,32'));
    sain(f, b, r);
  });

  it('S-03 : une dépense de 25,00 € hors de tout budget : reste libre 297,32 €', () => {
    const { f, b } = jeu([depense('d1', '2027-01-10', E('25,00'), 'loisirs')]);
    const r = calculerB(f, b, JANVIER);
    expect(bilanDu(r, '2027-01-01').resteLibre).toBe(E('297,32'));
    expect(bilanDu(r, '2027-01-01').budgets.depensesHorsBudget).toBe(E('25,00'));
    expect(bilanDu(r, '2027-01-01').budgets.depenses[0]?.imputation).toBe('hors-budget');
    sain(f, b, r);
  });

  it('S-04 : des courses de 560,00 € pour un budget de 500,00 € : dépassement 60,00 € ; reste libre 262,32 € ; équation à la main', () => {
    const { f, b } = jeu([depense('d1', '2027-01-10', E('560,00'), 'courses')]);
    const r = calculerB(f, b, JANVIER);
    const courses = ligneDe(r, '2027-01-01', 'courses');
    expect(courses.depassement).toBe(E('60,00'));
    expect(courses.restant).toBe(0);
    expect(bilanDu(r, '2027-01-01').resteLibre).toBe(E('262,32'));
    // Le contrôle à la main du programme : 2 067,68 + 200,00 + 560,00 + 0 + 410,00 + 262,32 = 3 500,00 €.
    expect(bilanDu(r, '2027-01-01').budgets.equation).toEqual({ gauche: E('3 500,00'), droite: E('3 500,00'), juste: true });
    expect(2_067_68 + 200_00 + 560_00 + 0 + 410_00 + 262_32).toBe(E('3 500,00'));
    sain(f, b, r);
  });

  it('S-05 : 560,00 € de courses en trois achats (120 + 200 + 240) et 25,00 € hors budget : dépassement 60,00 € ; reste libre 237,32 €', () => {
    const { f, b } = jeu([
      depense('a1', '2027-01-03', E('120,00'), 'courses'),
      depense('a2', '2027-01-12', E('200,00'), 'courses'),
      depense('a3', '2027-01-20', E('240,00'), 'courses'),
      depense('h1', '2027-01-21', E('25,00'), 'loisirs'),
    ]);
    const r = calculerB(f, b, JANVIER);
    expect(ligneDe(r, '2027-01-01', 'courses').depassement).toBe(E('60,00'));
    expect(bilanDu(r, '2027-01-01').resteLibre).toBe(E('237,32'));
    sain(f, b, r);
  });

  it('S-51 : un budget de vêtements de 150,00 € par mois se cumule : 150, 300, 450 ; au mois 4 : 150 + 450 = 600,00 € disponibles', () => {
    const f = faitsJeuDeDepart();
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart() };
    const r = calculerB(f, b, { jusquau: '2027-04-30', aujourdhui: '2027-04-30' });
    expect(['2027-01-01', '2027-02-01', '2027-03-01'].map((d) => ligneDe(r, d, 'vetements').restant)).toEqual([E('150,00'), E('300,00'), E('450,00')]);
    const mois4 = ligneDe(r, '2027-04-01', 'vetements');
    expect(mois4.dotation).toBe(E('150,00'));
    expect(mois4.cumuleEntrant).toBe(E('450,00'));
    expect(mois4.disponible).toBe(E('600,00'));
    sain(f, b, r);
  });

  it('S-52 : un achat de 400,00 € au mois 4 : restant 200,00 € ; reste libre inchangé', () => {
    const f = faitsJeuDeDepart();
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d1', '2027-04-09', E('400,00'), 'vetements')] };
    const r = calculerB(f, b, { jusquau: '2027-04-30', aujourdhui: '2027-04-30' });
    expect(ligneDe(r, '2027-04-01', 'vetements').restant).toBe(E('200,00'));
    expect(bilanDu(r, '2027-04-01').resteLibre).toBe(E('322,32'));
    sain(f, b, r);
  });

  it('S-55 : un budget archivé avec 120,00 € restants : les 120,00 € restent affectés, consultables, sans aucun mouvement automatique', () => {
    const f = faitsJeuDeDepart();
    const b: FaitsBudgets = {
      budgets: [...budgetsJeuDeDepart().filter((x) => x.id !== 'vetements'), budget('sport', E('120,00'), ['sport'], { archiveLe: '2027-02-01' })],
    };
    const r = calculerB(f, b);
    for (const debut of ['2027-02-01', '2027-03-01']) {
      const sport = ligneDe(r, debut, 'sport');
      expect(sport.archive).toBe(true);
      expect(sport.dotation).toBe(0);
      expect(sport.restant).toBe(E('120,00'));
      expect(sport.cumuleEntrant).toBe(E('120,00'));
    }
    // Rien ne revient tout seul dans le reste libre : seule la dotation cesse d'être réservée (910 − 150 = 760 de budgets).
    expect(bilanDu(r, '2027-02-01').budgetsReserves).toBe(E('760,00'));
    expect(bilanDu(r, '2027-02-01').budgets.budgetsRestants).toBeGreaterThanOrEqual(E('120,00'));
    sain(f, b, r);
  });
});

describe('2B-1 — part « budgets et dépenses » de S-200, S-201 et S-202', () => {
  const lundi = regle('poche', 'revenu', 'Argent de poche', E('10,00'), { type: 'personnalisee', chaque: 1, unite: 'semaines', ancrage: '2027-02-01' });

  function adolescente(depenses: FaitsBudgets['depenses'] = [], rentrees: { id: string; dateReelle: string; montant: number; libelle: string }[] = []): { f: ReturnType<typeof faits>; b: FaitsBudgets } {
    return {
      f: faits({ regles: [lundi], debutSuivi: '2027-02-01', ...(rentrees.length > 0 ? { rentreesOccasionnelles: rentrees } : {}) }),
      b: { budgets: [budget('loisirs', E('30,00'), ['loisirs'], { debut: '2027-02-01' })], depenses },
    };
  }

  it('S-200 : argent de poche chaque lundi, budget loisirs de 30,00 € : reste libre 10,00 € en février et 20,00 € en mars', () => {
    const { f, b } = adolescente();
    const r = calculerB(f, b, { jusquau: '2027-03-31', aujourdhui: '2027-03-31' });
    expect(bilanDu(r, '2027-02-01').revenus).toBe(E('40,00'));
    expect(bilanDu(r, '2027-02-01').resteLibre).toBe(E('10,00'));
    expect(bilanDu(r, '2027-03-01').revenus).toBe(E('50,00'));
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('20,00'));
    sain(f, b, r);
  });

  it('S-200 (a) : une dépense de 12,00 € en loisirs : reste libre inchangé (10,00 €) ; budget loisirs restant 18,00 €', () => {
    const { f, b } = adolescente([depense('d1', '2027-02-10', E('12,00'), 'loisirs')]);
    const r = calculerB(f, b, { jusquau: '2027-02-28', aujourdhui: '2027-02-28' });
    expect(bilanDu(r, '2027-02-01').resteLibre).toBe(E('10,00'));
    expect(ligneDe(r, '2027-02-01', 'loisirs').restant).toBe(E('18,00'));
    sain(f, b, r);
  });

  it('S-200 (b) : une dépense de 7,00 € hors budget : reste libre 3,00 €', () => {
    const { f, b } = adolescente([depense('d1', '2027-02-10', E('7,00'), 'autre')]);
    const r = calculerB(f, b, { jusquau: '2027-02-28', aujourdhui: '2027-02-28' });
    expect(bilanDu(r, '2027-02-01').resteLibre).toBe(E('3,00'));
    sain(f, b, r);
  });

  it('S-201 : un cadeau de 50,00 € le 14 mars : reste libre propre 70,00 € en mars (la dotation de 30,00 € est inchangée) et 10,00 € en avril', () => {
    const { f, b } = adolescente([], [{ id: 'cadeau', dateReelle: '2027-03-14', montant: E('50,00'), libelle: 'Cadeau' }]);
    const r = calculerB(f, b, { jusquau: '2027-04-30', aujourdhui: '2027-04-30' });
    expect(bilanDu(r, '2027-03-01').revenus).toBe(E('100,00'));
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('70,00'));
    expect(bilanDu(r, '2027-04-01').resteLibre).toBe(E('10,00'));
    sain(f, b, r);
  });

  it('S-202 : étudiant, août 2027 : bourse à zéro connu, emploi estimé 300,00 €, loyer 350,00 €, budgets 150,00 € : reste libre − 200,00 € (estimé) ; septembre − 100,00 €', () => {
    const bourse = mensuelle('bourse', 'revenu', 'Bourse', E('400,00'), 5, { moisConcernes: [9, 10, 11, 12, 1, 2, 3, 4, 5, 6] });
    const emploi = regle('emploi', 'revenu', 'Emploi d\'été', E('300,00'), { type: 'irreguliere', dates: [{ date: '2027-08-25' }] }, { precision: 'approximatif' });
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('350,00'), 1);
    const f = faits({ regles: [bourse, emploi, loyer], debutSuivi: '2027-08-01' });
    const b: FaitsBudgets = { budgets: [budget('quotidien', E('150,00'), ['quotidien'], { debut: '2027-08-01' })] };
    const r = calculerB(f, b, { jusquau: '2027-09-30', aujourdhui: '2027-09-30' });
    const aout = bilanDu(r, '2027-08-01');
    expect(aout.resteLibre).toBe(-E('200,00'));
    expect(aout.zerosConnus.map((z) => z.regleId)).toEqual(['bourse']);
    expect(aout.estimes.length).toBe(1);
    expect(bilanDu(r, '2027-09-01').resteLibre).toBe(-E('100,00'));
    sain(f, b, r);
  });
});
