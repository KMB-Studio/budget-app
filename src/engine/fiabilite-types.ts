// Moteur financier de l'étape 2 — temps 2C, lot 2C-2 : fiabilité (« certain », « probable », « insuffisant »), bornes « au plus / au moins »,
// calcul partiel, trois montants (argent restant à ce jour, reste prévisionnel, reste libre) et faits datés plus tard.
// Types du résultat. Le moteur reste PUR (aucun écran, stockage, horloge ni hasard : la date du calcul est un paramètre) et n'est pas branché.
//
// Principes (règles R11.10, R18, R19, R-C2 cas 1, R-C4, R-C5, R-C16 de `docs/temps-2c-regles.md` et `docs/regles-financieres-v2-1.md` ; décisions
// D-C19, D-C22 à D-C29 = A, F-5, F-6) :
//  - le lot est une couche ADDITIVE : chaque période garde exactement ses champs des temps 2A, 2B et 2C-1 et reçoit seulement `fiabiliteDetaillee`
//    (le champ `fiabilite` du temps 2A, « insuffisant » ou « probable », est conservé tel quel) ;
//  - une BORNE n'est jamais un montant : elle vit dans `fiabiliteDetaillee`, `resteLibre` reste absent ; un calcul partiel n'a AUCUNE valeur
//    (jamais zéro, jamais un montant) ; un inconnu n'est jamais un zéro ; une borne n'est jamais « disponible » ;
//  - « certain » est une OPTION désactivée par défaut (D-C25 = A) : sans elle, rien ne change et aucun niveau n'est « certain » ;
//  - le passage d'une date n'est JAMAIS une preuve de paiement ; un fait déjà saisi mais daté après la date du calcul est « prévu », jamais réalisé
//    (D-C29 = A) ; « réalisé » = reçu ou payé ET daté au plus tard le jour du calcul ;
//  - le reste libre et le reste prévisionnel ne changent pas (comportement des temps 2A et 2B conservé : option A du 13 décembre 2026) ;
//  - CORRECTION D-C29 (16 décembre 2026) : un fait DÉCLARÉ payé par anticipation (champ `paiementAnticipe`) n'est « réalisé » qu'après une CONFIRMATION EFFECTIVE ;
//    le passage de sa date ne suffit pas. Tant qu'elle manque, il est « à confirmer » : exclu de l'argent restant à ce jour (qui devient une borne), listé à part.
// KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider : aucun avertissement de ce lot ne refuse un geste.

import type { NatureMontant } from './budgets-types.ts';
import type { DateCivile } from './dates.ts';
import type { BilanPeriodeReport, ResultatReport } from './report-types.ts';
import type { Centimes, RealiteDuFait } from './types.ts';

// ───────────────────────────── Les options ─────────────────────────────

export interface OptionsFiabilite {
  /**
   * Active le niveau « certain » (D-C25 = A, 13 décembre 2026). DÉSACTIVÉ PAR DÉFAUT : sans cette option, aucun résultat ne change, aucun niveau
   * n'est « certain » et aucune part n'est rendue sûre par une période certaine. Avec elle, les montants des temps 2A, 2B et 2C-1 restent identiques ;
   * seule la RÉPARTITION principal / non confirmé peut changer (R-C2 cas 1 : la part née d'une période certaine est sûre).
   */
  niveauCertain?: boolean;
}

// ───────────────────────────── Un montant et sa fiabilité ─────────────────────────────

/**
 * `exact` : un montant ; `au-plus` : une borne haute (tous les manques vont vers le bas) ; `au-moins` : une borne basse (tous les manques vont vers le
 * haut, dépenses à jour) ; `partiel` : calcul partiel, AUCUNE valeur.
 */
export type EtatMontant = 'exact' | 'au-plus' | 'au-moins' | 'partiel';

/** « insuffisant » : une borne, un calcul partiel ou une période à vérifier ; « probable » : un montant d'après les saisies ; « certain » : option activée et R19.2 remplie. */
export type NiveauFiabilite = 'certain' | 'probable' | 'insuffisant';

/** Le sens dans lequel un fait manquant ferait bouger le montant : `bas` (une charge, une épargne, un budget de plus), `haut` (un revenu de plus). */
export type SensDuManque = 'bas' | 'haut' | 'mixte' | 'aucun';

export type RaisonMontant =
  | 'sens-opposes'
  | 'revenus-non-complets'
  | 'montant-estime'
  | 'depenses-non-a-jour'
  | 'a-verifier'
  | 'periode-previsionnelle'
  | 'chaine-non-fermee';

export interface MontantFiable {
  etat: EtatMontant;
  /** `null` pour un calcul partiel : jamais zéro. Une borne porte la valeur de « tout ce qui est connu » (elle n'est pas un montant). */
  valeur: Centimes | null;
  niveau: NiveauFiabilite;
  sens: SensDuManque;
  /** Vrai seulement pour une borne « au plus » NÉGATIVE : le déficit est alors certain, même si un montant manque. Jamais pour un montant exact ou « au moins ». */
  deficitCertain: boolean;
  /** Pourquoi le montant est partiel (ou pourquoi une borne n'est pas possible) ; vide pour un montant exact. */
  raisons: RaisonMontant[];
}

/** Les conditions de R19.2, lues une à une : une seule qui manque et le niveau n'est plus « certain ». */
export interface ConditionsCertain {
  /** Toutes les lignes sont reçues ou payées (jamais « attendues », « estimées », « inconnues ») et aucun versement n'est daté après la date du calcul. */
  montantsConfirmes: boolean;
  /** Les quatre catégories (revenus, charges, épargne, budgets) sont déclarées complètes. */
  categoriesCompletes: boolean;
  /** Dépenses à jour à la date du calcul (R11.10, T4). */
  depensesAJour: boolean;
  /** Aucune incohérence : la période n'est pas « à vérifier ». */
  aucuneIncoherence: boolean;
  /** Ni prévisionnelle ni provisoire. */
  periodeReelle: boolean;
}

/** « Déjà saisi, daté plus tard » : un fait prévu, jamais réalisé (D-C29 = A). */
export interface FaitDatePlusTard {
  id: string;
  nature: 'revenu' | 'charge' | 'epargne' | 'depense' | 'rentree' | 'remboursement' | 'deplacement';
  date: DateCivile;
  montant: Centimes;
}

/**
 * Pourquoi un fait déclaré payé par anticipation n'est pas encore « réalisé » (correction D-C29, décisions D-C30 à D-C34). Dans l'ordre où la règle les examine :
 *  - `non-confirme` : aucune confirmation effective n'a été faite ;
 *  - `modifie-depuis-la-confirmation` : le montant ou la date du fait n'est plus celui de la confirmation (réexamen : la confirmation tombe) ;
 *  - `realite-modifiee` (D-C30) : la nature, le sens ou les extrémités du fait ne sont plus ceux de l'empreinte de la confirmation (la confirmation tombe) ;
 *  - `revision-modifiee` (D-C34) : le numéro de révision financière du fait n'est plus celui de la confirmation (la confirmation tombe, même si le fait a été remis à ses valeurs initiales) ;
 *  - `confirmation-avant-la-date` : la confirmation date d'AVANT le jour du paiement (jamais avant) ;
 *  - `confirmation-apres-le-calcul` : la confirmation date d'APRÈS la date du calcul (pas encore effective à cette date).
 * Les raisons n'ont d'effet que sur le texte : les chiffres sont les mêmes pour toutes (une confirmation caduque a les effets d'une confirmation absente).
 */
export type RaisonAConfirmer =
  | 'non-confirme'
  | 'confirmation-avant-la-date'
  | 'confirmation-apres-le-calcul'
  | 'modifie-depuis-la-confirmation'
  | 'realite-modifiee'
  | 'revision-modifiee';

/** « Déjà saisi, déclaré payé par anticipation, À CONFIRMER » : daté au plus tard le jour du calcul, mais jamais considéré comme réalisé (D-C29, précision du 16 décembre 2026). */
export interface FaitAConfirmer {
  id: string;
  nature: FaitDatePlusTard['nature'];
  date: DateCivile;
  montant: Centimes;
  raison: RaisonAConfirmer;
}

/**
 * D-C31 = A, D-C34 = A : ce que le GESTE de confirmation d'un fait doit recopier, lu par l'application (étape 3) : l'empreinte de la réalité actuelle du fait et son
 * numéro de révision financière courant (absent quand le fait n'en a pas). Une entrée par fait à confirmer, MÊME identifiant et MÊME ordre que `faitsAConfirmer`
 * (champ parallèle, pour ne pas changer la forme des entrées déjà livrées par la correction D-C29).
 */
export interface EmpreinteAConfirmer {
  id: string;
  realite: RealiteDuFait;
  revisionFinanciere?: number;
}

/** Les faits connus de la période, toujours montrés (« un fait est montré même quand le reste libre ne l'est pas »). */
export interface FaitsConnus {
  revenus: Centimes;
  charges: Centimes;
  epargnePrevue: Centimes;
  budgetsReserves: Centimes;
  depenses: Centimes;
}

/**
 * Un avertissement de ce lot : une question ou une information, jamais un refus. A5 : dépense datée après la date du calcul ; A8 : « à jour » sans aucune dépense ;
 * A9 (correction D-C29, numéro à confirmer par le propriétaire) : un paiement déclaré par anticipation attend sa confirmation.
 */
export interface AvertissementFiabilite {
  code: 'A5' | 'A8' | 'A9';
  periode: DateCivile;
  message: string;
  donnees: Record<string, string | number | boolean | null>;
}

// ───────────────────────────── Les trois montants (R18) ─────────────────────────────

export const NATURES_DES_TROIS_MONTANTS = {
  argentRestant: 'calcule-d-apres-les-saisies',
  restePrevisionnel: 'calcule-d-apres-les-saisies',
  resteLibre: 'calcule-d-apres-les-saisies',
} as const satisfies Record<string, NatureMontant>;

/**
 * Les termes de la chaîne (R18.1, D-C29) :
 *   argent restant + revenus à venir − charges à venir − épargne à venir + faits déjà saisis datés plus tard (net, signé) = reste prévisionnel ;
 *   reste prévisionnel − budgets restants = reste libre.
 * `juste` : la chaîne se referme au centime (calculée de deux façons indépendantes). Sans date de calcul il n'y a pas de chaîne à vérifier : `true`.
 */
export interface TermesTroisMontants {
  revenusAVenir: Centimes;
  chargesAVenir: Centimes;
  epargneAVenir: Centimes;
  dejaSaisiDatePlusTard: Centimes;
  /**
   * Correction D-C29 : net signé des faits déclarés payés par anticipation et À CONFIRMER (datés au plus tard le jour du calcul, jamais réalisés). Présent
   * SEULEMENT s'il existe au moins un tel fait (sans marqueur, le résultat est strictement celui d'avant la correction). La chaîne devient :
   * argent restant + revenus à venir − charges à venir − épargne à venir + déjà saisi daté plus tard + déjà saisi à confirmer = reste prévisionnel.
   */
  dejaSaisiAConfirmer?: Centimes;
  budgetsRestants: Centimes;
  juste: boolean;
}

/** Les trois montants avec le report entrant (R18.1 : « report compris »). */
export interface TroisMontantsAvecReport {
  /** Ce que le report ajoute à la période : total du report − reste libre propre. */
  entrant: Centimes;
  /**
   * Le NOMBRE « argent restant + report » (conservé tel quel pour les anciens appelants). Il n'a aucune fiabilité propre : ne jamais l'afficher seul ni sous l'étiquette
   * « certain » ; lire `argentRestantFiable` (D-C33 = A, anomalie A-2).
   */
  argentRestant: Centimes | null;
  /**
   * D-C33 = A : « argent restant + report » avec sa fiabilité. Un fait « à confirmer » ou une échéance passée non saisie d'une période PRÉCÉDENTE est déjà compté par le report
   * (sens inversé : une sortie → « au moins », une entrée → « au plus ») ; un fait de la période courante garde son sens ; sens opposés → calcul partiel, sans valeur ; jamais
   * « certain » dès qu'une période précède ; une somme « à vérifier » dans le report entrant → calcul partiel, raison « a-verifier ». `null` sans date de calcul.
   */
  argentRestantFiable: MontantFiable | null;
  /**
   * P-4 : la somme « à vérifier » que porte le report de cette période (celle qui vient des périodes précédentes comprise), montrée À CÔTÉ : jamais absorbée dans un chiffre,
   * jamais « disponible », jamais utilisée pour une suggestion d'épargne. Quand elle n'est pas nulle, `argentRestantFiable` est un calcul partiel (raison « a-verifier »).
   */
  aVerifier: Centimes;
  restePrevisionnel: Centimes | null;
  /** Le total du report du mois (le reste libre « avec report »). */
  resteLibre: Centimes;
}

export interface TroisMontants {
  /** La date du calcul (le paramètre `aujourdhui`) ; `null` si le moteur n'en a pas reçu. */
  dateDuCalcul: DateCivile | null;
  /** Reçu − sorti À CE JOUR, cumulés entrants compris, sans ce qui reste à payer ; `null` sans date de calcul (jamais zéro). */
  argentRestant: MontantFiable | null;
  restePrevisionnel: MontantFiable;
  /** Le reste libre du moteur (« Il vous reste ») : jamais « certain » (il contient des réservations de budgets). */
  resteLibre: MontantFiable;
  natures: typeof NATURES_DES_TROIS_MONTANTS;
  termes: TermesTroisMontants;
  /** Les échéances dont la date nominale est PASSÉE et pour lesquelles aucun versement n'est saisi : « attendues », jamais « payées » (le passage d'une date n'est pas une preuve). */
  echeancesPasseesNonConfirmees: string[];
  faitsDatesPlusTard: FaitDatePlusTard[];
  /** Correction D-C29 : les faits déclarés payés par anticipation qui attendent une confirmation effective. Présent SEULEMENT s'il y en a au moins un. */
  faitsAConfirmer?: FaitAConfirmer[];
  /** D-C31, D-C34 : l'empreinte et le numéro à recopier pour chaque fait à confirmer (même identifiant, même ordre). Présent SEULEMENT quand `faitsAConfirmer` l'est. */
  empreintesAConfirmer?: EmpreinteAConfirmer[];
  avecReport: TroisMontantsAvecReport | null;
}

// ───────────────────────────── Le résultat ─────────────────────────────

export interface FiabilitePeriode {
  /** À la date du calcul (jamais stocké) : la confirmation couvre toute la période terminée, ou tout jusqu'au jour du calcul ; une période qui n'a pas commencé : sans objet (remplie). */
  depensesAJour: boolean;
  sens: SensDuManque;
  conditionsCertain: ConditionsCertain;
  /** Le reste libre PROPRE de la période, sans report. */
  propre: MontantFiable;
  /** Le total, report compris (R-C5 : les bornes traversent la chaîne). */
  total: MontantFiable;
  faitsConnus: FaitsConnus;
  trois: TroisMontants;
  avertissements: AvertissementFiabilite[];
}

export interface BilanPeriodeFiabilite extends BilanPeriodeReport {
  /**
   * Le détail de fiabilité. NOM DIFFÉRENT de `fiabilite` (le champ du temps 2A, « insuffisant » ou « probable », conservé tel quel) : les deux coexistent.
   */
  fiabiliteDetaillee: FiabilitePeriode;
}

export interface ResultatFiabilite extends Omit<ResultatReport, 'periodes'> {
  periodes: BilanPeriodeFiabilite[];
}
