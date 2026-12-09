import { describe, expect, it } from 'vitest';
import {
  ajouterJours,
  appliquerChoixDepenses,
  calculerBilans,
  calculerBilansAvecBudgets,
  comparerDates,
  dateDuMois,
  ErreurMoteur,
  genererEcheances,
  type Budget,
  type ConfirmationDepenses,
  type Depense,
  type FaitsBudgets,
  type FaitsMoteur,
  type OptionsCalcul,
  type PartDepense,
  type ResultatBudgets,
  type TicketRetrouve,
} from '../../../src/engine/index';
import { faits, mensuelle } from './aides';
import { verifierInvariantsBudgets } from './aides-budgets';

// Temps 2B-1 : des situations tirées au hasard (graine fixe : les tests restent reproductibles). Après CHAQUE calcul, les contrôles
// « anti-double comptage » du temps 2B-1 : aucune dépense perdue ni comptée deux fois, aucun montant négatif, le non confirmé jamais
// plus grand que le cumulé, le cumulé d'une période est le restant de la précédente, l'équation de conservation vraie au centime.

function melangeur(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

interface Tirage {
  f: FaitsMoteur;
  b: FaitsBudgets;
  options: OptionsCalcul;
}

const CATEGORIES = ['c1', 'c2', 'c3', 'c4', 'c5'];

function tirage(graine: number): Tirage {
  const hasard = melangeur(graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const choix = <T,>(liste: readonly T[]): T => liste[entier(0, liste.length - 1)]!;
  const peut = (probabilite: number): boolean => hasard() < probabilite;
  const instant = (date: string): string => `${date}T${String(entier(0, 23)).padStart(2, '0')}:${String(entier(0, 59)).padStart(2, '0')}:00Z`;

  const debutSuivi = dateDuMois(2027, entier(1, 12), entier(1, 28));
  const type = choix(['mois-civil', 'mois-civil', 'jour-choisi', 'paie-a-paie'] as const);
  const regles = [mensuelle('salaire', 'revenu', 'Salaire', entier(100_000, 400_000), entier(1, 31))];
  for (let i = 0; i < entier(0, 3); i += 1) {
    regles.push({ ...mensuelle(`charge${i}`, 'charge', `Charge ${i}`, entier(1_000, 90_000), entier(1, 31), peut(0.3) ? { precision: 'approximatif' } : {}), ...(peut(0.8) ? { categorie: choix(['k1', 'k2', 'c1']) } : {}) });
  }
  if (peut(0.4)) {
    regles.push(mensuelle('epargne', 'epargne', 'Épargne', entier(1_000, 30_000), entier(1, 28)));
  }
  const f: FaitsMoteur = {
    ...faits({ regles, debutSuivi }),
    reglagesPeriode:
      type === 'mois-civil'
        ? [{ type: 'mois-civil', dateEffet: '2020-01-01' }]
        : type === 'jour-choisi'
          ? [{ type: 'jour-choisi', jourChoisi: entier(1, 31), dateEffet: '2020-01-01' }]
          : [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }],
    ...(peut(0.15) ? { completude: { revenus: 'complete', charges: 'complete', epargne: 'complete', budgets: 'a-completer' } } : {}),
  };
  const jusquau = ajouterJours(debutSuivi, entier(40, 300));
  const options: OptionsCalcul = { jusquau, ...(peut(0.7) ? { aujourdhui: ajouterJours(debutSuivi, entier(0, 280)) } : {}) };
  const debuts = calculerBilans(f, options).periodes.map((p) => p.periode.debut);

  const budgets: Budget[] = [];
  for (let i = 0; i < entier(0, 4) && debuts.length > 0; i += 1) {
    const position = entier(0, debuts.length - 1);
    const debut = debuts[position]!;
    const apres = debuts.slice(position + 1);
    const archiveLe = apres.length > 0 && peut(0.25) ? choix(apres) : undefined;
    const dotations = [{ dateEffet: debut, montant: entier(0, 80_000) }];
    const versionPlusTard = apres.filter((d) => archiveLe === undefined || comparerDates(d, archiveLe) < 0);
    if (versionPlusTard.length > 0 && peut(0.25)) {
      dotations.push({ dateEffet: choix(versionPlusTard), montant: entier(0, 80_000) });
    }
    const categories = [...new Set(Array.from({ length: entier(1, 3) }, () => choix(CATEGORIES)))].map((categorie) => ({
      categorie,
      ...(peut(0.12) ? { depuis: ajouterJours(debutSuivi, entier(0, 150)) } : {}),
      ...(peut(0.08) ? { jusqua: ajouterJours(debutSuivi, entier(150, 400)) } : {}),
    }));
    budgets.push({ id: `b${i}`, libelle: `Budget ${i}`, debut, ...(archiveLe === undefined ? {} : { archiveLe }), dotations: dotations.filter((d, k, tous) => tous.findIndex((x) => x.dateEffet === d.dateEffet) === k), categories });
  }

  const cles = regles
    .filter((r) => r.nature === 'charge')
    .flatMap((r) => genererEcheances(r, debutSuivi, ajouterJours(jusquau, 40)).map((e) => e.cle));
  const depenses: Depense[] = [];
  for (let i = 0; i < entier(0, 10); i += 1) {
    const date = ajouterJours(debutSuivi, entier(-40, (entier(40, 300) + 30)));
    const parts: PartDepense[] = Array.from({ length: peut(0.25) ? entier(2, 3) : 1 }, () => ({
      categorie: peut(0.15) ? null : choix([...CATEGORIES, 'k1', 'k2']),
      montant: entier(1, 60_000),
      ...(cles.length > 0 && peut(0.06) ? { echeanceCle: choix(cles) } : {}),
    }));
    depenses.push({
      id: `d${i}`,
      date,
      libelle: peut(0.3) ? 'Supermarché' : `Dépense ${i}`,
      parts,
      ...(peut(0.06) ? { montant: entier(1, 100_000) } : {}),
      ...(peut(0.08) ? { supprimee: true } : {}),
      ...(peut(0.5) ? { modifieeLe: instant(ajouterJours(date, entier(-2, 60))) } : {}),
      ...(peut(0.1) ? { datePrecedente: ajouterJours(date, entier(-30, 30)) } : {}),
      ...(peut(0.2) ? { compterDansLaPremierePeriode: true } : {}),
    });
  }
  // Des doublons exprès.
  if (depenses.length > 0 && peut(0.2)) {
    const modele = depenses[0]!;
    depenses.push({ ...modele, id: 'copie', parts: modele.parts.map((p) => ({ ...p })) });
  }
  const tickets: TicketRetrouve[] = [];
  if (depenses.length > 0 && peut(0.1)) {
    const cible = choix(depenses);
    tickets.push({ id: 't1', date: peut(0.7) ? cible.date : ajouterJours(cible.date, 3), parts: peut(0.5) ? cible.parts.map((p) => ({ ...p })) : [{ categorie: choix(CATEGORIES), montant: entier(1, 60_000) }], ...(peut(0.3) ? { choix: choix(['garder-ma-saisie', 'prendre-le-ticket'] as const) } : {}) });
    const index = depenses.indexOf(cible);
    depenses[index] = { ...cible, ticketId: 't1' };
  }
  const confirmations: ConfirmationDepenses[] = [];
  const periodesCalculees = calculerBilans(f, options).periodes;
  periodesCalculees.forEach((bilan, i) => {
    if (peut(0.4)) {
      const dernier = ajouterJours(bilan.periode.fin, -1);
      confirmations.push({
        id: `conf${i}`,
        periodeDebut: bilan.periode.debut,
        jusquau: peut(0.7) ? dernier : ajouterJours(bilan.periode.debut, entier(0, Math.max(0, bilan.periode.nombreDeJours - 2))),
        faiteLe: instant(ajouterJours(bilan.periode.fin, entier(-10, 40))),
      });
    }
  });
  return {
    f,
    b: {
      budgets,
      ...(depenses.length > 0 ? { depenses } : {}),
      ...(tickets.length > 0 ? { tickets } : {}),
      ...(confirmations.length > 0 ? { confirmations } : {}),
      ...(peut(0.1) ? { depensesDistinctes: depenses.filter(() => peut(0.4)).map((d) => d.id) } : {}),
    },
    options,
  };
}

const NOMBRE = Number(process.env.KOMBIEN_CAS_ALEATOIRES ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);

function calculerOuNull(f: FaitsMoteur, b: FaitsBudgets, options: OptionsCalcul): ResultatBudgets | null {
  try {
    return calculerBilansAvecBudgets(f, b, options);
  } catch (erreur) {
    if (erreur instanceof ErreurMoteur) {
      return null; // des faits refusés avec un message clair : jamais un calcul faux
    }
    throw erreur;
  }
}

describe('2B-1 — des milliers de situations tirées au hasard : les invariants tiennent après chaque calcul', () => {
  it(`${NOMBRE} situations : aucun contrôle ne se déclenche (dépenses ni perdues ni doublées, équation vraie au centime, non confirmé borné, cumuls reportés)`, () => {
    let calculees = 0;
    let refusees = 0;
    let avecResteLibre = 0;
    let avecDepassement = 0;
    let avecNonConfirme = 0;
    let avecAPart = 0;
    let avecK14 = 0;
    let avecK16 = 0;
    let avecDoublons = 0;
    let avecResteLibreNegatif = 0;
    let avecK18 = 0;
    let avecPeriodeProvisoire = 0;
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const t = tirage(graine);
      const resultat = calculerOuNull(t.f, t.b, t.options);
      if (resultat === null) {
        refusees += 1;
        continue;
      }
      calculees += 1;
      expect(verifierInvariantsBudgets(t.f, t.b, resultat), `graine ${graine}`).toEqual([]);
      avecResteLibre += resultat.periodes.some((p) => p.resteLibre !== null && p.budgets.lignes.length > 0) ? 1 : 0;
      avecDepassement += resultat.periodes.some((p) => p.budgets.depassements > 0) ? 1 : 0;
      avecNonConfirme += resultat.periodes.some((p) => p.budgets.lignes.some((l) => l.cumuleEntrantNonConfirme > 0)) ? 1 : 0;
      avecAPart += resultat.depensesHorsPeriodes.length > 0 ? 1 : 0;
      avecK14 += resultat.rapprochementsDepenses.length > 0 ? 1 : 0;
      avecK16 += resultat.periodes.some((p) => p.incoherences.some((k) => k.code === 'K16')) ? 1 : 0;
      avecDoublons += resultat.doublons.length > 0 ? 1 : 0;
      avecResteLibreNegatif += resultat.periodes.some((p) => p.resteLibre !== null && p.resteLibre < 0) ? 1 : 0;
      avecK18 += resultat.periodes.some((p) => p.incoherences.some((k) => k.code === 'K18')) ? 1 : 0;
      avecPeriodeProvisoire += resultat.periodes.some((p) => p.periodeProvisoire) ? 1 : 0;
    }
    // Les tirages doivent vraiment exercer tout ce qu'on prétend vérifier (sinon le test ne prouverait rien).
    expect(refusees, 'trop de situations refusées').toBeLessThan(NOMBRE * 0.05);
    for (const [nom, n] of Object.entries({ avecResteLibre, avecDepassement, avecNonConfirme, avecAPart, avecK14, avecK16, avecDoublons, avecResteLibreNegatif, avecK18, avecPeriodeProvisoire })) {
      expect(n, `les tirages ne couvrent pas « ${nom} »`).toBeGreaterThan(NOMBRE / 400);
    }
    expect(calculees).toBeGreaterThan(NOMBRE * 0.9);
  }, DELAI);

  it('l\'ordre des faits ne change rien au résultat (budgets, dépenses, confirmations, tickets dans le désordre)', () => {
    for (let graine = 1; graine <= 700; graine += 1) {
      const t = tirage(graine);
      const reference = calculerOuNull(t.f, t.b, t.options);
      const hasard = melangeur(graine * 7919);
      const melanger = <T,>(liste: readonly T[] | undefined): T[] | undefined =>
        liste === undefined ? undefined : [...liste].sort(() => hasard() - 0.5);
      const melange: FaitsBudgets = {
        budgets: melanger(t.b.budgets) ?? [],
        ...(t.b.depenses === undefined ? {} : { depenses: melanger(t.b.depenses) ?? [] }),
        ...(t.b.tickets === undefined ? {} : { tickets: melanger(t.b.tickets) ?? [] }),
        ...(t.b.confirmations === undefined ? {} : { confirmations: melanger(t.b.confirmations) ?? [] }),
        ...(t.b.depensesDistinctes === undefined ? {} : { depensesDistinctes: melanger(t.b.depensesDistinctes) ?? [] }),
      };
      const autre = calculerOuNull(t.f, melange, t.options);
      expect(JSON.stringify(autre), `graine ${graine}`).toBe(JSON.stringify(reference));
    }
  }, DELAI);

  it('le résultat d\'une période ne dépend jamais de la durée demandée', () => {
    for (let graine = 1; graine <= 500; graine += 1) {
      const t = tirage(graine);
      const court = calculerOuNull(t.f, t.b, t.options);
      const long = calculerOuNull(t.f, t.b, { ...t.options, jusquau: ajouterJours(t.options.jusquau, 90) });
      if (court === null || long === null) {
        continue;
      }
      for (const bilan of court.periodes) {
        const autre = long.periodes.find((p) => p.periode.debut === bilan.periode.debut);
        expect(JSON.stringify(autre?.budgets), `graine ${graine} ${bilan.periode.debut}`).toBe(JSON.stringify(bilan.budgets));
        expect(autre?.resteLibre, `graine ${graine} ${bilan.periode.debut}`).toBe(bilan.resteLibre);
      }
    }
  }, DELAI);

  it('les confirmations ne changent QUE la répartition sûr / non confirmé : jamais le total, le reste libre, les dépassements ni les restants', () => {
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine);
      const avec = calculerOuNull(t.f, t.b, t.options);
      const { confirmations: _c, ...sansConfirmations } = t.b;
      const sans = calculerOuNull(t.f, sansConfirmations, t.options);
      if (avec === null || sans === null) {
        continue;
      }
      expect(avec.periodes.map((p) => p.resteLibre), `graine ${graine}`).toEqual(sans.periodes.map((p) => p.resteLibre));
      avec.periodes.forEach((p, i) => {
        const autres = sans.periodes[i]!;
        expect(p.budgets.lignes.map((l) => [l.budgetId, l.disponible, l.depense, l.depassement, l.restant]), `graine ${graine}`).toEqual(
          autres.budgets.lignes.map((l) => [l.budgetId, l.disponible, l.depense, l.depassement, l.restant]),
        );
      });
    }
  }, DELAI);

  it('tout confirmer remet le non confirmé à zéro ; une confirmation qui tombe ne le fait jamais baisser', () => {
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine);
      const base = calculerOuNull(t.f, { ...t.b, confirmations: [] }, t.options);
      if (base === null) {
        continue;
      }
      const toutes: ConfirmationDepenses[] = base.periodes.map((p, i) => ({ id: `tout${i}`, periodeDebut: p.periode.debut, jusquau: ajouterJours(p.periode.fin, -1), faiteLe: '2099-01-01T00:00:00Z' }));
      const confirme = calculerOuNull(t.f, { ...t.b, confirmations: toutes }, t.options);
      expect(confirme, `graine ${graine}`).not.toBeNull();
      for (const bilan of confirme?.periodes ?? []) {
        for (const l of bilan.budgets.lignes) {
          expect(l.cumuleEntrantNonConfirme, `graine ${graine} ${bilan.periode.debut} ${l.budgetId}`).toBe(0);
        }
      }
      // Sans aucune confirmation, le non confirmé est maximal : jamais moins qu'avec des confirmations.
      confirme?.periodes.forEach((p, i) => {
        p.budgets.lignes.forEach((l, k) => {
          expect(base.periodes[i]!.budgets.lignes[k]!.cumuleEntrantNonConfirme).toBeGreaterThanOrEqual(l.cumuleEntrantNonConfirme);
        });
      });
    }
  }, DELAI);

  it('changer de budgets à partir du début d\'une période ne change JAMAIS une période terminée avant (au centime)', () => {
    let essais = 0;
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine);
      const base = calculerOuNull(t.f, t.b, t.options);
      if (base === null || base.periodes.length < 3) {
        continue;
      }
      const hasard = melangeur(graine * 31);
      const k = 1 + Math.floor(hasard() * (base.periodes.length - 1));
      const dateEffet = base.periodes[k]!.periode.debut;
      // Les budgets existants sont archivés à la date d'effet ; un nouveau budget prend le relais, avec d'autres catégories.
      const archives: Budget[] = t.b.budgets.flatMap((b): Budget[] => {
        if (comparerDates(b.debut, dateEffet) >= 0) {
          return [];
        }
        const { archiveLe, ...reste } = b;
        return archiveLe !== undefined && archiveLe !== null && comparerDates(archiveLe, dateEffet) <= 0 ? [b] : [{ ...reste, archiveLe: dateEffet, dotations: b.dotations.filter((d) => comparerDates(d.dateEffet, dateEffet) < 0) }];
      });
      const nouveau: Budget = { id: 'nouveau', libelle: 'Nouveau', debut: dateEffet, dotations: [{ dateEffet, montant: 12_345 }], categories: [{ categorie: 'c1' }, { categorie: 'c2' }] };
      const apres: FaitsBudgets = { ...t.b, budgets: [...archives, nouveau] };
      const change = calculerOuNull(t.f, apres, t.options);
      if (change === null) {
        continue;
      }
      essais += 1;
      expect(JSON.stringify(change.periodes.slice(0, k).map((p) => p.budgets)), `graine ${graine} (effet ${dateEffet})`).toBe(JSON.stringify(base.periodes.slice(0, k).map((p) => p.budgets)));
      expect(change.periodes.slice(0, k).map((p) => p.resteLibre)).toEqual(base.periodes.slice(0, k).map((p) => p.resteLibre));
      expect(verifierInvariantsBudgets(t.f, apres, change), `graine ${graine}`).toEqual([]);
    }
    expect(essais).toBeGreaterThan(300);
  }, DELAI);

  it('compter une dépense dans la première période sur choix est réversible, ne change jamais sa date ni le total des dépenses', () => {
    let essais = 0;
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine);
      if (t.b.depenses === undefined) {
        continue;
      }
      const sans: FaitsBudgets = { ...t.b, depenses: t.b.depenses.map(({ compterDansLaPremierePeriode: _c, ...d }) => d) };
      const ref = calculerOuNull(t.f, sans, t.options);
      if (ref === null) {
        continue;
      }
      const choix = ref.depensesHorsPeriodes.filter((d) => d.rattachable).map((d) => ({ genre: 'premiere-periode' as const, depenseId: d.depenseId, compter: true }));
      if (choix.length === 0) {
        continue;
      }
      essais += 1;
      const avec = appliquerChoixDepenses(t.f, sans, choix);
      const r = calculerOuNull(avec.faits, avec.budgets, t.options);
      expect(r, `graine ${graine}`).not.toBeNull();
      expect(verifierInvariantsBudgets(avec.faits, avec.budgets, r!), `graine ${graine}`).toEqual([]);
      const total = (x: ResultatBudgets): number => x.totalDepensesHorsPeriodes + x.periodes.reduce((s, p) => s + p.budgets.depensesDansLesBudgets + p.budgets.depensesHorsBudget + p.budgets.depensesNonAttribuees, 0);
      expect(total(r!), `graine ${graine}`).toBe(total(ref));
      const retour = appliquerChoixDepenses(avec.faits, avec.budgets, choix.map((c) => ({ ...c, compter: false })));
      expect(JSON.stringify(calculerOuNull(retour.faits, retour.budgets, t.options)), `graine ${graine}`).toBe(JSON.stringify(ref));
    }
    expect(essais).toBeGreaterThan(30);
  }, DELAI);
});
