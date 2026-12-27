// Temps 2C-3 : observations d'épargne, indépendantes du budget financier.
import type { DateCivile } from './dates.ts';
import type { Centimes, RealiteDuFait } from './types.ts';
import type { RaisonAConfirmer } from './fiabilite-types.ts';

export interface SoldeEpargne {
  id: string;
  date: DateCivile;
  montant: Centimes;
  /** Rang explicite de saisie, fourni par l'application ; jamais une horloge du moteur. */
  rang: number;
}
export interface CibleEpargne { montant: Centimes; dateCible?: DateCivile }
export interface ReserveEpargne { id: string; libelle: string; montant: Centimes; cible?: CibleEpargne }
export interface CompteEpargne {
  id: string;
  libelle: string;
  mode: 'soldes' | 'virements';
  soldes: SoldeEpargne[];
  reserves: ReserveEpargne[];
  fermeLe?: DateCivile;
}
export interface MontantDepart { id: string; date: DateCivile; rang: number; montant: Centimes; annule?: boolean }
/**
 * Temps 2C-4 : une facture payée DIRECTEMENT depuis un compte d'épargne. Fait explicite, jamais déduit d'un solde ni d'un libellé.
 * Il désigne un versement DÉJÀ saisi d'une charge ou d'un crédit : le montant, la date et l'état « réalisé / prévu / à confirmer »
 * sont ceux de ce versement (aucune seconde saisie, donc aucun double comptage possible). Le fait ne change AUCUN montant du budget :
 * la facture consomme sa provision une fois (ou compte comme charge une fois) ; il dit seulement d'où l'argent est sorti.
 */
export interface PaiementDepuisEpargne { id: string; versementId: string; compteId: string }
/**
 * V1.90 : paiement MIXTE. Une facture provisionnée payée depuis un livret qui porte la réserve localisée de CETTE provision ET de l'épargne ordinaire :
 * KOMBIEN propose de couvrir l'écart par l'épargne ordinaire, l'utilisateur CONFIRME explicitement. Fait distinct du fait de paiement et de tout lien S-213 :
 * il en recopie l'instantané (paiement, versement, provision, compte, date, montant total, révision financière) et porte la part ordinaire confirmée en
 * centimes. Dès que l'un de ces éléments change, la confirmation est périmée (jamais réappliquée) ; une confirmation vaut pour UN seul paiement. Sans elle,
 * le paiement reste enregistrable mais la part au-delà de la réserve localisée reste « à vérifier » (aucune scission automatique). Il ne crée ni virement,
 * ni revenu, ni apport : c'est une lecture, jamais un geste bancaire.
 */
export interface ConfirmationPaiementMixte {
  id: string;
  /** `PaiementDepuisEpargne.id` du paiement confirmé. */
  paiementId: string;
  versementId: string;
  /** Provision de l'échéance payée (instantané). */
  budgetId: string;
  compteId: string;
  /** Date et montant TOTAL du paiement au moment de la confirmation (instantané). */
  date: DateCivile;
  montant: Centimes;
  /** Part couverte par l'épargne ordinaire du livret, confirmée par l'utilisateur, en centimes : exactement montant − réserve localisée consommée. */
  montantOrdinaire: Centimes;
  /** Le jour de la confirmation : jamais avant la date du paiement, jamais après la date du calcul. */
  faiteLe: DateCivile;
  /** Révision financière du versement au moment de la confirmation ; absente = 0, comme pour D-C29. */
  revisionFinanciere?: number;
}
/**
 * V1.93 (décision 2) : « le reste de la facture est payé intégralement par l'épargne ordinaire du livret, la réserve de la provision étant épuisée ».
 * Fait EXPLICITE et distinct de la confirmation de paiement mixte (qui couvre un paiement partiellement localisé) : il n'en reprend jamais le champ
 * `montantOrdinaire` (le paiement entier est ordinaire) et une confirmation mixte, même devenue inutile, n'est jamais convertie en celle-ci. Même instantané :
 * dès que le paiement, le versement, la provision, le compte, la date, le montant ou la révision change, ou dès que la réserve de la provision n'est plus épuisée
 * sur ce livret, elle est périmée (« à vérifier »), jamais réappliquée. Elle ne crée ni virement, ni revenu, ni apport, et ne consomme aucune autre réserve.
 */
export interface ConfirmationPaiementOrdinaire {
  id: string;
  /** `PaiementDepuisEpargne.id` du paiement confirmé. */
  paiementId: string;
  versementId: string;
  /** Provision de l'échéance payée (instantané). */
  budgetId: string;
  compteId: string;
  /** Date et montant TOTAL du paiement au moment de la confirmation (instantané) : le montant entier est payé par l'épargne ordinaire. */
  date: DateCivile;
  montant: Centimes;
  /** Le jour de la confirmation : jamais avant la date du paiement, jamais après la date du calcul. */
  faiteLe: DateCivile;
  /** Révision financière du versement au moment de la confirmation ; absente = 0, comme pour D-C29. */
  revisionFinanciere?: number;
}
/**
 * V1.95 (décision 3) : le compte RÉELLEMENT crédité par UN remboursement réel. Fait EXPLICITE, distinct d'un virement : jamais déduit de la facture, du compte débité,
 * d'un libellé ni d'un solde. `{genre:'courant'}` : le remboursement est arrivé sur le compte courant (aucun livret ne bouge) ; `{genre:'epargne',compteId}` : il est arrivé
 * sur ce livret (son stock augmente du montant, une fois). Il ne crée ni virement, ni apport, ni revenu, ni second remboursement : le résultat budgétaire (règle du mois,
 * reste libre, provision, couverture) ne dépend JAMAIS du compte crédité, et aucune réservation n'est créée sur le livret (un stock ne localise rien).
 * Même instantané que les confirmations : dès que le remboursement change (date, montant, facture ou dépenses liées, révision financière, corbeille) ou que le livret n'existe
 * plus, le fait est périmé (« à vérifier »), jamais réappliqué. Sans fait, la destination est inconnue : aucun mouvement inventé, avertissement structuré.
 */
export type DestinationDuRemboursement = { genre: 'courant' } | { genre: 'epargne'; compteId: string };
export interface DestinationRemboursement {
  id: string;
  /** `Remboursement.id` du remboursement réel concerné : UN seul. */
  remboursementId: string;
  destination: DestinationDuRemboursement;
  /** Date et montant TOTAL du remboursement au moment du fait (instantané). */
  date: DateCivile;
  montant: Centimes;
  /** Identité du remboursement (instantané) : la charge ou le crédit remboursé, et les dépenses liées ; absents = aucune. */
  echeanceCle: string | null;
  depenseIds?: string[];
  /** Le jour où l'utilisateur a indiqué le compte : jamais avant la date du remboursement, jamais après la date du calcul. */
  faiteLe: DateCivile;
  /** Révision financière du remboursement au moment du fait ; absente = 0, comme pour D-C29. */
  revisionFinanciere?: number;
}
/** Une part ORDINAIRE rendue à l'épargne ordinaire d'un livret (centimes, strictement positive). */
export interface PartAttribuee { compteId: string; montant: Centimes }
/**
 * V1.95 (décision 4) : la PREUVE EXPLICITE, par livret, de la part ORDINAIRE d'un remboursement. Quand une facture est financée par l'épargne ordinaire de livrets DISTINCTS et qu'un remboursement
 * en rend une partie seulement, le moteur ne choisit jamais « le dernier paiement d'abord » entre livrets (« à vérifier », précision demandée) ; ce fait lève le doute : chaque livret rend exactement
 * sa part, jamais plus que ce qu'il a financé, et la somme est exactement ce que le remboursement rend à l'épargne ordinaire (après la part de la provision, même mois). Il est DISTINCT du compte
 * réellement crédité (`DestinationRemboursement`) : on peut avoir reçu le remboursement sur A et rendre la part de B. Il ne crée ni virement, ni apport, ni revenu, ne déplace aucune localisation ni
 * aucune autre réserve, et ne change aucun reste libre. Même instantané du remboursement que la destination : tout changement (ou une preuve devenue inutile) le rend périmé (« à vérifier »), jamais réappliqué.
 */
export interface AttributionRemboursement {
  id: string;
  /** `Remboursement.id` du remboursement réel concerné : UN seul. */
  remboursementId: string;
  /** Les livrets dont la part ordinaire est rendue (liste vide : le remboursement ne rend rien à l'épargne ordinaire). */
  parts: PartAttribuee[];
  /** Instantané du remboursement (voir `DestinationRemboursement`). */
  date: DateCivile;
  montant: Centimes;
  echeanceCle: string | null;
  depenseIds?: string[];
  faiteLe: DateCivile;
  revisionFinanciere?: number;
}
/**
 * V1.95 : un remboursement réel d'une facture payée depuis un livret dont AUCUN fait n'indique où il est arrivé : la localisation physique est « à vérifier ». Le stock des livrets
 * n'en contient rien (aucun mouvement inventé) ; le résultat budgétaire, lui, est déjà démontré. Signal de la lecture E1, jamais dans la situation d'épargne.
 */
export interface RemboursementADestinationInconnue { remboursementId: string; date: DateCivile; montant: Centimes }
export interface FaitsEpargne { comptes?: CompteEpargne[]; montantsDepart?: MontantDepart[]; paiementsDepuisEpargne?: PaiementDepuisEpargne[]; confirmationsPaiementMixte?: ConfirmationPaiementMixte[]; confirmationsPaiementOrdinaire?: ConfirmationPaiementOrdinaire[]; destinationsRemboursement?: DestinationRemboursement[]; attributionsRemboursement?: AttributionRemboursement[] }
interface MouvementCommun { id: string; date: DateCivile; montant: Centimes; realise: boolean }
/** Ces mouvements sont des faits normalisés, pas de nouveaux flux à ajouter au budget. */
export type MouvementEpargne = MouvementCommun & (
  | { type: 'versement' | 'apport'; compteId?: string }
  | { type: 'interne'; deCompteId: string; versCompteId: string }
  /**
   * Temps 2C-4 : sortie du compte qui PAIE une facture. Ni un apport (aucun argent n'entre dans le reste libre ni dans un budget), ni un
   * revenu, ni une seconde consommation : la consommation est déjà celle du versement désigné. `entreeIds` : tous les faits qui désignent
   * ce versement (un doublon ne compte jamais deux fois).
   */
  | { type: 'paiement'; compteId?: string; versementId: string; echeanceCle: string | null; entreeIds: readonly string[] }
  /**
   * V1.95 : entrée réelle d'un remboursement sur ce livret (fait `DestinationRemboursement`). Ni un versement (rien n'est mis de côté), ni un apport (aucun argent n'entre dans
   * le reste libre : le budget a déjà compté ce remboursement), ni un virement : seulement le stock physique du livret, une fois.
   */
  | { type: 'remboursement'; compteId: string; remboursementId: string }
);
/** Événement de provenance seulement : le paiement direct a déjà été compté sur sa ligne. */
export interface VersementOrigineEpargne {
  id: string;
  date: DateCivile;
  montant: Centimes;
  compteId?: string;
}
export interface RentreePourEpargne { id: string; date: DateCivile; montant: Centimes; realise: boolean }
export interface OptionsSituationEpargne {
  dateDuCalcul: DateCivile;
  debutSuivi: DateCivile;
  periodeDebut: DateCivile;
  periodeFin: DateCivile;
  /** Débuts de périodes du calendrier réel jusqu'à la cible ; absent si l'horizon n'est pas connu. */
  periodesRestantes?: readonly DateCivile[];
  /** Fin exclusive du calendrier fourni ; aucune projection au-delà. */
  finCalendrier?: DateCivile;
  ecartNonResolu?: boolean;
}
export interface AvertissementEpargne {
  code: 'A2' | 'K9' | 'stock-negatif' | 'soldes-meme-jour' | 'rang-ambigu' | 'stock-ambigu' | 'stock-inconnu' | 'date-future' | 'avant-suivi' | 'compte-inconnu' | 'compte-ferme' | 'ordre-mouvement-solde' | 'stock-provenance' | 'ordre-declaration-mouvement' | 'origine-indeterminee'
    | 'paiement-direct-introuvable' | 'paiement-direct-incompatible' | 'paiement-direct-duplique'
    /** V1.95 : un fait de destination qui ne s'applique pas : `introuvable` / `incompatible` (`mouvementId` = le fait) ; `ambigue` (deux destinations différentes pour un même remboursement, `mouvementId` = le remboursement). */
    | 'remboursement-destination-introuvable' | 'remboursement-destination-incompatible' | 'remboursement-destination-ambigue';
  compteId?: string;
  mouvementId?: string;
  soldeId?: string;
  /** Borne basse attribuable à ce compte par les seuls faits réels (R-C9). */
  montantSuiviMinimum?: Centimes;
  montant?: Centimes;
  date?: DateCivile;
}
export interface RapprochementEpargne {
  type: 'variation' | 'apport';
  compteId?: string;
  soldeId?: string;
  mouvementId?: string;
  rentreeId: string;
  montant: Centimes;
  ambigu: boolean;
}
export interface ResultatCibleEpargne {
  reserveId: string;
  manque: Centimes;
  versements: { periodeDebut: DateCivile; montant: Centimes }[];
}
export interface SituationCompteEpargne {
  id: string;
  libelle: string;
  mode: CompteEpargne['mode'];
  ferme: boolean;
  historiqueSoldes: SoldeEpargne[];
  dernierSoldeDeclare: SoldeEpargne | null;
  solde: Centimes | null;
  natureSolde: 'declare' | 'calcule' | 'inconnu';
  reserve: Centimes;
  libre: Centimes | null;
  variation: { montant: Centimes | null; expliquee: Centimes | null; nonExpliquee: Centimes | null };
  cibles: ResultatCibleEpargne[];
}
/** Un transfert à confirmer : aucun flux net dans les trois montants. */
export interface TransfertInterneAConfirmer {
  id: string;
  date: DateCivile;
  montant: Centimes;
  raison: RaisonAConfirmer;
  realite: RealiteDuFait;
  revisionFinanciere?: number;
}
export interface SituationEpargne {
  /** Geste D-C29/D-C34 des transferts internes, séparé du budget. Absent sans transfert à confirmer. */
  transfertsInternesAConfirmer?: TransfertInterneAConfirmer[];
  comptes: SituationCompteEpargne[];
  totalEpargne: Centimes | null;
  misDeCotePeriode: Centimes;
  apportsPeriode: Centimes;
  /**
   * Temps 2C-4 : ce que des factures ont fait SORTIR des comptes d'épargne pendant la période (paiements directs réalisés). Présent seulement
   * si au moins un fait « payé depuis l'épargne » est fourni. Distinct des apports : ce n'est pas de l'argent qui entre dans KOMBIEN, et ce
   * n'est pas retranché des économies (décision à valider : voir docs/etape-2c4-paiement-direct-livret.md).
   */
  paiementsDirectsPeriode?: Centimes;
  /** null sans mouvements d'épargne réels ; les seuls soldes ne prouvent pas une économie. */
  economiesPeriode: Centimes | null;
  avertissements: AvertissementEpargne[];
  rapprochements: RapprochementEpargne[];
  montantDepart: MontantDepart | null;
  historiqueMontantsDepart: MontantDepart[];
}
