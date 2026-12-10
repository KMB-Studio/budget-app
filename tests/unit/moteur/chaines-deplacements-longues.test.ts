import { describe, expect, it } from 'vitest';
import type { Deplacement, ExtremiteDeplacement, FaitsBudgets, FaitsMoteur, ResultatBudgets } from '../../../src/engine/index';
import { E } from './aides';
import { bilanDu, budget, calculerB, confirmation, faitsJeuDeDepart } from './aides-budgets';
import { bud, deplacement, EPARGNE, RESTE_LIBRE, totalNonConfirme, verifierInvariantsDeplacements } from './aides-deplacements';

// LOT 2B-4 — CHAÎNES COMPLEXES DE DÉPLACEMENTS ET LIMITE PROVISOIRE DE SIX (tests écrits AVANT toute correction ; méthode du propriétaire).
// Preuve indépendante du moteur : « existe-t-il UN ordre qui couvre tous les déplacements du jour ? » se décide par une programmation sur les
// SOUS-ENSEMBLES (aucun ordre n'est énuméré) : si l'ensemble déjà passé est couvert, les soldes ne dépendent plus de l'ordre.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);
const f: FaitsMoteur = faitsJeuDeDepart();
const JOUR = '2027-01-15';
const OPT = { jusquau: '2027-01-31', aujourdhui: '2027-01-31' };
const JANVIER = '2027-01-01';
const IDS = ['a', 'b', 'c'] as const;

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

/** Existe-t-il un ordre qui couvre tous les déplacements ? Programmation sur les sous-ensembles : O(2^n × n). */
function unOrdreCouvreTout(soldes: Record<string, number>, moves: readonly Deplacement[]): boolean {
  const n = moves.length;
  const ids = Object.keys(soldes);
  const soldeApres = (masque: number): Record<string, number> => {
    const s = { ...soldes };
    moves.forEach((d, i) => {
      if ((masque & (1 << i)) === 0) return;
      if (d.de.genre === 'budget') s[d.de.budgetId] = (s[d.de.budgetId] ?? 0) - d.montant;
      if (d.vers.genre === 'budget') s[d.vers.budgetId] = (s[d.vers.budgetId] ?? 0) + d.montant;
    });
    return s;
  };
  expect(ids.length).toBeGreaterThan(0);
  const atteignable = new Array<boolean>(1 << n).fill(false);
  atteignable[0] = true;
  for (let masque = 0; masque < 1 << n; masque += 1) {
    if (!atteignable[masque]) continue;
    const s = soldeApres(masque);
    moves.forEach((d, i) => {
      if ((masque & (1 << i)) !== 0) return;
      if (d.de.genre !== 'budget' || (s[d.de.budgetId] ?? 0) >= d.montant) atteignable[masque | (1 << i)] = true;
    });
  }
  return atteignable[(1 << n) - 1]!;
}

const k17 = (r: ResultatBudgets): number => bilanDu(r, JANVIER).incoherences.filter((k) => k.code === 'K17').length;

describe('2B-4 — la limite provisoire de six déplacements le même jour : ce qu\'elle coûte, mesuré, et ce qu\'elle ne peut jamais faire', () => {
  it('limite connue, exemple à la main : 7 déplacements le même jour entre deux budgets (a : 0,00 €, b : 10,00 €) ; un ordre couvre tout (m0, m1, m2, m3, m5, m6, m4), mais l\'ordre glouton laisse 5,00 € non couverts : K17 est donnée (alerte inutile, jamais un déficit masqué)', () => {
    const soldes = { a: 0, b: 1000 };
    const b = [
      deplacement('m0', JOUR, 500, bud('b'), bud('a')),
      deplacement('m1', JOUR, 500, bud('b'), bud('a')),
      deplacement('m2', JOUR, 1000, bud('a'), bud('b')),
      deplacement('m3', JOUR, 1000, bud('b'), bud('a')),
      deplacement('m4', JOUR, 500, bud('a'), bud('b')),
      deplacement('m5', JOUR, 1000, bud('a'), bud('b')),
      deplacement('m6', JOUR, 1000, bud('b'), bud('a')),
    ];
    const faits: FaitsBudgets = { budgets: [budget('a', 0, ['a']), budget('b', 1000, ['b'])], deplacements: b };
    expect(unOrdreCouvreTout(soldes, b)).toBe(true); // l'oracle indépendant : un ordre couvre tout
    const sept = calculerB(f, faits, OPT);
    expect(k17(sept)).toBe(1); // limite connue de l'ordre glouton au-delà de six
    expect(bilanDu(sept, JANVIER).budgets.deplacements.liste.reduce((t, m) => t + m.nonCouvert, 0)).toBe(E('5,00'));
    // Avec six déplacements (le septième retiré), TOUS les ordres sont essayés : plus aucune alerte.
    const six = calculerB(f, { ...faits, deplacements: b.filter((m) => m.id !== 'm4') }, OPT);
    expect(unOrdreCouvreTout(soldes, b.filter((m) => m.id !== 'm4'))).toBe(true);
    expect(k17(six)).toBe(0);
  });

  it(`au-delà de six (7, 8 puis 9 déplacements) : K17 absente ⇒ un ordre couvre vraiment tout (jamais de déficit masqué) ; jusqu'à six : K17 ⇔ aucun ordre ne couvre ; les alertes inutiles sont comptées (${NOMBRE} situations)`, { timeout: DELAI }, () => {
    let sansAlerteVrai = 0;
    let alerteVraie = 0;
    let alerteInutile = 0;
    let casAuDela = 0;
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const h = melangeur(graine * 13 + 5);
      const ent = (lo: number, hi: number): number => lo + Math.floor(h() * (hi - lo + 1));
      const soldes: Record<string, number> = {};
      const budgets = IDS.map((id) => {
        soldes[id] = ent(0, 6) * 1000;
        return budget(id, soldes[id]!, [id]);
      });
      const total = ent(1, 9);
      const moves: Deplacement[] = [];
      const extremite = (): ExtremiteDeplacement => (h() < 0.15 ? RESTE_LIBRE : bud(IDS[ent(0, 2)]!));
      for (let i = 0; i < total; i += 1) {
        const de = extremite();
        const vers = extremite();
        if (JSON.stringify(de) === JSON.stringify(vers) || (de.genre === 'reste-libre' && vers.genre === 'reste-libre')) continue;
        moves.push(deplacement(`m${String(i).padStart(2, '0')}`, JOUR, ent(1, 6) * 500, de, vers));
      }
      if (moves.length === 0) continue;
      const faits: FaitsBudgets = { budgets, deplacements: moves };
      const r = calculerB(f, faits, OPT);
      const couvre = unOrdreCouvreTout(soldes, moves);
      expect(verifierInvariantsDeplacements(f, faits, r), `graine ${graine}`).toEqual([]);
      const alerte = k17(r) > 0;
      if (!alerte) {
        expect(couvre, `graine ${graine} : K17 absente alors qu'AUCUN ordre ne couvre tout = déficit masqué`).toBe(true);
      }
      if (moves.length <= 6) {
        expect(alerte, `graine ${graine} (≤ 6) : K17 ⇔ aucun ordre ne couvre`).toBe(!couvre);
      } else {
        casAuDela += 1;
        if (!alerte) sansAlerteVrai += 1;
        else if (couvre) alerteInutile += 1;
        else alerteVraie += 1;
      }
    }
    expect(casAuDela).toBeGreaterThan(NOMBRE / 30);
    expect(sansAlerteVrai).toBeGreaterThan(NOMBRE / 200);
    expect(alerteVraie).toBeGreaterThan(NOMBRE / 200);
    // L'alerte inutile existe (limite connue) mais reste rare : moins d'un cas sur vingt au-delà de six.
    expect(alerteInutile / casAuDela).toBeLessThan(0.05);
  });

  it(`chaînes longues sur trois mois (10 à 20 déplacements, budgets, reste libre et épargne, confirmations) : conservation au centime, le total non confirmé ne bouge jamais, tout couvert ⇒ aucune alerte (${NOMBRE} / 4 situations)`, { timeout: DELAI }, () => {
    let evalues = 0;
    let avecNonConfirme = 0;
    const jours = ['2027-01-09', '2027-01-20', '2027-02-04', '2027-02-18', '2027-03-06', '2027-03-22'];
    for (let graine = 1; graine <= Math.max(500, Math.floor(NOMBRE / 4)); graine += 1) {
      const h = melangeur(graine * 17 + 1);
      const ent = (lo: number, hi: number): number => lo + Math.floor(h() * (hi - lo + 1));
      const budgets = IDS.map((id) => budget(id, ent(4, 8) * 1000, [id]));
      const moves: Deplacement[] = [];
      const extremite = (): ExtremiteDeplacement => {
        const x = h();
        return x < 0.12 ? RESTE_LIBRE : x < 0.2 ? EPARGNE : bud(IDS[ent(0, 2)]!);
      };
      for (let i = 0; i < ent(10, 20); i += 1) {
        const de = extremite();
        const vers = extremite();
        if (JSON.stringify(de) === JSON.stringify(vers) || (de.genre !== 'budget' && vers.genre !== 'budget')) continue;
        moves.push(deplacement(`m${String(i).padStart(2, '0')}`, jours[ent(0, jours.length - 1)]!, ent(1, 4) * 700, de, vers));
      }
      const confirmations = [];
      if (h() < 0.5) confirmations.push(confirmation('c1', '2027-01-01', '2027-01-31', '2027-02-01T09:00:00Z'));
      if (h() < 0.4) confirmations.push(confirmation('c2', '2027-02-01', '2027-02-28', '2027-03-01T09:00:00Z'));
      const faits: FaitsBudgets = { budgets, deplacements: moves, confirmations };
      const sans: FaitsBudgets = { budgets, confirmations };
      const r = calculerB(f, faits, { jusquau: '2027-03-31', aujourdhui: '2027-03-31' });
      const r0 = calculerB(f, sans, { jusquau: '2027-03-31', aujourdhui: '2027-03-31' });
      expect(verifierInvariantsDeplacements(f, faits, r), `graine ${graine}`).toEqual([]);
      // Ce qui se conserve d'un mois à l'autre : le total non confirmé des BUDGETS. Le reste libre ne se reporte pas avant le temps 2C et l'épargne n'a
      // pas de solde (R19, T2) : de l'argent qui est passé par le reste libre ou l'épargne n'est donc plus compté le mois suivant, et un apport
      // d'épargne est de l'argent NEUF. La comparaison « avec / sans déplacements » s'arrête donc à la fin du premier mois où un déplacement touche
      // le reste libre ou l'épargne (ce mois-là inclus, le total l'y compte encore), à tout apport d'épargne, et à tout déficit (K17) :
      // un déficit est payé par le reste libre et change ce que les mois suivants reportent.
      for (const debut of ['2027-01-01', '2027-02-01', '2027-03-01']) {
        const p = bilanDu(r, debut);
        const sansAlerte = p.incoherences.length === 0 && p.budgets.lignes.every((l) => l.deplacementsNonCouverts === 0 && l.depassement === 0);
        if (!(sansAlerte && p.resteLibre !== null && p.budgets.deplacements.avertissementResteLibre === null) || p.budgets.deplacements.apportsEpargne !== 0) {
          break;
        }
        evalues += 1;
        expect(totalNonConfirme(p), `graine ${graine} ${debut} : un déplacement ne change jamais le total non confirmé`).toBe(totalNonConfirme(bilanDu(r0, debut)));
        if (totalNonConfirme(p) > 0) avecNonConfirme += 1;
        if (moves.some((m) => m.date.slice(0, 7) === debut.slice(0, 7) && (m.de.genre !== 'budget' || m.vers.genre !== 'budget'))) {
          break;
        }
      }
    }
    expect(evalues).toBeGreaterThan(NOMBRE / 20);
    expect(avecNonConfirme).toBeGreaterThan(NOMBRE / 40);
  });
});
