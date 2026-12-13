import { describe, expect, it } from 'vitest';
import * as moteur from '../../../src/engine/index';
import type { FaitsBudgets, FaitsReport, ResultatReport } from '../../../src/engine/index';
import { depense } from './aides-budgets';
import { controlerTout, declarationRetenue, geler, melangeur, sansHistorique } from './aides-report';
import { entier, jour, melanger, tirerFaitsReport, tirerMonde } from './aides-report-tirages';

// Depuis l'activation par défaut de l'ordre d'enregistrement (13 décembre 2026), ces tirages au hasard demandent EXPLICITEMENT l'ancien départage des
// déclarations au même instant (le plus grand identifiant l'emporte) : leur modèle de référence (`aides-report.ts`) est écrit pour ce départage, et les
// corps des tests sont inchangés. L'ordre d'enregistrement a ses propres tirages (`report-ordre-declarations-proprietes.test.ts`).
const ANCIEN_DEPARTAGE = { ordreDesDeclarations: 'identifiant' } as const;
const ajouterReport = (resultat: moteur.ResultatBudgets, faits: FaitsReport = {}): ResultatReport => moteur.ajouterReport(resultat, faits, ANCIEN_DEPARTAGE);
const calculerBilansAvecReport = (
  f: moteur.FaitsMoteur,
  b: FaitsBudgets,
  r: FaitsReport,
  options: moteur.OptionsCalcul,
): ResultatReport => moteur.calculerBilansAvecReport(f, b, r, options, ANCIEN_DEPARTAGE);

// LOT 2C-1 — PREUVES SUR DES TIRAGES AU HASARD (graine fixe ; `KOMBIEN_CAS_ALEATOIRES` change le nombre de chaînes, un million lors de la vérification
// finale). Tests écrits AVANT le code. Un « monde » = des faits des temps 2A et 2B tirés au hasard (dépenses oubliées, déplacements, mois partiels) ;
// sur chaque monde, 20 chaînes de faits de report (déclarations, ajustements figés, doublons, annulations, « ne pas reporter », confirmations).
// Les chiffres attendus viennent d'un modèle de référence écrit autrement (quatre sommes) dans `aides-report.ts`, jamais du moteur du report.
// Propriétés : P-1 (continuité), P-3 (ordre), P-4 (recalcul idempotent), P-5 (jamais de déficit masqué), P-9 (entrées intactes), P-18, P-19,
// P-20 (conservation visible), P-21 (annuler = ne jamais avoir saisi), P-22 (une correction ne change aucune période antérieure), P-24.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const CHAINES_PAR_MONDE = 20;
const MONDES = Math.max(1, Math.ceil(NOMBRE / CHAINES_PAR_MONDE));
const DELAI = Math.max(300_000, NOMBRE * 25);

/** P-18 et P-19 : formules qui ne lisent que les montants du résultat et les faits (jamais le modèle de référence). */
function verifierP18P19(resultat: ResultatReport, r: FaitsReport): string[] {
  const problemes: string[] = [];
  for (let i = 1; i < resultat.periodes.length; i++) {
    const bilan = resultat.periodes[i]!;
    const precedent = resultat.periodes[i - 1]!;
    const rep = bilan.report;
    const avant = precedent.report;
    if (!rep.connu || !avant.connu || rep.principal === null || avant.principal === null || rep.nonConfirme === null || avant.nonConfirme === null) {
      continue;
    }
    const nom = `période ${bilan.periode.debut}`;
    const ajust = rep.ajustements.reduce((t, a) => t + a.montant, 0);
    if (declarationRetenue(r.declarations ?? [], bilan.periode.debut) === undefined && rep.principal > (rep.propre ?? 0) + avant.principal + ajust) {
      problemes.push(`${nom} : P-18, un déficit a disparu du principal (principal ${rep.principal} > propre ${String(rep.propre)} + principal précédent ${avant.principal} + ajustements ${ajust})`);
    }
    if (declarationRetenue(r.declarations ?? [], bilan.periode.debut) !== undefined || declarationRetenue(r.declarations ?? [], precedent.periode.debut) !== undefined) {
      // Une déclaration (de cette période ou de la précédente) a tout remplacé : plus rien n'est non confirmé AVANT cette période.
      if (rep.nonConfirme !== 0) {
        problemes.push(`${nom} : P-19, une déclaration a tout remplacé, le non confirmé devrait être 0`);
      }
    } else {
      const attendu = avant.nonConfirme + Math.max(avant.propre ?? 0, 0);
      if (rep.nonConfirme !== attendu) {
        problemes.push(`${nom} : P-19, le non confirmé est ${rep.nonConfirme} au lieu de ${attendu} (il ne baisse jamais sans confirmation)`);
      }
    }
  }
  return problemes;
}

describe('2C-1 — tirages au hasard : le report suit le modèle de référence et tous les contrôles tiennent (P-1, P-5, P-18, P-19, P-20, P-24)', () => {
  it(
    `${NOMBRE} chaînes (${MONDES} mondes × ${CHAINES_PAR_MONDE}) : modèle de référence, invariants, P-18, P-19, ordre (P-3), annulations (P-21), préfixes (P-22), entrées gelées (P-9), recalcul identique (P-4)`,
    () => {
      const h = melangeur(20_271_212);
      let chaines = 0;
      let avecDeclarationRetenue = 0;
      let avecSommeAVerifier = 0;
      let avecEcart = 0;
      let avecDeficit = 0;
      let avecInconnu = 0;
      let avecHorsPeriodes = 0;
      for (let numero = 0; numero < MONDES; numero++) {
        const monde = tirerMonde(h, numero);
        geler(monde.budgets);
        for (let k = 0; k < CHAINES_PAR_MONDE; k++) {
          const r = tirerFaitsReport(h, monde.debuts, `m${numero}-${k}-`);
          const resultat = ajouterReport(monde.budgets, r);
          chaines++;
          const problemes = [
            ...controlerTout(monde.f, monde.b, r, resultat, monde.options, { sansReport: monde.budgets, comparer2A2B: k === 0 }),
            ...verifierP18P19(resultat, r),
          ];
          if (problemes.length > 0) {
            throw new Error(`monde ${numero}, chaîne ${k} : ${problemes.slice(0, 5).join(' | ')}\nfaits : ${JSON.stringify(r)}`);
          }
          avecDeclarationRetenue += resultat.periodes.some((p) => p.report.declaration !== null) ? 1 : 0;
          avecSommeAVerifier += resultat.periodes.some((p) => (p.report.aVerifier ?? 0) > 0) ? 1 : 0;
          avecEcart += resultat.periodes.some((p) => p.report.ecart !== null) ? 1 : 0;
          avecDeficit += resultat.periodes.some((p) => p.report.sortant.some((x) => x.statut === 'deficit')) ? 1 : 0;
          avecInconnu += resultat.periodes.some((p) => !p.report.connu) ? 1 : 0;
          avecHorsPeriodes += resultat.declarationsHorsPeriodes.length > 0 ? 1 : 0;

          // P-3 : un autre ordre des faits donne exactement le même résultat.
          if (k % 4 === 0) {
            const melange: FaitsReport = {
              declarations: melanger(h, r.declarations ?? []),
              traitementsDeficit: melanger(h, r.traitementsDeficit ?? []),
              confirmationsEcart: melanger(h, r.confirmationsEcart ?? []),
            };
            expect(ajouterReport(monde.budgets, melange)).toEqual(resultat);
          }
          // P-21 : une déclaration, un traitement ou une confirmation ANNULÉS n'ont jamais existé (sauf dans l'historique).
          if (k % 5 === 0) {
            const sansAnnulees: FaitsReport = {
              declarations: (r.declarations ?? []).filter((d) => d.annulee !== true),
              traitementsDeficit: (r.traitementsDeficit ?? []).filter((x) => x.annule !== true),
              confirmationsEcart: (r.confirmationsEcart ?? []).filter((c) => c.annulee !== true),
            };
            expect(sansHistorique(ajouterReport(monde.budgets, sansAnnulees))).toEqual(sansHistorique(resultat));
          }
          // P-22 : une période n'est jamais changée par ce qui se passe APRÈS elle (le calcul des premières périodes seules donne les mêmes rapports).
          if (k % 6 === 0 && monde.budgets.periodes.length > 2) {
            const coupe = entier(h, 1, monde.budgets.periodes.length - 1);
            const court = ajouterReport({ ...monde.budgets, periodes: monde.budgets.periodes.slice(0, coupe) }, r);
            expect(court.periodes.map((p) => p.report)).toEqual(resultat.periodes.slice(0, coupe).map((p) => p.report));
          }
          // P-9 : des faits gelés ne sont pas modifiés ; P-4 : recalculer donne la même chose.
          if (k % 7 === 0) {
            const gele = geler(JSON.parse(JSON.stringify(r)) as FaitsReport);
            expect(ajouterReport(monde.budgets, gele)).toEqual(resultat);
            expect(JSON.stringify(gele)).toBe(JSON.stringify(r));
          }
        }
      }
      // Le tirage exerce vraiment tout ce qu'on veut vérifier (sinon la preuve ne prouverait rien).
      const part = (n: number): number => Math.ceil(chaines * n);
      expect(avecDeclarationRetenue).toBeGreaterThan(part(0.1));
      expect(avecSommeAVerifier).toBeGreaterThan(part(0.02));
      expect(avecEcart).toBeGreaterThan(part(0.05));
      expect(avecDeficit).toBeGreaterThan(part(0.1));
      expect(avecInconnu).toBeGreaterThan(part(0.05));
      expect(avecHorsPeriodes).toBeGreaterThan(Math.floor(chaines * 0.01));
    },
    DELAI,
  );
});

describe('2C-1 — tirages au hasard de bout en bout : la fonction publique = le moteur des budgets + le report ; une correction ne change aucune période antérieure (P-22)', () => {
  const COMPLETS = Math.min(MONDES, 150);

  it(`${COMPLETS} mondes calculés de bout en bout, comparés au calcul en deux temps, avec tous les contrôles`, () => {
    const h = melangeur(1_212_2027);
    for (let numero = 0; numero < COMPLETS; numero++) {
      const monde = tirerMonde(h, numero);
      const r = tirerFaitsReport(h, monde.debuts, `e${numero}-`);
      const direct = calculerBilansAvecReport(monde.f, monde.b, r, monde.options);
      expect(direct).toEqual(ajouterReport(monde.budgets, r));
      expect(controlerTout(monde.f, monde.b, r, direct, monde.options, { sansReport: monde.budgets })).toEqual([]);
    }
  }, DELAI);

  it(`${COMPLETS} corrections rétroactives (une dépense oubliée à la période k) : aucune période antérieure à k ne change, et on retrouve le monde d'avant en la retirant (P-22, S-96)`, () => {
    const h = melangeur(2_027_121);
    for (let numero = 0; numero < COMPLETS; numero++) {
      const monde = tirerMonde(h, numero);
      const r = tirerFaitsReport(h, monde.debuts, `k${numero}-`);
      const avant = calculerBilansAvecReport(monde.f, monde.b, r, monde.options);
      const k = entier(h, 1, monde.debuts.length);
      const debut = monde.debuts[k - 1]!;
      const oubli = depense(`oubli-${numero}`, `${debut.slice(0, 8)}${jour(entier(h, 2, 26))}`, entier(h, 1_000, 60_000), 'divers');
      const bApres: FaitsBudgets = { ...monde.b, depenses: [...(monde.b.depenses ?? []), oubli] };
      const apres = calculerBilansAvecReport(monde.f, bApres, r, monde.options);
      expect(controlerTout(monde.f, bApres, r, apres, monde.options)).toEqual([]);
      expect(apres.periodes.slice(0, k - 1).map((p) => p.report)).toEqual(avant.periodes.slice(0, k - 1).map((p) => p.report));
      const retiree = calculerBilansAvecReport(monde.f, { ...monde.b, depenses: [...(monde.b.depenses ?? []), { ...oubli, supprimee: true }] }, r, monde.options);
      expect(retiree).toEqual(avant);
    }
  }, DELAI);
});

describe('2C-1 — le total d\'une chaîne se retrouve : rien n\'est perdu ni créé du premier au dernier mois (P-1, P-14)', () => {
  it('sans aucune déclaration ni traitement, le total du dernier mois est exactement la somme des restes libres propres (jamais confirmé, jamais perdu)', () => {
    const h = melangeur(14);
    for (let numero = 0; numero < 300; numero++) {
      const monde = tirerMonde(h, numero);
      const resultat = ajouterReport(monde.budgets, {});
      const inconnus = resultat.periodes.some((p) => p.resteLibre === null);
      if (inconnus) {
        continue;
      }
      const somme = resultat.periodes.reduce((t, p) => t + (p.resteLibre ?? 0), 0);
      expect(resultat.periodes.at(-1)?.report.total).toBe(somme);
    }
  }, DELAI);
});
