import { createHash } from 'node:crypto';
import type * as MoteurComplet from '../../../src/engine/index';
import type {
  Bon,
  Budget,
  ConfirmationDepenses,
  ConfirmationEcart,
  DeclarationReste,
  Deplacement,
  Depense,
  EspecesRetirees,
  ExtremiteDeplacement,
  FaitsBudgets,
  FaitsMoteur,
  FaitsReport,
  OptionsCalcul,
  PartDepense,
  Remboursement,
  TicketRetrouve,
  TraitementDeficit,
} from '../../../src/engine/index';

// NON-RÉGRESSION DE L'OPTIMISATION PAR INDEXATION (autorisée par le propriétaire le 13 décembre 2026).
// Ce fichier n'est pas un test. Il fournit : (1) une sérialisation CANONIQUE et une empreinte d'un résultat (clés triées, ordre des listes strict,
// -0 distingué de 0), (2) les quatre jeux de simulation SIM-1 à SIM-4 (1, 3, 5 et 10 ans), (3) des « mondes complets » tirés au hasard qui
// utilisent TOUTES les fonctionnalités des temps 2A, 2B et 2C-1 (tickets, bons, remboursements liés, déplacements, confirmations, report).
// Le moteur est un PARAMÈTRE : les empreintes de référence ont été calculées avec le moteur d'avant l'optimisation (merge 6585fb0), le test
// les compare à celles du moteur courant. TOUTES les données sont INVENTÉES, tirées avec des graines fixes.

export type Moteur = Pick<
  typeof MoteurComplet,
  'ajouterJours' | 'ajouterReport' | 'calculerBilansAvecBudgets' | 'calculerBilansAvecReport' | 'cleEcheance' | 'dateDuMois'
>;

// ───────────────────────────── Sérialisation canonique et empreinte ─────────────────────────────

/** Une écriture unique d'un résultat : clés triées, ordre des listes conservé, -0 écrit « -0 », propriété `undefined` = propriété absente. */
export function serialiserCanonique(valeur: unknown): string {
  const morceaux: string[] = [];
  const aller = (x: unknown): void => {
    if (x === null) {
      morceaux.push('null');
      return;
    }
    switch (typeof x) {
      case 'number':
        morceaux.push(Object.is(x, -0) ? '-0' : Number.isFinite(x) ? String(x) : JSON.stringify(String(x)));
        return;
      case 'string':
        morceaux.push(JSON.stringify(x));
        return;
      case 'boolean':
        morceaux.push(x ? 'true' : 'false');
        return;
      case 'undefined':
        morceaux.push('null');
        return;
      case 'object': {
        if (Array.isArray(x)) {
          morceaux.push('[');
          x.forEach((element, i) => {
            if (i > 0) morceaux.push(',');
            aller(element);
          });
          morceaux.push(']');
          return;
        }
        const proto = Object.getPrototypeOf(x) as unknown;
        if (proto !== Object.prototype && proto !== null) {
          throw new Error(`Valeur non sérialisable en canonique (${(x as object).constructor?.name ?? 'objet inconnu'}) : le moteur ne rend que des objets simples.`);
        }
        const objet = x as Record<string, unknown>;
        morceaux.push('{');
        let premier = true;
        for (const cle of Object.keys(objet).sort()) {
          if (objet[cle] === undefined) continue;
          if (!premier) morceaux.push(',');
          premier = false;
          morceaux.push(JSON.stringify(cle), ':');
          aller(objet[cle]);
        }
        morceaux.push('}');
        return;
      }
      default:
        throw new Error(`Valeur non sérialisable en canonique (${typeof x}).`);
    }
  };
  aller(valeur);
  return morceaux.join('');
}

export const empreinte = (valeur: unknown): string => createHash('sha256').update(serialiserCanonique(valeur)).digest('hex').slice(0, 16);

/** Exécute un calcul : son résultat, ou le message de l'erreur du moteur (un refus doit lui aussi rester IDENTIQUE avant et après). */
export function resultatOuErreur<T>(calcul: () => T): T | { erreur: string } {
  try {
    return calcul();
  } catch (e) {
    return { erreur: e instanceof Error ? `${e.name} : ${e.message}` : String(e) };
  }
}

// ───────────────────────────── Graine fixe ─────────────────────────────

export function melangeurNR(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// ───────────────────────────── Les quatre jeux SIM ─────────────────────────────

export const DEFINITIONS_SIM = {
  1: { nom: 'SIM-1', annees: 1, type: 'mensuel', periodes: 12, opsParPeriode: 60 },
  2: { nom: 'SIM-2', annees: 3, type: 'mensuel', periodes: 36, opsParPeriode: 100 },
  3: { nom: 'SIM-3', annees: 5, type: 'paie-a-paie', periodes: 130, opsParPeriode: 80 },
  4: { nom: 'SIM-4', annees: 10, type: 'mensuel', periodes: 120, opsParPeriode: 200 },
} as const;
export type NumeroSim = keyof typeof DEFINITIONS_SIM;

const CATEGORIES_BUDGETS = ['courses', 'vetements', 'carburant', 'achats personnels', 'imprevus', 'loisirs'];
const IDS_BUDGETS = ['b-courses', 'b-vetements', 'b-carburant', 'b-achats', 'b-imprevus', 'b-loisirs'];
const POIDS = [50, 15, 10, 6, 10, 8];

type Regle = FaitsMoteur['regles'][number];

const regleMensuelle = (id: string, nature: string, montant: number, jourDuMois: number, categorie?: string): Regle =>
  ({
    id,
    nature,
    libelle: id,
    ...(categorie ? { categorie } : {}),
    versions: [{ dateEffet: '2020-01-01', montant, precision: 'exact', frequence: { type: 'mensuelle', ancrage: `2020-01-${String(jourDuMois).padStart(2, '0')}` } }],
  }) as unknown as Regle;

const regleFrequence = (id: string, nature: string, montant: number, frequence: Record<string, unknown>, categorie?: string): Regle =>
  ({ id, nature, libelle: id, ...(categorie ? { categorie } : {}), versions: [{ dateEffet: '2020-01-01', montant, precision: 'exact', frequence }] }) as unknown as Regle;

export interface JeuSim {
  numero: NumeroSim;
  f: FaitsMoteur;
  b: FaitsBudgets;
  options: OptionsCalcul;
}

const sommeParts = (parts: readonly PartDepense[]): number => parts.reduce((s, p) => s + p.montant, 0);

/** Les jeux SIM-1 à SIM-4 : mêmes données que les mesures de performance (graine fixe), pour pouvoir comparer avant et après. */
export function genererSim(numero: NumeroSim, moteur: Moteur): JeuSim {
  const { calculerBilansAvecBudgets, cleEcheance, ajouterJours, dateDuMois } = moteur;
  const def = DEFINITIONS_SIM[numero];
  const hasard = melangeurNR(1000 + numero);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const categoriePonderee = (): string => {
    let t = entier(1, 99);
    for (let i = 0; i < POIDS.length; i += 1) {
      t -= POIDS[i]!;
      if (t <= 0) return CATEGORIES_BUDGETS[i]!;
    }
    return CATEGORIES_BUDGETS[0]!;
  };
  const debutSuivi = '2027-01-01';
  const paieAPaie = def.type === 'paie-a-paie';
  const nombreDeJours = paieAPaie ? def.periodes * 14 : 0;
  const finMois = (n: number): string => dateDuMois(2027 + Math.floor((n - 1) / 12), ((n - 1) % 12) + 1, 28);
  const jusquau = paieAPaie ? ajouterJours(debutSuivi, nombreDeJours - 1) : dateDuMois(2027 + def.annees - 1, 12, 31);
  const totalJours = paieAPaie ? nombreDeJours : def.annees * 365;
  const dateAuHasard = (): string => ajouterJours(debutSuivi, entier(0, totalJours - 1));

  const depensesParPeriode = Math.round((def.opsParPeriode * def.periodes * 0.62) / def.periodes);
  const dotationTotale = Math.round((depensesParPeriode * 1700) / 0.6);
  const DOTATIONS = POIDS.map((w) => Math.round((dotationTotale * w) / 99));
  const revenuMensuel = 260000 + Math.round(dotationTotale * 1.1);
  const salaire = paieAPaie
    ? regleFrequence('salaire', 'revenu', Math.round(revenuMensuel / 2), { type: 'personnalisee', chaque: 2, unite: 'semaines', ancrage: debutSuivi })
    : regleMensuelle('salaire', 'revenu', revenuMensuel, 28);
  const regles: Regle[] = [
    salaire,
    regleMensuelle('loyer', 'charge', 110000, 5, 'logement'),
    regleMensuelle('credit-voiture', 'credit', 25000, 5, 'credit'),
    regleFrequence('edf', 'charge', 9000, { type: 'bimestrielle', ancrage: '2020-01-12' }, 'energie'),
    regleMensuelle('mutuelle', 'charge', 8270, 10, 'sante'),
    regleFrequence('assurance-auto', 'charge', 28500, { type: 'trimestrielle', ancrage: '2020-01-15' }, 'assurance'),
    regleMensuelle('internet', 'charge', 3999, 20, 'internet'),
    regleMensuelle('telephone', 'charge', 1999, 20, 'telephone'),
    regleMensuelle('cantine', 'charge', 39000, 3, 'cantine'),
    regleFrequence('taxe', 'charge', 60000, { type: 'semestrielle', ancrage: '2020-03-20' }, 'taxes'),
    regleFrequence('impot', 'charge', 90000, { type: 'annuelle', ancrage: '2020-09-15' }, 'impots'),
    regleFrequence('assurance-habitation', 'charge', 24000, { type: 'annuelle', ancrage: '2020-02-01' }, 'assurance habitation'),
    regleFrequence('abonnement', 'charge', 1299, { type: 'personnalisee', chaque: 30, unite: 'jours', ancrage: '2020-01-02' }, 'abonnements'),
    regleMensuelle('epargne', 'epargne', 20000, 28),
  ];
  const reglagesPeriode = paieAPaie
    ? [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }]
    : def.annees === 1
      ? [{ type: 'mois-civil', dateEffet: '2020-01-01' }]
      : [{ type: 'mois-civil', dateEffet: '2020-01-01' }, { type: 'jour-choisi', jourChoisi: 15, dateEffet: dateDuMois(2027 + Math.floor(def.annees / 2), 1, 1) }];

  const versements: Record<string, unknown>[] = [];
  const statuts: Record<string, unknown>[] = [];
  if (paieAPaie) {
    for (let k = 0; k < def.periodes; k += 1) {
      const nominale = ajouterJours(debutSuivi, 14 * k);
      const cle = cleEcheance('salaire', nominale);
      versements.push({ id: `paie-${k}`, echeanceCle: cle, dateReelle: nominale, montant: Math.round(revenuMensuel / 2) + entier(-2000, 2000) });
      statuts.push({ cle, complete: true });
    }
  } else {
    for (let n = 1; n <= def.periodes; n += 1) {
      const nominale = finMois(n);
      const cle = cleEcheance('salaire', nominale);
      versements.push({ id: `paie-${n}`, echeanceCle: cle, dateReelle: nominale, montant: revenuMensuel + entier(-3000, 3000) });
      statuts.push({ cle, complete: true });
    }
  }
  const completude = {
    revenus: 'complete',
    charges: 'complete',
    epargne: 'complete',
    budgets: [
      { etat: 'a-completer', depuis: '2020-01-01' },
      { etat: 'complete', depuis: ajouterJours(debutSuivi, 60) },
    ],
  };
  const f = { debutSuivi, reglagesPeriode, regles, completude, statuts, versements } as unknown as FaitsMoteur;

  const budgets: Budget[] = IDS_BUDGETS.map((id, i) => ({
    id,
    libelle: id,
    debut: debutSuivi,
    dotations: [{ dateEffet: debutSuivi, montant: DOTATIONS[i]! }],
    categories: [{ categorie: CATEGORIES_BUDGETS[i]! }],
  })) as unknown as Budget[];

  const total = def.opsParPeriode * def.periodes;
  const nbDepenses = Math.round(total * 0.62);
  const nbDeplacements = Math.round(total * 0.2);
  const nbRemboursements = Math.round(total * 0.12);
  const nbBons = Math.round(total * 0.03);
  const instant = (date: string, h: number): string => `${date}T${String(h).padStart(2, '0')}:00:00Z`;

  const depenses: Depense[] = [];
  for (let i = 0; i < nbDepenses; i += 1) {
    const date = dateAuHasard();
    const hors = hasard() < 0.08;
    const categorie = hors ? 'divers' : categoriePonderee();
    const montant = entier(200, 3200);
    if (hasard() < 0.12) {
      const a = Math.max(100, Math.floor(montant / 3));
      depenses.push({ id: `d${i}`, date, libelle: `d${i}`, parts: [{ categorie, montant: a }, { categorie: categoriePonderee(), montant: montant - a }] });
    } else {
      depenses.push({ id: `d${i}`, date, libelle: `d${i}`, parts: [{ categorie, montant }] });
    }
  }
  for (let k = 0; k < Math.min(8, depenses.length); k += 1) {
    const d = depenses[k]!;
    d.date = ajouterJours(debutSuivi, entier(1, 80));
    d.datePrecedente = ajouterJours(d.date, -entier(2, 20));
    d.modifieeLe = instant(ajouterJours(d.date, 40), 12);
  }

  const bons: Bon[] = [];
  const achetes = new Set<string>();
  for (let k = 0; k < nbBons; k += 1) {
    const achat = depenses[entier(0, depenses.length - 1)]!;
    const montantBon = Math.min(2000, sommeParts(achat.parts));
    const usage = depenses[entier(0, depenses.length - 1)]!;
    const totalUsage = sommeParts(usage.parts);
    if (usage === achat || usage.paiementsParBon !== undefined || achetes.has(achat.id) || totalUsage <= montantBon + 100 || usage.parts.length !== 1) {
      continue;
    }
    const id = `bon${k}`;
    achetes.add(achat.id);
    bons.push({ id, libelle: id, origine: 'achete', montant: montantBon, date: achat.date, depenseAchatId: achat.id });
    usage.montant = totalUsage;
    usage.parts = [{ categorie: usage.parts[0]!.categorie, montant: totalUsage - montantBon }];
    usage.paiementsParBon = [{ bonId: id, montant: montantBon }];
    if (usage.date < achat.date) usage.date = ajouterJours(achat.date, 1);
  }

  const remboursements: Remboursement[] = [];
  const rembourse = new Map<string, number>();
  for (let k = 0; k < nbRemboursements; k += 1) {
    const d = depenses[entier(0, depenses.length - 1)]!;
    const cout = sommeParts(d.parts);
    const deja = rembourse.get(d.id) ?? 0;
    if (cout - deja < 200) continue;
    const montant = Math.min(cout - deja, entier(200, Math.max(200, Math.floor(cout / 2))));
    rembourse.set(d.id, deja + montant);
    remboursements.push({ id: `r${k}`, date: ajouterJours(d.date, entier(0, 40)), montant, depenseIds: [d.id] });
  }

  const deplacements: Deplacement[] = [];
  const extremite = (borneBudget: boolean): ExtremiteDeplacement => {
    const tirage = hasard();
    if (tirage < 0.45) return { genre: 'budget', budgetId: IDS_BUDGETS[CATEGORIES_BUDGETS.indexOf(categoriePonderee())]! };
    if (tirage < 0.8) return { genre: 'reste-libre' };
    return borneBudget ? { genre: 'reste-libre' } : { genre: 'epargne' };
  };
  const meme = (a: ExtremiteDeplacement, b: ExtremiteDeplacement): boolean => JSON.stringify(a) === JSON.stringify(b) || (a.genre !== 'budget' && a.genre === b.genre);
  const ajouterDeplacement = (date: string): void => {
    const de = extremite(false);
    let vers = extremite(false);
    for (let essai = 0; essai < 5 && meme(de, vers); essai += 1) vers = extremite(false);
    if (meme(de, vers)) vers = { genre: 'budget', budgetId: IDS_BUDGETS[0]! };
    if (de.genre === 'budget' && vers.genre === 'budget' && de.budgetId === vers.budgetId) vers = { genre: 'reste-libre' };
    deplacements.push({ id: `m${deplacements.length}`, date, montant: entier(200, Math.max(300, Math.round(dotationTotale / 40))), de, vers });
  };
  let restants = nbDeplacements;
  const grappes: { date: string; n: number }[] = [];
  for (let p = 5; p < def.periodes && restants > 8; p += 6) {
    const n = p % 20 === 5 ? entier(7, 9) : entier(4, 6);
    const date = ajouterJours(debutSuivi, Math.floor((p * totalJours) / def.periodes) + entier(0, 10));
    grappes.push({ date, n });
    restants -= n;
  }
  for (const g of grappes) for (let i = 0; i < g.n; i += 1) ajouterDeplacement(g.date);
  while (deplacements.length < nbDeplacements) ajouterDeplacement(dateAuHasard());

  const confirmations: ConfirmationDepenses[] = [];
  const f0 = calculerBilansAvecBudgets(f, { budgets }, { jusquau, aujourdhui: jusquau });
  f0.periodes.forEach((bilan, i) => {
    if (i % 3 === 1 && i < f0.periodes.length - 1) {
      const milieu = ajouterJours(bilan.periode.debut, Math.floor(bilan.periode.nombreDeJours / 2));
      confirmations.push({ id: `c${i}`, periodeDebut: bilan.periode.debut, jusquau: milieu, faiteLe: instant(ajouterJours(milieu, 1), 20) });
    }
  });

  return { numero, f, b: { budgets, depenses, deplacements, remboursements, bons, confirmations }, options: { jusquau, aujourdhui: jusquau } };
}

/** Des faits de report réalistes pour un jeu SIM (déclarations tous les six périodes, un « ne pas reporter », des confirmations d'écart). */
export function faitsDeReportSim(base: ReturnType<Moteur['calculerBilansAvecBudgets']>, moteur: Moteur): FaitsReport {
  const declarations: DeclarationReste[] = [];
  const traitementsDeficit: TraitementDeficit[] = [];
  const confirmationsEcart: ConfirmationEcart[] = [];
  let nonReporte = false;
  let premiereDeclarationFaite = false;
  base.periodes.forEach((bilan, i) => {
    const debut = bilan.periode.debut;
    if (!premiereDeclarationFaite && bilan.resteLibre !== null && !bilan.periode.previsionnelle) {
      declarations.push({ id: `decl-depart-${i}`, periodeDebut: debut, montant: bilan.resteLibre, ajustement: null, motif: null, faiteLe: '2029-12-31T10:00:00Z' });
      premiereDeclarationFaite = true;
    }
    if (i % 6 === 5 && !bilan.periode.previsionnelle) {
      const courant = moteur.ajouterReport(base, { declarations, traitementsDeficit, confirmationsEcart });
      const calcule = courant.periodes[i]?.report.calculeAvantDeclaration ?? null;
      if (calcule !== null) {
        declarations.push({
          id: `decl-${i}`,
          periodeDebut: debut,
          montant: calcule - 5_000,
          ajustement: -5_000,
          motif: 'depenses-non-saisies',
          faiteLe: `2030-01-${String(1 + (i % 28)).padStart(2, '0')}T10:00:00Z`,
        });
      }
    }
    if (!nonReporte && bilan.resteLibre !== null && bilan.resteLibre < 0) {
      traitementsDeficit.push({ id: `nr-${i}`, periodeDebut: debut, montant: Math.max(1, Math.floor(-bilan.resteLibre / 2)), motif: 'couvert-autrement-hors-kombien' });
      nonReporte = true;
    }
    if (i % 17 === 9) {
      confirmationsEcart.push({ id: `conf-${i}`, periodeDebut: debut });
    }
  });
  return { declarations, traitementsDeficit, confirmationsEcart };
}

/** Les empreintes d'un jeu SIM : le calcul complet, avec report, et les trois gestes de la mesure zéro (correction ancienne, ajout, confirmation). */
export function empreintesSim(numero: NumeroSim, moteur: Moteur, avecGestes: boolean): Record<string, string> {
  const jeu = genererSim(numero, moteur);
  const { f, b, options } = jeu;
  const { calculerBilansAvecBudgets, calculerBilansAvecReport, ajouterJours } = moteur;
  const base = calculerBilansAvecBudgets(f, b, options);
  const sortie: Record<string, string> = { budgets: empreinte(base) };
  const faitsReport = faitsDeReportSim(base, moteur);
  sortie['report'] = empreinte(calculerBilansAvecReport(f, b, faitsReport, options));
  if (avecGestes) {
    const ancienne = (b.depenses ?? []).find((d) => d.date <= '2027-01-31' && d.parts.length === 1) ?? (b.depenses ?? [])[0]!;
    const bCorrige: FaitsBudgets = {
      ...b,
      depenses: (b.depenses ?? []).map((d) =>
        d.id === ancienne.id
          ? { ...d, parts: [{ ...d.parts[0]!, montant: d.parts[0]!.montant + 1234 }], datePrecedente: d.date, date: ajouterJours(d.date, 3), modifieeLe: '2027-01-20T10:00:00Z' }
          : d,
      ),
    };
    sortie['correctionAncienne'] = empreinte(calculerBilansAvecBudgets(f, bCorrige, options));
    const bAjout: FaitsBudgets = {
      ...b,
      depenses: [...(b.depenses ?? []), { id: 'nouvelle', date: options.jusquau, libelle: 'nouvelle', parts: [{ categorie: 'courses', montant: 2345 }], modifieeLe: `${options.jusquau}T18:00:00Z` }],
    };
    sortie['ajoutPeriodeEnCours'] = empreinte(calculerBilansAvecBudgets(f, bAjout, options));
    const milieu = base.periodes[Math.floor(base.periodes.length / 2)]!.periode;
    const bConf: FaitsBudgets = {
      ...b,
      confirmations: [...(b.confirmations ?? []), { id: 'milieu', periodeDebut: milieu.debut, jusquau: ajouterJours(milieu.debut, 10), faiteLe: `${ajouterJours(milieu.debut, 12)}T20:00:00Z` }],
    };
    sortie['confirmationAuMilieu'] = empreinte(calculerBilansAvecBudgets(f, bConf, options));
  }
  return sortie;
}

// ───────────────────────────── Les « mondes complets » tirés au hasard ─────────────────────────────

export interface MondeComplet {
  f: FaitsMoteur;
  b: FaitsBudgets;
  options: OptionsCalcul;
  /** Les débuts des périodes (calculés avec le moteur donné) pour tirer des faits de report ; vide si le calcul est refusé. */
  debuts: string[];
}

const CATEGORIES_MONDE = ['courses', 'loisirs', 'imprevus', 'cadeaux', 'divers', null, 'logement', 'sante'] as const;

/**
 * Un monde au hasard qui exerce tout ce que touche l'optimisation : dépenses ventilées, tickets retrouvés (proposés, liés, avec écart),
 * bons et avoirs (K11), remboursements de toutes sortes (une dépense, deux dépenses K8, aucune, introuvable, charge, hors période, supprimé,
 * « pour cette part »), déplacements (même jour, annulés, « je garde »), espèces, confirmations, doublons, parts qui paient une échéance.
 */
export function tirerMondeComplet(graine: number, moteur: Moteur): MondeComplet {
  const { ajouterJours, cleEcheance, dateDuMois } = moteur;
  const hasard = melangeurNR(7_000_000 + graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const choisir = <T,>(liste: readonly T[]): T => liste[Math.floor(hasard() * liste.length)]!;
  const chance = (p: number): boolean => hasard() < p;
  const debutSuivi = '2027-01-01';
  const mois = entier(3, 6);
  const jusquau = dateDuMois(2027, mois, 28);
  const totalJours = (mois - 1) * 30 + 28;
  const date = (min = -10, max = totalJours + 6): string => ajouterJours(debutSuivi, entier(min, max));
  const instant = (d: string, h: number): string => `${d}T${String(h).padStart(2, '0')}:00:00Z`;
  const jourDuMois = (m: number, j: number): string => dateDuMois(2027, m, j);

  const regles: Regle[] = [
    regleMensuelle('salaire', 'revenu', 250_000 + entier(0, 20_000), 28),
    regleMensuelle('loyer', 'charge', 80_000, 5, 'logement'),
    regleMensuelle('mutuelle', 'charge', 5_000, 10, 'sante'),
    regleMensuelle('credit', 'credit', 20_000, 15, 'credit'),
    regleFrequence('edf', 'charge', 9_000, { type: 'bimestrielle', ancrage: '2020-01-12' }, 'energie'),
    regleMensuelle('epargne', 'epargne', 15_000, 28),
  ];
  const versements: Record<string, unknown>[] = [];
  const statuts: Record<string, unknown>[] = [];
  for (let m = 1; m <= mois; m += 1) {
    const nominale = jourDuMois(m, 28);
    const cle = cleEcheance('salaire', nominale);
    versements.push({ id: `paie-${m}`, echeanceCle: cle, dateReelle: nominale, montant: 250_000 + entier(-3000, 3000) });
    statuts.push({ cle, complete: true });
    if (chance(0.35)) {
      versements.push({ id: `loyer-${m}`, echeanceCle: cleEcheance('loyer', jourDuMois(m, 5)), dateReelle: jourDuMois(m, 5 + entier(0, 3)), montant: 80_000 });
    }
  }
  const completude = {
    revenus: 'complete',
    charges: 'complete',
    epargne: 'complete',
    budgets: chance(0.5) ? 'complete' : [{ etat: 'a-completer', depuis: '2020-01-01' }, { etat: 'complete', depuis: ajouterJours(debutSuivi, entier(20, 70)) }],
  };
  const f = {
    debutSuivi,
    reglagesPeriode: [{ type: 'mois-civil', dateEffet: '2020-01-01' }],
    regles,
    completude,
    statuts,
    versements,
  } as unknown as FaitsMoteur;

  const idsBudgets = ['b0', 'b1', 'b2'];
  const budgets: Budget[] = [
    { id: 'b0', libelle: 'b0', debut: debutSuivi, dotations: [{ dateEffet: debutSuivi, montant: entier(30_000, 80_000) }], categories: [{ categorie: 'courses' }] },
    { id: 'b1', libelle: 'b1', debut: debutSuivi, dotations: [{ dateEffet: debutSuivi, montant: entier(10_000, 40_000) }], categories: [{ categorie: 'loisirs' }, { categorie: 'cadeaux' }] },
    { id: 'b2', libelle: 'b2', debut: debutSuivi, dotations: [{ dateEffet: debutSuivi, montant: entier(5_000, 25_000) }], categories: [{ categorie: 'imprevus' }] },
  ] as unknown as Budget[];
  if (chance(0.4)) {
    (budgets[0] as { dotations: { dateEffet: string; montant: number }[] }).dotations.push({ dateEffet: jourDuMois(Math.min(3, mois), 1), montant: entier(30_000, 90_000) });
  }

  const nombreDepenses = entier(18, 42);
  const depenses: Depense[] = [];
  const magasins = ['Alpha', 'Beta', null, null] as const;
  for (let i = 0; i < nombreDepenses; i += 1) {
    const d = date();
    const nbParts = chance(0.25) ? entier(2, 3) : 1;
    const parts: PartDepense[] = [];
    for (let p = 0; p < nbParts; p += 1) {
      parts.push({ categorie: choisir(CATEGORIES_MONDE), montant: entier(150, 6_000) });
    }
    const depense: Depense = { id: `d${i}`, date: d, libelle: `dépense ${i}`, magasin: choisir(magasins), parts };
    if (chance(0.07)) depense.montant = sommeParts(parts) + entier(-300, 300);
    if (chance(0.06)) depense.supprimee = true;
    if (chance(0.1)) {
      depense.datePrecedente = ajouterJours(d, -entier(1, 20));
      depense.modifieeLe = instant(ajouterJours(d, entier(0, 30)), entier(8, 20));
    }
    if (d < debutSuivi && chance(0.3)) depense.compterDansLaPremierePeriode = true;
    if (chance(0.04)) {
      const m = entier(1, mois);
      parts[0] = { ...parts[0]!, categorie: 'logement', echeanceCle: cleEcheance('loyer', jourDuMois(m, 5)) };
    }
    depenses.push(depense);
  }
  // Des doublons (même date, même total, même magasin), certains confirmés « distincts ».
  const depensesDistinctes: string[] = [];
  const copies: Depense[] = [];
  depenses.forEach((d, i) => {
    if (chance(0.08)) {
      const copie: Depense = { ...d, id: `dd${i}`, libelle: `copie ${i}`, parts: d.parts.map((p) => ({ categorie: p.categorie, montant: p.montant })), magasin: d.magasin ?? 'Alpha' };
      delete copie.supprimee;
      delete copie.paiementsParBon;
      delete copie.ticketId;
      copies.push(copie);
      if (chance(0.4)) depensesDistinctes.push(chance(0.5) ? copie.id : d.id);
    }
  });
  depenses.push(...copies);

  // Des tickets : proposés (même date, même total), liés à une dépense (avec ou sans écart), avec ou sans choix.
  const tickets: TicketRetrouve[] = [];
  depenses.forEach((d, i) => {
    if (!chance(0.2)) return;
    const total = sommeParts(d.parts);
    const memeTotal = chance(0.7);
    const memeDate = chance(0.8);
    const parts: PartDepense[] = [{ categorie: d.parts[0]!.categorie, montant: Math.max(1, memeTotal ? total : total + entier(-400, 400)) }];
    const ticket: TicketRetrouve = { id: `t${i}`, date: memeDate ? d.date : ajouterJours(d.date, entier(1, 3)), parts };
    if (chance(0.25)) ticket.choix = choisir(['garder-ma-saisie', 'prendre-le-ticket'] as const);
    tickets.push(ticket);
    if (chance(0.55)) d.ticketId = ticket.id;
  });
  if (depenses.length >= 2 && tickets.length >= 1 && chance(0.1)) depenses[1]!.ticketId = tickets[0]!.id; // un ticket rattaché à plusieurs dépenses (K8)

  // Des bons et des avoirs.
  const bons: Bon[] = [];
  const nombreBons = entier(0, 3);
  for (let k = 0; k < nombreBons; k += 1) {
    const origine = choisir(['achete', 'cadeau', 'avoir-de-retour'] as const);
    const montant = entier(500, 4_000);
    const achat = choisir(depenses);
    const bon: Bon = { id: `bon${k}`, libelle: `bon ${k}`, origine, montant, date: date(0, totalJours) };
    if (origine === 'achete') bon.depenseAchatId = chance(0.8) ? achat.id : chance(0.5) ? null : 'fantome';
    if (origine === 'avoir-de-retour') bon.depenseOrigineId = achat.id;
    bons.push(bon);
    const usage = choisir(depenses.filter((d) => d.paiementsParBon === undefined && d.parts.length === 1));
    if (usage !== undefined && chance(0.85)) {
      const paye = chance(0.1) ? montant + entier(1, 500) : Math.min(montant, entier(100, 3_000));
      const totalTicket = sommeParts(usage.parts) + paye;
      usage.montant = totalTicket;
      usage.paiementsParBon = [{ bonId: bon.id, montant: paye }];
      // Des usages en plus du même bon (par d'autres dépenses) : leur total peut dépasser le bon (K11), ce qui n'était pas couvert au premier jet
      // (trou trouvé par mutation : seules les dépenses uniques d'un bon étaient tirées).
      const usagesEnPlus = chance(0.35) ? entier(1, 2) : 0;
      let deja = paye;
      for (let u = 0; u < usagesEnPlus; u += 1) {
        const autre = choisir(depenses.filter((d) => d.paiementsParBon === undefined && d.parts.length === 1));
        if (autre === undefined) break;
        const payeEnPlus = Math.min(Math.max(100, montant - deja + (chance(0.4) ? entier(1, 300) : 0)), entier(100, 3_000));
        deja += payeEnPlus;
        autre.montant = sommeParts(autre.parts) + payeEnPlus;
        autre.paiementsParBon = [{ bonId: bon.id, montant: payeEnPlus }];
      }
    } else if (chance(0.5)) {
      bon.supprime = true;
    }
  }

  // Des remboursements de toutes sortes.
  const remboursements: Remboursement[] = [];
  const nombreRemboursements = entier(0, 13);
  for (let k = 0; k < nombreRemboursements; k += 1) {
    const d = choisir(depenses);
    const r: Remboursement = { id: `r${k}`, date: ajouterJours(d.date, entier(-3, 45)), montant: entier(100, Math.max(120, sommeParts(d.parts))) };
    const genre = hasard();
    if (genre < 0.55) {
      r.depenseIds = [d.id];
      if (d.parts.length > 1 && d.ticketId == null && chance(0.3)) r.partReference = `${d.id}#${entier(1, d.parts.length)}`;
    } else if (genre < 0.62) {
      r.depenseIds = [d.id, (depenses.find((x) => x.id !== d.id && hasard() < 0.5) ?? depenses.find((x) => x.id !== d.id)!).id];
    } else if (genre < 0.7) {
      // aucune dépense liée
    } else if (genre < 0.75) {
      r.depenseIds = ['introuvable'];
    } else if (genre < 0.9) {
      const m = entier(1, mois);
      r.echeanceCle = cleEcheance(choisir(['loyer', 'mutuelle'] as const), jourDuMois(m, choisir([5, 10] as const)));
      r.date = jourDuMois(entier(1, mois), entier(1, 27));
    } else if (genre < 0.93) {
      r.echeanceCle = 'inconnue@2027-01-05';
    } else {
      r.depenseIds = [d.id];
      r.date = ajouterJours(jusquau, entier(1, 40));
    }
    if (chance(0.06)) r.supprime = true;
    if (chance(0.12)) r.modifieeLe = instant(ajouterJours(r.date, entier(0, 20)), entier(8, 20));
    remboursements.push(r);
  }

  // Parfois, un fait invalide : le refus du moteur (son message exact) doit lui aussi rester identique.
  if (remboursements.length > 0 && chance(0.03)) remboursements.push({ ...remboursements[0]! });

  // Des déplacements, dont des journées chargées.
  const deplacements: Deplacement[] = [];
  const extremite = (): ExtremiteDeplacement => {
    const t = hasard();
    if (t < 0.5) return { genre: 'budget', budgetId: choisir(idsBudgets) };
    if (t < 0.8) return { genre: 'reste-libre' };
    return { genre: 'epargne' };
  };
  const nombreDeplacements = entier(0, 11);
  for (let k = 0; k < nombreDeplacements; k += 1) {
    const de = extremite();
    let vers = extremite();
    for (let essai = 0; essai < 6 && (JSON.stringify(de) === JSON.stringify(vers) || (de.genre !== 'budget' && de.genre === vers.genre)); essai += 1) vers = extremite();
    if (JSON.stringify(de) === JSON.stringify(vers)) continue;
    const jour = deplacements.length > 0 && chance(0.35) ? deplacements[entier(0, deplacements.length - 1)]!.date : date(0, totalJours);
    const dep: Deplacement = { id: `m${k}`, date: jour, montant: entier(200, 15_000), de, vers };
    if (de.genre === 'reste-libre' && vers.genre === 'epargne' && chance(0.3)) dep.echeanceCle = cleEcheance('epargne', jourDuMois(entier(1, mois), 28));
    if (chance(0.08)) dep.annule = true;
    if (chance(0.06)) dep.gardeCouvertA = entier(0, 5_000);
    deplacements.push(dep);
  }
  const especesRetirees: EspecesRetirees[] = [];
  for (let k = entier(0, 2); k > 0; k -= 1) especesRetirees.push({ id: `e${k}`, date: date(0, totalJours), montant: entier(1_000, 10_000), ...(chance(0.2) ? { annule: true } : {}) });

  const confirmations: ConfirmationDepenses[] = [];
  for (let k = entier(0, 3); k > 0; k -= 1) {
    const m = entier(1, mois);
    const debut = jourDuMois(m, 1);
    const jusqua = jourDuMois(m, entier(10, 28));
    confirmations.push({ id: `c${k}`, periodeDebut: debut, jusquau: jusqua, faiteLe: instant(ajouterJours(jusqua, entier(0, 25)), entier(8, 20)) });
  }

  const b: FaitsBudgets = {
    budgets,
    depenses,
    tickets,
    confirmations,
    depensesDistinctes,
    deplacements,
    especesRetirees,
    remboursements,
    bons,
  };
  return { f, b, options: { jusquau, aujourdhui: jusquau }, debuts: [] };
}

/** Des faits de report tirés au hasard sur les débuts de périodes d'un monde (déclarations, « ne pas reporter », confirmations d'écart). */
export function tirerFaitsReportNR(graine: number, debuts: readonly string[]): FaitsReport {
  const hasard = melangeurNR(9_000_000 + graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const choisir = <T,>(liste: readonly T[]): T => liste[Math.floor(hasard() * liste.length)]!;
  const declarations: DeclarationReste[] = [];
  const traitementsDeficit: TraitementDeficit[] = [];
  const confirmationsEcart: ConfirmationEcart[] = [];
  let compteur = 0;
  for (const debut of debuts) {
    if (hasard() < 0.3) {
      const tirage = hasard();
      const ajustement = tirage < 0.4 ? null : tirage < 0.55 ? 0 : entier(-15_000, 15_000) || 1;
      declarations.push({
        id: `d${compteur++}`,
        periodeDebut: debut,
        montant: entier(-50_000, 120_000),
        ajustement,
        motif: ajustement === null || ajustement === 0 ? null : choisir(['depenses-non-saisies', 'revenu-non-saisi', 'erreur-de-saisie', 'autre'] as const),
        faiteLe: choisir(['2027-12-01T10:00:00Z', '2027-12-02T09:00:00Z', '2027-12-03T18:30:00Z']),
        ...(hasard() < 0.15 ? { annulee: true } : {}),
      });
    }
    if (hasard() < 0.2) {
      traitementsDeficit.push({
        id: `n${compteur++}`,
        periodeDebut: debut,
        montant: entier(1, 40_000),
        motif: choisir(['couvert-autrement-hors-kombien', 'montant-saisi-par-erreur', 'autre'] as const),
        ...(hasard() < 0.15 ? { annule: true } : {}),
      });
    }
    if (hasard() < 0.2) confirmationsEcart.push({ id: `c${compteur++}`, periodeDebut: debut, ...(hasard() < 0.15 ? { annulee: true } : {}) });
  }
  return { declarations, traitementsDeficit, confirmationsEcart };
}

/** L'empreinte d'un monde : budgets seuls ET report, ou le message exact du refus. Une seule empreinte par monde et par moteur. */
export function empreinteMonde(graine: number, moteur: Moteur): { empreinte: string; refuse: boolean; periodes: number; couverture: string[] } {
  const monde = tirerMondeComplet(graine, moteur);
  const budgets = resultatOuErreur(() => moteur.calculerBilansAvecBudgets(monde.f, monde.b, monde.options));
  if ('erreur' in budgets) {
    return { empreinte: empreinte({ budgets }), refuse: true, periodes: 0, couverture: [] };
  }
  const faitsReport = tirerFaitsReportNR(graine, budgets.periodes.map((p) => p.periode.debut));
  const report = resultatOuErreur(() => moteur.calculerBilansAvecReport(monde.f, monde.b, faitsReport, monde.options));
  const couverture: string[] = [];
  if (budgets.propositionsTickets.length > 0) couverture.push('tickets-proposes');
  if (budgets.ticketsAChoisir.length > 0) couverture.push('tickets-a-choisir');
  if (budgets.coutsNets.length > 0) couverture.push('couts-nets');
  if (budgets.coutsNetsCharges.length > 0) couverture.push('couts-nets-charges');
  if (budgets.credits.length > 0) couverture.push('credits-de-bons');
  if (budgets.doublons.length > 0) couverture.push('doublons');
  if (budgets.remboursementsHorsPeriodes.length > 0) couverture.push('remboursements-hors-periodes');
  if (budgets.periodes.some((p) => p.incoherences.some((k) => k.code === 'K8'))) couverture.push('K8');
  if (budgets.periodes.some((p) => p.incoherences.some((k) => k.code === 'K11'))) couverture.push('K11');
  if (budgets.periodes.some((p) => p.incoherences.some((k) => k.code === 'K17'))) couverture.push('K17');
  if (budgets.periodes.some((p) => p.avertissements.some((a) => a.code === 'A1'))) couverture.push('A1');
  if (budgets.periodes.some((p) => p.budgets.remboursements.liste.length > 0)) couverture.push('remboursements-dans-une-periode');
  return { empreinte: empreinte({ budgets, report }), refuse: false, periodes: budgets.periodes.length, couverture };
}
