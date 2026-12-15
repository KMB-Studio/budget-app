import { describe, expect, it } from 'vitest';
import type { DeclarationReste, FaitsReport } from '../../../src/engine/index';
import { E } from './aides';
import { declaration } from './aides-report';
import { MOIS, calculerF, confirmer, depense, jeuConfirme, jeuSimple, mois } from './aides-fiabilite';

// LOT 2C-2 — « CERTAIN » ET LE REPORT : F-5, F-6, DÉCLARATION AMBIGUË, REPORT INCONNU (groupe G11). Tests écrits AVANT le code.
// Principes du propriétaire (12 et 13 décembre 2026) : le montant soutenu par les FAITS passe en premier, l'écart est SIGNALÉ, le confirmé reste dans
// l'historique ; un écart ne devient jamais utilisable sans confirmation explicite ; « certain » est FAUX tant qu'un écart, une somme à vérifier ou une
// déclaration ambiguë existe ; la déclaration l'emporte (D-C23) et débloque un report inconnu (R-C4) ; aucun paiement futur n'est considéré réalisé.
// Chiffres de S-231 (déclaré 300,00 pour un calculé de 322,32, ajustement − 22,32), S-257 (dépense oubliée de 400,00) : docs/temps-2c-scenarios.md.

const OPTION = { niveauCertain: true } as const;
const declarationS231 = declaration('d1', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: '2027-02-01T10:00:00Z' });
const avecDeclaration = (...d: DeclarationReste[]): FaitsReport => ({ declarations: d });

describe('G11 — S-231 : une déclaration « il me reste 300,00 € » rend la part SÛRE (D-C22, D-C23 : la déclaration l\'emporte)', () => {
  it('mois 1 non confirmé mais déclaré, mois 2 certain : le total du mois 2 est « 622,32 € », « certain »', () => {
    const { f, b } = jeuConfirme([1, 2], [2]);
    const m2 = mois(calculerF(f, b, avecDeclaration(declarationS231), 2, OPTION), 2);
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', valeur: E('622,32'), niveau: 'certain' });
    expect(m2.report.total).toBe(E('622,32'));
  });

  it('SANS l\'option, la même situation n\'est jamais « certaine » (D-C25) : « probable », même valeur', () => {
    const { f, b } = jeuConfirme([1, 2], [2]);
    const m2 = mois(calculerF(f, b, avecDeclaration(declarationS231), 2), 2);
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ valeur: E('622,32'), niveau: 'probable' });
  });

  it('la valeur de `fiabiliteDetaillee.total` est toujours celle du report (jamais un second calcul qui diverge)', () => {
    const { f, b } = jeuConfirme([1, 2, 3], [1, 2, 3]);
    const res = calculerF(f, b, avecDeclaration(declarationS231), 3, OPTION);
    for (const n of [1, 2, 3]) {
      expect(mois(res, n).fiabiliteDetaillee.total.valeur).toBe(mois(res, n).report.total);
    }
  });
});

describe('G11 — F-6 : l\'écart est signalé et jamais masqué par « certain »', () => {
  it('S-231 (b) : une dépense oubliée de 100,00 € au mois 1 → les faits soutiennent 200,00 €, le mois 2 montre 522,32 €, écart de 100,00 € : le total n\'est PAS « certain »', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const oubli = depense('oubli', '2027-01-20', E('100,00'), 'divers', { modifieeLe: '2027-02-03T08:00:00Z' });
    const res = calculerF(f, { ...b, depenses: [oubli] }, avecDeclaration(declarationS231), 2, OPTION);
    const m2 = mois(res, 2);
    expect(m2.report.total).toBe(E('522,32'));
    // L'écart est celui de la période de la déclaration (mois 1) ; le mois 2 le porte parmi ses écarts ouverts (champ `ecart` : seulement la période elle-même).
    expect(mois(res, 1).report.ecart).toMatchObject({ confirme: E('300,00'), soutenu: E('200,00'), ecart: E('100,00'), sens: 'faits-plus-bas' });
    expect(m2.report.ecartsOuverts).toHaveLength(1);
    expect(m2.report.ecartNonResolu).toBe(true);
    expect(m2.fiabiliteDetaillee.total.valeur).toBe(E('522,32'));
    expect(m2.fiabiliteDetaillee.total.niveau).not.toBe('certain');
  });

  it('S-257 : une dépense oubliée de 400,00 € → le mois 2 montre 222,32 € (le principal suit les faits), écart 400,00 € : jamais « certain », jamais le confirmé gelé (622,32 €)', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const oubli = depense('gros-oubli', '2027-01-20', E('400,00'), 'divers', { modifieeLe: '2027-02-03T08:00:00Z' });
    const res = calculerF(f, { ...b, depenses: [oubli] }, avecDeclaration(declarationS231), 2, OPTION);
    const m2 = mois(res, 2);
    expect(m2.report.principal).toBe(E('222,32'));
    expect(mois(res, 1).report.ecart?.ecart).toBe(E('400,00'));
    expect(m2.report.ecartsOuverts.map((e) => e.ecart)).toEqual([E('400,00')]);
    expect(m2.fiabiliteDetaillee.total.valeur).toBe(E('222,32'));
    expect(m2.fiabiliteDetaillee.total.valeur).not.toBe(E('622,32'));
    expect(m2.fiabiliteDetaillee.total.niveau).not.toBe('certain');
  });

  it('S-258 / F-5 : les faits soutiennent PLUS que le confirmé (déclaré 300,00 pour 322,32) → 22,32 € « à vérifier », total jamais « certain » ; la confirmation EXPLICITE les rend sûrs', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const sansAjustement: FaitsReport = { declarations: [declaration('d1', MOIS(1), E('300,00'), null, { faiteLe: '2027-02-01T10:00:00Z' })] };
    const avant = mois(calculerF(f, b, sansAjustement, 2, OPTION), 2);
    expect(avant.report.aVerifier).toBe(E('22,32'));
    expect(avant.fiabiliteDetaillee.total.niveau).not.toBe('certain');
    const confirmee = mois(calculerF(f, b, { ...sansAjustement, confirmationsEcart: [{ id: 'c1', periodeDebut: MOIS(1) }] }, 2, OPTION), 2);
    expect(confirmee.report.aVerifier).toBe(0);
    expect(confirmee.report.ecartNonResolu).toBe(false);
    expect(confirmee.fiabiliteDetaillee.total).toMatchObject({ valeur: E('644,64'), niveau: 'certain' });
  });

  it('« certain » ne cache pas un écart : la PÉRIODE du mois 2 peut être certaine pendant que son TOTAL ne l\'est pas', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const oubli = depense('oubli', '2027-01-20', E('100,00'), 'divers', { modifieeLe: '2027-02-03T08:00:00Z' });
    const m2 = mois(calculerF(f, { ...b, depenses: [oubli] }, avecDeclaration(declarationS231), 2, OPTION), 2);
    expect(m2.fiabiliteDetaillee.propre.niveau).toBe('certain');
    expect(m2.fiabiliteDetaillee.total.niveau).not.toBe('certain');
  });
});

describe('G11 — une déclaration AMBIGUË (même instant, aucun numéro) n\'est jamais « certaine »', () => {
  const instant = '2027-02-01T10:00:00Z';
  const da = declaration('da', MOIS(1), E('300,00'), -E('22,32'), { faiteLe: instant });
  const db = declaration('db', MOIS(1), E('310,00'), -E('12,32'), { faiteLe: instant });

  it('deux déclarations à égalité : aucune n\'est retenue (aucun ordre inventé), le moteur le dit, le total n\'est pas « certain »', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const res = calculerF(f, b, avecDeclaration(da, db), 2, OPTION);
    const m2 = mois(res, 2);
    expect(mois(res, 1).report.declarationsAmbigues).toEqual(['da', 'db']); // l'ambiguïté vit dans la période des déclarations (mois 1) ; elle reste ouverte au mois 2
    expect(m2.report.ecartNonResolu).toBe(true);
    expect(m2.fiabiliteDetaillee.total.valeur).toBe(E('644,64')); // calculé comme SANS déclaration
    expect(m2.fiabiliteDetaillee.total.niveau).not.toBe('certain');
  });

  it('une nouvelle déclaration (plus récente) lève l\'ambiguïté : le total redevient « certain »', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const dc = declaration('dc', MOIS(1), E('322,32'), E('0,00'), { faiteLe: '2027-02-02T10:00:00Z' });
    const m2 = mois(calculerF(f, b, avecDeclaration(da, db, dc), 2, OPTION), 2);
    expect(m2.report.declarationsAmbigues).toBeUndefined();
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ valeur: E('644,64'), niveau: 'certain' });
  });
});

describe('G11 — report INCONNU : la déclaration le débloque (R-C4) ; jamais zéro', () => {
  const epargneAcompleterAuMois1 = { revenus: 'complete', charges: 'complete', budgets: 'complete', epargne: [{ etat: 'a-completer', depuis: '2020-01-01' }, { etat: 'complete', depuis: MOIS(2) }] } as const;

  it('sans déclaration : mois 1 est une borne « au plus 322,32 € », le mois 2 aussi (« au plus 644,64 € ») : « insuffisant », jamais « certain », jamais zéro', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const m2 = mois(calculerF({ ...f, completude: epargneAcompleterAuMois1 }, b, {}, 2, OPTION), 2);
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ etat: 'au-plus', valeur: E('644,64'), niveau: 'insuffisant' });
  });

  it('avec une déclaration au mois 1 : le report repart du montant déclaré (300,00 €), le total du mois 2 est « 622,32 € », « certain »', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const d = declaration('d1', MOIS(1), E('300,00'), null, { faiteLe: '2027-02-01T10:00:00Z' });
    const m2 = mois(calculerF({ ...f, completude: epargneAcompleterAuMois1 }, b, { declarations: [d] }, 2, OPTION), 2);
    expect(m2.report.entrantInconnu).toBe(false);
    expect(m2.fiabiliteDetaillee.total).toMatchObject({ etat: 'exact', valeur: E('622,32'), niveau: 'certain' });
  });

  it('la déclaration ne rend PAS le mois 1 « certain » à sa place : sa période reste une borne (« au plus »), seul le report en aval repart', () => {
    const { f, b } = jeuConfirme([1, 2]);
    const d = declaration('d1', MOIS(1), E('300,00'), null, { faiteLe: '2027-02-01T10:00:00Z' });
    const m1 = mois(calculerF({ ...f, completude: epargneAcompleterAuMois1 }, b, { declarations: [d] }, 2, OPTION), 1);
    expect(m1.fiabiliteDetaillee.propre.etat).toBe('au-plus');
    expect(m1.fiabiliteDetaillee.propre.niveau).toBe('insuffisant');
  });
});

describe('G11 — D-C29 : un fait daté plus tard ne change PAS le report (comportement du temps 2A conservé) mais n\'est jamais présenté comme réalisé', () => {
  it('une dépense de 30,00 € du 20 janvier, calcul du 15 : le report du mois 1 (reste libre propre) tient compte de la dépense déjà saisie : 292,32 €', () => {
    const { f, b } = jeuSimple();
    const futur = depense('plein', '2027-01-20', E('30,00'), 'divers');
    const m1 = mois(calculerF(f, { ...b, depenses: [futur] }, {}, 1, { aujourdhui: '2027-01-15' }), 1);
    expect(m1.report.propre).toBe(E('292,32'));
    expect(m1.resteLibre).toBe(E('292,32'));
  });

  it('… et la même dépense est listée comme « déjà saisie, datée plus tard » (jamais réalisée), même quand les dépenses sont à jour au 15', () => {
    const { f, b } = jeuSimple();
    const futur = depense('plein', '2027-01-20', E('30,00'), 'divers');
    const confirmation = [confirmer(1, '2027-01-15', '2027-01-15T22:00:00Z')];
    const m1 = mois(calculerF(f, { ...b, depenses: [futur], confirmations: confirmation }, {}, 1, { aujourdhui: '2027-01-15', ...OPTION }), 1);
    expect(m1.fiabiliteDetaillee.depensesAJour).toBe(true);
    expect(m1.fiabiliteDetaillee.trois.faitsDatesPlusTard).toHaveLength(1);
    expect(m1.fiabiliteDetaillee.trois.termes.dejaSaisiDatePlusTard).toBe(-E('30,00'));
    expect(m1.fiabiliteDetaillee.trois.termes.juste).toBe(true);
  });
});
