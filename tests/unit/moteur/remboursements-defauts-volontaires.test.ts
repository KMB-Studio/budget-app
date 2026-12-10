import { describe, expect, it } from 'vitest';
import type { FaitsBudgets, FaitsMoteur, ResultatBudgets } from '../../../src/engine/index';
import { avecRecus, E, recu } from './aides';
import { bilanDu, budgetsJeuDeDepart, calculerB, depense, faitsJeuDeDepart, ventilee } from './aides-budgets';
import { bon, remboursement, rembourse, verifierInvariantsRemboursements } from './aides-remboursements';

// « Les tests savent échouer » (même critère que les temps 2A, 2B-1 et 2B-2) : on fabrique volontairement les défauts que le moteur des
// remboursements, bons et avoirs ne doit JAMAIS avoir (centime perdu, remboursement perdu ou compté deux fois, remboursement pris pour un
// revenu, charge nette fausse, coût net faux, A1 effacé ou inventé, crédit négatif, usage de bon perdu, K8/K11 sans « à vérifier », sûr
// apparu de nulle part, « en banque »…) et on vérifie que les contrôles les DÉTECTENT. Les défauts sont appliqués au RÉSULTAT : le moteur
// n'est pas modifié.

const JANVIER = '2027-01-01';
const FEVRIER = '2027-02-01';
const f: FaitsMoteur = avecRecus(faitsJeuDeDepart(), [recu('edf', '2027-01-12', '2027-01-13', E('94,10'))]);
const budgets = budgetsJeuDeDepart();

function situation(): { b: FaitsBudgets; resultat: ResultatBudgets } {
  const b: FaitsBudgets = {
    budgets,
    depenses: [
      depense('chaussures', '2027-01-10', E('80,00'), 'vetements'),
      depense('pharmacie', '2027-01-12', E('40,00'), 'pharmacie'),
      ventilee(
        'ticket',
        '2027-01-15',
        [
          { id: 'ticket-courses', categorie: 'courses', montant: E('50,94') },
          { id: 'ticket-perso', categorie: 'achats personnels', montant: E('11,76') },
          { id: 'ticket-vet', categorie: 'vetements', montant: E('9,80') },
        ],
        { montant: E('92,50'), paiementsParBon: [{ bonId: 'cadeau', montant: E('20,00') }] },
      ),
      depense('restaurant', '2027-01-28', E('60,00'), 'restaurant'),
      depense('jean', '2027-02-03', E('60,00'), 'vetements'),
    ],
    remboursements: [
      rembourse('r-chaussures', '2027-01-20', E('80,00'), 'chaussures'),
      rembourse('r-mutuelle', '2027-01-18', E('25,00'), 'pharmacie'),
      rembourse('r-ami', '2027-01-16', E('10,00'), 'pharmacie'),
      rembourse('r-ticket', '2027-01-22', E('10,00'), 'ticket'),
      rembourse('r-restaurant', '2027-02-05', E('20,00'), 'restaurant'),
      remboursement('r-regul', '2027-01-25', E('60,00'), { echeanceCle: 'edf@2027-01-12' }),
      remboursement('r-sans-origine', '2027-02-10', E('20,00')),
      rembourse('r-trop', '2027-02-20', E('70,00'), 'jean'),
      remboursement('r-avant-le-suivi', '2026-12-20', E('15,00')),
    ],
    bons: [bon('cadeau', 'cadeau', E('20,00')), bon('avoir', 'avoir-de-retour', E('80,00'), '2027-01-12', { depenseOrigineId: 'chaussures' })],
  };
  return { b, resultat: calculerB(f, b) };
}

function copie(resultat: ResultatBudgets): ResultatBudgets {
  return JSON.parse(JSON.stringify(resultat)) as ResultatBudgets;
}

const janvier = (r: ResultatBudgets) => bilanDu(r, JANVIER);
const fevrier = (r: ResultatBudgets) => bilanDu(r, FEVRIER);

describe('2B-3 — les contrôles détectent les défauts volontaires', () => {
  it('le résultat sain ne déclenche aucun contrôle, et la situation exerce bien tout ce qu\'on veut vérifier', () => {
    const { b, resultat } = situation();
    expect(verifierInvariantsRemboursements(f, b, resultat)).toEqual([]);
    expect(janvier(resultat).resteLibre).not.toBeNull();
    expect(fevrier(resultat).resteLibre).not.toBeNull();
    expect(janvier(resultat).budgets.remboursements.rendusAuxBudgets).toBeGreaterThan(0);
    expect(janvier(resultat).budgets.remboursements.deduitsDesDepensesHorsBudget).toBe(E('35,00'));
    expect(janvier(resultat).budgets.remboursements.deduitsDesCharges).toBe(E('60,00'));
    expect(fevrier(resultat).budgets.remboursements.depensesNegativesHorsBudget).toBeGreaterThan(0);
    expect(fevrier(resultat).avertissements.some((a) => a.code === 'A1')).toBe(true);
    expect(resultat.remboursementsHorsPeriodes).toHaveLength(1);
    expect(resultat.credits).toHaveLength(2);
    expect(resultat.coutsNetsCharges).toHaveLength(1);
  });

  it('un centime perdu dans la répartition d\'un remboursement est détecté', () => {
    const { b, resultat } = situation();
    const mal = copie(resultat);
    const x = janvier(mal).budgets.remboursements.liste.find((l) => l.repartition.length > 1)!;
    x.repartition[0]!.montant -= 1;
    expect(verifierInvariantsRemboursements(f, b, mal).some((p) => p.includes('pas réparti exactement'))).toBe(true);
  });

  it('un total « rendu aux budgets » qui ne correspond pas à la liste, ou un remboursement dans aucune case, est détecté', () => {
    const { b, resultat } = situation();
    const mal = copie(resultat);
    janvier(mal).budgets.remboursements.rendusAuxBudgets += 1;
    expect(verifierInvariantsRemboursements(f, b, mal).length).toBeGreaterThan(0);
    const autre = copie(resultat);
    janvier(autre).budgets.remboursements.total += 1;
    expect(verifierInvariantsRemboursements(f, b, autre).length).toBeGreaterThan(0);
  });

  it('un restant de budget qui ne tient plus compte du remboursé est détecté', () => {
    const { b, resultat } = situation();
    const mal = copie(resultat);
    const l = janvier(mal).budgets.lignes.find((x) => x.budgetId === 'vetements')!;
    l.restant += 1;
    l.restantSur += 1;
    expect(verifierInvariantsRemboursements(f, b, mal).some((p) => p.includes('restant ≠'))).toBe(true);
  });

  it('un coût net faux (ligne de budget, dépense ou charge) est détecté', () => {
    const { b, resultat } = situation();
    const a = copie(resultat);
    janvier(a).budgets.lignes[0]!.coutNet += 1;
    expect(verifierInvariantsRemboursements(f, b, a).some((p) => p.includes('coût net'))).toBe(true);
    const c = copie(resultat);
    c.coutsNets[0]!.coutNet += 1;
    expect(verifierInvariantsRemboursements(f, b, c).some((p) => p.includes('coût net'))).toBe(true);
    const d = copie(resultat);
    d.coutsNetsCharges[0]!.coutNet = (d.coutsNetsCharges[0]!.coutNet ?? 0) + 1;
    expect(verifierInvariantsRemboursements(f, b, d).some((p) => p.includes('coût net de la charge'))).toBe(true);
  });

  it('un remboursement perdu, ou compté dans deux périodes, est détecté', () => {
    const { b, resultat } = situation();
    const perdu = copie(resultat);
    janvier(perdu).budgets.remboursements.liste.pop();
    expect(verifierInvariantsRemboursements(f, b, perdu).length).toBeGreaterThan(0);
    const double = copie(resultat);
    fevrier(double).budgets.remboursements.liste.push(structuredClone(janvier(double).budgets.remboursements.liste[0]!));
    expect(verifierInvariantsRemboursements(f, b, double).some((p) => p.includes('compté 2 fois'))).toBe(true);
    const horsEtDedans = copie(resultat);
    horsEtDedans.remboursementsHorsPeriodes.push({ id: 'r-chaussures', date: '2027-01-20', montant: E('80,00'), motif: 'apres-les-periodes-calculees' });
    expect(verifierInvariantsRemboursements(f, b, horsEtDedans).some((p) => p.includes('compté 2 fois'))).toBe(true);
  });

  it('un remboursement pris pour un REVENU est détecté (le reste libre ne suit plus la formule)', () => {
    const { b, resultat } = situation();
    const mal = copie(resultat);
    janvier(mal).revenus += E('35,00');
    expect(verifierInvariantsRemboursements(f, b, mal).some((p) => p.includes('reste libre'))).toBe(true);
  });

  it('des charges nettes fausses, ou un reste libre payé de travers, sont détectés', () => {
    const { b, resultat } = situation();
    const a = copie(resultat);
    janvier(a).budgets.remboursements.chargesNettes += 1;
    expect(verifierInvariantsRemboursements(f, b, a).some((p) => p.includes('charges nettes'))).toBe(true);
    const c = copie(resultat);
    janvier(c).depensesSurResteLibre = (janvier(c).depensesSurResteLibre ?? 0) + 1;
    expect(verifierInvariantsRemboursements(f, b, c).some((p) => p.includes('reste libre paie'))).toBe(true);
    const e = copie(resultat);
    janvier(e).budgets.equation!.droite += 1;
    expect(verifierInvariantsRemboursements(f, b, e).some((p) => p.includes('équation'))).toBe(true);
  });

  it('un avertissement A1 effacé (remboursement supérieur à la dépense) ou inventé (aucun dépassement) est détecté', () => {
    const { b, resultat } = situation();
    const efface = copie(resultat);
    fevrier(efface).avertissements = fevrier(efface).avertissements.filter((a) => a.code !== 'A1');
    expect(verifierInvariantsRemboursements(f, b, efface).some((p) => p.includes('sans avertissement A1'))).toBe(true);
    const invente = copie(resultat);
    janvier(invente).avertissements.push({ code: 'A1', periode: JANVIER, message: 'faux', donnees: { depenseId: 'chaussures' } });
    expect(verifierInvariantsRemboursements(f, b, invente).some((p) => p.includes('alors que ses remboursements ne la dépassent pas'))).toBe(true);
  });

  it('K8 ou K11 avec un reste libre est détecté (la période doit être « à vérifier »)', () => {
    const faits: FaitsBudgets = {
      budgets,
      depenses: [depense('a', '2027-01-10', E('40,00'), 'pharmacie'), depense('c', '2027-01-11', E('30,00'), 'pharmacie')],
      remboursements: [{ id: 'double', date: '2027-01-16', montant: E('10,00'), depenseIds: ['a', 'c'] }],
    };
    const resultat = calculerB(f, faits);
    expect(bilanDu(resultat, JANVIER).incoherences.some((k) => k.code === 'K8')).toBe(true);
    expect(verifierInvariantsRemboursements(f, faits, resultat)).toEqual([]);
    const mal = copie(resultat);
    bilanDu(mal, JANVIER).resteLibre = E('300,00');
    expect(verifierInvariantsRemboursements(f, faits, mal).length).toBeGreaterThan(0);
  });

  it('un crédit de bon négatif, un usage perdu ou un bon sans crédit sont détectés', () => {
    const { b, resultat } = situation();
    const negatif = copie(resultat);
    negatif.credits[0]!.creditRestant = -1;
    expect(verifierInvariantsRemboursements(f, b, negatif).some((p) => p.includes('crédit du bon'))).toBe(true);
    const perdu = copie(resultat);
    const cadeau = perdu.credits.find((c) => c.bonId === 'cadeau')!;
    cadeau.utilise += E('1,00');
    expect(verifierInvariantsRemboursements(f, b, perdu).length).toBeGreaterThan(0);
    const manque = copie(resultat);
    manque.credits.pop();
    expect(verifierInvariantsRemboursements(f, b, manque).some((p) => p.includes('exactement un crédit'))).toBe(true);
  });

  it('du sûr ou du non confirmé apparu de nulle part (un remboursement « blanchit ») est détecté', () => {
    const { b, resultat } = situation();
    const sur = copie(resultat);
    const l = janvier(sur).budgets.lignes.find((x) => x.budgetId === 'courses')!;
    l.restant += E('10,00');
    l.restantSur += E('10,00');
    l.disponible += E('10,00');
    l.reellementDisponible += E('10,00');
    expect(verifierInvariantsRemboursements(f, b, sur).length).toBeGreaterThan(0);
    const nonConfirme = copie(resultat);
    const m = fevrier(nonConfirme).budgets.lignes.find((x) => x.budgetId === 'courses')!;
    m.restantNonConfirme += E('5,00');
    m.restant += E('5,00');
    expect(verifierInvariantsRemboursements(f, b, nonConfirme).some((p) => p.includes('non confirmé est apparu'))).toBe(true);
  });

  it('un budget négatif, une fiabilité « certain » ou une formule interdite (« en banque ») sont détectés', () => {
    const { b, resultat } = situation();
    const negatif = copie(resultat);
    janvier(negatif).budgets.lignes[0]!.restant = -1;
    expect(verifierInvariantsRemboursements(f, b, negatif).length).toBeGreaterThan(0);
    const certain = copie(resultat);
    (janvier(certain) as { fiabilite: string }).fiabilite = 'certain';
    expect(verifierInvariantsRemboursements(f, b, certain).some((p) => p.includes('certain'))).toBe(true);
    const banque = copie(resultat);
    banque.credits[0]!.libelle = 'argent en banque';
    expect(verifierInvariantsRemboursements(f, b, banque).some((p) => p.includes('formule interdite'))).toBe(true);
  });
});
