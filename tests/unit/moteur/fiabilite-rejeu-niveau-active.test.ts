import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { calculerBilansAvecReport, type BilanPeriodeReport, type FaitsBudgets, type FaitsMoteur, type FaitsReport, type PartReport } from '../../../src/engine/index';
import { E } from './aides';
import { depense } from './aides-budgets';
import { calculerF, confirmer, jeuConfirme, mois, toutRecu } from './aides-fiabilite';
import { MOIS, declaration, jeuDeDepart, jusquaMois, melangeur, nonReporte } from './aides-report';
import { tirerFaitsReport, tirerMonde } from './aides-report-tirages';

// LOT 2C-2 — REJEU DES TEMPS 2B ET 2C-1 AVEC LE NIVEAU « CERTAIN » ACTIVÉ (groupe G12, précision du propriétaire du 13 décembre 2026 : « tester aussi le
// moteur avec le nouveau niveau de fiabilité activé »). Tests écrits AVANT le code.
// Correction de ma formulation du 15 décembre (Programme actualisé, contradiction n° 1) : avec l'option, TOUS les montants et tous les niveaux des temps 2A,
// 2B et du report restent IDENTIQUES ; seule la RÉPARTITION principal / non confirmé peut changer, et SEULEMENT quand R-C2 cas 1 s'applique : une part née
// dans une période CERTAINE (ses propres faits : tout confirmé, listes complètes, dépenses à jour) devient « sûre ». Rien d'autre ne bouge : ni un déficit,
// ni une somme à vérifier, ni un écart, ni un ajustement, ni l'historique, ni le total. Le report de la période n'est jamais « confirmé à sa place » ailleurs.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);

/** Un rapport sans les champs que R-C2 cas 1 peut déplacer entre « principal » et « non confirmé ». */
const sansRepartition = (b: BilanPeriodeReport): unknown => {
  const { principal: _principal, nonConfirme: _nonConfirme, entrant: _entrant, sortant: _sortant, ...reste } = b.report;
  return JSON.parse(JSON.stringify(reste));
};

/** Pour chaque origine : ce qui est sûr, ce qui est non confirmé, et le reste (déficit, à vérifier) à l'identique. */
function parOrigine(parts: readonly PartReport[]): Map<string, { sur: number; nonConfirme: number; autres: string[] }> {
  const m = new Map<string, { sur: number; nonConfirme: number; autres: string[] }>();
  for (const p of parts) {
    const e = m.get(p.origine) ?? { sur: 0, nonConfirme: 0, autres: [] };
    if (p.statut === 'sur') {
      e.sur += p.montant;
    } else if (p.statut === 'non-confirme') {
      e.nonConfirme += p.montant;
    } else {
      e.autres.push(`${p.statut}|${p.montant}`);
    }
    m.set(p.origine, e);
  }
  return m;
}

/** Compare deux résultats : renvoie les problèmes et le nombre de parts rendues « sûres » par R-C2 cas 1. */
function comparer(sans: ReturnType<typeof calculerBilansAvecReport>, avec: ReturnType<typeof calculerF>): { problemes: string[]; rendues: number } {
  const problemes: string[] = [];
  let rendues = 0;
  if (sans.periodes.length !== avec.periodes.length) {
    return { problemes: ['nombre de périodes différent'], rendues };
  }
  const certaines = new Set(avec.periodes.filter((p) => p.fiabilite.propre.niveau === 'certain').map((p) => p.periode.debut));
  sans.periodes.forEach((a, i) => {
    const b = avec.periodes[i]!;
    const nom = a.periode.debut;
    const { report: _ra, ...resteA } = a;
    const { report: _rb, fiabilite: _f, ...resteB } = b;
    if (!isDeepStrictEqual(JSON.parse(JSON.stringify(resteA)), JSON.parse(JSON.stringify(resteB)))) {
      problemes.push(`${nom} : un montant des temps 2A ou 2B a changé`);
    }
    if (!isDeepStrictEqual(sansRepartition(a as BilanPeriodeReport), sansRepartition(b as BilanPeriodeReport))) {
      problemes.push(`${nom} : un champ du report autre que la répartition a changé`);
    }
    if (a.report.total !== b.report.total || a.report.aVerifier !== b.report.aVerifier || a.report.propre !== b.report.propre) {
      problemes.push(`${nom} : total, somme à vérifier ou montant propre différent`);
    }
    for (const sens of ['entrant', 'sortant'] as const) {
      const pa = parOrigine(a.report[sens]);
      const pb = parOrigine(b.report[sens]);
      for (const origine of new Set([...pa.keys(), ...pb.keys()])) {
        const x = pa.get(origine) ?? { sur: 0, nonConfirme: 0, autres: [] };
        const y = pb.get(origine) ?? { sur: 0, nonConfirme: 0, autres: [] };
        if (x.sur + x.nonConfirme !== y.sur + y.nonConfirme || x.autres.join(',') !== y.autres.join(',')) {
          problemes.push(`${nom} (${sens}, origine ${origine}) : la somme sûr + non confirmé ou les autres parts ont changé`);
        } else if (x.sur !== y.sur) {
          const gain = y.sur - x.sur;
          const propreDeLOrigine = avec.periodes.find((p) => p.periode.debut === origine)?.report.propre ?? 0;
          if (!certaines.has(origine)) {
            problemes.push(`${nom} (${sens}, origine ${origine}) : une part est devenue sûre alors que sa période n'est pas certaine`);
          } else if (gain < 0 || gain > Math.max(propreDeLOrigine, 0)) {
            problemes.push(`${nom} (${sens}, origine ${origine}) : gain de sûreté ${gain} hors de [0 ; ${propreDeLOrigine}]`);
          } else {
            rendues += sens === 'sortant' ? 1 : 0;
          }
        }
      }
    }
    if (b.report.principal !== null && a.report.principal !== null) {
      if (b.report.principal < a.report.principal || b.report.nonConfirme! > a.report.nonConfirme!) {
        problemes.push(`${nom} : le principal a baissé ou le non confirmé a augmenté`);
      }
      if (b.report.principal + b.report.nonConfirme! !== a.report.principal + a.report.nonConfirme!) {
        problemes.push(`${nom} : de l'argent a été créé ou perdu entre le principal et le non confirmé`);
      }
    }
  });
  return { problemes, rendues };
}

describe('G12 — la situation du lot 2C-1 (7 mois, déficits, déclarations, écarts, « ne pas reporter ») avec l\'option activée', () => {
  function situation(): { f: FaitsMoteur; b: FaitsBudgets; r: FaitsReport } {
    const { f, b } = jeuDeDepart({
      depenses: [depense('o1', '2027-01-15', E('400,00'), 'divers'), depense('o3', '2027-03-15', E('700,00'), 'divers'), depense('o5', '2027-05-15', E('50,00'), 'divers')],
    });
    const t = (jour: string): string => `${jour}T10:00:00Z`;
    const r: FaitsReport = {
      declarations: [
        declaration('d2-ancienne', MOIS(2), E('100,00'), -E('44,64'), { faiteLe: t('2027-03-01') }),
        declaration('d2', MOIS(2), E('300,00'), -E('44,64'), { faiteLe: t('2027-03-02') }),
        declaration('d6', MOIS(6), E('700,00'), 0, { faiteLe: t('2027-07-01'), motif: null }),
        declaration('d7-annulee', MOIS(7), E('9 999,00'), null, { faiteLe: t('2027-08-01'), annulee: true }),
      ],
      traitementsDeficit: [nonReporte('n1-annule', MOIS(1), E('50,00'), 'autre', true), nonReporte('n3', MOIS(3), E('100,00')), nonReporte('n5', MOIS(5), E('40,00'))],
      confirmationsEcart: [{ id: 'c6-annulee', periodeDebut: MOIS(6), annulee: true }],
    };
    return { f, b, r };
  }

  it('les totaux de S-231 à S-258 sont ceux du lot 2C-1 (− 77,68 ; 200,00 ; − 77,68 ; 244,64 ; 556,96 ; 879,28 ; 1 201,60 €) et RIEN d\'autre ne change (aucune période n\'est certaine : rien n\'est reçu)', () => {
    const { f, b, r } = situation();
    const avec = calculerF(f, b, r, 7, { niveauCertain: true });
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => mois(avec, n).report.total)).toEqual([-E('77,68'), E('200,00'), -E('77,68'), E('244,64'), E('556,96'), E('879,28'), E('1 201,60')]);
    const sans = calculerBilansAvecReport(f, b, r, jusquaMois(7));
    expect(avec.periodes.some((p) => p.fiabilite.propre.niveau === 'certain')).toBe(false);
    expect(comparer(sans, avec)).toEqual({ problemes: [], rendues: 0 });
    expect(JSON.parse(JSON.stringify(avec.periodes.map((p) => p.report)))).toEqual(JSON.parse(JSON.stringify(sans.periodes.map((p) => p.report))));
  });

  it('la MÊME situation, entièrement reçue et confirmée : mêmes totaux, mêmes déficits, mêmes écarts ; seules les parts de périodes certaines deviennent « sûres »', () => {
    const { f, b, r } = situation();
    const fCertain = toutRecu(f, [1, 2, 3, 4, 5, 6, 7]);
    const bCertain: FaitsBudgets = { ...b, confirmations: [1, 2, 3, 4, 5, 6, 7].map((n) => confirmer(n, undefined, `2027-${String(n + 1).padStart(2, '0')}-09T22:00:00Z`, `conf-${n}`)) };
    const avec = calculerF(fCertain, bCertain, r, 7, { niveauCertain: true });
    const sans = calculerBilansAvecReport(fCertain, bCertain, r, jusquaMois(7));
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => mois(avec, n).report.total)).toEqual([-E('77,68'), E('200,00'), -E('77,68'), E('244,64'), E('556,96'), E('879,28'), E('1 201,60')]);
    const resultat = comparer(sans, avec);
    expect(resultat.problemes).toEqual([]);
    expect(avec.periodes.filter((p) => p.fiabilite.propre.niveau === 'certain').length).toBeGreaterThan(0);
  });

  it('un déficit n\'est JAMAIS rendu « sûr » ni masqué par le niveau « certain » : le mois 1 (− 77,68 €) reste une part « déficit » dans le principal', () => {
    const { f, b, r } = situation();
    const fCertain = toutRecu(f, [1, 2, 3]);
    const bCertain: FaitsBudgets = { ...b, confirmations: [1, 2, 3].map((n) => confirmer(n, undefined, `2027-${String(n + 1).padStart(2, '0')}-09T22:00:00Z`, `conf-${n}`)) };
    const m1 = mois(calculerF(fCertain, bCertain, r, 3, { niveauCertain: true }), 1);
    expect(m1.fiabilite.propre.niveau).toBe('certain');
    expect(m1.report.sortant).toEqual([{ origine: MOIS(1), montant: -E('77,68'), statut: 'deficit' }]);
  });
});

describe('G12 — R-C2 cas 1 : une période certaine rend sa part « sûre » (D-C19, D-C22), les autres parts restent non confirmées', () => {
  it('trois mois dont seul le mois 1 est certain : la part du mois 1 est sûre, celle du mois 2 reste non confirmée ; le total est le même', () => {
    const { f, b, r } = jeuConfirme([1, 2, 3], [1]);
    const avec = calculerF(f, b, r, 3, { niveauCertain: true });
    const sans = calculerBilansAvecReport(f, b, r, { jusquau: '2027-03-31', aujourdhui: '2027-03-31' });
    const { problemes, rendues } = comparer(sans, avec);
    expect(problemes).toEqual([]);
    expect(rendues).toBeGreaterThan(0);
    expect(mois(avec, 3).report.entrant).toEqual(
      expect.arrayContaining([
        { origine: MOIS(1), montant: E('322,32'), statut: 'sur' },
        { origine: MOIS(2), montant: E('322,32'), statut: 'non-confirme' },
      ]),
    );
    expect(mois(avec, 3).report).toMatchObject({ principal: E('644,64'), nonConfirme: E('322,32'), total: E('966,96') });
  });

  it('sans l\'option, la MÊME situation garde ses deux parts non confirmées (rien ne change : D-C25)', () => {
    const { f, b, r } = jeuConfirme([1, 2, 3], [1]);
    const sans = calculerF(f, b, r, 3);
    expect(mois(sans, 3).report.entrant.map((p) => p.statut)).toEqual(['non-confirme', 'non-confirme']);
    expect(mois(sans, 3).report).toMatchObject({ principal: E('322,32'), nonConfirme: E('644,64'), total: E('966,96') });
  });

  it('une période certaine à reste libre NÉGATIF reste un déficit dans le principal (jamais une part « sûre »), et le mois suivant le porte', () => {
    const { f, b, r } = jeuConfirme([1, 2], [1, 2]);
    const gros = depense('gros', '2027-01-15', E('1 000,00'), 'divers', { modifieeLe: '2027-01-15T10:00:00Z' });
    const bGros: FaitsBudgets = { ...b, depenses: [gros], confirmations: [confirmer(1, undefined, '2027-02-01T22:00:00Z', 'c1'), confirmer(2)] };
    const m2 = mois(calculerF(f, bGros, r, 2, { niveauCertain: true }), 2);
    expect(m2.report.entrant.map((p) => p.statut)).toEqual(['deficit']);
    expect(m2.report.principal).toBe(-E('355,36'));
  });

  it('la part sûre ne dépasse jamais ce que le monde a confirmé : un mois certain dont une partie du reste libre est non confirmée par un déplacement garde cette partie non confirmée', () => {
    const { f, b, r } = jeuConfirme([1, 2, 3], [1, 2, 3]);
    const avec = calculerF(f, b, r, 3, { niveauCertain: true });
    for (const p of avec.periodes) {
      const sures = p.report.sortant.filter((x) => x.statut === 'sur').reduce((t, x) => t + x.montant, 0);
      expect(sures).toBeLessThanOrEqual(Math.max(p.report.propre ?? 0, 0));
    }
  });
});

describe('G12 — tirages au hasard : mondes du lot 2C-1 (dépenses oubliées, déplacements, mois partiels, déclarations, écarts), reçus et confirmés pour certains mois', () => {
  it(`${NOMBRE} chaînes : tout est identique sauf la répartition principal / non confirmé, et seulement par R-C2 cas 1`, () => {
    const h = melangeur(20271219);
    const mondes = Math.max(1, Math.ceil(NOMBRE / 10));
    const problemes: string[] = [];
    let chaines = 0;
    let avecPartSure = 0;
    let avecPeriodeCertaine = 0;
    for (let numero = 0; numero < mondes; numero++) {
      const monde = tirerMonde(h, numero);
      const n = monde.debuts.length;
      // Certains mois sont entièrement reçus et confirmés (les autres restent « attendus » et non confirmés).
      const recus = Array.from({ length: n }, (_, i) => i + 1).filter(() => h() < 0.6);
      const f = toutRecu(monde.f, recus);
      const b: FaitsBudgets = { ...monde.b, confirmations: recus.filter(() => h() < 0.8).map((m) => confirmer(m, undefined, `2027-${String(m + 1).padStart(2, '0')}-27T22:00:00Z`, `c-${numero}-${m}`)) };
      for (let k = 0; k < 10; k++) {
        const r: FaitsReport = k === 0 ? {} : tirerFaitsReport(h, monde.debuts, `m${numero}k${k}`);
        const sans = calculerBilansAvecReport(f, b, r, monde.options);
        const avec = calculerF(f, b, r, n, { niveauCertain: true });
        const { problemes: trouves, rendues } = comparer(sans, avec);
        chaines += 1;
        avecPartSure += rendues > 0 ? 1 : 0;
        avecPeriodeCertaine += avec.periodes.some((p) => p.fiabilite.propre.niveau === 'certain') ? 1 : 0;
        if (trouves.length > 0 && problemes.length < 10) {
          problemes.push(`monde ${numero}, chaîne ${k} : ${trouves.slice(0, 3).join(' | ')}`);
        }
        // Sans l'option, rien ne change du tout (D-C25).
        if (k % 5 === 0) {
          const sansOption = calculerF(f, b, r, n);
          expect(isDeepStrictEqual(JSON.parse(JSON.stringify(sansOption.periodes.map((p) => p.report))), JSON.parse(JSON.stringify(sans.periodes.map((p) => p.report))))).toBe(true);
        }
      }
    }
    expect(problemes).toEqual([]);
    // Le tirage exerce vraiment R-C2 cas 1 (sinon la preuve ne prouverait rien).
    expect(avecPeriodeCertaine).toBeGreaterThan(Math.floor(chaines * 0.2));
    expect(avecPartSure).toBeGreaterThan(Math.floor(chaines * 0.05));
  }, DELAI);
});
