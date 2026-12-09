import { describe, expect, it } from 'vitest';
import { type Deplacement, type FaitsBudgets, type FaitsMoteur, type ResultatBudgets } from '../../../src/engine/index';
import { E, faits, mensuelle } from './aides';
import { bilanDu, budget, calculerB, confirmation, depense } from './aides-budgets';
import { bud, deplacement, EPARGNE, RESTE_LIBRE, verifierInvariantsDeplacements } from './aides-deplacements';

// « Les tests savent échouer » (même critère que les temps 2A et 2B-1) : on fabrique volontairement les défauts que le moteur des
// déplacements ne doit JAMAIS avoir (centime perdu, somme non confirmée devenue sûre, origine perdue, déplacement pris pour une dépense
// ou un revenu, déplacement perdu ou compté deux fois, K17 effacée ou inventée, K15 rattaché seul, annulation qui laisse une trace,
// « en banque »…) et on vérifie que les contrôles les DÉTECTENT. Les défauts sont appliqués au RÉSULTAT : le moteur n'est pas modifié.

const t = (jour: string, heure = '09:00:00'): string => `${jour}T${heure}Z`;
const f: FaitsMoteur = faits({ regles: [mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28), mensuelle('epargne', 'epargne', 'Épargne prévue', E('200,00'), 28)] });
const OPT = { jusquau: '2027-07-31', aujourdhui: '2027-07-31' };
const MAI = '2027-05-01';
const JUIN = '2027-06-01';
const JUILLET = '2027-07-01';

const anciennes = budget('anciennes', E('300,00'), ['anciennes'], {
  debut: '2027-03-01',
  dotations: [
    { dateEffet: '2027-03-01', montant: E('300,00') },
    { dateEffet: '2027-04-01', montant: E('200,00') },
    { dateEffet: MAI, montant: 0 },
  ],
});
const quotidien = budget('quotidien', E('650,00'), ['quotidien'], { debut: MAI });
const vacances = budget('vacances', 0, ['vacances'], { debut: MAI });

const deplacements: Deplacement[] = [
  // Mai : tout est couvert ; du non confirmé de mars voyage de budget en budget, par le reste libre, et l'épargne apporte 50,00 €.
  deplacement('d1', '2027-05-10', E('350,00'), bud('anciennes'), bud('quotidien')),
  deplacement('d2', '2027-05-12', E('1 000,00'), bud('quotidien'), bud('vacances')),
  deplacement('d3', '2027-05-14', E('950,00'), bud('vacances'), RESTE_LIBRE), // 850,00 € sûrs + 100,00 € non confirmés de mars : le reste libre en porte
  deplacement('d4', '2027-05-16', E('60,00'), RESTE_LIBRE, bud('quotidien')),
  deplacement('d5', '2027-05-18', E('50,00'), EPARGNE, RESTE_LIBRE),
  deplacement('d6', '2027-05-20', E('40,00'), bud('quotidien'), EPARGNE),
  // Juin : le budget « vacances » ne couvre pas ce déplacement (K17), et un déplacement annulé n'a aucune trace.
  deplacement('d7', '2027-06-10', E('1 500,00'), bud('vacances'), bud('quotidien')),
  deplacement('d8', '2027-06-11', E('15,00'), RESTE_LIBRE, bud('quotidien'), { annule: true }),
  // Juillet : un versement vers l'épargne qui ressemble à l'échéance prévue (K15), proposé, jamais rattaché seul.
  deplacement('d9', '2027-07-28', E('200,00'), RESTE_LIBRE, EPARGNE),
  // Hors périodes (avant le début du suivi).
  deplacement('d10', '2026-12-20', E('25,00'), RESTE_LIBRE, EPARGNE),
];

function situation(): { b: FaitsBudgets; resultat: ResultatBudgets } {
  const b: FaitsBudgets = {
    budgets: [anciennes, quotidien, vacances],
    depenses: [depense('p1', '2027-05-25', E('30,00'), 'quotidien')],
    confirmations: [
      confirmation('c-avril', '2027-04-01', '2027-04-30', t('2027-05-02')),
      confirmation('c-mai', MAI, '2027-05-31', t('2027-06-01', '08:00:00')),
    ],
    deplacements,
    especesRetirees: [{ id: 'e1', date: '2027-05-05', montant: E('80,00') }],
  };
  return { b, resultat: calculerB(f, b, OPT) };
}

function copie(resultat: ResultatBudgets): ResultatBudgets {
  return JSON.parse(JSON.stringify(resultat)) as ResultatBudgets;
}

const mai = (r: ResultatBudgets) => bilanDu(r, MAI);
const juin = (r: ResultatBudgets) => bilanDu(r, JUIN);
const juillet = (r: ResultatBudgets) => bilanDu(r, JUILLET);
const ligne = (r: ResultatBudgets, id: string) => mai(r).budgets.lignes.find((l) => l.budgetId === id)!;
const dep = (r: ResultatBudgets, id: string) => mai(r).budgets.deplacements.liste.find((x) => x.id === id)!;

describe('2B-2 — les contrôles détectent les défauts volontaires', () => {
  it('le résultat sain ne déclenche aucun contrôle, et la situation exerce bien tout ce qu\'on veut vérifier', () => {
    const { b, resultat } = situation();
    expect(verifierInvariantsDeplacements(f, b, resultat)).toEqual([]);
    // Mai : reste libre connu, du non confirmé qui voyage, un apport d'épargne, un versement budget → épargne.
    expect(mai(resultat).resteLibre).not.toBeNull();
    expect(mai(resultat).budgets.deplacements.apportsEpargne).toBe(E('50,00'));
    expect(mai(resultat).budgets.deplacements.versementsEpargneDepuisBudgets).toBe(E('40,00'));
    expect(mai(resultat).budgets.deplacements.liste.some((x) => x.dontNonConfirme > 0)).toBe(true);
    // Juin : un déplacement non couvert (K17) ; le déplacement annulé n'existe pas.
    expect(juin(resultat).incoherences.some((k) => k.code === 'K17')).toBe(true);
    expect(resultat.deplacementsAnnules.map((x) => x.id)).toEqual(['d8']);
    // Juillet : un versement vers l'épargne proposé (K15), jamais rattaché seul.
    expect(resultat.rapprochementsDeplacements.map((x) => x.deplacementId)).toEqual(['d9']);
    expect(juillet(resultat).incoherences.some((k) => k.code === 'K15')).toBe(true);
    // Hors périodes, espèces.
    expect(resultat.deplacementsHorsPeriodes.map((x) => x.id)).toEqual(['d10']);
    expect(resultat.especesRetirees.total).toBe(E('80,00'));
  });

  const defauts: { nom: string; fabriquer: (r: ResultatBudgets) => void }[] = [
    // Les montants.
    { nom: 'un centime perdu sur un déplacement (couvert)', fabriquer: (r) => void (dep(r, 'd1').couvert -= 1) },
    { nom: 'un déplacement qui ne dit pas ce qu\'il couvre', fabriquer: (r) => void (dep(r, 'd2').nonCouvert += 1) },
    { nom: 'un montant non entier dans un déplacement', fabriquer: (r) => void (dep(r, 'd3').montant += 0.5) },
    { nom: 'un budget qui devient négatif', fabriquer: (r) => void (ligne(r, 'quotidien').restant = -1) },
    { nom: 'un restant faux d\'un centime après déplacements', fabriquer: (r) => void (ligne(r, 'vacances').restant += 1) },
    { nom: 'les entrées par déplacement d\'un budget modifiées', fabriquer: (r) => void (ligne(r, 'vacances').deplacementsEntrants += 1) },
    { nom: 'le disponible après déplacements ne tient plus compte des sorties', fabriquer: (r) => void (ligne(r, 'quotidien').disponibleApresDeplacements += 1) },
    { nom: 'un budget archivé qui reçoit un déplacement', fabriquer: (r) => { const l = ligne(r, 'anciennes'); l.archive = true; l.deplacementsEntrants = 1; } },
    // L'origine et le statut (précision 1).
    { nom: 'une somme non confirmée devenue « réellement disponible » par un déplacement', fabriquer: (r) => { const l = ligne(r, 'vacances'); l.reellementDisponible = l.restant; } },
    {
      nom: 'une somme non confirmée « blanchie » par un déplacement (le sûr dépasse ce qui est entré de sûr)',
      fabriquer: (r) => {
        const l = ligne(r, 'vacances');
        l.restantSur += l.restantNonConfirme;
        l.restantNonConfirme = 0;
        l.reellementDisponible = l.restantSur;
      },
    },
    { nom: 'l\'origine d\'un déplacement perdue (les origines ne font plus son montant)', fabriquer: (r) => void dep(r, 'd2').origines.pop() },
    { nom: 'un statut d\'origine changé (non confirmé → sûr) sans que la part non confirmée suive', fabriquer: (r) => void (dep(r, 'd2').origines.find((o) => o.statut === 'non-confirme')!.statut = 'sur') },
    { nom: 'une part non confirmée de déplacement plus grande que le déplacement', fabriquer: (r) => void (ligne(r, 'vacances').deplacementsEntrantsNonConfirmes += E('5 000,00')) },
    { nom: 'le non confirmé du reste libre dépasse ce qui lui reste', fabriquer: (r) => void (mai(r).budgets.deplacements.resteLibreNonConfirme = mai(r).resteLibre! + 1) },
    { nom: '« réellement disponible » du reste libre qui dépasse le reste libre', fabriquer: (r) => void (mai(r).budgets.deplacements.resteLibreReellementDisponible = mai(r).resteLibre! + 1) },
    { nom: '« réellement disponible » du reste libre qui ne retire pas le non confirmé', fabriquer: (r) => void (mai(r).budgets.deplacements.resteLibreReellementDisponible = mai(r).resteLibre!) },
    { nom: 'un non confirmé d\'épargne négatif', fabriquer: (r) => void (mai(r).budgets.deplacements.epargneNonConfirmee = -1) },
    // Un déplacement n'est ni une dépense ni un revenu (R6).
    { nom: 'un déplacement compté comme une dépense (le reste libre paie deux fois)', fabriquer: (r) => void (mai(r).depensesSurResteLibre = (mai(r).depensesSurResteLibre ?? 0) + E('60,00')) },
    { nom: 'un déplacement compté comme un revenu (apport d\'épargne ajouté aux revenus)', fabriquer: (r) => void (mai(r).revenus += E('50,00')) },
    { nom: 'un apport d\'épargne oublié dans l\'équation de conservation', fabriquer: (r) => void (mai(r).budgets.equation!.gauche -= E('50,00')) },
    { nom: 'un apport d\'épargne qui n\'est pas la somme des déplacements qui en viennent', fabriquer: (r) => void (mai(r).budgets.deplacements.apportsEpargne += 1) },
    { nom: 'un versement budget → épargne oublié', fabriquer: (r) => void (mai(r).budgets.deplacements.versementsEpargneDepuisBudgets -= 1) },
    { nom: 'un versement budget → épargne qui fait baisser le reste libre', fabriquer: (r) => void (mai(r).resteLibre! -= E('40,00')) },
    { nom: 'un reste libre faux d\'un centime', fabriquer: (r) => void (mai(r).resteLibre! += 1) },
    { nom: 'l\'équation de conservation fausse d\'un centime', fabriquer: (r) => void (mai(r).budgets.equation!.droite += 1) },
    { nom: 'les espèces prises au distributeur comptées comme une dépense', fabriquer: (r) => void (mai(r).budgets.depensesHorsBudget += E('80,00')) },
    { nom: 'les espèces prises au distributeur perdues', fabriquer: (r) => void (r.especesRetirees.total = 0) },
    // Déplacements perdus, doublés, hors périodes.
    { nom: 'un déplacement perdu', fabriquer: (r) => void mai(r).budgets.deplacements.liste.shift() },
    { nom: 'un déplacement compté deux fois', fabriquer: (r) => void mai(r).budgets.deplacements.liste.push({ ...mai(r).budgets.deplacements.liste[0]! }) },
    { nom: 'un déplacement hors périodes perdu', fabriquer: (r) => void r.deplacementsHorsPeriodes.shift() },
    { nom: 'un déplacement hors périodes compté aussi dans une période', fabriquer: (r) => void mai(r).budgets.deplacements.liste.push({ ...dep(r, 'd1'), id: 'd10' }) },
    // L'annulation (précision 2) : annulé = jamais existé.
    { nom: 'un déplacement annulé qui laisse une trace dans la période', fabriquer: (r) => void juin(r).budgets.deplacements.liste.push({ ...dep(r, 'd1'), id: 'd8', date: '2027-06-11' }) },
    { nom: 'un déplacement annulé qui n\'est plus listé comme annulé', fabriquer: (r) => void r.deplacementsAnnules.pop() },
    { nom: 'un déplacement annulé proposé au rapprochement (K15)', fabriquer: (r) => void r.rapprochementsDeplacements.push({ deplacementId: 'd8', candidats: [{ cle: 'x', dateNominale: '2027-07-28', montantPrevu: 1, ecartJours: 0, eloigne: false } as never], suggestion: null }) },
    // K17.
    { nom: 'K17 effacée : un déplacement non couvert sans alerte', fabriquer: (r) => void (juin(r).incoherences = juin(r).incoherences.filter((k) => k.code !== 'K17')) },
    { nom: 'K17 inventée : un déplacement couvert avec une alerte', fabriquer: (r) => void mai(r).incoherences.push({ code: 'K17', gravite: 'a-verifier', message: 'x', donnees: { deplacementId: 'd1' } } as never) },
    { nom: 'un reste libre donné alors qu\'un déplacement n\'est pas couvert', fabriquer: (r) => void (juin(r).resteLibre = E('100,00')) },
    { nom: '« je garde » sans que K17 soit levée', fabriquer: (r) => void (juin(r).budgets.deplacements.liste.find((x) => x.id === 'd7')!.garde = true) },
    // K15 : proposé, jamais rattaché seul.
    { nom: 'K15 effacée : un déplacement proposé au rapprochement sans période à vérifier', fabriquer: (r) => void (juillet(r).incoherences = juillet(r).incoherences.filter((k) => k.code !== 'K15')) },
    { nom: 'un déplacement proposé comme un versement saisi à la main', fabriquer: (r) => void r.rapprochements.push({ reference: 'deplacement:d9' } as never) },
    { nom: 'un déplacement listé comme un versement hors périodes', fabriquer: (r) => void r.versementsHorsPeriodes.push({ id: 'deplacement:d9' } as never) },
    { nom: 'une suggestion pour un déplacement qui n\'est pas un candidat proche', fabriquer: (r) => void (r.rapprochementsDeplacements[0]!.suggestion = 'inconnue@2027-07-28') },
    { nom: 'un rapprochement de déplacement sans aucun candidat', fabriquer: (r) => void (r.rapprochementsDeplacements[0]!.candidats = []) },
    // Les mots interdits et la fiabilité.
    { nom: 'un montant calculé présenté comme « en banque »', fabriquer: (r) => void (ligne(r, 'quotidien').libelle = 'Il vous reste 50 € en banque') },
    { nom: 'un montant calculé présenté comme « sur votre compte »', fabriquer: (r) => void (ligne(r, 'quotidien').libelle = 'Cet argent est sur votre compte') },
    { nom: 'l\'épargne présentée comme « mis de côté réellement »', fabriquer: (r) => void (ligne(r, 'quotidien').libelle = 'mis de côté réellement') },
    { nom: 'fiabilité « certain » avant le temps 2C', fabriquer: (r) => void ((mai(r).fiabilite as string) = 'certain') },
    { nom: 'la nature d\'un montant des déplacements qui n\'est plus dite', fabriquer: (r) => void ((mai(r).budgets.deplacements.natures as Record<string, string>)['resteLibreNonConfirme'] = 'saisi') },
    // La conservation.
    { nom: 'le cumulé entrant qui n\'est plus le restant de la période précédente', fabriquer: (r) => void (juin(r).budgets.lignes[0]!.cumuleEntrant += 1) },
    { nom: 'un avertissement « reste libre dépassé » sans reste libre négatif', fabriquer: (r) => void (mai(r).budgets.deplacements.avertissementResteLibre = { deplacementIds: ['d4'], depassement: 1 }) },
    { nom: 'des montants du reste libre donnés alors que le reste libre est inconnu', fabriquer: (r) => void (juin(r).budgets.deplacements.resteLibreNonConfirme = 0) },
  ];

  for (const { nom, fabriquer } of defauts) {
    it(`détecté : ${nom}`, () => {
      const { b, resultat } = situation();
      const fautif = copie(resultat);
      fabriquer(fautif);
      expect(verifierInvariantsDeplacements(f, b, fautif).length, `le défaut « ${nom} » n'a pas été détecté`).toBeGreaterThan(0);
    });
  }

  it('détecté : un déplacement pris pour une dépense dans le total des dépenses (un déplacement n\'est jamais une dépense)', () => {
    const { b, resultat } = situation();
    const fautif = copie(resultat);
    fautif.totalDepensesHorsPeriodes += E('25,00');
    expect(verifierInvariantsDeplacements(f, b, fautif).join(' ')).toMatch(/un déplacement a été pris pour une dépense/);
  });

  it('détecté : les contrôles connaissent l\'annulation — un déplacement annulé dans les faits mais encore présent dans le résultat', () => {
    const { b } = situation();
    const bAnnule: FaitsBudgets = { ...b, deplacements: b.deplacements!.map((x) => (x.id === 'd1' ? { ...x, annule: true } : x)) };
    // Le résultat d'AVANT l'annulation ne correspond plus aux faits : le contrôle le voit.
    const ancien = calculerB(f, b, OPT);
    expect(verifierInvariantsDeplacements(f, bAnnule, ancien).join(' ')).toMatch(/ne sont pas ceux qui existent/);
  });
});
