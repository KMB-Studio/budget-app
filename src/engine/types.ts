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
  /**
   * Catégorie de la charge (« énergie », « assurance »…), facultative. Temps 2B-1 : sert seulement à reconnaître une dépense saisie à
   * la main qui ressemble à cette charge (K14). Sans catégorie, le moteur ne devine rien : il compare alors le montant et la date
   * seulement (45 jours, montant prévu connu) et ne suggère jamais, pour ne pas compter deux fois sans le dire.
   */
  categorie?: string | null;
  /** Aucune échéance avant cette date. */
  debut?: DateCivile | null;
  /** Dernière échéance (crédit qui se termine) : aucune échéance après cette date. */
  derniereEcheance?: DateCivile | null;
  /** Compte prévu pour une règle d'épargne ; ne désigne pas le compte d'un paiement réel. */
  compteEpargneId?: string;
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
 * CORRECTION D-C29 (propriétaire, 15 et 16 décembre 2026) : « une opération déclarée payée par anticipation doit être CONFIRMÉE effectivement avant d'être
 * considérée comme réalisée ; le passage de sa date ne suffit pas ». Le moteur n'a ni horloge ni date de saisie : il ne peut pas savoir qu'un paiement est
 * « anticipé ». C'est donc un FAIT que l'application pose (le champ facultatif `paiementAnticipe` d'un versement, d'une rentrée, d'une dépense, d'un déplacement ou d'un
 * remboursement). Sans ce champ, rien ne change (anciennes données conservées : elles ne peuvent pas être marquées après coup, le moteur ne devine jamais).
 */
export interface ConfirmationPaiement {
  /**
   * Le jour (calendrier local, AAAA-MM-JJ) où l'utilisateur a CONFIRMÉ que le paiement a bien eu lieu. Le jour du paiement est autorisé, JAMAIS avant ; une
   * confirmation datée après la date du calcul n'est pas encore effective à cette date.
   */
  faiteLe: DateCivile;
  /** Le montant du fait au moment de la confirmation (instantané) : s'il change ensuite, la confirmation tombe et le fait est réexaminé. */
  montant: Centimes;
  /** La date du fait au moment de la confirmation (instantané) : si elle change ensuite, la confirmation tombe et le fait est réexaminé. */
  dateDuFait: DateCivile;
  /**
   * D-C30 = A, D-C31 = A (16 décembre 2026) : l'EMPREINTE de la réalité du fait au moment de la confirmation (nature, sens, extrémités d'un déplacement), recopiée par
   * l'application depuis la liste `empreintesAConfirmer` du moteur. FACULTATIVE : une ancienne confirmation (sans empreinte) reste valide sur le montant et la date
   * (le moteur ne devine jamais) ; toute confirmation produite par l'étape 3 est COMPLÈTE. Si elle diffère de la réalité actuelle, la confirmation tombe.
   */
  realite?: RealiteDuFait;
  /**
   * D-C34 = A (16 décembre 2026) : le numéro de révision financière du fait au moment de la confirmation (copie de `PaiementAnticipe.revisionFinanciere`).
   * FACULTATIF (absent = 0). S'il diffère du numéro actuel du fait, la confirmation tombe, même si le fait a été remis à ses valeurs initiales.
   */
  revisionFinanciere?: number;
}

/** Une extrémité d'un déplacement dans une empreinte (la même forme que `ExtremiteDeplacement` du temps 2B-2 : genre ET identifiant du budget). */
export type ExtremiteDeRealite = { genre: 'reste-libre' } | { genre: 'budget'; budgetId: string } | { genre: 'epargne'; compteId?: string };

/** La nature d'un fait dans une empreinte (revenu, charge, crédit, épargne : celle de la ligne ; les autres : le genre de fait). */
export type NatureDuFait = 'revenu' | 'charge' | 'credit' | 'epargne' | 'depense' | 'rentree' | 'remboursement' | 'deplacement';

/**
 * D-C30 = A (16 décembre 2026) : la RÉALITÉ FINANCIÈRE d'un fait déclaré payé par anticipation, c'est-à-dire ce que la confirmation de l'utilisateur affirme :
 * sa nature, son sens (entrée ou sortie d'argent) et, pour un déplacement, le genre ET l'identifiant de sa source et de sa destination. Le montant et la date
 * sont déjà l'instantané de la confirmation. Le libellé, la personne, la catégorie, la ventilation à total égal, le lien d'un remboursement, le rattachement d'un
 * déplacement à une échéance d'épargne et le rattachement d'un versement à une autre échéance DE MÊME NATURE n'en font PAS partie : ils ne font jamais tomber une confirmation.
 */
export interface RealiteDuFait {
  nature: NatureDuFait;
  /** Compte connu d'un versement d'épargne, sans rattachement implicite. */
  compteId?: string;
  sens: 'entree' | 'sortie';
  /** Seulement pour un déplacement (et obligatoire pour lui). */
  de?: ExtremiteDeRealite;
  vers?: ExtremiteDeRealite;
}

/** Un fait déclaré payé (ou reçu) par anticipation. `confirmation: null` = aucune confirmation effective n'a été faite. */
export interface PaiementAnticipe {
  confirmation: ConfirmationPaiement | null;
  /**
   * D-C34 = A (16 décembre 2026) : le NUMÉRO DE RÉVISION FINANCIÈRE courant du fait, posé par l'APPLICATION (entier ≥ 1 ; absent = 0). Nom volontairement différent de
   * `revision` (le compteur général du stockage, qui monte à chaque modification, libellé compris). Il augmente de 1 à chaque enregistrement qui change la RÉALITÉ financière
   * du fait (montant, date, nature, sens, extrémités) et jamais pour un libellé ou une modification descriptive. Une confirmation n'est valide que si le numéro qu'elle a
   * recopié est égal à celui-ci. Le moteur compare ; il ne peut pas deviner une modification que l'application n'a pas comptée.
   */
  revisionFinanciere?: number;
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
  /** Compte réellement désigné par ce versement d'épargne (facultatif). */
  compteEpargneId?: string;
  libelle?: string;
  personne?: string;
  /** Correction D-C29 (16 décembre 2026) : ce versement est déclaré payé ou reçu PAR ANTICIPATION. Voir `PaiementAnticipe`. Facultatif : sans lui, rien ne change. */
  paiementAnticipe?: PaiementAnticipe;
}

/** Une rentrée sans échéance (cadeau, petit travail, vente, prime) : comptée une seule fois, à sa date réelle. */
export interface RentreeOccasionnelle {
  id: string;
  dateReelle: DateCivile;
  montant: Centimes;
  libelle: string;
  personne?: string;
  /** Correction D-C29 : cette rentrée est déclarée reçue PAR ANTICIPATION. Facultatif : sans lui, rien ne change. */
  paiementAnticipe?: PaiementAnticipe;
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
export type CompletudeFaits = Partial<Record<CategorieFaits, EtatCompletude | readonly DeclarationCompletude[]>>;

/**
 * Une déclaration DATÉE : « à partir de ce jour, cette catégorie est dans cet état ». Facultatif : une déclaration sans date
 * (un simple état) vaut pour TOUTES les périodes (décision D-A6, acceptée provisoirement). Avec des déclarations datées,
 * une période garde l'état en vigueur à sa FIN : rouvrir une liste aujourd'hui (« j'ai oublié une assurance ») ne rend pas
 * « partiels » les bilans des périodes déjà terminées, et déclarer « c'est tout » aujourd'hui ne rend pas « fiables »
 * des bilans plus anciens. Sans déclaration applicable : « à compléter » (jamais supposé complet).
 */
export interface DeclarationCompletude {
  etat: EtatCompletude;
  /** Premier jour où cet état s'applique. Une période l'utilise si sa fin (exclue) est APRÈS ce jour. */
  depuis: DateCivile;
}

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
  /**
   * Identifiants de versements ou de rentrées occasionnelles que l'utilisateur a CONFIRMÉS comme distincts de toute échéance
   * attendue (« ce n'est pas la même prime »). Le moteur ne les soupçonne plus de doubler une échéance (K13). Un choix de
   * l'utilisateur, jamais déduit par le moteur.
   */
  elementsDistincts?: string[];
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
  /** Présent uniquement si cette échéance est imputée à un budget de provision. MontantCompte reste le montant brut de la facture. */
  provisionBudgetId?: string;
  /** Date prévue par la règle quand l'utilisateur a déplacé CETTE échéance (sinon `null`). */
  dateNominaleInitiale: DateCivile | null;
  informative: boolean;
  versementIds: string[];
  datesReelles: DateCivile[];
  /** Une date réelle tombe hors de la période de la ligne (« reçu en mars », « reçu avant l'ouverture »). */
  recuHorsPeriode: boolean;
  rattachement: Rattachement | null;
}

export type CodeAvertissement = 'A1' | 'A3' | 'A4' | 'A5' | 'A6' | 'A7';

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
    | 'saisie-a-rapprocher'
    | 'depense-a-rapprocher'
    | 'charge-sans-categorie'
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

export type CodeIncoherence = 'K1' | 'K2' | 'K4' | 'K7' | 'K8' | 'K10' | 'K11' | 'K12' | 'K13' | 'K14' | 'K15' | 'K16' | 'K17' | 'K18';

/**
 * Une incohérence trouvée à CHAQUE calcul (R19.8). Une période qui en porte une est « à vérifier » : le moteur ne donne
 * alors AUCUN reste libre et ne la présente jamais comme fiable.
 *  - K1 : les totaux ne sont pas la somme des lignes (équation de conservation fausse) ;
 *  - K4 : deux périodes se chevauchent ou laissent un trou ;
 *  - K10 : une règle dont la dernière échéance précède le début ;
 *  - K12 *(validée le 8 décembre 2026)* : un versement ou une précision rattaché à une échéance qui n'existe plus, alors
 *    qu'une échéance de la même règle reste à payer, même éloignée (risque de double comptage après un changement de date) ;
 *  - K13 *(demandée le 8 décembre 2026)* : un versement sans échéance ou une rentrée occasionnelle (prime, 13ᵉ mois…) saisis
 *    à la main alors qu'une échéance attendue de même nature, de date et de montant voisins reste libre (risque de double
 *    comptage). L'utilisateur lève le doute en rattachant ou en confirmant que la saisie est distincte ;
 *  - K2 *(temps 2B-1)* : les parts d'une dépense ventilée ne font pas son total déclaré ;
 *  - K8 *(temps 2B-1)* : un même ticket est rattaché à plusieurs dépenses ;
 *  - K8 *(temps 2B-3, R9.10)* : un même remboursement est lié à plusieurs dépenses ;
 *  - K11 *(temps 2B-3, R9.8 et R9.11)* : une part payée par bon d'achat ou avoir dépasse le total de la dépense, ou les usages d'un bon
 *    dépassent son montant (le moteur ne peut plus dire quel argent a vraiment été payé) ;
 *  - K14 *(temps 2B-1, R5.9)* : une dépense (ou une part de dépense) saisie à la main, d'une catégorie de charge, ressemble à une
 *    échéance de cette charge restée libre : le même argent risque d'être compté deux fois (comme K13, côté dépenses) ;
 *  - K15 *(temps 2B-2, R6.3)* : un déplacement du reste libre vers l'épargne ressemble à un versement d'épargne prévu resté libre (même
 *    contrôle que K13, vu depuis le déplacement) : le moteur propose, ne rattache jamais seul ;
 *  - K16 *(temps 2B-1, R4.12)* : une catégorie est rattachée à deux budgets à la même date ; le moteur ne choisit jamais ;
 *  - K17 *(temps 2B-2, R6.4)* : un déplacement sort d'un budget plus que ce que le budget contenait à sa date (après les dépenses du
 *    jour) ; il est enregistré, jamais refusé, mais la période est « à vérifier » tant que l'utilisateur n'a pas corrigé la date,
 *    annulé le déplacement ou dit « je garde » ;
 *  - K18 *(temps 2B-1, vérification du 9 décembre 2026)* : une charge ou un crédit SANS catégorie a une échéance libre dans une
 *    période où une dépense est comptée : le moteur ne peut pas vérifier que la dépense ne la double pas. Se taire compterait la même
 *    somme deux fois sans le dire ; l'utilisateur lève le doute en indiquant la catégorie de la charge.
 */
export interface Incoherence {
  code: CodeIncoherence;
  message: string;
  donnees: Record<string, string | number | boolean | null>;
}

export type FiabiliteBilan = 'insuffisant' | 'probable';

/** Une échéance à laquelle un élément (versement, précision, rentrée) pourrait être rattaché. */
export interface CandidatRapprochement {
  cle: string;
  /** La règle de l'échéance candidate. */
  regleId: string;
  dateNominale: DateCivile;
  /** Écart avec la date de l'échéance disparue (orphelin) ou avec la date réelle de la saisie (saisie sans rattachement). */
  ecartEnJours: number;
  /** Versement : écart avec la date réelle la plus proche du versement ; `null` pour une précision et pour une saisie sans rattachement. */
  ecartDateReelleEnJours: number | null;
  /**
   * Au-delà du rayon habituel (45 jours, ou la moitié de l'écart entre deux échéances de la règle) : le moteur le PROPOSE
   * quand même, parce qu'une échéance restée libre fait courir le risque d'un double comptage, mais il ne le suggère jamais.
   */
  eloigne: boolean;
}

/**
 * Un élément qui risque de doubler une échéance, et que le moteur PROPOSE de rattacher. Il ne rattache jamais tout seul.
 *  - `echeance-disparue` : un versement ou une précision rattaché à une échéance qui n'existe plus (changement de date) ;
 *  - `saisie-sans-rattachement` : un versement sans échéance (charge payée, revenu reçu) ou une rentrée occasionnelle (prime,
 *    13ᵉ mois…) saisis à la main alors qu'une échéance attendue de même nature, de date et de montant voisins, reste libre.
 */
export interface Rapprochement {
  type: 'versement' | 'statut' | 'rentree';
  motif: 'echeance-disparue' | 'saisie-sans-rattachement';
  /** Identifiant du versement ou de la rentrée, ou clé de la précision. */
  reference: string;
  /** Clé de l'échéance disparue ; `null` pour une saisie sans rattachement (aucune clé n'a été donnée). */
  cleIntrouvable: string | null;
  /** La règle de l'élément orphelin ; `null` pour une saisie sans rattachement (les candidats peuvent venir de plusieurs règles). */
  regleId: string | null;
  /** Du plus proche au plus éloigné. */
  candidats: CandidatRapprochement[];
  /**
   * Seulement s'il n'y a AUCUNE hésitation : un seul candidat proche, ou (échéance disparue) un candidat nettement plus proche
   * de l'ancienne date ET de la date réelle. Sinon `null` : c'est à l'utilisateur de choisir.
   */
  suggestion: string | null;
}

/**
 * Temps 2B-1 (K14) : une dépense, ou UNE PART d'une dépense ventilée, saisie à la main, qui ressemble à une échéance attendue encore
 * libre : de la même catégorie, ou dont la catégorie manque d'un côté (elle n'a alors pas pu être comparée). Même principe que
 * `Rapprochement` (le moteur propose, ne rattache jamais seul), côté dépenses.
 */
export interface RapprochementDepense {
  /** Référence de la part de dépense (identifiant de la dépense si elle n'a qu'une part, sinon « dépense#numéro »). */
  reference: string;
  /** Du plus proche au plus éloigné ; `eloigne` : à plus de 45 jours (jusqu'à 366), proposé mais jamais suggéré. */
  candidats: CandidatRapprochement[];
  /** Seulement s'il n'y a AUCUNE hésitation (une seule règle, 15 jours et 5 % au plus, catégorie comparée). Sinon `null`. */
  suggestion: string | null;
  /**
   * `false` : la catégorie manque (charge sans catégorie, ou part sans catégorie) pour au moins un candidat ; le rapprochement s'est
   * fait sur le montant et la date seulement (45 jours au plus), jamais de suggestion.
   */
  categorieComparee: boolean;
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
  /** B : budgets réservés (donnés par l'appelant, ou somme des dotations de la période au temps 2B-1). */
  budgetsReserves: Centimes;
  /**
   * Temps 2B seulement (absent au temps 2A) : ce que le reste libre paie en plus des dotations : dépenses hors budget et
   * dépassements de budget (R4.4, R4.5), plus, au temps 2B-2, le solde de ses déplacements (reste libre → budget : en plus ;
   * budget ou épargne → reste libre : en moins). Le reste libre est alors R − C − S − B − cette somme.
   */
  depensesSurResteLibre?: Centimes;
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
  /**
   * L'état de chacune des quatre catégories TEL QU'IL A SERVI à ce calcul (par défaut « à compléter »). Un appelant qui fige
   * un bilan (étape 4) le conserve avec lui : il sait ainsi avec quelle fiabilité ce bilan a été produit.
   */
  completudeUtilisee: Record<CategorieFaits, EtatCompletude>;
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
  /**
   * Équation de conservation du temps 2A : revenus = charges + épargne + budgets + reste libre (+ les dépenses que le reste libre paie,
   * au temps 2B-1). L'équation complète du temps 2B (avec les cumulés et les restants des budgets) est dans le résultat des budgets.
   */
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
