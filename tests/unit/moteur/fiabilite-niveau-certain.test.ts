import { describe, expect, it } from 'vitest';
import { calculerBilansAvecReport, type FaitsReport, type ResultatFiabilite } from '../../../src/engine/index';
import { E } from './aides';
import { declaration } from './aides-report';
import { FIN, MOIS, calculerF, confirmer, depense, faitsJeuDeDepart, jeuConfirme, mensuelle, mois, reglesAvec, toutRecu } from './aides-fiabilite';

// LOT 2C-2 — LE NIVEAU « CERTAIN » (groupe G3, règle R19.2, décisions D-C22, D-C24, D-C25 = A). Tests écrits AVANT le code.
// « Certain » : tous les montants qui entrent dans le calcul sont confirmés (reçus, payés), les quatre catégories sont complètes, les dépenses sont
// à jour à la date du calcul et aucune incohérence n'existe. Une condition de moins et le niveau tombe. Sans l'option `niveauCertain`
// (désactivée par défaut), RIEN ne change : le niveau n'est jamais « certain » et aucune part n'est rendue sûre.

const sansFiabilite = (resultat: ResultatFiabilite): unknown =>
  JSON.parse(JSON.stringify(resultat, (cle, valeur: unknown) => (cle === 'fiabiliteDetaillee' ? undefined : valeur))) as unknown;

describe('G3 — « certain » : toutes les conditions de R19.2, une à une', () => {
  it('tout est reçu et payé, les quatre catégories sont complètes, les dépenses sont à jour, aucune incohérence → « certain », « calculé avec des montants confirmés »', () => {
    const { f, b, r } = jeuConfirme([1]);
    const p = mois(calculerF(f, b, r, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain).toEqual({
      montantsConfirmes: true,
      categoriesCompletes: true,
      depensesAJour: true,
      aucuneIncoherence: true,
      periodeReelle: true,
    });
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32'), niveau: 'certain' });
  });

  it('un montant ESTIMÉ (EDF « environ 90,00 € », jamais payé) → plus « certain » : probable', () => {
    const edf = { ...mensuelle('edf', 'charge', 'EDF', E('90,00'), 12, { precision: 'approximatif' }), categorie: 'energie' };
    const f = toutRecu(faitsJeuDeDepart({ regles: reglesAvec([edf]) }), [1], ['edf']);
    const p = mois(calculerF(f, jeuConfirme([1]).b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ valeur: E('322,32'), niveau: 'probable' });
  });

  it('un revenu ATTENDU NON REÇU (le salaire n\'est pas arrivé) → plus « certain » : probable', () => {
    const f = toutRecu(faitsJeuDeDepart(), [1], ['salaire']);
    const p = mois(calculerF(f, jeuConfirme([1]).b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
    expect(p.fiabiliteDetaillee.propre.niveau).toBe('probable');
  });

  it('une charge ATTENDUE NON PAYÉE (le loyer) → plus « certain » : probable', () => {
    const f = toutRecu(faitsJeuDeDepart(), [1], ['loyer']);
    const p = mois(calculerF(f, jeuConfirme([1]).b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
    expect(p.fiabiliteDetaillee.propre.niveau).toBe('probable');
  });

  it('une épargne PRÉVUE mais non versée est un montant prévu, pas confirmé → plus « certain » (lecture prudente de R19.2, à faire confirmer)', () => {
    const f = toutRecu(faitsJeuDeDepart(), [1], ['epargne']);
    const p = mois(calculerF(f, jeuConfirme([1]).b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
    expect(p.fiabiliteDetaillee.propre.niveau).toBe('probable');
  });

  it('une catégorie À COMPLÉTER (l\'épargne) → calcul partiel : le niveau est « insuffisant », jamais « certain » ni « probable »', () => {
    const { f, b } = jeuConfirme([1]);
    const p = mois(calculerF({ ...f, completude: { revenus: 'complete', charges: 'complete', budgets: 'complete', epargne: 'a-completer' } }, b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain.categoriesCompletes).toBe(false);
    expect(p.fiabiliteDetaillee.propre.niveau).toBe('insuffisant');
  });

  it('des dépenses NON À JOUR (aucune confirmation) → plus « certain » : probable, « d\'après vos dépenses saisies »', () => {
    const { f, b } = jeuConfirme([1], []);
    const p = mois(calculerF(f, b, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain.depensesAJour).toBe(false);
    expect(p.fiabiliteDetaillee.propre.niveau).toBe('probable');
  });

  it('une confirmation qui TOMBE (dépense ajoutée après dans sa couverture) → plus « certain »', () => {
    const { f, b } = jeuConfirme([1]);
    const tardive = depense('oubli', '2027-01-20', E('12,00'), 'divers', { modifieeLe: '2027-02-05T08:00:00Z' });
    const p = mois(calculerF(f, { ...b, depenses: [tardive] }, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.conditionsCertain.depensesAJour).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ valeur: E('310,32'), niveau: 'probable' });
  });

  it('une INCOHÉRENCE (K2 : les parts d\'une dépense ne font pas son total) → période « à vérifier » : « insuffisant », jamais « certain »', () => {
    const { f, b } = jeuConfirme([1]);
    const incoherente = depense('ticket', '2027-01-10', E('10,00'), 'divers', { montant: E('12,00') });
    const p = mois(calculerF(f, { ...b, depenses: [incoherente], confirmations: [confirmer(1, FIN(1), '2027-02-05T08:00:00Z')] }, {}, 1, { niveauCertain: true }), 1);
    expect(p.aVerifier).toBe(true);
    expect(p.fiabiliteDetaillee.conditionsCertain.aucuneIncoherence).toBe(false);
    expect(p.fiabiliteDetaillee.propre.niveau).toBe('insuffisant');
  });
});

describe('G3 — le total (report compris) n\'est « certain » que si le report est SÛR (S-238, D-C22, D-C24)', () => {
  it('mois 1 non confirmé, mois 2 certain : la période du mois 2 est certaine, son total ne l\'est pas (une part non confirmée est portée)', () => {
    const { f, b, r } = jeuConfirme([1, 2], [2]);
    const m2 = mois(calculerF(f, b, r, 2, { niveauCertain: true }), 2);
    expect(m2.fiabiliteDetaillee.propre.niveau).toBe('certain');
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', niveau: 'probable' });
  });

  it('une somme À VÉRIFIER dans le report (déclaré 300,00 € alors que les faits soutiennent 322,32 €) → le total n\'est pas « certain »', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const r: FaitsReport = { declarations: [declaration('d1', MOIS(1), E('300,00'), null, { faiteLe: '2027-02-01T10:00:00Z' })] };
    const m2 = mois(calculerF(f, b, r, 2, { niveauCertain: true }), 2);
    expect(m2.report.aVerifier).toBe(E('22,32'));
    expect(m2.fiabiliteDetaillee.total.niveau).not.toBe('certain');
  });

  it('un report INCONNU (mois 1 : liste d\'épargne à compléter, donc une borne) → le total du mois 2 est « insuffisant » (une borne ou un calcul partiel), jamais « certain »', () => {
    const base = jeuConfirme([1, 2]);
    const f = { ...base.f, completude: { revenus: 'complete', charges: 'complete', budgets: 'complete', epargne: [{ etat: 'a-completer', depuis: '2020-01-01' }, { etat: 'complete', depuis: MOIS(2) }] } } as const;
    const m2 = mois(calculerF(f as typeof base.f, base.b, base.r, 2, { niveauCertain: true }), 2);
    expect(m2.fiabiliteDetaillee.propre.niveau).toBe('certain');
    expect(m2.fiabiliteDetaillee.total.niveau).toBe('insuffisant');
  });

  it('un DÉFICIT confirmé est « certain » comme un autre montant, et reste dans le montant principal (jamais masqué par le niveau)', () => {
    const { f, b } = jeuConfirme([1]);
    const gros = depense('gros-achat', '2027-01-15', E('1 000,00'), 'divers', { modifieeLe: '2027-01-15T10:00:00Z' });
    const p = mois(calculerF(f, { ...b, depenses: [gros] }, {}, 1, { niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: -E('677,68'), niveau: 'certain', deficitCertain: false });
    expect(p.report.sortant).toEqual([{ origine: MOIS(1), montant: -E('677,68'), statut: 'deficit' }]);
  });
});

describe('G3 — D-C25 = A : sans l\'option, RIEN ne change', () => {
  it('sans `niveauCertain`, une période entièrement confirmée n\'est jamais « certain » (probable au mieux) et n\'a aucune part sûre', () => {
    const { f, b, r } = jeuConfirme([1, 2]);
    const res = calculerF(f, b, r, 2);
    expect(mois(res, 1).fiabiliteDetaillee.propre.niveau).toBe('probable');
    expect(mois(res, 2).fiabiliteDetaillee.total.niveau).toBe('probable');
    expect(mois(res, 1).report.sortant).toEqual([{ origine: MOIS(1), montant: E('322,32'), statut: 'non-confirme' }]);
    expect(mois(res, 2).report).toMatchObject({ principal: E('322,32'), nonConfirme: E('322,32') });
  });

  it('le résultat des temps 2A, 2B et du report est IDENTIQUE au calcul sans ce lot (champ par champ, au caractère près), à part le nouveau champ `fiabiliteDetaillee`', () => {
    const { f, b, r } = jeuConfirme([1, 2, 3], [1, 3]);
    const avant = calculerBilansAvecReport(f, b, r, { jusquau: FIN(3), aujourdhui: FIN(3) });
    expect(sansFiabilite(calculerF(f, b, r, 3))).toEqual(JSON.parse(JSON.stringify(avant)));
  });

  it('AVEC l\'option, les montants des temps 2A et 2B ne bougent pas non plus : seule la répartition principal / non confirmé peut changer, et seulement par R-C2 cas 1', () => {
    const { f, b, r } = jeuConfirme([1, 2, 3], [1, 3]);
    const sans = calculerBilansAvecReport(f, b, r, { jusquau: FIN(3), aujourdhui: FIN(3) });
    const avec = calculerF(f, b, r, 3, { niveauCertain: true });
    sans.periodes.forEach((p, i) => {
      const q = avec.periodes[i]!;
      const { report: reportSans, ...resteSans } = p;
      const { report: reportAvec, fiabiliteDetaillee: _fiabilite, ...resteAvec } = q;
      expect(JSON.parse(JSON.stringify(resteAvec))).toEqual(JSON.parse(JSON.stringify(resteSans)));
      expect(reportAvec.total).toBe(reportSans.total);
      expect(reportAvec.propre).toBe(reportSans.propre);
    });
    // Le mois 1 est certain : sa part devient sûre (principal du mois 2 = 644,64 − 0 ; non confirmé = 0). Le mois 2 ne l'est pas : sa part reste non confirmée pour le mois 3.
    expect(mois(avec, 2).report).toMatchObject({ principal: E('644,64'), nonConfirme: 0 });
    expect(mois(avec, 3).report.nonConfirme).toBe(E('322,32'));
  });
});
