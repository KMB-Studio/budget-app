import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { ExtremiteDeplacement, FaitsReport } from '../../../src/engine/index';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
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
