import { describe, expect, it } from 'vitest';
import { ErreurMoteur, repartirAuPlusGrandReste, ventilerArgentPaye } from '../../../src/engine/index';
import { E } from './aides';

// TESTS AVANT PROGRAMMATION : le prorata au centime (M12) et l'argent réellement payé par ligne d'un ticket payé en partie par un bon (M13).
// Les chiffres sont calculés à la main (plus grand reste), jamais recopiés de la sortie du moteur.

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

describe('repartirAuPlusGrandReste — le prorata au centime, au plus grand reste', () => {
  it('10,00 € sur 50,94 / 11,76 / 9,80 → 7,03 / 1,62 / 1,35 (restes : 62, 21, 17 centièmes ; le centime qui manque va au plus grand reste)', () => {
    expect(repartirAuPlusGrandReste(E('10,00'), [E('50,94'), E('11,76'), E('9,80')])).toEqual([E('7,03'), E('1,62'), E('1,35')]);
  });

  it('1,00 € sur trois poids égaux → 0,34 / 0,33 / 0,33 : à restes égaux, le premier rang l\'emporte (le résultat ne dépend jamais de l\'ordre de saisie des faits)', () => {
    expect(repartirAuPlusGrandReste(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });

  it('un poids nul ne reçoit jamais rien ; un seul poids reçoit tout ; un montant nul ne donne que des zéros', () => {
    expect(repartirAuPlusGrandReste(5, [0, 3])).toEqual([0, 5]);
    expect(repartirAuPlusGrandReste(E('12,34'), [E('99,99')])).toEqual([E('12,34')]);
    expect(repartirAuPlusGrandReste(0, [1, 2, 3])).toEqual([0, 0, 0]);
  });

  it('2 centimes sur trois parts de 1 centime → 1 / 1 / 0', () => {
    expect(repartirAuPlusGrandReste(2, [1, 1, 1])).toEqual([1, 1, 0]);
  });

  it('refuse un montant négatif ou non entier, un poids négatif, aucun poids, ou des poids qui font zéro (jamais de répartition inventée)', () => {
    expect(() => repartirAuPlusGrandReste(-1, [1])).toThrow(ErreurMoteur);
    expect(() => repartirAuPlusGrandReste(1.5, [1])).toThrow(ErreurMoteur);
    expect(() => repartirAuPlusGrandReste(10, [-1, 2])).toThrow(ErreurMoteur);
    expect(() => repartirAuPlusGrandReste(10, [])).toThrow(ErreurMoteur);
    expect(() => repartirAuPlusGrandReste(10, [0, 0])).toThrow(ErreurMoteur);
  });

  it('PROPRIÉTÉ — 20 000 tirages : la somme est exactement le montant, aucune part négative, chaque part est à moins d\'un centime de la part exacte, un poids nul reçoit zéro', () => {
    const hasard = melangeur(2027);
    for (let i = 0; i < 20_000; i += 1) {
      const n = 1 + Math.floor(hasard() * 6);
      const poids = Array.from({ length: n }, () => (hasard() < 0.15 ? 0 : 1 + Math.floor(hasard() * 200_000)));
      if (poids.every((p) => p === 0)) {
        continue;
      }
      const montant = Math.floor(hasard() * 5_000_000);
      const parts = repartirAuPlusGrandReste(montant, poids);
      const total = poids.reduce((s, p) => s + p, 0);
      expect(parts.reduce((s, p) => s + p, 0), `tirage ${i}`).toBe(montant);
      parts.forEach((p, k) => {
        expect(p, `tirage ${i}, part ${k}`).toBeGreaterThanOrEqual(0);
        const exacte = (montant * (poids[k] ?? 0)) / total;
        expect(Math.abs(p - exacte), `tirage ${i}, part ${k}`).toBeLessThan(1);
        if (poids[k] === 0) {
          expect(p, `tirage ${i}`).toBe(0);
        }
      });
      // Le résultat est le même si on le redemande (aucun hasard, aucune horloge).
      expect(repartirAuPlusGrandReste(montant, poids), `tirage ${i}`).toEqual(parts);
    }
  });
});

describe('ventilerArgentPaye — l\'argent réellement payé par ligne d\'un ticket payé en partie par un bon ou un avoir (R9.8, M13)', () => {
  const lignes = [
    { categorie: 'courses', montant: E('65,00') },
    { categorie: 'achats personnels', montant: E('15,00') },
    { categorie: 'vetements', montant: E('12,50') },
  ];

  it('ticket de 92,50 € dont 20,00 € par bon : 50,94 / 11,76 / 9,80 = 72,50 € payés', () => {
    expect(ventilerArgentPaye(lignes, E('20,00'))).toEqual([E('50,94'), E('11,76'), E('9,80')]);
  });

  it('sans bon : chaque ligne est payée entièrement', () => {
    expect(ventilerArgentPaye(lignes, 0)).toEqual([E('65,00'), E('15,00'), E('12,50')]);
  });

  it('un bon égal ou supérieur au total : rien n\'est payé en argent (le reliquat n\'est jamais rendu ici)', () => {
    expect(ventilerArgentPaye(lignes, E('92,50'))).toEqual([0, 0, 0]);
    expect(ventilerArgentPaye(lignes, E('120,00'))).toEqual([0, 0, 0]);
  });

  it('au prorata par défaut : 100,00 € de ticket (60,00 + 40,00) dont 50,00 € de bon → 30,00 + 20,00 payés', () => {
    expect(ventilerArgentPaye([{ categorie: 'a', montant: E('60,00') }, { categorie: 'b', montant: E('40,00') }], E('50,00'))).toEqual([E('30,00'), E('20,00')]);
  });

  it('bon réservé à certaines lignes (choix de l\'utilisateur) : 50,00 € de bon sur la ligne b (40,00 €) → b entièrement payée par le bon, les 10,00 € restants sur a → 50,00 + 0,00 payés', () => {
    const l = [{ categorie: 'a', montant: E('60,00') }, { categorie: 'b', montant: E('40,00') }];
    expect(ventilerArgentPaye(l, E('50,00'), [1])).toEqual([E('50,00'), 0]);
  });

  it('bon réservé à une ligne qui le contient : 30,00 € de bon sur la ligne b (40,00 €) → a 60,00 € payés, b 10,00 € payés', () => {
    const l = [{ categorie: 'a', montant: E('60,00') }, { categorie: 'b', montant: E('40,00') }];
    expect(ventilerArgentPaye(l, E('30,00'), [1])).toEqual([E('60,00'), E('10,00')]);
  });

  it('refuse un montant de ligne nul ou négatif, un bon négatif ou non entier, une ligne de bon qui n\'existe pas ou en double, un ticket sans ligne', () => {
    expect(() => ventilerArgentPaye([{ categorie: 'a', montant: 0 }], 0)).toThrow(ErreurMoteur);
    expect(() => ventilerArgentPaye([{ categorie: 'a', montant: -5 }], 0)).toThrow(ErreurMoteur);
    expect(() => ventilerArgentPaye([{ categorie: 'a', montant: 100 }], -1)).toThrow(ErreurMoteur);
    expect(() => ventilerArgentPaye([{ categorie: 'a', montant: 100 }], 0.5)).toThrow(ErreurMoteur);
    expect(() => ventilerArgentPaye([{ categorie: 'a', montant: 100 }], 10, [3])).toThrow(ErreurMoteur);
    expect(() => ventilerArgentPaye([{ categorie: 'a', montant: 100 }], 10, [0, 0])).toThrow(ErreurMoteur);
    expect(() => ventilerArgentPaye([], 0)).toThrow(ErreurMoteur);
  });

  it('PROPRIÉTÉ — 20 000 tickets tirés au hasard : l\'argent payé = total − min(bon, total), jamais négatif, jamais plus que la ligne, bon exact', () => {
    const hasard = melangeur(77);
    for (let i = 0; i < 20_000; i += 1) {
      const n = 1 + Math.floor(hasard() * 5);
      const l = Array.from({ length: n }, (_, k) => ({ categorie: `c${k}`, montant: 1 + Math.floor(hasard() * 40_000) }));
      const total = l.reduce((s, x) => s + x.montant, 0);
      const bon = hasard() < 0.1 ? total + Math.floor(hasard() * 1000) : Math.floor(hasard() * total);
      const choisies = hasard() < 0.4 ? [...new Set(Array.from({ length: 1 + Math.floor(hasard() * n) }, () => Math.floor(hasard() * n)))] : undefined;
      const payes = ventilerArgentPaye(l, bon, choisies);
      expect(payes.length).toBe(n);
      expect(payes.reduce((s, x) => s + x, 0), `ticket ${i}`).toBe(total - Math.min(bon, total));
      payes.forEach((p, k) => {
        expect(p, `ticket ${i}, ligne ${k}`).toBeGreaterThanOrEqual(0);
        expect(p, `ticket ${i}, ligne ${k}`).toBeLessThanOrEqual(l[k]?.montant ?? 0);
      });
      expect(ventilerArgentPaye(l, bon, choisies), `ticket ${i}`).toEqual(payes);
    }
  });
});
