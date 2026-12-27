// Les faits et les résultats du temps 2B : budgets, dépenses, ventilation, confirmations, doublons, tickets retrouvés (2B-1) et
// déplacements d'argent (2B-2).
// Aucun stockage, aucun écran : de simples données. Montants en centimes entiers, dates du calendrier local (AAAA-MM-JJ),
// instants en heure universelle (AAAA-MM-JJTHH:MM:SSZ) puisque le moteur n'a pas d'horloge : il les reçoit comme des faits (T5).
//
// Le moteur ne reçoit JAMAIS de solde bancaire (aucune connexion bancaire) : un budget est une RÉSERVATION dans KOMBIEN, pas de
// l'argent présent sur un compte (R4.14, point 6).

import type { DateCivile } from './dates.ts';
import type { BilanPeriode, CandidatRapprochement, Centimes, PaiementAnticipe, RapprochementDepense, ResultatMoteur } from './types.ts';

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
  /**
   * Correction D-C29 : cette dépense est déclarée payée PAR ANTICIPATION. Tant que le paiement n'est pas confirmé effectivement, elle n'est pas comptée comme
   * réalisée dans l'argent restant à ce jour (le reste libre ne change pas). La confirmation porte sur le TOTAL de la dépense (somme de ses parts).
   */
  paiementAnticipe?: PaiementAnticipe;
  /**
   * Temps 2B-3 (R9.6, R9.8, M13) : ce que des bons d'achat ou des avoirs ont payé de cette dépense. `montant` reste le TOTAL du ticket ; les
   * parts sont l'ARGENT RÉELLEMENT PAYÉ (total − bons). Un bon n'est jamais une baisse de prix ni une seconde dépense.
   */
  paiementsParBon?: PaiementParBon[];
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
  /** Liens explicites d'une occurrence à son budget de provision. Aucun rattachement par libellé. */
  liensProvisions?: import('./provisions.ts').LienProvision[];
  /** Déclarations uniques de réservations initiales, distinctes des flux. */
  cumulsInitiauxProvisions?: import('./provisions.ts').CumulInitialProvision[];
  depenses?: Depense[];
  tickets?: TicketRetrouve[];
  confirmations?: ConfirmationDepenses[];
  /** Dépenses que l'utilisateur a confirmées comme DISTINCTES d'une autre (« c'est distinct » : jamais redemandé, R5.10). */
  depensesDistinctes?: string[];
  /** Temps 2B-2 : les déplacements d'argent (reste libre, budgets, épargne). Facultatif : sans eux, rien ne change. */
  deplacements?: Deplacement[];
  /** Temps 2B-2 : de l'argent liquide pris au distributeur. Aucun effet sur aucun calcul, aucune dépense créée (S-47). */
  especesRetirees?: EspecesRetirees[];
  /** Temps 2B-2 : déplacements vers l'épargne que l'utilisateur a confirmés DISTINCTS d'un versement prévu (« c'est distinct », K15). */
  deplacementsDistincts?: string[];
  /** Temps 2B-3 : les remboursements (M8). Facultatif : sans eux, rien ne change. */
  remboursements?: Remboursement[];
  /** Temps 2B-3 : les bons d'achat et avoirs. Facultatif : sans eux, rien ne change. */
  bons?: Bon[];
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
  /** Part du cumul issue de la déclaration initiale, jamais confirmée par M6. */
  cumulInitialDeclare?: { sourceId: string; ajoute: Centimes; entrantNonConfirme: Centimes; restantNonConfirme: Centimes };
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
  /** Temps 2B-2 : ce qui est ENTRÉ dans ce budget par des déplacements pendant la période (en entier), dont la part non confirmée. */
  deplacementsEntrants: Centimes;
  deplacementsEntrantsNonConfirmes: Centimes;
  /** Temps 2B-2 : ce qui est SORTI de ce budget par des déplacements pendant la période (en entier), dont la part non confirmée. */
  deplacementsSortants: Centimes;
  deplacementsSortantsNonConfirmes: Centimes;
  /** Dotation + cumulé + entrées − sorties (R6) : une comptabilité, négative quand un déplacement n'est pas couvert. */
  disponibleApresDeplacements: Centimes;
  /** La part des déplacements sortants que le budget ne couvrait pas à leur date (K17) : payée par le reste libre, comme un dépassement. */
  deplacementsNonCouverts: Centimes;
  /** Temps 2B-3 : ce que les remboursements de la même période ont rendu à ce budget (le dépassement payé par le reste libre d'abord). */
  remboursements: Centimes;
  /** Temps 2B-3 : `depense` moins `remboursements` (le coût net du budget, négatif seulement si un remboursement dépasse la dépense, A1). */
  coutNet: Centimes;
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
   * revenus + cumulés entrants + apports d'épargne (+ couvertures par l'épargne, V1.93) = charges + épargne + dépenses dans les budgets + hors budget + restants +
   * reste libre + versements vers l'épargne depuis les budgets. (Sans déplacement : les deux derniers termes sont nuls.)
   */
  equation: { gauche: Centimes; droite: Centimes; juste: boolean } | null;
  natures: typeof NATURES_DES_MONTANTS;
  /** Temps 2B-2 : les déplacements d'argent de la période. */
  deplacements: DeplacementsPeriode;
  /** Temps 2B-3 : les remboursements reçus dans la période. */
  remboursements: RemboursementsPeriode;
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
  /** Projections des cycles explicites dans la période de calcul : jamais un fait ajouté. */
  projectionsProvisions?: import('./provisions-integration.ts').ProjectionCycleProvision[];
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
  /** Temps 2B-2 : les déplacements qu'aucune période ne contient (listés à part, jamais comptés, jamais perdus). */
  deplacementsHorsPeriodes: DeplacementHorsPeriodes[];
  /** Temps 2B-2 : les déplacements annulés (corbeille, récupérables) : aucun effet, aucun calcul. */
  deplacementsAnnules: { id: string; date: DateCivile; montant: Centimes }[];
  /** Temps 2B-2 (K15) : les déplacements vers l'épargne proposés au rapprochement avec un versement prévu. */
  rapprochementsDeplacements: RapprochementDeplacement[];
  /** Temps 2B-2 : les espèces prises au distributeur, listées : aucun effet sur aucun calcul. */
  especesRetirees: EspecesRetireesListe;
  /** Temps 2B-3 : le coût net de chaque dépense qui a des remboursements (R9.10). */
  coutsNets: CoutNetDepense[];
  /** Temps 2B-3 : le coût net de chaque charge remboursée (R9.9). */
  coutsNetsCharges: CoutNetCharge[];
  /** Temps 2B-3 : les remboursements qu'aucune période ne contient : listés à part, jamais perdus. */
  remboursementsHorsPeriodes: RemboursementHorsPeriodes[];
  /** Temps 2B-3 : le crédit restant de chaque bon et avoir (information, jamais dans le reste libre). */
  credits: CreditDeBon[];
  /** Temps 2B-3 : signalements non bloquants sur les bons. */
  signalementsDesBons: SignalementBon[];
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

// ───────────────────────────── Temps 2B-2 : déplacements d'argent ─────────────────────────────

/**
 * Une extrémité d'un déplacement : le reste libre, un budget, ou l'épargne (compte facultatif depuis 2C-3).
 * Un déplacement n'est jamais une dépense ni un revenu (R6).
 */
export type ExtremiteDeplacement = { genre: 'reste-libre' } | { genre: 'budget'; budgetId: string } | { genre: 'epargne'; compteId?: string };

/**
 * Un déplacement d'argent à une DATE (sans heure : le même jour, les dépenses passent d'abord, M4). Un déplacement fait à une date n'est
 * jamais modifié par une correction ultérieure (R12.3) : si une correction le rend non couvert, le moteur l'explique (K17), l'utilisateur
 * décide (corriger la date, l'annuler, ou le garder, M5).
 */
export interface Deplacement {
  id: string;
  date: DateCivile;
  /** Toujours positif : le sens vient de la source et de la destination. */
  montant: Centimes;
  de: ExtremiteDeplacement;
  vers: ExtremiteDeplacement;
  libelle?: string;
  /**
   * Reste libre → épargne seulement : l'échéance d'épargne prévue que ce déplacement RÉALISE (R6.3). Un choix de l'utilisateur, jamais
   * décidé par le moteur (K15) : sans lui, un déplacement qui ressemble à un versement prévu est seulement proposé au rapprochement.
   */
  echeanceCle?: string | null;
  /**
   * ANNULÉ (corbeille, récupérable) : le déplacement n'a jamais existé pour tous les calculs, la situation précédente est rétablie
   * EXACTEMENT. Ce n'est pas un nouveau déplacement en sens inverse, qui laisse le premier dans l'historique.
   */
  annule?: boolean;
  /**
   * « Je garde ce déplacement » (M5) : l'utilisateur a vu que le budget ne le couvrait qu'à hauteur de ce montant et le garde tel quel.
   * Lève l'alerte K17 de ce déplacement SEUL, sans changer aucun chiffre ; elle revient si la couverture change encore.
   */
  gardeCouvertA?: Centimes | null;
  /** Correction D-C29 : ce déplacement est déclaré fait PAR ANTICIPATION (même règle que pour une dépense). */
  paiementAnticipe?: PaiementAnticipe;
}

/** Des espèces prises au distributeur : aucun effet sur aucun calcul, aucune dépense créée, aucun « portefeuille d'espèces » (S-47). */
export interface EspecesRetirees {
  id: string;
  date: DateCivile;
  montant: Centimes;
  libelle?: string;
  annule?: boolean;
}

export type StatutOrigine = 'sur' | 'non-confirme';

/** D'où vient une somme déplacée : la période d'origine (son début) et ce qu'elle vaut AUJOURD'HUI d'après les confirmations (M6). */
export interface OrigineSomme {
  periodeDebut: DateCivile;
  /** Si vrai : la date est une référence de classement du bloc, pas une provenance. Toujours non confirmé hors déclaration explicite du reste encore présent. */
  origineIndeterminee?: true;
  montant: Centimes;
  statut: StatutOrigine;
}

/** Un déplacement placé dans une période, avec ce que le moteur en dit. */
export interface DeplacementPeriode {
  id: string;
  libelle: string | null;
  date: DateCivile;
  montant: Centimes;
  de: ExtremiteDeplacement;
  vers: ExtremiteDeplacement;
  echeanceCle: string | null;
  /** Ce qui a été pris, par période d'origine (le sûr d'abord pour un budget, le non confirmé d'abord pour le reste libre et l'épargne). */
  origines: OrigineSomme[];
  /** La part non confirmée de la somme déplacée : elle suit l'argent et n'est jamais « réellement disponible » (R4.14). */
  dontNonConfirme: Centimes;
  /** 2C-3 : part d’un transfert interne de stock non suivie ; null si la localisation est indéterminée. */
  montantEpargneNonSuivi?: Centimes | null;
  localisationEpargneIncertaine?: boolean;
  /** Source = budget : ce que le budget couvrait à la date du déplacement (après les dépenses du jour, M4) ; sinon le montant en entier. */
  couvert: Centimes;
  nonCouvert: Centimes;
  /** L'utilisateur a dit « je garde » pour cette couverture exacte (M5). */
  garde: boolean;
}

/** Un déplacement du reste libre qui dépasse ce que la période laisse : permis (M7), jamais bloquant, expliqué. */
export interface AvertissementResteLibre {
  deplacementIds: string[];
  /** De combien le reste libre est négatif à cause de ces déplacements (au plus leur total). */
  depassement: Centimes;
}

export const NATURES_DES_DEPLACEMENTS = {
  deplacement: 'saisi',
  apportEpargne: 'saisi',
  versementEpargne: 'saisi',
  resteLibreNonConfirme: 'calcule-d-apres-les-saisies',
  resteLibreReellementDisponible: 'calcule-d-apres-les-saisies',
  epargneNonConfirmee: 'calcule-d-apres-les-saisies',
} as const satisfies Record<string, NatureMontant>;

/**
 * V1.93 (décision 1) : couverture budgétaire d'un paiement direct depuis un livret, dont une part est payée par l'épargne ORDINAIRE confirmée (et non par le compte courant).
 * Ce n'est PAS une opération : ni un virement, ni un apport, ni un revenu, ni une économie négative ; elle n'est jamais dans `liste` ni dans `apportsEpargne`. Elle annule seulement, dans
 * le reste libre, le dépassement de la provision que cette part aurait fait payer au reste libre (une seule déduction). Le paiement réel reste UN seul paiement, avec
 * l'information « X € payés depuis l'épargne » (`PaiementLocalise.ordinaire`). Terme technique : « couverture par l'épargne ».
 */
export interface CouvertureParEpargne {
  /** Identifiant technique de la couverture (jamais celui d'une opération saisie ni présentée). */
  id: string;
  /** Le jour du paiement. */
  date: DateCivile;
  /** La provision dont le dépassement est couvert. */
  budgetId: string;
  /** Le livret réellement débité. */
  compteId: string;
  /** Ce que l'épargne ordinaire porte encore du paiement (nette des remboursements déjà rendus à l'épargne ordinaire). */
  montant: Centimes;
  /** Déjà rendu à l'épargne ordinaire par des remboursements reçus la même période (décision 3). */
  rendu: Centimes;
}

/** Demande INTERNE de couverture (jamais saisie, jamais sauvegardée) : le moteur des provisions (E1) la déduit d'un paiement direct dont la part ordinaire est confirmée. */
export interface DemandeCouvertureEpargne {
  /** Identifiant technique (ordre déterministe des faits du jour) ; ne désigne aucune opération saisie. */
  id: string;
  /** Le mouvement du paiement direct réel que la couverture accompagne (les avertissements sur la couverture désignent ce paiement). */
  paiementMouvementId: string;
  date: DateCivile;
  montant: Centimes;
  budgetId: string;
  compteId: string;
}

/**
 * Demande INTERNE (V1.95, décision 4) : la preuve explicite, par livret, de la part ordinaire d'un remboursement (jamais saisie ici, jamais sauvegardée). `rapporter` reçoit ce que le calcul
 * a fait de chaque jour de remboursement d'une provision : `a-preciser` (plusieurs livrets, partie seulement rendue, aucune preuve : le calcul n'est PAS présentable),
 * `incoherente` (la preuve ne correspond pas à ce que le remboursement rend) ou `appliquee`.
 */
export interface RapportAttribution { type: 'a-preciser' | 'incoherente' | 'appliquee'; budgetId: string; jour: DateCivile; remboursementIds: readonly string[] }
export interface AttributionsRemboursement {
  demandes: ReadonlyMap<string, readonly { compteId: string; montant: Centimes }[]>;
  rapporter: (rapport: RapportAttribution) => void;
}

export interface DeplacementsPeriode {
  liste: DeplacementPeriode[];
  /** Argent qui ENTRE dans KOMBIEN depuis l'épargne sans être un revenu : épargne → reste libre ou → budget (S-44, S-46). Jamais la couverture ci-dessous. */
  apportsEpargne: Centimes;
  /** V1.93 : les couvertures par l'épargne de la période (absent s'il n'y en a aucune). Côté entrées de l'équation, avec les apports, mais jamais un apport. */
  couverturesParEpargne?: CouvertureParEpargne[];
  /** Reste libre → épargne (en entier) : déjà dans « épargne » du bilan (versement d'épargne du temps 2A, S-43, S-48, S-49). */
  versementsEpargneDepuisResteLibre: Centimes;
  /** Budget → épargne : le reste libre ne bouge pas, le restant du budget baisse (S-45). */
  versementsEpargneDepuisBudgets: Centimes;
  /** Ce que le reste libre porte de NON confirmé, avant plafond (venu d'un budget ou de l'épargne, avec son origine, R4.14). */
  nonConfirmePorteParLeResteLibre: Centimes;
  /** Au plus ce qui reste du reste libre (un reste libre nul ou négatif ne porte rien) ; `null` si le reste libre est inconnu. */
  resteLibreNonConfirme: Centimes | null;
  /** Le reste libre moins sa part non confirmée : jamais plus que la part sûre. `null` si le reste libre est inconnu. */
  resteLibreReellementDisponible: Centimes | null;
  /** La part non confirmée de ce qui est entré dans l'épargne pendant la période : signalée, jamais « mise de côté réellement » (T2). */
  epargneNonConfirmeeEntree: Centimes;
  /** La part non confirmée que l'épargne porte à la fin de la période (aucun solde : seulement ce qui y est entré). */
  epargneNonConfirmee: Centimes;
  avertissementResteLibre: AvertissementResteLibre | null;
  natures: typeof NATURES_DES_DEPLACEMENTS;
}

export type MotifDeplacementHorsPeriodes = 'avant-le-debut-du-suivi' | 'apres-les-periodes-calculees';

/** Un déplacement qu'aucune période ne contient : accepté, conservé, listé à part, jamais compté (comme une dépense, M3). */
export interface DeplacementHorsPeriodes {
  id: string;
  date: DateCivile;
  montant: Centimes;
  de: ExtremiteDeplacement;
  vers: ExtremiteDeplacement;
  motif: MotifDeplacementHorsPeriodes;
}

export interface EspecesRetireesListe {
  liste: { id: string; date: DateCivile; montant: Centimes; libelle: string | null }[];
  total: Centimes;
}

/** K15 : un déplacement vers l'épargne qui ressemble à un versement prévu. Proposé, jamais rattaché seul. */
export interface RapprochementDeplacement {
  deplacementId: string;
  candidats: CandidatRapprochement[];
  /** Seulement s'il n'y a AUCUNE hésitation (mêmes critères que pour un versement saisi à la main, K13). Sinon `null`. */
  suggestion: string | null;
}

/** Ce que l'utilisateur décide pour un déplacement. */
export type ChoixDeplacement =
  | { genre: 'rattacher'; deplacementId: string; echeanceCle: string | null }
  | { genre: 'garder'; deplacementId: string; couvertA: Centimes }
  | { genre: 'annuler'; deplacementId: string; annule: boolean };

// ───────────────────────────── Temps 2B-3 : remboursements, bons d'achat et avoirs ─────────────────────────────

/**
 * Un remboursement (M8) : un FAIT À PART, jamais une dépense à montant négatif ni un revenu (R9.2). Même période que la dépense qu'il
 * corrige : il réduit cette dépense (donc le budget) ; autre période : une dépense négative hors budget à sa date de réception, la
 * période d'origine ne bouge pas (R9.3). Remboursement d'une charge ou d'un crédit : lié à l'échéance payée (R9.9, M9).
 */
export interface Remboursement {
  id: string;
  date: DateCivile;
  /** Toujours positif. */
  montant: Centimes;
  libelle?: string;
  /** La dépense qu'il corrige : zéro ou une (deux ou plus : K8, le moteur ne choisit jamais). */
  depenseIds?: string[];
  /** « Pour cette part » (M12) : la référence d'une part de la dépense liée. Sans elle, au prorata des parts. Un choix, jamais automatique. */
  partReference?: string | null;
  /** Remboursement d'une charge ou d'un crédit : la clé de l'échéance payée (ex. « edf@2027-01-12 »). */
  echeanceCle?: string | null;
  /** Dans la corbeille : récupérable, jamais compté (annuler = ne l'avoir jamais saisi). */
  supprime?: boolean;
  /** Dernière modification en heure universelle : sert à savoir si une confirmation tombe (M11, R11.10). */
  modifieeLe?: string | null;
  /** Date avant la dernière correction de date. */
  datePrecedente?: DateCivile | null;
  /** Correction D-C29 : ce remboursement est déclaré reçu PAR ANTICIPATION (même règle que pour une dépense). */
  paiementAnticipe?: PaiementAnticipe;
}

export type OrigineBon = 'achete' | 'cadeau' | 'avoir-de-retour';

/**
 * Un bon d'achat ou un avoir (R9.11) : un MOYEN DE PAIEMENT. Acheté : la dépense à l'achat est saisie par l'utilisateur (le moteur n'en
 * crée jamais). Cadeau : ni revenu ni dépense. Avoir de retour : aucune dépense nouvelle, la dépense d'origine ne change jamais (CP-09).
 */
export interface Bon {
  id: string;
  libelle: string;
  origine: OrigineBon;
  /** Montant initial, positif. */
  montant: Centimes;
  date: DateCivile;
  /** Bon acheté : la dépense qui l'a payé (information : sans elle, un signalement, jamais un blocage). */
  depenseAchatId?: string | null;
  /** Avoir de retour : l'achat rendu (information seulement). */
  depenseOrigineId?: string | null;
  supprime?: boolean;
}

/** La part d'une dépense payée par un bon ou un avoir (ni une dépense, ni une baisse de prix). */
export interface PaiementParBon {
  bonId: string;
  montant: Centimes;
}

/** Une ligne d'un ticket, avec son prix après remises de ligne (le prix affiché n'est jamais modifié par un bon, R9.6). */
export interface LigneDeTicket {
  categorie: string | null;
  montant: Centimes;
}

export const NATURES_DES_REMBOURSEMENTS = {
  remboursement: 'saisi',
  coutNet: 'calcule-d-apres-les-saisies',
  creditRestant: 'calcule-d-apres-les-saisies',
} as const satisfies Record<string, NatureMontant>;

export type TraitementRemboursement =
  | 'rendu-au-budget'
  | 'deduit-des-depenses-hors-budget'
  | 'deduit-des-depenses-non-attribuees'
  | 'deduit-de-la-charge'
  | 'depense-negative-hors-budget';

/** Ce qu'une part d'un remboursement est devenue. */
export interface PartRemboursee {
  /** La part de dépense corrigée (null : charge, ou remboursement sans dépense). */
  reference: string | null;
  budgetId: string | null;
  montant: Centimes;
  traitement: TraitementRemboursement;
}

export interface RemboursementCompte {
  id: string;
  date: DateCivile;
  montant: Centimes;
  libelle: string | null;
  depenseId: string | null;
  echeanceCle: string | null;
  repartition: PartRemboursee[];
}

/** Des signalements NON bloquants : la période n'est jamais « à vérifier » pour eux (seuls K8 et K11 le font). */
export type CodeSignalementRemboursement = 'sans-depense-d-origine' | 'depense-d-origine-non-retrouvee' | 'charge-d-origine-non-retrouvee' | 'avant-sa-depense';

export interface SignalementRemboursement {
  code: CodeSignalementRemboursement;
  remboursementId: string;
  message: string;
}

export interface RemboursementsPeriode {
  /** Les remboursements REÇUS dans la période (leur date), comptés une seule fois. */
  liste: RemboursementCompte[];
  /** Rendus à un budget (même période que la dépense) : le restant remonte, le dépassement payé par le reste libre est rendu d'abord. */
  rendusAuxBudgets: Centimes;
  /** Déduits d'une dépense hors budget de la même période. */
  deduitsDesDepensesHorsBudget: Centimes;
  /** Déduits d'une dépense non attribuée (K16) de la même période. */
  deduitsDesDepensesNonAttribuees: Centimes;
  /** Déduits d'une charge de la même période (R9.9) : la charge reste payée à son montant réel, le coût net baisse. */
  deduitsDesCharges: Centimes;
  /** Autre période, sans dépense d'origine, origine non retrouvée : une dépense NÉGATIVE hors budget à la date de réception (R9.3). Jamais un revenu. */
  depensesNegativesHorsBudget: Centimes;
  total: Centimes;
  /** Tout ce que les remboursements enlèvent au hors budget (déduits + dépenses négatives) : c'est ce qui s'ajoute au reste libre. */
  horsBudgetTotal: Centimes;
  /** Les charges de la période moins les remboursements de charges de la même période (le bilan garde les charges payées). */
  chargesNettes: Centimes;
  signalements: SignalementRemboursement[];
  natures: typeof NATURES_DES_REMBOURSEMENTS;
}

export interface RemboursementDeCout {
  id: string;
  date: DateCivile;
  montant: Centimes;
}

/** Le coût net d'une dépense : ce qu'elle a coûté, remboursements déduits (toutes périodes). Négatif : « à vérifier » (A1). */
export interface CoutNetDepense {
  depenseId: string;
  libelle: string;
  /** L'argent payé (somme des parts). */
  montant: Centimes;
  remboursements: RemboursementDeCout[];
  totalRembourse: Centimes;
  coutNet: Centimes;
  aVerifier: boolean;
}

export interface CoutNetCharge {
  echeanceCle: string;
  libelle: string;
  /** Ce que la ligne compte dans le bilan (`null` si inconnu ou introuvable : jamais compté pour zéro). */
  montantCompte: Centimes | null;
  remboursements: RemboursementDeCout[];
  totalRembourse: Centimes;
  coutNet: Centimes | null;
  aVerifier: boolean;
}

export interface RemboursementHorsPeriodes {
  id: string;
  date: DateCivile;
  montant: Centimes;
  motif: MotifHorsPeriodes;
}

export interface UtilisationDeBon {
  depenseId: string;
  date: DateCivile;
  montant: Centimes;
}

/** Le crédit d'un bon ou d'un avoir : une INFORMATION calculée d'après les saisies, jamais dans le reste libre, jamais un revenu. */
export interface CreditDeBon {
  bonId: string;
  libelle: string;
  origine: OrigineBon;
  montant: Centimes;
  utilise: Centimes;
  /** Jamais négatif (K11 quand l'usage dépasse le montant). */
  creditRestant: Centimes;
  utilisations: UtilisationDeBon[];
  depenseAchatId: string | null;
  nature: 'calcule-d-apres-les-saisies';
}

/** Un bon acheté sans dépense d'achat connue, etc. : signalé, jamais bloquant. */
export interface SignalementBon {
  code: 'bon-achete-sans-depense-d-achat';
  bonId: string;
  message: string;
}
