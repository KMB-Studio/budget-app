// Moteur financier de l'étape 2 — temps 2C, lot 2C-1 : report entre les périodes, « il me reste X » (confirmation du reste) et déficit « non reporté ».
// Types du résultat et des faits. Le moteur reste PUR (aucun écran, stockage, horloge ni hasard) et n'est pas branché sur l'application.
//
// Principes (règles R10, R12, R19 et R-C1 à R-C7 de `docs/temps-2c-regles.md`, décision D-C19 = A du 12 décembre 2026) :
//  - le report d'une période est fait de PARTS, chacune avec sa période d'origine et son statut ; le statut n'est jamais un fait saisi, il est
//    recalculé à chaque calcul (« sûr » seulement par une déclaration « il me reste X » ou par la confirmation explicite d'une somme à vérifier) ;
//  - un déficit reste TOUJOURS dans le montant principal, jamais imputé au non confirmé ;
//  - un report inconnu (calcul partiel, période « à vérifier », période prévisionnelle) n'est JAMAIS un zéro : tous ses montants sont absents ;
//  - le moteur ne modifie jamais un fait ni un chiffre des temps 2A et 2B ; il ajoute seulement le champ `report` à chaque période.
// KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider : le moteur ne refuse aucun geste, il signale.

import type { BilanPeriodeBudgets, NatureMontant, ResultatBudgets } from './budgets-types.ts';
import type { DateCivile } from './dates.ts';
import type { Centimes } from './types.ts';

// ───────────────────────────── Les faits saisis ─────────────────────────────

/** Pourquoi le reste déclaré n'est pas celui qui est calculé (R10.5). Obligatoire dès que l'ajustement n'est pas nul. */
export const MOTIFS_DECLARATION = ['depenses-non-saisies', 'revenu-non-saisi', 'erreur-de-saisie', 'autre'] as const;
export type MotifDeclaration = (typeof MOTIFS_DECLARATION)[number];

/** Pourquoi un déficit n'est pas reporté (R10.6, troisième façon). Obligatoire. */
export const MOTIFS_DEFICIT_NON_REPORTE = ['couvert-autrement-hors-kombien', 'montant-saisi-par-erreur', 'autre'] as const;
export type MotifDeficitNonReporte = (typeof MOTIFS_DEFICIT_NON_REPORTE)[number];

/**
 * « Il me reste X € » à la fin d'une période (R10.5). `montant` est ce que l'utilisateur dit (négatif permis : un déficit déclaré).
 * `ajustement` est la différence entre le montant déclaré et le montant CALCULÉ au moment de la déclaration : un fait FIGÉ (il ne se
 * recalcule jamais quand une correction change le calculé ensuite) ; `null` = rien n'a été comparé.
 */
export interface DeclarationReste {
  id: string;
  /** Début de la période (un début de période : jamais une date décalée par le moteur). */
  periodeDebut: DateCivile;
  montant: Centimes;
  ajustement: Centimes | null;
  /** Obligatoire quand l'ajustement n'est ni nul ni absent. */
  motif?: MotifDeclaration | null;
  /** Instant de la déclaration (texte ISO 8601) : la plus récente non annulée est retenue, les autres restent dans l'historique. */
  faiteLe: string;
  /**
   * Numéro d'enregistrement : entier ≥ 1, croissant, JAMAIS réutilisé (même après une annulation), conservé par les sauvegardes. Il dit dans quel ordre
   * les déclarations ont RÉELLEMENT été enregistrées, ce que l'instant (à la seconde, horloge du téléphone) ne dit pas toujours. Absent (ou `null`) sur
   * les anciennes données. Il ne sert qu'avec l'option `ordreDesDeclarations: 'enregistrement'` (correction du lot 2C-1, 13 décembre 2026) ;
   * `prochainRangDeclaration` donne le numéro de la déclaration à enregistrer.
   */
  rang?: number | null;
  /** Annulée : n'a jamais existé pour tous les calculs (l'ajustement part avec elle) ; reste visible dans l'historique. */
  annulee?: boolean;
}

/** « Ne pas reporter ce déficit » (R10.6) : un ajustement visible de MONTANT FIXE, avec motif. Il ne fait jamais apparaître d'argent utilisable. */
export interface TraitementDeficit {
  id: string;
  periodeDebut: DateCivile;
  /** Toujours positif : ce que l'utilisateur retire du déficit de cette période. */
  montant: Centimes;
  motif: MotifDeficitNonReporte;
  annule?: boolean;
}

/** « Je confirme ces X € » : la somme À VÉRIFIER née dans cette période (écart plus haut que le confirmé) devient sûre (F-5, L1). */
export interface ConfirmationEcart {
  id: string;
  periodeDebut: DateCivile;
  annulee?: boolean;
}

export interface FaitsReport {
  declarations?: readonly DeclarationReste[];
  traitementsDeficit?: readonly TraitementDeficit[];
  confirmationsEcart?: readonly ConfirmationEcart[];
}

// ───────────────────────────── Le résultat ─────────────────────────────

/**
 * Le statut d'une part, TOUJOURS recalculé : « sûr » = confirmé par une déclaration (ou une confirmation d'écart), « non confirmé » = le reste
 * libre propre d'une période que rien n'a confirmée, « à vérifier » = somme à part, jamais utilisable sans confirmation explicite, « déficit » =
 * part négative, sans statut, toujours dans le montant principal.
 */
export type StatutPart = 'sur' | 'non-confirme' | 'a-verifier' | 'deficit';

/** Une part du report : sa période d'origine (le début de la période où elle est née) et son montant (jamais nul ; négatif seulement si « déficit »). */
export interface PartReport {
  origine: DateCivile;
  /** Si vrai : la date est une référence de classement du bloc, pas une provenance. Toujours non confirmé hors déclaration explicite du reste encore présent. */
  origineIndeterminee?: true;
  montant: Centimes;
  statut: StatutPart;
}

export type RaisonReportInconnu = 'calcul-partiel' | 'a-verifier' | 'periode-previsionnelle' | 'report-precedent-inconnu' | 'continuite-rompue';

export type GenreAjustement = 'declaration' | 'deficit-non-reporte';

/** Un ajustement VISIBLE : jamais caché dans un total. */
export interface AjustementReport {
  id: string;
  genre: GenreAjustement;
  montant: Centimes;
  motif: MotifDeclaration | MotifDeficitNonReporte;
}

/**
 * Un écart signalé (F-5, F-6) : ce que l'utilisateur a confirmé n'est plus ce que les faits soutiennent. Jamais ajouté, jamais absorbé en silence.
 * `ecart` = confirmé − soutenu. `faits-plus-bas` : les faits soutiennent MOINS que le confirmé (le principal suit les faits, le confirmé reste dans
 * l'historique) ; `faits-plus-haut` : les faits soutiennent PLUS (l'excédent est une somme À VÉRIFIER, jamais le principal).
 */
export interface EcartReport {
  periodeDebut: DateCivile;
  confirme: Centimes;
  soutenu: Centimes;
  ecart: Centimes;
  sens: 'faits-plus-bas' | 'faits-plus-haut';
}

/** `ambigue` : à égalité pour la dernière place, sans que l'instant ni le numéro ne départage (aucun ordre n'est inventé ; option « enregistrement »). */
export type EtatDeclaration = 'retenue' | 'remplacee' | 'annulee' | 'ambigue';

/**
 * Comment départager deux déclarations de la même période (correction du lot 2C-1, 13 décembre 2026) :
 * - `enregistrement` (PAR DÉFAUT depuis le 13 décembre 2026) : le numéro d'enregistrement quand toutes les déclarations non annulées en ont un, sinon
 *   l'instant, puis le numéro pour deux déclarations numérotées au même instant ; ce que rien ne départage est AMBIGU (aucune déclaration retenue,
 *   aucun ordre inventé) ;
 * - `identifiant` (ancien départage, à demander explicitement) : la plus récente par l'instant, puis l'identifiant le plus grand (comportement du
 *   lot 2C-1 avant la correction).
 */
export type OrdreDesDeclarations = 'identifiant' | 'enregistrement';

export interface OptionsReport {
  ordreDesDeclarations?: OrdreDesDeclarations;
  /**
   * Lot 2C-2, R-C2 cas 1 (option `niveauCertain` de la fiabilité, désactivée par défaut) : les débuts des périodes CERTAINES (ses propres faits : tout
   * confirmé, listes complètes, dépenses à jour). La part née d'une telle période est « sûre » (au plus ce que son reste libre porte en propre : jamais
   * de l'argent déplacé non confirmé d'une autre période) ; sans cette option, ou pour une autre période, elle reste « non confirmée ». Ne change
   * jamais un montant, seulement la RÉPARTITION principal / non confirmé. Un début de période inconnu est refusé (jamais décalé).
   */
  periodesCertaines?: readonly DateCivile[];
}

export interface HistoriqueDeclaration {
  declaration: DeclarationReste;
  etat: EtatDeclaration;
}

/** Ce qui pèse sur un mois en déficit (R10.7) : des faits, JAMAIS une interprétation. Les montants peuvent se recouper. */
export type CodeCause = 'depenses-hors-budget' | 'depassements-de-budgets' | 'deplacements-depuis-le-reste-libre';

export interface CauseDeficit {
  code: CodeCause;
  montant: Centimes;
}

export type MentionPeriode = { genre: 'suivi-commence-le'; date: DateCivile } | { genre: 'periode-provisoire' };

/** Rien n'est perdu ni doublé : total = ce qui entre + reste libre propre + ajustements. */
export interface ContinuiteReport {
  gauche: Centimes;
  droite: Centimes;
  juste: boolean;
}

/** S-94 : un déplacement du reste libre que le total de la période ne couvre plus (à hauteur de `montant`). Une explication, jamais un refus. */
export interface DeplacementsNonCouverts {
  deplacementIds: string[];
  montant: Centimes;
}

/** Un fait qui n'a aucun effet sur cette période parce qu'il n'y a rien à comparer : conservé et dit, jamais perdu. */
export interface FaitSansEffet {
  id: string;
  genre: 'ajustement-de-declaration' | 'traitement-non-reporte';
  raison: 'rien-a-comparer';
}

export const NATURES_DES_MONTANTS_REPORT = {
  principal: 'calcule-d-apres-les-saisies',
  nonConfirme: 'calcule-d-apres-les-saisies',
  aVerifier: 'calcule-d-apres-les-saisies',
  total: 'calcule-d-apres-les-saisies',
  ajustement: 'saisi',
  declaration: 'saisi',
} as const satisfies Record<string, NatureMontant>;

export interface ReportPeriode {
  /** Les quatre montants sont connus ensemble ou absents ensemble : jamais « à moitié connus », jamais un zéro pour un inconnu. */
  connu: boolean;
  raisonInconnu: RaisonReportInconnu | null;
  /** Ce que la période précédente a donné est inconnu (calcul partiel, « à vérifier », prévisionnelle) : le report ne repart que d'une déclaration. */
  entrantInconnu: boolean;
  /** Les parts reçues de la période précédente. */
  entrant: PartReport[];
  /** Les parts qui sortent de cette période (la part propre positive comprise, « non confirmée »). Vide quand le report est inconnu. */
  sortant: PartReport[];
  /** Le reste libre PROPRE de la période, sans report (celui du moteur des budgets) ; `null` = inconnu. */
  propre: Centimes | null;
  /** Le total juste avant la déclaration retenue (report compris) ; `null` si inconnu. */
  calculeAvantDeclaration: Centimes | null;
  /** La déclaration retenue (la plus récente non annulée) ; `null` si aucune, ou si plusieurs sont ambiguës (ordre « enregistrement », par défaut). */
  declaration: DeclarationReste | null;
  /**
   * Présent SEULEMENT s'il y a une ambiguïté (absent sinon, et toujours absent avec l'ancien départage « identifiant ») : les identifiants (dans
   * l'ordre alphabétique, pour l'affichage : ce n'est PAS un ordre d'enregistrement) des déclarations à égalité pour la dernière place. La période
   * se calcule alors comme sans déclaration ; une nouvelle déclaration ou l'annulation de l'une des deux lève l'ambiguïté.
   */
  declarationsAmbigues?: string[];
  /** TOUTES les déclarations de la période, remplacées et annulées comprises. */
  historique: HistoriqueDeclaration[];
  ajustements: AjustementReport[];
  faitsSansEffet: FaitSansEffet[];
  /** L'écart de CETTE période (null = aucun). */
  ecart: EcartReport | null;
  /** Les écarts non résolus de cette période et des précédentes (une déclaration postérieure les remplace). */
  ecartsOuverts: EcartReport[];
  /** Vrai tant qu'un écart est ouvert ou qu'une somme est à vérifier : aucune suggestion d'épargne supplémentaire dans ce cas (F-6, S-266). */
  ecartNonResolu: boolean;
  /** Principal négatif et non confirmé positif : ce que la confirmation des périodes précédentes couvrirait (jamais déjà utilisé). */
  coupleSiConfirme: Centimes | null;
  deplacementsNonCouverts: DeplacementsNonCouverts | null;
  causes: CauseDeficit[];
  mention: MentionPeriode | null;
  continuite: ContinuiteReport | null;
  /** Le montant principal : le total moins le non confirmé des périodes précédentes et moins les sommes à vérifier. Un déficit y reste toujours. */
  principal: Centimes | null;
  /** Le report non confirmé : les parts non confirmées des périodes PRÉCÉDENTES, affichées à part. */
  nonConfirme: Centimes | null;
  /** Les sommes à vérifier : jamais utilisables sans confirmation explicite. */
  aVerifier: Centimes | null;
  /** Principal + non confirmé + à vérifier : tout ce que KOMBIEN porte, sans rien perdre. */
  total: Centimes | null;
  natures: typeof NATURES_DES_MONTANTS_REPORT;
}

export interface BilanPeriodeReport extends BilanPeriodeBudgets {
  report: ReportPeriode;
}

export type RaisonFaitHorsPeriodes = 'avant-le-debut-du-suivi' | 'apres-les-periodes-calculees' | 'periode-previsionnelle';

/** Une déclaration qu'aucune période réelle ne contient : conservée, listée, jamais appliquée, jamais perdue. */
export interface DeclarationHorsPeriodes {
  id: string;
  periodeDebut: DateCivile;
  montant: Centimes;
  annulee: boolean;
  raison: RaisonFaitHorsPeriodes;
}

export interface TraitementHorsPeriodes {
  id: string;
  periodeDebut: DateCivile;
  montant: Centimes;
  annule: boolean;
  raison: RaisonFaitHorsPeriodes;
}

export interface ConfirmationHorsPeriodes {
  id: string;
  periodeDebut: DateCivile;
  annulee: boolean;
  raison: RaisonFaitHorsPeriodes;
}

export interface ResultatReport extends Omit<ResultatBudgets, 'periodes'> {
  periodes: BilanPeriodeReport[];
  declarationsHorsPeriodes: DeclarationHorsPeriodes[];
  traitementsHorsPeriodes: TraitementHorsPeriodes[];
  confirmationsHorsPeriodes: ConfirmationHorsPeriodes[];
}
