import { describe, expect, it } from 'vitest';
import type { Deplacement, FaitsBudgets, FaitsMoteur, FaitsReport, RegleRecurrente } from '../../../src/engine/index';
import { E, faits, mensuelle, regle } from './aides';
import { budget, depense, reglesJeuDeDepart } from './aides-budgets';
import { deplacement, EPARGNE, RESTE_LIBRE } from './aides-deplacements';
import { calculerR, declaration, FIN, jeuDeDepart, MOIS, nonReporte, partsDe, rapportDe, resume, sansHistorique, sansInstants, verifierInvariantsReport } from './aides-report';

// LOT 2C-1 — SCÉNARIOS DU REPORT. Tests écrits AVANT le code (méthode du 9 décembre 2026) : chaque chiffre attendu vient de
// `docs/temps-2c-scenarios.md` (S-230 à S-267, validés dans leur principe le 12 décembre 2026) ou de `docs/scenarios-etape-2.md`
// (scénarios déjà validés) ; les chiffres « à fixer » ont été calculés à la main (voir `docs/etape-2c1-recette.md`). Décision D-C19 = A :
// SEUL le cas « reste déclaré » rend une part sûre ; toute autre part est non confirmée.

const sans = (): FaitsReport => ({});
const t = (jour: string, heure = '10:00:00'): string => `${jour}T${heure}Z`;

/** Le jeu de départ + des dépenses, calculé sur n mois, avec les contrôles généraux après chaque calcul. */
function calculer(n: number, supplement: Partial<FaitsBudgets> = {}, r: FaitsReport = sans(), f?: FaitsMoteur) {
  const jeu = jeuDeDepart(supplement);
  const faitsMoteur = f ?? jeu.f;
  const resultat = calculerR(faitsMoteur, jeu.b, r, n);
  expect(verifierInvariantsReport(faitsMoteur, jeu.b, r, resultat, { jusquau: FIN(n), aujourdhui: FIN(n) })).toEqual([]);
  return resultat;
}

const oubli = (montant: string, jour = '2027-01-15', id = 'oubli') => depense(id, jour, E(montant), 'divers');
const versEpargne = (montant: string, jour: string, id = 'vers-epargne'): Deplacement => deplacement(id, jour, E(montant), RESTE_LIBRE, EPARGNE);

describe('2C-1 — S-50, S-90 : le jeu de départ, rien n\'est confirmé (R-C1)', () => {
  it('S-50 : mois 1 = 322,32 € ; mois 2 = total 644,64 € = principal 322,32 € + report non confirmé 322,32 € à part', () => {
    const r = calculer(2);
    expect(resume(r, MOIS(1))).toEqual({ principal: E('322,32'), nonConfirme: 0, aVerifier: 0, total: E('322,32') });
    expect(resume(r, MOIS(2))).toEqual({ principal: E('322,32'), nonConfirme: E('322,32'), aVerifier: 0, total: E('644,64') });
    expect(rapportDe(r, MOIS(2)).report.propre).toBe(E('322,32'));
  });

  it('S-90 : situation de départ des corrections (mois 1 = 322,32 € ; mois 2 = 644,64 €)', () => {
    const r = calculer(2);
    expect(rapportDe(r, MOIS(1)).report.total).toBe(E('322,32'));
    expect(rapportDe(r, MOIS(2)).report.total).toBe(E('644,64'));
  });

  it('S-230 : trois mois, rien n\'est confirmé : mois 3 = total 966,96 € = principal 322,32 € + non confirmé 644,64 € (origines mois 1 et mois 2)', () => {
    const r = calculer(3);
    expect(resume(r, MOIS(3))).toEqual({ principal: E('322,32'), nonConfirme: E('644,64'), aVerifier: 0, total: E('966,96') });
    const entrant = rapportDe(r, MOIS(3)).report.entrant;
    expect(partsDe(entrant)).toEqual([`${MOIS(1)}|non-confirme|${E('322,32')}`, `${MOIS(2)}|non-confirme|${E('322,32')}`]);
  });

  it('R-C1 : le statut d\'une part n\'est jamais stocké ; rien n\'est confirmé donc aucune part n\'est sûre (D-C19 = A)', () => {
    const r = calculer(4);
    for (const bilan of r.periodes) {
      expect([...bilan.report.entrant, ...bilan.report.sortant].some((p) => p.statut === 'sur')).toBe(false);
    }
  });
});

describe('2C-1 — S-91 à S-96 : corrections rétroactives et report (R12, R-C7)', () => {
  it('S-91 : une dépense oubliée de 100,00 € au mois 1 : mois 1 = 222,32 € ; mois 2 = 544,64 €', () => {
    const r = calculer(2, { depenses: [oubli('100,00')] });
    expect(rapportDe(r, MOIS(1)).report.total).toBe(E('222,32'));
    expect(rapportDe(r, MOIS(2)).report.total).toBe(E('544,64'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('322,32'), nonConfirme: E('222,32'), aVerifier: 0, total: E('544,64') });
  });

  it('S-92 : un déplacement de 300,00 € vers l\'épargne au mois 2 : mois 2 = 344,64 €', () => {
    const r = calculer(2, { deplacements: [versEpargne('300,00', '2027-02-10')] });
    expect(rapportDe(r, MOIS(2)).report.propre).toBe(E('22,32'));
    expect(rapportDe(r, MOIS(2)).report.total).toBe(E('344,64'));
  });

  it('S-93 : le même cas + une dépense oubliée de 100,00 € : mois 2 = 244,64 €', () => {
    const r = calculer(2, { depenses: [oubli('100,00')], deplacements: [versEpargne('300,00', '2027-02-10')] });
    expect(rapportDe(r, MOIS(2)).report.total).toBe(E('244,64'));
  });

  it('S-94 : le même cas + une dépense oubliée de 400,00 € : mois 1 = −77,68 € ; mois 2 = −55,36 €, avec le message d\'explication (déplacement plus couvert à hauteur de 55,36 €)', () => {
    const r = calculer(2, { depenses: [oubli('400,00')], deplacements: [versEpargne('300,00', '2027-02-10')] });
    expect(rapportDe(r, MOIS(1)).report.total).toBe(-E('77,68'));
    const mois2 = rapportDe(r, MOIS(2)).report;
    expect(mois2.total).toBe(-E('55,36'));
    expect(mois2.principal).toBe(-E('55,36'));
    expect(mois2.deplacementsNonCouverts).toEqual({ deplacementIds: ['vers-epargne'], montant: E('55,36') });
  });

  it('S-95 : EDF 90,00 € → 96,00 € « depuis janvier » : − 6,00 € par mois, cumul − 12,00 € à la fin de février', () => {
    const regles: RegleRecurrente[] = reglesJeuDeDepart().map((g) =>
      g.id === 'edf' ? { ...g, versions: [...g.versions, { ...g.versions[0]!, dateEffet: '2027-01-01', montant: E('96,00') }] } : g,
    );
    const r = calculer(2, {}, sans(), faits({ regles }));
    expect(rapportDe(r, MOIS(1)).report.propre).toBe(E('316,32'));
    expect(rapportDe(r, MOIS(2)).report.total).toBe(E('644,64') - E('12,00'));
  });

  it('S-96 : suppression puis annulation (corbeille) : la dépense est restituée à l\'identique, le report aussi', () => {
    const avant = calculer(3, { depenses: [oubli('100,00')] });
    const supprimee = calculer(3, { depenses: [{ ...oubli('100,00'), supprimee: true }] });
    expect(rapportDe(supprimee, MOIS(1)).report.total).toBe(E('322,32'));
    const restituee = calculer(3, { depenses: [{ ...oubli('100,00'), supprimee: false }] });
    expect(restituee).toEqual(avant);
  });
});

describe('2C-1 — CP-11, S-231 : on confirme le mois 1 (R-C2, D-C19 = A : seul le reste déclaré rend une part sûre)', () => {
  const d1 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'));

  it('CP-11 / S-231 : mois 1 calculé 322,32 €, « il me reste 300,00 € » : écart − 22,32 €, ajustement visible ; mois 2 = 622,32 € (300,00 € sûrs + 322,32 € propres), tout en principal', () => {
    const r = calculer(2, {}, { declarations: [d1] });
    const mois1 = rapportDe(r, MOIS(1)).report;
    expect(mois1.calculeAvantDeclaration).toBe(E('322,32'));
    expect(mois1.ajustements).toEqual([{ id: 'd1', genre: 'declaration', montant: -E('22,32'), motif: 'depenses-non-saisies' }]);
    expect(mois1.total).toBe(E('300,00'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('622,32'), nonConfirme: 0, aVerifier: 0, total: E('622,32') });
  });

  it('CP-11 : sans confirmation, 322,32 + 322,32 non confirmés = 644,64 €', () => {
    expect(resume(calculer(2), MOIS(2)).total).toBe(E('644,64'));
  });

  it('S-231 : mois 3 sans autre geste = total 944,64 € = principal 622,32 € + non confirmé 322,32 € (origine mois 2)', () => {
    const r = calculer(3, {}, { declarations: [d1] });
    expect(resume(r, MOIS(3))).toEqual({ principal: E('622,32'), nonConfirme: E('322,32'), aVerifier: 0, total: E('944,64') });
    expect(partsDe(rapportDe(r, MOIS(3)).report.entrant)).toEqual([`${MOIS(1)}|sur|${E('300,00')}`, `${MOIS(2)}|non-confirme|${E('322,32')}`]);
  });

  it('S-231 (D-C2 option A) : une part « sûre » n\'existe que par la déclaration ; sa période d\'origine est celle qui a été déclarée', () => {
    const r = calculer(3, {}, { declarations: [d1] });
    const sures = rapportDe(r, MOIS(3)).report.entrant.filter((p) => p.statut === 'sur');
    expect(sures.map((p) => p.origine)).toEqual([MOIS(1)]);
    expect(rapportDe(r, MOIS(1)).report.declaration?.id).toBe('d1');
  });
});

describe('2C-1 — S-232 : un déficit absorbe d\'abord le sûr, puis reste un déficit (R-C3, corrigé le 11 décembre)', () => {
  const d1 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'));
  const gros = depense('gros', '2027-03-10', E('700,00'), 'divers');

  it('mois 3 avec 700,00 € hors budget : reste libre propre − 377,68 €, total 244,64 €, principal − 77,68 € (les 300,00 € sûrs absorbent d\'abord), non confirmé 322,32 € à part', () => {
    const r = calculer(3, { depenses: [gros] }, { declarations: [d1] });
    expect(rapportDe(r, MOIS(3)).report.propre).toBe(-E('377,68'));
    expect(resume(r, MOIS(3))).toEqual({ principal: -E('77,68'), nonConfirme: E('322,32'), aVerifier: 0, total: E('244,64') });
    expect(rapportDe(r, MOIS(3)).report.coupleSiConfirme).toBe(E('77,68'));
  });

  it('S-232 (a) : mois 4, le déficit de 77,68 € RESTE dans le principal : principal 244,64 €, non confirmé 322,32 € inchangé (origine mois 2), total 566,96 € ; jamais de déficit masqué', () => {
    const r = calculer(4, { depenses: [gros] }, { declarations: [d1] });
    expect(resume(r, MOIS(4))).toEqual({ principal: E('244,64'), nonConfirme: E('322,32'), aVerifier: 0, total: E('566,96') });
    expect(partsDe(rapportDe(r, MOIS(4)).report.entrant)).toEqual([`${MOIS(2)}|non-confirme|${E('322,32')}`, `${MOIS(3)}|deficit|${-E('77,68')}`]);
  });

  it('S-232 (b) : on confirme ensuite le mois 2 (622,32 €, aucun écart) : mois 3 principal 244,64 €, non confirmé 0,00 € ; mois 4 principal = total = 566,96 €', () => {
    const d2 = declaration('d2', MOIS(2), E('622,32'), 0);
    const r = calculer(4, { depenses: [gros] }, { declarations: [d1, d2] });
    expect(resume(r, MOIS(3))).toEqual({ principal: E('244,64'), nonConfirme: 0, aVerifier: 0, total: E('244,64') });
    expect(resume(r, MOIS(4))).toEqual({ principal: E('566,96'), nonConfirme: 0, aVerifier: 0, total: E('566,96') });
  });

  it('S-232 (c) : on déclare 600,00 € pour le mois 2 (écart − 22,32 €, ajustement visible) : mois 4 principal et total = 544,64 €', () => {
    const d2 = declaration('d2', MOIS(2), E('600,00'), -E('22,32'));
    const r = calculer(4, { depenses: [gros] }, { declarations: [d1, d2] });
    expect(resume(r, MOIS(4))).toEqual({ principal: E('544,64'), nonConfirme: 0, aVerifier: 0, total: E('544,64') });
  });

  it('S-232 (d) : sans aucune confirmation (S-230 + 700,00 € au mois 3) : principal − 377,68 €, non confirmé 644,64 €, total 266,96 €', () => {
    const r = calculer(3, { depenses: [gros] });
    expect(resume(r, MOIS(3))).toEqual({ principal: -E('377,68'), nonConfirme: E('644,64'), aVerifier: 0, total: E('266,96') });
  });

  it('S-232 (d) : on confirme tard le mois 1 (300,00 €) : on retrouve EXACTEMENT (a) pour le mois 3 ; on annule : retour exact à − 377,68 € / 644,64 € / 266,96 €', () => {
    const tard = calculer(3, { depenses: [gros] }, { declarations: [d1] });
    expect(resume(tard, MOIS(3))).toEqual({ principal: -E('77,68'), nonConfirme: E('322,32'), aVerifier: 0, total: E('244,64') });
    const annulee = calculer(3, { depenses: [gros] }, { declarations: [{ ...d1, annulee: true }] });
    expect(resume(annulee, MOIS(3))).toEqual({ principal: -E('377,68'), nonConfirme: E('644,64'), aVerifier: 0, total: E('266,96') });
  });

  it('R-C3 : un déficit n\'est JAMAIS imputé au non confirmé (sans aucune confirmation : non confirmé 644,64 / 644,64 / 966,96 € aux mois 3, 4, 5 ; principal − 377,68 / − 55,36 / − 55,36 €)', () => {
    const r = calculer(5, { depenses: [gros] });
    const nonConfirme = [MOIS(3), MOIS(4), MOIS(5)].map((debut) => rapportDe(r, debut).report.nonConfirme);
    expect(nonConfirme).toEqual([E('644,64'), E('644,64'), E('966,96')]);
    const principal = [MOIS(3), MOIS(4), MOIS(5)].map((debut) => rapportDe(r, debut).report.principal);
    expect(principal).toEqual([-E('377,68'), -E('55,36'), -E('55,36')]);
  });
});

describe('2C-1 — S-233, S-255, S-256, S-257, S-267 : confirmations, corrections et annulations (R-C7)', () => {
  const d1 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: t('2027-02-01') });

  it('S-233 (a) : on confirme le mois 1 APRÈS avoir vécu les mois 2 et 3 : même état exactement que S-231 (aucun mois postérieur confirmé entre-temps)', () => {
    const alheure = calculer(3, {}, { declarations: [d1] });
    const tard = calculer(3, {}, { declarations: [{ ...d1, faiteLe: t('2027-03-31') }] });
    expect(sansInstants(tard)).toEqual(sansInstants(alheure));
    expect(resume(tard, MOIS(3))).toEqual({ principal: E('622,32'), nonConfirme: E('322,32'), aVerifier: 0, total: E('944,64') });
  });

  it('S-233 (b) : une dépense oubliée de 100,00 € au mois 1 après la confirmation : les faits soutiennent 200,00 € ; mois 2 = 522,32 € ; écart signalé 100,00 € ; le confirmé de 300,00 € reste dans l\'historique', () => {
    const r = calculer(2, { depenses: [oubli('100,00')] }, { declarations: [d1] });
    expect(rapportDe(r, MOIS(1)).report.calculeAvantDeclaration).toBe(E('222,32'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('522,32'), nonConfirme: 0, aVerifier: 0, total: E('522,32') });
    const ecart = rapportDe(r, MOIS(1)).report.ecart;
    expect(ecart).toEqual({ periodeDebut: MOIS(1), confirme: E('300,00'), soutenu: E('200,00'), ecart: E('100,00'), sens: 'faits-plus-bas' });
    expect(rapportDe(r, MOIS(2)).report.ecartsOuverts).toEqual([ecart]);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.montant, h.etat])).toEqual([[E('300,00'), 'retenue']]);
  });

  it('S-257 : une dépense oubliée de 400,00 € après la confirmation : le montant soutenu par les faits passe en premier (− 100,00 €) ; mois 2 principal = 222,32 € ; écart signalé 400,00 € ; aucune suggestion d\'épargne tant que l\'écart n\'est pas résolu', () => {
    const r = calculer(2, { depenses: [oubli('400,00')] }, { declarations: [d1] });
    expect(rapportDe(r, MOIS(1)).report.calculeAvantDeclaration).toBe(-E('77,68'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('222,32'), nonConfirme: 0, aVerifier: 0, total: E('222,32') });
    expect(rapportDe(r, MOIS(1)).report.ecart).toEqual({ periodeDebut: MOIS(1), confirme: E('300,00'), soutenu: -E('100,00'), ecart: E('400,00'), sens: 'faits-plus-bas' });
    expect(rapportDe(r, MOIS(2)).report.ecartNonResolu).toBe(true);
    expect(partsDe(rapportDe(r, MOIS(2)).report.entrant)).toEqual([`${MOIS(1)}|deficit|${-E('100,00')}`]);
    expect(rapportDe(r, MOIS(1)).report.historique[0]?.declaration.montant).toBe(E('300,00'));
  });

  it('S-257 : on résout l\'écart en reconfirmant le mois 1 (nouvelle déclaration, nouvel ajustement, l\'ancienne conservée dans l\'historique)', () => {
    const d1bis = declaration('d1bis', MOIS(1), -E('100,00'), -E('22,32'), { faiteLe: t('2027-02-20'), motif: 'autre' });
    const r = calculer(2, { depenses: [oubli('400,00')] }, { declarations: [d1, d1bis] });
    expect(rapportDe(r, MOIS(1)).report.ecart).toBeNull();
    expect(rapportDe(r, MOIS(2)).report.ecartNonResolu).toBe(false);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.id, h.etat])).toEqual([['d1', 'remplacee'], ['d1bis', 'retenue']]);
  });

  it('S-267 : une dépense de 50,00 € est RETIRÉE après la confirmation (calculé 372,32 €) : les faits soutiennent 350,00 € ; mois 2 principal 622,32 € (jamais plus que le confirmé), 50,00 € À VÉRIFIER à part, total 672,32 €', () => {
    const jeu = jeuDeDepart({ depenses: [{ ...depense('retiree', '2027-01-12', E('50,00'), 'divers'), supprimee: true }] });
    const f: FaitsMoteur = { ...jeu.f, rentreesOccasionnelles: [{ id: 'cadeau', dateReelle: '2027-01-12', montant: E('50,00'), libelle: 'Cadeau' }] };
    // Avant la retraite de la dépense : calculé 322,32 € (cadeau 50,00 € − dépense 50,00 €) ; après : 372,32 € (la dépense est retirée).
    const r = calculerR(f, jeu.b, { declarations: [d1] }, 2);
    expect(rapportDe(r, MOIS(1)).report.calculeAvantDeclaration).toBe(E('372,32'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('622,32'), nonConfirme: 0, aVerifier: E('50,00'), total: E('672,32') });
    expect(rapportDe(r, MOIS(1)).report.ecart).toEqual({ periodeDebut: MOIS(1), confirme: E('300,00'), soutenu: E('350,00'), ecart: -E('50,00'), sens: 'faits-plus-haut' });
    expect(rapportDe(r, MOIS(2)).report.ecartNonResolu).toBe(true);
  });

  it('S-267 : les 50,00 € ne deviennent utilisables qu\'après une confirmation explicite (« Je confirme ces 50,00 € ») ; sans elle ils restent à vérifier', () => {
    const jeu = jeuDeDepart({ depenses: [{ ...depense('retiree', '2027-01-12', E('50,00'), 'divers'), supprimee: true }] });
    const f: FaitsMoteur = { ...jeu.f, rentreesOccasionnelles: [{ id: 'cadeau', dateReelle: '2027-01-12', montant: E('50,00'), libelle: 'Cadeau' }] };
    const sansConfirmation = calculerR(f, jeu.b, { declarations: [d1] }, 3);
    expect(resume(sansConfirmation, MOIS(3)).principal).toBe(E('622,32'));
    expect(resume(sansConfirmation, MOIS(3)).aVerifier).toBe(E('50,00'));
    const confirmee = calculerR(f, jeu.b, { declarations: [d1], confirmationsEcart: [{ id: 'c1', periodeDebut: MOIS(1) }] }, 3);
    expect(resume(confirmee, MOIS(2))).toEqual({ principal: E('672,32'), nonConfirme: 0, aVerifier: 0, total: E('672,32') });
  });

  it('S-255 : confirmation hors d\'ordre : on déclare d\'abord le mois 2 (600,00 €, ajustement − 44,64 € figé), puis le mois 1 (300,00 €) : mois 2 = 577,68 €, écart signalé 22,32 €, jamais absorbé', () => {
    const d2 = declaration('d2', MOIS(2), E('600,00'), -E('44,64'), { faiteLe: t('2027-02-28') });
    const d1tard = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: t('2027-04-10') });
    const r = calculer(3, {}, { declarations: [d2, d1tard] });
    expect(rapportDe(r, MOIS(2)).report.ajustements.map((a) => a.montant)).toEqual([-E('44,64')]);
    expect(rapportDe(r, MOIS(2)).report.calculeAvantDeclaration).toBe(E('622,32'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('577,68'), nonConfirme: 0, aVerifier: 0, total: E('577,68') });
    expect(rapportDe(r, MOIS(2)).report.ecart).toEqual({ periodeDebut: MOIS(2), confirme: E('600,00'), soutenu: E('577,68'), ecart: E('22,32'), sens: 'faits-plus-bas' });
  });

  it('S-255 : à l\'heure (mois 1 à 300,00 €, puis mois 2 à 600,00 €, ajustement − 22,32 €) : mois 2 = 600,00 €, écart 0,00 €', () => {
    const d1h = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: t('2027-02-01') });
    const d2h = declaration('d2', MOIS(2), E('600,00'), -E('22,32'), { faiteLe: t('2027-03-01') });
    const r = calculer(2, {}, { declarations: [d1h, d2h] });
    expect(resume(r, MOIS(2)).total).toBe(E('600,00'));
    expect(rapportDe(r, MOIS(2)).report.ecart).toBeNull();
  });

  it('S-256 : annuler une confirmation = ne l\'avoir jamais saisie (l\'ajustement part avec elle) : retour exact à S-230 ; on la saisit de nouveau : retour exact à S-231', () => {
    const jamais = calculer(3);
    const annulee = calculer(3, {}, { declarations: [{ ...d1, annulee: true }] });
    expect(sansHistorique(annulee)).toEqual(sansHistorique(jamais));
    expect(resume(annulee, MOIS(2))).toEqual({ principal: E('322,32'), nonConfirme: E('322,32'), aVerifier: 0, total: E('644,64') });
    expect(rapportDe(annulee, MOIS(1)).report.ajustements).toEqual([]);
    const ressaisie = calculer(3, {}, { declarations: [{ ...d1, annulee: true }, { ...d1, id: 'd1-bis' }] });
    const direct = calculer(3, {}, { declarations: [{ ...d1, id: 'd1-bis' }] });
    expect(sansHistorique(ressaisie)).toEqual(sansHistorique(direct));
    expect(resume(ressaisie, MOIS(2)).total).toBe(E('622,32'));
  });

  it('S-256 (avec S-232) : annuler fait passer le principal de − 77,68 € à − 377,68 € et le total de 244,64 € à 266,96 € (+ 22,32 € : l\'ajustement retiré) ; les déplacements déjà faits ne bougent pas', () => {
    const gros = depense('gros', '2027-03-10', E('700,00'), 'divers');
    const dep = versEpargne('300,00', '2027-02-10');
    const avec = calculer(3, { depenses: [gros], deplacements: [dep] }, { declarations: [d1] });
    const sansConf = calculer(3, { depenses: [gros], deplacements: [dep] }, { declarations: [{ ...d1, annulee: true }] });
    expect(rapportDe(avec, MOIS(3)).budgets.deplacements).toEqual(rapportDe(sansConf, MOIS(3)).budgets.deplacements);
    expect(resume(sansConf, MOIS(3)).total! - resume(avec, MOIS(3)).total!).toBe(E('22,32'));
  });
});

describe('2C-1 — S-54, S-234, S-258 : les trois façons de traiter un déficit (R10.6)', () => {
  const regles54: RegleRecurrente[] = [
    { ...mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28) },
    { ...mensuelle('loyer', 'charge', 'Loyer', E('1 500,00'), 5), categorie: 'logement' },
  ];
  const f54: FaitsMoteur = faits({ regles: regles54 });
  const b54 = (supplement: Partial<FaitsBudgets> = {}): FaitsBudgets => ({
    budgets: [budget('b400', E('400,00'), ['courses'])],
    depenses: [depense('h', '2027-01-20', E('250,00'), 'divers')],
    ...supplement,
  });
  const calculer54 = (b: FaitsBudgets, r: FaitsReport = sans()) => {
    const resultat = calculerR(f54, b, r, 3);
    expect(verifierInvariantsReport(f54, b, r, resultat, { jusquau: FIN(3), aujourdhui: FIN(3) })).toEqual([]);
    return resultat;
  };

  it('S-54 : revenus 2 000,00 €, charges 1 500,00 €, budget 400,00 €, hors budget 250,00 € : reste libre − 150,00 € avec ses causes (la dépense hors budget de 250,00 €)', () => {
    const r = calculer54(b54());
    expect(rapportDe(r, MOIS(1)).report.propre).toBe(-E('150,00'));
    expect(rapportDe(r, MOIS(1)).report.causes).toEqual([{ code: 'depenses-hors-budget', montant: E('250,00') }]);
  });

  it('S-54 (reporté) : mois suivant (propre 100,00 €) : − 50,00 € reportés, le déficit est dans le montant principal', () => {
    const r = calculer54(b54());
    expect(resume(r, MOIS(2))).toEqual({ principal: -E('50,00'), nonConfirme: 0, aVerifier: 0, total: -E('50,00') });
  });

  it('S-54 (couvert par l\'épargne) : un apport d\'épargne de 150,00 € au mois suivant : + 100,00 €', () => {
    const apport = deplacement('apport', '2027-02-10', E('150,00'), EPARGNE, RESTE_LIBRE);
    const r = calculer54(b54({ deplacements: [apport] }));
    expect(resume(r, MOIS(2)).principal).toBe(E('100,00'));
    expect(resume(r, MOIS(2)).total).toBe(E('100,00'));
  });

  it('S-54 (non reporté) : un ajustement visible de 150,00 € avec motif : mois suivant + 100,00 €', () => {
    const r = calculer54(b54(), { traitementsDeficit: [nonReporte('n1', MOIS(1), E('150,00'))] });
    expect(rapportDe(r, MOIS(1)).report.ajustements).toEqual([{ id: 'n1', genre: 'deficit-non-reporte', montant: E('150,00'), motif: 'couvert-autrement-hors-kombien' }]);
    expect(rapportDe(r, MOIS(1)).report.total).toBe(0);
    expect(resume(r, MOIS(2))).toEqual({ principal: E('100,00'), nonConfirme: 0, aVerifier: 0, total: E('100,00') });
  });

  it('S-234 : déficit non reporté, puis correction qui l\'aggrave (+ 70,00 € de dépenses au mois 1) : déficit − 220,00 €, l\'ajustement reste 150,00 €, mois suivant 30,00 € (les 70,00 € sont reportés)', () => {
    const b = b54({ depenses: [depense('h', '2027-01-20', E('250,00'), 'divers'), depense('h2', '2027-01-22', E('70,00'), 'divers')] });
    const r = calculer54(b, { traitementsDeficit: [nonReporte('n1', MOIS(1), E('150,00'))] });
    expect(rapportDe(r, MOIS(1)).report.propre).toBe(-E('220,00'));
    expect(rapportDe(r, MOIS(1)).report.ajustements[0]?.montant).toBe(E('150,00'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('30,00'), nonConfirme: 0, aVerifier: 0, total: E('30,00') });
  });

  it('S-258 : une correction qui AMÉLIORE le déficit (− 70,00 € de dépenses : déficit − 80,00 €) : l\'ajustement reste 150,00 € mais ne couvre que 80,00 € ; 70,00 € sont À VÉRIFIER à part : principal 100,00 €, à vérifier 70,00 €, total 170,00 €', () => {
    const b = b54({ depenses: [depense('h', '2027-01-20', E('180,00'), 'divers')] });
    const r = calculer54(b, { traitementsDeficit: [nonReporte('n1', MOIS(1), E('150,00'))] });
    expect(rapportDe(r, MOIS(1)).report.propre).toBe(-E('80,00'));
    expect(resume(r, MOIS(2))).toEqual({ principal: E('100,00'), nonConfirme: 0, aVerifier: E('70,00'), total: E('170,00') });
    expect(partsDe(rapportDe(r, MOIS(2)).report.entrant)).toEqual([`${MOIS(1)}|a-verifier|${E('70,00')}`]);
    expect(rapportDe(r, MOIS(2)).report.ecartNonResolu).toBe(true);
  });

  it('S-258 : les 70,00 € ne deviennent utilisables qu\'avec une confirmation explicite (« Je confirme ces 70,00 € »)', () => {
    const b = b54({ depenses: [depense('h', '2027-01-20', E('180,00'), 'divers')] });
    const r = calculer54(b, { traitementsDeficit: [nonReporte('n1', MOIS(1), E('150,00'))], confirmationsEcart: [{ id: 'c1', periodeDebut: MOIS(1) }] });
    expect(resume(r, MOIS(2))).toEqual({ principal: E('170,00'), nonConfirme: 0, aVerifier: 0, total: E('170,00') });
  });

  it('R10.6 : un ajustement « non reporté » ne peut JAMAIS faire apparaître de l\'argent : sans déficit, tout son montant est à vérifier', () => {
    const b = b54({ depenses: [] });
    const r = calculer54(b, { traitementsDeficit: [nonReporte('n1', MOIS(1), E('40,00'), 'montant-saisi-par-erreur')] });
    expect(rapportDe(r, MOIS(1)).report.propre).toBe(E('100,00'));
    expect(resume(r, MOIS(1))).toEqual({ principal: E('100,00'), nonConfirme: 0, aVerifier: E('40,00'), total: E('140,00') });
  });

  it('R10.6 : un « non reporté » annulé n\'a jamais existé', () => {
    const r1 = calculer54(b54(), { traitementsDeficit: [nonReporte('n1', MOIS(1), E('150,00'), 'autre', true)] });
    const r2 = calculer54(b54());
    expect(sansHistorique(r1)).toEqual(sansHistorique(r2));
  });
});

describe('2C-1 — S-235, S-259 : première période partielle (R-C4 point 4, D-C5 = A)', () => {
  const base = (regles: RegleRecurrente[]): FaitsMoteur => ({ ...faits({ regles }), debutSuivi: '2027-01-18' });
  const b: FaitsBudgets = { budgets: [] };

  it('S-235 : suivi commencé le 18 : le reste libre (3 460,00 €) est reporté comme NON CONFIRMÉ avec la mention « suivi commencé le 18 », jamais présenté comme un cycle complet', () => {
    const f = base([mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28), { ...mensuelle('internet', 'charge', 'Internet', E('40,00'), 20), categorie: 'internet' }]);
    const r = calculerR(f, b, {}, 3);
    const janvier = rapportDe(r, MOIS(1)).report;
    expect(janvier.mention).toEqual({ genre: 'suivi-commence-le', date: '2027-01-18' });
    expect(janvier.propre).toBe(E('3 460,00'));
    expect(rapportDe(r, MOIS(2)).report.mention).toBeNull();
    expect(resume(r, MOIS(2))).toEqual({ principal: E('3 460,00'), nonConfirme: E('3 460,00'), aVerifier: 0, total: E('6 920,00') });
    expect(partsDe(rapportDe(r, MOIS(2)).report.entrant)).toEqual([`${MOIS(1)}|non-confirme|${E('3 460,00')}`]);
  });

  it('S-259 : première période partielle en déficit (charges 120,00 € et aucun revenu depuis le début du suivi) : − 120,00 € « suivi commencé le 18 » ; mois suivant : le déficit est dans le montant principal (3 380,00 − 120,00 = 3 260,00 €), jamais « non confirmé, donc à part »', () => {
    const f = base([mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 5), { ...mensuelle('abonnement', 'charge', 'Abonnement', E('120,00'), 20), categorie: 'abonnements' }]);
    const r = calculerR(f, b, {}, 3);
    expect(rapportDe(r, MOIS(1)).report.propre).toBe(-E('120,00'));
    expect(rapportDe(r, MOIS(1)).report.mention).toEqual({ genre: 'suivi-commence-le', date: '2027-01-18' });
    expect(resume(r, MOIS(2))).toEqual({ principal: E('3 260,00'), nonConfirme: 0, aVerifier: 0, total: E('3 260,00') });
    expect(partsDe(rapportDe(r, MOIS(2)).report.entrant)).toEqual([`${MOIS(1)}|deficit|${-E('120,00')}`]);
  });
});

describe('2C-1 — S-207 : actualisation après une longue absence, report chaîné (R20.5)', () => {
  const camille: RegleRecurrente[] = [
    regle('salaire', 'revenu', 'Salaire', E('2 000,00'), { type: 'mensuelle', ancrage: '2020-01-28' }, { precision: 'approximatif' }),
    { ...mensuelle('loyer', 'charge', 'Loyer', E('650,00'), 5), categorie: 'logement' },
    { ...regle('electricite', 'charge', 'Électricité', E('80,00'), { type: 'mensuelle', ancrage: '2020-01-12' }, { precision: 'approximatif' }), categorie: 'energie' },
    { ...mensuelle('internet', 'charge', 'Internet', E('30,00'), 20), categorie: 'internet' },
    { ...regle('assurance-auto', 'charge', 'Assurance auto', E('90,00'), { type: 'trimestrielle', ancrage: '2020-01-10' }), categorie: 'assurance' },
    { ...mensuelle('credit-voiture', 'credit', 'Crédit voiture', E('220,00'), 10, { derniereEcheance: '2027-03-10' }), categorie: 'credit' },
    mensuelle('epargne', 'epargne', 'Épargne prévue', E('100,00'), 1),
  ];
  const b: FaitsBudgets = {
    budgets: [
      budget('courses', E('300,00'), ['courses'], { debut: '2027-03-01' }),
      budget('loisirs', E('80,00'), ['loisirs'], { debut: '2027-03-01' }),
      budget('provision', E('40,00'), ['provision'], { debut: '2027-03-01' }),
    ],
  };
  const f: FaitsMoteur = {
    ...faits({ regles: camille }),
    debutSuivi: '2027-03-01',
    rentreesOccasionnelles: [{ id: 'cadeau', dateReelle: '2027-03-14', montant: E('50,00'), libelle: 'Cadeau' }],
  };

  it('S-207 : mars 550,00 € (fait) ; avril : reste libre propre 630,00 €, report de mars 550,00 € non confirmé affiché à part, total 1 180,00 €', () => {
    const r = calculerR(f, b, {}, 4);
    expect(rapportDe(r, MOIS(3)).report.propre).toBe(E('550,00'));
    expect(rapportDe(r, MOIS(4)).report.propre).toBe(E('630,00'));
    expect(resume(r, MOIS(4))).toEqual({ principal: E('630,00'), nonConfirme: E('550,00'), aVerifier: 0, total: E('1 180,00') });
  });

  it('S-207 (c) : retour après trois mois d\'absence (juillet) : avril 630,00 €, mai 720,00 €, juin 720,00 € préparés dans l\'ordre ; principal de juillet 630,00 € ; report non confirmé 550 + 630 + 720 + 720 = 2 620,00 € à part ; total 3 250,00 € ; rien n\'est présenté comme sûr', () => {
    const r = calculerR(f, b, {}, 7);
    expect([MOIS(4), MOIS(5), MOIS(6)].map((d) => rapportDe(r, d).report.propre)).toEqual([E('630,00'), E('720,00'), E('720,00')]);
    expect(resume(r, MOIS(7))).toEqual({ principal: E('630,00'), nonConfirme: E('2 620,00'), aVerifier: 0, total: E('3 250,00') });
    for (const bilan of r.periodes) {
      expect(bilan.report.sortant.some((p) => p.statut === 'sur')).toBe(false);
    }
  });

  it('S-207 (d) : AUCUNE dépense, confirmation ni ajustement n\'est créé par le report (les opérations enregistrées ne changent jamais)', () => {
    const r = calculerR(f, b, {}, 7);
    expect(r.depensesHorsPeriodes).toEqual([]);
    for (const bilan of r.periodes) {
      expect(bilan.budgets.depenses).toEqual([]);
      expect(bilan.report.ajustements).toEqual([]);
      expect(bilan.report.declaration).toBeNull();
    }
  });
});
