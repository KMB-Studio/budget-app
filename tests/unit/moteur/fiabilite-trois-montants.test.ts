import { describe, expect, it } from 'vitest';
import type { FaitsBudgets, FaitsMoteur, RegleRecurrente } from '../../../src/engine/index';
import { E, faits, mensuelle, recu } from './aides';
import { rembourse } from './aides-remboursements';
import { avecRecus, budgetsJeuDeDepart, calculerF, confirmer, depense, mois } from './aides-fiabilite';

// LOT 2C-2 — LES TROIS MONTANTS (groupe G7, règle R18, scénario CP-13, décisions D-C26 = A et D-C29 = A). Tests écrits AVANT le code.
//   argent restant à ce jour  = ce qui est reçu − ce qui est sorti À CE JOUR (report et cumulés compris), sans ce qui reste à payer ;
//   reste prévisionnel        = argent restant + revenus à venir − charges à venir − épargne à venir (+ faits déjà saisis mais datés plus tard, D-C29) ;
//   reste libre (« Il vous reste ») = reste prévisionnel − budgets restants.
// Le passage d'une date n'est JAMAIS une preuve de paiement : une échéance passée sans versement saisi reste « attendue », l'argent restant devient une BORNE.
// Un fait déjà saisi mais daté APRÈS la date du calcul est « prévu » : exclu de l'argent restant à ce jour, jamais présenté comme réalisé (D-C29 = A).
// Le reste libre et le reste prévisionnel ne changent pas (comportement du temps 2A conservé : option A du 13 décembre 2026).

/** Les échéances du jeu de CP-13 : (id, nature, libellé, montant, jour du mois, catégorie). Charges 2 067,68 = 1 500,00 payables avant le 15 + 567,68 après. */
const JEU_CP13: readonly { id: string; nature: 'revenu' | 'charge' | 'credit' | 'epargne'; libelle: string; montant: string; jour: number; categorie?: string }[] = [
  { id: 'salaire', nature: 'revenu', libelle: 'Salaire', montant: '3 500,00', jour: 1 },
  { id: 'loyer', nature: 'charge', libelle: 'Loyer', montant: '1 100,00', jour: 5, categorie: 'logement' },
  { id: 'credit', nature: 'credit', libelle: 'Crédit', montant: '250,00', jour: 5, categorie: 'credit' },
  { id: 'abonnement', nature: 'charge', libelle: 'Abonnement', montant: '60,00', jour: 10, categorie: 'abonnements' },
  { id: 'edf', nature: 'charge', libelle: 'EDF', montant: '90,00', jour: 12, categorie: 'energie' },
  { id: 'internet', nature: 'charge', libelle: 'Internet', montant: '39,99', jour: 20, categorie: 'internet' },
  { id: 'telephone', nature: 'charge', libelle: 'Téléphone', montant: '19,99', jour: 20, categorie: 'telephone' },
  { id: 'assurance', nature: 'charge', libelle: 'Assurance', montant: '95,00', jour: 22, categorie: 'assurance' },
  { id: 'cantine', nature: 'charge', libelle: 'Cantine', montant: '390,00', jour: 25, categorie: 'cantine' },
  { id: 'mutuelle', nature: 'charge', libelle: 'Mutuelle', montant: '22,70', jour: 28, categorie: 'sante' },
  { id: 'epargne', nature: 'epargne', libelle: 'Épargne prévue', montant: '200,00', jour: 28 },
];
const AVANT_LE_15 = ['salaire', 'loyer', 'credit', 'abonnement', 'edf'];
const MI_JANVIER = '2027-01-15';

const reglesCp13 = (): RegleRecurrente[] =>
  JEU_CP13.map((e) => {
    const r = mensuelle(e.id, e.nature, e.libelle, E(e.montant), e.jour);
    return e.categorie === undefined ? r : { ...r, categorie: e.categorie };
  });

const dateDe = (id: string, n: number): string => `2027-${String(n).padStart(2, '0')}-${String(JEU_CP13.find((e) => e.id === id)!.jour).padStart(2, '0')}`;
const recuLe = (id: string, n: number, dateReelle: string = dateDe(id, n), montant?: string) =>
  recu(id, dateDe(id, n), dateReelle, montant === undefined ? E(JEU_CP13.find((e) => e.id === id)!.montant) : E(montant));

/** CP-13 : tout ce qui est dû avant le 15 est reçu ou payé le jour même ; les dépenses de janvier : 50,00 € de courses et 25,00 € hors budget. */
function cp13(supplementF: Partial<FaitsMoteur> = {}, supplementB: Partial<FaitsBudgets> = {}, ids: readonly string[] = AVANT_LE_15): { f: FaitsMoteur; b: FaitsBudgets } {
  const f = avecRecus(
    faits({ regles: reglesCp13(), ...supplementF }),
    ids.map((id) => recuLe(id, 1)),
  );
  const b: FaitsBudgets = {
    budgets: budgetsJeuDeDepart(),
    depenses: [depense('courses-1', '2027-01-08', E('50,00'), 'courses'), depense('cadeau', '2027-01-09', E('25,00'), 'cadeaux')],
    ...supplementB,
  };
  return { f, b };
}
const AU_15 = { aujourdhui: MI_JANVIER } as const;
const CONFIRME_AU_15 = [confirmer(1, MI_JANVIER, '2027-01-15T22:00:00Z')];

describe('G7 — CP-13 : les trois montants en milieu de période', () => {
  it('argent restant à ce jour 1 925,00 € → reste prévisionnel 1 157,32 € → reste libre 297,32 €', () => {
    const { f, b } = cp13();
    const t = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.dateDuCalcul).toBe(MI_JANVIER);
    expect(t.argentRestant?.valeur).toBe(E('1 925,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 157,32'));
    expect(t.resteLibre.valeur).toBe(E('297,32'));
  });

  it('les termes de la chaîne : charges à venir 567,68 €, épargne à verser 200,00 €, budgets restants 860,00 €, aucun revenu à venir, aucun fait daté plus tard', () => {
    const { f, b } = cp13();
    const t = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.termes).toMatchObject({
      revenusAVenir: 0,
      chargesAVenir: E('567,68'),
      epargneAVenir: E('200,00'),
      dejaSaisiDatePlusTard: 0,
      budgetsRestants: E('860,00'),
      juste: true,
    });
    expect(t.faitsDatesPlusTard).toEqual([]);
    expect(t.echeancesPasseesNonConfirmees).toEqual([]);
  });

  it('la chaîne est EXACTE : argent restant + à venir = reste prévisionnel ; reste prévisionnel − budgets restants = reste libre (rien n\'est compté deux fois)', () => {
    const { f, b } = cp13();
    const p = mois(calculerF(f, b, {}, 1, AU_15), 1);
    const { argentRestant, restePrevisionnel, resteLibre, termes } = p.fiabiliteDetaillee.trois;
    expect(argentRestant!.valeur! + termes.revenusAVenir - termes.chargesAVenir - termes.epargneAVenir + termes.dejaSaisiDatePlusTard).toBe(restePrevisionnel.valeur);
    expect(restePrevisionnel.valeur! - termes.budgetsRestants).toBe(resteLibre.valeur);
    expect(resteLibre.valeur).toBe(p.resteLibre); // le reste libre du moteur n'a pas bougé
    expect(p.budgets.budgetsRestants).toBe(E('860,00'));
  });

  it('le report suivant est le RESTE LIBRE (297,32 €), jamais le reste prévisionnel : les 860,00 € de budgets restants continuent comme cumulés', () => {
    const { f, b } = cp13();
    const p = mois(calculerF(f, b, {}, 1, AU_15), 1);
    expect(p.report.propre).toBe(E('297,32'));
    expect(p.report.sortant.map((x) => x.montant)).toEqual([E('297,32')]);
    expect(p.report.sortant.some((x) => x.montant === E('1 157,32'))).toBe(false);
  });

  it('chaque montant porte sa NATURE (« calculé d\'après vos saisies ») et aucun mot interdit (« en banque », « disponible », « solde ») ne figure dans les trois montants', () => {
    const { f, b } = cp13();
    const t = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.natures).toEqual({
      argentRestant: 'calcule-d-apres-les-saisies',
      restePrevisionnel: 'calcule-d-apres-les-saisies',
      resteLibre: 'calcule-d-apres-les-saisies',
    });
    expect(JSON.stringify(t)).not.toMatch(/en banque|disponible|solde/i);
  });
});

describe('G7 — la fiabilité PROPRE à chaque montant (R18.4, R19)', () => {
  it('dépenses non confirmées : l\'argent restant est « probable » au mieux (jamais « certain »), « d\'après vos dépenses saisies »', () => {
    const { f, b } = cp13();
    const p = mois(calculerF(f, b, {}, 1, { ...AU_15, niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(p.fiabiliteDetaillee.trois.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 925,00'), niveau: 'probable' });
  });

  it('dépenses à jour au 15 janvier + option activée + tout confirmé : l\'argent restant est « certain »', () => {
    const { f, b } = cp13();
    const p = mois(calculerF(f, { ...b, confirmations: CONFIRME_AU_15 }, {}, 1, { ...AU_15, niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(true);
    expect(p.fiabiliteDetaillee.trois.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 925,00'), niveau: 'certain' });
  });

  it('SANS l\'option, l\'argent restant n\'est jamais « certain », même avec des dépenses à jour (D-C25)', () => {
    const { f, b } = cp13();
    const p = mois(calculerF(f, { ...b, confirmations: CONFIRME_AU_15 }, {}, 1, AU_15), 1);
    expect(p.fiabiliteDetaillee.trois.argentRestant?.niveau).toBe('probable');
  });

  it('une confirmation « jusqu\'au 10 janvier » seulement ne rend pas l\'argent restant du 15 « certain »', () => {
    const { f, b } = cp13();
    const confirmation = [confirmer(1, '2027-01-10', '2027-01-10T22:00:00Z')];
    const p = mois(calculerF(f, { ...b, confirmations: confirmation }, {}, 1, { ...AU_15, niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.trois.argentRestant?.niveau).toBe('probable');
  });

  it('le reste prévisionnel et le reste libre ne sont JAMAIS « certains » : ils reposent sur des montants prévus et sur des réservations (probable tant que rien ne manque)', () => {
    const { f, b } = cp13();
    const p = mois(calculerF(f, { ...b, confirmations: CONFIRME_AU_15 }, {}, 1, { ...AU_15, niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.trois.restePrevisionnel.niveau).toBe('probable');
    expect(p.fiabiliteDetaillee.trois.resteLibre.niveau).toBe('probable');
  });

  it('SANS date de calcul (le moteur n\'a pas d\'horloge) : AUCUN argent restant à ce jour (null, jamais zéro) ; le reste prévisionnel et le reste libre restent donnés', () => {
    const { f, b } = cp13();
    const t = mois(calculerF(f, b, {}, 1, { aujourdhui: null }), 1).fiabiliteDetaillee.trois;
    expect(t.dateDuCalcul).toBeNull();
    expect(t.argentRestant).toBeNull();
    expect(t.restePrevisionnel.valeur).not.toBeNull();
    expect(t.resteLibre.valeur).toBe(E('297,32'));
  });

  it('une charge À VENIR estimée (l\'assurance « environ 95,00 € ») rend le reste prévisionnel et le reste libre « probables » et dits estimés ; elle n\'entre pas dans l\'argent restant à ce jour', () => {
    const assuranceEstimee = { ...mensuelle('assurance', 'charge', 'Assurance', E('95,00'), 22, { precision: 'approximatif' }), categorie: 'assurance' };
    const regles = reglesCp13().map((r): RegleRecurrente => (r.id === 'assurance' ? assuranceEstimee : r));
    const { f, b } = cp13({ regles });
    const p = mois(calculerF(f, { ...b, confirmations: CONFIRME_AU_15 }, {}, 1, { ...AU_15, niveauCertain: true }), 1);
    expect(p.estimes).toEqual(['assurance@2027-01-22']);
    expect(p.fiabiliteDetaillee.trois.restePrevisionnel.niveau).toBe('probable');
    expect(p.fiabiliteDetaillee.trois.resteLibre.niveau).toBe('probable');
    expect(p.fiabiliteDetaillee.trois.argentRestant).toMatchObject({ valeur: E('1 925,00'), niveau: 'certain' });
  });
});

describe('G7 — le passage d\'une date n\'est PAS une preuve de paiement (R19.4, dernière ligne ; condition du propriétaire)', () => {
  it('l\'EDF du 12 janvier n\'est pas saisie comme payée : elle reste « attendue », l\'argent restant devient « au plus 2 015,00 € » (peut-être déjà payée, alors 1 925,00 €)', () => {
    const { f, b } = cp13({}, {}, ['salaire', 'loyer', 'credit', 'abonnement']);
    const p = mois(calculerF(f, { ...b, confirmations: CONFIRME_AU_15 }, {}, 1, AU_15), 1);
    const t = p.fiabiliteDetaillee.trois;
    expect(t.echeancesPasseesNonConfirmees).toEqual(['edf@2027-01-12']);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('2 015,00'), sens: 'bas' });
    expect(t.argentRestant?.valeur).not.toBe(E('1 925,00'));
  });

  it('… et le reste prévisionnel et le reste libre ne bougent pas : l\'EDF est toujours à payer (charges à venir 657,68 €)', () => {
    const { f, b } = cp13({}, {}, ['salaire', 'loyer', 'credit', 'abonnement']);
    const t = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.termes.chargesAVenir).toBe(E('657,68'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 157,32'));
    expect(t.resteLibre.valeur).toBe(E('297,32'));
    expect(t.termes.juste).toBe(true);
  });

  it('le salaire du 1er n\'est pas saisi comme reçu : « au moins − 1 575,00 € » (peut-être reçu, alors plus haut), seulement si les dépenses sont à jour', () => {
    const { f, b } = cp13({}, {}, ['loyer', 'credit', 'abonnement', 'edf']);
    const aJour = mois(calculerF(f, { ...b, confirmations: CONFIRME_AU_15 }, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(aJour.echeancesPasseesNonConfirmees).toEqual(['salaire@2027-01-01']);
    expect(aJour.argentRestant).toMatchObject({ etat: 'au-moins', valeur: -E('1 575,00'), sens: 'haut' });
    const pasAJour = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(pasAJour.argentRestant).toMatchObject({ etat: 'partiel', valeur: null });
    expect(pasAJour.argentRestant?.raisons).toContain('depenses-non-a-jour');
  });

  it('un revenu ET une charge passés non saisis (sens opposés) → calcul partiel, jamais une borne', () => {
    const { f, b } = cp13({}, {}, ['loyer', 'credit', 'abonnement']);
    const t = mois(calculerF(f, { ...b, confirmations: CONFIRME_AU_15 }, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.echeancesPasseesNonConfirmees.sort()).toEqual(['edf@2027-01-12', 'salaire@2027-01-01']);
    expect(t.argentRestant).toMatchObject({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(t.argentRestant?.raisons).toContain('sens-opposes');
  });

  it('une épargne passée (le 28) et non saisie est un manque vers le BAS : « au plus 1 357,32 € » (peut-être versée, alors 1 157,32 €)', () => {
    const tousSaufEpargne = JEU_CP13.map((e) => e.id).filter((id) => id !== 'epargne');
    const { f, b } = cp13({}, {}, tousSaufEpargne);
    const confirmation = [confirmer(1, '2027-01-30', '2027-01-30T22:00:00Z')];
    const t = mois(calculerF(f, { ...b, confirmations: confirmation }, {}, 1, { aujourdhui: '2027-01-30' }), 1).fiabiliteDetaillee.trois;
    expect(t.echeancesPasseesNonConfirmees).toEqual(['epargne@2027-01-28']);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 357,32'), sens: 'bas' });
    expect(t.termes.epargneAVenir).toBe(E('200,00'));
  });

  it('une échéance qui n\'est pas ENCORE passée (l\'assurance du 22) n\'est pas un manque : l\'argent restant reste un montant', () => {
    const { f, b } = cp13();
    const t = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.echeancesPasseesNonConfirmees).not.toContain('assurance@2027-01-22');
    expect(t.argentRestant?.etat).toBe('exact');
  });
});

describe('G7 — D-C29 = A : un fait déjà saisi mais DATÉ PLUS TARD est « prévu », jamais réalisé', () => {
  it('une dépense de 30,00 € déjà saisie, datée du 20 janvier : exclue de l\'argent restant (1 925,00 €), reste libre inchangé (297,32 €), reste prévisionnel 1 127,32 €', () => {
    const { f, b } = cp13();
    const futur = depense('plein', '2027-01-20', E('30,00'), 'courses');
    const p = mois(calculerF(f, { ...b, depenses: [...(b.depenses ?? []), futur] }, {}, 1, AU_15), 1);
    const t = p.fiabiliteDetaillee.trois;
    expect(t.argentRestant?.valeur).toBe(E('1 925,00'));
    expect(t.termes.dejaSaisiDatePlusTard).toBe(-E('30,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 127,32'));
    expect(t.resteLibre.valeur).toBe(E('297,32'));
    expect(p.resteLibre).toBe(E('297,32'));
    expect(t.termes.juste).toBe(true);
    expect(t.faitsDatesPlusTard).toContainEqual(expect.objectContaining({ nature: 'depense', date: '2027-01-20', montant: E('30,00') }));
  });

  it('une dépense HORS BUDGET datée plus tard baisse le reste libre (267,32 €, comportement du temps 2A conservé) mais PAS l\'argent restant à ce jour', () => {
    const { f, b } = cp13();
    const futur = depense('cadeau-futur', '2027-01-20', E('30,00'), 'cadeaux');
    const t = mois(calculerF(f, { ...b, depenses: [...(b.depenses ?? []), futur] }, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.argentRestant?.valeur).toBe(E('1 925,00'));
    expect(t.resteLibre.valeur).toBe(E('267,32'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 127,32'));
    expect(t.termes.juste).toBe(true);
  });

  it('une rentrée occasionnelle de 100,00 € saisie pour le 20 janvier : exclue de l\'argent restant, jamais présentée comme reçue (reste prévisionnel 1 257,32 €)', () => {
    const { f, b } = cp13({ rentreesOccasionnelles: [{ id: 'vente', dateReelle: '2027-01-20', montant: E('100,00'), libelle: 'Vente' }] });
    const t = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.argentRestant?.valeur).toBe(E('1 925,00'));
    expect(t.termes.dejaSaisiDatePlusTard).toBe(E('100,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 257,32'));
    expect(t.resteLibre.valeur).toBe(E('397,32'));
    expect(t.faitsDatesPlusTard).toContainEqual(expect.objectContaining({ nature: 'rentree', date: '2027-01-20', montant: E('100,00') }));
  });

  it('le SALAIRE saisi « reçu » mais avec une date réelle du 20 janvier : prévu, pas réalisé au 15 → argent restant − 1 575,00 €, mais PAS une échéance passée non confirmée', () => {
    const { f, b } = cp13({}, {}, ['loyer', 'credit', 'abonnement', 'edf']);
    const f2 = avecRecus(f, [recuLe('salaire', 1, '2027-01-20')]);
    const t = mois(calculerF(f2, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.echeancesPasseesNonConfirmees).toEqual([]);
    expect(t.argentRestant?.valeur).toBe(-E('1 575,00'));
    expect(t.termes.dejaSaisiDatePlusTard).toBe(E('3 500,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 157,32'));
    expect(t.termes.juste).toBe(true);
  });

  it('le LOYER saisi « payé » avec une date réelle du 20 janvier : prévu, pas réalisé au 15 → argent restant 3 025,00 € (jamais 1 925,00 €) ; reste prévisionnel inchangé', () => {
    const { f, b } = cp13({}, {}, ['salaire', 'credit', 'abonnement', 'edf']);
    const f2 = avecRecus(f, [recuLe('loyer', 1, '2027-01-20')]);
    const t = mois(calculerF(f2, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.argentRestant?.valeur).toBe(E('3 025,00'));
    expect(t.termes.dejaSaisiDatePlusTard).toBe(-E('1 100,00'));
    expect(t.termes.chargesAVenir).toBe(E('567,68'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 157,32'));
    expect(t.termes.juste).toBe(true);
  });

  it('un REMBOURSEMENT de 20,00 € des courses daté du 20 janvier : exclu de l\'argent restant, jamais compté comme reçu ; reste prévisionnel 1 177,32 €, reste libre 297,32 €', () => {
    const { f, b } = cp13();
    const t = mois(calculerF(f, { ...b, remboursements: [rembourse('rb-courses', '2027-01-20', E('20,00'), 'courses-1')] }, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.argentRestant?.valeur).toBe(E('1 925,00'));
    expect(t.termes.dejaSaisiDatePlusTard).toBe(E('20,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 177,32'));
    expect(t.resteLibre.valeur).toBe(E('297,32'));
    expect(t.termes.juste).toBe(true);
    expect(t.faitsDatesPlusTard).toContainEqual(expect.objectContaining({ nature: 'remboursement', date: '2027-01-20', montant: E('20,00') }));
  });

  it('le MÊME fait, daté du jour du calcul (le 15), est RÉALISÉ : la date du calcul est incluse', () => {
    const { f, b } = cp13();
    const dujour = depense('plein', '2027-01-15', E('30,00'), 'courses');
    const t = mois(calculerF(f, { ...b, depenses: [...(b.depenses ?? []), dujour] }, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.argentRestant?.valeur).toBe(E('1 895,00'));
    expect(t.termes.dejaSaisiDatePlusTard).toBe(0);
    expect(t.faitsDatesPlusTard).toEqual([]);
  });

  it('le même calcul fait le 25 janvier : le fait du 20 devient RÉALISÉ (la date du calcul est un paramètre, rien n\'est stocké)', () => {
    const { f, b } = cp13();
    const futur = depense('plein', '2027-01-20', E('30,00'), 'courses');
    const tard = mois(calculerF(f, { ...b, depenses: [...(b.depenses ?? []), futur] }, {}, 1, { aujourdhui: '2027-01-25' }), 1).fiabiliteDetaillee.trois;
    expect(tard.faitsDatesPlusTard).toEqual([]);
    expect(tard.termes.dejaSaisiDatePlusTard).toBe(0);
  });

  it('un fait daté plus tard n\'est JAMAIS un argument pour « certain » : il n\'entre pas dans l\'argent restant (qui reste « certain » s\'il l\'est sans lui), et le reste prévisionnel qui le contient reste « probable »', () => {
    const { f, b } = cp13();
    const futur = depense('plein', '2027-01-20', E('30,00'), 'courses');
    const p = mois(calculerF(f, { ...b, depenses: [...(b.depenses ?? []), futur], confirmations: CONFIRME_AU_15 }, {}, 1, { ...AU_15, niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.trois.argentRestant?.niveau).toBe('certain'); // la dépense datée du 20 n'entre pas dans la couverture du 15…
    expect(p.fiabiliteDetaillee.trois.restePrevisionnel.niveau).toBe('probable'); // … mais le reste prévisionnel contient un fait prévu : jamais « certain »
  });
});

describe('G7 — avec le report et les cumulés (R18.1 : « report et sommes déjà réservées des périodes précédentes compris »)', () => {
  const deuxMois = () => {
    const mois1 = JEU_CP13.map((e) => recuLe(e.id, 1));
    const mois2 = AVANT_LE_15.map((id) => recuLe(id, 2));
    const f = avecRecus(faits({ regles: reglesCp13() }), [...mois1, ...mois2]);
    return { f, b: { budgets: budgetsJeuDeDepart(), confirmations: [confirmer(1)] } satisfies FaitsBudgets };
  };

  it('au mois 2, l\'argent restant contient les cumulés entrants des budgets ; la chaîne reste exacte', () => {
    const { f, b } = deuxMois();
    const p = mois(calculerF(f, b, {}, 2, { aujourdhui: '2027-02-15' }), 2);
    const t = p.fiabiliteDetaillee.trois;
    expect(t.argentRestant?.valeur).toBe(E('2 000,00') + p.budgets.cumulesEntrants);
    expect(t.termes.budgetsRestants).toBe(p.budgets.budgetsRestants);
    expect(t.termes.juste).toBe(true);
    expect(t.restePrevisionnel.valeur! - t.termes.budgetsRestants).toBe(t.resteLibre.valeur);
  });

  it('`avecReport` ajoute le report entrant (322,32 €) aux trois montants ; le reste libre « avec report » est le total du report du mois', () => {
    const { f, b } = deuxMois();
    const p = mois(calculerF(f, b, {}, 2, { aujourdhui: '2027-02-15' }), 2);
    const t = p.fiabiliteDetaillee.trois;
    expect(t.avecReport).not.toBeNull();
    expect(t.avecReport?.entrant).toBe(E('322,32'));
    expect(t.avecReport?.argentRestant).toBe(t.argentRestant!.valeur! + E('322,32'));
    expect(t.avecReport?.restePrevisionnel).toBe(t.restePrevisionnel.valeur! + E('322,32'));
    expect(t.avecReport?.resteLibre).toBe(p.report.total);
  });

  it('report INCONNU (un calcul partiel au mois 1) : pas de montant « avec report » (null, jamais zéro) ; les montants du mois 2 restent donnés', () => {
    const { f, b } = deuxMois();
    const f2: FaitsMoteur = { ...f, completude: { revenus: 'complete', charges: 'complete', budgets: 'complete', epargne: [{ etat: 'a-completer', depuis: '2020-01-01' }, { etat: 'complete', depuis: '2027-02-01' }] } };
    const p = mois(calculerF(f2, b, {}, 2, { aujourdhui: '2027-02-15' }), 2);
    expect(p.report.connu).toBe(false);
    expect(p.fiabiliteDetaillee.trois.avecReport).toBeNull();
    expect(p.fiabiliteDetaillee.trois.argentRestant?.valeur).not.toBeNull();
  });

  it('le premier mois n\'a aucun report : `avecReport` vaut zéro à ajouter (entrant 0,00 €), jamais « inconnu »', () => {
    const { f, b } = cp13();
    const t = mois(calculerF(f, b, {}, 1, AU_15), 1).fiabiliteDetaillee.trois;
    expect(t.avecReport).toMatchObject({ entrant: 0, argentRestant: E('1 925,00'), restePrevisionnel: E('1 157,32'), resteLibre: E('297,32') });
  });
});
