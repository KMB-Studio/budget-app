import { describe, expect, it } from 'vitest';
import {
  calculerBilansAvecBudgets,
  calculerBilansAvecReport,
  ErreurMoteur,
  type FaitsBudgets,
  type FaitsMoteur,
  type FaitsReport,
  type OptionsCalcul,
  type ReglagePeriode,
} from '../../../src/engine/index';
import { avecRecus, E, recu } from './aides';
import { budgetsJeuDeDepart, depense, faitsJeuDeDepart } from './aides-budgets';
import { deplacement, EPARGNE, RESTE_LIBRE } from './aides-deplacements';
import {
  calculerR,
  declaration,
  geler,
  jeuDeDepart,
  jusquaMois,
  melangeur,
  MOIS,
  nonReporte,
  partsDe,
  rapportDe,
  resume,
  sansHistorique,
  verifierInvariantsReport,
} from './aides-report';

// LOT 2C-1 — GARDE-FOUS DU REPORT. Tests écrits AVANT le code. Le moteur refuse et explique, il ne répare jamais ; il ne modifie jamais ses
// entrées ; un report inconnu n'est JAMAIS un zéro (R-C4, D-C4) ; l'ordre dans lequel les faits sont donnés ne change rien (P-3).

const t = (jour: string, heure = '10:00:00'): string => `${jour}T${heure}Z`;

function refuse(r: FaitsReport, mois = 3): void {
  const { f, b } = jeuDeDepart();
  expect(() => calculerR(f, b, r, mois)).toThrow(ErreurMoteur);
}

function accepte(r: FaitsReport, mois = 3) {
  const { f, b } = jeuDeDepart();
  const resultat = calculerR(f, b, r, mois);
  expect(verifierInvariantsReport(f, b, r, resultat, jusquaMois(mois))).toEqual([]);
  return resultat;
}

describe('2C-1 — validations : le moteur refuse et explique, il ne répare jamais', () => {
  it('une déclaration dont la date n\'est pas le début d\'une période est refusée (jamais décalée à la période voisine)', () => {
    refuse({ declarations: [declaration('d', '2027-02-15', E('100,00'), null)] });
  });

  it('une déclaration ou un traitement dont la date n\'est pas une date du calendrier est refusé', () => {
    refuse({ declarations: [declaration('d', '2027-02-30', E('100,00'), null)] });
    refuse({ traitementsDeficit: [nonReporte('n', 'février', E('10,00'))] });
  });

  it('deux déclarations avec le même identifiant sont refusées (même période ou non)', () => {
    refuse({ declarations: [declaration('d', MOIS(1), E('100,00'), null), declaration('d', MOIS(2), E('200,00'), null)] });
  });

  it('deux traitements, ou deux confirmations, avec le même identifiant sont refusés', () => {
    refuse({ traitementsDeficit: [nonReporte('n', MOIS(1), E('10,00')), nonReporte('n', MOIS(2), E('10,00'))] });
    refuse({ confirmationsEcart: [{ id: 'c', periodeDebut: MOIS(1) }, { id: 'c', periodeDebut: MOIS(2) }] });
  });

  it('un montant, un ajustement ou un traitement qui n\'est pas un nombre entier de centimes est refusé', () => {
    refuse({ declarations: [declaration('d', MOIS(1), 123.5, null)] });
    refuse({ declarations: [declaration('d', MOIS(1), 100, 0.5, { motif: 'autre' })] });
    refuse({ declarations: [declaration('d', MOIS(1), Number.NaN, null)] });
    refuse({ traitementsDeficit: [nonReporte('n', MOIS(1), 10.5)] });
  });

  it('un traitement « ne pas reporter » de montant nul ou négatif est refusé (il se ressaisit, il ne se soustrait pas)', () => {
    refuse({ traitementsDeficit: [nonReporte('n', MOIS(1), 0)] });
    refuse({ traitementsDeficit: [nonReporte('n', MOIS(1), -E('10,00'))] });
  });

  it('un ajustement non nul SANS motif est refusé (R10.5 : un ajustement est toujours visible et expliqué) ; un motif inconnu aussi', () => {
    refuse({ declarations: [declaration('d', MOIS(1), E('300,00'), -E('22,32'), { motif: null })] });
    refuse({ declarations: [declaration('d', MOIS(1), E('300,00'), -E('22,32'), { motif: 'parce-que' as never })] });
    refuse({ traitementsDeficit: [{ id: 'n', periodeDebut: MOIS(1), montant: E('10,00'), motif: 'au-hasard' as never }] });
  });

  it('un ajustement nul ou absent n\'exige aucun motif', () => {
    accepte({ declarations: [declaration('d', MOIS(1), E('322,32'), 0, { motif: null })] });
    accepte({ declarations: [declaration('d', MOIS(1), E('322,32'), null, { motif: null })] });
  });

  it('une déclaration dont l\'instant n\'est pas lisible est refusée (l\'ordre des déclarations d\'une même période en dépend)', () => {
    refuse({ declarations: [declaration('d', MOIS(1), E('100,00'), null, { faiteLe: 'hier' })] });
  });

  it('un montant déclaré nul est valable : il vaut « il ne me reste rien » et ne crée AUCUNE part (jamais une part de montant nul)', () => {
    const r = accepte({ declarations: [declaration('d', MOIS(1), 0, -E('322,32'))] }, 2);
    expect(rapportDe(r, MOIS(1)).report.total).toBe(0);
    expect(rapportDe(r, MOIS(1)).report.sortant).toEqual([]);
    expect(resume(r, MOIS(2))).toEqual({ principal: E('322,32'), nonConfirme: 0, aVerifier: 0, total: E('322,32') });
  });
});

describe('2C-1 — ce qui est hors des périodes calculées est listé, jamais perdu, jamais compté', () => {
  const { f, b } = jeuDeDepart();

  it('une déclaration avant le début du suivi ou après la dernière période : conservée dans une liste à part avec sa raison, aucun chiffre ne change', () => {
    const avant = calculerR(f, b, {}, 3);
    const r: FaitsReport = {
      declarations: [declaration('trop-tot', '2026-06-01', E('999,00'), null), declaration('trop-tard', MOIS(4), E('999,00'), null)],
      traitementsDeficit: [nonReporte('nr-tard', MOIS(5), E('10,00'))],
    };
    const apres = calculerR(f, b, r, 3);
    expect(sansHistorique(apres)).toEqual(sansHistorique(avant));
    expect(apres.declarationsHorsPeriodes.map((d) => [d.id, d.raison])).toEqual([
      ['trop-tot', 'avant-le-debut-du-suivi'],
      ['trop-tard', 'apres-les-periodes-calculees'],
    ]);
    expect(apres.traitementsHorsPeriodes.map((d) => [d.id, d.raison])).toEqual([['nr-tard', 'apres-les-periodes-calculees']]);
    expect(avant.declarationsHorsPeriodes).toEqual([]);
  });

  it('la même déclaration, quand le calcul s\'allonge jusqu\'à sa période : elle est prise en compte (rien n\'a été perdu)', () => {
    // Calculé 1 289,28 € à la fin du mois 4 : l'utilisateur dit 1 000,00 €, l'ajustement visible figé est − 289,28 €.
    const r: FaitsReport = { declarations: [declaration('d4', MOIS(4), E('1 000,00'), -E('289,28'))] };
    expect(calculerR(f, b, r, 3).declarationsHorsPeriodes.map((d) => d.id)).toEqual(['d4']);
    const long = calculerR(f, b, r, 4);
    expect(long.declarationsHorsPeriodes).toEqual([]);
    expect(rapportDe(long, MOIS(4)).report.total).toBe(E('1 000,00'));
  });
});

describe('2C-1 — P-9 : le report ne modifie jamais ses entrées ; P-3 : l\'ordre des faits ne change rien', () => {
  const gros = depense('gros', '2027-01-20', E('450,00'), 'divers');
  const faitsReport = (): FaitsReport => ({
    declarations: [
      declaration('d1', MOIS(1), E('100,00'), -E('50,00'), { faiteLe: t('2027-02-01') }),
      declaration('d1bis', MOIS(1), E('150,00'), -E('50,00'), { faiteLe: t('2027-02-02') }),
      declaration('d2', MOIS(2), E('400,00'), -E('44,64'), { faiteLe: t('2027-03-01') }),
      declaration('d3', MOIS(3), E('999,00'), null, { faiteLe: t('2027-04-01'), annulee: true }),
    ],
    traitementsDeficit: [nonReporte('n1', MOIS(1), E('100,00')), nonReporte('n2', MOIS(1), E('20,00'), 'autre', true)],
    confirmationsEcart: [{ id: 'c1', periodeDebut: MOIS(1) }, { id: 'c2', periodeDebut: MOIS(2), annulee: true }],
  });

  it('P-9 : des faits GELÉS sont calculés sans erreur et ne changent pas d\'un octet (le moteur n\'écrit jamais dans ses entrées)', () => {
    const { f, b } = jeuDeDepart({ depenses: [gros] });
    const r = faitsReport();
    const avant = JSON.stringify([f, b, r]);
    geler(f);
    geler(b);
    geler(r);
    const resultat = calculerR(f, b, r, 4);
    expect(JSON.stringify([f, b, r])).toBe(avant);
    expect(verifierInvariantsReport(f, b, r, resultat, jusquaMois(4))).toEqual([]);
  });

  it('P-9 : le résultat ne partage aucun objet avec les entrées (modifier le résultat ne peut pas toucher les faits)', () => {
    const { f, b } = jeuDeDepart({ depenses: [gros] });
    const r = faitsReport();
    const resultat = calculerR(f, b, r, 3);
    const avant = JSON.stringify(r);
    for (const bilan of resultat.periodes) {
      for (const h of bilan.report.historique) {
        (h.declaration as { montant: number }).montant = 1;
      }
    }
    expect(JSON.stringify(r)).toBe(avant);
  });

  it('P-3 : 40 ordres différents des déclarations, des traitements et des confirmations donnent exactement le même résultat', () => {
    const { f, b } = jeuDeDepart({ depenses: [gros] });
    const reference = calculerR(f, b, faitsReport(), 4);
    const hasard = melangeur(2027);
    const melanger = <T,>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const j = Math.floor(hasard() * (i + 1));
        [copie[i], copie[j]] = [copie[j]!, copie[i]!];
      }
      return copie;
    };
    for (let essai = 0; essai < 40; essai++) {
      const base = faitsReport();
      const r: FaitsReport = {
        declarations: melanger(base.declarations ?? []),
        traitementsDeficit: melanger(base.traitementsDeficit ?? []),
        confirmationsEcart: melanger(base.confirmationsEcart ?? []),
      };
      expect(calculerR(f, b, r, 4)).toEqual(reference);
    }
  });

  it('un tableau de faits absent ou vide est la même chose : « aucun fait de report »', () => {
    const { f, b } = jeuDeDepart();
    const a = calculerR(f, b, {}, 3);
    expect(calculerR(f, b, { declarations: [], traitementsDeficit: [], confirmationsEcart: [] }, 3)).toEqual(a);
  });

  it('les temps 2A et 2B ne bougent JAMAIS : chaque période du report est exactement la période du moteur des budgets + le champ « report », le reste du résultat est identique', () => {
    const { f, b } = jeuDeDepart({ depenses: [gros] });
    const avec = calculerR(f, b, faitsReport(), 4);
    const sans = calculerBilansAvecBudgets(f, b, jusquaMois(4));
    const { periodes: periodesAvec, declarationsHorsPeriodes: _d, traitementsHorsPeriodes: _t, confirmationsHorsPeriodes: _c, ...resteAvec } = avec;
    const { periodes: periodesSans, ...resteSans } = sans;
    expect(resteAvec).toEqual(resteSans);
    expect(periodesAvec.map(({ report: _r, ...bilan }) => bilan)).toEqual(periodesSans);
  });
});

describe('2C-1 — R-C4 : un report INCONNU n\'est jamais un zéro (période partielle, « à vérifier », prévisionnelle)', () => {
  const { f: fBase, b } = jeuDeDepart();
  const completudePartielleEnMars = (): FaitsMoteur => ({
    ...fBase,
    completude: {
      revenus: 'complete',
      charges: [
        { etat: 'complete', depuis: '2020-01-01' },
        { etat: 'a-completer', depuis: '2027-03-01' },
        { etat: 'complete', depuis: '2027-04-01' },
      ],
      epargne: 'complete',
      budgets: 'complete',
    },
  });
  const f = completudePartielleEnMars();

  it('un mois dont le calcul est partiel : tous les montants du report sont ABSENTS (jamais 0,00 €), la raison est dite ; le report des mois suivants reste inconnu', () => {
    const r = calculerR(f, b, {}, 5);
    expect(verifierInvariantsReport(f, b, {}, r, jusquaMois(5))).toEqual([]);
    const mars = rapportDe(r, MOIS(3)).report;
    expect([mars.principal, mars.nonConfirme, mars.aVerifier, mars.total, mars.propre]).toEqual([null, null, null, null, null]);
    expect([mars.connu, mars.raisonInconnu, mars.sortant]).toEqual([false, 'calcul-partiel', []]);
    for (const debut of [MOIS(4), MOIS(5)]) {
      const rep = rapportDe(r, debut).report;
      expect(rep.propre).toBe(E('322,32'));
      expect([rep.principal, rep.nonConfirme, rep.aVerifier, rep.total]).toEqual([null, null, null, null]);
      expect([rep.entrantInconnu, rep.connu, rep.raisonInconnu]).toEqual([true, false, 'report-precedent-inconnu']);
    }
    expect(resume(r, MOIS(2)).total).toBe(E('644,64'));
  });

  it('une déclaration sur le mois partiel REMET la chaîne à zéro sur un fait de l\'utilisateur : rien à comparer, donc aucun ajustement ni calculé', () => {
    const r = calculerR(f, b, { declarations: [declaration('d3', MOIS(3), E('500,00'), null)] }, 5);
    expect(verifierInvariantsReport(f, b, { declarations: [declaration('d3', MOIS(3), E('500,00'), null)] }, r, jusquaMois(5))).toEqual([]);
    const mars = rapportDe(r, MOIS(3)).report;
    expect([mars.connu, mars.total, mars.principal, mars.calculeAvantDeclaration, mars.ajustements, mars.ecart]).toEqual([true, E('500,00'), E('500,00'), null, [], null]);
    expect(resume(r, MOIS(4))).toEqual({ principal: E('822,32'), nonConfirme: 0, aVerifier: 0, total: E('822,32') });
    expect(resume(r, MOIS(5))).toEqual({ principal: E('822,32'), nonConfirme: E('322,32'), aVerifier: 0, total: E('1 144,64') });
  });

  it('un ajustement donné avec une déclaration qui n\'a RIEN à comparer est ignoré : il ne change aucun chiffre et ne figure dans aucune liste d\'ajustements', () => {
    const avecAjust = calculerR(f, b, { declarations: [declaration('d3', MOIS(3), E('500,00'), -E('40,00'))] }, 4);
    const sansAjust = calculerR(f, b, { declarations: [declaration('d3', MOIS(3), E('500,00'), null)] }, 4);
    expect(rapportDe(avecAjust, MOIS(3)).report.ajustements).toEqual([]);
    expect(resume(avecAjust, MOIS(4))).toEqual(resume(sansAjust, MOIS(4)));
  });

  it('une déclaration NÉGATIVE sur un mois partiel : un déficit déclaré, gardé dans le principal du mois suivant (jamais masqué)', () => {
    const r = calculerR(f, b, { declarations: [declaration('d3', MOIS(3), -E('200,00'), null)] }, 4);
    expect(partsDe(rapportDe(r, MOIS(4)).report.entrant)).toEqual([`${MOIS(3)}|deficit|${-E('200,00')}`]);
    expect(resume(r, MOIS(4))).toEqual({ principal: E('122,32'), nonConfirme: 0, aVerifier: 0, total: E('122,32') });
  });

  it('une déclaration sur le mois d\'APRÈS le mois partiel : le mois partiel reste inconnu, la chaîne repart de la déclaration', () => {
    const r = calculerR(f, b, { declarations: [declaration('d4', MOIS(4), E('1 000,00'), null)] }, 5);
    expect(rapportDe(r, MOIS(3)).report.connu).toBe(false);
    expect(rapportDe(r, MOIS(4)).report.total).toBe(E('1 000,00'));
    expect(rapportDe(r, MOIS(4)).report.calculeAvantDeclaration).toBeNull();
    expect(resume(r, MOIS(5))).toEqual({ principal: E('1 322,32'), nonConfirme: 0, aVerifier: 0, total: E('1 322,32') });
  });

  it('une période « à vérifier » (K18 : une charge sans catégorie) : report inconnu, raison « à vérifier », jamais 0,00 € ; le mois suivant ne reçoit rien de connu', () => {
    const regles = faitsJeuDeDepart().regles.map((g) => (g.id === 'loyer' ? { ...g, categorie: undefined } : g));
    const fk: FaitsMoteur = { ...faitsJeuDeDepart(), regles };
    const bk: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d', '2027-02-10', E('20,00'), 'courses')] };
    const r = calculerBilansAvecReport(fk, bk, {}, jusquaMois(3));
    expect(verifierInvariantsReport(fk, bk, {}, r, jusquaMois(3))).toEqual([]);
    const fevrier = rapportDe(r, MOIS(2)).report;
    expect([fevrier.connu, fevrier.raisonInconnu, fevrier.total]).toEqual([false, 'a-verifier', null]);
    expect(rapportDe(r, MOIS(3)).report.connu).toBe(false);
    expect(resume(r, MOIS(1)).total).toBe(E('322,32'));
  });

  it('périodes prévisionnelles (de paie à paie) : report inconnu (« période prévisionnelle »), jamais un zéro ; les périodes réelles sont identiques avec ou sans prévisions', () => {
    const paieAPaie: ReglagePeriode = { type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' };
    const base: FaitsMoteur = { ...faitsJeuDeDepart(), debutSuivi: '2027-01-28', reglagesPeriode: [paieAPaie] };
    const fp = avecRecus(base, [
      recu('salaire', '2027-01-28', '2027-01-28', E('3 500,00')),
      recu('salaire', '2027-02-28', '2027-02-28', E('3 500,00')),
    ]);
    const bp: FaitsBudgets = { budgets: budgetsJeuDeDepart('2027-01-28') };
    const optionsAvec: OptionsCalcul = { jusquau: '2027-05-31', aujourdhui: '2027-03-10', avecPrevisions: true };
    const optionsSans: OptionsCalcul = { jusquau: '2027-05-31', aujourdhui: '2027-03-10' };
    const avec = calculerBilansAvecReport(fp, bp, {}, optionsAvec);
    const sans = calculerBilansAvecReport(fp, bp, {}, optionsSans);
    expect(verifierInvariantsReport(fp, bp, {}, avec, optionsAvec)).toEqual([]);
    const previsionnelles = avec.periodes.filter((p) => p.periode.previsionnelle);
    expect(previsionnelles.length).toBeGreaterThan(0);
    for (const p of previsionnelles) {
      expect([p.report.connu, p.report.raisonInconnu, p.report.total, p.report.principal]).toEqual([false, 'periode-previsionnelle', null, null]);
    }
    const reelles = avec.periodes.filter((p) => !p.periode.previsionnelle);
    expect(reelles.map((p) => p.report)).toEqual(sans.periodes.map((p) => p.report));
    expect(reelles.length).toBe(sans.periodes.length);
  });

  it('une déclaration sur une période prévisionnelle est conservée à part avec sa raison, jamais appliquée (aucune confirmation d\'une période qui n\'a pas eu lieu)', () => {
    const paieAPaie: ReglagePeriode = { type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' };
    const fp = avecRecus({ ...faitsJeuDeDepart(), debutSuivi: '2027-01-28', reglagesPeriode: [paieAPaie] }, [recu('salaire', '2027-01-28', '2027-01-28', E('3 500,00'))]);
    const bp: FaitsBudgets = { budgets: budgetsJeuDeDepart('2027-01-28') };
    const options: OptionsCalcul = { jusquau: '2027-05-31', aujourdhui: '2027-02-10', avecPrevisions: true };
    const premierePrevue = calculerBilansAvecReport(fp, bp, {}, options).periodes.find((p) => p.periode.previsionnelle);
    expect(premierePrevue).toBeDefined();
    const d = declaration('prevue', premierePrevue!.periode.debut, E('100,00'), null);
    const r = calculerBilansAvecReport(fp, bp, { declarations: [d] }, options);
    expect(r.declarationsHorsPeriodes.map((x) => [x.id, x.raison])).toEqual([['prevue', 'periode-previsionnelle']]);
    expect(rapportDe(r, premierePrevue!.periode.debut).report.connu).toBe(false);
  });
});

describe('2C-1 — le report traverse un changement de type de période sans rien perdre (P-1, P-14)', () => {
  const reglages: ReglagePeriode[] = [
    { type: 'mois-civil', dateEffet: '2020-01-01' },
    { type: 'jour-choisi', jourChoisi: 15, dateEffet: '2027-03-15' },
  ];
  const jeu = jeuDeDepart();
  const f: FaitsMoteur = { ...jeu.f, reglagesPeriode: reglages };
  const options: OptionsCalcul = { jusquau: '2027-06-30', aujourdhui: '2027-06-30' };

  it('mois civil puis jour choisi le 15 : la période courte de mars est un vrai maillon (rien perdu, rien doublé), jamais présentée comme un mois entier', () => {
    const r = calculerBilansAvecReport(f, jeu.b, {}, options);
    expect(verifierInvariantsReport(f, jeu.b, {}, r, options)).toEqual([]);
    expect(r.periodes.map((p) => p.periode.debut)).toContain('2027-03-15');
    for (const p of r.periodes) {
      expect(p.report.continuite?.juste).toBe(true);
    }
  });

  it('une déclaration sur la période courte et une autre après le changement : chacune remet le report à ce que l\'utilisateur a dit', () => {
    // Période courte du 1er au 14 mars : calculé − 2 178,06 € (644,64 € reportés − 2 822,70 € de reste libre propre), l'utilisateur dit 100,00 €.
    const d1 = declaration('d1', '2027-03-01', E('100,00'), E('2 278,06'));
    // Au 15 mai : 100,00 € confirmés + 3 × 322,32 € non confirmés = 1 066,96 € calculés, l'utilisateur dit 800,00 €.
    const d2 = declaration('d2', '2027-05-15', E('800,00'), -E('266,96'));
    const r = calculerBilansAvecReport(f, jeu.b, { declarations: [d1, d2] }, options);
    expect(verifierInvariantsReport(f, jeu.b, { declarations: [d1, d2] }, r, options)).toEqual([]);
    expect(rapportDe(r, '2027-03-01').report.total).toBe(E('100,00'));
    expect(rapportDe(r, '2027-05-15').report.total).toBe(E('800,00'));
    expect(rapportDe(r, '2027-06-15').report.entrant.map((p) => p.montant)).toEqual([E('800,00')]);
  });
});

describe('2C-1 — l\'historique garde TOUT : déclarations remplacées, annulées, ex æquo', () => {
  const { f, b } = jeuDeDepart();

  it('trois déclarations d\'une même période : la plus récente non annulée est retenue, la précédente est « remplacée », l\'annulée reste visible et sans effet', () => {
    const d1 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: t('2027-02-01') });
    const d2 = declaration('d2', MOIS(1), E('310,00'), -E('12,32'), { faiteLe: t('2027-02-02'), motif: 'autre' });
    const d3 = declaration('d3', MOIS(1), E('50,00'), -E('272,32'), { faiteLe: t('2027-02-03'), annulee: true, motif: 'autre' });
    const r = calculerR(f, b, { declarations: [d3, d1, d2] }, 2);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.id, h.etat])).toEqual([
      ['d1', 'remplacee'],
      ['d2', 'retenue'],
      ['d3', 'annulee'],
    ]);
    expect(rapportDe(r, MOIS(1)).report.total).toBe(E('310,00'));
    expect(rapportDe(r, MOIS(1)).report.ajustements.map((a) => a.id)).toEqual(['d2']);
  });

  it('deux déclarations au même instant : avec l\'ancien départage demandé explicitement, l\'identifiant le plus grand l\'emporte, quel que soit l\'ordre dans lequel on les donne', () => {
    // Depuis l'activation par défaut de l'ordre d'enregistrement (13 décembre 2026), ce départage n'est plus le comportement par défaut : on le demande.
    const ancien = { ordreDesDeclarations: 'identifiant' } as const;
    const a = declaration('a', MOIS(1), E('100,00'), -E('222,32'), { motif: 'autre' });
    const z = declaration('z', MOIS(1), E('200,00'), -E('122,32'), { motif: 'autre' });
    expect(rapportDe(calculerR(f, b, { declarations: [a, z] }, 1, ancien), MOIS(1)).report.total).toBe(E('200,00'));
    expect(rapportDe(calculerR(f, b, { declarations: [z, a] }, 1, ancien), MOIS(1)).report.total).toBe(E('200,00'));
  });

  it('toutes les déclarations annulées : la période est exactement celle d\'une période sans déclaration', () => {
    const d1 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { annulee: true });
    const d2 = declaration('d2', MOIS(1), E('280,00'), -E('42,32'), { annulee: true, faiteLe: t('2027-12-02') });
    expect(sansHistorique(calculerR(f, b, { declarations: [d1, d2] }, 3))).toEqual(sansHistorique(calculerR(f, b, {}, 3)));
  });
});

describe('2C-1 — écarts : une déclaration plus récente sur la même période, ou sur une période postérieure, les absorbe', () => {
  const { f, b } = jeuDeDepart({ depenses: [depense('oubli', '2027-01-15', E('400,00'), 'divers')] });
  const d1 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: t('2027-02-01') });

  it('l\'écart du mois 1 reste OUVERT tant que rien ne le résout, dans tous les mois suivants', () => {
    const r = calculerR(f, b, { declarations: [d1] }, 3);
    for (const debut of [MOIS(1), MOIS(2), MOIS(3)]) {
      expect(rapportDe(r, debut).report.ecartsOuverts.map((e) => e.periodeDebut)).toEqual([MOIS(1)]);
      expect(rapportDe(r, debut).report.ecartNonResolu).toBe(true);
    }
  });

  it('une déclaration du mois 2 le remet à ce que l\'utilisateur dit : l\'écart du mois 1 n\'est plus ouvert (le report repart de ce qu\'il a déclaré), mais il reste dans l\'historique du mois 1', () => {
    const d2 = declaration('d2', MOIS(2), E('222,32'), 0, { faiteLe: t('2027-03-01'), motif: null });
    const r = calculerR(f, b, { declarations: [d1, d2] }, 3);
    expect(rapportDe(r, MOIS(2)).report.ecart).toBeNull();
    expect(rapportDe(r, MOIS(2)).report.ecartsOuverts).toEqual([]);
    expect(rapportDe(r, MOIS(3)).report.ecartsOuverts).toEqual([]);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => h.declaration.id)).toEqual(['d1']);
    expect(rapportDe(r, MOIS(1)).report.ecart?.ecart).toBe(E('400,00'));
  });

  it('S-266 : aucune suggestion d\'épargne tant qu\'un écart n\'est pas résolu (le report n\'en donne jamais, il le DIT : « écart non résolu »)', () => {
    const r = calculerR(f, b, { declarations: [d1] }, 2);
    expect(rapportDe(r, MOIS(2)).report.ecartNonResolu).toBe(true);
    expect(JSON.stringify(r.periodes.map((p) => p.report))).not.toMatch(/suggestion|propos|epargne-supplementaire/i);
  });

  it('une confirmation « Je confirme ces X € » sur une période sans rien à vérifier ne change rien (et ne casse rien)', () => {
    const sans = calculerR(f, b, { declarations: [d1] }, 3);
    const avec = calculerR(f, b, { declarations: [d1], confirmationsEcart: [{ id: 'c', periodeDebut: MOIS(2) }] }, 3);
    expect(sansHistorique(avec)).toEqual(sansHistorique(sans));
  });

  it('une confirmation dont la date n\'est pas le début d\'une période est refusée', () => {
    expect(() => calculerR(f, b, { confirmationsEcart: [{ id: 'c', periodeDebut: '2027-02-10' }] }, 3)).toThrow(ErreurMoteur);
  });
});

describe('2C-1 — le message d\'explication d\'un déplacement que le reste ne couvre plus (S-94) et les mentions', () => {
  it('avec un total positif : aucun message, même avec un déplacement', () => {
    const { f, b } = jeuDeDepart({ depenses: [depense('oubli', '2027-01-15', E('100,00'), 'divers')], deplacements: [deplacement('dep', '2027-02-10', E('100,00'), RESTE_LIBRE, EPARGNE)] });
    expect(rapportDe(calculerR(f, b, {}, 2), MOIS(2)).report.deplacementsNonCouverts).toBeNull();
  });

  it('avec un total négatif mais SANS déplacement du reste libre : aucun message (rien à expliquer)', () => {
    const { f, b } = jeuDeDepart({ depenses: [depense('oubli', '2027-01-15', E('700,00'), 'divers')] });
    const r = calculerR(f, b, {}, 2);
    expect(rapportDe(r, MOIS(2)).report.principal).toBe(-E('55,36'));
    expect(rapportDe(r, MOIS(2)).report.deplacementsNonCouverts).toBeNull();
  });

  it('une période provisoire (aucune paie encore saisie) porte la mention « période provisoire », jamais un cycle complet', () => {
    const paieAPaie: FaitsMoteur = {
      ...faitsJeuDeDepart({ debutSuivi: '2026-12-08' }),
      reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }],
    };
    const options: OptionsCalcul = { jusquau: '2026-12-20', aujourdhui: '2026-12-20' };
    const r = calculerBilansAvecReport(paieAPaie, { budgets: [] }, {}, options);
    const premiere = r.periodes[0]!;
    expect(premiere.periodeProvisoire).toBe(true);
    expect(premiere.report.mention).toEqual({ genre: 'periode-provisoire' });
  });
});

describe('2C-1 — le total d\'une période est exactement ce qui entre + son propre reste libre + ses ajustements (P-20, R-C6)', () => {
  it('quatre mois avec dépenses oubliées, déclaration, non reporté : aucune période ne crée ni ne perd un centime', () => {
    const { f, b } = jeuDeDepart({ depenses: [depense('o1', '2027-01-15', E('450,00'), 'divers'), depense('o3', '2027-03-15', E('60,00'), 'divers')] });
    const r: FaitsReport = {
      declarations: [declaration('d2', MOIS(2), E('100,00'), -E('94,64'), { faiteLe: t('2027-03-01') })],
      traitementsDeficit: [nonReporte('n1', MOIS(1), E('27,68'))],
    };
    const resultat = calculerR(f, b, r, 4);
    expect(verifierInvariantsReport(f, b, r, resultat, jusquaMois(4))).toEqual([]);
    let precedent = 0;
    for (const bilan of resultat.periodes) {
      const rep = bilan.report;
      const ajust = rep.ajustements.reduce((s, a) => s + a.montant, 0);
      expect(rep.total).toBe(precedent + (rep.propre ?? 0) + ajust);
      precedent = rep.total ?? 0;
    }
  });
});
