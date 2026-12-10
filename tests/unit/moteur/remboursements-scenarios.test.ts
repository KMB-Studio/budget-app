import { describe, expect, it } from 'vitest';
import { ErreurMoteur, ventilerArgentPaye, type FaitsBudgets, type FaitsMoteur } from '../../../src/engine/index';
import { avecRecus, E, recu } from './aides';
import { bilanDu, budgetsJeuDeDepart, calculerB, depense, faitsJeuDeDepart, ligneDe, ventilee } from './aides-budgets';
import { bon, remboursement, rembourse, verifierInvariantsRemboursements } from './aides-remboursements';

// TESTS AVANT PROGRAMMATION (méthode du propriétaire, 9 décembre 2026) : les chiffres attendus de ce fichier sont ceux des documents VALIDÉS
// (S-70 à S-76, S-212, S-220, S-221, CP-08 à CP-10 ; exemples de M12 et M13 calculés à la main, validés le 10 décembre 2026), jamais recopiés
// de la sortie du moteur. Jeu de départ : reste libre 322,32 € ; courses 500, vêtements 150, carburant 100, achats personnels 60, imprévus 100.

const JANVIER = '2027-01-01';
const FEVRIER = '2027-02-01';
const f: FaitsMoteur = faitsJeuDeDepart();
const budgets = budgetsJeuDeDepart();

function calcul(b: Partial<FaitsBudgets>, faits: FaitsMoteur = f) {
  const complet: FaitsBudgets = { budgets, ...b };
  const resultat = calculerB(faits, complet);
  expect(verifierInvariantsRemboursements(faits, complet, resultat)).toEqual([]);
  return resultat;
}

describe('2B-3 — remboursements d\'une dépense (R9.1 à R9.4, R9.10)', () => {
  it('S-70 — chaussures 80,00 € (vêtements) remboursées 80,00 € le même mois : dépensé net 0,00 €, reste libre 322,32 €', () => {
    const r = calcul({
      depenses: [depense('chaussures', '2027-01-10', E('80,00'), 'vetements')],
      remboursements: [rembourse('r1', '2027-01-20', E('80,00'), 'chaussures')],
    });
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
    expect(bilanDu(r, JANVIER).revenus).toBe(E('3 500,00'));
    const l = ligneDe(r, JANVIER, 'vetements');
    expect([l.depense, l.remboursements, l.coutNet, l.restant, l.depassement]).toEqual([E('80,00'), E('80,00'), 0, E('150,00'), 0]);
    expect(r.coutsNets).toEqual([expect.objectContaining({ depenseId: 'chaussures', montant: E('80,00'), totalRembourse: E('80,00'), coutNet: 0, aVerifier: false })]);
    expect(bilanDu(r, JANVIER).budgets.remboursements.rendusAuxBudgets).toBe(E('80,00'));
  });

  it('S-71 — le même remboursement reçu le mois suivant : + 80,00 € au reste libre de ce mois (402,32 €), revenus inchangés, la période d\'origine ne bouge pas, coût net 0,00 €', () => {
    const r = calcul({
      depenses: [depense('chaussures', '2027-01-10', E('80,00'), 'vetements')],
      remboursements: [rembourse('r1', '2027-02-05', E('80,00'), 'chaussures')],
    });
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
    expect(ligneDe(r, JANVIER, 'vetements').restant).toBe(E('70,00')); // la période d'origine n'est pas modifiée
    expect(ligneDe(r, JANVIER, 'vetements').remboursements).toBe(0);
    expect(bilanDu(r, FEVRIER).resteLibre).toBe(E('402,32'));
    expect(bilanDu(r, FEVRIER).revenus).toBe(E('3 500,00')); // jamais un revenu
    expect(bilanDu(r, FEVRIER).budgets.remboursements.depensesNegativesHorsBudget).toBe(E('80,00'));
    expect(ligneDe(r, FEVRIER, 'vetements').remboursements).toBe(0);
    expect(r.coutsNets[0]?.coutNet).toBe(0);
  });

  it('S-72 — une promotion (yaourts 4,00 € avec remise de 1,00 €) : dépense de 3,00 €, AUCUN remboursement', () => {
    const r = calcul({ depenses: [depense('yaourts', '2027-01-10', E('3,00'), 'courses')] });
    expect(ligneDe(r, JANVIER, 'courses').depense).toBe(E('3,00'));
    expect(bilanDu(r, JANVIER).budgets.remboursements.liste).toEqual([]);
    expect(r.coutsNets).toEqual([]);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
  });

  it('S-73 — pharmacie 40,00 € + mutuelle 25,00 € : coût net 15,00 €, reste libre 307,32 €, revenus inchangés', () => {
    const r = calcul({
      depenses: [depense('pharmacie', '2027-01-10', E('40,00'), 'pharmacie')],
      remboursements: [rembourse('mutuelle', '2027-01-18', E('25,00'), 'pharmacie')],
    });
    expect(r.coutsNets[0]).toEqual(expect.objectContaining({ montant: E('40,00'), totalRembourse: E('25,00'), coutNet: E('15,00') }));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('307,32'));
    expect(bilanDu(r, JANVIER).revenus).toBe(E('3 500,00'));
    expect(bilanDu(r, JANVIER).budgets.remboursements.deduitsDesDepensesHorsBudget).toBe(E('25,00'));
  });

  it('S-74 — un remboursement SANS dépense d\'origine : accepté, signalé, jamais un revenu, jamais « à vérifier »', () => {
    const r = calcul({ remboursements: [remboursement('r1', '2027-01-18', E('20,00'))] });
    const periode = bilanDu(r, JANVIER);
    expect(periode.budgets.remboursements.signalements).toEqual([expect.objectContaining({ code: 'sans-depense-d-origine', remboursementId: 'r1' })]);
    expect(periode.incoherences).toEqual([]);
    expect(periode.revenus).toBe(E('3 500,00'));
    expect(periode.budgets.remboursements.depensesNegativesHorsBudget).toBe(E('20,00'));
    expect(periode.resteLibre).toBe(E('342,32')); // une dépense négative hors budget (R9.3, comme S-220 c)
  });

  it('S-75 — un ami rembourse 20,00 € d\'un restaurant de 60,00 € : coût net 40,00 €', () => {
    const r = calcul({
      depenses: [depense('restaurant', '2027-01-12', E('60,00'), 'restaurant')],
      remboursements: [rembourse('ami', '2027-01-14', E('20,00'), 'restaurant')],
    });
    expect(r.coutsNets[0]?.coutNet).toBe(E('40,00'));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('282,32'));
  });

  it('S-76 — un remboursement supérieur à la dépense : avertissement A1, tout est compté, coût net négatif « à vérifier », le reste libre reste donné', () => {
    const r = calcul({
      depenses: [depense('pharmacie', '2027-01-10', E('40,00'), 'pharmacie')],
      remboursements: [rembourse('r1', '2027-01-18', E('55,00'), 'pharmacie')],
    });
    const periode = bilanDu(r, JANVIER);
    expect(periode.avertissements.filter((a) => a.code === 'A1')).toHaveLength(1);
    expect(r.coutsNets[0]).toEqual(expect.objectContaining({ coutNet: E('-15,00'), aVerifier: true }));
    expect(periode.resteLibre).toBe(E('337,32'));
    expect(periode.incoherences).toEqual([]);
  });
});

describe('2B-3 — S-221, plusieurs remboursements pour une même dépense (R9.10, K8)', () => {
  const pharmacie = depense('pharmacie', '2027-01-10', E('40,00'), 'pharmacie');
  const base = [rembourse('mutuelle', '2027-01-15', E('25,00'), 'pharmacie'), rembourse('ami', '2027-01-16', E('10,00'), 'pharmacie')];

  it('pharmacie 40,00 € + mutuelle 25,00 € + ami 10,00 € : coût net 5,00 €, reste libre 317,32 €, revenus inchangés', () => {
    const r = calcul({ depenses: [pharmacie], remboursements: base });
    expect(r.coutsNets[0]).toEqual(expect.objectContaining({ coutNet: E('5,00'), totalRembourse: E('35,00') }));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('317,32'));
    expect(bilanDu(r, JANVIER).revenus).toBe(E('3 500,00'));
  });

  it('(a) un troisième remboursement de 20,00 € : 55,00 € > 40,00 €, avertissement, tout est compté, coût net − 15,00 € « à vérifier », reste libre 337,32 €', () => {
    const r = calcul({ depenses: [pharmacie], remboursements: [...base, rembourse('encore', '2027-01-17', E('20,00'), 'pharmacie')] });
    expect(r.coutsNets[0]).toEqual(expect.objectContaining({ coutNet: E('-15,00'), aVerifier: true }));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('337,32'));
    expect(bilanDu(r, JANVIER).avertissements.some((a) => a.code === 'A1')).toBe(true);
  });

  it('(b) un remboursement rattaché à DEUX dépenses : K8, période « à vérifier », aucun reste libre, tout est compté une fois', () => {
    const autre = depense('autre', '2027-01-11', E('30,00'), 'pharmacie');
    const faits: Partial<FaitsBudgets> = { depenses: [pharmacie, autre], remboursements: [{ id: 'double', date: '2027-01-16', montant: E('10,00'), depenseIds: ['pharmacie', 'autre'] }] };
    const r = calculerB(f, { budgets, ...faits });
    expect(bilanDu(r, JANVIER).incoherences.some((k) => k.code === 'K8')).toBe(true);
    expect(bilanDu(r, JANVIER).resteLibre).toBeNull();
    expect(verifierInvariantsRemboursements(f, { budgets, ...faits }, r)).toEqual([]);
    expect(bilanDu(r, JANVIER).budgets.remboursements.total).toBe(E('10,00'));
  });

  it('(c) la pharmacie est supprimée (corbeille) : les remboursements RESTENT, signalés « dépense d\'origine non retrouvée », rien n\'est perdu ; la dépense revient si on l\'annule', () => {
    const r = calcul({ depenses: [{ ...pharmacie, supprimee: true }], remboursements: base });
    const periode = bilanDu(r, JANVIER);
    expect(periode.budgets.remboursements.signalements.map((s) => s.code)).toEqual(['depense-d-origine-non-retrouvee', 'depense-d-origine-non-retrouvee']);
    expect(periode.budgets.remboursements.total).toBe(E('35,00'));
    expect(periode.resteLibre).toBe(E('357,32'));
    const revenue = calcul({ depenses: [pharmacie], remboursements: base });
    expect(bilanDu(revenue, JANVIER).resteLibre).toBe(E('317,32'));
    expect(bilanDu(revenue, JANVIER).budgets.remboursements.signalements).toEqual([]);
  });
});

describe('2B-3 — S-220, un remboursement de charge : la régularisation d\'électricité (R9.9, M9)', () => {
  const payee = avecRecus(faitsJeuDeDepart(), [recu('edf', '2027-01-12', '2027-01-13', E('94,10'))]);
  const cle = 'edf@2027-01-12';

  it('(a) le même mois : la charge reste payée à 94,10 €, le coût net est 34,10 €, charges 2 011,78 €, reste libre 378,22 €, revenus inchangés', () => {
    const r = calcul({ remboursements: [remboursement('regul', '2027-01-25', E('60,00'), { echeanceCle: cle })] }, payee);
    const periode = bilanDu(r, JANVIER);
    expect(periode.budgets.remboursements.chargesNettes).toBe(E('2 011,78'));
    expect(periode.charges).toBe(E('2 071,78')); // le bilan garde la charge réellement payée
    expect(periode.resteLibre).toBe(E('378,22'));
    expect(periode.revenus).toBe(E('3 500,00'));
    expect(r.coutsNetsCharges).toEqual([expect.objectContaining({ echeanceCle: cle, montantCompte: E('94,10'), totalRembourse: E('60,00'), coutNet: E('34,10') })]);
  });

  it('(b) le mois suivant : le mois d\'origine reste à 318,22 €, le mois de réception reçoit une dépense négative hors budget (382,32 €), le coût net garde 34,10 €', () => {
    const r = calcul({ remboursements: [remboursement('regul', '2027-02-05', E('60,00'), { echeanceCle: cle })] }, payee);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('318,22'));
    expect(bilanDu(r, FEVRIER).resteLibre).toBe(E('382,32'));
    expect(bilanDu(r, FEVRIER).revenus).toBe(E('3 500,00'));
    expect(bilanDu(r, FEVRIER).budgets.remboursements.depensesNegativesHorsBudget).toBe(E('60,00'));
    expect(r.coutsNetsCharges[0]?.coutNet).toBe(E('34,10'));
  });

  it('(c) sans charge d\'origine : accepté, signalé « charge d\'origine non retrouvée », compté comme dépense négative hors budget', () => {
    const r = calcul({ remboursements: [remboursement('regul', '2027-01-25', E('60,00'), { echeanceCle: 'inconnue@2027-01-12' })] }, payee);
    expect(bilanDu(r, JANVIER).budgets.remboursements.signalements).toEqual([expect.objectContaining({ code: 'charge-d-origine-non-retrouvee' })]);
    expect(bilanDu(r, JANVIER).budgets.remboursements.depensesNegativesHorsBudget).toBe(E('60,00'));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('378,22'));
  });

  it('M9 — un remboursement de charge ne rouvre jamais la charge : même non déclarée « complète », le remboursement a son effet (+ 60,00 €)', () => {
    const incomplete = avecRecus(faitsJeuDeDepart(), [recu('edf', '2027-01-12', '2027-01-13', E('94,10'), { complete: false })]);
    const avant = calculerB(incomplete, { budgets });
    const apres = calcul({ remboursements: [remboursement('regul', '2027-01-25', E('60,00'), { echeanceCle: cle })] }, incomplete);
    expect(bilanDu(apres, JANVIER).resteLibre).toBe((bilanDu(avant, JANVIER).resteLibre ?? 0) + E('60,00'));
  });
});

describe('2B-3 — M12, un remboursement sur une dépense en plusieurs parts (ticket mixte, S-212)', () => {
  const lignes = [
    { categorie: 'courses', montant: E('65,00') },
    { categorie: 'achats personnels', montant: E('15,00') },
    { categorie: 'vetements', montant: E('12,50') },
  ];
  const ticket = ventilee(
    'ticket',
    '2027-01-12',
    [
      { id: 'ticket-courses', categorie: 'courses', montant: E('50,94') },
      { id: 'ticket-perso', categorie: 'achats personnels', montant: E('11,76') },
      { id: 'ticket-vet', categorie: 'vetements', montant: E('9,80') },
    ],
    { montant: E('92,50'), paiementsParBon: [{ bonId: 'cadeau', montant: E('20,00') }] },
  );
  const lebon = bon('cadeau', 'cadeau', E('20,00'));

  it('S-212 — ticket de 92,50 € payé 20,00 € par bon et 72,50 € par carte : UNE dépense de 72,50 €, ventilée 50,94 + 11,76 + 9,80 ; restants 449,06 / 48,24 / 140,20 ; reste libre 322,32 €', () => {
    expect(ventilerArgentPaye(lignes, E('20,00'))).toEqual([E('50,94'), E('11,76'), E('9,80')]);
    const r = calcul({ depenses: [ticket], bons: [lebon] });
    expect([ligneDe(r, JANVIER, 'courses').restant, ligneDe(r, JANVIER, 'achats-personnels').restant, ligneDe(r, JANVIER, 'vetements').restant]).toEqual([
      E('449,06'),
      E('48,24'),
      E('140,20'),
    ]);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
    expect(bilanDu(r, JANVIER).incoherences).toEqual([]);
    expect(r.credits).toEqual([expect.objectContaining({ bonId: 'cadeau', montant: E('20,00'), utilise: E('20,00'), creditRestant: 0 })]);
  });

  it('un remboursement de 10,00 € sur l\'ensemble : au prorata, au plus grand reste (7,03 + 1,62 + 1,35) ; parts nettes 43,91 / 10,14 / 8,45 = 62,50 €', () => {
    const r = calcul({ depenses: [ticket], bons: [lebon], remboursements: [rembourse('r1', '2027-01-20', E('10,00'), 'ticket')] });
    const repartition = bilanDu(r, JANVIER).budgets.remboursements.liste[0]?.repartition.map((p) => [p.reference, p.montant]);
    expect(repartition).toEqual([
      ['ticket-courses', E('7,03')],
      ['ticket-perso', E('1,62')],
      ['ticket-vet', E('1,35')],
    ]);
    expect([ligneDe(r, JANVIER, 'courses').coutNet, ligneDe(r, JANVIER, 'achats-personnels').coutNet, ligneDe(r, JANVIER, 'vetements').coutNet]).toEqual([
      E('43,91'),
      E('10,14'),
      E('8,45'),
    ]);
    expect(r.coutsNets[0]).toEqual(expect.objectContaining({ montant: E('72,50'), coutNet: E('62,50') }));
  });

  it('« pour cette part » (choix de l\'utilisateur) : 5,00 € rendus pour les vêtements seuls → 4,80 € ; courses et achats personnels ne bougent pas', () => {
    const r = calcul({ depenses: [ticket], bons: [lebon], remboursements: [rembourse('r1', '2027-01-20', E('5,00'), 'ticket', { partReference: 'ticket-vet' })] });
    expect(ligneDe(r, JANVIER, 'vetements').coutNet).toBe(E('4,80'));
    expect(ligneDe(r, JANVIER, 'courses').coutNet).toBe(E('50,94'));
    expect(ligneDe(r, JANVIER, 'achats-personnels').coutNet).toBe(E('11,76'));
  });

  it('un remboursement reçu une AUTRE période : une seule dépense négative hors budget, aucune ventilation, les budgets d\'origine ne bougent pas', () => {
    const r = calcul({ depenses: [ticket], bons: [lebon], remboursements: [rembourse('r1', '2027-02-04', E('10,00'), 'ticket')] });
    expect(ligneDe(r, JANVIER, 'courses').restant).toBe(E('449,06'));
    expect(bilanDu(r, FEVRIER).budgets.remboursements.liste[0]?.repartition).toEqual([expect.objectContaining({ montant: E('10,00'), traitement: 'depense-negative-hors-budget' })]);
    expect(bilanDu(r, FEVRIER).resteLibre).toBe(E('332,32'));
  });
});

describe('2B-3 — bons d\'achat et avoirs, moyens de paiement (R9.6, R9.11, M13, K11, CP-08, CP-09, CP-10)', () => {
  it('CP-08 — courses de 50,00 € payées 20,00 € par bon CADEAU et 30,00 € par carte : 30,00 € dans le budget courses, ni revenu ni dépense pour le bon, reste libre 322,32 €', () => {
    const r = calcul({
      depenses: [depense('courses1', '2027-01-10', E('30,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('20,00') }] })],
      bons: [bon('b', 'cadeau', E('20,00'))],
    });
    expect(ligneDe(r, JANVIER, 'courses').depense).toBe(E('30,00'));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
    expect(bilanDu(r, JANVIER).revenus).toBe(E('3 500,00'));
    expect(r.credits[0]?.creditRestant).toBe(0);
  });

  it('CP-08 — le même bon ACHETÉ 20,00 € : 20,00 + 30,00 = 50,00 € au total, comptés UNE seule fois (dépense à l\'achat hors budget, puis 30,00 € de courses) ; reste libre 302,32 €', () => {
    const r = calcul({
      depenses: [
        // Une catégorie est donnée à l'achat du bon : sans catégorie, 20,00 € ressemblerait à l'échéance « Téléphone » (19,99 €) et K14 (déjà validée) le proposerait au rapprochement.
        depense('achat-bon', '2027-01-03', E('20,00'), 'cadeaux'),
        depense('courses1', '2027-01-10', E('30,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('20,00') }] }),
      ],
      bons: [bon('b', 'achete', E('20,00'), '2027-01-03', { depenseAchatId: 'achat-bon' })],
    });
    const periode = bilanDu(r, JANVIER);
    expect(periode.budgets.depensesHorsBudget + periode.budgets.depensesDansLesBudgets).toBe(E('50,00'));
    expect(periode.resteLibre).toBe(E('302,32'));
    expect(r.signalementsDesBons).toEqual([]);
  });

  it('un bon « acheté » sans dépense d\'achat connue : signalé, jamais bloquant ; le moteur n\'invente aucune dépense', () => {
    const r = calcul({ bons: [bon('b', 'achete', E('20,00'), '2027-01-03', { depenseAchatId: 'introuvable' })] });
    expect(r.signalementsDesBons).toEqual([expect.objectContaining({ code: 'bon-achete-sans-depense-d-achat', bonId: 'b' })]);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
  });

  it('CP-09 — chaussures 80,00 € rendues contre un AVOIR de 80,00 € : aucun remboursement, dépense toujours 80,00 € ; pull de 120,00 € payé 80,00 € d\'avoir + 40,00 € par carte : dépense 40,00 € ; argent sorti 120,00 €', () => {
    const r = calcul({
      depenses: [
        depense('chaussures', '2027-01-10', E('80,00'), 'vetements'),
        depense('pull', '2027-01-20', E('40,00'), 'vetements', { montant: E('120,00'), paiementsParBon: [{ bonId: 'avoir', montant: E('80,00') }] }),
      ],
      bons: [bon('avoir', 'avoir-de-retour', E('80,00'), '2027-01-12', { depenseOrigineId: 'chaussures' })],
    });
    expect(ligneDe(r, JANVIER, 'vetements').depense).toBe(E('120,00')); // 80,00 + 40,00 : l'argent réellement sorti
    expect(ligneDe(r, JANVIER, 'vetements').remboursements).toBe(0);
    expect(bilanDu(r, JANVIER).budgets.remboursements.liste).toEqual([]);
    expect(r.coutsNets).toEqual([]);
    expect(r.credits[0]).toEqual(expect.objectContaining({ creditRestant: 0, utilise: E('80,00') }));
  });

  it('CP-10 — un jean de 60,00 € retourné et remboursé : coût net 0,00 € ; des yaourts en promotion ne sont jamais un remboursement', () => {
    const r = calcul({
      depenses: [depense('jean', '2027-01-10', E('60,00'), 'vetements'), depense('yaourts', '2027-01-11', E('3,00'), 'courses')],
      remboursements: [rembourse('retour', '2027-01-15', E('60,00'), 'jean')],
    });
    expect(r.coutsNets.map((c) => [c.depenseId, c.coutNet])).toEqual([['jean', 0]]);
  });

  it('un bon SUPÉRIEUR au total du ticket : argent payé 0,00 €, dépense de 0,00 €, le reliquat reste « crédit restant » (rien n\'est rendu, jamais un revenu)', () => {
    expect(ventilerArgentPaye([{ categorie: 'courses', montant: E('25,00') }], E('30,00'))).toEqual([0]);
    const r = calcul({
      depenses: [{ id: 'tout-en-bon', date: '2027-01-10', libelle: 'tout en bon', parts: [], montant: E('25,00'), paiementsParBon: [{ bonId: 'b', montant: E('25,00') }] }],
      bons: [bon('b', 'avoir-de-retour', E('30,00'))],
    });
    expect(r.credits[0]).toEqual(expect.objectContaining({ utilise: E('25,00'), creditRestant: E('5,00') }));
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
    expect(bilanDu(r, JANVIER).revenus).toBe(E('3 500,00'));
    expect(bilanDu(r, JANVIER).incoherences).toEqual([]);
  });

  it('K2 avec un bon : les parts doivent faire le total du ticket MOINS les bons (50,00 − 20,00 = 30,00 €), sinon la période est « à vérifier »', () => {
    const juste = depense('a', '2027-01-10', E('30,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('20,00') }] });
    const faux = depense('a', '2027-01-10', E('50,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('20,00') }] });
    expect(bilanDu(calcul({ depenses: [juste], bons: [bon('b', 'cadeau', E('20,00'))] }), JANVIER).incoherences).toEqual([]);
    const r = calculerB(f, { budgets, depenses: [faux], bons: [bon('b', 'cadeau', E('20,00'))] });
    expect(bilanDu(r, JANVIER).incoherences.some((k) => k.code === 'K2')).toBe(true);
    expect(bilanDu(r, JANVIER).resteLibre).toBeNull();
  });

  it('K11 (a) — des bons supérieurs au TOTAL du ticket : « à vérifier », aucun reste libre', () => {
    const faits: FaitsBudgets = {
      budgets,
      depenses: [{ id: 'a', date: '2027-01-10', libelle: 'a', parts: [], montant: E('20,00'), paiementsParBon: [{ bonId: 'b', montant: E('25,00') }] }],
      bons: [bon('b', 'cadeau', E('50,00'))],
    };
    const r = calculerB(f, faits);
    expect(bilanDu(r, JANVIER).incoherences.map((k) => k.code)).toContain('K11');
    expect(bilanDu(r, JANVIER).resteLibre).toBeNull();
    expect(verifierInvariantsRemboursements(f, faits, r)).toEqual([]);
  });

  it('K11 (b) — des usages SUPÉRIEURS au montant du bon (15,00 + 15,00 > 20,00) : « à vérifier » ; le crédit n\'est jamais négatif', () => {
    const faits: FaitsBudgets = {
      budgets,
      depenses: [
        depense('a', '2027-01-10', E('35,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('15,00') }] }),
        depense('c', '2027-01-20', E('35,00'), 'courses', { montant: E('50,00'), paiementsParBon: [{ bonId: 'b', montant: E('15,00') }] }),
      ],
      bons: [bon('b', 'cadeau', E('20,00'))],
    };
    const r = calculerB(f, faits);
    expect(bilanDu(r, JANVIER).incoherences.map((k) => k.code)).toContain('K11');
    expect(bilanDu(r, JANVIER).resteLibre).toBeNull();
    expect(r.credits[0]).toEqual(expect.objectContaining({ utilise: E('30,00'), creditRestant: 0 }));
    expect(verifierInvariantsRemboursements(f, faits, r)).toEqual([]);
  });

  it('un bon supprimé (corbeille) n\'existe pas : ni crédit, ni usage possible', () => {
    const r = calcul({ bons: [bon('b', 'cadeau', E('20,00'), '2027-01-02', { supprime: true })] });
    expect(r.credits).toEqual([]);
  });
});

describe('2B-3 — des faits mal formés sont refusés avec un message (jamais un calcul faux)', () => {
  const essai = (b: Partial<FaitsBudgets>): unknown => () => calculerB(f, { budgets, ...b });
  it('montant nul ou négatif, doublon d\'identifiant, part inconnue, double lien, bon inconnu', () => {
    expect(essai({ remboursements: [remboursement('r', '2027-01-10', 0)] })).toThrow(ErreurMoteur);
    expect(essai({ remboursements: [remboursement('r', '2027-01-10', -500)] })).toThrow(ErreurMoteur);
    expect(essai({ remboursements: [remboursement('r', '2027-01-10', 100), remboursement('r', '2027-01-11', 100)] })).toThrow(ErreurMoteur);
    expect(essai({ remboursements: [remboursement('r', '2027-13-45', 100)] })).toThrow(ErreurMoteur);
    expect(essai({ depenses: [depense('d', '2027-01-10', 4000, 'courses')], remboursements: [rembourse('r', '2027-01-11', 100, 'd', { partReference: 'autre-part' })] })).toThrow(ErreurMoteur);
    expect(essai({ remboursements: [remboursement('r', '2027-01-11', 100, { depenseIds: ['d'], echeanceCle: 'edf@2027-01-12' })] })).toThrow(ErreurMoteur);
    expect(essai({ depenses: [depense('d', '2027-01-10', 4000, 'courses', { montant: 5000, paiementsParBon: [{ bonId: 'inconnu', montant: 1000 }] })] })).toThrow(ErreurMoteur);
    expect(essai({ bons: [bon('b', 'cadeau', 0)] })).toThrow(ErreurMoteur);
    expect(essai({ bons: [bon('b', 'cadeau', 100), bon('b', 'cadeau', 100)] })).toThrow(ErreurMoteur);
  });
});
