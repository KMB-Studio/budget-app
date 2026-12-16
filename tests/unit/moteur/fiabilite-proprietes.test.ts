import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { calculerBilansAvecReport } from '../../../src/engine/index';
import { calculerF } from './aides-fiabilite';
import { type CasTire, etatArgentAttendu, reference, tirerCas, tirerCasMilieu, verifierFiabilite, verifierTroisMontants } from './aides-fiabilite-tirages';
import { FIN, geler, melangeur } from './aides-report';
import { choisir } from './aides-report-tirages';

// LOT 2C-2 — PREUVES SUR DES TIRAGES AU HASARD (groupe G9). Graine fixe ; `KOMBIEN_CAS_ALEATOIRES` change le nombre de cas (un million lors de la
// vérification finale). Tests écrits AVANT le code.
//   P-6   Aucune borne « au plus / au moins » sans ses conditions sur TOUTE la chaîne, aucun « certain » faux : un monde VRAI (ce qui est réellement arrivé)
//         est comparé à un monde OBSERVÉ (montants inconnus ou estimés, listes incomplètes déclarées comme telles, dépenses non saisies). Le moteur ne voit
//         que le monde observé ; une borne ou un « certain » qu'il annonce doit être vrai dans le monde vrai. L'état attendu est écrit indépendamment.
//   P-7   La chaîne des trois montants (argent restant + à venir + faits datés plus tard = reste prévisionnel ; − budgets restants = reste libre) est
//         exacte au centime, avec un calcul de référence écrit autrement.
//   P-8   Sans l'option, tout ce que le moteur donne est IDENTIQUE au calcul sans ce lot (D-C25) ; les entrées ne sont jamais modifiées ; le calcul est
//         répétable.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);

const sansFiabilite = (valeur: unknown): unknown => JSON.parse(JSON.stringify(valeur, (cle, v: unknown) => (cle === 'fiabiliteDetaillee' ? undefined : v))) as unknown;

describe('G9 — P-6 : une borne ou un « certain » annoncé est VRAI dans le monde vrai', () => {
  it.each([false, true])(`${NOMBRE} situations au hasard (option niveauCertain = %s) : états, valeurs, bornes et niveaux`, (niveauCertain) => {
    const h = melangeur(niveauCertain ? 20271215 : 20271214);
    const problemes: string[] = [];
    const vus = { exact: 0, auPlus: 0, auMoins: 0, partiel: 0, certainPeriode: 0, certainTotal: 0, plusieursMois: 0 };
    for (let i = 0; i < NOMBRE; i++) {
      const cas = tirerCas(h, i, { niveauCertain });
      const resultat = calculerF(cas.f, cas.b, {}, cas.mois, { niveauCertain });
      const trouves = verifierFiabilite(cas, resultat);
      if (trouves.length > 0 && problemes.length < 10) {
        problemes.push(`cas ${i} : ${trouves.slice(0, 3).join(' | ')}`);
      }
      const dernier = resultat.periodes[cas.mois - 1];
      if (dernier !== undefined) {
        const e = dernier.fiabiliteDetaillee.total.etat;
        vus.exact += e === 'exact' ? 1 : 0;
        vus.auPlus += e === 'au-plus' ? 1 : 0;
        vus.auMoins += e === 'au-moins' ? 1 : 0;
        vus.partiel += e === 'partiel' ? 1 : 0;
        vus.certainPeriode += dernier.fiabiliteDetaillee.propre.niveau === 'certain' ? 1 : 0;
        vus.certainTotal += dernier.fiabiliteDetaillee.total.niveau === 'certain' ? 1 : 0;
        vus.plusieursMois += cas.mois > 1 ? 1 : 0;
      }
    }
    expect(problemes).toEqual([]);
    // Le tirage doit VRAIMENT rencontrer chaque situation (sinon la preuve ne prouverait rien).
    const minimum = Math.max(1, Math.floor(NOMBRE / 100));
    expect(vus.exact).toBeGreaterThan(minimum);
    expect(vus.auPlus).toBeGreaterThan(minimum);
    expect(vus.auMoins).toBeGreaterThan(minimum);
    expect(vus.partiel).toBeGreaterThan(minimum);
    expect(vus.plusieursMois).toBeGreaterThan(minimum);
    if (niveauCertain) {
      expect(vus.certainPeriode).toBeGreaterThan(minimum);
      expect(vus.certainTotal).toBeGreaterThan(minimum);
    } else {
      expect(vus.certainPeriode + vus.certainTotal).toBe(0);
    }
  }, DELAI);
});

// ───────────────────────────── P-7 : la chaîne des trois montants, avec un calcul de référence écrit autrement ─────────────────────────────

describe('G9 — P-7 : la chaîne des trois montants est exacte au centime (calcul de référence écrit autrement)', () => {
  it(`${NOMBRE} situations en milieu de mois, avec des faits saisis datés AVANT et APRÈS la date du calcul`, () => {
    const h = melangeur(20271216);
    const problemes: string[] = [];
    const vus = { exact: 0, auPlus: 0, auMoins: 0, partiel: 0, avecFaitFutur: 0 };
    for (let i = 0; i < NOMBRE; i++) {
      const cas = tirerCasMilieu(h);
      const p = calculerF(cas.f, cas.b, {}, 1, { aujourdhui: cas.aujourdhui }).periodes[0]!;
      const erreurs = verifierTroisMontants(cas, p);
      const etatA = etatArgentAttendu(cas);
      vus.exact += etatA === 'exact' ? 1 : 0;
      vus.auPlus += etatA === 'au-plus' ? 1 : 0;
      vus.auMoins += etatA === 'au-moins' ? 1 : 0;
      vus.partiel += etatA === 'partiel' ? 1 : 0;
      vus.avecFaitFutur += reference(cas).futurs > 0 ? 1 : 0;
      if (erreurs.length > 0 && problemes.length < 10) {
        problemes.push(`cas ${i} (calcul le ${cas.aujourdhui}) : ${erreurs.slice(0, 3).join(' | ')}`);
      }
    }
    expect(problemes).toEqual([]);
    const minimum = Math.max(1, Math.floor(NOMBRE / 100));
    expect(vus.exact).toBeGreaterThan(minimum);
    expect(vus.auPlus).toBeGreaterThan(minimum);
    expect(vus.auMoins).toBeGreaterThan(minimum);
    expect(vus.partiel).toBeGreaterThan(minimum);
    expect(vus.avecFaitFutur).toBeGreaterThan(minimum);
  }, DELAI);
});

// ───────────────────────────── P-8 : l'option désactivée ne change RIEN ; entrées intactes ; calcul répétable ─────────────────────────────

describe('G9 — P-8 : sans l\'option, rien de ce que le moteur donnait ne change ; les entrées ne sont jamais écrites ; le calcul est répétable', () => {
  it(`${Math.max(200, Math.floor(NOMBRE / 4))} situations : résultat identique au calcul sans ce lot (hors le seul champ « fiabiliteDetaillee »)`, () => {
    const h = melangeur(20271217);
    const n = Math.max(200, Math.floor(NOMBRE / 4));
    const problemes: string[] = [];
    for (let i = 0; i < n; i++) {
      const cas: CasTire = tirerCas(h, i);
      const aujourdhui = FIN(cas.mois);
      const avant = calculerBilansAvecReport(cas.f, cas.b, {}, { jusquau: aujourdhui, aujourdhui });
      const apres = calculerF(cas.f, cas.b, {}, cas.mois, { aujourdhui });
      if (!isDeepStrictEqual(sansFiabilite(apres), JSON.parse(JSON.stringify(avant)))) {
        problemes.push(`cas ${i} : le résultat sans option diffère du calcul sans ce lot`);
      }
    }
    expect(problemes.slice(0, 5)).toEqual([]);
  }, DELAI);

  it('les entrées gelées ne sont jamais écrites (le moteur ne modifie ni les faits ni les options) et deux calculs identiques donnent deux résultats identiques', () => {
    const h = melangeur(20271218);
    for (let i = 0; i < Math.max(100, Math.floor(NOMBRE / 20)); i++) {
      const cas = tirerCas(h, i, { niveauCertain: choisir(h, [false, true]) });
      geler(cas.f);
      geler(cas.b);
      const un = calculerF(cas.f, cas.b, {}, cas.mois, { niveauCertain: cas.niveauCertain });
      const deux = calculerF(cas.f, cas.b, {}, cas.mois, { niveauCertain: cas.niveauCertain });
      expect(JSON.stringify(un)).toBe(JSON.stringify(deux));
    }
  }, DELAI);
});
