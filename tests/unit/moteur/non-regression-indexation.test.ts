import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as moteur from '../../../src/engine/index';
import { empreinte, empreinteMonde, empreintesSim, serialiserCanonique, type Moteur, type NumeroSim } from './aides-non-regression';

// NON-RÉGRESSION DE L'OPTIMISATION PAR INDEXATION (autorisée par le propriétaire le 13 décembre 2026, conditions : 1 043 tests conservés, résultats
// financiers STRICTEMENT identiques avant et après, quatre simulations de 1, 3, 5 et 10 ans comparées intégralement).
// Tests écrits AVANT le code : ils passent sur le moteur d'avant (merge 6585fb0) et doivent passer, sans qu'on change une seule empreinte,
// sur le moteur optimisé. L'empreinte d'un résultat est celle de sa sérialisation CANONIQUE complète (chaque champ, chaque liste dans son ordre,
// -0 distingué de 0) : une seule différence d'un seul champ la change. Les références (`non-regression-references.json`) ont été calculées avec
// le moteur d'AVANT, jamais avec le moteur courant (voir `scripts/generer-references-non-regression.mts` et `docs/etape-2c-optimisation-recette.md`).

interface References {
  moteurDeReference: string;
  sim: Record<string, Record<string, string>>;
  mondes: { nombre: number; empreintes: Record<string, string>; refuses: number[]; couverture: Record<string, number> };
}
const references = JSON.parse(readFileSync(new URL('./non-regression-references.json', import.meta.url), 'utf-8')) as References;
const m = moteur as unknown as Moteur;
const DELAI = 300_000;

describe('Non-régression : la sérialisation canonique et les empreintes', () => {
  it("l'ordre des clés ne change rien, l'ordre des listes change tout, -0 n'est pas 0, une propriété absente = une propriété indéfinie", () => {
    expect(serialiserCanonique({ b: 1, a: [1, 2] })).toBe(serialiserCanonique({ a: [1, 2], b: 1 }));
    expect(empreinte({ a: [1, 2] })).not.toBe(empreinte({ a: [2, 1] }));
    expect(empreinte({ a: 0 })).not.toBe(empreinte({ a: -0 }));
    expect(empreinte({ a: 1, b: undefined })).toBe(empreinte({ a: 1 }));
    expect(empreinte({ a: null })).not.toBe(empreinte({ a: 'null' }));
    expect(empreinte({ a: 1 })).not.toBe(empreinte({ a: 2 }));
  });

  it('un objet qui n\'est pas simple (Map, Date…) est refusé : une différence ne peut jamais passer inaperçue', () => {
    expect(() => serialiserCanonique({ a: new Map() })).toThrow();
    expect(() => serialiserCanonique({ a: new Date(0) })).toThrow();
  });

  it('les références viennent du moteur d\'AVANT l\'optimisation et couvrent bien tout', () => {
    expect(references.moteurDeReference).toContain('6585fb0');
    expect(Object.keys(references.sim).sort()).toEqual(['1', '2', '3', '4']);
    expect(references.mondes.nombre).toBe(1200);
    expect(Object.keys(references.mondes.empreintes)).toHaveLength(1200);
    // Les tirages exercent vraiment chaque chemin que touche l'optimisation (au moins cent mondes chacun).
    for (const chemin of ['tickets-proposes', 'tickets-a-choisir', 'couts-nets', 'couts-nets-charges', 'credits-de-bons', 'doublons', 'remboursements-hors-periodes', 'remboursements-dans-une-periode', 'K8', 'K11', 'K17', 'A1']) {
      expect(references.mondes.couverture[chemin] ?? 0, chemin).toBeGreaterThanOrEqual(100);
    }
    // Quelques mondes sont refusés par le moteur : son message exact doit lui aussi rester identique.
    expect(references.mondes.refuses.length).toBeGreaterThanOrEqual(10);
  });
});

describe('Non-régression : les quatre simulations de 1, 3, 5 et 10 ans, résultat COMPLET identique', () => {
  const COMPTAGE: Record<string, string[]> = {
    '1': ['budgets', 'report', 'correctionAncienne', 'ajoutPeriodeEnCours', 'confirmationAuMilieu'],
    '2': ['budgets', 'report', 'correctionAncienne', 'ajoutPeriodeEnCours', 'confirmationAuMilieu'],
    '3': ['budgets', 'report', 'correctionAncienne', 'ajoutPeriodeEnCours', 'confirmationAuMilieu'],
    '4': ['budgets', 'report'],
  };
  for (const numero of [1, 2, 3, 4] as NumeroSim[]) {
    it(
      `SIM-${numero} : le calcul complet, avec le report${numero <= 3 ? ', et les trois gestes (correction ancienne, ajout en période courante, confirmation au milieu)' : ''} rendent exactement les mêmes résultats`,
      () => {
        const attendu = references.sim[String(numero)]!;
        expect(Object.keys(attendu).sort()).toEqual([...COMPTAGE[String(numero)]!].sort());
        const obtenu = empreintesSim(numero, m, numero <= 3);
        expect(obtenu).toEqual(attendu);
      },
      DELAI,
    );
  }
});

describe('Non-régression : 1 200 mondes complets au hasard (tickets, bons, remboursements de toutes sortes, déplacements, confirmations, report)', () => {
  it('chaque monde rend exactement le même résultat COMPLET (ou exactement le même refus) qu\'avant', () => {
    const differents: number[] = [];
    const refuses: number[] = [];
    const couverture: Record<string, number> = {};
    for (let graine = 1; graine <= references.mondes.nombre; graine += 1) {
      const obtenu = empreinteMonde(graine, m);
      if (obtenu.empreinte !== references.mondes.empreintes[String(graine)]) differents.push(graine);
      if (obtenu.refuse) refuses.push(graine);
      for (const c of obtenu.couverture) couverture[c] = (couverture[c] ?? 0) + 1;
    }
    expect(differents, `mondes dont le résultat a changé : ${differents.slice(0, 20).join(', ')}`).toEqual([]);
    expect(refuses).toEqual(references.mondes.refuses);
    expect(couverture).toEqual(references.mondes.couverture);
  }, DELAI);
});
