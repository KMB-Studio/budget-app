import { describe, expect, it } from 'vitest';
import {
  ajouterJours,
  calculerBilansAvecBudgets,
  ErreurMoteur,
  type Bon,
  type ConfirmationDepenses,
  type Deplacement,
  type Depense,
  type FaitsBudgets,
  type FaitsMoteur,
  type OptionsCalcul,
  type PartDepense,
  type Remboursement,
  type ResultatBudgets,
} from '../../../src/engine/index';
import { avecRecus, E, recu } from './aides';
import { budgetsJeuDeDepart, faitsJeuDeDepart, OPTIONS_MARS } from './aides-budgets';
import { bud, RESTE_LIBRE } from './aides-deplacements';
import { sansRemboursements, verifierInvariantsRemboursements } from './aides-remboursements';

// TESTS AVANT PROGRAMMATION (2B-3) : des situations tirées au hasard (graine fixe : reproductibles), avec dépenses en plusieurs parts, bons,
// remboursements de toutes les sortes (même période, autre période, sans dépense, deux dépenses, charge, hors périodes, corbeille),
// confirmations et déplacements. Après CHAQUE calcul : les contrôles du lot (conservation au centime, un remboursement compté une seule fois,
// jamais un revenu, crédit des bons jamais négatif, jamais de somme blanchie). Puis des propriétés qui comparent deux calculs.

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

interface Reglages {
  sansDeplacements?: boolean;
  sansBons?: boolean;
  sansDates?: boolean;
  sansRemboursementsLies?: boolean;
}

interface Tirage {
  f: FaitsMoteur;
  b: FaitsBudgets;
}

const OPTIONS: OptionsCalcul = OPTIONS_MARS;
const CATEGORIES = ['courses', 'vetements', 'carburant', 'achats personnels', 'imprevus', 'pharmacie', 'restaurant'];
const CLES_DE_CHARGES = ['edf@2027-01-12', 'loyer@2027-02-05', 'inconnue@2027-01-12'];
const BASE = '2027-01-01';

function tirage(graine: number, reglages: Reglages = {}): Tirage {
  const hasard = melangeur(graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const choix = <T,>(liste: readonly T[]): T => liste[entier(0, liste.length - 1)]!;
  const peut = (probabilite: number): boolean => hasard() < probabilite;
  const instant = (date: string): string => `${date}T${String(entier(0, 23)).padStart(2, '0')}:${String(entier(0, 59)).padStart(2, '0')}:00Z`;
  const jour = (min: number, max: number): string => ajouterJours(BASE, entier(min, max));

  const f = peut(0.5) ? avecRecus(faitsJeuDeDepart(), [recu('edf', '2027-01-12', '2027-01-13', E('94,10'))]) : faitsJeuDeDepart();
  const budgets = budgetsJeuDeDepart().filter(() => peut(0.75));
  if (budgets.length === 0) {
    budgets.push(...budgetsJeuDeDepart());
  }

  // Les bons : deux bons utilisables, un bon acheté, un bon supprimé que personne n'utilise.
  const bons: Bon[] = [];
  const utilisables: string[] = [];
  if (reglages.sansBons !== true) {
    for (const id of ['b0', 'b1']) {
      if (peut(0.7)) {
        bons.push({ id, libelle: `Bon ${id}`, origine: choix(['cadeau', 'avoir-de-retour'] as const), montant: entier(1_000, 15_000), date: jour(0, 60) });
        utilisables.push(id);
      }
    }
  }

  const depenses: Depense[] = [];
  for (let i = 0; i < entier(0, 8); i += 1) {
    const date = jour(-6, 100);
    const nombreDeParts = peut(0.25) ? entier(2, 3) : 1;
    const parts: PartDepense[] = Array.from({ length: nombreDeParts }, (_, k) => ({
      ...(nombreDeParts > 1 ? { id: `d${i}-p${k}` } : {}),
      categorie: peut(0.08) ? null : choix(CATEGORIES),
      montant: entier(100, 20_000),
    }));
    const base: Depense = { id: `d${i}`, date, libelle: `Dépense ${i}`, parts };
    if (peut(0.08)) {
      base.supprimee = true;
    }
    if (reglages.sansDates !== true && peut(0.3)) {
      base.modifieeLe = instant(ajouterJours(date, entier(-2, 50)));
    }
    if (utilisables.length > 0 && peut(0.22)) {
      const bonId = choix(utilisables);
      const usage = entier(100, 9_000);
      if (peut(0.1)) {
        // Un bon qui paie TOUT (ou plus que tout) : aucune part, le total du ticket est inférieur ou égal au bon (K11 si supérieur).
        const total = entier(100, 9_000);
        depenses.push({ ...base, parts: [], montant: total, paiementsParBon: [{ bonId, montant: peut(0.5) ? total : total + entier(1, 500) }] });
        continue;
      }
      depenses.push({ ...base, montant: parts.reduce((s, p) => s + p.montant, 0) + usage, paiementsParBon: [{ bonId, montant: usage }] });
      continue;
    }
    depenses.push(base);
  }
  if (reglages.sansBons !== true && peut(0.3)) {
    const achat = depenses.find((d) => d.supprimee !== true);
    bons.push({ id: 'achete', libelle: 'Bon acheté', origine: 'achete', montant: entier(1_000, 9_000), date: jour(0, 40), depenseAchatId: achat !== undefined && peut(0.6) ? achat.id : 'introuvable' });
  }
  if (reglages.sansBons !== true && peut(0.1)) {
    bons.push({ id: 'b2', libelle: 'Bon supprimé', origine: 'cadeau', montant: 2_000, date: jour(0, 40), supprime: true });
  }

  const remboursements: Remboursement[] = [];
  for (let i = 0; i < entier(0, 6); i += 1) {
    const r: Remboursement = { id: `r${i}`, date: jour(-15, 105), montant: entier(100, 15_000) };
    const lien = hasard();
    const reelles = depenses;
    if (reglages.sansRemboursementsLies === true) {
      // aucun lien
    } else if (lien < 0.4 && reelles.length > 0) {
      const d = choix(reelles);
      r.depenseIds = [d.id];
      if (d.parts.length > 1 && peut(0.3)) {
        r.partReference = choix(d.parts).id ?? null;
      }
    } else if (lien < 0.48) {
      r.depenseIds = ['zz-inconnue'];
    } else if (lien < 0.58 && reelles.length > 1) {
      r.depenseIds = [reelles[0]!.id, reelles[1]!.id];
    } else if (lien < 0.72) {
      r.echeanceCle = choix(CLES_DE_CHARGES);
    }
    if (peut(0.08)) {
      r.supprime = true;
    }
    if (reglages.sansDates !== true && peut(0.25)) {
      r.modifieeLe = instant(ajouterJours(r.date, entier(-2, 50)));
      if (peut(0.2)) {
        r.datePrecedente = jour(0, 90);
      }
    }
    remboursements.push(r);
  }

  const confirmations: ConfirmationDepenses[] = [];
  for (const [i, debut, fin] of [[0, '2027-01-01', '2027-01-31'], [1, '2027-02-01', '2027-02-28'], [2, '2027-03-01', '2027-03-31']] as const) {
    if (peut(0.5)) {
      confirmations.push({ id: `c${i}`, periodeDebut: debut, jusquau: peut(0.8) ? fin : ajouterJours(debut, entier(0, 20)), faiteLe: instant(ajouterJours(fin, entier(-10, 40))) });
    }
  }

  const deplacements: Deplacement[] = [];
  if (reglages.sansDeplacements !== true) {
    for (let i = 0; i < entier(0, 3); i += 1) {
      const date = jour(0, 88);
      const type = entier(0, 2);
      const b1 = choix(budgets).id;
      const b2 = choix(budgets).id;
      const de = type === 0 ? bud(b1) : type === 1 ? RESTE_LIBRE : bud(b1);
      const vers = type === 0 ? RESTE_LIBRE : type === 1 ? bud(b1) : bud(b2);
      if (JSON.stringify(de) === JSON.stringify(vers)) {
        continue;
      }
      deplacements.push({ id: `m${i}`, date, montant: entier(100, 40_000), de, vers });
    }
  }

  return {
    f,
    b: {
      budgets,
      ...(depenses.length > 0 ? { depenses } : {}),
      ...(remboursements.length > 0 ? { remboursements } : {}),
      ...(bons.length > 0 ? { bons } : {}),
      ...(confirmations.length > 0 ? { confirmations } : {}),
      ...(deplacements.length > 0 ? { deplacements } : {}),
    },
  };
}

const NOMBRE = Number(process.env.KOMBIEN_CAS_ALEATOIRES ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);

function calculerOuNull(f: FaitsMoteur, b: FaitsBudgets): ResultatBudgets | null {
  try {
    return calculerBilansAvecBudgets(f, b, OPTIONS);
  } catch (erreur) {
    if (erreur instanceof ErreurMoteur) {
      return null; // des faits refusés avec un message clair : jamais un calcul faux
    }
    throw erreur;
  }
}

describe('2B-3 — des milliers de situations tirées au hasard : les invariants des remboursements, bons et avoirs tiennent après chaque calcul', () => {
  it(`${NOMBRE} situations : conservation au centime, remboursement compté une fois et jamais un revenu, crédit jamais négatif, rien de blanchi`, () => {
    const vu = {
      calculees: 0,
      refusees: 0,
      rendus: 0,
      horsBudget: 0,
      negatifs: 0,
      charges: 0,
      a1: 0,
      k8: 0,
      k11: 0,
      credits: 0,
      creditsPartiels: 0,
      horsPeriodes: 0,
      sansOrigine: 0,
      origineIntrouvable: 0,
      achatInconnu: 0,
      avecResteLibre: 0,
      nonConfirmeRendu: 0,
    };
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const t = tirage(graine);
      const resultat = calculerOuNull(t.f, t.b);
      if (resultat === null) {
        vu.refusees += 1;
        continue;
      }
      vu.calculees += 1;
      expect(verifierInvariantsRemboursements(t.f, t.b, resultat), `graine ${graine}`).toEqual([]);
      const r = resultat.periodes.map((p) => p.budgets.remboursements);
      vu.rendus += r.some((x) => x.rendusAuxBudgets > 0) ? 1 : 0;
      vu.horsBudget += r.some((x) => x.deduitsDesDepensesHorsBudget > 0) ? 1 : 0;
      vu.negatifs += r.some((x) => x.depensesNegativesHorsBudget > 0) ? 1 : 0;
      vu.charges += r.some((x) => x.deduitsDesCharges > 0) ? 1 : 0;
      vu.a1 += resultat.periodes.some((p) => p.avertissements.some((a) => a.code === 'A1')) ? 1 : 0;
      vu.k8 += resultat.periodes.some((p) => p.incoherences.some((k) => k.code === 'K8' && k.donnees['remboursementId'] !== undefined)) ? 1 : 0;
      vu.k11 += resultat.periodes.some((p) => p.incoherences.some((k) => k.code === 'K11')) ? 1 : 0;
      vu.credits += resultat.credits.length > 0 ? 1 : 0;
      vu.creditsPartiels += resultat.credits.some((c) => c.utilise > 0 && c.creditRestant > 0) ? 1 : 0;
      vu.horsPeriodes += resultat.remboursementsHorsPeriodes.length > 0 ? 1 : 0;
      vu.sansOrigine += r.some((x) => x.signalements.some((s) => s.code === 'sans-depense-d-origine')) ? 1 : 0;
      vu.origineIntrouvable += r.some((x) => x.signalements.some((s) => s.code === 'depense-d-origine-non-retrouvee' || s.code === 'charge-d-origine-non-retrouvee')) ? 1 : 0;
      vu.achatInconnu += resultat.signalementsDesBons.length > 0 ? 1 : 0;
      vu.avecResteLibre += resultat.periodes.some((p) => p.resteLibre !== null && p.budgets.remboursements.total > 0) ? 1 : 0;
      vu.nonConfirmeRendu += resultat.periodes.some((p) => p.budgets.lignes.some((l) => l.remboursements > 0 && l.restantNonConfirme > 0)) ? 1 : 0;
    }
    // Les tirages exercent bien chaque cas (sinon le test ne prouverait rien).
    expect(vu.calculees).toBeGreaterThan(NOMBRE * 0.9);
    for (const [nom, nombre] of Object.entries(vu)) {
      if (!['calculees', 'refusees'].includes(nom)) {
        expect(nombre, nom).toBeGreaterThan(NOMBRE / 400);
      }
    }
  }, DELAI);

  it('l\'ordre des faits ne change rien au résultat (remboursements, bons, dépenses, confirmations, déplacements dans le désordre)', () => {
    let calcules = 0;
    for (let graine = 1; graine <= 700; graine += 1) {
      const t = tirage(graine);
      const normal = calculerOuNull(t.f, t.b);
      calcules += normal === null ? 0 : 1;
      const desordre: FaitsBudgets = {
        ...t.b,
        budgets: [...t.b.budgets].reverse(),
        ...(t.b.remboursements === undefined ? {} : { remboursements: [...t.b.remboursements].reverse() }),
        ...(t.b.bons === undefined ? {} : { bons: [...t.b.bons].reverse() }),
        ...(t.b.depenses === undefined ? {} : { depenses: [...t.b.depenses].reverse() }),
        ...(t.b.confirmations === undefined ? {} : { confirmations: [...t.b.confirmations].reverse() }),
        ...(t.b.deplacements === undefined ? {} : { deplacements: [...t.b.deplacements].reverse() }),
      };
      expect(JSON.stringify(calculerOuNull(t.f, desordre)), `graine ${graine}`).toBe(JSON.stringify(normal));
    }
    expect(calcules).toBeGreaterThan(600); // jamais « tout refusé » : le test compare de vrais calculs
  }, DELAI);

  it('ANNULER (corbeille) un remboursement = ne l\'avoir jamais saisi : le résultat est exactement celui de la situation sans lui', () => {
    let calcules = 0;
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine, { sansDates: true });
      const hasard = melangeur(graine * 7 + 1);
      const liste = (t.b.remboursements ?? []).map((r) => ({ ...r, supprime: undefined as boolean | undefined }));
      const marquees = liste.map((r) => (hasard() < 0.45 ? { ...r, supprime: true } : { ...r }));
      const avecCorbeille = marquees.map(({ supprime, ...r }) => (supprime === true ? { ...r, supprime: true } : r));
      const gardees = marquees.filter((r) => r.supprime !== true).map(({ supprime: _s, ...r }) => r);
      const a = calculerOuNull(t.f, { ...t.b, remboursements: avecCorbeille });
      const b = calculerOuNull(t.f, { ...t.b, remboursements: gardees });
      expect(a === null, `graine ${graine}`).toBe(b === null);
      expect(JSON.stringify(a), `graine ${graine}`).toBe(JSON.stringify(b));
      calcules += a === null ? 0 : 1;
    }
    expect(calcules).toBeGreaterThan(1300);
  }, DELAI);

  it('un remboursement n\'est JAMAIS un revenu : revenus, charges, dotations, épargne prévue et dépenses brutes sont ceux de la situation SANS remboursement ni bon, période par période', () => {
    let compares = 0;
    for (let graine = 1; graine <= 2000; graine += 1) {
      const t = tirage(graine);
      const avec = calculerOuNull(t.f, t.b);
      const sansDepensesDeBon = (t.b.depenses ?? []).filter((d) => d.parts.length > 0).map(({ paiementsParBon: _p, montant: _m, ...d }) => d);
      const sans = calculerOuNull(t.f, { ...sansRemboursements(t.b), ...(t.b.depenses === undefined ? {} : { depenses: sansDepensesDeBon }) });
      if (avec === null || sans === null) {
        continue;
      }
      expect(avec.periodes.length, `graine ${graine}`).toBe(sans.periodes.length);
      avec.periodes.forEach((p, i) => {
        const q = sans.periodes[i]!;
        expect([p.revenus, p.charges, p.epargnePrevue, p.budgetsReserves, p.budgets.depensesDansLesBudgets, p.budgets.depensesHorsBudget], `graine ${graine}, période ${i}`).toEqual([
          q.revenus,
          q.charges,
          q.epargnePrevue,
          q.budgetsReserves,
          q.budgets.depensesDansLesBudgets,
          q.budgets.depensesHorsBudget,
        ]);
      });
      compares += 1;
    }
    expect(compares).toBeGreaterThan(1700);
  }, DELAI);

  it('un remboursement SANS effet sur les budgets (autre période, sans dépense, hors périodes) ne change que le reste libre de SA période : + son montant, rien d\'autre', () => {
    let compares = 0;
    for (let graine = 1; graine <= 3000; graine += 1) {
      const t = tirage(graine, { sansDates: true, sansRemboursementsLies: true });
      const hasard = melangeur(graine * 11 + 3);
      const sans = calculerOuNull(t.f, { ...t.b, remboursements: [] });
      const date = ajouterJours(BASE, Math.floor(hasard() * 88));
      const montant = 100 + Math.floor(hasard() * 30_000);
      const rx: Remboursement = { id: 'rx', date, montant };
      const avec = calculerOuNull(t.f, { ...t.b, remboursements: [rx] });
      if (avec === null || sans === null) {
        continue;
      }
      expect(JSON.stringify(avec.periodes.map((p) => p.budgets.lignes)), `graine ${graine}`).toBe(JSON.stringify(sans.periodes.map((p) => p.budgets.lignes)));
      avec.periodes.forEach((p, i) => {
        const q = sans.periodes[i]!;
        const dedans = p.periode.debut <= date && date < p.periode.fin;
        expect(p.resteLibre === null, `graine ${graine}, période ${i}`).toBe(q.resteLibre === null);
        if (p.resteLibre !== null && q.resteLibre !== null) {
          expect(p.resteLibre, `graine ${graine}, période ${i}`).toBe(q.resteLibre + (dedans ? montant : 0));
        }
        expect(p.revenus, `graine ${graine}, période ${i}`).toBe(q.revenus);
      });
      compares += 1;
    }
    expect(compares).toBeGreaterThan(2000);
  }, DELAI);

  it('une dépense suivie de son remboursement COMPLET dans la même période = ni l\'une ni l\'autre (sans déplacement), dépassement et composition sûr / non confirmé compris', () => {
    let compares = 0;
    for (let graine = 1; graine <= 4000; graine += 1) {
      const t = tirage(graine, { sansDeplacements: true, sansBons: true, sansDates: true, sansRemboursementsLies: true });
      const hasard = melangeur(graine * 17 + 9);
      const candidates = (t.b.depenses ?? []).filter((d) => d.supprimee !== true && d.parts.length === 1 && d.date >= BASE && d.date <= '2027-03-28');
      const d = candidates[Math.floor(hasard() * candidates.length)];
      if (d === undefined) {
        continue;
      }
      const jourDuMois = Number(d.date.slice(8, 10));
      const dateDuRemboursement = `${d.date.slice(0, 8)}${String(Math.min(28, jourDuMois + Math.floor(hasard() * (29 - jourDuMois)))).padStart(2, '0')}`;
      const montant = d.parts[0]!.montant;
      const avec = calculerOuNull(t.f, { ...t.b, remboursements: [{ id: 'rx', date: dateDuRemboursement, montant, depenseIds: [d.id] }] });
      const sans = calculerOuNull(t.f, { ...t.b, remboursements: [], depenses: (t.b.depenses ?? []).filter((x) => x.id !== d.id) });
      if (avec === null || sans === null) {
        continue;
      }
      expect(verifierInvariantsRemboursements(t.f, { ...t.b, remboursements: [{ id: 'rx', date: dateDuRemboursement, montant, depenseIds: [d.id] }] }, avec), `graine ${graine}`).toEqual([]);
      avec.periodes.forEach((p, i) => {
        const q = sans.periodes[i]!;
        if (p.resteLibre === null || q.resteLibre === null) {
          return;
        }
        expect(p.resteLibre, `graine ${graine}, période ${i}`).toBe(q.resteLibre);
        expect(
          p.budgets.lignes.map((l) => [l.budgetId, l.restant, l.restantSur, l.restantNonConfirme, l.depassement]),
          `graine ${graine}, période ${i}`,
        ).toEqual(q.budgets.lignes.map((l) => [l.budgetId, l.restant, l.restantSur, l.restantNonConfirme, l.depassement]));
      });
      compares += 1;
    }
    expect(compares).toBeGreaterThan(1500);
  }, DELAI);

  it('un remboursement PARTIEL dans la même période = la situation où la dépense est plus petite du montant remboursé (sans déplacement) : mêmes restants, mêmes parts sûres, même reste libre', () => {
    let compares = 0;
    for (let graine = 1; graine <= 4000; graine += 1) {
      const t = tirage(graine, { sansDeplacements: true, sansBons: true, sansDates: true, sansRemboursementsLies: true });
      const hasard = melangeur(graine * 19 + 4);
      const candidates = (t.b.depenses ?? []).filter((d) => d.supprimee !== true && d.parts.length === 1 && d.date >= BASE && d.date <= '2027-03-28');
      const d = candidates[Math.floor(hasard() * candidates.length)];
      if (d === undefined) {
        continue;
      }
      const jourDuMois = Number(d.date.slice(8, 10));
      const dateDuRemboursement = `${d.date.slice(0, 8)}${String(Math.min(28, jourDuMois + Math.floor(hasard() * (29 - jourDuMois)))).padStart(2, '0')}`;
      const total = d.parts[0]!.montant;
      const rendu = 1 + Math.floor(hasard() * total);
      const faits: FaitsBudgets = { ...t.b, remboursements: [{ id: 'rx', date: dateDuRemboursement, montant: rendu, depenseIds: [d.id] }] };
      const avec = calculerOuNull(t.f, faits);
      const reduite: Depense = { ...d, parts: [{ ...d.parts[0]!, montant: total - rendu }] };
      const autres = (t.b.depenses ?? []).filter((x) => x.id !== d.id);
      const sans = calculerOuNull(t.f, { ...t.b, remboursements: [], depenses: total - rendu === 0 ? autres : [...autres, reduite] });
      if (avec === null || sans === null) {
        continue;
      }
      expect(verifierInvariantsRemboursements(t.f, faits, avec), `graine ${graine}`).toEqual([]);
      avec.periodes.forEach((p, i) => {
        const q = sans.periodes[i]!;
        if (p.resteLibre === null || q.resteLibre === null) {
          return;
        }
        expect(p.resteLibre, `graine ${graine}, période ${i}`).toBe(q.resteLibre);
        expect(
          p.budgets.lignes.map((l) => [l.budgetId, l.restant, l.restantSur, l.restantNonConfirme, l.depassement]),
          `graine ${graine}, période ${i}`,
        ).toEqual(q.budgets.lignes.map((l) => [l.budgetId, l.restant, l.restantSur, l.restantNonConfirme, l.depassement]));
      });
      compares += 1;
    }
    expect(compares).toBeGreaterThan(1500);
  }, DELAI);

  it('le coût net d\'une dépense est toujours son montant moins TOUS ses remboursements (toutes périodes, hors corbeille), jamais perdu ni compté deux fois', () => {
    let verifies = 0;
    for (let graine = 1; graine <= 2000; graine += 1) {
      const t = tirage(graine);
      const r = calculerOuNull(t.f, t.b);
      if (r === null) {
        continue;
      }
      for (const c of r.coutsNets) {
        const depense = (t.b.depenses ?? []).find((d) => d.id === c.depenseId)!;
        const attendu = (t.b.remboursements ?? []).filter((x) => x.supprime !== true && x.depenseIds?.length === 1 && x.depenseIds[0] === c.depenseId);
        expect(c.totalRembourse, `graine ${graine}`).toBe(attendu.reduce((s, x) => s + x.montant, 0));
        expect(c.montant, `graine ${graine}`).toBe(depense.parts.reduce((s, p) => s + p.montant, 0));
        expect(depense.supprimee === true, `graine ${graine}`).toBe(false);
        verifies += 1;
      }
    }
    expect(verifies).toBeGreaterThan(500);
  }, DELAI);
});
