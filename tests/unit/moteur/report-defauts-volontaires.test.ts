import { describe, expect, it } from 'vitest';
import type { BilanPeriodeReport, FaitsBudgets, FaitsMoteur, FaitsReport, OptionsCalcul, ResultatReport } from '../../../src/engine/index';
import { E } from './aides';
import { depense } from './aides-budgets';
import { calculerR, controlerTout, declaration, jeuDeDepart, jusquaMois, MOIS, nonReporte, rapportDe } from './aides-report';

// LOT 2C-1 — « LES TESTS SAVENT ÉCHOUER » (même critère que les temps 2A, 2B-1, 2B-2, 2B-3 et 2B-4). On fabrique volontairement les défauts que le
// report ne doit JAMAIS avoir (centime perdu ou créé, déficit masqué, somme non confirmée devenue sûre, déficit imputé au non confirmé, inconnu
// pris pour zéro, ajustement caché, argent créé par un « non reporté », écart ajouté au total, historique perdu ou modifié, déclaration annulée qui
// agit encore…) et on vérifie que les contrôles les DÉTECTENT. Les défauts sont appliqués au RÉSULTAT : le moteur n'est pas modifié.

const t = (jour: string, heure = '10:00:00'): string => `${jour}T${heure}Z`;
const OPTIONS: OptionsCalcul = jusquaMois(7);

function situation(): { f: FaitsMoteur; b: FaitsBudgets; r: FaitsReport; resultat: ResultatReport } {
  const { f, b } = jeuDeDepart({
    depenses: [
      depense('o1', '2027-01-15', E('400,00'), 'divers'),
      depense('o3', '2027-03-15', E('700,00'), 'divers'),
      depense('o5', '2027-05-15', E('50,00'), 'divers'),
    ],
  });
  const r: FaitsReport = {
    declarations: [
      declaration('d2-ancienne', MOIS(2), E('100,00'), -E('44,64'), { faiteLe: t('2027-03-01') }),
      // Mois 2 : calculé 244,64 €, ajustement visible − 44,64 € (soutenu 200,00 €), confirmé 300,00 € : écart de 100,00 € signalé, jamais ajouté.
      declaration('d2', MOIS(2), E('300,00'), -E('44,64'), { faiteLe: t('2027-03-02') }),
      // Mois 6 : calculé 879,28 € ; confirmé 700,00 € : 179,28 € sont À VÉRIFIER (jamais utilisables sans confirmation explicite).
      declaration('d6', MOIS(6), E('700,00'), 0, { faiteLe: t('2027-07-01'), motif: null }),
      declaration('d7-annulee', MOIS(7), E('9 999,00'), null, { faiteLe: t('2027-08-01'), annulee: true }),
    ],
    traitementsDeficit: [nonReporte('n1-annule', MOIS(1), E('50,00'), 'autre', true), nonReporte('n3', MOIS(3), E('100,00')), nonReporte('n5', MOIS(5), E('40,00'))],
    confirmationsEcart: [{ id: 'c6-annulee', periodeDebut: MOIS(6), annulee: true }],
  };
  return { f, b, r, resultat: calculerR(f, b, r, 7) };
}

const copie = (resultat: ResultatReport): ResultatReport => JSON.parse(JSON.stringify(resultat)) as ResultatReport;
const m = (resultat: ResultatReport, n: number): BilanPeriodeReport => rapportDe(resultat, MOIS(n));
const controles = (s: ReturnType<typeof situation>, resultat: ResultatReport): string[] => controlerTout(s.f, s.b, s.r, resultat, OPTIONS);

describe('2C-1 — les contrôles détectent les défauts volontaires du report', () => {
  it('le résultat sain ne déclenche aucun contrôle, et la situation exerce bien tout ce qu\'on veut vérifier (sûr, déficit, non confirmé, à vérifier, écarts, ajustements)', () => {
    const s = situation();
    expect(controles(s, s.resultat)).toEqual([]);
    const total = (n: number) => m(s.resultat, n).report.total;
    expect([1, 2, 3, 4, 5, 6, 7].map(total)).toEqual([-E('77,68'), E('200,00'), -E('77,68'), E('244,64'), E('556,96'), E('879,28'), E('1 201,60')]);
    const statuts = new Set(s.resultat.periodes.flatMap((p) => p.report.sortant.map((x) => x.statut)));
    expect([...statuts].sort()).toEqual(['a-verifier', 'deficit', 'non-confirme', 'sur']);
    expect(m(s.resultat, 5).report.nonConfirme).toBe(E('322,32'));
    expect(m(s.resultat, 5).report.aVerifier).toBe(E('40,00'));
    expect(m(s.resultat, 7).report.aVerifier).toBe(E('179,28'));
    expect(m(s.resultat, 2).report.ecart?.ecart).toBe(E('100,00'));
    expect(m(s.resultat, 6).report.ecart?.ecart).toBe(-E('179,28'));
    expect(m(s.resultat, 2).report.ajustements.map((a) => a.montant)).toEqual([-E('44,64')]);
    expect(m(s.resultat, 3).report.ajustements.map((a) => a.montant)).toEqual([E('100,00')]);
  });

  const DEFAUTS: [string, (r: ResultatReport) => void][] = [
    ['un centime PERDU au report (total − 0,01 €)', (r) => void (m(r, 4).report.total! -= 1)],
    ['un centime CRÉÉ au report (total et principal + 0,01 €)', (r) => {
      m(r, 4).report.total! += 1;
      m(r, 4).report.principal! += 1;
    }],
    ['une somme non confirmée devenue SÛRE sans aucune confirmation', (r) => {
      m(r, 4).report.sortant.find((p) => p.statut === 'non-confirme')!.statut = 'sur';
      m(r, 5).report.entrant.find((p) => p.statut === 'non-confirme')!.statut = 'sur';
    }],
    ['un déficit MASQUÉ au changement de période (la part négative disparaît du total et du principal)', (r) => {
      const rep = m(r, 4).report;
      rep.sortant = rep.sortant.filter((p) => p.statut !== 'deficit');
      rep.total! += E('77,68');
      rep.principal! += E('77,68');
    }],
    ['un déficit imputé au NON CONFIRMÉ (il disparaît du principal, le non confirmé baisse sans confirmation)', (r) => {
      const rep = m(r, 5).report;
      rep.nonConfirme! -= E('77,68');
      rep.principal! += E('77,68');
    }],
    ['un déficit devenu POSITIF', (r) => void (m(r, 3).report.sortant.find((p) => p.statut === 'deficit')!.montant *= -1)],
    ['une part de montant NUL', (r) => void m(r, 4).report.sortant.push({ origine: MOIS(4), montant: 0, statut: 'non-confirme' })],
    ['deux parts de même origine et de même statut (jamais réunies)', (r) => {
      const part = m(r, 4).report.sortant.find((p) => p.statut === 'non-confirme')!;
      m(r, 4).report.sortant.push({ ...part });
    }],
    ['un ajustement CACHÉ (le total le contient, la liste ne le montre pas)', (r) => void (m(r, 2).report.ajustements = [])],
    ['un « ne pas reporter » qui CRÉE de l\'argent utilisable (l\'excédent passe dans le principal au lieu d\'être à vérifier)', (r) => {
      const rep = m(r, 5).report;
      rep.principal! += E('40,00');
      rep.aVerifier! -= E('40,00');
    }],
    ['un écart AJOUTÉ au total (le confirmé de 300,00 € l\'emporte sur ce que les faits soutiennent, 200,00 €)', (r) => {
      const rep = m(r, 2).report;
      rep.total = E('300,00');
      rep.principal = E('300,00');
      rep.sortant[0]!.montant = E('300,00');
    }],
    ['un écart NON SIGNALÉ (l\'écart de 100,00 € disparaît)', (r) => void (m(r, 2).report.ecart = null)],
    ['un écart qui reste OUVERT alors que « écart non résolu » dit le contraire', (r) => void (m(r, 7).report.ecartNonResolu = false)],
    ['une somme à vérifier comptée dans le montant principal (principal + non confirmé + à vérifier ≠ total)', (r) => void (m(r, 6).report.principal! += 100)],
    ['un non confirmé qui n\'est pas la somme des parts non confirmées des périodes précédentes', (r) => {
      m(r, 5).report.nonConfirme! += 1;
      m(r, 5).report.principal! -= 1;
    }],
    ['l\'historique PERD une déclaration', (r) => void m(r, 2).report.historique.pop()],
    ['l\'historique MODIFIE une déclaration (montant changé)', (r) => void (m(r, 2).report.historique[0]!.declaration.montant += 1)],
    ['une déclaration ANNULÉE qui agit encore (le total du mois 7 devient 9 999,00 €)', (r) => {
      const rep = m(r, 7).report;
      rep.total = E('9 999,00');
      rep.principal = E('9 999,00');
      rep.nonConfirme = 0;
      rep.aVerifier = 0;
      rep.sortant = [{ origine: MOIS(7), montant: E('9 999,00'), statut: 'sur' }];
    }],
    ['la déclaration la plus ANCIENNE retenue au lieu de la plus récente (100,00 € au lieu de 300,00 €)', (r) => {
      const rep = m(r, 2).report;
      rep.total = E('100,00');
      rep.principal = E('100,00');
      rep.sortant = [{ origine: MOIS(2), montant: E('100,00'), statut: 'sur' }];
    }],
    ['ce qui entre n\'est PAS ce qui est sorti de la période précédente (une part perdue)', (r) => void m(r, 5).report.entrant.pop()],
    ['un report faussement dit « connu » (ou l\'inverse)', (r) => void (m(r, 4).report.connu = false)],
    ['le calculé avant déclaration est faux (− 0,01 €)', (r) => void (m(r, 6).report.calculeAvantDeclaration! -= 1)],
    ['le report MODIFIE un chiffre du moteur des budgets (reste libre + 0,01 €)', (r) => void (m(r, 4).resteLibre! += 1)],
    ['un mot interdit : « en banque » pour un montant calculé', (r) => void ((m(r, 4).report as unknown as Record<string, unknown>)['libelle'] = 'Vous avez 244,64 € en banque')],
    ['une période du report sans déclaration qui prétend en avoir une retenue', (r) => void (m(r, 4).report.declaration = m(r, 2).report.declaration)],
  ];

  it.each(DEFAUTS)('défaut volontaire : %s → détecté', (_nom, fabriquer) => {
    const s = situation();
    const abime = copie(s.resultat);
    fabriquer(abime);
    expect(controles(s, abime).length).toBeGreaterThan(0);
  });

  it('inconnu pris pour zéro (R-C4) : un mois partiel dont le report devient 0,00 € est détecté ; un report à moitié connu aussi', () => {
    const { f, b } = jeuDeDepart();
    const partiel: FaitsMoteur = {
      ...f,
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
    };
    const options = jusquaMois(4);
    const sain = calculerR(partiel, b, {}, 4);
    expect(controlerTout(partiel, b, {}, sain, options)).toEqual([]);
    expect(m(sain, 3).report.principal).toBeNull();

    const zero = copie(sain);
    Object.assign(m(zero, 3).report, { principal: 0, nonConfirme: 0, aVerifier: 0, total: 0, connu: true });
    expect(controlerTout(partiel, b, {}, zero, options).length).toBeGreaterThan(0);

    const moitie = copie(sain);
    m(moitie, 3).report.total = 0;
    expect(controlerTout(partiel, b, {}, moitie, options).length).toBeGreaterThan(0);

    const suivant = copie(sain);
    Object.assign(m(suivant, 4).report, { principal: E('322,32'), nonConfirme: 0, aVerifier: 0, total: E('322,32'), connu: true, entrantInconnu: false });
    expect(controlerTout(partiel, b, {}, suivant, options).length).toBeGreaterThan(0);
  });
});
