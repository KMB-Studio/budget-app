import { describe, expect, it } from 'vitest';
import { ErreurMoteur, type FaitsBudgets, type FaitsMoteur } from '../../../src/engine/index';
import { avecRecus, E, recu } from './aides';
import { bilanDu, budgetsJeuDeDepart, calculerB, depense, faitsJeuDeDepart, ligneDe, ventilee } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { bon, remboursement, rembourse, verifierInvariantsRemboursements } from './aides-remboursements';

// CAS LIMITES AJOUTÉS APRÈS LA PROGRAMMATION (durcissement, dit dans la fiche de relecture : ils ne font pas partie des tests écrits avant le
// code). Chaque chiffre attendu est calculé à la main à partir des règles validées.

const JANVIER = '2027-01-01';
const FEVRIER = '2027-02-01';
const f: FaitsMoteur = faitsJeuDeDepart();
const budgets = budgetsJeuDeDepart();
const payee = avecRecus(faitsJeuDeDepart(), [recu('edf', '2027-01-12', '2027-01-13', E('94,10'))]);

function calcul(b: Partial<FaitsBudgets>, faits: FaitsMoteur = f) {
  const complet: FaitsBudgets = { budgets, ...b };
  const resultat = calculerB(faits, complet);
  expect(verifierInvariantsRemboursements(faits, complet, resultat)).toEqual([]);
  return resultat;
}

describe('2B-3 — cas limites des remboursements', () => {
  it('une dépense qui PAIE une charge (part rattachée à l\'échéance EDF) puis remboursée 60,00 € le même mois : la charge reste payée 94,10 €, charges nettes 2 011,78 €, reste libre 378,22 €, coût net de la dépense 34,10 €', () => {
    const r = calcul(
      {
        depenses: [{ id: 'paie-edf', date: '2027-01-13', libelle: 'EDF', parts: [{ categorie: 'energie', montant: E('94,10'), echeanceCle: 'edf@2027-01-12' }] }],
        remboursements: [rembourse('regul', '2027-01-25', E('60,00'), 'paie-edf')],
      },
      f,
    );
    expect(bilanDu(r, JANVIER).charges).toBe(E('2 071,78'));
    expect(bilanDu(r, JANVIER).budgets.remboursements.chargesNettes).toBe(E('2 011,78'));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('378,22'));
    expect(r.coutsNets[0]).toEqual(expect.objectContaining({ montant: E('94,10'), coutNet: E('34,10') }));
  });

  it('un remboursement daté AVANT sa dépense (même mois) : signalé, accepté, effet comme s\'il était reçu le jour de la dépense (restant 150,00 €), jamais « à vérifier »', () => {
    const r = calcul({ depenses: [depense('chaussures', '2027-01-10', E('80,00'), 'vetements')], remboursements: [rembourse('r1', '2027-01-05', E('80,00'), 'chaussures')] });
    expect(bilanDu(r, JANVIER).budgets.remboursements.signalements.map((s) => s.code)).toEqual(['avant-sa-depense']);
    expect(ligneDe(r, JANVIER, 'vetements').restant).toBe(E('150,00'));
    expect(bilanDu(r, JANVIER).incoherences).toEqual([]);
  });

  it('deux remboursements du même jour (30,00 + 20,00 €) = un seul de 50,00 € : mêmes budgets, même reste libre', () => {
    const d = depense('veste', '2027-01-10', E('120,00'), 'vetements');
    const deux = calcul({ depenses: [d], remboursements: [rembourse('a', '2027-01-20', E('30,00'), 'veste'), rembourse('b', '2027-01-20', E('20,00'), 'veste')] });
    const un = calcul({ depenses: [d], remboursements: [rembourse('a', '2027-01-20', E('50,00'), 'veste')] });
    expect(ligneDe(deux, JANVIER, 'vetements')).toEqual({ ...ligneDe(un, JANVIER, 'vetements') });
    expect(bilanDu(deux, JANVIER).resteLibre).toBe(bilanDu(un, JANVIER).resteLibre);
  });

  it('A1 sur une charge : 100,00 € rendus pour une charge payée 94,10 € → coût net − 5,90 € « à vérifier », avertissement dans la période, le reste libre reste donné', () => {
    const r = calcul({ remboursements: [remboursement('regul', '2027-01-25', E('100,00'), { echeanceCle: 'edf@2027-01-12' })] }, payee);
    expect(r.coutsNetsCharges[0]).toEqual(expect.objectContaining({ coutNet: E('-5,90'), aVerifier: true }));
    expect(bilanDu(r, JANVIER).avertissements.filter((a) => a.code === 'A1')).toHaveLength(1);
    expect(bilanDu(r, JANVIER).resteLibre).not.toBeNull();
  });

  it('un remboursement de charge d\'une échéance NON payée (estimée 90,00 €) : le coût net part du montant compté (30,00 € pour 60,00 € rendus)', () => {
    const r = calcul({ remboursements: [remboursement('regul', '2027-01-25', E('60,00'), { echeanceCle: 'edf@2027-01-12' })] });
    expect(r.coutsNetsCharges[0]).toEqual(expect.objectContaining({ montantCompte: E('90,00'), coutNet: E('30,00') }));
  });

  it('l\'avertissement A1 est donné dans la période du remboursement QUI FAIT DÉPASSER : 80,00 € rendus en deux fois (50,00 € en janvier, 50,00 € en février) → A1 en février seulement', () => {
    const r = calcul({
      depenses: [depense('chaussures', '2027-01-10', E('80,00'), 'vetements')],
      remboursements: [rembourse('r1', '2027-01-20', E('50,00'), 'chaussures'), rembourse('r2', '2027-02-05', E('50,00'), 'chaussures')],
    });
    expect(bilanDu(r, JANVIER).avertissements.some((a) => a.code === 'A1')).toBe(false);
    expect(bilanDu(r, FEVRIER).avertissements.some((a) => a.code === 'A1')).toBe(true);
    expect(r.coutsNets[0]?.coutNet).toBe(E('-20,00'));
  });

  it('un remboursement lié à une dépense payée ENTIÈREMENT par un bon (aucune part) : accepté, dépense négative hors budget, jamais d\'erreur', () => {
    const r = calcul({
      depenses: [{ id: 'tout-en-bon', date: '2027-01-10', libelle: 'tout en bon', parts: [], montant: E('25,00'), paiementsParBon: [{ bonId: 'b', montant: E('25,00') }] }],
      bons: [bon('b', 'cadeau', E('25,00'))],
      remboursements: [rembourse('r1', '2027-01-15', E('5,00'), 'tout-en-bon')],
    });
    expect(bilanDu(r, JANVIER).budgets.remboursements.depensesNegativesHorsBudget).toBe(E('5,00'));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('327,32'));
  });

  it('une dépense payée par un bon qui va à la corbeille rend le crédit : le bon est de nouveau entier', () => {
    const d = depense('courses1', '2027-01-10', E('30,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('20,00') }] });
    expect(calcul({ depenses: [d], bons: [bon('b', 'cadeau', E('20,00'))] }).credits[0]?.creditRestant).toBe(0);
    expect(calcul({ depenses: [{ ...d, supprimee: true }], bons: [bon('b', 'cadeau', E('20,00'))] }).credits[0]?.creditRestant).toBe(E('20,00'));
  });

  it('une dépense qui utilise un bon dans la corbeille, ou sans total de ticket, est refusée avec un message (jamais un usage inventé)', () => {
    const d = depense('c', '2027-01-10', E('30,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('20,00') }] });
    expect(() => calculerB(f, { budgets, depenses: [d], bons: [bon('b', 'cadeau', E('20,00'), '2027-01-02', { supprime: true })] })).toThrow(ErreurMoteur);
    const { montant: _m, ...sansTotal } = d;
    expect(() => calculerB(f, { budgets, depenses: [sansTotal], bons: [bon('b', 'cadeau', E('20,00'))] })).toThrow(ErreurMoteur);
    expect(() => calculerB(f, { budgets, depenses: [{ ...d, paiementsParBon: [{ bonId: 'b', montant: 1000 }, { bonId: 'b', montant: 500 }] }], bons: [bon('b', 'cadeau', E('20,00'))] })).toThrow(ErreurMoteur);
  });

  it('un remboursement pour une part d\'un ticket qui a un bon : la part est proratisée sur l\'argent payé, le total reste celui du ticket', () => {
    const ticket = ventilee(
      'ticket',
      '2027-01-12',
      [
        { id: 'p1', categorie: 'courses', montant: E('50,94') },
        { id: 'p2', categorie: 'achats personnels', montant: E('11,76') },
        { id: 'p3', categorie: 'vetements', montant: E('9,80') },
      ],
      { montant: E('92,50'), paiementsParBon: [{ bonId: 'cadeau', montant: E('20,00') }] },
    );
    const r = calcul({ depenses: [ticket], bons: [bon('cadeau', 'cadeau', E('20,00'))], remboursements: [rembourse('r1', '2027-01-20', E('72,50'), 'ticket')] });
    // Rendre tout l'argent payé (72,50 €) = chaque part entièrement rendue ; le bon n'est jamais rendu en argent.
    expect(r.coutsNets[0]?.coutNet).toBe(0);
    expect([ligneDe(r, JANVIER, 'courses').restant, ligneDe(r, JANVIER, 'achats-personnels').restant, ligneDe(r, JANVIER, 'vetements').restant]).toEqual([E('500,00'), E('60,00'), E('150,00')]);
    expect(r.credits[0]?.creditRestant).toBe(0);
  });

  it('M10 — la période d\'origine reste celle de l\'argent consommé en dernier : trois périodes non confirmées, dépense de 400,00 € en mars, 100,00 € rendus, puis 150,00 € déplacés : ils viennent de FÉVRIER seulement', () => {
    // Janvier et février : 150,00 € de vêtements chacun, rien dépensé, rien confirmé. Mars : 150,00 € sûrs + 300,00 € reportés.
    // La dépense prend 150,00 € sûrs, puis janvier (150,00 €), puis 100,00 € de février : il reste 50,00 € de février.
    // Rendre 100,00 € remet ces 100,00 € de FÉVRIER (le dernier consommé) : février vaut 150,00 €, janvier 0,00 €.
    const r = calcul({
      depenses: [depense('gros-achat', '2027-03-05', E('400,00'), 'vetements')],
      remboursements: [rembourse('r1', '2027-03-10', E('100,00'), 'gros-achat')],
      deplacements: [deplacement('m1', '2027-03-15', E('150,00'), bud('vetements'), RESTE_LIBRE)],
    });
    const mars = bilanDu(r, '2027-03-01');
    expect(mars.budgets.deplacements.liste[0]?.origines).toEqual([{ periodeDebut: '2027-02-01', montant: E('150,00'), statut: 'non-confirme' }]);
    expect(mars.budgets.deplacements.liste[0]?.nonCouvert).toBe(0);
  });

  it('les périodes qui précèdent un remboursement ne bougent jamais : le même faits sans le remboursement donne les mêmes chiffres avant sa date', () => {
    const d = depense('chaussures', '2027-01-10', E('80,00'), 'vetements');
    const avec = calcul({ depenses: [d], remboursements: [rembourse('r1', '2027-02-05', E('80,00'), 'chaussures')] });
    const sans = calcul({ depenses: [d] });
    expect(JSON.stringify(bilanDu(avec, JANVIER))).toBe(JSON.stringify(bilanDu(sans, JANVIER)));
  });
});
