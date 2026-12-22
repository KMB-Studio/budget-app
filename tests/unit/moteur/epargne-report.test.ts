import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { ExtremiteDeplacement, FaitsReport } from '../../../src/engine/index';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { depense } from './aides-budgets';
import { declaration, FIN, jeuDeDepart, MOIS, rapportDe } from './aides-report';

const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
const jeu = jeuDeDepart({ deplacements: [
  deplacement('vers-a', '2027-02-10', 30000, RESTE_LIBRE, A),
  deplacement('vers-courses', '2027-03-10', 30000, A, bud('courses')),
] });
const calcul = (faitsReport: FaitsReport = {}) => calculerBilansAvecEpargne(
  jeu.f, jeu.b, faitsReport, {}, { jusquau: FIN(3), aujourdhui: FIN(3) },
);
const mouvement = (r: ReturnType<typeof calcul>, id: string) => r.periodes.flatMap(p => p.budgets.deplacements.liste).find(d => d.id === id);
describe('2C-3 : conservation des origines entre le report et les budgets', () => {
  it('S-240 : les 300 € viennent du mois 1 et ne sont jamais dupliqués', () => {
    const r = calcul();
    expect(rapportDe(r, MOIS(3)).report.total).toBe(66696);
    expect(mouvement(r, 'vers-a')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'non-confirme' }]);
    expect(mouvement(r, 'vers-courses')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'non-confirme' }]);
    expect(rapportDe(r, MOIS(3)).report.entrant).toEqual([
      { origine: MOIS(1), montant: 2232, statut: 'non-confirme' },
      { origine: MOIS(2), montant: 32232, statut: 'non-confirme' },
    ]);
  });
  it('S-260 : confirmer le reste du mois 3 ne rend pas les courses sûres, confirmer leur origine mois 1 le fait', () => {
    const d3 = declaration('d3', MOIS(3), 65000, -1696, { faiteLe: '2027-03-31T10:00:00Z' });
    const tiers = calcul({ declarations: [d3] });
    expect(rapportDe(tiers, MOIS(3)).report.total).toBe(65000);
    expect(mouvement(tiers, 'vers-courses')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'non-confirme' }]);
    const d1 = declaration('d1', MOIS(1), 32232, 0, { faiteLe: '2027-03-31T11:00:00Z' });
    const confirme = calcul({ declarations: [d3, d1] });
    expect(mouvement(confirme, 'vers-courses')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'sur' }]);
  });
});

describe('2C-3 : le raccord du report ne réutilise jamais l’argent déjà déplacé', () => {
  const trajet = (deplacements: typeof jeu.b.deplacements, faitsReport: FaitsReport = {}) => {
    // Les deux virements fictifs de 200 € sont explicitement distincts de l'échéance prévue
    // de 200 € (K15). Sans ce fait, le report est inconnu, ce n'est pas un test de provenance.
    const j = jeuDeDepart({ deplacements, deplacementsDistincts: deplacements?.map(d => d.id) });
    return calculerBilansAvecEpargne(j.f, j.b, faitsReport, {}, { jusquau: FIN(3), aujourdhui: FIN(3) });
  };
  it('deux sorties du reste libre à la suite épuisent la première origine une seule fois', () => {
    const r = trajet([
      deplacement('v1', '2027-02-10', 20000, RESTE_LIBRE, A),
      deplacement('v2', '2027-02-11', 20000, RESTE_LIBRE, A),
    ]);
    expect(mouvement(r, 'v1')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 20000, statut: 'non-confirme' }]);
    expect(mouvement(r, 'v2')?.origines).toEqual([
      { periodeDebut: MOIS(1), montant: 12232, statut: 'non-confirme' },
      { periodeDebut: MOIS(2), montant: 7768, statut: 'sur' },
    ]);
    expect(rapportDe(r, MOIS(3)).report.entrant).toEqual([{ origine: MOIS(2), montant: 24464, statut: 'non-confirme' }]);
  });
  it('un aller-retour vers le reste libre restitue exactement la provenance initiale', () => {
    const r = trajet([
      deplacement('v1', '2027-02-10', 30000, RESTE_LIBRE, A),
      deplacement('v2', '2027-03-10', 30000, A, RESTE_LIBRE),
    ]);
    expect(rapportDe(r, MOIS(3)).report.sortant).toEqual([
      { origine: MOIS(1), montant: 32232, statut: 'non-confirme' },
      { origine: MOIS(2), montant: 32232, statut: 'non-confirme' },
      { origine: MOIS(3), montant: 32232, statut: 'non-confirme' },
    ]);
    expect(rapportDe(r, MOIS(3)).report.total).toBe(96696);
  });
  it('un montant à vérifier ne devient pas une origine de virement disponible', () => {
    const d = declaration('d1', MOIS(1), 20000, 0, { faiteLe: '2027-02-01T10:00:00Z' });
    const r = trajet([deplacement('v1', '2027-02-10', 30000, RESTE_LIBRE, A)], { declarations: [d] });
    expect(mouvement(r, 'v1')?.origines).toEqual([
      { periodeDebut: MOIS(1), montant: 20000, statut: 'sur' },
      { periodeDebut: MOIS(2), montant: 10000, statut: 'sur' },
    ]);
    expect(rapportDe(r, MOIS(3)).report.entrant).toEqual([
      { origine: MOIS(1), montant: 12232, statut: 'a-verifier' },
      { origine: MOIS(2), montant: 22232, statut: 'non-confirme' },
    ]);
  });
});

it('l’argent rendu par un budget de la période sert à ses dépenses avant de créer un report', () => {
  const j = jeuDeDepart({
    depenses: [depense('sortie', '2027-01-20', 37232, 'autre')],
    deplacements: [deplacement('r', '2027-01-10', 10000, bud('imprevus'), RESTE_LIBRE)],
  });
  const r = calculerBilansAvecEpargne(j.f,j.b,{}, {}, { jusquau: FIN(3), aujourdhui: FIN(3) });
  expect(rapportDe(r, MOIS(1)).report.total).toBe(5000);
  expect(rapportDe(r, MOIS(1)).report.sortant).toEqual([{ origine: MOIS(1), montant: 5000, statut: 'non-confirme' }]);
});

it('K15 : un doublon potentiel empêche de déduire une provenance du report inconnu', () => {
  const j = jeuDeDepart({ deplacements: [deplacement('d', '2027-02-10', 20000, RESTE_LIBRE, A)] });
  const r = calculerBilansAvecEpargne(j.f,j.b,{}, {}, { jusquau: FIN(3), aujourdhui: FIN(3) });
  expect(rapportDe(r,MOIS(1)).report.connu).toBe(false);
  expect(rapportDe(r,MOIS(2)).report.entrantInconnu).toBe(true);
  expect(mouvement(r,'d')?.origines.some(o => o.periodeDebut === MOIS(1))).toBe(false);
});

it('une déclaration tardive confirme l’origine déjà déplacée au lieu de choisir une autre période', () => {
  const j = jeuDeDepart({ deplacements: [deplacement('v', '2027-03-10', 30000, RESTE_LIBRE, A)] });
  const options = { jusquau: FIN(3), aujourdhui: FIN(3) };
  const sans = calculerBilansAvecEpargne(j.f,j.b,{}, {}, options);
  expect(mouvement(sans,'v')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'non-confirme' }]);
  const d = declaration('d1', MOIS(1), 32232, 0, { faiteLe: '2027-03-31T10:00:00Z' });
  const avec = calculerBilansAvecEpargne(j.f,j.b,{ declarations: [d] }, {}, options);
  expect(mouvement(avec,'v')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'sur' }]);
  expect(rapportDe(avec,MOIS(3)).report.sortant).toEqual([
    { origine: MOIS(1), montant: 2232, statut: 'sur' },
    { origine: MOIS(2), montant: 32232, statut: 'non-confirme' },
    { origine: MOIS(3), montant: 32232, statut: 'non-confirme' },
  ]);
});
