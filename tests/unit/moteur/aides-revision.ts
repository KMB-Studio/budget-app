// Aides communes aux tests des DÉCISIONS D-C30 À D-C34 (correction des trois anomalies A-1, A-2 et A-3 de la correction D-C29). Ce fichier n'est pas un test.
// TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).
//
// MÉTHODE « TESTS AVANT PROGRAMMATION » : les chiffres attendus viennent d'un calcul à la main sur CP-13 (`docs/temps-2c-scenarios.md`) et des tableaux validés de
// `docs/etape-2c2-d-c29-recette.md` (sections 10 et 11), JAMAIS de la sortie du moteur. CP-13 : janvier 2027, salaire 3 500,00 € le 1er, charges 2 067,68 €,
// épargne prévue 200,00 €, budgets 910,00 €, dépenses 50,00 € (courses) et 25,00 € (hors budget) : argent restant le 22 janvier 1 770,02 € ; reste libre 297,32 €.

import {
  cleEcheance,
  type Centimes,
  type DateCivile,
  type Depense,
  type ExtremiteDeplacement,
  type FaitsBudgets,
  type FaitsMoteur,
  type FaitsReport,
  type OptionsReport,
  type PaiementAnticipe,
  type RealiteDuFait,
  type RegleRecurrente,
  type ResultatFiabilite,
  type StatutEcheance,
  type Versement,
} from '../../../src/engine/index';
import { avecRecus, E, faits, recu } from './aides';
import { budgetsJeuDeDepart, depense } from './aides-budgets';
import { bud, deplacement, EPARGNE } from './aides-deplacements';
import { rembourse } from './aides-remboursements';
import { dateDe, DEPENSES_CP13, JEU_CP13, LE_20, LE_22, type OptionsMonde, PAYES_AU_22, reglesCp13, troisAu } from './aides-anticipes';
import { calculerF, confirmer, FIN, mois, MOIS } from './aides-fiabilite';

export { E, mois, troisAu, LE_22 };

// ───────────────────────────── La réalité financière d'un fait (D-C30 = A) ─────────────────────────────

export const REALITE = {
  charge: { nature: 'charge', sens: 'sortie' },
  credit: { nature: 'credit', sens: 'sortie' },
  epargne: { nature: 'epargne', sens: 'sortie' },
  revenu: { nature: 'revenu', sens: 'entree' },
  rentree: { nature: 'rentree', sens: 'entree' },
  depense: { nature: 'depense', sens: 'sortie' },
  remboursement: { nature: 'remboursement', sens: 'entree' },
} as const satisfies Record<string, RealiteDuFait>;

export const budgetDe = (budgetId: string): ExtremiteDeplacement => ({ genre: 'budget', budgetId });
export const EXTREMITE_EPARGNE: ExtremiteDeplacement = { genre: 'epargne' };

/** Un déplacement : le sens et les extrémités (genre ET identifiant) font partie de sa réalité. */
export const realiteDeplacement = (sens: 'entree' | 'sortie', de: ExtremiteDeplacement, vers: ExtremiteDeplacement): RealiteDuFait => ({ nature: 'deplacement', sens, de, vers });

/** Budget → épargne : une sortie de l'argent restant. */
export const DEPLACEMENT_BUDGET_VERS_EPARGNE = (budgetId = 'courses'): RealiteDuFait => realiteDeplacement('sortie', budgetDe(budgetId), EXTREMITE_EPARGNE);
/** Épargne → budget : une entrée dans l'argent restant. */
export const DEPLACEMENT_EPARGNE_VERS_BUDGET = (budgetId = 'courses'): RealiteDuFait => realiteDeplacement('entree', EXTREMITE_EPARGNE, budgetDe(budgetId));

// ───────────────────────────── Les marqueurs complets (D-C31, D-C34) ─────────────────────────────

export interface ConfirmationComplete {
  faiteLe: DateCivile;
  montant: Centimes;
  dateDuFait: DateCivile;
  realite?: RealiteDuFait;
  revisionFinanciere?: number;
}

/**
 * Un marqueur « payé par anticipation » : `confirmation` (ou `null` = aucune confirmation effective) et le numéro de révision financière COURANT du fait
 * (`revisionDuFait`, posé par l'application ; absent = 0). Les champs facultatifs absents ne sont jamais écrits (les anciennes données n'ont ni empreinte ni numéro).
 */
export function marqueur(confirmation: ConfirmationComplete | null, revisionDuFait?: number): PaiementAnticipe {
  const base = revisionDuFait === undefined ? {} : { revisionFinanciere: revisionDuFait };
  return { ...base, confirmation: confirmation === null ? null : { ...confirmation } } as PaiementAnticipe;
}

/** Une confirmation COMPLÈTE telle que l'étape 3 la produira : montant, date, empreinte de la réalité et numéro courant (D-C31 = A, D-C34). */
export function complete(faiteLe: DateCivile, montant: Centimes, dateDuFait: DateCivile, realite: RealiteDuFait, revision?: number): PaiementAnticipe {
  return marqueur({ faiteLe, montant, dateDuFait, realite, ...(revision === undefined ? {} : { revisionFinanciere: revision }) }, revision);
}

/** Une ancienne confirmation : montant et date seulement (ni empreinte ni numéro). Doit rester valide (D-C31 = A). */
export function ancienne(faiteLe: DateCivile, montant: Centimes, dateDuFait: DateCivile): PaiementAnticipe {
  return marqueur({ faiteLe, montant, dateDuFait });
}

// ───────────────────────────── Un mois de janvier : un versement de 95,00 € « payé par anticipation » rattaché à une échéance ─────────────────────────────

const SANS_ASSURANCE = PAYES_AU_22.filter((id) => id !== 'assurance');

export interface OptionsVersement {
  /** L'échéance (règle) à laquelle le versement de 95,00 € est rattaché (par défaut : « assurance », le jour de son échéance). */
  rattacheA?: string;
  date?: DateCivile;
  montant?: Centimes;
  marqueur?: PaiementAnticipe;
  libelle?: string;
  personne?: string;
  /** Le reste du monde (dépenses, déplacements…). */
  supplementB?: Partial<FaitsBudgets>;
  depenses?: readonly Depense[];
}

/** Le versement de 95,00 € du 22 janvier (CP-13, assurance), éventuellement rattaché à une autre échéance, marqué ou non. */
export function versementAnticipe(o: OptionsVersement = {}): { versement: Versement; statut: StatutEcheance } {
  const regle = o.rattacheA ?? 'assurance';
  const r = recu(regle, dateDe(regle), o.date ?? LE_22, o.montant ?? E('95,00'), { id: 'v-assurance' });
  return {
    ...r,
    versement: {
      ...r.versement,
      ...(o.marqueur === undefined ? {} : { paiementAnticipe: o.marqueur }),
      ...(o.libelle === undefined ? {} : { libelle: o.libelle }),
      ...(o.personne === undefined ? {} : { personne: o.personne }),
    },
  };
}

/** Le monde d'un mois dont le versement « assurance » (95,00 €) est rattaché, marqué et confirmé comme demandé ; tout le reste de CP-13 est payé le jour dit. */
export function mondeVersement(o: OptionsVersement = {}): OptionsMonde {
  return {
    payes: SANS_ASSURANCE,
    versementsEnPlus: [versementAnticipe(o)],
    ...(o.supplementB === undefined ? {} : { supplementB: o.supplementB }),
    ...(o.depenses === undefined ? {} : { depenses: [...o.depenses] }),
  };
}

export const troisVersement = (aujourdhui: DateCivile, o: OptionsVersement = {}) => troisAu(aujourdhui, mondeVersement(o));

/** « J'ai noté toutes mes dépenses » jusqu'au 22 janvier (elle ne confirme JAMAIS un paiement anticipé) : requis pour une borne « au moins ». */
export const A_JOUR_AU_22: Partial<FaitsBudgets> = { confirmations: [confirmer(1, LE_22, '2027-01-22T22:00:00Z')] };

// ───────────────────────────── Plusieurs mois (D-C33) ─────────────────────────────

const deux = (n: number): string => String(n).padStart(2, '0');
export const dateDuMois = (m: number, jour: number): DateCivile => `2027-${deux(m)}-${deux(jour)}`;
export const jourDe = (regleId: string): number => JEU_CP13.find((e) => e.id === regleId)!.jour;
export const cleDuMois = (regleId: string, m: number): string => cleEcheance(regleId, dateDuMois(m, jourDe(regleId)));

export interface OptionsMondeMois {
  /** Le nombre de mois calculés (2 ou 3) ; la date du calcul est le 1er du mois suivant, sauf `aujourdhui`. */
  mois: number;
  /** Un marqueur sur le versement de l'assurance (95,00 €, le 22) de ce mois. */
  assurance?: Readonly<Record<number, PaiementAnticipe>>;
  /** Une prime de 100,00 € (le 18) ce mois, avec son marqueur : une ENTRÉE à confirmer. */
  primes?: Readonly<Record<number, PaiementAnticipe>>;
  /** Les mois où l'assurance n'est pas saisie du tout (une échéance passée non saisie : « attendue », jamais « payée »). */
  sansAssurance?: readonly number[];
  /** Le montant RÉEL payé pour l'assurance de ce mois (par défaut 95,00 €). */
  montantAssurance?: Readonly<Record<number, Centimes>>;
  depensesEnPlus?: readonly Depense[];
  regles?: RegleRecurrente[];
  supplementF?: Partial<FaitsMoteur>;
  faitsReport?: FaitsReport;
  /** Les dépenses sont à jour pour chaque mois (par défaut : oui, tous les mois) ; sinon, les mois listés n'ont AUCUNE confirmation. */
  sansDepensesAJour?: readonly number[];
  aujourdhui?: DateCivile | null;
  niveauCertain?: boolean;
  optionsReport?: OptionsReport;
}

/** Janvier à `mois` : tout CP-13 est reçu ou payé le jour dit, chaque mois ; seuls les faits listés sont marqués ou absents. */
export function mondeMois(o: OptionsMondeMois): { f: FaitsMoteur; b: FaitsBudgets } {
  const liste: { versement: Versement; statut: StatutEcheance }[] = [];
  for (let m = 1; m <= o.mois; m += 1) {
    for (const e of JEU_CP13) {
      if (e.id === 'assurance' && (o.sansAssurance ?? []).includes(m)) {
        continue;
      }
      const date = dateDuMois(m, e.jour);
      const montant = e.id === 'assurance' ? (o.montantAssurance?.[m] ?? E(e.montant)) : E(e.montant);
      const r = recu(e.id, date, date, montant, { id: `v-${e.id}-m${m}` });
      const marque = e.id === 'assurance' ? o.assurance?.[m] : undefined;
      liste.push(marque === undefined ? r : { ...r, versement: { ...r.versement, paiementAnticipe: marque } });
    }
  }
  const primes = Object.entries(o.primes ?? {}).map(([m, marque]) => ({
    id: `prime-${m}`,
    dateReelle: dateDuMois(Number(m), 18),
    montant: E('100,00'),
    libelle: 'Prime',
    paiementAnticipe: marque,
  }));
  const f = avecRecus(faits({ regles: o.regles ?? reglesCp13(), ...o.supplementF, ...(primes.length === 0 ? {} : { rentreesOccasionnelles: primes }) }), liste);
  const b: FaitsBudgets = {
    budgets: budgetsJeuDeDepart(),
    depenses: [...DEPENSES_CP13(), ...(o.depensesEnPlus ?? [])],
    confirmations: Array.from({ length: o.mois }, (_x, i) => i + 1)
      .filter((m) => !(o.sansDepensesAJour ?? []).includes(m))
      .map((m) => confirmer(m, FIN(m), `${FIN(m)}T22:00:00Z`)),
  };
  return { f, b };
}

export function calculerMois(o: OptionsMondeMois): ResultatFiabilite {
  const { f, b } = mondeMois(o);
  const aujourdhui = o.aujourdhui === undefined ? `2027-${deux(o.mois + 1)}-01` : o.aujourdhui;
  return calculerF(f, b, o.faitsReport ?? {}, o.mois, {
    aujourdhui,
    ...(o.niveauCertain === undefined ? {} : { niveauCertain: o.niveauCertain }),
    ...(o.optionsReport === undefined ? {} : { optionsReport: o.optionsReport }),
  });
}

/** Les trois montants du mois `m` du calcul. */
export const troisDuMois = (resultat: ResultatFiabilite, m: number) => mois(resultat, m).fiabiliteDetaillee.trois;

/** Janvier : « le fait de janvier » est un fait de la période, février est la période suivante. */
export { MOIS, FIN };

/** Un fait de la période courante n'est jamais compté deux fois : le même monde, sans AUCUN marqueur (la référence « tout est payé »). */
export const REFERENCE_SANS_MARQUEUR = (nombreDeMois: number, extra: Partial<OptionsMondeMois> = {}): ResultatFiabilite => calculerMois({ mois: nombreDeMois, ...extra });

// ───────────────────────────── Un fait de chaque nature, sa réalité et ses chiffres (CP-13, calcul le 22 janvier, calculés à la main) ─────────────────────────────

export const LE_18 = '2027-01-18';

export interface FaitType {
  nom: string;
  /** La nature listée dans `faitsAConfirmer`. */
  nature: 'revenu' | 'charge' | 'rentree' | 'depense' | 'remboursement' | 'deplacement' | 'epargne';
  /** L'identifiant listé dans `faitsAConfirmer`. */
  id: string;
  date: DateCivile;
  montant: Centimes;
  realite: RealiteDuFait;
  /** L'argent restant quand le fait est RÉALISÉ (confirmation valide) ; et la borne quand il est « à confirmer » (dépenses à jour au 22 janvier). */
  exact: Centimes;
  sans: { etat: 'au-plus' | 'au-moins'; valeur: Centimes };
  options: (paiementAnticipe: PaiementAnticipe) => OptionsMonde;
  /** La confirmation complète, faite le jour du fait (ou à `faiteLe`), avec son numéro éventuel. */
  confirmee: (faiteLe?: DateCivile, revision?: number) => PaiementAnticipe;
  /** Le jour qui précède le fait (une confirmation « avant la date »). */
  veille: DateCivile;
}

const veilleDe = (date: DateCivile): DateCivile => `${date.slice(0, 8)}${deux(Number(date.slice(8)) - 1)}`;

const fait = (f: Omit<FaitType, 'confirmee' | 'veille'>): FaitType => ({
  ...f,
  confirmee: (faiteLe = f.date, revision) => complete(faiteLe, f.montant, f.date, f.realite, revision),
  veille: veilleDe(f.date),
});

/** Les six faits : un versement (charge), un revenu (rattaché au salaire), une rentrée, une dépense, un déplacement, un remboursement. */
export const FAITS_TYPES: readonly FaitType[] = [
  fait({
    nom: 'versement (charge)',
    nature: 'charge',
    id: cleEcheance('assurance', dateDe('assurance')),
    date: LE_22,
    montant: E('95,00'),
    realite: REALITE.charge,
    exact: E('1 770,02'),
    sans: { etat: 'au-plus', valeur: E('1 865,02') },
    options: (m) => mondeVersement({ marqueur: m, supplementB: A_JOUR_AU_22 }),
  }),
  fait({
    nom: 'versement (revenu rattaché au salaire)',
    nature: 'revenu',
    id: cleEcheance('salaire', dateDe('salaire')),
    date: LE_22,
    montant: E('95,00'),
    realite: REALITE.revenu,
    exact: E('1 960,02'),
    sans: { etat: 'au-moins', valeur: E('1 865,02') },
    options: (m) => mondeVersement({ rattacheA: 'salaire', marqueur: m, supplementB: A_JOUR_AU_22 }),
  }),
  fait({
    nom: 'rentrée occasionnelle',
    nature: 'rentree',
    id: 'rentree:prime',
    date: LE_18,
    montant: E('100,00'),
    realite: REALITE.rentree,
    exact: E('1 870,02'),
    sans: { etat: 'au-moins', valeur: E('1 770,02') },
    options: (m) => ({
      supplementF: { rentreesOccasionnelles: [{ id: 'prime', dateReelle: LE_18, montant: E('100,00'), libelle: 'Prime', paiementAnticipe: m }] },
      supplementB: A_JOUR_AU_22,
    }),
  }),
  fait({
    nom: 'dépense',
    nature: 'depense',
    id: 'resto',
    date: LE_20,
    montant: E('40,00'),
    realite: REALITE.depense,
    exact: E('1 730,02'),
    sans: { etat: 'au-plus', valeur: E('1 770,02') },
    options: (m) => ({ depenses: [...DEPENSES_CP13(), depense('resto', LE_20, E('40,00'), 'courses', { paiementAnticipe: m })], supplementB: A_JOUR_AU_22 }),
  }),
  fait({
    nom: 'déplacement (budget → épargne)',
    nature: 'deplacement',
    id: 'mv1',
    date: LE_20,
    montant: E('40,00'),
    realite: DEPLACEMENT_BUDGET_VERS_EPARGNE('courses'),
    exact: E('1 730,02'),
    sans: { etat: 'au-plus', valeur: E('1 770,02') },
    options: (m) => ({ supplementB: { ...A_JOUR_AU_22, deplacements: [deplacement('mv1', LE_20, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: m })] } }),
  }),
  fait({
    nom: 'remboursement',
    nature: 'remboursement',
    id: 'rb1',
    date: LE_20,
    montant: E('50,00'),
    realite: REALITE.remboursement,
    exact: E('1 740,02'),
    sans: { etat: 'au-moins', valeur: E('1 690,02') },
    options: (m) => ({
      depenses: [...DEPENSES_CP13(), depense('optique', '2027-01-10', E('80,00'), 'cadeaux')],
      supplementB: { ...A_JOUR_AU_22, remboursements: [rembourse('rb1', LE_20, E('50,00'), 'optique', { paiementAnticipe: m })] },
    }),
  }),
];

/** Le calcul « à ce jour » (22 janvier par défaut) d'un fait type marqué comme demandé. */
export const troisDuFait = (fx: FaitType, paiementAnticipe: PaiementAnticipe, aujourdhui: DateCivile = LE_22) => troisAu(aujourdhui, fx.options(paiementAnticipe));
