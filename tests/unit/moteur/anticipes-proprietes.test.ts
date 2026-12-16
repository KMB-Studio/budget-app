import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { calculerF } from './aides-fiabilite';
import { type CasAnticipe, confirmerPartout, referenceAnticipee, tirerCasAnticipe, verifierAnticipes } from './aides-anticipes-tirages';
import { geler, melangeur } from './aides-report';
import { choisir } from './aides-report-tirages';

// CORRECTION D-C29 — PREUVES SUR DES TIRAGES AU HASARD. Graine fixe ; `KOMBIEN_CAS_ALEATOIRES` change le nombre de cas (un million lors de la vérification
// finale). Tests écrits AVANT le code. Le monde est « en milieu de mois » ; une partie des faits est déclarée « payée par anticipation » avec des confirmations de
// toutes sortes (aucune, valide, trop tôt, après le calcul, périmée). Le calcul de référence est écrit autrement que le moteur (`aides-anticipes-tirages.ts`).
//   P-9   Pour chaque situation : l'argent restant (état, valeur, jamais de valeur pour un calcul partiel), la liste des faits à confirmer (chacun avec sa raison),
//         le terme « déjà saisi à confirmer », la chaîne des trois montants au centime, l'avertissement A9, la condition de « certain » : tout est conforme.
//   P-10  Une confirmation EFFECTIVE (faite le jour du paiement) donne EXACTEMENT le résultat de l'ancien moteur, sans marqueur : rien n'est perdu ni changé.
//   P-11  Le reste libre, le reste prévisionnel, le report, le déficit et les fiabilités propre et totale ne bougent pas (sans l'option) ; avec l'option, seule la
//         RÉPARTITION principal / non confirmé peut changer, jamais un montant.
//   P-12  Les entrées ne sont jamais écrites, le calcul est répétable.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);

const json = (valeur: unknown): unknown => JSON.parse(JSON.stringify(valeur)) as unknown;
const sansFiabilite = (valeur: unknown): unknown => JSON.parse(JSON.stringify(valeur, (cle, v: unknown) => (cle === 'fiabiliteDetaillee' ? undefined : v))) as unknown;

const calculer = (cas: CasAnticipe, f = cas.f, b = cas.b, niveauCertain = false) =>
  calculerF(f, b, {}, 1, { aujourdhui: cas.base.aujourdhui, niveauCertain });

describe('D-C29 — P-9 : chaque situation tirée est conforme à la référence écrite autrement', () => {
  it.each([false, true])(`${NOMBRE} situations au hasard (option niveauCertain = %s) : états, valeurs, faits à confirmer, chaîne, A9, « certain »`, (niveauCertain) => {
    const h = melangeur(niveauCertain ? 20271231 : 20271230);
    const problemes: string[] = [];
    const vus = {
      avecAConfirmer: 0,
      sansAConfirmer: 0,
      raisons: { 'non-confirme': 0, 'confirmation-avant-la-date': 0, 'confirmation-apres-le-calcul': 0, 'modifie-depuis-la-confirmation': 0 },
      exact: 0,
      auPlus: 0,
      auMoins: 0,
      partiel: 0,
      prevusMarques: 0,
      effectives: 0,
      toutPayeAvecAConfirmer: 0,
      toutPayeSansAConfirmer: 0,
    };
    for (let i = 0; i < NOMBRE; i++) {
      const cas = tirerCasAnticipe(h);
      const p = calculer(cas, cas.f, cas.b, niveauCertain).periodes[0]!;
      const trouves = verifierAnticipes(cas, p);
      if (trouves.length > 0 && problemes.length < 10) {
        problemes.push(`cas ${i} (calcul le ${cas.base.aujourdhui}) : ${trouves.slice(0, 3).join(' | ')}`);
      }
      const attendu = referenceAnticipee(cas);
      vus.avecAConfirmer += attendu.aConfirmer.length > 0 ? 1 : 0;
      vus.sansAConfirmer += attendu.aConfirmer.length === 0 ? 1 : 0;
      for (const x of attendu.aConfirmer) {
        vus.raisons[x.raison] += 1;
      }
      vus.exact += attendu.etat === 'exact' ? 1 : 0;
      vus.auPlus += attendu.etat === 'au-plus' ? 1 : 0;
      vus.auMoins += attendu.etat === 'au-moins' ? 1 : 0;
      vus.partiel += attendu.etat === 'partiel' ? 1 : 0;
      const toutPaye = cas.base.lignes.every((l) => l.jourReel !== null && l.jourReel <= cas.base.jourDuCalcul) && cas.base.rentrees.every((r) => r.jour <= cas.base.jourDuCalcul);
      vus.toutPayeAvecAConfirmer += toutPaye && attendu.aConfirmer.length > 0 ? 1 : 0;
      vus.toutPayeSansAConfirmer += toutPaye && attendu.aConfirmer.length === 0 ? 1 : 0;
      vus.prevusMarques += cas.faits.some((x) => x.marqueur !== null && x.jour > cas.base.jourDuCalcul) ? 1 : 0;
      vus.effectives += cas.faits.some((x) => x.marqueur !== null && x.jour <= cas.base.jourDuCalcul && !attendu.aConfirmer.some((y) => y.id === x.id)) ? 1 : 0;
    }
    expect(problemes).toEqual([]);
    // Le tirage doit VRAIMENT rencontrer chaque situation (sinon la preuve ne prouverait rien).
    const minimum = Math.max(1, Math.floor(NOMBRE / 100));
    expect(vus.avecAConfirmer).toBeGreaterThan(minimum);
    expect(vus.sansAConfirmer).toBeGreaterThan(minimum);
    for (const raison of Object.values(vus.raisons)) {
      expect(raison).toBeGreaterThan(minimum);
    }
    expect(vus.exact).toBeGreaterThan(minimum);
    expect(vus.auPlus).toBeGreaterThan(minimum);
    expect(vus.auMoins).toBeGreaterThan(minimum);
    expect(vus.partiel).toBeGreaterThan(minimum);
    expect(vus.prevusMarques).toBeGreaterThan(minimum);
    expect(vus.effectives).toBeGreaterThan(minimum);
    expect(vus.toutPayeAvecAConfirmer).toBeGreaterThan(Math.max(1, Math.floor(minimum / 5)));
    expect(vus.toutPayeSansAConfirmer).toBeGreaterThan(Math.max(1, Math.floor(minimum / 5)));
  }, DELAI);
});

describe('D-C29 — P-10 : une confirmation effective (ou aucun marqueur) donne EXACTEMENT le résultat de l\'ancien moteur', () => {
  it(`${Math.max(200, Math.floor(NOMBRE / 4))} situations : tous les marqueurs remplacés par une confirmation faite le jour du paiement → résultat identique au monde SANS marqueur`, () => {
    const h = melangeur(20271232);
    const n = Math.max(200, Math.floor(NOMBRE / 4));
    const problemes: string[] = [];
    for (let i = 0; i < n; i++) {
      const cas = tirerCasAnticipe(h);
      const niveauCertain = choisir(h, [false, true]);
      const { f, b } = confirmerPartout(cas);
      const avec = calculer(cas, f, b, niveauCertain);
      const sans = calculer(cas, cas.base.f, cas.base.b, niveauCertain);
      if (!isDeepStrictEqual(json(avec), json(sans))) {
        problemes.push(`cas ${i} : une confirmation effective ne donne pas le résultat sans marqueur`);
      }
    }
    expect(problemes.slice(0, 5)).toEqual([]);
  }, DELAI);

  it('un monde sans AUCUN marqueur : aucun champ nouveau (aucune clé « faitsAConfirmer », aucun terme, aucun A9)', () => {
    const h = melangeur(20271233);
    for (let i = 0; i < Math.max(100, Math.floor(NOMBRE / 20)); i++) {
      const cas = tirerCasAnticipe(h);
      const p = calculer(cas, cas.base.f, cas.base.b).periodes[0]!;
      expect('faitsAConfirmer' in p.fiabiliteDetaillee.trois).toBe(false);
      expect('dejaSaisiAConfirmer' in p.fiabiliteDetaillee.trois.termes).toBe(false);
      expect(p.fiabiliteDetaillee.avertissements.some((w) => w.code === ('A9' as string))).toBe(false);
    }
  }, DELAI);
});

describe('D-C29 — P-11 : rien d\'autre ne change (reste libre, reste prévisionnel, report, déficit)', () => {
  it(`${Math.max(200, Math.floor(NOMBRE / 4))} situations : sans l'option, résultat identique hors des champs de ce lot ; la fiabilité du reste libre est la même`, () => {
    const h = melangeur(20271234);
    const n = Math.max(200, Math.floor(NOMBRE / 4));
    const problemes: string[] = [];
    for (let i = 0; i < n; i++) {
      const cas = tirerCasAnticipe(h);
      const avec = calculer(cas);
      const sans = calculer(cas, cas.base.f, cas.base.b);
      if (!isDeepStrictEqual(sansFiabilite(avec), sansFiabilite(sans))) {
        problemes.push(`cas ${i} : un montant des temps 2A, 2B ou 2C-1 a changé`);
      }
      const a = avec.periodes[0]!.fiabiliteDetaillee;
      const s = sans.periodes[0]!.fiabiliteDetaillee;
      if (!isDeepStrictEqual(json(a.propre), json(s.propre)) || !isDeepStrictEqual(json(a.total), json(s.total))) {
        problemes.push(`cas ${i} : la fiabilité du reste libre a changé`);
      }
      if (a.trois.restePrevisionnel.valeur !== s.trois.restePrevisionnel.valeur || a.trois.resteLibre.valeur !== s.trois.resteLibre.valeur) {
        problemes.push(`cas ${i} : le reste prévisionnel ou le reste libre a changé`);
      }
    }
    expect(problemes.slice(0, 5)).toEqual([]);
  }, DELAI);

  it(`${Math.max(200, Math.floor(NOMBRE / 4))} situations AVEC l'option : les montants ne bougent pas ; seule la répartition principal / non confirmé peut changer`, () => {
    const h = melangeur(20271235);
    const n = Math.max(200, Math.floor(NOMBRE / 4));
    const problemes: string[] = [];
    for (let i = 0; i < n; i++) {
      const cas = tirerCasAnticipe(h);
      const avec = calculer(cas, cas.f, cas.b, true).periodes[0]!;
      const sans = calculer(cas, cas.base.f, cas.base.b, true).periodes[0]!;
      const { report: reportAvec, fiabiliteDetaillee: _a, ...resteAvec } = avec;
      const { report: reportSans, fiabiliteDetaillee: _s, ...resteSans } = sans;
      if (!isDeepStrictEqual(json(resteAvec), json(resteSans)) || reportAvec.total !== reportSans.total || reportAvec.propre !== reportSans.propre) {
        problemes.push(`cas ${i} : un montant a changé avec l'option`);
      }
    }
    expect(problemes.slice(0, 5)).toEqual([]);
  }, DELAI);
});

describe('D-C29 — P-12 : les entrées ne sont jamais écrites ; le calcul est répétable', () => {
  it('les faits (marqueurs compris) gelés ne sont jamais écrits, et deux calculs identiques donnent deux résultats identiques', () => {
    const h = melangeur(20271236);
    for (let i = 0; i < Math.max(100, Math.floor(NOMBRE / 20)); i++) {
      const cas = tirerCasAnticipe(h);
      geler(cas.f);
      geler(cas.b);
      const niveauCertain = choisir(h, [false, true]);
      const un = calculer(cas, cas.f, cas.b, niveauCertain);
      const deux = calculer(cas, cas.f, cas.b, niveauCertain);
      expect(JSON.stringify(un)).toBe(JSON.stringify(deux));
    }
  }, DELAI);
});
