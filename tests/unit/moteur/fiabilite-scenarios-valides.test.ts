import { describe, expect, it } from 'vitest';
import type { FaitsBudgets, FaitsMoteur, RegleRecurrente } from '../../../src/engine/index';
import { E, faits, jeuCouple, mensuelle, recu } from './aides';
import {
  FIN,
  MOIS,
  avecRecus,
  budget,
  calculerF,
  confirmer,
  depense,
  inconnu,
  jeuConfirme,
  jeuSimple,
  montantDuMois,
  mois,
  reglesAvec,
} from './aides-fiabilite';

// LOT 2C-2 — SCÉNARIOS DÉJÀ VALIDÉS REJOUÉS (groupe G1) ET SCÉNARIOS NOUVEAUX S-236 À S-239 ET S-261 (groupe G2).
// Tests écrits AVANT le code (méthode du 9 décembre 2026). Les chiffres viennent de `docs/scenarios-etape-2.md` (S-100 à S-103, S-204, S-205, S-211),
// de `docs/temps-2c-scenarios.md` (S-236 à S-239, S-261) et de `docs/regles-financieres-v2-1.md` (R19.5 à R19.7), JAMAIS de la sortie du moteur.
// S-104, S-105 et S-106 ne sont PAS ici : décision D-C28 = A (S-104 et S-105 au lot 2C-5, S-106 à l'étape des tickets).

const CATEGORIES_COMPLETES = { revenus: 'complete', charges: 'complete', epargne: 'complete', budgets: 'complete' } as const;

describe('G1 — S-100 à S-102 : un montant inconnu, estimé, payé', () => {
  it('S-100 : EDF inconnu, toutes les autres catégories complètes, aucun montant estimé → « au plus 412,32 € », il manque EDF, jamais « 0 € » ni « disponible »', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32'), niveau: 'insuffisant', sens: 'bas' });
    expect(p.fiabiliteDetaillee.sens).toBe('bas');
    expect(p.resteLibre).toBeNull(); // aucun reste libre unique : la borne n'est PAS un montant
    expect(p.manques.map((m) => m.libelle)).toEqual(['EDF']);
    expect(p.fiabiliteDetaillee.propre.valeur).not.toBe(0);
  });

  it('S-101 : EDF estimé à 90,00 € → 322,32 €, « estimé », fiabilité probable (jamais certaine)', () => {
    const edfEstime: RegleRecurrente = { ...mensuelle('edf', 'charge', 'EDF', E('90,00'), 12, { precision: 'approximatif' }), categorie: 'energie' };
    const f = faits({ regles: reglesAvec([edfEstime]) });
    const p = mois(calculerF(f, { budgets: jeuSimple().b.budgets }, {}, 1, { niveauCertain: true }), 1);
    expect(p.estimes).toEqual(['edf@2027-01-12']);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32'), niveau: 'probable' });
  });

  it('S-102 : EDF payé 94,10 € → 318,22 €', () => {
    const { f, b } = jeuSimple();
    const f2 = avecRecus(f, [recu('edf', '2027-01-12', '2027-01-12', E('94,10'))]);
    const p = mois(calculerF(f2, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('318,22'), niveau: 'probable' });
  });

  it('S-211 (e) : EDF inconnu, dépenses NON confirmées → « au plus 412,32 € » reste valable (une dépense oubliée ne peut que baisser le reste libre)', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.budgets.etatDepenses).toBe('non-confirmees');
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32') });
  });
});

/** Le couple de S-103 : Alice 1 900,00 le 26, Bob inconnu, charges 1 950,00, budgets 700,00, épargne 150,00 (tout est déclaré complet). */
function couple(variante: { bob: 'inconnu' | 'exact'; alice: 'recue' | 'estimee' | 'exacte' }): { f: FaitsMoteur; b: FaitsBudgets } {
  const base = jeuCouple().regles.map((r): RegleRecurrente => {
    if (r.id === 'bob' && variante.bob === 'inconnu') {
      return { ...r, versions: r.versions.map((v) => ({ ...v, montant: null })) };
    }
    if (r.id === 'alice' && variante.alice === 'exacte') {
      return { ...r, versions: r.versions.map((v) => ({ ...v, montant: E('1 874,50'), precision: 'exact' as const })) };
    }
    return r;
  });
  const f = faits({ regles: base });
  const avecAlice = variante.alice === 'recue' ? avecRecus(f, [recu('alice', '2027-01-26', '2027-01-26', E('1 874,50'))]) : f;
  return { f: avecAlice, b: { budgets: [budget('commun', E('700,00'), ['courses'])] } };
}

describe('G1 — S-103 et S-211 (f, g, h) : le couple dont Bob est inconnu', () => {
  it('S-211 (g) / S-103 : dépenses À JOUR → « au moins − 925,50 € » (1 874,50 − 2 800,00), il manque le salaire de Bob', () => {
    const { f, b } = couple({ bob: 'inconnu', alice: 'recue' });
    const p = mois(calculerF(f, { ...b, confirmations: [confirmer(1)] }, {}, 1), 1);
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(true);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: -E('925,50'), niveau: 'insuffisant', sens: 'haut' });
    expect(p.manques.map((m) => m.libelle)).toEqual(['Salaire de Bob']);
  });

  it('S-211 (f) : dépenses NON confirmées → CALCUL PARTIEL (un revenu manquant va vers le haut, une dépense oubliée vers le bas) ; faits connus, rien n\'est perdu', () => {
    const { f, b } = couple({ bob: 'inconnu', alice: 'recue' });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant' });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('depenses-non-a-jour');
    expect(p.fiabiliteDetaillee.faitsConnus).toMatchObject({
      revenus: E('1 874,50'),
      charges: E('1 950,00'),
      budgetsReserves: E('700,00'),
      epargnePrevue: E('150,00'),
    });
  });

  it('S-211 (h) : période qui N\'A PAS COMMENCÉ (aucune dépense possible encore) → « au moins − 925,50 € » même sans confirmation', () => {
    const { f, b } = couple({ bob: 'inconnu', alice: 'exacte' });
    const p = mois(calculerF(f, b, {}, 1, { aujourdhui: '2026-12-20' }), 1);
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(true); // condition (e) sans objet : considérée remplie
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: -E('925,50') });
  });

  it('S-103 : si Alice était encore ESTIMÉE à 1 900,00 €, un montant estimé ne justifie aucune borne → calcul partiel (R19.5, condition c), même à jour', () => {
    const { f, b } = couple({ bob: 'inconnu', alice: 'estimee' });
    const p = mois(calculerF(f, { ...b, confirmations: [confirmer(1)] }, {}, 1), 1);
    expect(p.estimes).toContain('alice@2027-01-26');
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('montant-estime');
  });
});

/** Le démarrage minimal de S-204 : un revenu de 800,00 € (le 5), le reste « je ne sais pas » ou « plus tard ». */
function demarrageMinimal(completude: NonNullable<FaitsMoteur['completude']>, supplement: Partial<FaitsMoteur> = {}, b: FaitsBudgets = { budgets: [] }) {
  const f = faits({ regles: [mensuelle('revenu', 'revenu', 'Revenu', E('800,00'), 5)], completude, ...supplement });
  return { f, b };
}

describe('G1 — S-204 : démarrage minimal (aucun montant trompeur)', () => {
  it('(a) revenu de 800,00 € déclaré « c\'est tout », charges « je ne sais pas », budgets et épargne « plus tard » → « au plus 800,00 € », jamais « 800,00 € disponibles », fiabilité insuffisante', () => {
    const { f, b } = demarrageMinimal({ revenus: 'complete', charges: 'je-ne-sais-pas', budgets: 'plus-tard', epargne: 'plus-tard' });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('800,00'), niveau: 'insuffisant', sens: 'bas' });
    expect(p.categoriesACompleter).toEqual(['charges', 'epargne', 'budgets']);
    expect(p.resteLibre).toBeNull();
  });

  it('(b) la liste des revenus n\'est PAS déclarée complète → CALCUL PARTIEL (un revenu en plus ET des charges en moins : sens opposés), aucune borne ; revenus connus 800,00 €', () => {
    const { f, b } = demarrageMinimal({ revenus: 'plus-tard', charges: 'je-ne-sais-pas', budgets: 'plus-tard', epargne: 'plus-tard' });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('sens-opposes');
    expect(p.fiabiliteDetaillee.faitsConnus.revenus).toBe(E('800,00'));
  });

  it('(c) seulement un premier achat de 12,50 € : aucun reste libre, « dépenses de la période : 12,50 € » (un fait est montré même quand le reste libre ne l\'est pas)', () => {
    const f = faits({ regles: [], completude: {} });
    const p = mois(calculerF(f, { budgets: [], depenses: [depense('achat', '2027-01-10', E('12,50'), 'divers')] }, {}, 1), 1);
    expect(p.resteLibre).toBeNull();
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.faitsConnus.depenses).toBe(E('12,50'));
  });

  it('(d1) plus tard, 500,00 € de charges déclarées « c\'est tout » (budgets et épargne : « plus tard ») → « au plus 300,00 € »', () => {
    const { f, b } = demarrageMinimal(
      { revenus: 'complete', charges: 'complete', budgets: 'plus-tard', epargne: 'plus-tard' },
      { regles: [mensuelle('revenu', 'revenu', 'Revenu', E('800,00'), 5), mensuelle('charges', 'charge', 'Charges', E('500,00'), 10)] },
    );
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('300,00') });
  });

  const regles800et500 = [mensuelle('revenu', 'revenu', 'Revenu', E('800,00'), 5), mensuelle('charges', 'charge', 'Charges', E('500,00'), 10)];

  it('(d2) « aucun budget » et « aucune épargne » → « 300,00 € », fiabilité PROBABLE (revenu attendu, pas encore reçu)', () => {
    const { f, b } = demarrageMinimal(CATEGORIES_COMPLETES, { regles: regles800et500 });
    const p = mois(calculerF(f, b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('300,00'), niveau: 'probable' });
  });

  it('(d3) revenu confirmé reçu, charges payées ET « j\'ai noté toutes mes dépenses » (il n\'y en a aucune) → 300,00 €, fiabilité CERTAINE ; sans ce dernier geste : probable', () => {
    const base = demarrageMinimal(CATEGORIES_COMPLETES, { regles: regles800et500 });
    const f = avecRecus(base.f, [recu('revenu', '2027-01-05', '2027-01-05', E('800,00')), recu('charges', '2027-01-10', '2027-01-10', E('500,00'))]);
    const avec = mois(calculerF(f, { budgets: [], confirmations: [confirmer(1)] }, {}, 1, { niveauCertain: true }), 1);
    expect(avec.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('300,00'), niveau: 'certain' });
    const sans = mois(calculerF(f, { budgets: [] }, {}, 1, { niveauCertain: true }), 1);
    expect(sans.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('300,00'), niveau: 'probable' });
  });
});

/** S-205 : salaire 1 200,00 ; charges 900,00 ; budgets 100,00 ; aucune épargne ; un second revenu « je préfère ne pas répondre » (montant inconnu). */
function secondRevenu(supplementRegles: RegleRecurrente[] = [], b: Partial<FaitsBudgets> = {}) {
  const regles = [
    mensuelle('salaire', 'revenu', 'Salaire', E('1 200,00'), 25),
    { ...mensuelle('charges', 'charge', 'Charges', E('900,00'), 5), categorie: 'logement' },
    mensuelle('second', 'revenu', 'Second revenu', 0, 15, { montantInconnu: true }),
    ...supplementRegles,
  ];
  return { f: faits({ regles }), b: { budgets: [budget('b', E('100,00'), ['courses'])], ...b } as FaitsBudgets };
}

describe('G1 — S-205 : « je préfère ne pas répondre » (inconnu ≠ zéro)', () => {
  it('(a) « au moins 200,00 € » (1 200 − 900 − 100), il manque le second revenu, JAMAIS zéro, fiabilité insuffisante — condition (e) : dépenses à jour', () => {
    const { f, b } = secondRevenu([], { confirmations: [confirmer(1)] });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: E('200,00'), niveau: 'insuffisant', sens: 'haut' });
    expect(p.manques.map((m) => m.libelle)).toEqual(['Second revenu']);
  });

  it('(a, variante) dépenses NON confirmées → calcul partiel (une dépense oubliée irait dans le sens opposé à un revenu manquant)', () => {
    const { f, b } = secondRevenu();
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('depenses-non-a-jour');
  });

  it('(a, variante) période qui n\'a pas commencé → « au moins 200,00 € » (aucune dépense possible encore)', () => {
    const { f, b } = secondRevenu();
    const p = mois(calculerF(f, b, {}, 1, { aujourdhui: '2026-12-20' }), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: E('200,00') });
  });

  it('(b) une charge EDF au montant « je ne sais pas » en plus → CALCUL PARTIEL (sens opposés), aucune borne ; faits connus : revenus 1 200,00, charges 900,00, budgets 100,00', () => {
    const edf = { ...mensuelle('edf', 'charge', 'EDF', 0, 12, { montantInconnu: true }), categorie: 'energie' };
    const { f, b } = secondRevenu([edf], { confirmations: [confirmer(1)] });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('sens-opposes');
    expect(p.fiabiliteDetaillee.faitsConnus).toMatchObject({ revenus: E('1 200,00'), charges: E('900,00'), budgetsReserves: E('100,00') });
  });

  it('(c) le second revenu est renseigné (350,00 €, exact) → 550,00 € (1 200 + 350 − 900 − 100), fiabilité probable', () => {
    const regles = [
      mensuelle('salaire', 'revenu', 'Salaire', E('1 200,00'), 25),
      { ...mensuelle('charges', 'charge', 'Charges', E('900,00'), 5), categorie: 'logement' },
      mensuelle('second', 'revenu', 'Second revenu', E('350,00'), 15),
    ];
    const p = mois(calculerF(faits({ regles }), { budgets: [budget('b', E('100,00'), ['courses'])] }, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('550,00'), niveau: 'probable' });
  });
});

describe('G1 — S-211 (a, b, c) : le geste « j\'ai noté toutes mes dépenses » et la confirmation qui tombe', () => {
  it('(a) période terminée, tout reçu et payé, dépenses NON confirmées → 322,32 €, PROBABLE, « d\'après vos dépenses saisies », jamais « certain »', () => {
    const { f, b } = jeuConfirme([1], []);
    const p = mois(calculerF(f, b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32'), niveau: 'probable' });
  });

  it('(b) le geste « jusqu\'au 31 janvier » (dernier jour de la période) → 322,32 €, CERTAIN avec le niveau activé ; sans l\'option : toujours probable (D-C25)', () => {
    const { f, b } = jeuConfirme([1]);
    expect(mois(calculerF(f, b, {}, 1, { niveauCertain: true }), 1).fiabiliteDetaillee.propre).toMatchObject({ valeur: E('322,32'), niveau: 'certain' });
    expect(mois(calculerF(f, b, {}, 1), 1).fiabiliteDetaillee.propre).toMatchObject({ valeur: E('322,32'), niveau: 'probable' });
  });

  it('(c) une dépense de 25,00 € hors budget saisie ensuite : la confirmation TOMBE → 297,32 €, probable ; tu confirmes de nouveau → certain', () => {
    const { f, b } = jeuConfirme([1]);
    const depenseTardive = depense('achat-oublie', '2027-01-15', E('25,00'), 'divers', { modifieeLe: '2027-02-02T10:00:00Z' });
    const apres = { ...b, depenses: [depenseTardive] };
    const tombee = mois(calculerF(f, apres, {}, 1, { niveauCertain: true }), 1);
    expect(tombee.fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(tombee.fiabiliteDetaillee.propre).toMatchObject({ valeur: E('297,32'), niveau: 'probable' });
    const reconfirmee = { ...apres, confirmations: [...(b.confirmations ?? []), confirmer(1, FIN(1), '2027-02-03T09:00:00Z', 'conf-2')] };
    expect(mois(calculerF(f, reconfirmee, {}, 1, { niveauCertain: true }), 1).fiabiliteDetaillee.propre).toMatchObject({ valeur: E('297,32'), niveau: 'certain' });
  });
});

describe('G2 — S-236 : « au plus » à travers le report', () => {
  it('EDF inconnu au mois 1 → mois 1 « au plus 412,32 € », mois 2 (complet, propre 322,32 €) « au plus 734,64 € » ; EDF saisi à 90,00 € → 322,32 € puis 644,64 € (rien n\'est perdu)', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const res = calculerF(f, b, {}, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32') });
    expect(mois(res, 2).fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32') });
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'au-plus', valeur: E('734,64'), niveau: 'insuffisant' });
    expect(mois(res, 2).report.total).toBeNull(); // le report seul ne donne jamais un montant qui n'est pas justifié
    const complete = calculerF({ ...f, statuts: [montantDuMois('edf', 1, E('90,00'))] }, b, {}, 2);
    expect(mois(complete, 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32') });
    expect(mois(complete, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', valeur: E('644,64') });
    expect(mois(complete, 2).report.total).toBe(E('644,64'));
  });
});

describe('G2 — S-237 : sens opposés → calcul partiel qui se propage', () => {
  it('mois 1 : un revenu ET une charge inconnus → calcul partiel, aucune borne ; mois 2 : propre 322,32 €, report INCONNU, aucun total, aucune borne (jamais le report compté pour zéro)', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('salaire', 1), inconnu('edf', 1)] });
    const res = calculerF(f, b, {}, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(mois(res, 2).fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32') });
    expect(mois(res, 2).report.connu).toBe(false);
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant' });
    expect(mois(res, 2).fiabiliteDetaillee.total.raisons).toContain('sens-opposes');
  });
});

describe('G2 — S-238 : « certain » à travers le report', () => {
  it('mois 1 certain (tout confirmé, quatre catégories complètes, dépenses à jour) : report SÛR 322,32 € ; mois 2 certain lui aussi : principal 644,64 €, fiabilité « certain »', () => {
    const { f, b, r } = jeuConfirme([1, 2]);
    const res = calculerF(f, b, r, 2, { niveauCertain: true });
    expect(mois(res, 1).fiabiliteDetaillee.propre.niveau).toBe('certain');
    expect(mois(res, 1).report.sortant).toEqual([{ origine: MOIS(1), montant: E('322,32'), statut: 'sur' }]);
    const m2 = mois(res, 2);
    expect(m2.report).toMatchObject({ principal: E('644,64'), nonConfirme: 0, aVerifier: 0, total: E('644,64') });
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', valeur: E('644,64'), niveau: 'certain' });
  });

  it('variante : mois 1 SANS dépenses à jour → principal 322,32 € + non confirmé 322,32 €, fiabilité « probable » au mieux (jamais « certain » tant qu\'une part non confirmée est portée)', () => {
    const { f, b, r } = jeuConfirme([1, 2], [2]);
    const m2 = mois(calculerF(f, b, r, 2, { niveauCertain: true }), 2);
    expect(m2.fiabiliteDetaillee.propre.niveau).toBe('certain'); // ses propres faits sont certains…
    expect(m2.report).toMatchObject({ principal: E('322,32'), nonConfirme: E('322,32'), total: E('644,64') });
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', valeur: E('644,64'), niveau: 'probable' }); // …mais le total porte une part non confirmée
  });
});

describe('G2 — S-239 : la déclaration qui débloque, puis la complétion', () => {
  const declare300 = { declarations: [{ id: 'd1', periodeDebut: MOIS(1), montant: E('300,00'), ajustement: null, motif: null, faiteLe: '2027-03-01T10:00:00Z' }] };

  it('mois 1 en calcul partiel : « il me reste 300,00 € » → AUCUN écart, AUCUN ajustement ; mois 2 : 622,32 €, sans borne ni inconnu ; mois 1 reste en calcul partiel', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('salaire', 1), inconnu('edf', 1)] });
    const res = calculerF(f, b, declare300, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre.etat).toBe('partiel');
    expect(mois(res, 1).report.ajustements).toEqual([]);
    expect(mois(res, 1).report.ecart).toBeNull();
    expect(mois(res, 2).report).toMatchObject({ principal: E('622,32'), total: E('622,32') });
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', valeur: E('622,32') });
  });

  it('plus tard, les montants manquants sont saisis : mois 1 calculé 322,32 € ; le déclaré reste ; écart − 22,32 € signalé, 22,32 € À VÉRIFIER à part, total 644,64 € ; « certain » ne masque jamais l\'écart', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const res = calculerF(f, b, declare300, 2, { niveauCertain: true });
    const m1 = mois(res, 1);
    const m2 = mois(res, 2);
    expect(m1.report.ecart).toMatchObject({ confirme: E('300,00'), soutenu: E('322,32'), ecart: -E('22,32'), sens: 'faits-plus-haut' });
    expect(m2.report).toMatchObject({ principal: E('622,32'), aVerifier: E('22,32'), total: E('644,64'), ecartNonResolu: true });
    expect(m2.fiabiliteDetaillee.total.valeur).toBe(E('644,64'));
    expect(m2.fiabiliteDetaillee.total.niveau).not.toBe('certain');
  });
});

describe('G2 — S-261 : une borne « au plus » négative est un déficit certain', () => {
  const fixes: RegleRecurrente = {
    id: 'fixes',
    nature: 'charge',
    libelle: 'Charges fixes',
    categorie: 'logement',
    versions: [
      { dateEffet: '2020-01-01', montant: E('2 900,00'), precision: 'exact', frequence: { type: 'mensuelle', ancrage: '2020-01-10' } },
      { dateEffet: '2027-02-01', montant: E('1 977,68'), precision: 'exact', frequence: { type: 'mensuelle', ancrage: '2020-01-10' } },
    ],
  };
  const regles = reglesAvec([fixes], ['loyer', 'credit-voiture', 'mutuelle', 'assurance-auto', 'internet', 'telephone', 'cantine']);

  it('mois 1 : revenus 3 500, charges connues 2 900, budgets 910, épargne 200, EDF inconnu → « au plus − 510,00 € » : DÉFICIT CERTAIN, jamais « inconnu » ; mois 2 : « au plus − 187,68 € »', () => {
    const f = faits({ regles, statuts: [inconnu('edf', 1)] });
    const res = calculerF(f, { budgets: jeuSimple().b.budgets }, {}, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: -E('510,00'), deficitCertain: true });
    expect(mois(res, 2).fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32') });
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'au-plus', valeur: -E('187,68'), deficitCertain: true });
  });

  it('EDF saisi à 90,00 € → mois 1 − 600,00 €, mois 2 − 277,68 € (rien n\'est perdu), le déficit reste dans le montant principal', () => {
    const f = faits({ regles, statuts: [montantDuMois('edf', 1, E('90,00'))] });
    const res = calculerF(f, { budgets: jeuSimple().b.budgets }, {}, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: -E('600,00'), deficitCertain: false });
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', valeur: -E('277,68') });
    expect(mois(res, 2).report).toMatchObject({ principal: -E('277,68'), nonConfirme: 0, total: -E('277,68') });
  });
});

describe('G1 — rien de ce lot n\'invente un résultat : les scénarios sans manque ne reçoivent jamais de borne', () => {
  it('un mois complet (jeu de départ) : exact 322,32 €, aucune borne, aucun calcul partiel, sens « aucun »', () => {
    const { f, b } = jeuSimple();
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32'), sens: 'aucun', deficitCertain: false, raisons: [] });
    expect(p.fiabiliteDetaillee.sens).toBe('aucun');
  });
});
