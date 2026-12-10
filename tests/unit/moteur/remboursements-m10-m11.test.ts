import { describe, expect, it } from 'vitest';
import type { FaitsBudgets, FaitsMoteur } from '../../../src/engine/index';
import { E } from './aides';
import { bilanDu, budgetsJeuDeDepart, calculerB, confirmation, depense, faitsJeuDeDepart, ligneDe } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { rembourse, remboursement, verifierInvariantsRemboursements } from './aides-remboursements';

// TESTS AVANT PROGRAMMATION. M10 (corrigé après la vérification demandée le 10 décembre 2026) : l'argent libéré par un remboursement revient
// dans le budget DANS L'ORDRE INVERSE de celui où les dépenses l'ont consommé (le non confirmé d'abord, par période d'origine décroissante, puis
// le sûr), dans la limite de ce qui a été consommé ; l'excédent éventuel (A1) va à la période en cours, toujours sûre (R4.14 : « réellement
// disponible = dotation de la période + cumulé confirmé − consommé »). Un remboursement ne rend JAMAIS sûr de l'argent qui ne l'était pas.
// Les chiffres sont calculés à la main à partir des règles validées (jamais recopiés de la sortie du moteur).

const JANVIER = '2027-01-01';
const FEVRIER = '2027-02-01';
const f: FaitsMoteur = faitsJeuDeDepart();
const budgets = budgetsJeuDeDepart(); // vêtements : 150,00 € par période

function calcul(b: Partial<FaitsBudgets>) {
  const complet: FaitsBudgets = { budgets, ...b };
  const resultat = calculerB(f, complet);
  expect(verifierInvariantsRemboursements(f, complet, resultat)).toEqual([]);
  return resultat;
}

const CONFIRMATION_DE_JANVIER = confirmation('c1', JANVIER, '2027-01-31', '2027-02-01T09:00:00Z');

describe('M10 corrigé — l\'argent libéré retourne dans l\'ordre INVERSE de la consommation, jamais « blanchi »', () => {
  // Février : 150,00 € de dotation (sûrs) + 150,00 € reportés de janvier. Sans confirmation de janvier, ces 150,00 € sont NON CONFIRMÉS.
  const depenseDeFevrier = depense('veste', '2027-02-05', E('200,00'), 'vetements');

  it('janvier non confirmé : dépense de 200,00 € = 150,00 € sûrs + 50,00 € non confirmés ; son remboursement complet rend 50,00 € NON CONFIRMÉS puis 150,00 € sûrs (jamais 200,00 € sûrs)', () => {
    const sans = calcul({ depenses: [depenseDeFevrier] });
    const avant = ligneDe(sans, FEVRIER, 'vetements');
    expect([avant.restantSur, avant.restantNonConfirme]).toEqual([0, E('100,00')]);
    const avec = calcul({ depenses: [depenseDeFevrier], remboursements: [rembourse('r1', '2027-02-20', E('200,00'), 'veste')] });
    const apres = ligneDe(avec, FEVRIER, 'vetements');
    expect([apres.restantSur, apres.restantNonConfirme, apres.reellementDisponible]).toEqual([E('150,00'), E('150,00'), E('150,00')]);
    expect(apres.coutNet).toBe(0);
  });

  it('janvier CONFIRMÉ : tout est sûr, le remboursement complet rend 300,00 € sûrs', () => {
    const r = calcul({ depenses: [depenseDeFevrier], confirmations: [CONFIRMATION_DE_JANVIER], remboursements: [rembourse('r1', '2027-02-20', E('200,00'), 'veste')] });
    const l = ligneDe(r, FEVRIER, 'vetements');
    expect([l.restantSur, l.restantNonConfirme]).toEqual([E('300,00'), 0]);
  });

  it('un remboursement partiel (80,00 €) rend d\'abord le NON CONFIRMÉ consommé (50,00 €), puis 30,00 € de sûr', () => {
    const r = calcul({ depenses: [depenseDeFevrier], remboursements: [rembourse('r1', '2027-02-20', E('80,00'), 'veste')] });
    const l = ligneDe(r, FEVRIER, 'vetements');
    expect([l.restantSur, l.restantNonConfirme, l.restant]).toEqual([E('30,00'), E('150,00'), E('180,00')]);
  });

  it('dépenses ENTRELACÉES (E1 100,00 €, E2 120,00 €, puis remboursement de E1) : exactement la situation où seule E2 existe', () => {
    const e1 = depense('e1', '2027-02-05', E('100,00'), 'vetements');
    const e2 = depense('e2', '2027-02-10', E('120,00'), 'vetements');
    const entrelace = calcul({ depenses: [e1, e2], remboursements: [rembourse('r1', '2027-02-15', E('100,00'), 'e1')] });
    const seule = calcul({ depenses: [e2] });
    const a = ligneDe(entrelace, FEVRIER, 'vetements');
    const b = ligneDe(seule, FEVRIER, 'vetements');
    expect([a.restantSur, a.restantNonConfirme, a.depassement]).toEqual([E('30,00'), E('150,00'), 0]);
    expect([a.restantSur, a.restantNonConfirme, a.depassement, a.restant]).toEqual([b.restantSur, b.restantNonConfirme, b.depassement, b.restant]);
    expect(bilanDu(entrelace, FEVRIER).resteLibre).toBe(bilanDu(seule, FEVRIER).resteLibre);
  });

  it('un dépassement payé par le reste libre est rendu D\'ABORD : dépense 180,00 € sur 150,00 € (30,00 € payés par le reste libre), remboursée 180,00 € → dépassement 0,00 €, restant 150,00 €, reste libre 322,32 €', () => {
    const grosse = depense('grosse', '2027-01-10', E('180,00'), 'vetements');
    const avant = calcul({ depenses: [grosse] });
    expect(ligneDe(avant, JANVIER, 'vetements').depassement).toBe(E('30,00'));
    expect(bilanDu(avant, JANVIER).resteLibre).toBe(E('292,32'));
    const apres = calcul({ depenses: [grosse], remboursements: [rembourse('r1', '2027-01-20', E('180,00'), 'grosse')] });
    const l = ligneDe(apres, JANVIER, 'vetements');
    expect([l.depassement, l.restant, l.remboursements, l.coutNet]).toEqual([0, E('150,00'), E('180,00'), 0]);
    expect(bilanDu(apres, JANVIER).resteLibre).toBe(E('322,32'));
  });

  it('un remboursement partiel d\'un dépassement (50,00 € sur 180,00 € dans 150,00 €) : 30,00 € rendus au reste libre, 20,00 € au budget ; coût net 130,00 € = la situation d\'une dépense de 130,00 €', () => {
    const grosse = depense('grosse', '2027-01-10', E('180,00'), 'vetements');
    const apres = calcul({ depenses: [grosse], remboursements: [rembourse('r1', '2027-01-20', E('50,00'), 'grosse')] });
    const net = calcul({ depenses: [depense('grosse', '2027-01-10', E('130,00'), 'vetements')] });
    const l = ligneDe(apres, JANVIER, 'vetements');
    const n = ligneDe(net, JANVIER, 'vetements');
    expect([l.depassement, l.restant]).toEqual([0, E('20,00')]);
    expect([l.depassement, l.restant]).toEqual([n.depassement, n.restant]);
    expect(bilanDu(apres, JANVIER).resteLibre).toBe(bilanDu(net, JANVIER).resteLibre);
  });

  it('un remboursement SUPÉRIEUR à la dépense (A1) : tout est compté ; l\'excédent va à la période en cours, SÛR (restant = 150,00 − 40,00 + 55,00 = 165,00 €)', () => {
    const r = calcul({ depenses: [depense('d', '2027-01-10', E('40,00'), 'vetements')], remboursements: [rembourse('r1', '2027-01-20', E('55,00'), 'd')] });
    const l = ligneDe(r, JANVIER, 'vetements');
    expect([l.restant, l.restantSur, l.remboursements, l.coutNet]).toEqual([E('165,00'), E('165,00'), E('55,00'), E('-15,00')]);
    expect(bilanDu(r, JANVIER).avertissements.some((a) => a.code === 'A1')).toBe(true);
  });

  it('un remboursement reçu une AUTRE période ne rend RIEN au budget d\'origine (R9.3) : le non confirmé de janvier reste non confirmé, le reste libre de février reçoit l\'argent', () => {
    const r = calcul({
      depenses: [depense('chaussures', '2027-01-10', E('80,00'), 'vetements')],
      remboursements: [rembourse('r1', '2027-02-05', E('80,00'), 'chaussures')],
    });
    expect(ligneDe(r, JANVIER, 'vetements').restant).toBe(E('70,00'));
    expect(ligneDe(r, FEVRIER, 'vetements').cumuleEntrantNonConfirme).toBe(E('70,00'));
    expect(ligneDe(r, FEVRIER, 'vetements').cumuleEntrantSur).toBe(0);
    expect(bilanDu(r, FEVRIER).resteLibre).toBe(E('402,32'));
  });
});

describe('M10 — jamais un déficit masqué : les remboursements passent APRÈS les déplacements du même jour (choix prudent, K17 reste possible)', () => {
  // Vêtements, janvier : dépense de 100,00 € le 5 (il reste 50,00 €). Un déplacement de 120,00 € hors de vêtements le 10 n'est couvert qu'à
  // hauteur de 50,00 € : K17. Un remboursement de la dépense, reçu le même jour, ne doit PAS faire disparaître cette alerte.
  const d = depense('veste', '2027-01-05', E('100,00'), 'vetements');
  const sortie = deplacement('m1', '2027-01-10', E('120,00'), bud('vetements'), RESTE_LIBRE);

  it('sans remboursement : K17 (couvert 50,00 €, il manque 70,00 €)', () => {
    const r = calculerB(f, { budgets, depenses: [d], deplacements: [sortie] });
    expect(bilanDu(r, JANVIER).incoherences.some((k) => k.code === 'K17')).toBe(true);
  });

  it('un remboursement de 100,00 € le MÊME jour : K17 reste (le remboursement passe après le déplacement)', () => {
    const faits: FaitsBudgets = { budgets, depenses: [d], deplacements: [sortie], remboursements: [rembourse('r1', '2027-01-10', E('100,00'), 'veste')] };
    const r = calculerB(f, faits);
    expect(bilanDu(r, JANVIER).incoherences.some((k) => k.code === 'K17')).toBe(true);
    expect(bilanDu(r, JANVIER).resteLibre).toBeNull();
    expect(verifierInvariantsRemboursements(f, faits, r)).toEqual([]);
  });

  it('un remboursement reçu PLUS TARD dans le mois : K17 reste aussi ; « je garde » (couvert à 50,00 €) le lève sans changer un chiffre', () => {
    const faits: FaitsBudgets = { budgets, depenses: [d], deplacements: [sortie], remboursements: [rembourse('r1', '2027-01-25', E('100,00'), 'veste')] };
    const r = calculerB(f, faits);
    expect(bilanDu(r, JANVIER).incoherences.some((k) => k.code === 'K17')).toBe(true);
    const garde = calculerB(f, { ...faits, deplacements: [{ ...sortie, gardeCouvertA: E('50,00') }] });
    expect(bilanDu(garde, JANVIER).incoherences.some((k) => k.code === 'K17')).toBe(false);
    expect(JSON.stringify(garde.periodes.map((p) => p.budgets.lignes))).toBe(JSON.stringify(r.periodes.map((p) => p.budgets.lignes)));
    expect(verifierInvariantsRemboursements(f, { ...faits, deplacements: [{ ...sortie, gardeCouvertA: E('50,00') }] }, garde)).toEqual([]);
  });

  it('un déplacement couvert, puis un remboursement le même jour : le budget remonte de 100,00 € (restant 100,00 € = 150,00 − 100,00 − 50,00 + 100,00), sans alerte', () => {
    const petite = deplacement('m2', '2027-01-10', E('50,00'), bud('vetements'), RESTE_LIBRE);
    const r = calcul({ depenses: [d], deplacements: [petite], remboursements: [rembourse('r1', '2027-01-10', E('100,00'), 'veste')] });
    expect(ligneDe(r, JANVIER, 'vetements').restant).toBe(E('100,00'));
    expect(bilanDu(r, JANVIER).incoherences).toEqual([]);
  });
});

describe('M11 — un remboursement ajouté, modifié ou supprimé après une confirmation, dans sa couverture, la fait tomber (R11.10)', () => {
  // Janvier : dépense de 40,00 € (vêtements), confirmation « tout noté jusqu'au 31 janvier » faite le 1er février à 9 h.
  const d = depense('jean', '2027-01-10', E('40,00'), 'vetements');
  const reportDeFevrier = (r: ReturnType<typeof calcul>): { sur: number; nonConfirme: number } => {
    const l = ligneDe(r, FEVRIER, 'vetements');
    return { sur: l.cumuleEntrantSur, nonConfirme: l.cumuleEntrantNonConfirme };
  };

  it('référence : sans remboursement, la confirmation tient (110,00 € sûrs reportés en février)', () => {
    expect(reportDeFevrier(calcul({ depenses: [d], confirmations: [CONFIRMATION_DE_JANVIER] }))).toEqual({ sur: E('110,00'), nonConfirme: 0 });
  });

  it('un remboursement saisi APRÈS la confirmation (dans janvier) la fait tomber : 120,00 € reportés, NON CONFIRMÉS', () => {
    const r = calcul({
      depenses: [d],
      confirmations: [CONFIRMATION_DE_JANVIER],
      remboursements: [rembourse('r1', '2027-01-20', E('10,00'), 'jean', { modifieeLe: '2027-02-03T10:00:00Z' })],
    });
    expect(reportDeFevrier(r)).toEqual({ sur: 0, nonConfirme: E('120,00') });
  });

  it('un remboursement saisi AVANT la confirmation ne la fait pas tomber : 120,00 € sûrs', () => {
    const r = calcul({
      depenses: [d],
      confirmations: [CONFIRMATION_DE_JANVIER],
      remboursements: [rembourse('r1', '2027-01-20', E('10,00'), 'jean', { modifieeLe: '2027-01-25T10:00:00Z' })],
    });
    expect(reportDeFevrier(r)).toEqual({ sur: E('120,00'), nonConfirme: 0 });
  });

  it('un remboursement sans date de modification se comporte comme une dépense sans date de modification : il ne fait pas tomber la confirmation', () => {
    const r = calcul({ depenses: [d], confirmations: [CONFIRMATION_DE_JANVIER], remboursements: [rembourse('r1', '2027-01-20', E('10,00'), 'jean')] });
    expect(reportDeFevrier(r)).toEqual({ sur: E('120,00'), nonConfirme: 0 });
  });

  it('un remboursement daté de FÉVRIER (hors de la couverture de janvier), saisi après : la confirmation de janvier tient (110,00 € sûrs)', () => {
    const r = calcul({
      depenses: [d],
      confirmations: [CONFIRMATION_DE_JANVIER],
      remboursements: [rembourse('r1', '2027-02-04', E('10,00'), 'jean', { modifieeLe: '2027-02-05T10:00:00Z' })],
    });
    expect(reportDeFevrier(r)).toEqual({ sur: E('110,00'), nonConfirme: 0 });
  });

  it('un remboursement dont la date a été CORRIGÉE depuis janvier (date précédente dans la couverture) : la confirmation tombe', () => {
    const r = calcul({
      depenses: [d],
      confirmations: [CONFIRMATION_DE_JANVIER],
      remboursements: [rembourse('r1', '2027-02-04', E('10,00'), 'jean', { modifieeLe: '2027-02-05T10:00:00Z', datePrecedente: '2027-01-20' })],
    });
    expect(reportDeFevrier(r)).toEqual({ sur: 0, nonConfirme: E('110,00') });
  });

  it('un remboursement SUPPRIMÉ après la confirmation : il ne compte plus (110,00 €) et la confirmation tombe : NON CONFIRMÉS', () => {
    const r = calcul({
      depenses: [d],
      confirmations: [CONFIRMATION_DE_JANVIER],
      remboursements: [rembourse('r1', '2027-01-20', E('10,00'), 'jean', { supprime: true, modifieeLe: '2027-02-03T10:00:00Z' })],
    });
    expect(reportDeFevrier(r)).toEqual({ sur: 0, nonConfirme: E('110,00') });
    expect(bilanDu(r, JANVIER).budgets.remboursements.liste).toEqual([]);
  });

  it('un remboursement sans dépense d\'origine, saisi après la confirmation, la fait tomber aussi (il est compté dans la période)', () => {
    const r = calcul({
      depenses: [d],
      confirmations: [CONFIRMATION_DE_JANVIER],
      remboursements: [remboursement('r1', '2027-01-20', E('10,00'), { modifieeLe: '2027-02-03T10:00:00Z' })],
    });
    expect(reportDeFevrier(r)).toEqual({ sur: 0, nonConfirme: E('110,00') });
  });
});
