import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, DeclarationReste, ExtremiteDeplacement } from '../../../src/engine/index';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { depense } from './aides-budgets';
import { declaration, FIN, jeuDeDepart, MOIS, sansHistorique } from './aides-report';

const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
const B: ExtremiteDeplacement = { genre: 'epargne', compteId: 'B' };
const compte = (id: string): CompteEpargne => ({
  id, libelle: id, mode: 'virements',
  soldes: [{ id: 's-' + id, date: MOIS(1), montant: 0, rang: 1 }],
  reserves: [],
});
const { f, b } = jeuDeDepart({
  deplacements: [
    deplacement('v', '2027-03-10', 30000, RESTE_LIBRE, A),
    deplacement('i', '2027-03-12', 30000, A, B),
    deplacement('r', '2027-03-14', 30000, B, bud('courses')),
  ],
  deplacementsDistincts: ['v', 'i', 'r'],
});
const calcul = (declarations: DeclarationReste[] = []) =>
  calculerBilansAvecEpargne(f, b, { declarations }, { comptes: [compte('A'), compte('B')] },
    { jusquau: FIN(3), aujourdhui: FIN(3) });
const d1 = { ...declaration('janv', MOIS(1), 32232, 0, { faiteLe: '2027-03-20T10:00:00Z' }), rang: 1 };
const d1corrigee = { ...declaration('janv-corrigee', MOIS(1), 30000, -2232, { faiteLe: '2027-03-25T10:00:00Z' }), rang: 2 };
const d2 = { ...declaration('fevr', MOIS(2), 64464, 0, { faiteLe: '2027-03-28T10:00:00Z' }), rang: 3 };

function prouverParcours(r: ReturnType<typeof calcul>, statut: 'sur' | 'non-confirme') {
  const liste = r.periodes[2]!.budgets.deplacements.liste;
  for (const id of ['v', 'r']) {
    expect(liste.find(d => d.id === id)?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut }]);
  }
  expect(r.situationEpargne?.comptes.map(c => c.solde)).toEqual([0, 0]);
  expect(r.situationEpargne?.misDeCotePeriode).toBe(30000);
  expect(r.situationEpargne?.apportsPeriode).toBe(30000);
}

describe('R-C7/R-C9 : révision de déclaration après un parcours entre deux comptes', () => {
  it('annuler l’origine ajustée retire exactement l’ajustement, sans perdre les mouvements', () => {
    const avant = calcul(), avec = calcul([d1corrigee]), apres = calcul([{ ...d1corrigee, annulee: true }]);
    prouverParcours(avant, 'non-confirme');
    prouverParcours(avec, 'sur');
    prouverParcours(apres, 'non-confirme');
    // 3 × 322,32 − 300 ; puis le seul ajustement −22,32 de janvier.
    expect(avant.periodes[2]!.report.total).toBe(66696);
    expect(avec.periodes[2]!.report.total).toBe(64464);
    expect(apres.periodes[2]!.report.total).toBe(66696);
    expect(sansHistorique(apres)).toEqual(sansHistorique(avant));
  });
  it('le remplacement choisit le rang récent, jamais le plus grand identifiant ni l’ordre du tableau', () => {
    const seul = calcul([d1corrigee]);
    const deux = calcul([d1corrigee, d1]);
    prouverParcours(deux, 'sur');
    expect(deux.periodes[2]!.report.total).toBe(64464);
    expect(sansHistorique(deux)).toEqual(sansHistorique(seul));
    expect(calcul([d1, d1corrigee])).toEqual(deux);
    expect(deux.periodes[0]!.report.historique.map(h => h.etat)).toEqual(['remplacee', 'retenue']);
  });
  it('annuler le remplacement restitue les calculs de la déclaration précédente', () => {
    const ancien = calcul([d1]);
    const retabli = calcul([d1, { ...d1corrigee, annulee: true }]);
    prouverParcours(retabli, 'sur');
    expect(retabli.periodes[2]!.report.total).toBe(66696);
    expect(sansHistorique(retabli)).toEqual(sansHistorique(ancien));
    expect(retabli.periodes[0]!.report.historique.map(h => h.etat)).toEqual(['retenue', 'annulee']);
  });
  it('annuler la période intermédiaire ne confirme pas une origine de janvier déplacée avant la déclaration', () => {
    const seul = calcul([d2]);
    prouverParcours(seul, 'non-confirme');
    const retabli = calcul([{ ...d2, annulee: true }]);
    prouverParcours(retabli, 'non-confirme');
    expect(retabli.periodes[2]!.report.total).toBe(66696);
    expect(sansHistorique(retabli)).toEqual(sansHistorique(calcul()));
  });
});

it('F-6/R-C9 : une dépense oubliée réduit le report sans réattribuer un mouvement avant une déclaration tardive', () => {
  // La dépense oubliée de février ne change pas les 322,32 € propres à janvier.
  const corrige = { ...b, depenses: [depense('oubliee', '2027-02-15', 10000, 'autre')] };
  const r = calculerBilansAvecEpargne(f, corrige, { declarations: [d2] },
    { comptes: [compte('A'), compte('B')] }, { jusquau: FIN(3), aujourdhui: FIN(3) });
  expect(r.periodes[1]!.report.ecart).toEqual({ periodeDebut: MOIS(2), confirme: 64464, soutenu: 54464, ecart: 10000, sens: 'faits-plus-bas' });
  expect(r.periodes[1]!.report.total).toBe(54464);
  expect(r.periodes[2]!.report.total).toBe(56696);
  prouverParcours(r, 'non-confirme');
});

it('F-6/R-C9 : après la déclaration, seule la fraction encore disponible du bloc peut être déplacée', () => {
  const corrige = { ...b, depenses: [depense('oubliee', '2027-02-15', 10000, 'autre')],
    deplacements: [...b.deplacements!, deplacement('apres', '2027-03-29', 30000, RESTE_LIBRE, A)],
    deplacementsDistincts: [...b.deplacementsDistincts!, 'apres'] };
  const r = calculerBilansAvecEpargne(f, corrige, { declarations: [d2] },
    { comptes: [compte('A'), compte('B')] }, { jusquau: FIN(3), aujourdhui: FIN(3) });
  const liste = r.periodes[2]!.budgets.deplacements.liste;
  expect(liste.find(d => d.id === 'v')?.origines).toEqual([{ periodeDebut: MOIS(1), montant: 30000, statut: 'non-confirme' }]);
  expect(liste.find(d => d.id === 'apres')?.origines).toEqual([
    { periodeDebut: MOIS(2), montant: 24464, statut: 'sur' },
    { periodeDebut: MOIS(3), montant: 5536, statut: 'sur' },
  ]);
  expect(r.periodes[2]!.report.total).toBe(26696);
  expect(r.situationEpargne?.comptes.map(c => c.solde)).toEqual([30000, 0]);
});
