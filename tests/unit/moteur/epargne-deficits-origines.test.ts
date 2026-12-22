import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, ExtremiteDeplacement, FaitsReport, PartReport } from '../../../src/engine/index';
import { depense } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { declaration, FIN, jeuDeDepart, MOIS, rapportDe } from './aides-report';

// E2 / R-C3 : distinguer le résiduel du mois courant du véritable report
// ancien. Une part à vérifier n'est jamais accessible; aucun déficit masqué.
const part = (mois: number, montant: number, statut: PartReport['statut']): PartReport => ({ origine: MOIS(mois), montant, statut });
const d1 = declaration('d1', MOIS(1), 30000, -2232, { faiteLe: '2027-02-01T10:00:00Z' });
const ecart = declaration('d1', MOIS(1), 20000, 0, { faiteLe: '2027-02-01T10:00:00Z' });
const calculer = (mois: number, retour: number, depenseHors: number, faitsReport: FaitsReport = {}) => {
  const prefixe = MOIS(mois).slice(0, 7);
  const j = jeuDeDepart({
    deplacements: [deplacement('retour', prefixe + '-10', retour, bud('imprevus'), RESTE_LIBRE)],
    depenses: [depense('achat', prefixe + '-20', depenseHors, 'autre')],
  });
  return calculerBilansAvecEpargne(j.f, j.b, faitsReport, {}, { jusquau: FIN(mois + 1), aujourdhui: FIN(mois + 1) });
};
const lire = (r: ReturnType<typeof calculer>, mois: number) => rapportDe(r, MOIS(mois)).report;

describe('E2 / R-C3 : déficit, origine courante et report ancien', () => {
  it('un retour de budget courant de 100 € couvre 50 € de dépenses propres; seuls 50 € passent au report', () => {
    const r = calculer(2, 10000, 37232);
    expect(lire(r, 2)).toMatchObject({ principal: 5000, nonConfirme: 32232, aVerifier: 0, total: 37232,
      sortant: [part(1, 32232, 'non-confirme'), part(2, 5000, 'non-confirme')] });
    expect(lire(r, 3)).toMatchObject({ principal: 32232, nonConfirme: 37232, total: 69464 });
  });
  it('le déficit réel de 50 € reste visible malgré 322,32 € anciens non confirmés', () => {
    const r = calculer(2, 10000, 47232);
    expect(lire(r, 2)).toMatchObject({ principal: -5000, nonConfirme: 32232, total: 27232,
      sortant: [part(1, 32232, 'non-confirme'), part(2, -5000, 'deficit')] });
    expect(lire(r, 3)).toMatchObject({ principal: 27232, nonConfirme: 32232, total: 59464,
      sortant: [part(1, 32232, 'non-confirme'), part(2, -5000, 'deficit'), part(3, 32232, 'non-confirme')] });
  });
  it('la part propre est consommée avant les reports sûrs; le report sûr resté libre conserve son origine', () => {
    const r = calculer(2, 10000, 37232, { declarations: [d1] });
    expect(lire(r, 2)).toMatchObject({ principal: 35000, nonConfirme: 0, total: 35000,
      sortant: [part(1, 30000, 'sur'), part(2, 5000, 'non-confirme')] });
    expect(lire(r, 3)).toMatchObject({ principal: 62232, nonConfirme: 5000, total: 67232 });
  });
  it('le sûr ancien est consommé après le courant, puis le déficit reste; le non confirmé ancien est intact', () => {
    const r = calculer(3, 10000, 77232, { declarations: [d1] });
    expect(lire(r, 3)).toMatchObject({ principal: -5000, nonConfirme: 32232, total: 27232,
      sortant: [part(2, 32232, 'non-confirme'), part(3, -5000, 'deficit')] });
    expect(lire(r, 4)).toMatchObject({ principal: 27232, nonConfirme: 32232, total: 59464 });
  });
  it('une somme à vérifier reste protégée, même avec un déficit', () => {
    const r = calculer(2, 10000, 67232, { declarations: [ecart] });
    expect(lire(r, 2)).toMatchObject({ principal: -5000, nonConfirme: 0, aVerifier: 12232, total: 7232,
      sortant: [part(1, 12232, 'a-verifier'), part(2, -5000, 'deficit')] });
    expect(lire(r, 3)).toMatchObject({ principal: 27232, nonConfirme: 0, aVerifier: 12232, total: 39464 });
  });
  it('un retour mixte de budget ne rend pas utilisables les 50 € anciens non confirmés', () => {
    const r = calculer(2, 15000, 47232);
    expect(r.periodes[1]!.budgets.deplacements.liste.find(m => m.id === 'retour')?.origines).toEqual([
      { periodeDebut: MOIS(1), montant: 5000, statut: 'non-confirme' }, { periodeDebut: MOIS(2), montant: 10000, statut: 'sur' },
    ]);
    expect(lire(r, 2)).toMatchObject({ principal: -5000, nonConfirme: 37232, total: 32232,
      sortant: [part(1, 37232, 'non-confirme'), part(2, -5000, 'deficit')] });
    expect(lire(r, 3)).toMatchObject({ principal: 27232, nonConfirme: 37232, total: 64464 });
  });
  it('un passage par l’épargne dans la période ne change pas la nature du retour courant', () => {
    const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
    const compte: CompteEpargne = { id: 'A', libelle: 'A', mode: 'virements', soldes: [{ id: 's', date: MOIS(1), montant: 0, rang: 1 }], reserves: [] };
    const j = jeuDeDepart({ deplacements: [
      deplacement('vers-a', '2027-02-05', 10000, bud('imprevus'), A),
      deplacement('reprise', '2027-02-10', 10000, A, RESTE_LIBRE),
    ], depenses: [depense('achat', '2027-02-20', 47232, 'autre')] });
    const r = calculerBilansAvecEpargne(j.f, j.b, {}, { comptes: [compte] }, { jusquau: FIN(3), aujourdhui: FIN(3) });
    expect(lire(r, 2)).toMatchObject({ principal: -5000, nonConfirme: 32232, total: 27232,
      sortant: [part(1, 32232, 'non-confirme'), part(2, -5000, 'deficit')] });
    expect(r.situationEpargne?.comptes[0]?.solde).toBe(0);
  });
});

it('E2 : 1 500 chaînes fictives indépendantes au centime, report sûr/non confirmé/à vérifier et retour mixte', () => {
  let graine = 191226;
  const tirer = () => graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0;
  for (let i = 0; i < 1500; i++) {
    const retour = 1 + tirer() % 20000; // dotation de février 100 €, reste du budget de janvier jusqu'à 100 €
    const depenseHors = 1 + tirer() % 90000;
    const cas = i % 3;
    const faitsReport = cas === 0 ? {} : { declarations: [cas === 1 ? d1 : ecart] };
    const r = calculer(2, retour, depenseHors, faitsReport);
    // Oracle arithmétique autonome : pas de lecture du résultat pour déterminer les attendus.
    const courant = 32232 + Math.min(retour, 10000) - depenseHors;
    const ancienNonConfirme = (cas === 0 ? 32232 : 0) + Math.max(0, retour - 10000);
    const ancienSur = cas === 0 ? 0 : cas === 1 ? 30000 : 20000;
    const aVerifier = cas === 2 ? 12232 : 0;
    const restantSur = Math.max(0, ancienSur - Math.max(0, -courant));
    const deficit = Math.min(0, courant + ancienSur);
    const restantCourant = Math.max(0, courant);
    const attendu = [
      ...(restantSur > 0 ? [part(1, restantSur, 'sur')] : []),
      ...(ancienNonConfirme > 0 ? [part(1, ancienNonConfirme, 'non-confirme')] : []),
      ...(aVerifier > 0 ? [part(1, aVerifier, 'a-verifier')] : []),
      ...(restantCourant > 0 ? [part(2, restantCourant, 'non-confirme')] : []),
      ...(deficit < 0 ? [part(2, deficit, 'deficit')] : []),
    ];
    const principal = restantSur + restantCourant + deficit;
    const total = principal + ancienNonConfirme + aVerifier;
    expect(lire(r, 2), 'février, chaîne ' + i).toMatchObject({ principal, nonConfirme: ancienNonConfirme, aVerifier, total, sortant: attendu });
    expect(lire(r, 3), 'mars, chaîne ' + i).toMatchObject({ principal: restantSur + deficit + 32232, nonConfirme: ancienNonConfirme + restantCourant, aVerifier,
      total: total + 32232, entrant: attendu, sortant: [...attendu, part(3, 32232, 'non-confirme')] });
  }
}, 60000);
