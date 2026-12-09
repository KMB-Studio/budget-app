import { describe, expect, it } from 'vitest';
import { type FaitsBudgets, type FaitsMoteur, type ResultatBudgets } from '../../../src/engine/index';
import { E } from './aides';
import {
  budget,
  budgetsJeuDeDepart,
  calculerB,
  confirmation,
  depense,
  faitsJeuDeDepart,
  verifierInvariantsBudgets,
} from './aides-budgets';

// « Les tests savent échouer » (même critère que le temps 2A) : on fabrique volontairement les défauts que le moteur des budgets ne
// doit JAMAIS avoir (dépense perdue ou comptée deux fois, centime perdu, date modifiée, somme non confirmée présentée comme sûre,
// reste libre qui ne paie pas un dépassement, « en banque »…) et on vérifie que les contrôles les DÉTECTENT. Les défauts sont
// appliqués au RÉSULTAT : le moteur lui-même n'est pas modifié.

function situation(): { f: FaitsMoteur; b: FaitsBudgets; resultat: ResultatBudgets } {
  const f = faitsJeuDeDepart();
  const budgets = budgetsJeuDeDepart().map((x) => {
    if (x.id === 'achats-personnels') {
      return { ...x, archiveLe: '2027-03-01', categories: [...x.categories, { categorie: 'pharmacie', depuis: '2027-02-01', jusqua: '2027-03-01' }] };
    }
    if (x.id === 'imprevus') {
      return { ...x, categories: [...x.categories, { categorie: 'pharmacie' }] };
    }
    return x;
  });
  const b: FaitsBudgets = {
    budgets: [...budgets, budget('sans-depense', E('40,00'), ['sans-depense'])],
    depenses: [
      depense('c-jan', '2027-01-10', E('560,00'), 'courses', { modifieeLe: '2027-01-10T10:00:00Z' }), // dépassement de 60,00 €
      depense('h-jan', '2027-01-21', E('25,00'), 'loisirs'), // hors budget
      depense('v-fev', '2027-02-09', E('40,00'), 'vetements'),
      depense('ph-fev', '2027-02-18', E('30,00'), 'pharmacie'), // deux budgets : K16, non attribuée
      depense('edf-avr', '2027-04-14', E('94,10'), 'energie'), // K14
      depense('avant', '2026-12-05', E('12,00'), 'courses'), // avant le début du suivi : à part
    ],
    confirmations: [confirmation('c1', '2027-01-01', '2027-01-31', '2027-02-01T08:00:00Z')],
  };
  return { f, b, resultat: calculerB(f, b, { jusquau: '2027-05-31', aujourdhui: '2027-05-31' }) };
}

function copie(resultat: ResultatBudgets): ResultatBudgets {
  return JSON.parse(JSON.stringify(resultat)) as ResultatBudgets;
}

describe('2B-1 — les contrôles détectent les défauts volontaires', () => {
  it('le résultat sain ne déclenche aucun contrôle, et la situation exerce bien tout ce qu\'on veut vérifier', () => {
    const { f, b, resultat } = situation();
    expect(verifierInvariantsBudgets(f, b, resultat)).toEqual([]);
    const janvier = resultat.periodes[0]!;
    expect(janvier.budgets.depassements).toBe(E('60,00'));
    expect(janvier.budgets.depensesHorsBudget).toBe(E('25,00'));
    expect(janvier.resteLibre).not.toBeNull();
    expect(resultat.depensesHorsPeriodes).toHaveLength(1);
    expect(resultat.rapprochementsDepenses).toHaveLength(1);
    expect(resultat.periodes[1]!.budgets.depensesNonAttribuees).toBe(E('30,00'));
    expect(resultat.periodes.some((p) => p.budgets.lignes.some((l) => l.archive && l.restant > 0))).toBe(true);
    expect(resultat.periodes.some((p) => p.budgets.lignes.some((l) => l.cumuleEntrantNonConfirme > 0))).toBe(true);
  });

  const defauts: { nom: string; fabriquer: (r: ResultatBudgets) => void }[] = [
    { nom: 'dépense comptée deux fois', fabriquer: (r) => void r.periodes[0]!.budgets.depenses.push({ ...r.periodes[0]!.budgets.depenses[0]! }) },
    { nom: 'dépense perdue', fabriquer: (r) => void r.periodes[0]!.budgets.depenses.shift() },
    { nom: 'dépense à part perdue', fabriquer: (r) => void r.depensesHorsPeriodes.shift() },
    { nom: 'dépense à part comptée aussi dans une période (deux fois)', fabriquer: (r) => void r.periodes[0]!.budgets.depenses.push({ ...r.periodes[0]!.budgets.depenses[0]!, depenseId: 'avant', reference: 'avant' }) },
    { nom: 'un centime perdu sur une dépense', fabriquer: (r) => void (r.periodes[0]!.budgets.depenses[0]!.montant -= 1) },
    { nom: 'date d\'une dépense modifiée', fabriquer: (r) => void (r.periodes[0]!.budgets.depenses[0]!.dateReelle = '2027-01-11') },
    { nom: 'montant non entier', fabriquer: (r) => void (r.periodes[0]!.budgets.lignes[0]!.restant += 0.5) },
    { nom: 'restant négatif', fabriquer: (r) => void (r.periodes[0]!.budgets.lignes[0]!.restant = -1) },
    { nom: 'dépassement non payé par le reste libre (le reste libre ignore les 60,00 €)', fabriquer: (r) => void (r.periodes[0]!.resteLibre! += E('60,00')) },
    { nom: 'reste libre faux d\'un centime', fabriquer: (r) => void (r.periodes[0]!.resteLibre! += 1) },
    { nom: 'dépense hors budget oubliée dans le reste libre', fabriquer: (r) => void (r.periodes[0]!.depensesSurResteLibre = E('60,00')) },
    { nom: 'équation de conservation fausse', fabriquer: (r) => void (r.periodes[0]!.budgets.equation!.droite += 1) },
    { nom: 'équation donnée alors qu\'il n\'y a pas de reste libre', fabriquer: (r) => void (r.periodes[1]!.budgets.equation = { gauche: 1, droite: 1, juste: true }) },
    { nom: 'cumulé qui n\'est pas le restant de la période précédente', fabriquer: (r) => void (r.periodes[1]!.budgets.lignes[0]!.cumuleEntrant += 1) },
    {
      nom: 'une somme non confirmée présentée comme « réellement disponible »',
      fabriquer: (r) => {
        const l = r.periodes[2]!.budgets.lignes.find((x) => x.restantNonConfirme > 0)!;
        l.reellementDisponible = l.restant;
      },
    },
    {
      nom: 'du non confirmé qui apparaît tout seul',
      fabriquer: (r) => {
        const l = r.periodes[2]!.budgets.lignes.find((x) => x.restantSur > 0)!;
        l.restantSur -= 1;
        l.restantNonConfirme += 1;
        l.reellementDisponible -= 1;
      },
    },
    {
      nom: 'un budget archivé qui reçoit une dotation',
      fabriquer: (r) => {
        const l = r.periodes[3]!.budgets.lignes.find((x) => x.archive)!;
        l.dotation = E('60,00');
        l.disponible += E('60,00');
        l.restant += E('60,00');
        l.restantSur += E('60,00');
        l.reellementDisponible += E('60,00');
      },
    },
    { nom: 'K14 effacé : une dépense proposée au rapprochement sans période à vérifier', fabriquer: (r) => void r.periodes.forEach((p) => (p.incoherences = p.incoherences.filter((k) => k.code !== 'K14'))) },
    { nom: 'suggestion qui n\'est pas un candidat proche', fabriquer: (r) => void (r.rapprochementsDepenses[0]!.suggestion = 'inconnue@2027-01-01') },
    { nom: 'dépense non attribuée présentée sans K16', fabriquer: (r) => void (r.periodes[1]!.incoherences = r.periodes[1]!.incoherences.filter((k) => k.code !== 'K16')) },
    { nom: 'fiabilité « certain » avant le temps 2C', fabriquer: (r) => void ((r.periodes[0]!.fiabilite as string) = 'certain') },
    { nom: 'un montant calculé présenté comme « en banque »', fabriquer: (r) => void (r.periodes[0]!.budgets.lignes[0]!.libelle = 'Il vous reste 50 € en banque') },
    { nom: 'un groupe de doublons d\'une seule dépense', fabriquer: (r) => void r.doublons.push({ depenseIds: ['c-jan'], date: '2027-01-10', total: 1, libelle: 'x' }) },
    { nom: 'un budget qui n\'a plus d\'équilibre entre dépensé et restant', fabriquer: (r) => void (r.periodes[0]!.budgets.lignes[0]!.depense += 1) },
    { nom: 'les budgets réservés ne sont plus la somme des dotations', fabriquer: (r) => void (r.periodes[0]!.budgetsReserves += 1) },
  ];

  for (const { nom, fabriquer } of defauts) {
    it(`détecté : ${nom}`, () => {
      const { f, b, resultat } = situation();
      const fautif = copie(resultat);
      fabriquer(fautif);
      expect(verifierInvariantsBudgets(f, b, fautif).length, `le défaut « ${nom} » n'a pas été détecté`).toBeGreaterThan(0);
    });
  }

  it('détecté : un reste libre donné alors qu\'une charge sans catégorie, encore libre, partage la période d\'une dépense (double comptage invisible)', () => {
    const f = { ...faitsJeuDeDepart(), regles: faitsJeuDeDepart().regles.map((r) => (r.id === 'edf' ? { ...r, categorie: null } : r)) };
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d-edf', '2027-03-14', E('94,10'), 'energie')] };
    const sain = calculerB(f, b);
    expect(verifierInvariantsBudgets(f, b, sain)).toEqual([]);
    const mars = sain.periodes.find((p) => p.periode.debut === '2027-03-01')!;
    expect(mars.resteLibre).toBeNull();
    const fautif = copie(sain);
    const marsFautif = fautif.periodes.find((p) => p.periode.debut === '2027-03-01')!;
    marsFautif.incoherences = marsFautif.incoherences.filter((k) => k.code !== 'K18');
    marsFautif.resteLibre = E('228,22');
    expect(verifierInvariantsBudgets(f, b, fautif).join(' ')).toMatch(/double comptage invisible/);
  });

  it('détecté : plusieurs alertes pour la même charge sans catégorie, ou une liste « chargesSansCategorie » qui ne dit pas les mêmes périodes', () => {
    const f = { ...faitsJeuDeDepart(), regles: faitsJeuDeDepart().regles.map((r) => (r.id === 'loyer' ? { ...r, categorie: null } : r)) };
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d', '2027-03-14', E('30,00'), 'courses')] };
    const sain = calculerB(f, b);
    expect(verifierInvariantsBudgets(f, b, sain)).toEqual([]);
    expect(sain.chargesSansCategorie).toHaveLength(1);
    const double = copie(sain);
    const mars = double.periodes.find((p) => p.periode.debut === '2027-03-01')!;
    mars.incoherences.push({ ...mars.incoherences.find((k) => k.code === 'K18')! });
    expect(verifierInvariantsBudgets(f, b, double).join(' ')).toMatch(/plusieurs alertes K18/);
    const liste = copie(sain);
    liste.chargesSansCategorie = [];
    expect(verifierInvariantsBudgets(f, b, liste).join(' ')).toMatch(/ne dit pas les mêmes périodes/);
  });
});
