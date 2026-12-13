import { describe, expect, it } from 'vitest';
import {
  calculerBilansAvecReport,
  ErreurMoteur,
  prochainRangDeclaration,
  type DeclarationReste,
  type FaitsBudgets,
  type FaitsMoteur,
  type FaitsReport,
  type OptionsReport,
  type ResultatReport,
} from '../../../src/engine/index';
import { E } from './aides';
import { depense } from './aides-budgets';
import { declaration, geler, jeuDeDepart, jusquaMois, MOIS, rapportDe, sansHistorique } from './aides-report';

// CORRECTION DU LOT 2C-1 — « Plusieurs déclarations à la même seconde » (limite 5 de la fiche de relecture du lot, correction demandée par le
// propriétaire le 13 décembre 2026, 13 h 28 UTC). Tests écrits AVANT le code : les chiffres viennent des documents validés (reste libre propre de
// 322,32 € par mois du jeu de départ, S-232 : 322,32 − 400,00 = − 77,68 €, S-238 : 322,32 puis 644,64 €) ou d'un calcul à la main, jamais de la sortie
// du moteur.
//
// Règle demandée : « garantir la priorité à la dernière déclaration RÉELLEMENT ENREGISTRÉE, y compris après restauration ; ne pas inventer un ordre
// pour les anciennes données ambiguës ». Mise en œuvre (option `ordreDesDeclarations: 'enregistrement'`, désactivée par défaut à l'origine pour conserver
// les 1 055 tests, ACTIVÉE par défaut depuis le 13 décembre 2026 ; l'ancien départage par identifiant reste disponible en le demandant) :
//   - `rang` : numéro d'enregistrement de la déclaration, entier ≥ 1, croissant, jamais réutilisé, conservé par la sauvegarde ;
//   - si TOUTES les déclarations non annulées de la période portent un rang, le rang décide (l'horloge du téléphone n'y change rien) ;
//   - sinon l'instant décide, et à instant égal le rang ne départage que deux déclarations numérotées ;
//   - ce que ni l'instant ni le rang ne départage est AMBIGU : aucune déclaration n'est retenue, aucune n'est préférée, la période se calcule
//     comme sans déclaration (jamais un ordre inventé, jamais un déficit masqué) et la situation est dite (`declarationsAmbigues`).

const ENR: OptionsReport = { ordreDesDeclarations: 'enregistrement' };
const MEME = '2027-12-01T10:00:00Z';
const PLUS_TARD = '2027-12-02T09:00:00Z';
const PLUS_TOT = '2027-11-30T08:00:00Z';

function calc(f: FaitsMoteur, b: FaitsBudgets, r: FaitsReport, mois: number, options: OptionsReport = ENR): ResultatReport {
  return calculerBilansAvecReport(f, b, r, jusquaMois(mois), options);
}

/** « Il me reste 100 / 200 / 300 € » : l'ajustement est tel que le montant déclaré est exactement celui que les faits soutiennent (aucun écart). */
const cent = (id: string, rang?: number, faiteLe = MEME, annulee?: boolean): DeclarationReste =>
  numero(declaration(id, MOIS(1), E('100,00'), -E('222,32'), { faiteLe, ...(annulee === undefined ? {} : { annulee }) }), rang);
const deux = (id: string, rang?: number, faiteLe = MEME, annulee?: boolean): DeclarationReste =>
  numero(declaration(id, MOIS(1), E('200,00'), -E('122,32'), { faiteLe, ...(annulee === undefined ? {} : { annulee }) }), rang);
const trois = (id: string, rang?: number, faiteLe = MEME, annulee?: boolean): DeclarationReste =>
  numero(declaration(id, MOIS(1), E('300,00'), -E('22,32'), { faiteLe, ...(annulee === undefined ? {} : { annulee }) }), rang);

function numero(d: DeclarationReste, rang?: number): DeclarationReste {
  return rang === undefined ? d : { ...d, rang };
}

const retenueId = (r: ResultatReport, mois = 1): string | null => rapportDe(r, MOIS(mois)).report.declaration?.id ?? null;
const totalM = (r: ResultatReport, mois = 1): number | null => rapportDe(r, MOIS(mois)).report.total;
// Le champ n'existe que s'il y a une ambiguïté (activation par défaut du 13 décembre 2026) : son absence se lit « aucune ambiguïté ».
const ambigues = (r: ResultatReport, mois = 1): string[] => (rapportDe(r, MOIS(mois)).report as { declarationsAmbigues?: string[] }).declarationsAmbigues ?? [];

/** Toutes les façons de donner la même liste (le résultat ne doit jamais dépendre de l'ordre dans lequel les faits arrivent). */
function permutations<T>(liste: readonly T[]): T[][] {
  if (liste.length <= 1) {
    return [[...liste]];
  }
  const sorties: T[][] = [];
  liste.forEach((x, i) => {
    for (const reste of permutations([...liste.slice(0, i), ...liste.slice(i + 1)])) {
      sorties.push([x, ...reste]);
    }
  });
  return sorties;
}

// ───────────────────────────── Le numéro d'enregistrement décide ─────────────────────────────

describe('Correction 2C-1 — à la même seconde, la dernière déclaration réellement enregistrée l\'emporte (numéro d\'enregistrement)', () => {
  const { f, b } = jeuDeDepart();

  it('deux déclarations au même instant : le numéro le plus élevé l\'emporte, QUEL QUE SOIT l\'identifiant (ici l\'identifiant « a » a le numéro 2, « z » le numéro 1), dans les deux ordres de saisie', () => {
    for (const liste of permutations([cent('a', 2), deux('z', 1)])) {
      const r = calc(f, b, { declarations: liste }, 1);
      expect(retenueId(r)).toBe('a');
      expect(totalM(r)).toBe(E('100,00'));
    }
  });

  it('trois déclarations au même instant, numéros 2, 3 et 1 : celle de numéro 3 l\'emporte, dans les six ordres de saisie', () => {
    for (const liste of permutations([cent('x', 2), deux('y', 1), trois('w', 3)])) {
      const r = calc(f, b, { declarations: liste }, 1);
      expect(retenueId(r)).toBe('w');
      expect(totalM(r)).toBe(E('300,00'));
      expect(ambigues(r)).toEqual([]);
    }
  });

  it('l\'historique garde TOUTES les déclarations : la plus récente est « retenue », les autres « remplacée » ; l\'ordre d\'affichage est l\'instant, puis le numéro, puis l\'identifiant', () => {
    const r = calc(f, b, { declarations: [cent('a', 2), deux('z', 1)] }, 1);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.id, h.etat])).toEqual([
      ['z', 'remplacee'],
      ['a', 'retenue'],
    ]);
  });

  it('l\'ajustement visible est celui de la déclaration retenue, jamais celui d\'une autre', () => {
    const r = calc(f, b, { declarations: [cent('a', 2), deux('z', 1)] }, 1);
    expect(rapportDe(r, MOIS(1)).report.ajustements.map((x) => [x.id, x.montant])).toEqual([['a', -E('222,32')]]);
  });

  it('quand toutes les déclarations sont numérotées, le numéro l\'emporte AUSSI sur l\'instant : une horloge reculée n\'efface pas la dernière déclaration réellement enregistrée', () => {
    // « q » est enregistrée après « p » (numéro 2) alors que l'horloge du téléphone avait reculé d'un jour.
    for (const liste of permutations([cent('p', 1, PLUS_TARD), deux('q', 2, PLUS_TOT)])) {
      expect(retenueId(calc(f, b, { declarations: liste }, 1))).toBe('q');
    }
  });

  it('si une déclaration n\'est pas numérotée, le numéro ne sert qu\'à départager des instants IDENTIQUES : un instant plus récent l\'emporte, numérotée ou non', () => {
    const plusRecenteSansNumero = calc(f, b, { declarations: [cent('x', 5, MEME), deux('y', undefined, PLUS_TARD)] }, 1);
    expect(retenueId(plusRecenteSansNumero)).toBe('y');
    const plusRecenteNumerotee = calc(f, b, { declarations: [cent('x', 5, PLUS_TARD), deux('y', undefined, MEME)] }, 1);
    expect(retenueId(plusRecenteNumerotee)).toBe('x');
    expect(ambigues(plusRecenteSansNumero)).toEqual([]);
    expect(ambigues(plusRecenteNumerotee)).toEqual([]);
  });

  it('sans aucune égalité d\'instant ni numéro, le résultat est celui de toujours : la plus récente non annulée est retenue', () => {
    const d1 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: '2027-02-01T10:00:00Z' });
    const d2 = declaration('d2', MOIS(1), E('310,00'), -E('12,32'), { faiteLe: '2027-02-02T10:00:00Z', motif: 'autre' });
    const d3 = declaration('d3', MOIS(1), E('50,00'), -E('272,32'), { faiteLe: '2027-02-03T10:00:00Z', annulee: true, motif: 'autre' });
    const r = calc(f, b, { declarations: [d3, d1, d2] }, 1);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.id, h.etat])).toEqual([
      ['d1', 'remplacee'],
      ['d2', 'retenue'],
      ['d3', 'annulee'],
    ]);
    expect(totalM(r)).toBe(E('310,00'));
  });
});

// ───────────────────────────── Après une restauration ─────────────────────────────

describe('Correction 2C-1 — après une restauration, la dernière déclaration reste la dernière', () => {
  const { f, b } = jeuDeDepart();

  it('prochainRangDeclaration : 1 sans déclaration ; le plus grand numéro + 1 sinon, annulées comprises (un numéro n\'est jamais réutilisé), quel que soit l\'ordre de la liste', () => {
    expect(prochainRangDeclaration([])).toBe(1);
    expect(prochainRangDeclaration([cent('a', 4), deux('b', 2), trois('c', 3)])).toBe(5);
    expect(prochainRangDeclaration([trois('c', 3), cent('a', 4), deux('b', 2)])).toBe(5);
    expect(prochainRangDeclaration([cent('a', 7, MEME, true), deux('b', 2)])).toBe(8);
  });

  it('prochainRangDeclaration : les déclarations sans numéro (anciennes sauvegardes) ne comptent pas ; aucune numérotée = 1', () => {
    expect(prochainRangDeclaration([cent('a'), deux('b')])).toBe(1);
    expect(prochainRangDeclaration([cent('a'), deux('b', 6)])).toBe(7);
  });

  it('prochainRangDeclaration refuse de dépasser le plus grand entier sûr, au lieu de réutiliser un numéro', () => {
    expect(() => prochainRangDeclaration([cent('a', Number.MAX_SAFE_INTEGER)])).toThrow(ErreurMoteur);
  });

  it('une sauvegarde restaurée (copie JSON des faits) garde les numéros : la déclaration faite ensuite, MÊME à la seconde d\'une ancienne, est la dernière', () => {
    const avant: FaitsReport = { declarations: [cent('a', 1), deux('z', 2)] };
    const restauree = JSON.parse(JSON.stringify(avant)) as FaitsReport;
    const nouvelle = trois('m', prochainRangDeclaration(restauree.declarations ?? []));
    for (const liste of permutations([...(restauree.declarations ?? []), nouvelle])) {
      const r = calc(f, b, { declarations: liste }, 1);
      expect(retenueId(r)).toBe('m');
      expect(totalM(r)).toBe(E('300,00'));
    }
  });

  it('la restauration ne change aucun résultat : les mêmes faits restaurés donnent exactement le même calcul', () => {
    const avant: FaitsReport = { declarations: [cent('a', 1), deux('z', 2)] };
    const restauree = JSON.parse(JSON.stringify(avant)) as FaitsReport;
    expect(calc(f, b, restauree, 2)).toEqual(calc(f, b, avant, 2));
  });

  it('après la restauration d\'une ANCIENNE sauvegarde (aucun numéro), une déclaration à un instant plus récent l\'emporte sur les anciennes, même ambiguës entre elles', () => {
    const anciennes = [cent('a'), deux('z')];
    const nouvelle = trois('m', prochainRangDeclaration(anciennes), PLUS_TARD);
    const r = calc(f, b, { declarations: [...anciennes, nouvelle] }, 1);
    expect(retenueId(r)).toBe('m');
    expect(ambigues(r)).toEqual([]);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.id, h.etat])).toEqual([
      ['a', 'remplacee'],
      ['z', 'remplacee'],
      ['m', 'retenue'],
    ]);
  });
});

// ───────────────────────────── Aucun ordre inventé ─────────────────────────────

describe('Correction 2C-1 — ce que rien ne départage reste ambigu : aucun ordre inventé, aucun déficit masqué', () => {
  const { f, b } = jeuDeDepart();

  it('deux anciennes déclarations (sans numéro) au même instant : AUCUNE n\'est retenue ; les deux sont « ambiguës », nommées dans l\'ordre alphabétique (affichage, pas un ordre d\'enregistrement)', () => {
    for (const liste of permutations([cent('a'), deux('z')])) {
      const r = calc(f, b, { declarations: liste }, 1);
      expect(retenueId(r)).toBeNull();
      expect(ambigues(r)).toEqual(['a', 'z']);
      expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.id, h.etat])).toEqual([
        ['a', 'ambigue'],
        ['z', 'ambigue'],
      ]);
    }
  });

  it('la période ambiguë se calcule comme SANS déclaration (S-238) : 322,32 € au mois 1, puis 644,64 € au mois 2 dont 322,32 € non confirmés ; aucune des deux sommes n\'est utilisée', () => {
    const r = calc(f, b, { declarations: [cent('a'), deux('z')] }, 2);
    expect(rapportDe(r, MOIS(1)).report.total).toBe(E('322,32'));
    expect(rapportDe(r, MOIS(1)).report.ajustements).toEqual([]);
    expect(rapportDe(r, MOIS(1)).report.declaration).toBeNull();
    expect(rapportDe(r, MOIS(2)).report.total).toBe(E('644,64'));
    expect(rapportDe(r, MOIS(2)).report.nonConfirme).toBe(E('322,32'));
    expect(rapportDe(r, MOIS(2)).report.principal).toBe(E('322,32'));
  });

  it('le résultat complet est le même quel que soit l\'ordre dans lequel les déclarations ambiguës sont données', () => {
    const [premier, ...autres] = permutations([cent('a'), deux('z'), trois('k')]).map((l) => calc(f, b, { declarations: l }, 2));
    for (const r of autres) {
      expect(r).toEqual(premier);
    }
  });

  it('une déclaration numérotée et une qui ne l\'est pas, au même instant : on ne sait pas laquelle est la dernière, donc ambiguës', () => {
    const r = calc(f, b, { declarations: [cent('a', 3), deux('z')] }, 1);
    expect(retenueId(r)).toBeNull();
    expect(ambigues(r)).toEqual(['a', 'z']);
  });

  it('deux déclarations de MÊME numéro au même instant (données incohérentes) : ambiguës, jamais départagées par l\'identifiant', () => {
    const r = calc(f, b, { declarations: [cent('a', 4), deux('z', 4)] }, 1);
    expect(retenueId(r)).toBeNull();
    expect(ambigues(r)).toEqual(['a', 'z']);
  });

  it('seules les déclarations à égalité pour la DERNIÈRE place sont ambiguës : numéros 2, 2 et 1 → les deux de numéro 2 sont ambiguës, celle de numéro 1 est « remplacée »', () => {
    const r = calc(f, b, { declarations: [cent('x', 2), deux('y', 2), trois('w', 1)] }, 1);
    expect(retenueId(r)).toBeNull();
    expect(ambigues(r)).toEqual(['x', 'y']);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => [h.declaration.id, h.etat])).toEqual([
      ['w', 'remplacee'],
      ['x', 'ambigue'],
      ['y', 'ambigue'],
    ]);
  });

  it('un déficit n\'est JAMAIS masqué par une ambiguïté : dépense de 400,00 € (S-232), reste libre propre − 77,68 €, les deux déclarations ambiguës ne changent rien', () => {
    const jeu = jeuDeDepart({ depenses: [depense('oubli', '2027-01-15', E('400,00'), 'divers')] });
    const r = calc(jeu.f, jeu.b, { declarations: [cent('a'), deux('z')] }, 1);
    expect(rapportDe(r, MOIS(1)).report.total).toBe(-E('77,68'));
    expect(rapportDe(r, MOIS(1)).report.principal).toBe(-E('77,68'));
    expect(ambigues(r)).toEqual(['a', 'z']);
  });

  it('une période ambiguë n\'est pas « résolue » : aucune suggestion d\'épargne supplémentaire (F-6) tant qu\'une déclaration plus récente n\'a pas tout remplacé', () => {
    const sansDeclaration = calc(f, b, {}, 2);
    expect(rapportDe(sansDeclaration, MOIS(1)).report.ecartNonResolu).toBe(false);
    const r = calc(f, b, { declarations: [cent('a'), deux('z')] }, 2);
    expect(rapportDe(r, MOIS(1)).report.ecartNonResolu).toBe(true);
    expect(rapportDe(r, MOIS(2)).report.ecartNonResolu).toBe(true);
    const resolue = calc(f, b, { declarations: [cent('a'), deux('z'), declaration('m2', MOIS(2), E('644,64'), 0, { faiteLe: PLUS_TARD })] }, 2);
    expect(rapportDe(resolue, MOIS(2)).report.ecartNonResolu).toBe(false);
    expect(ambigues(resolue, 1)).toEqual(['a', 'z']);
    expect(ambigues(resolue, 2)).toEqual([]);
  });

  it('annuler l\'une des deux lève l\'ambiguïté ; le résultat est exactement celui où elle n\'a jamais été saisie (P-21)', () => {
    const annulee = calc(f, b, { declarations: [cent('a'), deux('z', undefined, MEME, true)] }, 2);
    const jamais = calc(f, b, { declarations: [cent('a')] }, 2);
    expect(retenueId(annulee)).toBe('a');
    expect(ambigues(annulee)).toEqual([]);
    expect(sansHistorique(annulee)).toEqual(sansHistorique(jamais));
  });

  it('une déclaration annulée ne crée JAMAIS d\'ambiguïté, qu\'elle soit numérotée ou non', () => {
    expect(ambigues(calc(f, b, { declarations: [cent('a', 1), deux('z', undefined, MEME, true)] }, 1))).toEqual([]);
    expect(retenueId(calc(f, b, { declarations: [cent('a'), deux('z', 9, MEME, true)] }, 1))).toBe('a');
  });

  it('une déclaration plus récente résout l\'ambiguïté ; les deux anciennes restent dans l\'historique, « remplacées » et non plus « ambiguës »', () => {
    const r = calc(f, b, { declarations: [cent('a'), deux('z'), trois('m', undefined, PLUS_TARD)] }, 1);
    expect(retenueId(r)).toBe('m');
    expect(ambigues(r)).toEqual([]);
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => h.etat)).toEqual(['remplacee', 'remplacee', 'retenue']);
  });

  it('une ambiguïté dans une période ne touche pas les autres périodes : le mois 2 garde sa déclaration normale', () => {
    const m2 = declaration('m2', MOIS(2), E('500,00'), -E('144,64'), { faiteLe: PLUS_TARD });
    const r = calc(f, b, { declarations: [cent('a'), deux('z'), m2] }, 2);
    expect(retenueId(r, 2)).toBe('m2');
    expect(rapportDe(r, MOIS(2)).report.total).toBe(E('500,00'));
  });

  it('les ambiguës n\'ont AUCUN effet de plus qu\'« aucune déclaration » : mêmes montants, mêmes parts, mêmes ajustements (seuls l\'historique et le drapeau d\'ambiguïté diffèrent)', () => {
    const avec = calc(f, b, { declarations: [cent('a'), deux('z')] }, 3);
    const sans = calc(f, b, {}, 3);
    const retirer = (x: ResultatReport): unknown =>
      JSON.parse(JSON.stringify(sansHistorique(x), (cle, valeur: unknown) => (cle === 'declarationsAmbigues' || cle === 'ecartNonResolu' ? undefined : valeur)));
    expect(retirer(avec)).toEqual(retirer(sans));
  });
});

// ───────────────────────────── L'ordre d'enregistrement est le réglage par défaut ─────────────────────────────

describe('Correction 2C-1 — activation par défaut (13 décembre 2026) : l\'ordre d\'enregistrement s\'applique sans option, l\'ancien départage reste disponible', () => {
  const { f, b } = jeuDeDepart();
  const ANCIEN: OptionsReport = { ordreDesDeclarations: 'identifiant' };

  it('sans l\'option, deux déclarations non numérotées au même instant sont AMBIGUËS : aucune n\'est retenue, aucun ordre n\'est inventé', () => {
    const r = calc(f, b, { declarations: [cent('a'), deux('z')] }, 1, {});
    expect(retenueId(r)).toBeNull();
    expect(ambigues(r)).toEqual(['a', 'z']);
    expect(rapportDe(r, MOIS(1)).report.ecartNonResolu).toBe(true);
  });

  it('sans l\'option, le numéro d\'enregistrement décide : le plus grand numéro l\'emporte, même si son identifiant est le plus petit', () => {
    const r = calc(f, b, { declarations: [cent('a', 9), deux('z', 1)] }, 1, {});
    expect(retenueId(r)).toBe('a');
    expect(totalM(r)).toBe(E('100,00'));
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => (h.declaration as { rang?: number }).rang)).toEqual([1, 9]);
  });

  it('l\'absence d\'option = « enregistrement » écrit explicitement (même résultat, au détail près)', () => {
    const dec = { declarations: [cent('a', 9), deux('z', 1), trois('m')] };
    expect(calculerBilansAvecReport(f, b, dec, jusquaMois(3))).toEqual(calc(f, b, dec, 3, ENR));
    expect(calc(f, b, dec, 3, {})).toEqual(calc(f, b, dec, 3, ENR));
  });

  it('l\'ancien départage reste disponible en le demandant : « identifiant » = le plus grand identifiant l\'emporte, sans champ nouveau ni état « ambiguë »', () => {
    const r = calc(f, b, { declarations: [cent('a'), deux('z')] }, 2, ANCIEN);
    expect(retenueId(r)).toBe('z');
    expect(totalM(r)).toBe(E('200,00'));
    expect('declarationsAmbigues' in rapportDe(r, MOIS(1)).report).toBe(false);
    expect(rapportDe(r, MOIS(1)).report.historique.every((h) => h.etat !== ('ambigue' as string))).toBe(true);
  });

  it('avec l\'ancien départage, le numéro d\'enregistrement est lu, validé et conservé, mais ne change PAS le choix', () => {
    const r = calc(f, b, { declarations: [cent('a', 9), deux('z', 1)] }, 1, ANCIEN);
    expect(retenueId(r)).toBe('z');
    expect(rapportDe(r, MOIS(1)).report.historique.map((h) => (h.declaration as { rang?: number }).rang)).toEqual([9, 1]);
  });

  it('un monde sans aucune égalité donne le résultat d\'avant, SANS champ nouveau (sans option, comme avec l\'ancien départage)', () => {
    const dec = { declarations: [cent('a', 1, PLUS_TOT), deux('z', 2, PLUS_TARD)] };
    const parDefaut = calc(f, b, dec, 3, {});
    expect(parDefaut).toEqual(calc(f, b, dec, 3, ANCIEN));
    expect([1, 2, 3].map((m) => 'declarationsAmbigues' in rapportDe(parDefaut, MOIS(m)).report)).toEqual([false, false, false]);
  });

  it('le drapeau d\'ambiguïté n\'apparaît QUE dans les périodes où il y a une ambiguïté (absent partout ailleurs)', () => {
    const r = calc(f, b, { declarations: [cent('a', 1)] }, 3);
    expect([1, 2, 3].map((m) => 'declarationsAmbigues' in rapportDe(r, MOIS(m)).report)).toEqual([false, false, false]);
    const ambigu = calc(f, b, { declarations: [cent('a'), deux('z')] }, 3);
    expect([1, 2, 3].map((m) => 'declarationsAmbigues' in rapportDe(ambigu, MOIS(m)).report)).toEqual([true, false, false]);
  });
});

// ───────────────────────────── Refus, entrées intactes ─────────────────────────────

describe('Correction 2C-1 — refus clairs et entrées intactes', () => {
  const { f, b } = jeuDeDepart();

  it.each([
    ['zéro', 0],
    ['négatif', -1],
    ['décimal', 1.5],
    ['non numérique', Number.NaN],
    ['infini', Number.POSITIVE_INFINITY],
    ['texte', '2' as unknown as number],
  ])('un numéro d\'enregistrement %s est refusé, avec ou sans l\'option, avec un message qui nomme la déclaration', (_nom, rang) => {
    for (const options of [{}, ENR] as OptionsReport[]) {
      expect(() => calc(f, b, { declarations: [{ ...cent('a'), rang }] }, 1, options)).toThrow(/Déclaration « a »/);
      expect(() => calc(f, b, { declarations: [{ ...cent('a'), rang }] }, 1, options)).toThrow(ErreurMoteur);
    }
  });

  it('un numéro « null » (ancienne donnée migrée) vaut « pas de numéro » : jamais refusé, jamais compté comme un numéro', () => {
    const r = calc(f, b, { declarations: [{ ...cent('a'), rang: null }, { ...deux('z'), rang: null }] }, 1);
    expect(retenueId(r)).toBeNull();
    expect(ambigues(r)).toEqual(['a', 'z']);
    expect(prochainRangDeclaration([{ ...cent('a'), rang: null }])).toBe(1);
    // Un numéro « null » n'est pas un numéro 0 : face à une déclaration numérotée au même instant, on ne sait pas laquelle est la dernière.
    const mixte = calc(f, b, { declarations: [cent('a', 3), { ...deux('z'), rang: null }] }, 1);
    expect(retenueId(mixte)).toBeNull();
    expect(ambigues(mixte)).toEqual(['a', 'z']);
  });

  it('une option inconnue est refusée', () => {
    expect(() => calc(f, b, {}, 1, { ordreDesDeclarations: 'au-hasard' as unknown as 'enregistrement' })).toThrow(ErreurMoteur);
  });

  it('les entrées ne sont jamais modifiées (faits gelés) et le résultat ne partage aucun objet modifiable avec elles', () => {
    const declarations = geler([cent('a', 2), deux('z', 1), trois('k')]);
    const faits: FaitsReport = geler({ declarations });
    const r = calc(f, b, faits, 2);
    const historique = rapportDe(r, MOIS(1)).report.historique;
    expect(Object.isFrozen(historique[0]!.declaration)).toBe(false);
    expect(declarations.map((d) => d.id)).toEqual(['a', 'z', 'k']);
  });

  it('une déclaration hors de toute période est toujours conservée et listée, jamais départagée', () => {
    const horsPeriodes = [deux('z', 1), cent('a', 2)].map((d) => ({ ...d, periodeDebut: '2020-01-01' }));
    const r = calc(f, b, { declarations: horsPeriodes }, 1);
    expect(r.declarationsHorsPeriodes.map((d) => d.id).sort()).toEqual(['a', 'z']);
  });
});
