import { describe, expect, it } from 'vitest';
import {
  ajouterJours,
  appliquerChoixDeplacements,
  calculerBilans,
  calculerBilansAvecBudgets,
  comparerDates,
  dateDuMois,
  ErreurMoteur,
  genererEcheances,
  type Budget,
  type ConfirmationDepenses,
  type Deplacement,
  type Depense,
  type ExtremiteDeplacement,
  type FaitsBudgets,
  type FaitsMoteur,
  type OptionsCalcul,
  type ResultatBudgets,
} from '../../../src/engine/index';
import { faits, mensuelle } from './aides';
import { totalNonConfirme, verifierInvariantsDeplacements } from './aides-deplacements';

// Temps 2B-2 : des situations tirées au hasard (graine fixe : les tests restent reproductibles), avec budgets, dépenses, confirmations et
// DÉPLACEMENTS de toutes les sortes. Après CHAQUE calcul, les contrôles du lot : l'équation de conservation vraie au centime, le reste libre
// exact, la couverture dite, jamais de négatif dans un budget, jamais une somme non confirmée devenue sûre, jamais un déplacement perdu.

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

interface Tirage {
  f: FaitsMoteur;
  b: FaitsBudgets;
  options: OptionsCalcul;
}

const CATEGORIES = ['c1', 'c2', 'c3', 'c4'];

function tirage(graine: number, reglages: { surUnePeriode?: boolean; sansDepensesFinales?: boolean } = {}): Tirage {
  const hasard = melangeur(graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const choix = <T,>(liste: readonly T[]): T => liste[entier(0, liste.length - 1)]!;
  const peut = (probabilite: number): boolean => hasard() < probabilite;
  const instant = (date: string): string => `${date}T${String(entier(0, 23)).padStart(2, '0')}:${String(entier(0, 59)).padStart(2, '0')}:00Z`;

  const debutSuivi = dateDuMois(2027, entier(1, 6), entier(1, 28));
  const type = choix(['mois-civil', 'mois-civil', 'mois-civil', 'jour-choisi', 'paie-a-paie'] as const);
  const regles = [mensuelle('salaire', 'revenu', 'Salaire', entier(100_000, 400_000), entier(1, 31))];
  for (let i = 0; i < entier(0, 2); i += 1) {
    regles.push({ ...mensuelle(`charge${i}`, 'charge', `Charge ${i}`, entier(1_000, 60_000), entier(1, 31)), categorie: choix(['k1', 'k2', 'c1']) });
  }
  const avecEpargne = peut(0.65);
  if (avecEpargne) {
    regles.push(mensuelle('epargne', 'epargne', 'Épargne', entier(1_000, 40_000), entier(1, 28)));
  }
  const f: FaitsMoteur = {
    ...faits({ regles, debutSuivi }),
    reglagesPeriode:
      type === 'mois-civil'
        ? [{ type: 'mois-civil', dateEffet: '2020-01-01' }]
        : type === 'jour-choisi'
          ? [{ type: 'jour-choisi', jourChoisi: entier(1, 31), dateEffet: '2020-01-01' }]
          : [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }],
  };
  const jusquau = ajouterJours(debutSuivi, entier(60, 240));
  const options: OptionsCalcul = { jusquau, ...(peut(0.7) ? { aujourdhui: ajouterJours(debutSuivi, entier(0, 230)) } : {}) };
  const periodesCalculees = calculerBilans(f, options).periodes;
  const debuts = periodesCalculees.map((p) => p.periode.debut);
  const derniere = periodesCalculees.at(-1);

  const budgets: Budget[] = [];
  for (let i = 0; i < entier(1, 4) && debuts.length > 0; i += 1) {
    const position = entier(0, Math.min(2, debuts.length - 1));
    const debut = debuts[position]!;
    const apres = debuts.slice(position + 1);
    const archiveLe = apres.length > 1 && peut(0.25) ? choix(apres.slice(0, -1)) : undefined;
    const dotations = [{ dateEffet: debut, montant: entier(0, 80_000) }];
    const versions = apres.filter((d) => archiveLe === undefined || comparerDates(d, archiveLe) < 0);
    if (versions.length > 0 && peut(0.25)) {
      dotations.push({ dateEffet: choix(versions), montant: entier(0, 80_000) });
    }
    const categories = [...new Set(Array.from({ length: entier(1, 2) }, () => choix(CATEGORIES)))].map((categorie) => ({ categorie }));
    budgets.push({ id: `b${i}`, libelle: `Budget ${i}`, debut, ...(archiveLe === undefined ? {} : { archiveLe }), dotations: dotations.filter((d, k, tous) => tous.findIndex((x) => x.dateEffet === d.dateEffet) === k), categories });
  }

  const depenses: Depense[] = [];
  const debutDernierePeriode = derniere?.periode.debut ?? debutSuivi;
  for (let i = 0; i < entier(0, 8); i += 1) {
    const date = ajouterJours(debutSuivi, entier(-10, entier(40, 230)));
    if (reglages.sansDepensesFinales === true && comparerDates(date, debutDernierePeriode) >= 0) {
      continue;
    }
    depenses.push({
      id: `d${i}`,
      date,
      libelle: `Dépense ${i}`,
      parts: [{ categorie: peut(0.1) ? null : choix([...CATEGORIES, 'k1']), montant: entier(1, 60_000) }],
      ...(peut(0.5) ? { modifieeLe: instant(ajouterJours(date, entier(-2, 60))) } : {}),
    });
  }
  const confirmations: ConfirmationDepenses[] = [];
  periodesCalculees.forEach((bilan, i) => {
    if (peut(0.45)) {
      confirmations.push({
        id: `conf${i}`,
        periodeDebut: bilan.periode.debut,
        jusquau: peut(0.8) ? ajouterJours(bilan.periode.fin, -1) : ajouterJours(bilan.periode.debut, entier(0, Math.max(0, bilan.periode.nombreDeJours - 2))),
        faiteLe: instant(ajouterJours(bilan.periode.fin, entier(-10, 40))),
      });
    }
  });

  // Les déplacements : de toutes les sortes, dans des périodes où les budgets existent ; quelques-uns hors des périodes ou annulés.
  const echeancesEpargne = avecEpargne ? genererEcheances(regles.at(-1)!, debutSuivi, ajouterJours(jusquau, 40)) : [];
  const deplacements: Deplacement[] = [];
  const dernierJour = ajouterJours(jusquau, 0);
  for (let i = 0; i < entier(0, 8); i += 1) {
    const horsPeriodes = peut(0.08);
    const date = horsPeriodes ? (peut(0.5) ? ajouterJours(debutSuivi, -entier(1, 30)) : ajouterJours(dernierJour, entier(70, 120))) : ajouterJours(debutSuivi, entier(0, Math.max(0, entier(30, 230))));
    const periode = periodesCalculees.find((p) => comparerDates(p.periode.debut, date) <= 0 && comparerDates(date, p.periode.fin) < 0);
    if (reglages.surUnePeriode === true && (periode === undefined || periode.periode.debut !== debutDernierePeriode)) {
      continue;
    }
    const existants = budgets.filter((b) => periode !== undefined && comparerDates(b.debut, periode.periode.debut) <= 0);
    const actifs = existants.filter((b) => b.archiveLe === undefined || b.archiveLe === null || comparerDates(periode?.periode.debut ?? date, b.archiveLe) < 0);
    const source = (): ExtremiteDeplacement => {
      const tirageSource = entier(0, 3);
      if (tirageSource === 0 || existants.length === 0) return choix([{ genre: 'reste-libre' }, { genre: 'epargne' }] as ExtremiteDeplacement[]);
      return { genre: 'budget', budgetId: choix(existants).id };
    };
    const destination = (): ExtremiteDeplacement => {
      if (entier(0, 3) === 0 || actifs.length === 0) return choix([{ genre: 'reste-libre' }, { genre: 'epargne' }] as ExtremiteDeplacement[]);
      return { genre: 'budget', budgetId: choix(actifs).id };
    };
    const de = horsPeriodes ? choix([{ genre: 'reste-libre' }, { genre: 'epargne' }] as ExtremiteDeplacement[]) : source();
    const vers = horsPeriodes ? choix([{ genre: 'reste-libre' }, { genre: 'epargne' }] as ExtremiteDeplacement[]) : destination();
    if (JSON.stringify(de) === JSON.stringify(vers)) {
      continue;
    }
    const echeance = de.genre === 'reste-libre' && vers.genre === 'epargne' && echeancesEpargne.length > 0 && peut(0.5) ? choix(echeancesEpargne) : undefined;
    deplacements.push({
      id: `m${i}`,
      date: echeance !== undefined && peut(0.6) ? echeance.dateNominale : date,
      montant: echeance !== undefined && peut(0.5) ? (echeance.montantPrevu ?? entier(1, 40_000)) : entier(1, 90_000),
      de,
      vers,
      ...(echeance === undefined ? {} : { echeanceCle: echeance.cle }),
      ...(peut(0.1) ? { annule: true } : {}),
      ...(peut(0.15) ? { gardeCouvertA: peut(0.6) ? 0 : entier(0, 90_000) } : {}),
    });
  }
  const especes = peut(0.2) ? [{ id: 'e1', date: ajouterJours(debutSuivi, entier(0, 60)), montant: entier(1, 20_000), ...(peut(0.3) ? { annule: true } : {}) }] : [];
  return {
    f,
    b: { budgets, ...(depenses.length > 0 ? { depenses } : {}), ...(confirmations.length > 0 ? { confirmations } : {}), deplacements, ...(especes.length > 0 ? { especesRetirees: especes } : {}) },
    options,
  };
}

const NOMBRE = Number(process.env.KOMBIEN_CAS_ALEATOIRES ?? '20000');
const DELAI = Math.max(300_000, NOMBRE * 40);

function calculerOuNull(f: FaitsMoteur, b: FaitsBudgets, options: OptionsCalcul): ResultatBudgets | null {
  try {
    return calculerBilansAvecBudgets(f, b, options);
  } catch (erreur) {
    if (erreur instanceof ErreurMoteur) {
      return null; // des faits refusés avec un message clair : jamais un calcul faux
    }
    throw erreur;
  }
}

describe('2B-2 — des milliers de situations tirées au hasard : les invariants des déplacements tiennent après chaque calcul', () => {
  it(`${NOMBRE} situations : équation vraie au centime, reste libre exact, couverture dite (K17), jamais de non confirmé blanchi, aucun déplacement perdu`, () => {
    const vu = { calculees: 0, refusees: 0, k17: 0, k15: 0, apports: 0, versementsBudgets: 0, nonConfirme: 0, annules: 0, horsPeriodes: 0, avertissement: 0, epargneNonConfirmee: 0, garde: 0, rattaches: 0, resteLibreNegatif: 0 };
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const t = tirage(graine);
      const resultat = calculerOuNull(t.f, t.b, t.options);
      if (resultat === null) {
        vu.refusees += 1;
        continue;
      }
      vu.calculees += 1;
      expect(verifierInvariantsDeplacements(t.f, t.b, resultat), `graine ${graine}`).toEqual([]);
      const toutes = resultat.periodes.flatMap((p) => p.budgets.deplacements.liste);
      vu.k17 += resultat.periodes.some((p) => p.incoherences.some((k) => k.code === 'K17')) ? 1 : 0;
      vu.k15 += resultat.rapprochementsDeplacements.length > 0 ? 1 : 0;
      vu.apports += resultat.periodes.some((p) => p.budgets.deplacements.apportsEpargne > 0) ? 1 : 0;
      vu.versementsBudgets += resultat.periodes.some((p) => p.budgets.deplacements.versementsEpargneDepuisBudgets > 0) ? 1 : 0;
      vu.nonConfirme += toutes.some((x) => x.dontNonConfirme > 0) ? 1 : 0;
      vu.annules += resultat.deplacementsAnnules.length > 0 ? 1 : 0;
      vu.horsPeriodes += resultat.deplacementsHorsPeriodes.length > 0 ? 1 : 0;
      vu.avertissement += resultat.periodes.some((p) => p.budgets.deplacements.avertissementResteLibre !== null) ? 1 : 0;
      vu.epargneNonConfirmee += resultat.periodes.some((p) => p.budgets.deplacements.epargneNonConfirmee > 0) ? 1 : 0;
      vu.garde += toutes.some((x) => x.garde && x.nonCouvert > 0) ? 1 : 0;
      vu.rattaches += toutes.some((x) => x.echeanceCle !== null) ? 1 : 0;
      vu.resteLibreNegatif += resultat.periodes.some((p) => p.resteLibre !== null && p.resteLibre < 0 && p.budgets.deplacements.liste.length > 0) ? 1 : 0;
    }
    // Les tirages exercent bien chaque cas (sinon le test ne prouverait rien).
    expect(vu.calculees).toBeGreaterThan(NOMBRE * 0.9);
    for (const [nom, nombre] of Object.entries(vu)) {
      if (!['calculees', 'refusees'].includes(nom)) {
        expect(nombre, nom).toBeGreaterThan(NOMBRE / 400);
      }
    }
  }, DELAI);

  it('l\'ordre des faits ne change rien au résultat (déplacements, budgets, dépenses, confirmations dans le désordre)', () => {
    for (let graine = 1; graine <= 700; graine += 1) {
      const t = tirage(graine);
      const normal = calculerOuNull(t.f, t.b, t.options);
      const desordre: FaitsBudgets = {
        ...t.b,
        budgets: [...t.b.budgets].reverse(),
        deplacements: [...(t.b.deplacements ?? [])].reverse(),
        ...(t.b.depenses === undefined ? {} : { depenses: [...t.b.depenses].reverse() }),
        ...(t.b.confirmations === undefined ? {} : { confirmations: [...t.b.confirmations].reverse() }),
      };
      const autre = calculerOuNull(t.f, desordre, t.options);
      expect(JSON.stringify(autre), `graine ${graine}`).toBe(JSON.stringify(normal));
    }
  }, DELAI);

  it('le résultat d\'une période ne dépend jamais de la durée demandée', () => {
    for (let graine = 1; graine <= 500; graine += 1) {
      const t = tirage(graine);
      const court = calculerOuNull(t.f, t.b, t.options);
      const long = calculerOuNull(t.f, t.b, { ...t.options, jusquau: ajouterJours(t.options.jusquau, 90) });
      if (court === null || long === null) {
        continue;
      }
      const communes = court.periodes.length;
      // Deux périodes de même début ont la même forme ; la dernière peut changer (période ouverte) : on compare les précédentes.
      const prefixe = long.periodes.slice(0, Math.max(0, communes - 1));
      expect(JSON.stringify(prefixe.map((p) => p.budgets)), `graine ${graine}`).toBe(JSON.stringify(court.periodes.slice(0, prefixe.length).map((p) => p.budgets)));
    }
  }, DELAI);

  it('ANNULER un déplacement = ne l\'avoir jamais saisi : les périodes, les propositions, les anomalies et les listes sont exactement celles de la situation sans lui', () => {
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine);
      const hasard = melangeur(graine * 7 + 1);
      const liste = (t.b.deplacements ?? []).map((d) => ({ ...d, annule: undefined as boolean | undefined }));
      const annulee = liste.map((d) => (hasard() < 0.45 ? { ...d, annule: true } : { ...d }));
      const gardees = annulee.filter((d) => d.annule !== true).map(({ annule: _a, ...d }) => d);
      const avecAnnules = calculerOuNull(t.f, { ...t.b, deplacements: annulee.map(({ annule, ...d }) => (annule === true ? { ...d, annule: true } : d)) }, t.options);
      const sans = calculerOuNull(t.f, { ...t.b, deplacements: gardees }, t.options);
      if (avecAnnules === null || sans === null) {
        // Un déplacement annulé n'est jamais vérifié : le refus ne peut venir que d'un déplacement conservé.
        expect(avecAnnules === null, `graine ${graine}`).toBe(sans === null);
        continue;
      }
      const lire = (r: ResultatBudgets): string => JSON.stringify([r.periodes, r.rapprochementsDeplacements, r.deplacementsHorsPeriodes, r.anomalies, r.versementsHorsPeriodes, r.rapprochements]);
      expect(lire(avecAnnules), `graine ${graine}`).toBe(lire(sans));
    }
  }, DELAI);

  it('un déplacement puis son contraire le même jour redonnent les MONTANTS de départ (restants, reste libre, dépassements) ; l\'historique garde les deux et seule la composition peut changer', () => {
    let compares = 0;
    for (let graine = 1; graine <= 2500; graine += 1) {
      const t = tirage(graine);
      const hasard = melangeur(graine * 13 + 5);
      const base: FaitsBudgets = { ...t.b, deplacements: [] };
      const actifs = base.budgets.filter((x) => x.archiveLe === undefined || x.archiveLe === null);
      if (actifs.length < 1) {
        continue;
      }
      const date = ajouterJours(t.f.debutSuivi, 20 + Math.floor(hasard() * 120));
      const montant = 1 + Math.floor(hasard() * 60_000);
      const a = actifs[Math.floor(hasard() * actifs.length)]!;
      const b2 = actifs.length > 1 ? actifs[Math.floor(hasard() * actifs.length)]! : a;
      // Trois sortes de paires : budget → budget, reste libre → budget, reste libre → épargne (sans rattachement : si le déplacement
      // ressemble à un versement prévu, K15 le propose et la paire est écartée plus bas).
      const sorte = hasard();
      const aller: Deplacement = sorte < 0.35 && b2.id !== a.id
        ? { id: 'x1', date, montant, de: { genre: 'budget', budgetId: a.id }, vers: { genre: 'budget', budgetId: b2.id } }
        : sorte < 0.7
          ? { id: 'x1', date, montant, de: { genre: 'reste-libre' }, vers: { genre: 'budget', budgetId: a.id } }
          : { id: 'x1', date, montant, de: { genre: 'reste-libre' }, vers: { genre: 'epargne' } };
      const retour: Deplacement = { id: 'x2', date, montant, de: aller.vers, vers: aller.de };
      const sans = calculerOuNull(t.f, base, t.options);
      const avec = calculerOuNull(t.f, { ...base, deplacements: [aller, retour] }, t.options);
      if (sans === null || avec === null) {
        continue;
      }
      // Le premier déplacement non couvert (K17) est une autre histoire : on ne compare que les situations sans alerte de déplacement.
      if (avec.periodes.some((p) => p.incoherences.some((k) => k.code === 'K17' || k.code === 'K15'))) {
        continue;
      }
      const chiffres = (r: ResultatBudgets): string =>
        JSON.stringify(r.periodes.map((p) => [p.periode.debut, p.resteLibre, p.budgets.depassements, p.budgets.lignes.map((l) => [l.budgetId, l.restant, l.depense, l.depassement])]));
      expect(chiffres(avec), `graine ${graine}`).toBe(chiffres(sans));
      expect(verifierInvariantsDeplacements(t.f, { ...base, deplacements: [aller, retour] }, avec), `graine ${graine}`).toEqual([]);
      const dansPeriode = avec.periodes.find((p) => p.budgets.deplacements.liste.length > 0);
      if (dansPeriode !== undefined) {
        expect(dansPeriode.budgets.deplacements.liste.map((x) => x.id).sort(), `graine ${graine}`).toEqual(['x1', 'x2']);
        compares += 1;
      }
    }
    expect(compares).toBeGreaterThan(300);
  }, DELAI);

  it('un déplacement n\'est jamais une dépense ni un revenu : revenus, charges, dotations et dépenses sont ceux de la situation SANS déplacement, période par période', () => {
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine);
      const avec = calculerOuNull(t.f, t.b, t.options);
      const sans = calculerOuNull(t.f, { ...t.b, deplacements: [], especesRetirees: [] }, t.options);
      if (avec === null || sans === null) {
        continue;
      }
      expect(avec.periodes.length, `graine ${graine}`).toBe(sans.periodes.length);
      avec.periodes.forEach((p, i) => {
        const q = sans.periodes[i]!;
        expect([p.revenus, p.charges, p.budgetsReserves, p.budgets.depensesDansLesBudgets, p.budgets.depensesHorsBudget, p.budgets.depensesNonAttribuees], `graine ${graine}, période ${i}`).toEqual([
          q.revenus,
          q.charges,
          q.budgetsReserves,
          q.budgets.depensesDansLesBudgets,
          q.budgets.depensesHorsBudget,
          q.budgets.depensesNonAttribuees,
        ]);
      });
      expect(avec.totalDepensesHorsPeriodes).toBe(sans.totalDepensesHorsPeriodes);
    }
  }, DELAI);

  it('les confirmations ne changent QUE la répartition sûr / non confirmé : jamais le reste libre, les dépassements, les restants ni la couverture des déplacements', () => {
    for (let graine = 1; graine <= 1500; graine += 1) {
      const t = tirage(graine);
      const avec = calculerOuNull(t.f, t.b, t.options);
      const sans = calculerOuNull(t.f, { ...t.b, confirmations: [] }, t.options);
      if (avec === null || sans === null) {
        continue;
      }
      const totaux = (r: ResultatBudgets): string =>
        JSON.stringify(
          r.periodes.map((p) => [
            p.resteLibre,
            p.depensesSurResteLibre,
            p.budgets.equation,
            p.incoherences.map((k) => k.code).filter((c) => c !== 'K13').sort(),
            p.budgets.lignes.map((l) => [l.budgetId, l.restant, l.depassement, l.deplacementsEntrants, l.deplacementsSortants, l.deplacementsNonCouverts]),
            p.budgets.deplacements.liste.map((x) => [x.id, x.couvert, x.nonCouvert]),
          ]),
        );
      expect(totaux(avec), `graine ${graine}`).toBe(totaux(sans));
    }
  }, DELAI);

  it('« je garde » ne change AUCUN chiffre : il ne fait que lever l\'alerte K17 du déplacement gardé', () => {
    let essais = 0;
    for (let graine = 1; graine <= 4000 && essais < 400; graine += 1) {
      const t = tirage(graine);
      const r = calculerOuNull(t.f, t.b, t.options);
      if (r === null) {
        continue;
      }
      const k17 = r.periodes.flatMap((p) => p.incoherences.filter((k) => k.code === 'K17'));
      if (k17.length === 0) {
        continue;
      }
      essais += 1;
      const choix = k17.map((k) => ({ genre: 'garder' as const, deplacementId: String(k.donnees['deplacementId']), couvertA: Number(k.donnees['couvert']) }));
      const garde = appliquerChoixDeplacements(t.f, t.b, choix);
      const apres = calculerOuNull(garde.faits, garde.budgets, t.options);
      expect(apres, `graine ${graine}`).not.toBeNull();
      if (apres === null) {
        continue;
      }
      expect(apres.periodes.flatMap((p) => p.incoherences.filter((k) => k.code === 'K17')), `graine ${graine}`).toEqual([]);
      expect(JSON.stringify(apres.periodes.map((p) => [p.budgets.lignes, p.depensesSurResteLibre])), `graine ${graine}`).toBe(JSON.stringify(r.periodes.map((p) => [p.budgets.lignes, p.depensesSurResteLibre])));
      expect(verifierInvariantsDeplacements(garde.faits, garde.budgets, apres), `graine ${graine}`).toEqual([]);
    }
    expect(essais).toBeGreaterThan(100);
  }, DELAI);

  it('le total non confirmé ne change JAMAIS par un déplacement : dans la période des déplacements (sans dépense), il est celui qui y entrait', () => {
    let verifies = 0;
    for (let graine = 1; graine <= 6000; graine += 1) {
      const t = tirage(graine, { surUnePeriode: true, sansDepensesFinales: true });
      const r = calculerOuNull(t.f, { ...t.b, especesRetirees: [] }, t.options);
      if (r === null) {
        continue;
      }
      const derniere = r.periodes.at(-1);
      if (derniere === undefined || derniere.budgets.deplacements.liste.length === 0) {
        continue;
      }
      // L'épargne ne porte rien avant cette période (tous les déplacements sont dans la dernière) ; aucune dépense n'y consomme de sûr.
      const entrant = derniere.budgets.lignes.reduce((total, l) => total + l.cumuleEntrantNonConfirme, 0);
      verifies += 1;
      expect(totalNonConfirme(derniere), `graine ${graine}`).toBe(entrant);
    }
    expect(verifies).toBeGreaterThan(200);
  }, DELAI);
});
