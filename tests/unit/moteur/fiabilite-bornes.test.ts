import { describe, expect, it } from 'vitest';
import type { FaitsMoteur } from '../../../src/engine/index';
import { E, faits, mensuelle } from './aides';
import { declaration } from './aides-report';
import {
  FIN,
  MOIS,
  avecRecus,
  calculerF,
  cleEcheance,
  confirmer,
  depense,
  faitsJeuDeDepart,
  inconnu,
  inconnuLe,
  jeuSimple,
  mois,
  montantDuMois,
  recu,
  reglesAvec,
} from './aides-fiabilite';

// LOT 2C-2 — LES CONDITIONS DES BORNES (groupe G4, R19.5 à R19.7) ET LEUR PROPAGATION PAR LE REPORT (groupe G5, R-C5). Tests écrits AVANT le code.
// « Au plus X » exige QUATRE conditions : (a) tous les manques vont vers le bas ; (b) la catégorie « revenus » est complète ; (c) aucun montant
// estimé n'entre dans le calcul ; (d) chaque manque est un montant qui ne peut pas être négatif.
// « Au moins X » exige les mêmes en sens inverse (tous les manques vers le haut ; charges, épargne prévue et budgets complets ; aucun montant
// estimé) ET une CINQUIÈME : (e) dépenses à jour à la date du calcul, ou période qui n'a pas commencé.
// Sinon : CALCUL PARTIEL. Jamais « 0 € » pour un manque, jamais « disponible » pour une borne.

const secondRevenu = (montantConnu = false) => ({ ...mensuelle('second', 'revenu', 'Second revenu', E('350,00'), 15, montantConnu ? {} : { montantInconnu: true }) });
const internetEstime = { ...mensuelle('internet', 'charge', 'Internet', E('39,99'), 20, { precision: 'approximatif' }), categorie: 'internet' };

/** Les règles du jeu de départ plus un second revenu (350,00 €) : le mois complet vaut 672,32 € ; sans le second revenu, 322,32 €. */
const avecSecondRevenu = (montantConnu: boolean): FaitsMoteur => faits({ regles: reglesAvec([secondRevenu(montantConnu)]) });

describe('G4 — « au plus » : les quatre conditions, une à une', () => {
  it('(a) un revenu manque AUSSI (sens opposés) → calcul partiel, jamais une borne', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1), inconnu('salaire', 1)] });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('sens-opposes');
  });

  it('(b) la liste des revenus n\'est PAS déclarée complète → calcul partiel (un revenu en plus irait dans le sens opposé)', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)], completude: { revenus: 'plus-tard', charges: 'complete', budgets: 'complete', epargne: 'complete' } });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('revenus-non-complets');
  });

  it('(c) un montant ESTIMÉ entre dans le calcul → calcul partiel, même si tous les manques vont vers le bas', () => {
    const f = faits({ regles: reglesAvec([internetEstime]), statuts: [inconnu('edf', 1)] });
    const p = mois(calculerF(f, jeuSimple().b, {}, 1), 1);
    expect(p.estimes).toEqual(['internet@2027-01-20']);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('montant-estime');
  });

  it('(d) un manque ne peut jamais être négatif : le moteur REFUSE un montant négatif (il ne peut donc pas y avoir de manque négatif), il n\'invente rien', () => {
    const negatif = mensuelle('edf', 'charge', 'EDF', -E('90,00'), 12);
    expect(() => calculerF(faits({ regles: reglesAvec([negatif]) }), jeuSimple().b, {}, 1)).toThrow(/négatif/);
  });

  it('plusieurs manques tous vers le bas (EDF inconnu ET la liste des charges « à compléter ») → « au plus » reste valable, même valeur', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)], completude: { revenus: 'complete', charges: 'a-completer', budgets: 'complete', epargne: 'complete' } });
    expect(mois(calculerF(f, b, {}, 1), 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32'), sens: 'bas' });
  });

  it('les budgets « à compléter » sont un manque vers le BAS : « au plus 322,32 € » (tout ce qui est connu est compté, rien d\'autre)', () => {
    const { f, b } = jeuSimple({ completude: { revenus: 'complete', charges: 'complete', budgets: 'plus-tard', epargne: 'complete' } });
    expect(mois(calculerF(f, b, {}, 1), 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('322,32'), sens: 'bas' });
  });

  it('« au plus » reste valable que les dépenses soient à jour ou non', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const aJour = mois(calculerF(f, { ...b, confirmations: [confirmer(1)] }, {}, 1), 1);
    expect(aJour.fiabiliteDetaillee.depensesAJour).toBe(true);
    expect(aJour.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32') });
  });
});

describe('G4 — « au moins » : les cinq conditions, une à une', () => {
  const unRevenuManque = (statuts: FaitsMoteur['statuts'] = [], supplement: Partial<FaitsMoteur> = {}): FaitsMoteur =>
    ({ ...avecSecondRevenu(false), statuts, ...supplement });
  const aJour = { budgets: jeuSimple().b.budgets, confirmations: [confirmer(1)] };

  it('tous les manques vers le haut + charges, épargne et budgets complets + rien d\'estimé + dépenses à jour → « au moins 322,32 € » (le second revenu compte pour zéro DANS CE CALCUL SEULEMENT)', () => {
    const p = mois(calculerF(unRevenuManque(), aJour, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: E('322,32'), sens: 'haut', niveau: 'insuffisant' });
  });

  it('(a) une charge manque AUSSI (sens opposés) → calcul partiel', () => {
    const p = mois(calculerF(unRevenuManque([inconnu('edf', 1)]), aJour, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null, sens: 'mixte' });
  });

  it('(b) la liste des CHARGES n\'est pas complète (une charge en plus irait vers le bas) → calcul partiel', () => {
    const f = unRevenuManque([], { completude: { revenus: 'complete', charges: 'a-completer', budgets: 'complete', epargne: 'complete' } });
    expect(mois(calculerF(f, aJour, {}, 1), 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
  });

  it('(b) la liste de l\'ÉPARGNE prévue n\'est pas complète → calcul partiel', () => {
    const f = unRevenuManque([], { completude: { revenus: 'complete', charges: 'complete', budgets: 'complete', epargne: 'plus-tard' } });
    expect(mois(calculerF(f, aJour, {}, 1), 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
  });

  it('(b) la liste des BUDGETS n\'est pas complète → calcul partiel', () => {
    const f = unRevenuManque([], { completude: { revenus: 'complete', charges: 'complete', budgets: 'je-ne-sais-pas', epargne: 'complete' } });
    expect(mois(calculerF(f, aJour, {}, 1), 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
  });

  it('(c) un montant ESTIMÉ entre dans le calcul → calcul partiel, même avec des dépenses à jour', () => {
    const f = faits({ regles: reglesAvec([secondRevenu(false), internetEstime]) });
    const p = mois(calculerF(f, aJour, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('montant-estime');
  });

  it('(e) dépenses NON à jour → calcul partiel ; à jour → « au moins » ; confirmation qui ne couvre que le 15 janvier alors qu\'on est le 31 → calcul partiel', () => {
    const { budgets } = jeuSimple().b;
    expect(mois(calculerF(unRevenuManque(), { budgets }, {}, 1), 1).fiabiliteDetaillee.propre.etat).toBe('partiel');
    expect(mois(calculerF(unRevenuManque(), aJour, {}, 1), 1).fiabiliteDetaillee.propre.etat).toBe('au-moins');
    const partielle = { budgets, confirmations: [confirmer(1, '2027-01-15')] };
    const p = mois(calculerF(unRevenuManque(), partielle, {}, 1), 1);
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('depenses-non-a-jour');
  });

  it('une borne « au moins » peut être négative (ce n\'est PAS un déficit certain) : seul « au plus » négatif en est un', () => {
    const { regles } = { regles: reglesAvec([secondRevenu(false)], ['salaire']) };
    const f = faits({ regles });
    const p = mois(calculerF(f, aJour, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: -E('3 177,68'), deficitCertain: false });
  });
});

describe('G4 — jamais zéro, jamais « disponible », et rien n\'est perdu quand les manques sont comblés (R19.7, R19.9)', () => {
  it('un calcul partiel n\'a AUCUNE valeur (null, jamais 0) ; une borne n\'est jamais présentée comme un montant (`resteLibre` reste absent)', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1), inconnu('salaire', 1)] });
    const p = mois(calculerF(f, b, {}, 1), 1);
    expect(p.fiabiliteDetaillee.propre.valeur).toBeNull();
    expect(p.resteLibre).toBeNull();
    // Une BORNE n'est pas un montant non plus : `resteLibre` reste absent, la borne vit dans le seul champ `fiabiliteDetaillee`.
    const une = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const borne = mois(calculerF(une.f, une.b, {}, 1), 1);
    expect(borne.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32') });
    expect(borne.resteLibre).toBeNull();
  });

  it('de « calcul partiel » à une borne, puis à un montant, sans refaire aucune saisie : les faits déjà saisis restent', () => {
    const { b } = jeuSimple();
    const partiel = mois(calculerF(faitsJeuDeDepart({ statuts: [inconnu('salaire', 1), inconnu('edf', 1)] }), b, {}, 1), 1).fiabiliteDetaillee.propre;
    const borne = mois(calculerF(faitsJeuDeDepart({ statuts: [montantDuMois('salaire', 1, E('3 500,00')), inconnu('edf', 1)] }), b, {}, 1), 1).fiabiliteDetaillee.propre;
    const exact = mois(calculerF(faitsJeuDeDepart({ statuts: [montantDuMois('salaire', 1, E('3 500,00')), montantDuMois('edf', 1, E('90,00'))] }), b, {}, 1), 1).fiabiliteDetaillee.propre;
    expect([partiel.etat, borne.etat, exact.etat]).toEqual(['partiel', 'au-plus', 'exact']);
    expect([partiel.valeur, borne.valeur, exact.valeur]).toEqual([null, E('412,32'), E('322,32')]);
  });
});

describe('G5 — la propagation des bornes par le report (R-C5)', () => {
  it('« au plus » traverse trois périodes complètes : 412,32 € puis 734,64 € puis 1 056,96 €', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const res = calculerF(f, b, {}, 3);
    expect([1, 2, 3].map((n) => mois(res, n).fiabiliteDetaillee.total)).toMatchObject([
      { etat: 'au-plus', valeur: E('412,32') },
      { etat: 'au-plus', valeur: E('734,64') },
      { etat: 'au-plus', valeur: E('1 056,96') },
    ]);
  });

  it('un montant ESTIMÉ dans la période qui reçoit : « au plus » du mois 1 + valeur estimée du mois 2 → calcul partiel (aucun montant estimé ne justifie une borne)', () => {
    const f = faits({ regles: reglesAvec([internetEstime]), statuts: [inconnu('edf', 1)] });
    // Le mois 1 contient aussi l'estimation d'Internet : on la paie pour que SEUL le mois 2 porte une estimation.
    const f2 = avecRecus(f, [recu('internet', '2027-01-20', '2027-01-20', E('39,99'))]);
    const res = calculerF(f2, jeuSimple().b, {}, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32') });
    expect(mois(res, 2).fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32') });
    expect(mois(res, 2).estimes).toEqual(['internet@2027-02-20']);
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'partiel', valeur: null });
    expect(mois(res, 2).fiabiliteDetaillee.total.raisons).toContain('montant-estime');
  });

  it('un montant ESTIMÉ EN AMONT : mois 1 exact mais estimé, mois 2 avec EDF inconnu → pas de borne au mois 2 (sur AUCUNE période de la chaîne)', () => {
    // Internet est estimé au mois 1 et PAYÉ au mois 2 : seul le mois 1 porte une estimation (sinon le mois 2 en porterait une aussi et ne pourrait pas être une borne).
    const f = avecRecus(faits({ regles: reglesAvec([internetEstime]), statuts: [inconnuLe('edf', '2027-02-12')] }), [recu('internet', '2027-02-20', '2027-02-20', E('39,99'))]);
    const res = calculerF(f, jeuSimple().b, {}, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact' });
    expect(mois(res, 2).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-plus', valeur: E('412,32') });
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'partiel', valeur: null });
    expect(mois(res, 2).fiabiliteDetaillee.total.raisons).toContain('montant-estime');
  });

  it('deux manques de SENS OPPOSÉS à deux périodes (un « au plus » au mois 1, un « au moins » au mois 2) → calcul partiel', () => {
    const f = faits({ regles: reglesAvec([secondRevenu(true)]), statuts: [inconnu('edf', 1), inconnuLe('second', '2027-02-15')] });
    const b = { budgets: jeuSimple().b.budgets, confirmations: [confirmer(1), confirmer(2)] };
    const res = calculerF(f, b, {}, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre.etat).toBe('au-plus');
    expect(mois(res, 2).fiabiliteDetaillee.propre.etat).toBe('au-moins');
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'partiel', valeur: null });
    expect(mois(res, 2).fiabiliteDetaillee.total.raisons).toContain('sens-opposes');
  });

  it('une période « à vérifier » dans la chaîne → AUCUNE borne, ni à cette période ni aux suivantes', () => {
    const incoherente = depense('ticket', '2027-02-10', E('10,00'), 'divers', { montant: E('12,00') });
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const res = calculerF(f, { ...b, depenses: [incoherente] }, {}, 3);
    expect(mois(res, 2).aVerifier).toBe(true);
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'partiel', valeur: null });
    expect(mois(res, 2).fiabiliteDetaillee.total.raisons).toContain('a-verifier');
    expect(mois(res, 3).fiabiliteDetaillee.total).toMatchObject({ etat: 'partiel', valeur: null });
  });

  it('« au moins » à travers le report : les dépenses doivent être à jour dans CHAQUE période de la chaîne (mois 1 non confirmé → calcul partiel au mois 2 ; les deux confirmés → « au moins 994,64 € »)', () => {
    const f = faits({ regles: reglesAvec([secondRevenu(true)]), statuts: [inconnuLe('second', '2027-02-15')] });
    const budgets = jeuSimple().b.budgets;
    const seulementFevrier = calculerF(f, { budgets, confirmations: [confirmer(2)] }, {}, 2);
    expect(mois(seulementFevrier, 2).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: E('322,32') });
    expect(mois(seulementFevrier, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'partiel', valeur: null });
    expect(mois(seulementFevrier, 2).fiabiliteDetaillee.total.raisons).toContain('depenses-non-a-jour');
    const lesDeux = calculerF(f, { budgets, confirmations: [confirmer(1), confirmer(2)] }, {}, 2);
    expect(mois(lesDeux, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'au-moins', valeur: E('994,64') });
  });

  it('une DÉCLARATION « il me reste X » au mois 1 remet la chaîne à zéro : le mois 2 repart du montant déclaré (300,00 € + 412,32 € = « au plus 712,32 € »)', () => {
    const { f, b } = jeuSimple({ statuts: [inconnu('edf', 1), inconnuLe('edf', '2027-02-12')] });
    const r = { declarations: [declaration('d1', MOIS(1), E('300,00'), null, { faiteLe: '2027-02-01T10:00:00Z' })] };
    const res = calculerF(f, b, r, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre.etat).toBe('au-plus');
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'au-plus', valeur: E('712,32') });
  });

  it('un montant ESTIMÉ en amont d\'une DÉCLARATION n\'empêche pas la borne en aval : le montant déclaré est un fait de l\'utilisateur (300,00 € + « au plus 412,32 € » = « au plus 712,32 € »)', () => {
    // Internet est estimé au mois 1 (en amont de la déclaration) et PAYÉ au mois 2 : seul le mois 1 porte une estimation.
    const f = avecRecus(faits({ regles: reglesAvec([internetEstime]), statuts: [inconnuLe('edf', '2027-02-12')] }), [recu('internet', '2027-02-20', '2027-02-20', E('39,99'))]);
    // Le mois 1 est calculé à 322,32 € : la déclaration de 300,00 € porte son ajustement (− 22,32 €), sinon l'écart de 22,32 € serait une somme « à vérifier » du report (F-5).
    const r = { declarations: [declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: '2027-02-01T10:00:00Z' })] };
    const res = calculerF(f, jeuSimple().b, r, 2);
    expect(mois(res, 1).estimes).toEqual(['internet@2027-01-20']);
    expect(mois(res, 2).estimes).toEqual([]);
    expect(mois(res, 2).fiabiliteDetaillee.total).toMatchObject({ etat: 'au-plus', valeur: E('712,32') });
  });

  it('la borne ne perd rien quand le manque est comblé en cours de chaîne : les périodes suivantes redeviennent exactes (R19.9)', () => {
    const base = jeuSimple({ statuts: [inconnu('edf', 1)] });
    const avant = mois(calculerF(base.f, base.b, {}, 3), 3).fiabiliteDetaillee.total;
    const comble = jeuSimple({ statuts: [montantDuMois('edf', 1, E('90,00'))] });
    const apres = mois(calculerF(comble.f, comble.b, {}, 3), 3).fiabiliteDetaillee.total;
    expect([avant.etat, apres.etat]).toEqual(['au-plus', 'exact']);
    expect(apres.valeur).toBe(E('966,96'));
    expect(avant.valeur).toBe(E('1 056,96'));
  });
});

describe('G5 — les clés d\'échéance utilisées par ces tests existent bien (garde-fou des tests eux-mêmes)', () => {
  it('« edf@2027-02-12 » et « second@2027-02-15 » sont des clés d\'échéance du moteur', () => {
    expect(cleEcheance('edf', '2027-02-12')).toBe('edf@2027-02-12');
    expect(cleEcheance('second', '2027-02-15')).toBe('second@2027-02-15');
    expect(FIN(1)).toBe('2027-01-31');
  });
});
