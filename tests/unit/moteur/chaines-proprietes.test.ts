import { describe, expect, it } from 'vitest';
import type { Deplacement, Depense, FaitsBudgets, FaitsMoteur, Remboursement, ResultatBudgets } from '../../../src/engine/index';
import { bilanDu, budget, calculerB, confirmation, depense, faitsJeuDeDepart } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE, totalNonConfirme } from './aides-deplacements';
import { rembourse, verifierInvariantsRemboursements } from './aides-remboursements';

// LOT 2B-4 — PREUVES DE CHAÎNE sur des tirages au hasard (graine fixe ; `KOMBIEN_CAS_ALEATOIRES` change le nombre de situations, un million lors
// de la vérification finale). Tests écrits AVANT toute correction du moteur. Deux preuves INDÉPENDANTES du moteur :
//  A. « jamais de déficit masqué » : un petit simulateur à soldes entiers (ce que le budget a, jour après jour : dépenses, puis déplacement,
//     puis remboursements) dit s'il manque de l'argent à un déplacement ; K17 doit être donnée EXACTEMENT dans ce cas, et le restant de chaque
//     budget doit valoir le solde simulé quand rien ne manque.
//  B. « l'origine se conserve » : un remboursement ne rend jamais plus que ce que la dépense avait pris (jamais plus de non confirmé ni de total
//     que dans le monde sans la dépense), un remboursement complet rend EXACTEMENT le monde sans la dépense (totaux), et sans déplacement
//     entre les deux il rend la composition exacte, budget par budget ; les faits enregistrés ne sont jamais modifiés.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);
const f: FaitsMoteur = faitsJeuDeDepart();
const MONTANTS = [500, 800, 1100, 3100, 3700, 4400];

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

function geler<T>(x: T): T {
  if (x !== null && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const valeur of Object.values(x as Record<string, unknown>)) {
      geler(valeur);
    }
  }
  return x;
}

const IDS = ['a', 'b', 'c'] as const;
const k17 = (r: ResultatBudgets, debut: string): number => bilanDu(r, debut).incoherences.filter((k) => k.code === 'K17').length;

// ─── A. Un seul mois (janvier) : le déficit n'est jamais masqué ───────────────────────────────────────────────────────────────────────────

interface CasA {
  b: FaitsBudgets;
  soldes: Record<string, number>;
  manque: boolean;
  fin: Record<string, number>;
}

function tirerA(graine: number): CasA {
  const hasard = melangeur(graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const dot: Record<string, number> = {};
  const budgets = IDS.map((id) => {
    dot[id] = entier(1, 8) * 1000;
    return budget(id, dot[id]!, [id]);
  });
  const jours = [...new Set(Array.from({ length: entier(2, 9) }, () => entier(2, 28)))].sort((x, y) => x - y); // un jour = un tour : dépenses, déplacement, remboursements (M4)
  const date = (j: number): string => `2027-01-${String(j).padStart(2, '0')}`;
  const depenses: Depense[] = [];
  const remboursements: Remboursement[] = [];
  const moves: Deplacement[] = [];
  const restantARembourser = new Map<string, number>();
  const budgetDe = new Map<string, string>();
  const solde: Record<string, number> = { ...dot };
  let manque = false;
  let dernierJourDeplacement = 0;
  for (const j of jours) {
    // 1. les dépenses du jour
    if (hasard() < 0.6) {
      const id = `d${depenses.length}`;
      const cible = IDS[entier(0, 2)]!;
      const montant = MONTANTS[entier(0, MONTANTS.length - 1)]!;
      depenses.push(depense(id, date(j), montant, cible));
      restantARembourser.set(id, montant);
      budgetDe.set(id, cible);
      solde[cible] = (solde[cible] ?? 0) - montant;
    }
    // 2. un seul déplacement par jour (l'ordre entre déplacements d'un même jour est prouvé ailleurs)
    if (hasard() < 0.5 && j !== dernierJourDeplacement) {
      const de = hasard() < 0.2 ? RESTE_LIBRE : bud(IDS[entier(0, 2)]!);
      const vers = hasard() < 0.2 ? RESTE_LIBRE : bud(IDS[entier(0, 2)]!);
      const meme = JSON.stringify(de) === JSON.stringify(vers) || (de.genre === 'reste-libre' && vers.genre === 'reste-libre');
      if (!meme) {
        const montant = MONTANTS[entier(0, MONTANTS.length - 1)]!;
        moves.push(deplacement(`m${moves.length}`, date(j), montant, de, vers));
        dernierJourDeplacement = j;
        if (de.genre === 'budget') {
          if (montant > Math.max(0, solde[de.budgetId] ?? 0)) {
            manque = true;
          }
          solde[de.budgetId] = (solde[de.budgetId] ?? 0) - montant;
        }
        if (vers.genre === 'budget') {
          solde[vers.budgetId] = (solde[vers.budgetId] ?? 0) + montant;
        }
      }
    }
    // 3. les remboursements du jour (après les déplacements, M4), jamais au-delà de la dépense
    if (depenses.length > 0 && hasard() < 0.5) {
      const d = depenses[entier(0, depenses.length - 1)]!;
      const reste = restantARembourser.get(d.id) ?? 0;
      if (reste > 0 && d.date <= date(j)) {
        const montant = Math.min(reste, MONTANTS[entier(0, MONTANTS.length - 1)]!);
        remboursements.push(rembourse(`r${remboursements.length}`, date(j), montant, d.id));
        restantARembourser.set(d.id, reste - montant);
        const cible = budgetDe.get(d.id)!;
        solde[cible] = (solde[cible] ?? 0) + montant;
      }
    }
  }
  const fin: Record<string, number> = {};
  for (const id of IDS) {
    fin[id] = Math.max(0, solde[id] ?? 0);
  }
  return { b: { budgets, depenses, deplacements: moves, remboursements }, soldes: dot, manque, fin };
}

describe('2B-4 — preuve A : un remboursement ne masque JAMAIS un déficit réel (simulateur à soldes entiers, un mois)', () => {
  it(`K17 est donnée EXACTEMENT quand le budget n'a pas assez AU MOMENT du déplacement ; sinon le restant de chaque budget est le solde simulé (${NOMBRE} situations)`, { timeout: DELAI }, () => {
    let avecManque = 0;
    let sansManque = 0;
    let avecRemboursementApresDeplacement = 0;
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const cas = tirerA(graine);
      if (cas.b.deplacements!.length === 0) {
        continue;
      }
      const r = calculerB(f, cas.b, { jusquau: '2027-01-31', aujourdhui: '2027-01-31' });
      const periode = bilanDu(r, '2027-01-01');
      const autres = periode.incoherences.filter((k) => k.code !== 'K17');
      if (autres.length > 0) {
        continue; // un autre contrôle (doublon probable, charge ressemblante…) rend la période « à vérifier » : hors sujet ici
      }
      expect(k17(r, '2027-01-01') > 0, `graine ${graine} : K17 ⇔ il manque de l'argent à un déplacement`).toBe(cas.manque);
      if (cas.manque) {
        avecManque += 1;
        expect(periode.resteLibre, `graine ${graine} : aucun reste libre quand il manque de l'argent`).toBeNull();
      } else {
        sansManque += 1;
        for (const ligne of periode.budgets.lignes) {
          expect(ligne.restant, `graine ${graine} : restant de ${ligne.budgetId}`).toBe(cas.fin[ligne.budgetId]);
        }
      }
      if (cas.b.remboursements!.some((x) => cas.b.deplacements!.some((m) => m.date <= x.date))) {
        avecRemboursementApresDeplacement += 1;
      }
      expect(verifierInvariantsRemboursements(f, cas.b, r), `graine ${graine}`).toEqual([]);
    }
    // Les tirages exercent vraiment les deux cas et des remboursements postérieurs à un déplacement (sinon le test ne prouverait rien).
    expect(avecManque).toBeGreaterThan(NOMBRE / 40);
    expect(sansManque).toBeGreaterThan(NOMBRE / 40);
    expect(avecRemboursementApresDeplacement).toBeGreaterThan(NOMBRE / 40);
  });
});

// ─── B. Trois mois : l'origine des sommes non confirmées se conserve ──────────────────────────────────────────────────────────────────────

const PERIODES = ['2027-01-01', '2027-02-01', '2027-03-01'];
const OPT_MARS = { jusquau: '2027-03-31', aujourdhui: '2027-03-31' };

interface CasB {
  budgets: ReturnType<typeof budget>[];
  depenses: Depense[];
  moves: Deplacement[];
  rembs: Remboursement[];
  confirmations: NonNullable<FaitsBudgets['confirmations']>;
  /** Vrai si un déplacement tombe entre le jour d'une dépense et celui d'un de ses remboursements. */
  deplacementEntreDeux: boolean;
}

function tirerB(graine: number): CasB {
  const hasard = melangeur(graine * 7 + 3);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const budgets = ['a', 'b'].map((id) => budget(id, entier(3, 6) * 1000, [id]));
  const depenses: Depense[] = [];
  const moves: Deplacement[] = [];
  const rembs: Remboursement[] = [];
  const date = (mois: number, j: number): string => `2027-0${mois}-${String(j).padStart(2, '0')}`;
  const joursDeplacement = new Set<string>();
  for (let mois = 2; mois <= 3; mois += 1) {
    for (let i = 0; i < entier(0, 2); i += 1) {
      depenses.push(depense(`d${depenses.length}`, date(mois, entier(2, 14)), MONTANTS[entier(0, MONTANTS.length - 1)]!, entier(0, 1) === 0 ? 'a' : 'b'));
    }
    if (hasard() < 0.7) {
      const j = entier(2, 27);
      const sens = entier(0, 3);
      const de = sens === 0 ? RESTE_LIBRE : bud(sens === 1 ? 'b' : 'a');
      const vers = sens === 1 || sens === 3 ? bud('a') : sens === 2 ? bud('b') : bud('a');
      const memeExtremite = JSON.stringify(de) === JSON.stringify(vers);
      if (!memeExtremite) {
        moves.push(deplacement(`m${moves.length}`, date(mois, j), MONTANTS[entier(0, 2)]!, de, vers));
        joursDeplacement.add(date(mois, j));
      }
    }
  }
  let deplacementEntreDeux = false;
  for (const d of depenses) {
    let reste = d.parts!.reduce((t, p) => t + p.montant, 0);
    const nombre = entier(0, 3);
    for (let i = 0; i < nombre && reste > 0; i += 1) {
      const mois = d.date.slice(0, 7);
      const jourMin = Number(d.date.slice(8));
      const jour = entier(jourMin, 28);
      const montant = i === nombre - 1 && hasard() < 0.6 ? reste : Math.min(reste, MONTANTS[entier(0, MONTANTS.length - 1)]!);
      rembs.push(rembourse(`r${rembs.length}`, `${mois}-${String(jour).padStart(2, '0')}`, montant, d.id));
      reste -= montant;
      if (moves.some((m) => m.date >= d.date && m.date <= `${mois}-${String(jour).padStart(2, '0')}`)) {
        deplacementEntreDeux = true;
      }
    }
  }
  const confirmations: NonNullable<FaitsBudgets['confirmations']> = [];
  if (hasard() < 0.5) {
    confirmations.push(confirmation('c1', PERIODES[0]!, '2027-01-31', '2027-02-01T09:00:00Z'));
  }
  if (hasard() < 0.4) {
    confirmations.push(confirmation('c2', PERIODES[1]!, '2027-02-28', '2027-03-01T09:00:00Z'));
  }
  return { budgets, depenses, moves, rembs, confirmations, deplacementEntreDeux };
}

const monde = (c: CasB, avecDepenses: boolean, rembs: Remboursement[]): FaitsBudgets => ({
  budgets: c.budgets,
  depenses: avecDepenses ? c.depenses : [],
  deplacements: c.moves,
  remboursements: rembs,
  confirmations: c.confirmations,
});

interface Totaux {
  nc: number;
  restants: number;
  resteLibre: number;
}

function totaux(r: ResultatBudgets, debut: string): Totaux | null {
  const p = bilanDu(r, debut);
  if (p.incoherences.length > 0 || p.resteLibre === null || p.budgets.lignes.some((l) => l.depassement > 0 || l.deplacementsNonCouverts > 0)) {
    return null;
  }
  return { nc: totalNonConfirme(p), restants: p.budgets.lignes.reduce((t, l) => t + l.restant, 0), resteLibre: p.resteLibre };
}

describe('2B-4 — preuve B : l\'origine des sommes non confirmées se conserve à travers dépenses, remboursements, déplacements et confirmations', () => {
  it(`un remboursement ne rend jamais plus que la dépense n'avait pris ; complet, il rend EXACTEMENT le monde sans la dépense ; sans déplacement entre les deux, budget par budget (${NOMBRE} situations)`, { timeout: DELAI }, () => {
    let evalues = 0;
    let complets = 0;
    let partiels = 0;
    let composition = 0;
    let entreDeux = 0;
    let avecNonConfirme = 0;
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const c = tirerB(graine);
      if (c.depenses.length === 0) {
        continue;
      }
      const faits0 = monde(c, false, []);
      const faitsDep = monde(c, true, []);
      const faitsRef = monde(c, true, c.rembs);
      geler(faits0);
      geler(faitsDep);
      geler(faitsRef);
      const r0 = calculerB(f, faits0, OPT_MARS);
      const rDep = calculerB(f, faitsDep, OPT_MARS);
      const rRef = calculerB(f, faitsRef, OPT_MARS);
      for (const [faits, r] of [[faitsDep, rDep], [faitsRef, rRef]] as const) {
        expect(verifierInvariantsRemboursements(f, faits, r), `graine ${graine}`).toEqual([]);
      }
      // Les opérations enregistrées ne sont jamais modifiées : les déplacements du résultat sont ceux saisis, au caractère près.
      const saisis = JSON.stringify(c.moves.map((m) => [m.id, m.date, m.montant, m.de, m.vers]).sort());
      for (const debut of PERIODES) {
        const vus = bilanDu(rRef, debut).budgets.deplacements.liste.map((m) => [m.id, m.date, m.montant, m.de, m.vers]);
        const attendus = c.moves.filter((m) => m.date.slice(0, 7) === debut.slice(0, 7)).map((m) => [m.id, m.date, m.montant, m.de, m.vers]);
        expect(JSON.stringify(vus.sort()), `graine ${graine} ${debut}`).toBe(JSON.stringify(attendus.sort()));
      }
      expect(saisis.length).toBeGreaterThan(0);
      const sansArgentManquant = PERIODES.every((p) => totaux(r0, p) !== null && totaux(rDep, p) !== null && totaux(rRef, p) !== null);
      if (!sansArgentManquant) {
        continue;
      }
      evalues += 1;
      const complet = c.depenses.every((d) => c.rembs.filter((x) => (x.depenseIds ?? []).includes(d.id)).reduce((t, x) => t + x.montant, 0) === d.parts!.reduce((t, p) => t + p.montant, 0));
      for (const p of PERIODES) {
        const t0 = totaux(r0, p)!;
        const tDep = totaux(rDep, p)!;
        const tRef = totaux(rRef, p)!;
        expect(tDep.nc <= tRef.nc && tRef.nc <= t0.nc, `graine ${graine} ${p} : non confirmé ${tDep.nc} ≤ ${tRef.nc} ≤ ${t0.nc}`).toBe(true);
        expect(tDep.restants <= tRef.restants && tRef.restants <= t0.restants, `graine ${graine} ${p} : restants`).toBe(true);
        if (complet) {
          expect(tRef, `graine ${graine} ${p} : remboursements complets = monde sans la dépense`).toEqual(t0);
        }
        if (t0.nc > 0) {
          avecNonConfirme += 1;
        }
      }
      if (complet) {
        complets += 1;
        if (!c.deplacementEntreDeux) {
          composition += 1;
          for (const p of PERIODES) {
            const a = bilanDu(rRef, p).budgets.lignes.map((l) => [l.budgetId, l.restantSur, l.restantNonConfirme]);
            const b = bilanDu(r0, p).budgets.lignes.map((l) => [l.budgetId, l.restantSur, l.restantNonConfirme]);
            expect(a, `graine ${graine} ${p} : composition budget par budget`).toEqual(b);
          }
        }
      } else {
        partiels += 1;
      }
      if (c.deplacementEntreDeux) {
        entreDeux += 1;
      }
    }
    expect(evalues).toBeGreaterThan(NOMBRE / 20);
    expect(complets).toBeGreaterThan(NOMBRE / 100);
    expect(partiels).toBeGreaterThan(NOMBRE / 100);
    expect(composition).toBeGreaterThan(NOMBRE / 200);
    expect(entreDeux).toBeGreaterThan(NOMBRE / 200);
    expect(avecNonConfirme).toBeGreaterThan(NOMBRE / 20);
  });
});
