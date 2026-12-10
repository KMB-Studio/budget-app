import { describe, expect, it } from 'vitest';
import type { FaitsBudgets, FaitsMoteur } from '../../../src/engine/index';
import { E } from './aides';
import { bilanDu, budgetsJeuDeDepart, calculerB, confirmation, depense, faitsJeuDeDepart, ligneDe } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE, totalNonConfirme } from './aides-deplacements';
import { rembourse, verifierInvariantsRemboursements } from './aides-remboursements';

// LOT 2B-4 — TESTS AVANT VÉRIFICATION (méthode du propriétaire). Les chaînes « dépense → remboursements successifs → déplacements
// intermédiaires → confirmations » : chiffres calculés À LA MAIN à partir des règles validées (R4.14 : la dotation de la période en cours est
// toujours sûre ; le sûr se consomme d'abord, par période d'origine croissante ; M10 : l'argent libéré revient dans l'ordre INVERSE, non confirmé
// d'abord ; M11 ; R6 ; M4 : le même jour, dépenses, puis déplacements, puis remboursements), jamais recopiés de la sortie du moteur.
// Jeu de départ : vêtements 150,00 € par période (cumulés), imprévus 100,00 € ; reste libre 322,32 €. Février : vêtements = 150,00 € de dotation
// (sûrs) + 150,00 € reportés de janvier (NON confirmés tant que janvier n'est pas confirmé).

const JANVIER = '2027-01-01';
const FEVRIER = '2027-02-01';
const MARS = '2027-03-01';
const f: FaitsMoteur = faitsJeuDeDepart();
const budgets = budgetsJeuDeDepart();

function calcul(b: Partial<FaitsBudgets>) {
  const complet: FaitsBudgets = { budgets, ...b };
  const resultat = calculerB(f, complet);
  expect(verifierInvariantsRemboursements(f, complet, resultat)).toEqual([]);
  return resultat;
}

const v = (r: ReturnType<typeof calcul>, debut: string, id: string): [number, number, number] => {
  const l = ligneDe(r, debut, id);
  return [l.restantSur, l.restantNonConfirme, l.restant];
};
const k17 = (r: ReturnType<typeof calcul>, debut: string): number => bilanDu(r, debut).incoherences.filter((k) => k.code === 'K17').length;

const veste = depense('veste', '2027-02-05', E('200,00'), 'vetements');
const sans = calcul({ depenses: [] });

describe('2B-4 — remboursements PARTIELS ET SUCCESSIFS d\'une même dépense, à des dates différentes', () => {
  const r1 = rembourse('r1', '2027-02-10', E('50,00'), 'veste');
  const r2 = rembourse('r2', '2027-02-20', E('80,00'), 'veste');
  const r3 = rembourse('r3', '2027-02-25', E('70,00'), 'veste');

  it('D1 — 50,00 puis 80,00 puis 70,00 € : le non confirmé consommé revient d\'abord (50,00 €), puis le sûr ; à la fin, exactement la situation où la dépense n\'a jamais existé', () => {
    expect(v(calcul({ depenses: [veste] }), FEVRIER, 'vetements')).toEqual([0, E('100,00'), E('100,00')]);
    expect(v(calcul({ depenses: [veste], remboursements: [r1] }), FEVRIER, 'vetements')).toEqual([0, E('150,00'), E('150,00')]);
    expect(v(calcul({ depenses: [veste], remboursements: [r1, r2] }), FEVRIER, 'vetements')).toEqual([E('80,00'), E('150,00'), E('230,00')]);
    const tous = calcul({ depenses: [veste], remboursements: [r1, r2, r3] });
    expect(v(tous, FEVRIER, 'vetements')).toEqual([E('150,00'), E('150,00'), E('300,00')]);
    expect(v(tous, FEVRIER, 'vetements')).toEqual(v(sans, FEVRIER, 'vetements'));
    expect(bilanDu(tous, FEVRIER).resteLibre).toBe(bilanDu(sans, FEVRIER).resteLibre);
    expect(tous.coutsNets[0]).toEqual(expect.objectContaining({ totalRembourse: E('200,00'), coutNet: 0 }));
  });

  it('D1 bis — l\'ordre de saisie des remboursements est indifférent, et deux remboursements valent leur somme (50 + 80 = 130 en une fois)', () => {
    const a = calcul({ depenses: [veste], remboursements: [r3, r1, r2] });
    const b = calcul({ depenses: [veste], remboursements: [r1, r2, r3] });
    expect(v(a, FEVRIER, 'vetements')).toEqual(v(b, FEVRIER, 'vetements'));
    const deux = calcul({ depenses: [veste], remboursements: [r1, r2] });
    const un = calcul({ depenses: [veste], remboursements: [rembourse('r', '2027-02-20', E('130,00'), 'veste')] });
    expect(v(deux, FEVRIER, 'vetements')).toEqual(v(un, FEVRIER, 'vetements'));
  });

  it('D2 — un remboursement partiel le même mois (80,00 €) puis le reste le MOIS SUIVANT (120,00 €) : février garde 80,00 € rendus, mars reçoit 120,00 € en dépense négative hors budget, rien n\'est perdu ni compté deux fois', () => {
    const partiel = calcul({ depenses: [veste], remboursements: [r2] });
    const suite = calcul({ depenses: [veste], remboursements: [r2, rembourse('r4', '2027-03-05', E('120,00'), 'veste')] });
    expect(v(suite, FEVRIER, 'vetements')).toEqual([E('30,00'), E('150,00'), E('180,00')]);
    expect(v(suite, FEVRIER, 'vetements')).toEqual(v(partiel, FEVRIER, 'vetements'));
    expect(bilanDu(suite, MARS).resteLibre! - bilanDu(partiel, MARS).resteLibre!).toBe(E('120,00'));
    expect(v(suite, MARS, 'vetements')).toEqual(v(partiel, MARS, 'vetements'));
    expect(bilanDu(suite, MARS).revenus).toBe(bilanDu(partiel, MARS).revenus);
    expect(suite.coutsNets[0]).toEqual(expect.objectContaining({ totalRembourse: E('200,00'), coutNet: 0 }));
  });

  it('D3 — des remboursements successifs qui DÉPASSENT la dépense (100,00 € ; 60,00 + 60,00) : le premier revient en entier, le second dépasse de 20,00 € (A1) ; l\'excédent va à la période en cours, SÛR ; coût net − 20,00 €', () => {
    const p = depense('pull', '2027-02-05', E('100,00'), 'vetements');
    const r = calcul({ depenses: [p], remboursements: [rembourse('a', '2027-02-10', E('60,00'), 'pull'), rembourse('b', '2027-02-20', E('60,00'), 'pull')] });
    expect(v(r, FEVRIER, 'vetements')).toEqual([E('170,00'), E('150,00'), E('320,00')]);
    expect(r.coutsNets[0]).toEqual(expect.objectContaining({ coutNet: E('-20,00'), aVerifier: true }));
    expect(bilanDu(r, FEVRIER).avertissements.filter((a) => a.code === 'A1')).toHaveLength(1);
  });
});

describe('2B-4 — déplacements INTERMÉDIAIRES entre la dépense et ses remboursements : l\'origine des sommes non confirmées est conservée', () => {
  it('D4 — dépense de 200,00 €, 100,00 € déplacés des vêtements vers les imprévus (ce sont des sommes NON confirmées de janvier), puis remboursement complet : le déplacé reste non confirmé, le remboursement rend 50,00 € non confirmés puis 150,00 € sûrs ; au total exactement la situation sans dépense', () => {
    const chaine = calcul({
      depenses: [veste],
      deplacements: [deplacement('m1', '2027-02-08', E('100,00'), bud('vetements'), bud('imprevus'))],
      remboursements: [rembourse('r1', '2027-02-15', E('200,00'), 'veste')],
    });
    const monde = calcul({ deplacements: [deplacement('m1', '2027-02-08', E('100,00'), bud('vetements'), bud('imprevus'))] });
    expect(v(chaine, FEVRIER, 'vetements')).toEqual([E('150,00'), E('50,00'), E('200,00')]);
    expect(v(chaine, FEVRIER, 'imprevus')).toEqual([E('100,00'), E('200,00'), E('300,00')]);
    expect(chaine.coutsNets[0]).toEqual(expect.objectContaining({ coutNet: 0 }));
    const m = bilanDu(chaine, FEVRIER).budgets.deplacements.liste[0]!;
    expect([m.montant, m.dontNonConfirme, m.couvert, m.nonCouvert]).toEqual([E('100,00'), E('100,00'), E('100,00'), 0]);
    expect(k17(chaine, FEVRIER)).toBe(0);
    expect(totalNonConfirme(bilanDu(chaine, FEVRIER))).toBe(totalNonConfirme(bilanDu(monde, FEVRIER)));
    expect(bilanDu(chaine, FEVRIER).resteLibre).toBe(bilanDu(monde, FEVRIER).resteLibre);
  });

  it('D5 — un déplacement ENTRE deux remboursements successifs (50,00 €, puis 150,00 € déplacés, puis 150,00 €) : les 150,00 € déplacés sont non confirmés de janvier, le total non confirmé du mois est celui du monde sans dépense', () => {
    const chaine = calcul({
      depenses: [veste],
      remboursements: [rembourse('r1', '2027-02-10', E('50,00'), 'veste'), rembourse('r2', '2027-02-20', E('150,00'), 'veste')],
      deplacements: [deplacement('m1', '2027-02-12', E('150,00'), bud('vetements'), bud('imprevus'))],
    });
    const monde = calcul({ deplacements: [deplacement('m1', '2027-02-12', E('150,00'), bud('vetements'), bud('imprevus'))] });
    expect(v(chaine, FEVRIER, 'vetements')).toEqual([E('150,00'), 0, E('150,00')]);
    expect(v(chaine, FEVRIER, 'imprevus')).toEqual([E('100,00'), E('250,00'), E('350,00')]);
    expect(bilanDu(chaine, FEVRIER).budgets.deplacements.liste[0]!.dontNonConfirme).toBe(E('150,00'));
    expect(k17(chaine, FEVRIER)).toBe(0);
    expect(totalNonConfirme(bilanDu(chaine, FEVRIER))).toBe(totalNonConfirme(bilanDu(monde, FEVRIER)));
  });

  it('D6 — un déplacement vers le RESTE LIBRE entre la dépense et son remboursement : le reste libre porte 100,00 € NON confirmés ; le remboursement ne les rend pas sûrs ; une fois janvier confirmé, tout est sûr', () => {
    const m = deplacement('m1', '2027-02-08', E('100,00'), bud('vetements'), RESTE_LIBRE);
    const chaine = calcul({ depenses: [veste], deplacements: [m], remboursements: [rembourse('r1', '2027-02-15', E('200,00'), 'veste')] });
    expect(bilanDu(chaine, FEVRIER).budgets.deplacements.nonConfirmePorteParLeResteLibre).toBe(E('100,00'));
    expect(v(chaine, FEVRIER, 'vetements')).toEqual([E('150,00'), E('50,00'), E('200,00')]);
    expect(totalNonConfirme(bilanDu(chaine, FEVRIER))).toBe(totalNonConfirme(bilanDu(calcul({ deplacements: [m] }), FEVRIER)));
    const confirme = calcul({
      depenses: [veste],
      deplacements: [m],
      remboursements: [rembourse('r1', '2027-02-15', E('200,00'), 'veste')],
      confirmations: [confirmation('c1', JANVIER, '2027-01-31', '2027-02-01T09:00:00Z')],
    });
    expect(bilanDu(confirme, FEVRIER).budgets.deplacements.nonConfirmePorteParLeResteLibre).toBe(0);
    expect(v(confirme, FEVRIER, 'vetements')).toEqual([E('200,00'), 0, E('200,00')]);
  });
});

describe('2B-4 — JAMAIS de déficit masqué : la date d\'un remboursement par rapport au déplacement compte (M4 : dépenses, déplacements, remboursements)', () => {
  // Février : vêtements 300,00 €, dépense de 250,00 € le 5 → il reste 50,00 € ; un déplacement de 100,00 € le 12 n'est couvert qu'à 50,00 €.
  const gros = depense('gros', '2027-02-05', E('250,00'), 'vetements');
  const m = deplacement('m1', '2027-02-12', E('100,00'), bud('vetements'), bud('imprevus'));
  it('D7 — un remboursement de 100,00 € AVANT le déplacement (le 8) couvre vraiment : pas de K17 ; le MÊME jour (le 12) ou APRÈS (le 13) : K17, 50,00 € non couverts, le déficit reste visible', () => {
    const avant = calcul({ depenses: [gros], deplacements: [m], remboursements: [rembourse('r', '2027-02-08', E('100,00'), 'gros')] });
    expect(k17(avant, FEVRIER)).toBe(0);
    expect(bilanDu(avant, FEVRIER).resteLibre).not.toBeNull();
    for (const jour of ['2027-02-12', '2027-02-13']) {
      const r = calcul({ depenses: [gros], deplacements: [m], remboursements: [rembourse('r', jour, E('100,00'), 'gros')] });
      expect(k17(r, FEVRIER), jour).toBe(1);
      expect(bilanDu(r, FEVRIER).budgets.deplacements.liste[0]!.nonCouvert, jour).toBe(E('50,00'));
      expect(bilanDu(r, FEVRIER).resteLibre, jour).toBeNull();
    }
  });
});

describe('2B-4 — confirmations au milieu d\'une chaîne : l\'origine se conserve, la confirmation qui tombe ne change que la part de CETTE période d\'origine (M11, R4.14)', () => {
  it('D8 — janvier confirmé ; dépense de 200,00 € ; remboursement de 50,00 € ; février confirmé ; puis un 2e remboursement de 80,00 € AJOUTÉ après (février tombe, janvier tient) : mars reçoit 230,00 € sûrs (150,00 de dotation + 80,00 d\'origine janvier) et 150,00 € NON confirmés (origine février)', () => {
    const c1 = confirmation('c1', JANVIER, '2027-01-31', '2027-02-01T09:00:00Z');
    const c2 = confirmation('c2', FEVRIER, '2027-02-28', '2027-03-01T09:00:00Z');
    const r1 = rembourse('r1', '2027-02-10', E('50,00'), 'veste');
    const r2 = rembourse('r2', '2027-02-20', E('80,00'), 'veste', { modifieeLe: '2027-03-02T10:00:00Z' });
    const tient = calcul({ depenses: [veste], confirmations: [c1, c2], remboursements: [r1] });
    expect(v(tient, MARS, 'vetements')).toEqual([E('300,00'), 0, E('300,00')]);
    const tombe = calcul({ depenses: [veste], confirmations: [c1, c2], remboursements: [r1, r2] });
    expect(v(tombe, MARS, 'vetements')).toEqual([E('230,00'), E('150,00'), E('380,00')]);
    // Le même 2e remboursement saisi AVANT la confirmation de février ne la fait pas tomber : tout est sûr.
    const avant = calcul({ depenses: [veste], confirmations: [c1, c2], remboursements: [r1, { ...r2, modifieeLe: '2027-02-21T10:00:00Z' }] });
    expect(v(avant, MARS, 'vetements')).toEqual([E('380,00'), 0, E('380,00')]);
  });
});
