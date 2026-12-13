/**
 * Non-régression de l'optimisation par indexation : les deux fonctions de morceaux d'argent (`fusionnerMorceaux`, `prelever`).
 *
 * Les deux « oracles » ci-dessous sont les fonctions du moteur de main au merge 6585fb0, recopiées MOT POUR MOT (avant l'optimisation). Les
 * nouvelles fonctions doivent rendre exactement les mêmes résultats sur des milliers d'entrées tirées au hasard (graine fixe), y compris
 * les entrées que le moteur ne produit jamais mais que ces fonctions exportées acceptent : morceaux vides, négatifs, origines répétées,
 * origines dans le désordre, montant à prélever nul ou négatif. Rien n'est recopié de la sortie du nouveau code.
 *
 * Ajouté APRÈS la première série d'optimisations (trou de couverture trouvé par mutation : les chemins rapides n'étaient atteints, dans les
 * tests de non-régression de bout en bout, que par les entrées que le moteur fabrique lui-même).
 */
import { describe, expect, it } from 'vitest';
import { fusionnerMorceaux, prelever, type Morceau } from '../../../src/engine/deplacements';
import { melangeurNR, serialiserCanonique } from './aides-non-regression';

// ───────────── Les oracles : le code de main (6585fb0), inchangé ─────────────
function fusionnerMorceauxAncienne(morceaux: readonly Morceau[]): Morceau[] {
  const parOrigine = new Map<number, number>();
  for (const morceau of morceaux) {
    if (morceau.montant > 0) {
      parOrigine.set(morceau.origine, (parOrigine.get(morceau.origine) ?? 0) + morceau.montant);
    }
  }
  return [...parOrigine.entries()].map(([origine, montant]) => ({ origine, montant })).sort((a, b) => a.origine - b.origine);
}

function preleverAncienne(morceaux: readonly Morceau[], montant: number, enPremier: (morceau: Morceau) => boolean) {
  const ordre = [...fusionnerMorceauxAncienne(morceaux)].sort((a, b) => Number(!enPremier(a)) - Number(!enPremier(b)) || a.origine - b.origine);
  const pris: Morceau[] = [];
  const reste: Morceau[] = [];
  let aPrendre = montant;
  for (const morceau of ordre) {
    const part = Math.min(morceau.montant, aPrendre);
    aPrendre -= part;
    if (part > 0) {
      pris.push({ origine: morceau.origine, montant: part });
    }
    if (morceau.montant - part > 0) {
      reste.push({ origine: morceau.origine, montant: morceau.montant - part });
    }
  }
  return { pris: fusionnerMorceauxAncienne(pris), reste: fusionnerMorceauxAncienne(reste), manque: aPrendre };
}

// ───────────── Tirages au hasard ─────────────
function tirerMorceaux(hasard: () => number): Morceau[] {
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const genre = hasard();
  const nombre = entier(0, 9);
  const liste: Morceau[] = [];
  if (genre < 0.4) {
    // Déjà rangés (le cas du chemin rapide) : origines strictement croissantes, montants positifs.
    let origine = entier(-2, 3);
    for (let i = 0; i < nombre; i += 1) {
      liste.push({ origine, montant: entier(1, 900) });
      origine += entier(1, 4);
    }
  } else {
    // N'importe quoi : désordre, doublons d'origine, montants nuls ou négatifs.
    for (let i = 0; i < nombre; i += 1) {
      liste.push({ origine: entier(-2, 7), montant: hasard() < 0.15 ? 0 : hasard() < 0.1 ? -entier(1, 300) : entier(1, 900) });
    }
  }
  if (genre > 0.95 && liste.length > 0) {
    liste[0] = { origine: liste[0]!.origine, montant: Number.NaN }; // une valeur qui n'est pas un nombre
  }
  return liste;
}

const REGLES: ReadonlyArray<[string, (m: Morceau) => boolean]> = [
  ['origines paires d\'abord', (m) => m.origine % 2 === 0],
  ['origines impaires d\'abord', (m) => m.origine % 2 !== 0],
  ['tout d\'abord', () => true],
  ['rien d\'abord', () => false],
  ['les plus récentes d\'abord', (m) => m.origine >= 3],
];

describe('Non-régression des morceaux d\'argent : fusionnerMorceaux et prelever rendent exactement ce que rendait le code de main (6585fb0)', () => {
  it('à la main : rien, déjà rangé, doublons fusionnés, morceaux vides écartés, désordre rangé', () => {
    expect(fusionnerMorceaux([])).toEqual([]);
    expect(fusionnerMorceaux([{ origine: 1, montant: 300 }, { origine: 2, montant: 200 }])).toEqual([{ origine: 1, montant: 300 }, { origine: 2, montant: 200 }]);
    expect(fusionnerMorceaux([{ origine: 2, montant: 200 }, { origine: 1, montant: 300 }, { origine: 2, montant: 50 }, { origine: 5, montant: 0 }, { origine: 6, montant: -10 }]))
      .toEqual([{ origine: 1, montant: 300 }, { origine: 2, montant: 250 }]);
    expect(fusionnerMorceaux([{ origine: 1, montant: 300 }, { origine: 1, montant: 100 }])).toEqual([{ origine: 1, montant: 400 }]);
  });

  it('à la main : prélever 250 sur 300 (origine 1), 200 (origine 2), 100 (origine 3), les origines 2 et 3 d\'abord', () => {
    const morceaux: Morceau[] = [{ origine: 1, montant: 300 }, { origine: 2, montant: 200 }, { origine: 3, montant: 100 }];
    const r = prelever(morceaux, 250, (m) => m.origine >= 2);
    expect(r.pris).toEqual([{ origine: 2, montant: 200 }, { origine: 3, montant: 50 }]);
    expect(r.reste).toEqual([{ origine: 1, montant: 300 }, { origine: 3, montant: 50 }]);
    expect(r.manque).toBe(0);
    const tout = prelever(morceaux, 700, (m) => m.origine >= 2);
    expect(tout.pris).toEqual([{ origine: 1, montant: 300 }, { origine: 2, montant: 200 }, { origine: 3, montant: 100 }]);
    expect(tout.reste).toEqual([]);
    expect(tout.manque).toBe(100);
  });

  it('20 000 listes de morceaux tirées au hasard : la fusion est identique à celle de main, sans toucher l\'entrée, sans partager d\'objet avec elle', () => {
    const hasard = melangeurNR(424_242);
    for (let i = 0; i < 20_000; i += 1) {
      const entree = tirerMorceaux(hasard);
      const copie = structuredClone(entree);
      const voulu = fusionnerMorceauxAncienne(entree);
      const obtenu = fusionnerMorceaux(entree);
      if (serialiserCanonique(obtenu) !== serialiserCanonique(voulu)) {
        throw new Error(`Entrée n°${i} : ${JSON.stringify(entree)} → obtenu ${JSON.stringify(obtenu)}, voulu ${JSON.stringify(voulu)}`);
      }
      expect(serialiserCanonique(entree)).toBe(serialiserCanonique(copie));
      for (const m of obtenu) {
        expect(entree.includes(m)).toBe(false);
      }
    }
  });

  it('60 000 prélèvements tirés au hasard (montants à prendre négatifs, nuls, petits, grands) : pris, reste et manque identiques à ceux de main', () => {
    const hasard = melangeurNR(777_001);
    for (let i = 0; i < 60_000; i += 1) {
      const entree = tirerMorceaux(hasard);
      const copie = structuredClone(entree);
      const [nomRegle, regle] = REGLES[Math.floor(hasard() * REGLES.length)]!;
      const aPrendre = hasard() < 0.1 ? -Math.floor(hasard() * 300) : hasard() < 0.1 ? 0 : Math.floor(hasard() * 3_000);
      const voulu = preleverAncienne(entree, aPrendre, regle);
      const obtenu = prelever(entree, aPrendre, regle);
      if (serialiserCanonique(obtenu) !== serialiserCanonique(voulu)) {
        throw new Error(`Entrée n°${i} (${nomRegle}, à prendre ${aPrendre}) : ${JSON.stringify(entree)} → obtenu ${JSON.stringify(obtenu)}, voulu ${JSON.stringify(voulu)}`);
      }
      expect(serialiserCanonique(entree)).toBe(serialiserCanonique(copie));
    }
  });
});
