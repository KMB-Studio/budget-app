import { describe, expect, it } from 'vitest';
import { appliquerChoixDeplacements, type Deplacement, type ExtremiteDeplacement, type FaitsBudgets, type ResultatBudgets } from '../../../src/engine/index';
import { E } from './aides';
import { bilanDu, budget, calculerB, faitsJeuDeDepart, ligneDe } from './aides-budgets';
import { bud, deplacement, EPARGNE, RESTE_LIBRE, verifierInvariantsDeplacements } from './aides-deplacements';

// Condition du propriétaire (9 décembre 2026, 19 h 36 UTC) sur l'ordre des déplacements entre eux le même jour : il est confirmé
// À CONDITION de ne JAMAIS masquer un déficit réel NI modifier les opérations enregistrées. Ces tests, écrits AVANT toute correction
// (méthode « tests avant programmation »), vérifient les deux garanties. Chiffres attendus : calculés par un petit simulateur INDÉPENDANT
// (soldes entiers de budgets, essai de TOUS les ordres possibles), jamais recopiés de la sortie du moteur.

const f = faitsJeuDeDepart();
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

/** Toutes les façons de passer des déplacements du même jour (n ≤ 5). */
function permutations<T>(liste: readonly T[]): T[][] {
  if (liste.length <= 1) {
    return [[...liste]];
  }
  return liste.flatMap((x, i) => permutations([...liste.slice(0, i), ...liste.slice(i + 1)]).map((reste) => [x, ...reste]));
}

/** Le simulateur indépendant : soldes entiers des budgets, un déplacement hors d'un budget exige que le budget ait assez AU MOMENT où il passe. */
function ordreCouvrant(soldes: Record<string, number>, moves: readonly Deplacement[]): boolean {
  return permutations(moves).some((ordre) => {
    const s = { ...soldes };
    for (const d of ordre) {
      if (d.de.genre === 'budget') {
        if ((s[d.de.budgetId] ?? 0) < d.montant) {
          return false;
        }
        s[d.de.budgetId] = (s[d.de.budgetId] ?? 0) - d.montant;
      }
      if (d.vers.genre === 'budget') {
        s[d.vers.budgetId] = (s[d.vers.budgetId] ?? 0) + d.montant;
      }
    }
    return true;
  });
}

/** Le solde net de chaque budget après tous les déplacements (indépendant de l'ordre). */
function soldesNets(soldes: Record<string, number>, moves: readonly Deplacement[]): Record<string, number> {
  const s = { ...soldes };
  for (const d of moves) {
    if (d.de.genre === 'budget') s[d.de.budgetId] = (s[d.de.budgetId] ?? 0) - d.montant;
    if (d.vers.genre === 'budget') s[d.vers.budgetId] = (s[d.vers.budgetId] ?? 0) + d.montant;
  }
  return s;
}

interface Cas {
  soldes: Record<string, number>;
  moves: Deplacement[];
  b: FaitsBudgets;
}

function tirer(graine: number, maximum = 4): Cas {
  const hasard = melangeur(graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const soldes: Record<string, number> = {};
  const budgets = IDS.map((id) => {
    soldes[id] = entier(0, 6) * 1000;
    return budget(id, soldes[id]!, [id]);
  });
  const moves: Deplacement[] = [];
  const extremite = (): ExtremiteDeplacement => (hasard() < 0.2 ? RESTE_LIBRE : bud(IDS[entier(0, 2)]!));
  const total = entier(1, maximum);
  for (let i = 0; i < total; i += 1) {
    const de = extremite();
    const vers = extremite();
    if (JSON.stringify(de) === JSON.stringify(vers) || (de.genre === 'reste-libre' && vers.genre === 'reste-libre')) {
      continue;
    }
    moves.push(deplacement(`m${entier(0, 9)}${i}`, JOUR, entier(1, 8) * 500, de, vers));
  }
  return { soldes, moves, b: { budgets, deplacements: moves } };
}

const k17 = (r: ResultatBudgets): number => bilanDu(r, JANVIER).incoherences.filter((k) => k.code === 'K17').length;

// Plusieurs milliers de situations par test : sur le serveur de contrôle (54 fichiers de tests en parallèle) le premier dépasse les 5 secondes
// par défaut (constaté le 9 décembre 2026 sur `main`, après la fusion de la n°14). Même convention que les autres tests de propriétés.
const DELAI = 300_000;

describe('2B-2 — l\'ordre des déplacements entre eux le même jour ne masque JAMAIS un déficit réel', () => {
  it('K17 est donnée EXACTEMENT quand aucun ordre ne couvre tout (4 000 situations de 1 à 5 déplacements, tous les ordres essayés, identifiants renommés) ; sinon l\'argent est là, à un moment, dans un ordre possible', { timeout: DELAI }, () => {
    let faisables = 0;
    let infaisables = 0;
    for (let graine = 1; graine <= 4000; graine += 1) {
      const { soldes, moves, b } = tirer(graine, 5);
      if (moves.length === 0) {
        continue;
      }
      const r = calculerB(f, b, OPT);
      const couvrant = ordreCouvrant(soldes, moves);
      expect(k17(r) === 0, `graine ${graine} : K17 absente ⇔ un ordre couvre tout`).toBe(couvrant);
      // Les mêmes déplacements sous d'autres identifiants (ordre inversé, puis mélangé) : même verdict, mêmes chiffres.
      for (const ids of [moves.map((_d, i) => `z${String(moves.length - i).padStart(2, '0')}`), moves.map((_d, i) => `q${String((i * 7) % 11).padStart(2, '0')}${i}`)]) {
        const autre = calculerB(f, { ...b, deplacements: moves.map((d, i) => ({ ...d, id: ids[i]! })) }, OPT);
        expect(k17(autre) === 0, `graine ${graine} (identifiants renommés)`).toBe(couvrant);
        expect(JSON.stringify(bilanDu(autre, JANVIER).budgets.lignes.map((l) => [l.budgetId, l.restant, l.depassement])), `graine ${graine} (identifiants renommés)`).toBe(
          JSON.stringify(bilanDu(r, JANVIER).budgets.lignes.map((l) => [l.budgetId, l.restant, l.depassement])),
        );
      }
      if (couvrant) {
        faisables += 1;
      } else {
        infaisables += 1;
      }
      expect(verifierInvariantsDeplacements(f, b, r), `graine ${graine}`).toEqual([]);
    }
    // Les tirages exercent bien les deux cas (sinon le test ne prouverait rien).
    expect(faisables).toBeGreaterThan(300);
    expect(infaisables).toBeGreaterThan(300);
  });

  it('un déficit réel (le solde net d\'un budget est négatif) apparaît TOUJOURS : dépassement exact payé par le reste libre, alerte K17, aucun reste libre affiché', { timeout: DELAI }, () => {
    let deficits = 0;
    for (let graine = 1; graine <= 2500; graine += 1) {
      const { soldes, moves, b } = tirer(graine);
      const nets = soldesNets(soldes, moves);
      const r = calculerB(f, b, OPT);
      for (const id of IDS) {
        const net = nets[id] ?? 0;
        const ligne = ligneDe(r, JANVIER, id);
        expect(ligne.restant, `graine ${graine}, budget ${id}`).toBe(Math.max(0, net));
        expect(ligne.depassement, `graine ${graine}, budget ${id}`).toBe(Math.max(0, -net));
        if (net < 0) {
          deficits += 1;
          expect(k17(r), `graine ${graine} : un déficit réel doit être signalé`).toBeGreaterThan(0);
          expect(bilanDu(r, JANVIER).resteLibre, `graine ${graine} : aucun reste libre quand une alerte existe`).toBeNull();
        }
      }
    }
    expect(deficits).toBeGreaterThan(300);
  });

  it('les CHIFFRES ne dépendent jamais de l\'ordre : renommer les identifiants (donc l\'ordre des égalités) ne change ni restants, ni dépassements, ni reste libre, ni la présence d\'une alerte', { timeout: DELAI }, () => {
    for (let graine = 1; graine <= 3000; graine += 1) {
      const { moves, b } = tirer(graine, 5);
      if (moves.length < 2) {
        continue;
      }
      const renomme = moves.map((d, i) => ({ ...d, id: `z${String(moves.length - i).padStart(2, '0')}` }));
      const chiffres = (r: ResultatBudgets): string =>
        JSON.stringify([bilanDu(r, JANVIER).resteLibre, bilanDu(r, JANVIER).budgets.lignes.map((l) => [l.budgetId, l.restant, l.depassement]), k17(r) === 0]);
      const un = calculerB(f, b, OPT);
      const deux = calculerB(f, { ...b, deplacements: renomme }, OPT);
      expect(chiffres(deux), `graine ${graine}`).toBe(chiffres(un));
    }
  });

  it('un cas trouvé par les tirages (4 déplacements, 3 budgets) : il EXISTE un ordre qui couvre tout, donc AUCUNE alerte, quels que soient les identifiants ; restants à la main : A 15,00 €, B 70,00 €, C 15,00 €', () => {
    // A 20,00 €, B 60,00 €, C 20,00 €. A → C 25,00 ; B → A 30,00 ; A → B 40,00 ; C → A 30,00.
    // Un ordre qui couvre tout : B → A (A 50, B 30) ; A → C (A 25, C 45) ; C → A (C 15, A 55) ; A → B (A 15, B 70).
    // Passer « A → B » trop tôt (A n'a que 50,00 €, il lui en faudrait 25,00 pour « A → C ») est une impasse : le moteur doit l'éviter.
    const budgets = [budget('a', E('20,00'), ['a']), budget('b', E('60,00'), ['b']), budget('c', E('20,00'), ['c'])];
    const tels = (ids: [string, string, string, string]): FaitsBudgets => ({
      budgets,
      deplacements: [
        deplacement(ids[0], JOUR, E('25,00'), bud('a'), bud('c')),
        deplacement(ids[1], JOUR, E('30,00'), bud('b'), bud('a')),
        deplacement(ids[2], JOUR, E('40,00'), bud('a'), bud('b')),
        deplacement(ids[3], JOUR, E('30,00'), bud('c'), bud('a')),
      ],
    });
    const base = calculerB(f, { budgets }, OPT);
    for (const ids of [['m00', 'm21', 'm92', 'm43'], ['z04', 'z03', 'z02', 'z01'], ['d1', 'd2', 'd3', 'd4'], ['d4', 'd3', 'd2', 'd1']] as [string, string, string, string][]) {
      const b = tels(ids);
      const r = calculerB(f, b, OPT);
      expect(k17(r), ids.join(',')).toBe(0);
      expect([ligneDe(r, JANVIER, 'a').restant, ligneDe(r, JANVIER, 'b').restant, ligneDe(r, JANVIER, 'c').restant], ids.join(',')).toEqual([E('15,00'), E('70,00'), E('15,00')]);
      expect(bilanDu(r, JANVIER).resteLibre, ids.join(',')).toBe(bilanDu(base, JANVIER).resteLibre);
      expect(verifierInvariantsDeplacements(f, b, r), ids.join(',')).toEqual([]);
    }
  });

  it('au-delà de six déplacements à la même date (limite écrite) : l\'ordre est glouton, JAMAIS de déficit masqué (pas d\'alerte ⇒ un ordre couvre tout), un déficit net est toujours signalé', { timeout: DELAI }, () => {
    let sansAlerte = 0;
    for (let graine = 1; graine <= 400; graine += 1) {
      const { soldes, moves, b } = tirer(graine * 31 + 7, 9);
      if (moves.length < 7) {
        continue;
      }
      const r = calculerB(f, b, OPT);
      if (k17(r) === 0) {
        sansAlerte += 1;
        expect(ordreCouvrant(soldes, moves), `graine ${graine} : pas d'alerte alors qu'aucun ordre ne couvre tout`).toBe(true);
      }
      const nets = soldesNets(soldes, moves);
      for (const id of IDS) {
        if ((nets[id] ?? 0) < 0) {
          expect(k17(r), `graine ${graine} : déficit net non signalé`).toBeGreaterThan(0);
        }
      }
      expect(verifierInvariantsDeplacements(f, b, r), `graine ${graine}`).toEqual([]);
    }
    expect(sansAlerte).toBeGreaterThan(5);
  });

  it('un cycle sans argent (« A → B » et « B → A » le même jour, A et B vides) ne crée AUCUN argent : le premier n\'est pas couvert, K17 est donnée', () => {
    const b: FaitsBudgets = {
      budgets: [budget('a', 0, ['a']), budget('b', 0, ['b'])],
      deplacements: [deplacement('d1', JOUR, E('100,00'), bud('a'), bud('b')), deplacement('d2', JOUR, E('100,00'), bud('b'), bud('a'))],
    };
    const r = calculerB(f, b, OPT);
    expect(k17(r)).toBe(1);
    expect(bilanDu(r, JANVIER).resteLibre).toBeNull();
    expect(ligneDe(r, JANVIER, 'a').restant).toBe(0);
    expect(ligneDe(r, JANVIER, 'b').restant).toBe(0);
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('un déficit du reste libre n\'est jamais masqué par l\'ordre : 400,00 € vers un budget et 50,00 € repris sur l\'épargne le même jour → reste libre exact négatif et avertissement, dans les deux ordres d\'identifiants', () => {
    const base = calculerB(f, { budgets: [budget('a', 0, ['a'])] }, OPT);
    const repere = bilanDu(base, JANVIER).resteLibre!;
    for (const [premier, second] of [['d1', 'd2'], ['d2', 'd1']] as const) {
      const b: FaitsBudgets = {
        budgets: [budget('a', 0, ['a'])],
        deplacements: [deplacement(premier, JOUR, repere + E('300,00'), RESTE_LIBRE, bud('a')), deplacement(second, JOUR, E('50,00'), EPARGNE, RESTE_LIBRE)],
      };
      const r = calculerB(f, b, OPT);
      const janvier = bilanDu(r, JANVIER);
      // Attendu à la main : repère − (repère + 300,00) + 50,00 = − 250,00 €.
      expect(janvier.resteLibre).toBe(-E('250,00'));
      expect(janvier.budgets.deplacements.avertissementResteLibre).not.toBeNull();
      expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
    }
  });
});

function geler<T>(valeur: T): T {
  if (valeur !== null && typeof valeur === 'object' && !Object.isFrozen(valeur)) {
    Object.freeze(valeur);
    for (const v of Object.values(valeur as Record<string, unknown>)) {
      geler(v);
    }
  }
  return valeur;
}

describe('2B-2 — les opérations ENREGISTRÉES ne sont jamais modifiées (ni date, ni montant, ni sens, ni identifiant)', () => {
  it('2 000 situations : faits entièrement gelés (toute modification lèverait une erreur) ; chaque déplacement du résultat est EXACTEMENT celui qui a été saisi ; aucun n\'est perdu, ajouté ni déplacé de date', { timeout: DELAI }, () => {
    for (let graine = 1; graine <= 2000; graine += 1) {
      const { moves, b } = tirer(graine);
      if (moves.length === 0) {
        continue;
      }
      const copie = JSON.parse(JSON.stringify(b)) as FaitsBudgets;
      const gelesF = geler(JSON.parse(JSON.stringify(f)) as typeof f);
      const gelesB = geler(JSON.parse(JSON.stringify(b)) as FaitsBudgets);
      const r = calculerB(gelesF, gelesB, OPT);
      expect(JSON.stringify(gelesB), `graine ${graine} : les faits ont changé`).toBe(JSON.stringify(copie));
      const dansLeResultat = [
        ...r.periodes.flatMap((p) => p.budgets.deplacements.liste),
        ...r.deplacementsHorsPeriodes,
      ];
      expect(dansLeResultat.length, `graine ${graine}`).toBe(moves.length);
      for (const saisi of moves) {
        const vu = dansLeResultat.find((x) => x.id === saisi.id);
        expect(vu, `graine ${graine}, ${saisi.id}`).toBeDefined();
        expect({ date: vu?.date, montant: vu?.montant, de: vu?.de, vers: vu?.vers }, `graine ${graine}, ${saisi.id}`).toEqual({
          date: saisi.date,
          montant: saisi.montant,
          de: saisi.de,
          vers: saisi.vers,
        });
      }
    }
  });

  it('« je garde », « rattacher » et « annuler » rendent de NOUVEAUX faits : les faits reçus ne bougent pas, et un déplacement n\'est jamais redaté, renommé ni ré-ordonné', () => {
    const b: FaitsBudgets = {
      budgets: [budget('a', E('100,00'), ['a']), budget('b', 0, ['b'])],
      deplacements: [deplacement('d1', JOUR, E('150,00'), bud('a'), bud('b')), deplacement('d2', JOUR, E('20,00'), RESTE_LIBRE, EPARGNE)],
    };
    const gele = geler(JSON.parse(JSON.stringify(b)) as FaitsBudgets);
    const gelesF = geler(JSON.parse(JSON.stringify(f)) as typeof f);
    const avant = JSON.stringify(gele);
    const apres = appliquerChoixDeplacements(gelesF, gele, [
      { genre: 'garder', deplacementId: 'd1', couvertA: E('100,00') },
      { genre: 'annuler', deplacementId: 'd2', annule: true },
    ]);
    expect(JSON.stringify(gele)).toBe(avant);
    expect(apres.budgets.deplacements?.map((d) => [d.id, d.date, d.montant])).toEqual([['d1', JOUR, E('150,00')], ['d2', JOUR, E('20,00')]]);
    expect(apres.budgets.deplacements?.find((d) => d.id === 'd1')?.gardeCouvertA).toBe(E('100,00'));
    expect(apres.budgets.deplacements?.find((d) => d.id === 'd2')?.annule).toBe(true);
  });
});
