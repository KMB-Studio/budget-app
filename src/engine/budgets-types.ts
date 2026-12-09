// Les faits et les résultats du temps 2B-1 : budgets, dépenses, ventilation, confirmations, doublons, tickets retrouvés.
// Aucun stockage, aucun écran : de simples données. Montants en centimes entiers, dates du calendrier local (AAAA-MM-JJ),
// instants en heure universelle (AAAA-MM-JJTHH:MM:SSZ) puisque le moteur n'a pas d'horloge : il les reçoit comme des faits (T5).
//
// Le moteur ne reçoit JAMAIS de solde bancaire (aucune connexion bancaire) : un budget est une RÉSERVATION dans KOMBIEN, pas de
// l'argent présent sur un compte (R4.14, point 6).

import type { DateCivile } from './dates.ts';
import type { BilanPeriode, Centimes, RapprochementDepense, ResultatMoteur } from './types.ts';

/** Une catégorie rattachée à un budget, sur [depuis, jusqua[ (bornes facultatives) : une catégorie n'a qu'un budget à la fois (R4.12). */
export interface RattachementCategorie {
  categorie: string;
  depuis?: DateCivile | null;
  jusqua?: DateCivile | null;
}

/** La dotation d'un budget, par période, à partir d'une date d'effet qui est le début d'une période. */
export interface DotationDatee {
  dateEffet: DateCivile;
  montant: Centimes;
}

/**
 * Un budget : une dotation par période, un cumulé (ce qui reste d'une période profite à la suivante), des catégories.
 * Le moteur ne connaît pas le nom de la méthode (budget global, personnalisés, mois d'observation, mixte) : ce ne sont que des
 * formes de budgets (R4.15). Un budget abandonné est ARCHIVÉ, jamais supprimé : ses sommes restantes restent affectées (R4.8, R4.13).
 */
export interface Budget {
  id: string;
  libelle: string;
  /** Début de la période à partir de laquelle le budget existe (toujours le début d'une période : jamais au milieu, R4.15.2). */
  debut: DateCivile;
  /** Début de la période où le budget est archivé (plus de dotation ni de dépense), ou absent. */
  archiveLe?: DateCivile | null;
  /** Au moins une version, la première à la date de début. */
  dotations: DotationDatee[];
  categories: RattachementCategorie[];
}

/** Une part d'une dépense ventilée : une catégorie, un montant. Sans catégorie : la part est « hors budget ». */
export interface PartDepense {
  /** Facultatif : par défaut l'identifiant de la dépense (une seule part) ou « dépense#numéro ». */
  id?: string;
  categorie: string | null;
  /** Toujours positif (les remboursements sont du temps 2B-3). */
  montant: Centimes;
  /** Choix de l'utilisateur : cette part est le PAIEMENT de cette échéance de charge (jamais décidé par le moteur, K14). */
  echeanceCle?: string | null;
}

export interface Depense {
  id: string;
  /** Date réelle : le moteur ne la modifie JAMAIS, même quand la dépense est comptée dans la première période (M3). */
  date: DateCivile;
  libelle: string;
  magasin?: string | null;
  /** Total déclaré (facultatif) : s'il diffère de la somme des parts, K2. */
  montant?: Centimes;
  parts: PartDepense[];
  /** Dans la corbeille : récupérable, jamais comptée (R12.5). */
  supprimee?: boolean;
  /** Dernière modification (ou création, ou suppression), en heure universelle : sert à savoir si une confirmation tombe (T5). */
  modifieeLe?: string | null;
  /** Date avant la dernière correction de date (R12.8) : la dépense a pu SORTIR de la couverture d'une confirmation. */
  datePrecedente?: DateCivile | null;
  /** Le ticket retrouvé qui complète cette dépense (R5.8). */
  ticketId?: string | null;
  /**
   * Choix de l'utilisateur pour une dépense datée avant le début du suivi (M3) : la compter dans la première période.
   * Jamais automatique. La dépense garde sa vraie date.
   */
  compterDansLaPremierePeriode?: boolean;
}

/** Un ticket retrouvé après coup : il COMPLÈTE une dépense (magasin, lignes, ventilation), il n'en crée jamais une seconde (R5.8). */
export interface TicketRetrouve {
  id: string;
  date: DateCivile;
  parts: PartDepense[];
  /** Quand le total ou la date du ticket diffèrent de la dépense : le choix de l'utilisateur. Sans choix, rien n'est changé. */
  choix?: 'garder-ma-saisie' | 'prendre-le-ticket';
}

/**
 * « J'ai noté toutes mes dépenses de cette période, jusqu'au … » (R11.10). Valable tant qu'aucune dépense n'a été ajoutée, modifiée
 * ou supprimée dans sa couverture après `faiteLe`. Le moteur ne confirme jamais rien à la place de l'utilisateur.
 */
export interface ConfirmationDepenses {
  id: string;
  /** Début de la période confirmée. */
  periodeDebut: DateCivile;
  /** Dernier jour couvert (inclus), dans la période. Le dernier jour de la période : la période entière est confirmée. */
  jusquau: DateCivile;
  faiteLe: string;
}

export interface FaitsBudgets {
  budgets: Budget[];
  depenses?: Depense[];
  tickets?: TicketRetrouve[];
  confirmations?: ConfirmationDepenses[];
  /** Dépenses que l'utilisateur a confirmées comme DISTINCTES d'une autre (« c'est distinct » : jamais redemandé, R5.10). */
  depensesDistinctes?: string[];
}

/** La nature d'un montant du résultat : ce que KOMBIEN peut vraiment en dire (R4.14, point 6). */
export type NatureMontant = 'reservation' | 'reservation-confirmee' | 'calcule-d-apres-les-saisies' | 'saisi';

export const NATURES_DES_MONTANTS = {
  dotation: 'reservation',
  cumule: 'reservation',
  disponible: 'reservation',
  reellementDisponible: 'reservation-confirmee',
  restant: 'reservation',
  resteLibre: 'calcule-d-apres-les-saisies',
  depenses: 'saisi',
} as const satisfies Record<string, NatureMontant>;

/** Les montants d'un budget pour une période. Tous sont des RÉSERVATIONS dans KOMBIEN : jamais de l'argent sur un compte. */
export interface MontantsBudget {
  budgetId: string;
  libelle: string;
  /** Archivé : plus de dotation ni de dépense, mais les sommes restantes restent affectées et consultables. */
  archive: boolean;
  dotation: Centimes;
  /** Cumulé qui entre dans la période : ce qui restait des périodes précédentes. */
  cumuleEntrant: Centimes;
  cumuleEntrantSur: Centimes;
  cumuleEntrantNonConfirme: Centimes;
  /** Dotation + cumulé (R4.2) : une comptabilité. */
  disponible: Centimes;
  /** Dépenses de la période rangées dans ce budget (toutes, même celles qui dépassent). */
  depense: Centimes;
  /** Ce que la dépense dépasse (R4.5) : payé par le reste libre. Le restant n'est jamais négatif. */
  depassement: Centimes;
  restant: Centimes;
  /** Ce qui reste de sûr : jamais la part non confirmée (R4.14). */
  restantSur: Centimes;
  restantNonConfirme: Centimes;
  /** « Réellement disponible » : la part sûre seulement (confirmée par les dépenses saisies, jamais l'argent d'un compte). */
  reellementDisponible: Centimes;
}

export type ImputationDepense = 'budget' | 'hors-budget' | 'non-attribuee';

/** Une part de dépense comptée dans une période. */
export interface DepensePeriode {
  depenseId: string;
  reference: string;
  libelle: string;
  categorie: string | null;
  montant: Centimes;
  /** La vraie date, jamais modifiée. */
  dateReelle: DateCivile;
  budgetId: string | null;
  imputation: ImputationDepense;
  /** Comptée dans la première période sur le choix de l'utilisateur, alors qu'elle est datée avant le début du suivi (M3). */
  rattacheeALaPremierePeriode: boolean;
}

export type EtatDepenses = 'a-jour' | 'a-jour-jusquau' | 'non-confirmees';

export interface BudgetsPeriode {
  lignes: MontantsBudget[];
  depenses: DepensePeriode[];
  cumulesEntrants: Centimes;
  depensesDansLesBudgets: Centimes;
  depensesHorsBudget: Centimes;
  depassements: Centimes;
  /** Dépenses qu'on ne peut ranger dans aucun budget (K16) : jamais choisies par le moteur. */
  depensesNonAttribuees: Centimes;
  budgetsRestants: Centimes;
  etatDepenses: EtatDepenses;
  confirmeJusquau: DateCivile | null;
  /**
   * L'équation de conservation du temps 2B (T6), vraie au centime quand il y a un reste libre :
   * revenus + cumulés entrants = charges + épargne + dépenses dans les budgets + hors budget + restants + reste libre.
   */
  equation: { gauche: Centimes; droite: Centimes; juste: boolean } | null;
  natures: typeof NATURES_DES_MONTANTS;
}

export interface BilanPeriodeBudgets extends BilanPeriode {
  /**
   * « De paie à paie » et aucune paie reçue : cette période est la période PROVISOIRE que le calcul ouvre au début du suivi (fin
   * seulement prévue, R2.4). Ce n'est pas un cycle de paie : un écran ne la présente jamais comme tel. Les dépenses datées dedans y
   * sont comptées (le reste libre n'est jamais trop optimiste) ; dès que la première paie est saisie, la première période commence à
   * cette paie et les dépenses plus anciennes passent « avant le début du suivi », avec leur vraie date.
   */
  periodeProvisoire: boolean;
  budgets: BudgetsPeriode;
}

export type MotifHorsPeriodes = 'avant-le-debut-du-suivi' | 'apres-les-periodes-calculees';

/** Une dépense qu'aucune période ne contient : acceptée, conservée, listée à part. Jamais perdue, jamais comptée deux fois (M3). */
export interface DepenseHorsPeriodes {
  depenseId: string;
  libelle: string;
  date: DateCivile;
  montant: Centimes;
  parts: { reference: string; categorie: string | null; montant: Centimes }[];
  motif: MotifHorsPeriodes;
  /** Le choix de la compter dans la première période existe (avant le début du suivi seulement). */
  rattachable: boolean;
}

/** Un groupe de dépenses identiques (même date, même total, même libellé ou magasin) : UNE alerte par groupe (R5.10). */
export interface GroupeDoublons {
  depenseIds: string[];
  date: DateCivile;
  total: Centimes;
  libelle: string;
}

export interface PropositionTicket {
  ticketId: string;
  depenseIds: string[];
}

/** Un ticket dont le total ou la date diffèrent de la dépense : c'est à l'utilisateur de choisir, rien n'est changé seul (R5.8.2). */
export interface TicketACommenter {
  depenseId: string;
  ticketId: string;
  totalSaisi: Centimes;
  totalTicket: Centimes;
  dateSaisie: DateCivile;
  dateTicket: DateCivile;
}

/**
 * Une charge ou un crédit SANS catégorie dont l'échéance libre tombe dans une période où une dépense est comptée (K18). UNE entrée par
 * charge, quel que soit le nombre de périodes : un seul geste la lève partout, indiquer sa catégorie.
 */
export interface ChargeSansCategorie {
  regleId: string;
  libelle: string;
  /** Début des périodes rendues « à vérifier » par cette charge. */
  periodes: DateCivile[];
}

export interface ResultatBudgets extends Omit<ResultatMoteur, 'periodes'> {
  periodes: BilanPeriodeBudgets[];
  /** Les charges sans catégorie qui empêchent de vérifier un double comptage (K18), une entrée par charge. */
  chargesSansCategorie: ChargeSansCategorie[];
  /** Les dépenses (ou parts) proposées au rapprochement avec une charge attendue (K14). Le moteur ne rattache jamais seul. */
  rapprochementsDepenses: RapprochementDepense[];
  depensesHorsPeriodes: DepenseHorsPeriodes[];
  totalDepensesHorsPeriodes: Centimes;
  doublons: GroupeDoublons[];
  propositionsTickets: PropositionTicket[];
  ticketsAChoisir: TicketACommenter[];
}

/** Ce que change un changement de budgets, période par période (M2) : l'ancien et le nouveau reste libre, expliqués. */
export interface ChangementDePeriode {
  debut: DateCivile;
  ancienResteLibre: Centimes | null;
  nouveauResteLibre: Centimes | null;
  difference: Centimes | null;
}

export interface ChangementDeBudgets {
  dateEffet: DateCivile;
  /** Les périodes terminées avant la date d'effet donnent EXACTEMENT les mêmes résultats qu'avant, au centime. */
  periodesAnterieuresInchangees: boolean;
  changements: ChangementDePeriode[];
}

/** Ce que l'utilisateur décide pour une dépense : rattacher une part à une échéance, ou la confirmer distincte, un doublon, etc. */
export type ChoixDepense =
  | { genre: 'part'; reference: string; echeanceCle: string | null }
  | { genre: 'doublon'; depenseId: string; reponse: 'doublon' | 'distincte'; le?: string }
  | { genre: 'premiere-periode'; depenseId: string; compter: boolean };
