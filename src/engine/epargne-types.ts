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
export interface FaitsEpargne { comptes?: CompteEpargne[]; montantsDepart?: MontantDepart[] }
interface MouvementCommun { id: string; date: DateCivile; montant: Centimes; realise: boolean }
/** Ces mouvements sont des faits normalisés, pas de nouveaux flux à ajouter au budget. */
export type MouvementEpargne = MouvementCommun & (
  | { type: 'versement' | 'apport'; compteId?: string }
  | { type: 'interne'; deCompteId: string; versCompteId: string }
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
  code: 'A2' | 'K9' | 'stock-negatif' | 'soldes-meme-jour' | 'rang-ambigu' | 'stock-ambigu' | 'stock-inconnu' | 'date-future' | 'avant-suivi' | 'compte-inconnu' | 'compte-ferme' | 'ordre-mouvement-solde' | 'stock-provenance' | 'ordre-declaration-mouvement' | 'origine-indeterminee';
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
  /** null sans mouvements d'épargne réels ; les seuls soldes ne prouvent pas une économie. */
  economiesPeriode: Centimes | null;
  avertissements: AvertissementEpargne[];
  rapprochements: RapprochementEpargne[];
  montantDepart: MontantDepart | null;
  historiqueMontantsDepart: MontantDepart[];
}
