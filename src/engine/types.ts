// Les faits que le moteur reçoit et les résultats qu'il rend (temps 2A : revenus, périodes, charges).
// Aucun stockage, aucun écran : ce sont de simples données, sérialisables en JSON.
// Conventions du dépôt : montants en centimes entiers, dates du calendrier local (AAAA-MM-JJ), identifiants stables.

import type { DateCivile } from './dates.ts';

/** Un montant en centimes entiers (jamais de décimale). */
export type Centimes = number;

/** Ce que produit une règle : un revenu, une charge, un crédit (une charge qui se termine), une épargne prévue. */
export type NatureRegle = 'revenu' | 'charge' | 'credit' | 'epargne';

export type PrecisionMontant = 'exact' | 'approximatif';

export type UniteFrequence = 'jours' | 'semaines' | 'mois';

/**
 * Fréquences prises en charge (décision du 8 décembre 2026) :
 *  - mensuelle, bimestrielle, trimestrielle, semestrielle, annuelle : tous les 1, 2, 3, 6, 12 mois ;
 *    le jour du mois est celui de la date d'ancrage (le mois d'ancrage fixe le rythme des fréquences de plusieurs mois) ;
 *  - personnalisée : « tous les N jours, semaines ou mois » à partir de la date d'ancrage (« chaque lundi » = chaque semaine) ;
 *  - irrégulière : des dates saisies une à une, chacune avec son montant ou celui de la règle.
 */
export type Frequence =
  | { type: 'mensuelle' | 'bimestrielle' | 'trimestrielle' | 'semestrielle' | 'annuelle'; ancrage: DateCivile }
  | { type: 'personnalisee'; chaque: number; unite: UniteFrequence; ancrage: DateCivile }
  | { type: 'irreguliere'; dates: DateIrreguliere[] };

export interface DateIrreguliere {
  date: DateCivile;
  /** Montant propre à cette date ; absent = montant de la règle ; `null` = montant inconnu. */
  montant?: Centimes | null;
}

/**
 * Une règle est « datée » : chaque changement crée une nouvelle version, l'ancienne n'est jamais effacée.
 * Une version s'applique aux échéances dont la date nominale va de sa date d'effet (incluse) à celle de la
 * version suivante (exclue).
 */
export interface VersionRegle {
  dateEffet: DateCivile;
  /** Montant en centimes, ou `null` = montant INCONNU (jamais compté pour zéro). */
  montant: Centimes | null;
  precision: PrecisionMontant;
  frequence: Frequence;
  /** Le jour n'est pas connu : le moteur prend le 1er du mois et marque l'échéance « jour approximatif » (V2-3). */
  jourInconnu?: boolean;
  /** Mois concernés (1 à 12) : hors de ces mois, aucune échéance n'existe (c'est un zéro connu, pas un inconnu). */
  moisConcernes?: number[];
}

export interface RegleRecurrente {
  id: string;
  nature: NatureRegle;
  libelle: string;
  personne?: string;
  /** Affichée à titre informatif, jamais comptée dans les totaux (aide au logement versée au propriétaire, D6). */
  informative?: boolean;
  /** Aucune échéance avant cette date. */
  debut?: DateCivile | null;
  /** Dernière échéance (crédit qui se termine) : aucune échéance après cette date. */
  derniereEcheance?: DateCivile | null;
  versions: VersionRegle[];
}

/** Où ranger une échéance quand on ne veut pas de la période de sa date nominale (choix visible de l'utilisateur). */
export type Rattachement = 'date-reelle' | 'periode-precedente' | 'periode-suivante';

/**
 * Ce que l'utilisateur a dit d'UNE échéance (clé = règle + date nominale). Tout est facultatif.
 * Sans rien de tout cela, une échéance est « prévue » avec le montant de sa règle.
 */
export interface StatutEcheance {
  cle: string;
  /** « Ce mois uniquement » : montant propre à cette échéance (`null` = inconnu). Absent = montant de la règle. */
  montant?: Centimes | null;
  precision?: PrecisionMontant;
  /** « C'est complet » : la ligne compte la somme réellement reçue ou payée, et non plus le plus grand des deux. */
  complete?: boolean;
  /** « Non versé » : un zéro CONNU (ce n'est pas un inconnu). */
  nonVerse?: boolean;
  rattachement?: Rattachement;
  /**
   * « Cette échéance-ci tombe un autre jour » : déplace UNE échéance sans changer sa clé, donc sans détacher ses
   * versements. La période se choisit avec cette date ; le jour n'est plus « approximatif ».
   */
  dateNominale?: DateCivile;
}

/**
 * Un mouvement RÉEL d'argent. Rattaché à une échéance (acompte, solde…) ou « non prévu » (aucune échéance :
 * filet de sécurité C1, jamais perdu, jamais compté deux fois).
 */
export interface Versement {
  id: string;
  echeanceCle: string | null;
  dateReelle: DateCivile;
  /** Toujours positif : le sens vient de la nature de la ligne. */
  montant: Centimes;
  /** Obligatoire quand le versement n'est rattaché à aucune échéance. */
  nature?: NatureRegle;
  libelle?: string;
  personne?: string;
}

/** Une rentrée sans échéance (cadeau, petit travail, vente, prime) : comptée une seule fois, à sa date réelle. */
export interface RentreeOccasionnelle {
  id: string;
  dateReelle: DateCivile;
  montant: Centimes;
  libelle: string;
  personne?: string;
}

export type TypePeriode = 'mois-civil' | 'jour-choisi' | 'paie-a-paie';

/** Réglage de période, daté. Un seul type est actif à une date donnée. */
export interface ReglagePeriode {
  type: TypePeriode;
  /** Date d'effet : début de la première période de ce réglage (sauf pour le premier réglage). */
  dateEffet: DateCivile;
  /**
   * Date à laquelle l'utilisateur a pris la décision (facultative, par défaut la date d'effet).
   * La période EN COURS à cette date se termine à la date d'effet (R2.9) : prolongée ou raccourcie,
   * jamais fusionnée avec la suivante. Les périodes déjà terminées gardent leurs bornes.
   */
  dateDecision?: DateCivile;
  /** Pour « jour choisi » : 1 à 31 (29, 30, 31 = dernier jour des mois plus courts). */
  jourChoisi?: number;
  /** Pour « de paie à paie » : la règle du revenu principal. */
  regleRevenuPrincipalId?: string;
}

/** Les quatre catégories de faits dont la liste peut être « complète » ou non (R19.3). */
export type CategorieFaits = 'revenus' | 'charges' | 'epargne' | 'budgets';

/**
 * Ce que l'utilisateur a dit d'une liste : « c'est tout » / « aucun » la rend complète ; tout autre état est un MANQUE
 * (R19.3). Aucun de ces états n'est un zéro.
 */
export type EtatCompletude = 'complete' | 'a-completer' | 'je-ne-sais-pas' | 'prefere-ne-pas-repondre' | 'plus-tard';

/**
 * États de complétude déclarés. PAR DÉFAUT, une catégorie absente est « à compléter » : le moteur ne suppose jamais
 * qu'une liste est finie. « Charges » comprend les crédits ; « épargne » est l'épargne prévue ; « budgets » est fourni
 * par l'appelant jusqu'au temps 2B.
 */
export type CompletudeFaits = Partial<Record<CategorieFaits, EtatCompletude>>;

export interface FaitsMoteur {
  /** Rien n'est préparé ni inventé avant cette date. */
  debutSuivi: DateCivile;
  reglagesPeriode: ReglagePeriode[];
  regles: RegleRecurrente[];
  /** Absent, ou catégorie absente : « à compléter » (jamais de reste libre complet sans « c'est tout » ni « aucun »). */
  completude?: CompletudeFaits;
  statuts?: StatutEcheance[];
  versements?: Versement[];
  rentreesOccasionnelles?: RentreeOccasionnelle[];
}

export interface OptionsCalcul {
  /** Dernier jour à couvrir (inclus) : toutes les périodes jusqu'à celle qui contient ce jour sont calculées. */
  jusquau: DateCivile;
  /** La date du jour est un PARAMÈTRE : le moteur n'a pas d'horloge. Sans elle, aucun avertissement de retard. */
  aujourdhui?: DateCivile;
  /**
   * Somme des dotations des budgets de la période. Les budgets sont programmés au temps 2B : en attendant,
   * l'appelant donne ici le total réservé (un nombre pour toutes les périodes, ou une fonction de la période).
   */
  budgetsReserves?: Centimes | ((periode: Periode) => Centimes);
  /**
   * De paie à paie : calcule aussi les périodes SUIVANT la période ouverte, avec des bornes PRÉVISIONNELLES tirées des
   * dates habituelles du revenu principal. Aucun revenu n'est inventé : seules les échéances des règles déclarées comptent.
   * Sans cette option, les périodes s'arrêtent à la période ouverte (comportement d'origine).
   */
  avecPrevisions?: boolean;
}

export interface Periode {
  /** Premier jour, inclus. Sert aussi d'identifiant (deux périodes ne commencent jamais le même jour). */
  debut: DateCivile;
  /** Premier jour APRÈS la période (fin exclue). */
  fin: DateCivile;
  nombreDeJours: number;
  type: TypePeriode;
  /** Paie à paie : la règle du revenu principal qui ouvre et ferme les périodes ; sinon `null`. */
  revenuPrincipalId: string | null;
  /** Paie à paie : la période est ouverte (le revenu principal suivant n'est pas encore reçu). */
  ouverte: boolean;
  /** Paie à paie, période ouverte : la fin est une prévision (même durée que la période précédente). */
  finPrevue: boolean;
  /** Première période : le suivi a commencé à cette date, après le début de la période. */
  suiviCommenceLe: DateCivile | null;
  /** La période a été prolongée ou raccourcie par un changement de type (R2.9). */
  bornesModifiees: 'prolongee' | 'raccourcie' | null;
  /** Paie à paie, après la période ouverte : début ET fin sont des prévisions (dates habituelles du revenu principal). */
  previsionnelle: boolean;
  /** Période prévisionnelle : clé de l'échéance du revenu principal dont la réception l'ouvrira (sinon `null`). */
  ouvertePar: string | null;
}

export type EtatLigne = 'recu-paye' | 'partiel' | 'attendu' | 'estime' | 'inconnu' | 'non-verse';

export type OrigineLigne = 'echeance' | 'non-prevue' | 'occasionnelle';

export interface Ligne {
  /** Clé de l'échéance, ou « versement:… » / « rentree:… ». Unique dans tout le résultat. */
  id: string;
  origine: OrigineLigne;
  regleId: string | null;
  libelle: string;
  nature: NatureRegle;
  personne: string | null;
  dateNominale: DateCivile | null;
  jourApproximatif: boolean;
  etat: EtatLigne;
  montantPrevu: Centimes | null;
  precisionPrevue: PrecisionMontant | null;
  montantRecu: Centimes;
  /** Ce que la ligne compte dans les totaux ; `null` = inconnu (jamais compté pour zéro). */
  montantCompte: Centimes | null;
  /** Date prévue par la règle quand l'utilisateur a déplacé CETTE échéance (sinon `null`). */
  dateNominaleInitiale: DateCivile | null;
  informative: boolean;
  versementIds: string[];
  datesReelles: DateCivile[];
  /** Une date réelle tombe hors de la période de la ligne (« reçu en mars », « reçu avant l'ouverture »). */
  recuHorsPeriode: boolean;
  rattachement: Rattachement | null;
}

export type CodeAvertissement = 'A3' | 'A4' | 'A5' | 'A6';

export interface Avertissement {
  code: CodeAvertissement;
  /** Début de la période concernée (aucune pour un avertissement qui ne dépend pas d'une période). */
  periode: DateCivile | null;
  message: string;
  donnees: Record<string, string | number | boolean | null>;
}

export interface Anomalie {
  code:
    | 'versement-en-double'
    | 'echeance-introuvable'
    | 'versement-hors-periodes'
    | 'non-verse-mais-recu'
    | 'rattachement-impossible'
    | 'statut-sans-echeance'
    | 'versement-a-rapprocher'
    | 'echeance-hors-periodes';
  message: string;
  versementId?: string;
  cle?: string;
}

export interface ManqueLigne {
  ligneId: string;
  libelle: string;
  nature: NatureRegle;
  motif: 'montant-inconnu' | 'total-inconnu';
}

export interface ZeroConnu {
  regleId: string;
  libelle: string;
  nature: NatureRegle;
  motif: 'mois-non-concerne';
}

export type CodeIncoherence = 'K1' | 'K4' | 'K10' | 'K12';

/**
 * Une incohérence trouvée à CHAQUE calcul (R19.8). Une période qui en porte une est « à vérifier » : le moteur ne donne
 * alors AUCUN reste libre et ne la présente jamais comme fiable.
 *  - K1 : les totaux ne sont pas la somme des lignes (équation de conservation fausse) ;
 *  - K4 : deux périodes se chevauchent ou laissent un trou ;
 *  - K10 : une règle dont la dernière échéance précède le début ;
 *  - K12 *(proposée, à valider)* : un versement ou une précision rattaché à une échéance qui n'existe plus, alors qu'une
 *    échéance voisine de la même règle reste à payer (risque de double comptage après un changement de date).
 */
export interface Incoherence {
  code: CodeIncoherence;
  message: string;
  donnees: Record<string, string | number | boolean | null>;
}

export type FiabiliteBilan = 'insuffisant' | 'probable';

/** Une échéance voisine à laquelle un versement ou une précision orphelins pourraient être rattachés. */
export interface CandidatRapprochement {
  cle: string;
  dateNominale: DateCivile;
  /** Écart avec la date de l'échéance disparue. */
  ecartEnJours: number;
  /** Versement : écart avec la date réelle la plus proche du versement ; `null` pour une précision. */
  ecartDateReelleEnJours: number | null;
}

/**
 * Un élément (versement ou précision) rattaché à une échéance qui n'existe plus. Le moteur PROPOSE, il ne rattache
 * jamais tout seul : l'utilisateur choisit (`appliquerRapprochements`) ou détache le versement (« non prévu »).
 */
export interface Rapprochement {
  type: 'versement' | 'statut';
  /** Identifiant du versement, ou clé de la précision. */
  reference: string;
  cleIntrouvable: string;
  regleId: string;
  /** Du plus proche au plus éloigné. */
  candidats: CandidatRapprochement[];
  /**
   * Seulement s'il n'y a AUCUNE hésitation : un seul candidat, ou un candidat nettement plus proche de l'ancienne date
   * ET (pour un versement) de la date réelle. Sinon `null` : c'est à l'utilisateur de choisir.
   */
  suggestion: string | null;
}

export interface BilanPeriode {
  periode: Periode;
  lignes: Ligne[];
  /** R : revenus de la période (montants connus). */
  revenus: Centimes;
  /** C : charges et crédits. */
  charges: Centimes;
  /** S : épargne prévue. */
  epargnePrevue: Centimes;
  /** B : budgets réservés (donnés par l'appelant jusqu'au temps 2B). */
  budgetsReserves: Centimes;
  /**
   * Reste libre « propre » de la période (sans report) : R − C − S − B.
   * `null` = CALCUL PARTIEL : un montant est inconnu, aucun montant unique n'est justifié au temps 2A.
   */
  resteLibre: Centimes | null;
  /** Le même calcul avec les seuls montants connus. Ce n'est PAS un reste libre : à n'afficher qu'avec « il manque… ». */
  sousTotalConnu: Centimes;
  /** Un montant est inconnu OU une catégorie n'est pas déclarée complète : aucun reste libre. */
  calculPartiel: boolean;
  manques: ManqueLigne[];
  /** Catégories (revenus, charges, épargne, budgets) qui ne sont pas déclarées « complètes » : chacune est un manque (R19.3). */
  categoriesACompleter: CategorieFaits[];
  /** Incohérences trouvées dans cette période : si elle en a, elle est « à vérifier » (aucun reste libre). */
  incoherences: Incoherence[];
  aVerifier: boolean;
  /**
   * « Insuffisant » dès qu'il manque quelque chose ou qu'une incohérence existe (aucun montant unique) ; sinon « probable ».
   * Jamais « certain » au temps 2A : « certain » exige que les dépenses soient à jour (R19.2, temps 2B et 2C).
   */
  fiabilite: FiabiliteBilan;
  /** Lignes dont le montant compté est une estimation (à marquer « estimé » partout où elles pèsent). */
  estimes: string[];
  zerosConnus: ZeroConnu[];
  echeancesParRegle: { regleId: string; libelle: string; nombre: number }[];
  avertissements: Avertissement[];
  /** Équation de conservation du temps 2A : revenus = charges + épargne + budgets + reste libre. */
  equation: { gauche: Centimes; droite: Centimes; juste: boolean } | null;
}

export interface ResultatMoteur {
  periodes: BilanPeriode[];
  /** Le dernier jour demandé est dans une période calculée. Faux : la période ouverte (paie à paie) n'a pas de suite prévue. */
  horizonCouvert: boolean;
  /** Versements et précisions à rattacher à une autre échéance (après un changement de date). Vide = rien à proposer. */
  rapprochements: Rapprochement[];
  /** Versements qu'aucune période ne contient (avant le début du suivi, après le dernier jour couvert) : jamais perdus. */
  versementsHorsPeriodes: Versement[];
  rentreesHorsPeriodes: RentreeOccasionnelle[];
  anomalies: Anomalie[];
}
