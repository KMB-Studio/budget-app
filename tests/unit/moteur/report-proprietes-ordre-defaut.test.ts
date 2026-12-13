import { describe, expect, it } from 'vitest';
import { ajouterReport, calculerBilansAvecReport, type FaitsBudgets, type FaitsReport, type ResultatReport } from '../../../src/engine/index';
import { depense } from './aides-budgets';
import { controlerTout, declarationRetenue, departagerReference, geler, melangeur, sansHistorique } from './aides-report';
import { entier, jour, melanger, tirerFaitsReport, tirerMonde } from './aides-report-tirages';

// VÉRIFICATION DEMANDÉE PAR LE PROPRIÉTAIRE (13 décembre 2026, 15 h 10 UTC) : « vérification des propriétés financières avec la correction activée par
// défaut ». Ce fichier est NOUVEAU : aucun test existant n'est touché. Il refait, SANS AUCUNE OPTION (donc avec l'ordre d'enregistrement par défaut),
// les mêmes preuves au hasard que `report-proprietes.test.ts` (qui, lui, demande l'ancien départage) : continuité, ordre des faits (P-3), recalcul
// identique (P-4), jamais de déficit masqué (P-5, P-18), conservation (P-19, P-20), annulation = jamais saisi (P-21), une correction ne change aucune
// période antérieure (P-22), entrées intactes (P-9), total d'une chaîne retrouvé (P-1, P-14).
// Les chiffres attendus viennent du modèle de référence de `aides-report.ts` (quatre sommes), dont le départage des déclarations est écrit à part du
// moteur (`departagerReference`). Les faits tirés portent, selon les chaînes, aucun numéro d'enregistrement (anciennes données), tous les numéros, ou
// une partie seulement : les égalités d'instant sont fréquentes (peu d'instants possibles), donc les ambiguïtés sont exercées.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const CHAINES_PAR_MONDE = 20;
const MONDES = Math.max(1, Math.ceil(NOMBRE / CHAINES_PAR_MONDE));
const DELAI = Math.max(300_000, NOMBRE * 25);
const DEPARTAGE = 'enregistrement' as const;

/** Donne ou non un numéro d'enregistrement unique aux déclarations d'une chaîne (anciennes données sans numéro, tous numérotés, ou une partie). */
function numeroter(h: () => number, r: FaitsReport): FaitsReport {
  const declarations = r.declarations ?? [];
  const tirage = h();
  if (tirage < 0.35 || declarations.length === 0) {
    return r;
  }
  const numeros = melanger(
    h,
    declarations.map((_, i) => i + 1),
  );
  const tous = tirage < 0.8;
  return { ...r, declarations: declarations.map((d, i) => (tous || h() < 0.5 ? { ...d, rang: numeros[i]! } : d)) };
}

/** P-18 et P-19 : formules qui ne lisent que les montants du résultat et les faits (jamais le modèle de référence du report), avec le départage de référence. */
function verifierP18P19(resultat: ResultatReport, r: FaitsReport): string[] {
  const problemes: string[] = [];
  const retenue = (debut: string): boolean => declarationRetenue(r.declarations ?? [], debut, DEPARTAGE) !== undefined;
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
    if (!retenue(bilan.periode.debut) && rep.principal > (rep.propre ?? 0) + avant.principal + ajust) {
      problemes.push(`${nom} : P-18, un déficit a disparu du principal (principal ${rep.principal} > propre ${String(rep.propre)} + principal précédent ${avant.principal} + ajustements ${ajust})`);
    }
    if (retenue(bilan.periode.debut) || retenue(precedent.periode.debut)) {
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

describe('Ordre d\'enregistrement PAR DÉFAUT — tirages au hasard : le report suit le modèle de référence et tous les contrôles tiennent', () => {
  it(
    `${NOMBRE} chaînes (${MONDES} mondes × ${CHAINES_PAR_MONDE}), SANS option : modèle de référence, invariants, P-18, P-19, ordre (P-3), annulations (P-21), préfixes (P-22), entrées gelées (P-9), recalcul identique (P-4), ambiguïtés dites exactement`,
    () => {
      const h = melangeur(20_271_213);
      let chaines = 0;
      let avecAmbiguite = 0;
      let avecDecisionParNumero = 0;
      let avecAncienneDonnee = 0;
      let avecDeclarationRetenue = 0;
      let avecEcart = 0;
      let avecDeficit = 0;
      for (let numero = 0; numero < MONDES; numero++) {
        const monde = tirerMonde(h, numero);
        geler(monde.budgets);
        for (let k = 0; k < CHAINES_PAR_MONDE; k++) {
          const r = numeroter(h, tirerFaitsReport(h, monde.debuts, `o${numero}-${k}-`));
          const resultat = ajouterReport(monde.budgets, r); // AUCUNE option : le comportement par défaut du moteur
          chaines++;
          const problemes = [
            ...controlerTout(monde.f, monde.b, r, resultat, monde.options, { sansReport: monde.budgets, comparer2A2B: k === 0, departage: DEPARTAGE }),
            ...verifierP18P19(resultat, r),
          ];
          // Les ambiguïtés sont dites exactement là où le modèle de référence les voit, et nulle part ailleurs ; une ambiguïté n'est jamais « retenue ».
          for (const bilan of resultat.periodes) {
            const voulu = bilan.periode.previsionnelle ? [] : departagerReference(r.declarations ?? [], bilan.periode.debut, DEPARTAGE).ambigues;
            const vu = (bilan.report as { declarationsAmbigues?: string[] }).declarationsAmbigues;
            if (JSON.stringify(vu ?? []) !== JSON.stringify(voulu) || (vu !== undefined && voulu.length === 0)) {
              problemes.push(`période ${bilan.periode.debut} : ambiguïtés ${JSON.stringify(vu)} au lieu de ${JSON.stringify(voulu)}`);
            }
            if (voulu.length > 0 && bilan.report.declaration !== null) {
              problemes.push(`période ${bilan.periode.debut} : une déclaration est retenue alors que ${voulu.join(',')} sont ambiguës`);
            }
          }
          if (problemes.length > 0) {
            throw new Error(`monde ${numero}, chaîne ${k} : ${problemes.slice(0, 5).join(' | ')}\nfaits : ${JSON.stringify(r)}`);
          }
          avecDeclarationRetenue += resultat.periodes.some((p) => p.report.declaration !== null) ? 1 : 0;
          avecEcart += resultat.periodes.some((p) => p.report.ecart !== null) ? 1 : 0;
          avecDeficit += resultat.periodes.some((p) => p.report.sortant.some((x) => x.statut === 'deficit')) ? 1 : 0;
          avecAmbiguite += resultat.periodes.some((p) => 'declarationsAmbigues' in p.report) ? 1 : 0;
          avecAncienneDonnee += (r.declarations ?? []).some((d) => d.rang === undefined) ? 1 : 0;
          const parPeriode = new Map<string, number[]>();
          for (const d of (r.declarations ?? []).filter((x) => x.annulee !== true)) {
            parPeriode.set(d.periodeDebut, [...(parPeriode.get(d.periodeDebut) ?? []), d.rang ?? 0]);
          }
          avecDecisionParNumero += [...parPeriode.values()].some((rangs) => rangs.length > 1 && rangs.every((x) => x > 0)) ? 1 : 0;

          // P-3 : un autre ordre des faits donne exactement le même résultat (aucune dépendance à l'ordre dans lequel les déclarations arrivent).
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
          // P-22 : une période n'est jamais changée par ce qui se passe APRÈS elle.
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
      expect(avecEcart).toBeGreaterThan(part(0.05));
      expect(avecDeficit).toBeGreaterThan(part(0.1));
      expect(avecAmbiguite).toBeGreaterThan(part(0.03));
      expect(avecDecisionParNumero).toBeGreaterThan(part(0.03));
      expect(avecAncienneDonnee).toBeGreaterThan(part(0.1));
    },
    DELAI,
  );
});

describe('Ordre d\'enregistrement PAR DÉFAUT — de bout en bout : la fonction publique = le moteur des budgets + le report ; une correction ne change aucune période antérieure (P-22)', () => {
  const COMPLETS = Math.min(MONDES, 150);

  it(`${COMPLETS} mondes calculés de bout en bout SANS option, comparés au calcul en deux temps, avec tous les contrôles`, () => {
    const h = melangeur(1_212_2028);
    for (let numero = 0; numero < COMPLETS; numero++) {
      const monde = tirerMonde(h, numero);
      const r = numeroter(h, tirerFaitsReport(h, monde.debuts, `f${numero}-`));
      const direct = calculerBilansAvecReport(monde.f, monde.b, r, monde.options);
      expect(direct).toEqual(ajouterReport(monde.budgets, r));
      expect(controlerTout(monde.f, monde.b, r, direct, monde.options, { sansReport: monde.budgets, departage: DEPARTAGE })).toEqual([]);
    }
  }, DELAI);

  it(`${COMPLETS} corrections rétroactives (une dépense oubliée à la période k) SANS option : aucune période antérieure à k ne change, et on retrouve le monde d'avant en la retirant (P-22, S-96)`, () => {
    const h = melangeur(2_027_122);
    for (let numero = 0; numero < COMPLETS; numero++) {
      const monde = tirerMonde(h, numero);
      const r = numeroter(h, tirerFaitsReport(h, monde.debuts, `q${numero}-`));
      const avant = calculerBilansAvecReport(monde.f, monde.b, r, monde.options);
      const k = entier(h, 1, monde.debuts.length);
      const debut = monde.debuts[k - 1]!;
      const oubli = depense(`oubli-${numero}`, `${debut.slice(0, 8)}${jour(entier(h, 2, 26))}`, entier(h, 1_000, 60_000), 'divers');
      const bApres: FaitsBudgets = { ...monde.b, depenses: [...(monde.b.depenses ?? []), oubli] };
      const apres = calculerBilansAvecReport(monde.f, bApres, r, monde.options);
      expect(controlerTout(monde.f, bApres, r, apres, monde.options, { departage: DEPARTAGE })).toEqual([]);
      expect(apres.periodes.slice(0, k - 1).map((p) => p.report)).toEqual(avant.periodes.slice(0, k - 1).map((p) => p.report));
      const retiree = calculerBilansAvecReport(monde.f, { ...monde.b, depenses: [...(monde.b.depenses ?? []), { ...oubli, supprimee: true }] }, r, monde.options);
      expect(retiree).toEqual(avant);
    }
  }, DELAI);
});

describe('Ordre d\'enregistrement PAR DÉFAUT — le total d\'une chaîne se retrouve : rien n\'est perdu ni créé du premier au dernier mois (P-1, P-14)', () => {
  it('sans aucune déclaration ni traitement, le total du dernier mois est exactement la somme des restes libres propres (jamais confirmé, jamais perdu)', () => {
    const h = melangeur(15);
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
