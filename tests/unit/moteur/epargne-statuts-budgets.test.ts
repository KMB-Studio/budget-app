import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, ExtremiteDeplacement, FaitsBudgets, FaitsReport } from '../../../src/engine/index';
import { confirmation, depense, ligneDe } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { declaration, FIN, jeuDeDepart, MOIS } from './aides-report';

// E1 : le statut d'une dotation de budget ancienne dépend des dépenses à jour
// (M6/R4.10), indépendamment de la présence du pont du report (R-C2).
const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
const compte: CompteEpargne = { id: 'A', libelle: 'A', mode: 'virements', soldes: [{ id: 's', date: MOIS(1), montant: 0, rang: 1 }], reserves: [] };
const declareJanvier = declaration('d1', MOIS(1), 32232, 0, { faiteLe: '2027-02-01T10:00:00Z' });
const mouvementUlterieur = deplacement('mars', '2027-03-20', 5000, bud('vetements'), RESTE_LIBRE);
const confirmeJanvier = confirmation('c1', MOIS(1), FIN(1), '2027-02-01T10:00:00Z');
const calculer = (b: Partial<FaitsBudgets>, r: FaitsReport = { declarations: [declareJanvier] }) => {
  const j = jeuDeDepart(b);
  return calculerBilansAvecEpargne(j.f, j.b, r, { comptes: [compte] }, { jusquau: FIN(3), aujourdhui: FIN(3) });
};
const vetementsFevrier = (r: ReturnType<typeof calculer>) => ligneDe(r, MOIS(2), 'vetements');
const mouvement = (r: ReturnType<typeof calculer>, id: string) => r.periodes.flatMap(p => p.budgets.deplacements.liste).find(d => d.id === id);

describe('E1 : nature du morceau et confirmation des budgets indépendante du pont', () => {
  it('un mouvement en mars ne confirme pas rétroactivement 150 € de vêtements en février', () => {
    const sans = calculer({});
    const avec = calculer({ deplacements: [mouvementUlterieur] });
    // Février : dotation courante 150 €, cumulé janvier 150 € non confirmé.
    for (const r of [sans, avec]) {
      expect(vetementsFevrier(r)).toMatchObject({ cumuleEntrant: 15000, cumuleEntrantSur: 0, cumuleEntrantNonConfirme: 15000, reellementDisponible: 15000 });
      expect(r.periodes[0]!.budgets.etatDepenses).toBe('non-confirmees');
      expect(r.periodes[1]!.report.total).toBe(64464);
    }
    expect(avec.periodes.slice(0, 2).map(p => p.budgets)).toEqual(sans.periodes.slice(0, 2).map(p => p.budgets));
  });
  it('une confirmation complète des dépenses de janvier confirme réellement son cumulé', () => {
    for (const deplacements of [[], [mouvementUlterieur]]) {
      const r = calculer({ deplacements, confirmations: [confirmeJanvier] });
      expect(vetementsFevrier(r)).toMatchObject({ cumuleEntrantSur: 15000, cumuleEntrantNonConfirme: 0, reellementDisponible: 30000 });
      expect(r.periodes[0]!.budgets.etatDepenses).toBe('a-jour');
    }
  });
  it('une confirmation partielle ne valide pas le cumulé de janvier', () => {
    const partielle = confirmation('partielle', MOIS(1), '2027-01-20', '2027-01-20T10:00:00Z');
    for (const deplacements of [[], [mouvementUlterieur]]) {
      const r = calculer({ deplacements, confirmations: [partielle] });
      expect(vetementsFevrier(r)).toMatchObject({ cumuleEntrantSur: 0, cumuleEntrantNonConfirme: 15000, reellementDisponible: 15000 });
    }
  });
  it('une dépense ancienne corrigée après la confirmation invalide le statut du budget', () => {
    const depenses = [depense('achat', '2027-01-10', 1000, 'vetements', { modifieeLe: '2027-02-02T10:00:00Z' })];
    for (const deplacements of [[], [mouvementUlterieur]]) {
      const r = calculer({ deplacements, confirmations: [confirmeJanvier], depenses });
      expect(vetementsFevrier(r)).toMatchObject({ cumuleEntrant: 14000, cumuleEntrantSur: 0, cumuleEntrantNonConfirme: 14000, reellementDisponible: 15000 });
      expect(r.periodes[0]!.budgets.etatDepenses).toBe('non-confirmees');
    }
  });
  it('une somme née dans un budget conserve sa règle M6 après un passage par l’épargne', () => {
    const trajets = [deplacement('vers-a', '2027-01-10', 10000, bud('vetements'), A), deplacement('reprise', '2027-02-10', 10000, A, bud('courses'))];
    for (const deplacements of [trajets, [...trajets, mouvementUlterieur]]) {
      const r = calculer({ deplacements });
      expect(mouvement(r, 'reprise')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 10000, statut: 'non-confirme' }]);
      const confirme = calculer({ deplacements, confirmations: [confirmeJanvier] });
      expect(mouvement(confirme, 'reprise')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 10000, statut: 'sur' }]);
    }
  });
  it('une somme née dans le reste libre garde sa règle R-C2 même après un passage par l’épargne', () => {
    const trajets = [deplacement('vers-a', '2027-02-10', 30000, RESTE_LIBRE, A), deplacement('reprise', '2027-03-10', 30000, A, bud('courses'))];
    const sans = calculer({ deplacements: trajets }, {});
    expect(mouvement(sans, 'reprise')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'non-confirme' }]);
    const avec = calculer({ deplacements: trajets });
    expect(mouvement(avec, 'reprise')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'sur' }]);
    expect(avec.periodes[2]!.report.total).toBe(66696);
  });
});
