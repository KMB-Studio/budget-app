import type { PartReport } from './report-types.ts';
// Temps 2C, lot 2C-2 : fiabilité (« certain », « probable », « insuffisant »), bornes « au plus / au moins », calcul partiel, trois montants (R18) et
// faits datés plus tard (D-C29). Le moteur reste PUR (aucun écran, aucun stockage, aucune horloge, aucun hasard : la date du calcul est un paramètre)
// et n'est pas branché sur l'application.
//
// C'est une couche ADDITIVE, calculée APRÈS les temps 2A, 2B et 2C-1 : elle lit leurs résultats, n'en change aucun montant, et ajoute à chaque période le
// seul champ `fiabiliteDetaillee`. La seule exception, volontaire et désactivée par défaut (D-C25 = A) : avec l'option `niveauCertain`, la part née d'une
// période CERTAINE devient « sûre » dans le report (R-C2 cas 1) ; cela ne change que la RÉPARTITION principal / non confirmé, jamais un montant.
//
// Règles de ce module (voir `docs/moteur-etape-2c2.md`) :
//  - une borne n'existe que si ses conditions sont toutes remplies sur TOUTE la chaîne des périodes (R19.5, R19.6, R-C5) ; sinon, calcul partiel ;
//  - un inconnu n'est jamais un zéro, une borne n'est jamais un montant ni « disponible » ;
//  - « réalisé » = reçu ou payé ET daté au plus tard le jour du calcul ; le passage d'une date n'est JAMAIS une preuve de paiement (R19.4) ;
//  - un fait déjà saisi mais daté plus tard est « prévu » (D-C29 = A) : exclu de l'argent restant, de « certain » et des bornes ;
//  - CORRECTION D-C29 (16 décembre 2026) : un fait DÉCLARÉ payé par anticipation (champ facultatif `paiementAnticipe`) n'est « réalisé » qu'après une CONFIRMATION
//    EFFECTIVE (le jour du paiement ou après, jamais avant, jamais datée après le calcul, jamais périmée par une modification) : le passage de sa date ne suffit pas.
//    Tant qu'elle manque, il est « à confirmer » : exclu de l'argent restant à ce jour (qui devient une borne), listé à part, jamais « certain ». Sans marqueur, le
//    résultat est strictement celui d'avant la correction.
//  - DÉCISIONS D-C30 À D-C34 (16 décembre 2026) : une confirmation tombe aussi quand la RÉALITÉ financière du fait change (nature, sens, extrémités d'un déplacement :
//    empreinte `realite` recopiée par le geste de confirmation) ou quand son numéro de révision financière (`revisionFinanciere`, posé par l'application) diffère de
//    celui que la confirmation a recopié ; « argent restant + report » a sa fiabilité propre (`avecReport.argentRestantFiable`). Le moteur COMPARE ; il ne devine jamais
//    une modification que l'application n'a pas comptée, et une ancienne confirmation (sans empreinte ni numéro) reste valide sur le montant et la date.
// KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.

import { calculerBilansAvecBudgets } from './budgets.ts';
import type { BilanPeriodeBudgets, ExtremiteDeplacement, FaitsBudgets, ResultatBudgets } from './budgets-types.ts';
import { comparerDates, estDateValide, libelleDate, type DateCivile } from './dates.ts';
import { libelleEuros } from './deplacements.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import {
  NATURES_DES_TROIS_MONTANTS,
  type AvertissementFiabilite,
  type BilanPeriodeFiabilite,
  type ConditionsCertain,
  type EmpreinteAConfirmer,
  type EtatMontant,
  type FaitAConfirmer,
  type FaitDatePlusTard,
  type FaitsConnus,
  type FiabilitePeriode,
  type MontantFiable,
  type NiveauFiabilite,
  type OptionsFiabilite,
  type RaisonAConfirmer,
  type RaisonMontant,
  type ResultatFiabilite,
  type SensDuManque,
  type TroisMontants,
} from './fiabilite-types.ts';
import { ajouterReport } from './report.ts';
import type { BilanPeriodeReport, FaitsReport, OptionsReport, ReportPeriode } from './report-types.ts';
import type { Centimes, ConfirmationPaiement, ExtremiteDeRealite, FaitsMoteur, Ligne, NatureDuFait, NatureRegle, OptionsCalcul, PaiementAnticipe, RealiteDuFait } from './types.ts';

// ───────────────────────────── Un montant et ses bornes (R19.5, R19.6) ─────────────────────────────

/** Ce qui peut faire bouger un montant : un manque vers le bas (charge, épargne, budget de plus) ou vers le haut (revenu de plus). */
interface Directions {
  bas: boolean;
  haut: boolean;
}

function sensDe({ bas, haut }: Directions): SensDuManque {
  return bas && haut ? 'mixte' : bas ? 'bas' : haut ? 'haut' : 'aucun';
}

/** Tout ce qui manque à une période : les montants inconnus et les catégories pas encore déclarées complètes (R19.3). */
function directionsDe(bilan: BilanPeriodeBudgets): Directions {
  return {
    bas: bilan.manques.some((m) => m.nature !== 'revenu') || bilan.categoriesACompleter.some((c) => c !== 'revenus'),
    haut: bilan.manques.some((m) => m.nature === 'revenu') || bilan.categoriesACompleter.includes('revenus'),
  };
}

interface EntreesDuClassement extends Directions {
  /** Un montant ESTIMÉ entre dans le calcul (condition c : aucune borne ne s'appuie sur une estimation). */
  estime: boolean;
  /** Condition (e) de « au moins » : dépenses à jour (à la date du calcul, sur toute la chaîne). */
  aJour: boolean;
  aVerifier: boolean;
  previsionnelle: boolean;
  chaineNonFermee: boolean;
  revenusIncomplets: boolean;
  /** La valeur de « tout ce qui est connu » (jamais un zéro pour un inconnu). */
  valeur: Centimes;
}

/**
 * Le seul endroit où un état est décidé, pour la période, l'argent restant et la chaîne :
 *  - aucun manque → montant exact ; manques tous vers le bas → « au plus » ; tous vers le haut → « au moins », SI les dépenses sont à jour ;
 *  - sens opposés, montant estimé, dépenses pas à jour pour un manque vers le haut, période à vérifier ou prévisionnelle → CALCUL PARTIEL, sans valeur.
 * Le niveau n'est pas décidé ici : toute borne ou calcul partiel est « insuffisant » ; un montant exact est « probable » ou « certain » (par l'appelant).
 */
function classer(e: EntreesDuClassement): { etat: EtatMontant; valeur: Centimes | null; sens: SensDuManque; deficitCertain: boolean; raisons: RaisonMontant[] } {
  const raisons: RaisonMontant[] = [];
  if (e.aVerifier) {
    raisons.push('a-verifier');
  }
  if (e.previsionnelle) {
    raisons.push('periode-previsionnelle');
  }
  if (e.chaineNonFermee) {
    raisons.push('chaine-non-fermee');
  }
  const opposes = e.bas && e.haut;
  if (opposes) {
    raisons.push('sens-opposes');
    if (e.revenusIncomplets) {
      raisons.push('revenus-non-complets');
    }
  }
  const estimeAvecManque = e.estime && (e.bas || e.haut);
  if (estimeAvecManque) {
    raisons.push('montant-estime');
  }
  const hautSansDepensesAJour = e.haut && !e.bas && !e.aJour;
  if (hautSansDepensesAJour) {
    raisons.push('depenses-non-a-jour');
  }
  const sens = sensDe(e);
  if (e.aVerifier || e.previsionnelle || e.chaineNonFermee || opposes || estimeAvecManque || hautSansDepensesAJour) {
    return { etat: 'partiel', valeur: null, sens, deficitCertain: false, raisons };
  }
  if (e.bas) {
    return { etat: 'au-plus', valeur: e.valeur, sens: 'bas', deficitCertain: e.valeur < 0, raisons };
  }
  if (e.haut) {
    return { etat: 'au-moins', valeur: e.valeur, sens: 'haut', deficitCertain: false, raisons };
  }
  return { etat: 'exact', valeur: e.valeur, sens: 'aucun', deficitCertain: false, raisons };
}

function montantFiable(classement: ReturnType<typeof classer>, certain: boolean): MontantFiable {
  const niveau: NiveauFiabilite = classement.etat !== 'exact' ? 'insuffisant' : certain ? 'certain' : 'probable';
  return { etat: classement.etat, valeur: classement.valeur, niveau, sens: classement.sens, deficitCertain: classement.deficitCertain, raisons: classement.raisons };
}

// ───────────────────────────── Dépenses à jour, conditions de « certain » ─────────────────────────────

/**
 * « Dépenses à jour » à la date du calcul (R11.10, T4) : la confirmation couvre toute la période terminée, ou tous les jours jusqu'à la date du calcul pour la
 * période en cours ; une période qui n'a pas commencé n'a aucune dépense possible (condition sans objet, considérée remplie). Sans date de calcul, seule une
 * couverture COMPLÈTE de la période compte. « À jour jusqu'au [date] » trop courte et « non confirmées » comptent pareil : pas à jour. Jamais stocké.
 */
function depensesAJourA(bilan: BilanPeriodeBudgets, aujourdhui: DateCivile | undefined): boolean {
  if (aujourdhui !== undefined && comparerDates(aujourdhui, bilan.periode.debut) < 0) {
    return true;
  }
  if (bilan.budgets.etatDepenses === 'a-jour') {
    return true;
  }
  const jusqua = bilan.budgets.confirmeJusquau;
  return aujourdhui !== undefined && jusqua !== null && comparerDates(aujourdhui, bilan.periode.fin) < 0 && comparerDates(jusqua, aujourdhui) >= 0;
}

/** Toutes les lignes comptées sont reçues ou payées (ou dites non versées), aucun versement n'est daté après la date du calcul. */
function montantsConfirmes(bilan: BilanPeriodeBudgets, aujourdhui: DateCivile | undefined): boolean {
  return bilan.lignes.every(
    (l) => l.informative || ((l.etat === 'recu-paye' || l.etat === 'non-verse') && (aujourdhui === undefined || l.datesReelles.every((d) => comparerDates(d, aujourdhui) <= 0))),
  );
}

// ───────────────────────────── Ce qui ne dépend pas du report ─────────────────────────────

interface BasePeriode {
  aJour: boolean;
  directions: Directions;
  estime: boolean;
  conditions: ConditionsCertain;
  /** La période est certaine (option activée, état exact, toutes les conditions de R19.2). */
  certaine: boolean;
  propre: MontantFiable;
  faitsConnus: FaitsConnus;
  avertissements: AvertissementFiabilite[];
}

function sommeMontants(valeurs: readonly Centimes[]): Centimes {
  return valeurs.reduce((total, x) => total + x, 0);
}

function basePeriode(bilan: BilanPeriodeBudgets, aujourdhui: DateCivile | undefined, niveauCertain: boolean, flux: FluxPeriode): BasePeriode {
  const aJour = depensesAJourA(bilan, aujourdhui);
  const directions = directionsDe(bilan);
  const estime = bilan.estimes.length > 0;
  const aConfirmer = flux.autres.filter((f) => estAConfirmer(f.etat));
  const conditions: ConditionsCertain = {
    // Un paiement déclaré par anticipation sans confirmation effective n'est pas « confirmé » (correction D-C29), même si sa date est passée.
    montantsConfirmes: montantsConfirmes(bilan, aujourdhui) && aConfirmer.length === 0 &&
      !bilan.budgets.lignes.some(l=>(l.cumulInitialDeclare?.entrantNonConfirme??0)>0),
    categoriesCompletes: bilan.categoriesACompleter.length === 0,
    depensesAJour: aJour,
    aucuneIncoherence: !bilan.aVerifier,
    periodeReelle: !bilan.periode.previsionnelle && !bilan.periodeProvisoire,
  };
  const classement = classer({
    ...directions,
    estime,
    aJour,
    aVerifier: bilan.aVerifier,
    previsionnelle: bilan.periode.previsionnelle,
    chaineNonFermee: false,
    revenusIncomplets: bilan.categoriesACompleter.includes('revenus'),
    valeur: bilan.sousTotalConnu,
  });
  const certaine = niveauCertain && classement.etat === 'exact' && Object.values(conditions).every(Boolean);
  const faitsConnus: FaitsConnus = {
    revenus: bilan.revenus,
    charges: bilan.charges,
    epargnePrevue: bilan.epargnePrevue,
    budgetsReserves: bilan.budgetsReserves,
    depenses: sommeMontants(bilan.budgets.depenses.map((d) => d.montant)),
  };
  const avertissements: AvertissementFiabilite[] = [];
  if (aujourdhui !== undefined) {
    for (const d of bilan.budgets.depenses) {
      if (comparerDates(d.dateReelle, aujourdhui) > 0) {
        avertissements.push({
          code: 'A5',
          periode: bilan.periode.debut,
          message: `La date du jour (${libelleDate(aujourdhui)}) est antérieure à la date d'une dépense déjà saisie (${libelleDate(d.dateReelle)}) : elle est comptée comme prévue, jamais comme déjà faite.`,
          donnees: { reference: d.reference, dateReelle: d.dateReelle, nature: 'depense' },
        });
      }
    }
  }
  const jusqua = bilan.budgets.confirmeJusquau;
  if (jusqua !== null && !bilan.budgets.depenses.some((d) => comparerDates(d.dateReelle, jusqua) <= 0)) {
    avertissements.push({
      code: 'A8',
      periode: bilan.periode.debut,
      message: `Vous avez indiqué que toutes vos dépenses sont notées jusqu'au ${libelleDate(jusqua)}, mais aucune dépense n'est saisie jusque-là. Est-ce bien le cas ?`,
      donnees: { jusquau: jusqua },
    });
  }
  // A9 (correction D-C29) : une question, jamais un refus. Seulement avec une date de calcul (sans elle, rien n'est « daté plus tôt » ou « plus tard »).
  if (aujourdhui !== undefined) {
    for (const f of aConfirmer) {
      avertissements.push({
        code: 'A9',
        periode: bilan.periode.debut,
        message: messageAConfirmer(f),
        donnees: { reference: f.id, dateReelle: f.date, nature: f.nature, raison: f.etat as RaisonAConfirmer },
      });
    }
  }
  return { aJour, directions, estime, conditions, certaine, propre: montantFiable(classement, certaine), faitsConnus, avertissements };
}

// ───────────────────────────── Les paiements déclarés par anticipation (correction D-C29) ─────────────────────────────

/** Ce que l'on sait d'un fait déclaré payé par anticipation : son marqueur et l'état ACTUEL du fait (date, montant), pour détecter une modification. */
interface Anticipe {
  marqueur: PaiementAnticipe;
  /** Réalité spécifique d'un mouvement nommé, au lieu de la nature générique de sa ligne. */
  realite?: RealiteDuFait;
  date: DateCivile;
  montant: Centimes;
}

/** `realise` : compté dans l'argent restant ; `prevu` : daté après la date du calcul ; sinon « à confirmer » (déclaré payé par anticipation, sans confirmation effective). */
type EtatFait = 'realise' | 'prevu' | RaisonAConfirmer;

const estAConfirmer = (etat: EtatFait): etat is RaisonAConfirmer => etat !== 'realise' && etat !== 'prevu';

// ───────────────────────────── La réalité financière d'un fait (D-C30 = A) ─────────────────────────────

/** Les réalités qui ne dépendent que de la nature (constantes : aucun objet n'est construit pour un fait ordinaire). */
const REALITE_DE_LIGNE: Record<NatureRegle, RealiteDuFait> = {
  revenu: { nature: 'revenu', sens: 'entree' },
  charge: { nature: 'charge', sens: 'sortie' },
  credit: { nature: 'credit', sens: 'sortie' },
  epargne: { nature: 'epargne', sens: 'sortie' },
};
const REALITE_RENTREE: RealiteDuFait = { nature: 'rentree', sens: 'entree' };
const REALITE_DEPENSE: RealiteDuFait = { nature: 'depense', sens: 'sortie' };
const REALITE_REMBOURSEMENT: RealiteDuFait = { nature: 'remboursement', sens: 'entree' };

const copieExtremite = (e: ExtremiteDeplacement | ExtremiteDeRealite): ExtremiteDeRealite =>
  e.genre === 'budget' ? { genre: 'budget', budgetId: e.budgetId } :
  e.genre === 'epargne' && e.compteId !== undefined ? { genre: 'epargne', compteId: e.compteId } : { genre: e.genre };

/** Un déplacement qui entre dans l'argent restant (apport : l'épargne revient) ou en sort (vers l'épargne) : son sens et ses deux extrémités (genre ET identifiant) en sont la réalité. */
function realiteDeDeplacement(de: ExtremiteDeplacement, vers: ExtremiteDeplacement, sens: 'entree' | 'sortie'): RealiteDuFait {
  return { nature: 'deplacement', sens, de: copieExtremite(de), vers: copieExtremite(vers) };
}

function memeExtremite(x: ExtremiteDeRealite | undefined, y: ExtremiteDeRealite | undefined): boolean {
  if (x === undefined || y === undefined) {
    return x === y;
  }
  return x.genre === y.genre &&
    (x.genre !== 'budget' || (y.genre === 'budget' && x.budgetId === y.budgetId)) &&
    (x.genre !== 'epargne' || (y.genre === 'epargne' && x.compteId === y.compteId));
}

/** Deux réalités sont les mêmes quand la nature, le sens et (pour un déplacement) les deux extrémités sont les mêmes. Rien d'autre n'en fait partie. */
function memeRealite(a: RealiteDuFait, b: RealiteDuFait): boolean {
  return a.nature === b.nature && a.sens === b.sens && a.compteId === b.compteId && memeExtremite(a.de, b.de) && memeExtremite(a.vers, b.vers);
}

function copieRealite(r: RealiteDuFait): RealiteDuFait {
  const copie: RealiteDuFait = { nature: r.nature, sens: r.sens };
  if (r.compteId !== undefined) {
    copie.compteId = r.compteId;
  }
  if (r.de !== undefined) {
    copie.de = copieExtremite(r.de);
  }
  if (r.vers !== undefined) {
    copie.vers = copieExtremite(r.vers);
  }
  return copie;
}

/**
 * L'état d'un fait (le seul endroit où il est décidé). Dans cet ordre :
 *  1. daté après la date du calcul → « prévu » (D-C29 = A), marqueur ou non ;
 *  2. sans marqueur → « réalisé » (anciennes données : rien ne change) ;
 *  3. avec marqueur : aucune confirmation → « à confirmer » ; le montant ou la date a changé depuis la confirmation → RÉEXAMEN, elle tombe ; la réalité (nature, sens,
 *     extrémités) n'est plus celle de l'empreinte de la confirmation → elle tombe (D-C30) ; le numéro de révision financière du fait n'est plus celui que la confirmation a
 *     recopié → elle tombe, même si le fait a été remis à ses valeurs initiales (D-C34) ; confirmation datée avant le jour du paiement → jamais avant ; confirmation datée
 *     après la date du calcul → pas encore effective ; sinon « réalisé » (le jour du paiement est autorisé).
 * Une confirmation sans empreinte ni numéro (ancienne donnée, D-C31) n'est comparée que sur le montant et la date (le moteur ne devine jamais : un numéro absent vaut 0).
 * Sans date de calcul, « prévu » et « pas encore effective » ne peuvent pas être décidés : seuls les autres cas comptent.
 */
function etatDuFait(anticipe: Anticipe | undefined, date: DateCivile, aujourdhui: DateCivile | undefined, realite: RealiteDuFait): EtatFait {
  const dateDuFait = anticipe?.date ?? date;
  if (aujourdhui !== undefined && comparerDates(dateDuFait, aujourdhui) > 0) {
    return 'prevu';
  }
  if (anticipe === undefined) {
    return 'realise';
  }
  const confirmation = anticipe.marqueur.confirmation;
  if (confirmation === null) {
    return 'non-confirme';
  }
  if (confirmation.montant !== anticipe.montant || confirmation.dateDuFait !== anticipe.date) {
    return 'modifie-depuis-la-confirmation';
  }
  if (confirmation.realite !== undefined && !memeRealite(confirmation.realite, realite)) {
    return 'realite-modifiee';
  }
  if ((confirmation.revisionFinanciere ?? 0) !== (anticipe.marqueur.revisionFinanciere ?? 0)) {
    return 'revision-modifiee';
  }
  if (comparerDates(confirmation.faiteLe, anticipe.date) < 0) {
    return 'confirmation-avant-la-date';
  }
  if (aujourdhui !== undefined && comparerDates(confirmation.faiteLe, aujourdhui) > 0) {
    return 'confirmation-apres-le-calcul';
  }
  return 'realise';
}


/** Le stock d'épargne utilise exactement les mêmes confirmations que le calcul financier. */
export function etatFaitEpargne(date: DateCivile, montant: Centimes, marqueur: PaiementAnticipe | undefined, aujourdhui: DateCivile, realite: RealiteDuFait): EtatFait {
  const anticipe = marqueur === undefined ? undefined : { date, montant, marqueur: lirePaiementAnticipe(marqueur, 'Mouvement d’épargne') };
  return etatDuFait(anticipe, date, aujourdhui, realite);
}
export function faitEpargneEstRealise(date: DateCivile, montant: Centimes, marqueur: PaiementAnticipe | undefined, aujourdhui: DateCivile, realite: RealiteDuFait): boolean {
  return etatFaitEpargne(date,montant,marqueur,aujourdhui,realite) === 'realise';
}

const NATURES_DU_FAIT: readonly NatureDuFait[] = ['revenu', 'charge', 'credit', 'epargne', 'depense', 'rentree', 'remboursement', 'deplacement'];

/** Lit et valide une extrémité d'empreinte : jamais devinée, jamais réparée. */
function lireExtremite(valeur: unknown, quelle: string, mauvais: (detail: string) => ErreurMoteur): ExtremiteDeRealite {
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) {
    throw mauvais(`${quelle} de l'empreinte doit être un objet « genre »`);
  }
  const e = valeur as Record<string, unknown>;
  if (e['genre'] === 'reste-libre') {
    return { genre: 'reste-libre' };
  }
  if (e['genre'] === 'epargne') {
    if (e['compteId'] === undefined) {
      return { genre: 'epargne' };
    }
    if (typeof e['compteId'] !== 'string' || e['compteId'] === '') {
      throw mauvais(`${quelle} de l'empreinte a un identifiant de compte invalide`);
    }
    return { genre: 'epargne', compteId: e['compteId'] };
  }
  if (e['genre'] === 'budget') {
    if (typeof e['budgetId'] !== 'string' || e['budgetId'] === '') {
      throw mauvais(`${quelle} de l'empreinte est un budget : son identifiant est obligatoire`);
    }
    return { genre: 'budget', budgetId: e['budgetId'] };
  }
  throw mauvais(`${quelle} de l'empreinte a un genre inconnu`);
}

/** Lit et valide l'empreinte de la réalité d'une confirmation (D-C30, D-C31) : nature connue, sens connu, extrémités seulement pour un déplacement. */
function lireRealite(valeur: unknown, mauvais: (detail: string) => ErreurMoteur): RealiteDuFait {
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) {
    throw mauvais('l\'empreinte de la réalité doit être un objet (nature, sens)');
  }
  const r = valeur as Record<string, unknown>;
  const nature = r['nature'] as NatureDuFait;
  if (!NATURES_DU_FAIT.includes(nature)) {
    throw mauvais('la nature de l\'empreinte est inconnue');
  }
  if (r['sens'] !== 'entree' && r['sens'] !== 'sortie') {
    throw mauvais('le sens de l\'empreinte doit être « entree » ou « sortie »');
  }
  if (nature !== 'deplacement') {
    if (r['de'] !== undefined || r['vers'] !== undefined) {
      throw mauvais('seule l\'empreinte d\'un déplacement a une source et une destination');
    }
    if (r['compteId'] !== undefined) {
      if (nature !== 'epargne' || typeof r['compteId'] !== 'string' || r['compteId'] === '') {
        throw mauvais('identifiant de compte incompatible avec la nature du fait');
      }
      return { nature, sens: r['sens'], compteId: r['compteId'] };
    }
    return { nature, sens: r['sens'] };
  }
  return { nature, sens: r['sens'], de: lireExtremite(r['de'], 'la source', mauvais), vers: lireExtremite(r['vers'], 'la destination', mauvais) };
}

/** Le numéro de révision financière (D-C34) : un entier d'au moins 1 s'il est présent (absent = 0). Jamais deviné, jamais réparé. */
function lireRevision(valeur: unknown, quel: string, mauvais: (detail: string) => ErreurMoteur): number | undefined {
  if (valeur === undefined) {
    return undefined;
  }
  if (typeof valeur !== 'number' || !Number.isSafeInteger(valeur) || valeur < 1) {
    throw mauvais(`${quel} doit être un entier d'au moins 1 (ou absent)`);
  }
  return valeur;
}

/** Lit et valide un marqueur : jamais deviné, jamais réparé (un marqueur mal formé est refusé avec une explication). Renvoie une COPIE assainie. */
function lirePaiementAnticipe(valeur: unknown, contexte: string): PaiementAnticipe {
  const mauvais = (detail: string): ErreurMoteur => new ErreurMoteur(`${contexte} : le paiement anticipé est mal formé (${detail}).`);
  if (valeur === null || typeof valeur !== 'object' || Array.isArray(valeur)) {
    throw mauvais('un objet avec une « confirmation » est attendu');
  }
  const marqueur = valeur as Record<string, unknown>;
  const revisionDuFait = lireRevision(marqueur['revisionFinanciere'], 'le numéro de révision financière du fait', mauvais);
  const sortie: PaiementAnticipe = { confirmation: null };
  if (revisionDuFait !== undefined) {
    sortie.revisionFinanciere = revisionDuFait;
  }
  const confirmation = marqueur['confirmation'];
  if (confirmation === null) {
    return sortie;
  }
  if (confirmation === undefined || typeof confirmation !== 'object' || Array.isArray(confirmation)) {
    throw mauvais('la « confirmation » doit être nulle (pas encore confirmé) ou un objet');
  }
  const c = confirmation as Record<string, unknown>;
  if (!estDateValide(c['faiteLe'])) {
    throw mauvais('le jour de la confirmation n\'est pas une date AAAA-MM-JJ valide');
  }
  if (!estDateValide(c['dateDuFait'])) {
    throw mauvais('la date du fait confirmé n\'est pas une date AAAA-MM-JJ valide');
  }
  verifierCentimes(c['montant'], `${contexte} (paiement anticipé, confirmation)`);
  if ((c['montant'] as number) < 0) {
    throw mauvais('le montant confirmé ne peut pas être négatif');
  }
  const realite = c['realite'] === undefined ? undefined : lireRealite(c['realite'], mauvais);
  const revisionConfirmee = lireRevision(c['revisionFinanciere'], 'le numéro de révision financière de la confirmation', mauvais);
  const confirmee: ConfirmationPaiement = { faiteLe: c['faiteLe'], montant: c['montant'] as number, dateDuFait: c['dateDuFait'] };
  if (realite !== undefined) {
    confirmee.realite = realite;
  }
  if (revisionConfirmee !== undefined) {
    confirmee.revisionFinanciere = revisionConfirmee;
  }
  sortie.confirmation = confirmee;
  return sortie;
}

// ───────────────────────────── Les trois montants (R18, D-C26, D-C29) ─────────────────────────────

interface Morceau {
  date: DateCivile;
  montant: Centimes;
  /** Présent seulement si le fait propriétaire est déclaré payé par anticipation (sans lui : comportement d'avant la correction). */
  anticipe?: Anticipe;
}

/** Tout ce que l'on retrouve par identifiant dans les faits bruts : les versements (y compris dérivés), et les marqueurs des rentrées, dépenses, remboursements, déplacements. */
interface FaitsLus {
  connus: Map<string, Morceau>;
  rentrees: Map<string, Anticipe>;
  depenses: Map<string, Anticipe>;
  remboursements: Map<string, Anticipe>;
  deplacements: Map<string, Anticipe>;
  /** Au moins un fait (non supprimé) est déclaré payé par anticipation. Sinon, tout le chemin d'avant la correction est suivi à l'identique. */
  avecMarqueurs: boolean;
}

/**
 * Les versements que l'on peut retrouver par leur identifiant : ceux de l'utilisateur, plus ceux que le temps 2B en dérive (dépense rattachée à une charge,
 * déplacement vers l'épargne) ; et les marqueurs « payé par anticipation » (validés ici : un marqueur mal formé est refusé, même sur un fait supprimé).
 */
function lireFaits(faits: FaitsMoteur, faitsBudgets: FaitsBudgets): FaitsLus {
  const lus: FaitsLus = { connus: new Map(), rentrees: new Map(), depenses: new Map(), remboursements: new Map(), deplacements: new Map(), avecMarqueurs: false };
  // Un fait NON marqué ne coûte presque rien : aucun texte, aucun objet n'est construit pour lui.
  const anticipeDe = (marqueur: unknown, contexte: string, date: DateCivile, montant: Centimes, compte: boolean, realite?: RealiteDuFait): Anticipe => {
    const anticipe: Anticipe = { marqueur: lirePaiementAnticipe(marqueur, contexte), date, montant, ...(realite === undefined ? {} : { realite }) };
    lus.avecMarqueurs = lus.avecMarqueurs || compte;
    return anticipe;
  };

  for (const v of faits.versements ?? []) {
    lus.connus.set(
      v.id,
      v.paiementAnticipe === undefined
        ? { date: v.dateReelle, montant: v.montant }
        : { date: v.dateReelle, montant: v.montant, anticipe: anticipeDe(v.paiementAnticipe, `Le versement « ${v.id} »`, v.dateReelle, v.montant, true, v.compteEpargneId === undefined ? undefined : { nature: 'epargne', sens: 'sortie', compteId: v.compteEpargneId }) },
    );
  }
  for (const r of faits.rentreesOccasionnelles ?? []) {
    if (r.paiementAnticipe !== undefined) {
      lus.rentrees.set(`rentree:${r.id}`, anticipeDe(r.paiementAnticipe, `La rentrée « ${r.id} »`, r.dateReelle, r.montant, true));
    }
  }
  for (const depense of faitsBudgets.depenses ?? []) {
    const supprimee = depense.supprimee === true;
    // Validé même sur une dépense supprimée (un marqueur mal formé est refusé), mais seule une dépense comptée est indexée.
    const anticipe =
      depense.paiementAnticipe === undefined
        ? undefined
        : anticipeDe(depense.paiementAnticipe, `La dépense « ${depense.id} »`, depense.date, sommeMontants(depense.parts.map((p) => p.montant)), !supprimee);
    if (supprimee) {
      continue;
    }
    if (anticipe !== undefined) {
      lus.depenses.set(depense.id, anticipe);
    }
    depense.parts.forEach((part, i) => {
      if (part.echeanceCle !== undefined && part.echeanceCle !== null) {
        const reference = part.id ?? (depense.parts.length === 1 ? depense.id : `${depense.id}#${i + 1}`);
        lus.connus.set(`depense:${reference}`, anticipe === undefined ? { date: depense.date, montant: part.montant } : { date: depense.date, montant: part.montant, anticipe });
      }
    });
  }
  for (const d of faitsBudgets.deplacements ?? []) {
    const annule = d.annule === true;
    const anticipe = d.paiementAnticipe === undefined ? undefined : anticipeDe(d.paiementAnticipe, `Le déplacement « ${d.id} »`, d.date, d.montant, !annule,
      d.de.genre === 'reste-libre' && d.vers.genre === 'epargne' && d.vers.compteId !== undefined ?
        realiteDeDeplacement(d.de, d.vers, 'sortie') : undefined);
    if (annule) {
      continue;
    }
    if (anticipe !== undefined) {
      lus.deplacements.set(d.id, anticipe);
    }
    if (d.de.genre === 'reste-libre' && d.vers.genre === 'epargne') {
      lus.connus.set(`deplacement:${d.id}`, anticipe === undefined ? { date: d.date, montant: d.montant } : { date: d.date, montant: d.montant, anticipe });
    }
  }
  for (const r of faitsBudgets.remboursements ?? []) {
    if (r.paiementAnticipe !== undefined) {
      const supprime = r.supprime === true;
      const anticipe = anticipeDe(r.paiementAnticipe, `Le remboursement « ${r.id} »`, r.date, r.montant, !supprime);
      if (!supprime) {
        lus.remboursements.set(r.id, anticipe);
      }
    }
  }
  return lus;
}

/**
 * Les morceaux datés de ce qu'une ligne a reçu ou payé ; `null` si on ne peut pas les séparer sans deviner.
 * Quand un versement de la ligne est déclaré payé par anticipation, on ne fusionne JAMAIS les versements d'une même date : chacun a son propre état.
 */
function morceauxDeLigne(ligne: Ligne, faits: FaitsLus): Morceau[] | null {
  if (ligne.montantRecu === 0 && ligne.datesReelles.length === 0) {
    return [];
  }
  if (ligne.origine === 'occasionnelle') {
    const anticipe = faits.rentrees.get(ligne.id);
    if (anticipe !== undefined) {
      return [{ date: anticipe.date, montant: ligne.montantRecu, anticipe }];
    }
  }
  const premiere = ligne.datesReelles[0];
  const memeDate = premiere !== undefined && ligne.datesReelles.every((d) => d === premiere);
  if (memeDate && !faits.avecMarqueurs) {
    return [{ date: premiere, montant: ligne.montantRecu }];
  }
  const trouves = ligne.versementIds.map((id) => faits.connus.get(id));
  if (memeDate && !trouves.some((m) => m?.anticipe !== undefined)) {
    return [{ date: premiere, montant: ligne.montantRecu }];
  }
  if (trouves.length > 0 && trouves.every((m): m is Morceau => m !== undefined) && sommeMontants(trouves.map((m) => m.montant)) === ligne.montantRecu) {
    return trouves;
  }
  return null;
}

/** États normalisés des paiements d'une ligne, identiques à ceux des flux R18/D-C29.
 * Jamais de confirmation déduite d'un statut « payé » seul. */
export function preparerPaiementsProvision(faits: FaitsMoteur, faitsBudgets: FaitsBudgets, dateCalcul: DateCivile | undefined) {
  const lus = lireFaits(faits, faitsBudgets);
  return (ligne: Ligne) => {
    const morceaux = morceauxDeLigne(ligne, lus);
    if (morceaux === null) return null;
    return morceaux.map(m => ({ date:m.date, montant:m.montant,
      realise:dateCalcul !== undefined && etatDuFait(m.anticipe,m.date,dateCalcul,REALITE_DE_LIGNE[ligne.nature]) === 'realise' }));
  };
}

/** 2C-4 : l'état de réalisation d'UN versement de charge ou de crédit désigné par son identifiant (paiement direct depuis un livret).
 * C'est exactement l'état qui décide si ce versement consomme la provision : aucune seconde règle, donc aucun écart possible. `null` : versement introuvable. */
export function preparerEtatsVersements(faits: FaitsMoteur, faitsBudgets: FaitsBudgets, dateCalcul: DateCivile) {
  const lus = lireFaits(faits, faitsBudgets);
  return (versementId: string, nature: NatureRegle): { date: DateCivile; montant: Centimes; realise: boolean } | null => {
    const m = lus.connus.get(versementId);
    return m === undefined ? null : { date: m.date, montant: m.montant, realise: etatDuFait(m.anticipe, m.date, dateCalcul, REALITE_DE_LIGNE[nature]) === 'realise' };
  };
}

/** Lecture de l'échéancier R21(a), avec la même réalité d'un versement nommé
 * ou d'un déplacement d'épargne que le flux R18. Ne modifie pas les paiements
 * des provisions, ni les anciens résultats. */
export function preparerPaiementsEcheancier(faits: FaitsMoteur, faitsBudgets: FaitsBudgets, dateCalcul: DateCivile) {
  const lus = lireFaits(faits, faitsBudgets);
  return (ligne: Ligne) => {
    const morceaux = morceauxDeLigne(ligne, lus);
    if (morceaux === null) return null;
    const realite = REALITE_DE_LIGNE[ligne.nature];
    return morceaux.map(m => ({date: m.date, montant: m.montant,
      etat: etatDuFait(m.anticipe, m.date, dateCalcul, ligne.nature === 'epargne' ? m.anticipe?.realite ?? realite : realite)}));
  };
}

const natureDuFait = (ligne: Ligne): FaitDatePlusTard['nature'] =>
  ligne.origine === 'occasionnelle' ? 'rentree' : ligne.nature === 'revenu' ? 'revenu' : ligne.nature === 'epargne' ? 'epargne' : 'charge';

/** Un fait qui entre dans l'argent restant (ou qui devrait y entrer), avec son état. `signe` : +1 une entrée, −1 une sortie. */
interface Flux {
  id: string;
  nature: FaitDatePlusTard['nature'];
  signe: 1 | -1;
  date: DateCivile;
  montant: Centimes;
  etat: EtatFait;
  /** La réalité ACTUELLE du fait (nature, sens, extrémités) : comparée à l'empreinte de sa confirmation (D-C30) et donnée à l'étape 3 pour la nouvelle confirmation. */
  realite: RealiteDuFait;
  /** Le numéro de révision financière courant du fait (D-C34) ; absent quand le fait n'en a pas. */
  revisionFinanciere?: number;
  /** Le jour de la confirmation (pour le texte de la raison « confirmation-apres-le-calcul »). */
  confirmeLe?: DateCivile;
}

interface FluxPeriode {
  /** Le net (signé) de tous les faits « réalisés » : ce qui entre dans l'argent restant à ce jour. Ignoré sans date de calcul. */
  realise: Centimes;
  /** Les faits PRÉVUS (datés après le calcul) et les faits À CONFIRMER, rien d'autre (un fait réalisé n'a pas besoin d'être gardé : seul son net compte). */
  autres: Flux[];
  /** Une ligne dont les versements tombent des deux côtés de la date sans qu'on puisse les séparer : on ne devine pas. */
  ambigu: boolean;
}

/**
 * Tous les faits d'une période, classés « réalisé / prévu / à confirmer ». SANS date de calcul, seuls les faits déclarés payés par anticipation sont classés (pour
 * que « certain » ne les ignore pas) ; les autres n'ont ni « prévu » ni « réalisé ».
 */
function fluxDeLaPeriode(bilan: BilanPeriodeBudgets, aujourdhui: DateCivile | undefined, faits: FaitsLus): FluxPeriode {
  const resultat: FluxPeriode = { realise: 0, autres: [], ambigu: false };
  if (aujourdhui === undefined && !faits.avecMarqueurs) {
    return resultat;
  }
  const ajouter = (id: string, nature: Flux['nature'], signe: 1 | -1, date: DateCivile, montant: Centimes, anticipe: Anticipe | undefined, realite: RealiteDuFait): void => {
    if (aujourdhui === undefined && anticipe === undefined) {
      return;
    }
    // Les versements nommés (directs ou dérivés d'un déplacement) portent
    // une réalité plus précise que leur ligne générique d'épargne. Elle doit
    // être la même pour vérifier ET proposer l'empreinte de confirmation.
    // Un ancien champ compte ne change jamais la nature effective d'une ligne.
    const realiteCourante = realite.nature === 'epargne' ? anticipe?.realite ?? realite : realite;
    const etat = etatDuFait(anticipe, date, aujourdhui, realiteCourante);
    if (etat === 'realise') {
      resultat.realise += signe * montant;
    } else {
      const flux: Flux = { id, nature, signe, date, montant, etat, realite: realiteCourante };
      const numero = anticipe?.marqueur.revisionFinanciere;
      if (numero !== undefined) {
        flux.revisionFinanciere = numero;
      }
      const confirmeLe = anticipe?.marqueur.confirmation?.faiteLe;
      if (confirmeLe !== undefined) {
        flux.confirmeLe = confirmeLe;
      }
      resultat.autres.push(flux);
    }
  };
  for (const ligne of bilan.lignes) {
    if (ligne.informative) {
      continue;
    }
    const morceaux = morceauxDeLigne(ligne, faits);
    if (morceaux === null) {
      // Une ligne dont les versements tombent des deux côtés de la date, sans qu'on puisse les séparer : on ne devine pas.
      resultat.ambigu = true;
      continue;
    }
    for (const m of morceaux) {
      ajouter(ligne.id, natureDuFait(ligne), ligne.nature === 'revenu' ? 1 : -1, m.date, m.montant, m.anticipe, ligne.origine === 'occasionnelle' ? REALITE_RENTREE : REALITE_DE_LIGNE[ligne.nature]);
    }
  }
  for (const d of bilan.budgets.depenses) {
    ajouter(d.reference, 'depense', -1, d.dateReelle, d.montant, faits.depenses.get(d.depenseId), REALITE_DEPENSE);
  }
  for (const r of bilan.budgets.remboursements.liste) {
    ajouter(r.id, 'remboursement', 1, r.date, r.montant, faits.remboursements.get(r.id), REALITE_REMBOURSEMENT);
  }
  // Les déplacements d'argent qui entrent ou sortent de l'argent restant : l'épargne qui revient (apport) et ce qui part d'un budget vers l'épargne.
  // Un déplacement du reste libre vers l'épargne est déjà un versement d'épargne du temps 2A (une ligne ci-dessus).
  for (const d of bilan.budgets.deplacements.liste) {
    const apport = d.de.genre === 'epargne' && d.vers.genre !== 'epargne';
    const versement = d.de.genre === 'budget' && d.vers.genre === 'epargne';
    if (apport || versement) {
      const anticipe = faits.deplacements.get(d.id);
      // La réalité n'est construite que pour un fait marqué (les autres n'en ont jamais besoin : « réalisé » ou « prévu »).
      ajouter(d.id, 'deplacement', apport ? 1 : -1, d.date, d.montant, anticipe, anticipe === undefined ? REALITE_DEPENSE : realiteDeDeplacement(d.de, d.vers, apport ? 'entree' : 'sortie'));
    }
  }
  // V1.93 : une couverture par l'épargne n'est pas une opération présentée, mais ce que l'épargne a payé entre bien dans l'argent restant (même flux réel qu'avant, au centime).
  for (const c of bilan.budgets.deplacements.couverturesParEpargne ?? []) {
    if (c.montant > 0) {
      ajouter(c.id, 'deplacement', 1, c.date, c.montant, undefined, REALITE_DEPENSE);
    }
  }
  return resultat;
}

/** Les mots d'un texte A9 selon la nature du fait (le nom et l'accord changent, jamais le sens). */
interface Mots {
  nom: string;
  feminin: boolean;
  /** « fait », « reçue », « reçu » */
  participe: string;
  /** Ce qui permet de confirmer : « il aura eu lieu », « vous l'aurez reçue »… */
  quand: string;
  /** « du paiement », « de la rentrée »… */
  jourDu: string;
}

const MOTS_PAIEMENT: Mots = { nom: 'paiement', feminin: false, participe: 'fait', quand: 'il aura eu lieu', jourDu: 'du paiement' };
const MOTS_RENTREE: Mots = { nom: 'rentrée', feminin: true, participe: 'reçue', quand: 'vous l\'aurez reçue', jourDu: 'de la rentrée' };
const MOTS_REMBOURSEMENT: Mots = { nom: 'remboursement', feminin: false, participe: 'reçu', quand: 'vous l\'aurez reçu', jourDu: 'du remboursement' };
const MOTS_DEPLACEMENT: Mots = { nom: 'déplacement', feminin: false, participe: 'fait', quand: 'il aura eu lieu', jourDu: 'du déplacement' };

function motsDe(nature: Flux['nature']): Mots {
  switch (nature) {
    case 'revenu':
    case 'rentree':
      return MOTS_RENTREE;
    case 'remboursement':
      return MOTS_REMBOURSEMENT;
    case 'deplacement':
      return MOTS_DEPLACEMENT;
    default:
      return MOTS_PAIEMENT;
  }
}

/**
 * Le texte de la question A9 (D-C32, textes VALIDÉS par le propriétaire le 16 décembre 2026 : les cinq premiers à 15 h 11 UTC, le sixième à 15 h 29 UTC) : une information
 * et une invitation, jamais un refus, jamais « disponible » ni « en banque ». Les variantes par nature (rentrée, remboursement, déplacement) ne changent que le nom et
 * l'accord (dérivées des textes validés, à confirmer par le propriétaire).
 */
function messageAConfirmer(f: Flux): string {
  const m = motsDe(f.nature);
  const date = libelleDate(f.date);
  const montant = libelleEuros(f.montant);
  const ce = m.feminin ? 'cette' : 'ce';
  const Ce = m.feminin ? 'Cette' : 'Ce';
  const il = m.feminin ? 'elle' : 'il';
  const laLe = m.feminin ? 'la' : 'le';
  const compte = m.feminin ? 'comptée' : 'compté';
  const e = m.feminin ? 'e' : '';
  const dernier = `${m.feminin ? 'Elle' : 'Il'} n'est pas ${compte} dans votre argent restant à ce jour.`;
  const enAttendant = `En attendant, ${il} n'est pas ${compte} dans votre argent restant à ce jour.`;
  switch (f.etat) {
    case 'confirmation-avant-la-date':
      return `Vous avez confirmé ${ce} ${m.nom} de ${montant} (${date}) avant le jour ${m.jourDu} : cela ne compte pas. ${dernier} Vous pourrez ${laLe} confirmer de nouveau à partir du ${date}.`;
    case 'confirmation-apres-le-calcul':
      return `Vous avez confirmé ${ce} ${m.nom} de ${montant} (${date}) à une date (le ${f.confirmeLe === undefined ? date : libelleDate(f.confirmeLe)}) qui vient après le jour de ce calcul : elle ne compte pas encore. ${dernier}`;
    case 'modifie-depuis-la-confirmation':
      return `${Ce} ${m.nom} du ${date} a changé depuis votre confirmation (montant ou date). Il faut ${laLe} confirmer de nouveau. ${enAttendant}`;
    case 'realite-modifiee':
      return `${Ce} ${m.nom} n'est plus ${m.feminin ? 'la même' : 'le même'} qu'au moment de votre confirmation (par exemple, sa nature ou son sens a changé). Il faut ${laLe} confirmer de nouveau. ${enAttendant}`;
    case 'revision-modifiee':
      return `${Ce} ${m.nom} du ${date} a été modifié${e} depuis votre confirmation. Il faut ${laLe} confirmer de nouveau. ${enAttendant}`;
    default:
      return `${m.feminin ? 'La' : 'Le'} ${m.nom} de ${montant} du ${date} est noté${e} comme déjà ${m.participe}, mais ${il} n'est pas confirmé${e}. ${dernier} Vous pourrez ${laLe} confirmer quand ${m.quand}.`;
  }
}

/**
 * D-C33 = A (anomalie A-2) : la fiabilité de « argent restant + report ». Le NOMBRE `avecReport.argentRestant` est conservé tel quel ; ici, ce qu'il vaut :
 *  - la valeur est l'argent restant propre PLUS le report entrant (absente si l'un des deux est inconnu : jamais zéro) ;
 *  - les manques de la période gardent leur sens ; ceux des périodes PRÉCÉDENTES (déjà comptés payés ou reçus par le report) ont le sens INVERSÉ (`heritage`) ;
 *  - sens opposés, dépenses pas à jour pour un « au moins », montant estimé dans la chaîne, période à vérifier ou prévisionnelle : calcul PARTIEL, sans valeur ;
 *  - une somme « à vérifier » dans le report (P-4) : calcul partiel, raison « a-verifier » ; la somme est montrée à côté (`avecReport.aVerifier`), jamais absorbée ;
 *  - jamais « certain » dès qu'une période précède : le niveau « certain » n'est copié que pour la première période du résultat.
 */
function argentRestantAvecReport(
  bilan: BilanPeriodeReport,
  base: BasePeriode,
  contexte: ContexteTrois,
  argentRestant: MontantFiable,
  propres: Directions,
  entrant: Centimes,
  chaineNonFermee: boolean,
): MontantFiable {
  const { chaineAvant, heritage } = contexte;
  const classement = classer({
    bas: propres.bas || heritage.bas,
    haut: propres.haut || heritage.haut,
    estime: chaineAvant.estime,
    aJour: base.aJour && chaineAvant.tousAJour,
    aVerifier: bilan.aVerifier || (bilan.report.aVerifier ?? 0) !== 0,
    previsionnelle: bilan.periode.previsionnelle,
    chaineNonFermee,
    revenusIncomplets: bilan.categoriesACompleter.includes('revenus'),
    valeur: (argentRestant.valeur ?? 0) + entrant,
  });
  return montantFiable(classement, contexte.premiere && argentRestant.niveau === 'certain');
}

/**
 * Le report de cette période ne contient plus rien de ce que la période comptait déjà payé ou reçu : le déficit propre est ENTIÈREMENT « non reporté » par l'utilisateur
 * (D-C33, précision du 16 décembre 2026). Un « ne pas reporter » partiel garde une part déficit dans le report : la propagation est alors conservée, par prudence.
 */
function deficitEntierementNonReporte(report: ReportPeriode): boolean {
  if (report.propre === null || report.propre >= 0) {
    return false;
  }
  const nonReporte = sommeMontants(report.ajustements.filter((a) => a.genre === 'deficit-non-reporte').map((a) => a.montant));
  return nonReporte >= -report.propre;
}

interface ContexteTrois {
  aujourdhui: DateCivile | undefined;
  niveauCertain: boolean;
  /** Les dépenses sont-elles à jour dans TOUTES les périodes précédentes (les cumulés entrants en dépendent) ? */
  precedentesAJour: boolean;
  /**
   * D-C33 : ce que le report entrant COMPTE DÉJÀ comme payé ou reçu (faits « à confirmer » et échéances passées non saisies des périodes précédentes), dans le sens
   * INVERSÉ : une sortie comptée payée pourrait ne pas l'être (le montant serait alors plus haut : `haut`), une entrée comptée reçue pourrait ne pas l'être (`bas`).
   */
  heritage: Directions;
  /** La chaîne des périodes précédentes (depuis la dernière déclaration retenue), AVANT la période courante. */
  chaineAvant: Chaine;
  /** Aucune période ne précède celle-ci dans le résultat : seul cas où « argent restant + report » peut copier le niveau « certain » de l'argent restant. */
  premiere: boolean;
}

/** Ce que `calculerTrois` rend en plus des trois montants : les sens propres de la période (pour la propagation au report suivant). */
interface TroisEtSens {
  trois: TroisMontants;
  directions: Directions;
}

function calculerTrois(bilan: BilanPeriodeReport, base: BasePeriode, contexte: ContexteTrois, fluxPeriode: FluxPeriode): TroisEtSens {
  const { aujourdhui } = contexte;
  const b = bilan.budgets;

  let revenusAVenir = 0;
  let chargesAVenir = 0;
  let epargneAVenir = 0;
  let dejaSaisi = 0;
  let aConfirmerNet = 0;
  let argent = b.cumulesEntrants;
  const faitsPlusTard: FaitDatePlusTard[] = [];
  const aConfirmer: { fait: FaitAConfirmer; empreinte: EmpreinteAConfirmer }[] = [];
  const passees: { id: string; revenu: boolean }[] = [];
  // Le sens dans lequel un paiement à confirmer ferait bouger l'argent restant : une sortie le baisserait (« au plus »), une entrée le monterait (« au moins »).
  let confirmerBas = false;
  let confirmerHaut = false;

  for (const ligne of bilan.lignes) {
    if (ligne.informative) {
      continue;
    }
    const aVenir = ligne.montantCompte === null ? 0 : Math.max(0, ligne.montantCompte - ligne.montantRecu);
    if (ligne.nature === 'revenu') {
      revenusAVenir += aVenir;
    } else if (ligne.nature === 'epargne') {
      epargneAVenir += aVenir;
    } else {
      chargesAVenir += aVenir;
    }
    if (aujourdhui === undefined) {
      continue;
    }
    if (
      ligne.origine === 'echeance' &&
      (ligne.etat === 'attendu' || ligne.etat === 'estime' || ligne.etat === 'inconnu' || ligne.etat === 'partiel') &&
      ligne.dateNominale !== null &&
      comparerDates(ligne.dateNominale, aujourdhui) < 0
    ) {
      passees.push({ id: ligne.id, revenu: ligne.nature === 'revenu' });
    }
  }

  if (aujourdhui !== undefined) {
    argent += fluxPeriode.realise;
    for (const f of fluxPeriode.autres) {
      const net = f.signe * f.montant;
      if (f.etat === 'prevu') {
        dejaSaisi += net;
        faitsPlusTard.push({ id: f.id, nature: f.nature, date: f.date, montant: f.montant });
      } else if (estAConfirmer(f.etat)) {
        // Déclaré payé par anticipation, sans confirmation effective : jamais réalisé, jamais ignoré (il reste dans le reste prévisionnel et le reste libre).
        aConfirmerNet += net;
        const empreinte: EmpreinteAConfirmer = { id: f.id, realite: copieRealite(f.realite) };
        if (f.revisionFinanciere !== undefined) {
          empreinte.revisionFinanciere = f.revisionFinanciere;
        }
        aConfirmer.push({ fait: { id: f.id, nature: f.nature, date: f.date, montant: f.montant, raison: f.etat }, empreinte });
        confirmerBas = confirmerBas || f.signe < 0;
        confirmerHaut = confirmerHaut || f.signe > 0;
      }
    }
  }
  const ambigu = aujourdhui !== undefined && fluxPeriode.ambigu;

  // La chaîne, calculée de deux façons INDÉPENDANTES : les flux (ci-dessus) contre le reste libre du moteur plus les budgets restants.
  const restePrevisionnelConnu = bilan.sousTotalConnu + b.budgetsRestants;
  const juste =
    aujourdhui === undefined || bilan.periode.previsionnelle
      ? true
      : !ambigu && argent + revenusAVenir - chargesAVenir - epargneAVenir + dejaSaisi + aConfirmerNet === restePrevisionnelConnu;

  // L'argent restant à ce jour : les échéances passées sans versement saisi, et les paiements à confirmer, sont des MANQUES (le passage d'une date n'est pas une preuve de paiement).
  let argentRestant: MontantFiable | null = null;
  let directions: Directions = { bas: false, haut: false };
  if (aujourdhui !== undefined) {
    const categories = bilan.categoriesACompleter;
    directions = {
      bas: passees.some((p) => !p.revenu) || categories.some((c) => c === 'charges' || c === 'epargne') || confirmerBas,
      haut: passees.some((p) => p.revenu) || categories.includes('revenus') || confirmerHaut,
    };
    const classement = classer({
      ...directions,
      estime: false,
      aJour: base.aJour,
      aVerifier: bilan.aVerifier,
      previsionnelle: bilan.periode.previsionnelle,
      chaineNonFermee: !juste,
      revenusIncomplets: categories.includes('revenus'),
      valeur: argent,
    });
    // Les cumulés entrants viennent des périodes précédentes : leurs dépenses doivent être à jour pour que l'argent restant soit « certain ».
    const certain =
      contexte.niveauCertain &&
      classement.etat === 'exact' &&
      base.aJour &&
      !bilan.periodeProvisoire &&
      (b.cumulesEntrants === 0 || contexte.precedentesAJour) &&
      !b.lignes.some(l=>(l.cumulInitialDeclare?.entrantNonConfirme??0)>0);
    argentRestant = montantFiable(classement, certain);
  }

  // Le reste prévisionnel et le reste libre : les montants du moteur (rien ne change), jamais « certains » (montants prévus et réservations).
  const decalage = (montant: MontantFiable, ajout: Centimes, avecDeficit: boolean): MontantFiable => ({
    ...montant,
    valeur: montant.valeur === null ? null : montant.valeur + ajout,
    niveau: montant.niveau === 'certain' ? 'probable' : montant.niveau,
    deficitCertain: avecDeficit && montant.deficitCertain,
    raisons: [...montant.raisons],
  });
  const resteLibre = decalage(base.propre, 0, true);
  const restePrevisionnel = decalage(base.propre, b.budgetsRestants, false);

  const report: ReportPeriode = bilan.report;
  const entrant = report.connu && report.total !== null && report.propre !== null ? report.total - report.propre : null;
  const aVerifierDuReport = report.aVerifier ?? 0;
  const avecReport =
    entrant === null || report.total === null
      ? null
      : {
          entrant,
          argentRestant: argentRestant === null || argentRestant.valeur === null ? null : argentRestant.valeur + entrant,
          argentRestantFiable: argentRestant === null ? null : argentRestantAvecReport(bilan, base, contexte, argentRestant, directions, entrant, !juste),
          restePrevisionnel: restePrevisionnel.valeur === null ? null : restePrevisionnel.valeur + entrant,
          resteLibre: report.total,
          aVerifier: aVerifierDuReport,
        };

  const parDateEtId = (x: { date: DateCivile; id: string }, y: { date: DateCivile; id: string }): number => comparerDates(x.date, y.date) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
  // Les deux listes (faits et empreintes) sont triées ENSEMBLE : mêmes identifiants, même ordre.
  aConfirmer.sort((x, y) => parDateEtId(x.fait, y.fait));
  const aConfirmerPresent = aConfirmer.length > 0;
  const trois: TroisMontants = {
    dateDuCalcul: aujourdhui ?? null,
    argentRestant,
    restePrevisionnel,
    resteLibre,
    natures: NATURES_DES_TROIS_MONTANTS,
    termes: {
      revenusAVenir,
      chargesAVenir,
      epargneAVenir,
      dejaSaisiDatePlusTard: dejaSaisi,
      // Présent seulement s'il existe un fait à confirmer : sans marqueur, le résultat est strictement celui d'avant la correction.
      ...(aConfirmerPresent ? { dejaSaisiAConfirmer: aConfirmerNet } : {}),
      budgetsRestants: b.budgetsRestants,
      juste,
    },
    echeancesPasseesNonConfirmees: passees.map((p) => p.id).sort(),
    faitsDatesPlusTard: faitsPlusTard.sort(parDateEtId),
    ...(aConfirmerPresent ? { faitsAConfirmer: aConfirmer.map((x) => x.fait), empreintesAConfirmer: aConfirmer.map((x) => x.empreinte) } : {}),
    avecReport,
  };
  return { trois, directions };
}

// ───────────────────────────── Le total, report compris (R-C5) ─────────────────────────────

/** Ce qui s'accumule le long de la chaîne des périodes, remis à zéro par une déclaration « il me reste X » retenue (le report repart de ce que l'utilisateur dit). */
interface Chaine {
  bas: boolean;
  haut: boolean;
  estime: boolean;
  tousAJour: boolean;
  aVerifier: boolean;
  previsionnelle: boolean;
  /** Toutes les périodes depuis la dernière déclaration sont certaines. */
  toutesCertaines: boolean;
  /** Tout ce qui est connu, cumulé (utilisé quand le report n'est pas connu). */
  cumul: Centimes;
}

const chaineNeuve = (cumul: Centimes): Chaine => ({
  bas: false,
  haut: false,
  estime: false,
  tousAJour: true,
  aVerifier: false,
  previsionnelle: false,
  toutesCertaines: true,
  cumul,
});

function calculerTotal(bilan: BilanPeriodeReport, base: BasePeriode, chaine: Chaine, niveauCertain: boolean): MontantFiable {
  const report = bilan.report;
  const classement = classer({
    bas: chaine.bas,
    haut: chaine.haut,
    estime: chaine.estime,
    aJour: chaine.tousAJour,
    aVerifier: chaine.aVerifier,
    previsionnelle: chaine.previsionnelle,
    chaineNonFermee: false,
    revenusIncomplets: false,
    valeur: report.connu && report.total !== null ? report.total : chaine.cumul,
  });
  // « Certain » : l'option, toute la chaîne certaine depuis la dernière déclaration, un report SÛR (aucune part non confirmée ni à vérifier), aucun écart
  // ni aucune déclaration ambiguë en suspens (F-5, F-6) : « certain » ne masque jamais un écart.
  const certain =
    niveauCertain &&
    classement.etat === 'exact' &&
    report.connu &&
    chaine.toutesCertaines &&
    base.conditions.aucuneIncoherence &&
    !report.ecartNonResolu &&
    (report.aVerifier ?? 0) === 0 &&
    report.sortant.every((p) => p.statut === 'sur' || p.statut === 'deficit');
  return montantFiable(classement, certain);
}

// ───────────────────────────── Le calcul ─────────────────────────────

function lireOptions(options: OptionsFiabilite): boolean {
  const valeur = options.niveauCertain;
  if (valeur !== undefined && typeof valeur !== 'boolean') {
    throw new ErreurMoteur(`Option « niveauCertain » : « ${String(valeur)} » n'est pas une valeur possible (vrai ou faux).`);
  }
  return valeur === true;
}

/**
 * Ajoute la fiabilité à un résultat du moteur des budgets (et le report, calculé ici parce que le niveau « certain » en détermine la répartition).
 * Ne modifie jamais ses arguments. Chaque période garde exactement ses champs des temps 2A, 2B et 2C-1 et reçoit `fiabiliteDetaillee`.
 */
export function ajouterFiabilite(
  resultat: ResultatBudgets,
  entrees: { faits: FaitsMoteur; faitsBudgets: FaitsBudgets; options: OptionsCalcul },
  faitsReport: FaitsReport = {},
  optionsReport: OptionsReport = {},
  optionsFiabilite: OptionsFiabilite = {},
  partitions?: ReadonlyMap<DateCivile, readonly PartReport[]>,
): ResultatFiabilite {
  const niveauCertain = lireOptions(optionsFiabilite);
  const aujourdhui = entrees.options.aujourdhui;
  // Les faits bruts : les versements retrouvables par identifiant et les marqueurs « payé par anticipation » (validés ici, correction D-C29).
  const faitsLus = lireFaits(entrees.faits, entrees.faitsBudgets);
  const flux = resultat.periodes.map((p) => fluxDeLaPeriode(p, aujourdhui, faitsLus));
  const bases = resultat.periodes.map((p, i) => basePeriode(p, aujourdhui, niveauCertain, flux[i]!));

  // R-C2 cas 1 : seulement avec l'option, et seulement pour les périodes certaines. Sans option, le report est calculé exactement comme avant.
  const { periodesCertaines: _fourni, ...autresOptions } = optionsReport;
  const certaines = resultat.periodes.filter((_p, i) => bases[i]!.certaine).map((p) => p.periode.debut);
  const rapport = ajouterReport(resultat, faitsReport, certaines.length > 0 ? { ...autresOptions, periodesCertaines: certaines } : autresOptions, partitions);

  let chaine = chaineNeuve(0);
  let precedentesAJour = true;
  // D-C33 : ce que le report COMPTE DÉJÀ comme payé ou reçu (sens inversé), remis à zéro par une déclaration retenue.
  let heritage: Directions = { bas: false, haut: false };
  const periodes: BilanPeriodeFiabilite[] = rapport.periodes.map((bilan, i) => {
    const base = bases[i]!;
    const report = bilan.report;
    const chaineAvant = chaine;
    if (report.declaration !== null && report.total !== null) {
      // La déclaration retenue remplace tout ce qui est porté à la fin de sa période : la chaîne repart de ce que l'utilisateur dit.
      chaine = chaineNeuve(report.total);
    } else {
      chaine = {
        bas: chaine.bas || base.directions.bas,
        haut: chaine.haut || base.directions.haut,
        estime: chaine.estime || base.estime,
        tousAJour: chaine.tousAJour && base.aJour,
        aVerifier: chaine.aVerifier || bilan.aVerifier || (!report.connu && report.raisonInconnu === 'continuite-rompue'),
        previsionnelle: chaine.previsionnelle || bilan.periode.previsionnelle,
        toutesCertaines: chaine.toutesCertaines && base.certaine,
        cumul: report.connu && report.total !== null ? report.total : chaine.cumul + bilan.sousTotalConnu,
      };
    }
    const { trois, directions } = calculerTrois(bilan, base, { aujourdhui, niveauCertain, precedentesAJour, heritage, chaineAvant, premiere: i === 0 }, flux[i]!);
    const fiabiliteDetaillee: FiabilitePeriode = {
      depensesAJour: base.aJour,
      sens: sensDe(base.directions),
      conditionsCertain: base.conditions,
      propre: base.propre,
      total: calculerTotal(bilan, base, chaine, niveauCertain),
      faitsConnus: base.faitsConnus,
      trois,
      avertissements: base.avertissements,
    };
    precedentesAJour = precedentesAJour && base.aJour;
    if (report.declaration !== null && report.total !== null) {
      heritage = { bas: false, haut: false };
    } else if (!deficitEntierementNonReporte(report)) {
      heritage = { bas: heritage.bas || directions.haut, haut: heritage.haut || directions.bas };
    }
    return { ...bilan, fiabiliteDetaillee };
  });
  return { ...rapport, periodes };
}

/** Calcule les temps 2A, 2B et 2C-1 puis y ajoute la fiabilité. Les faits ne sont jamais modifiés ; sans l'option `niveauCertain`, rien de ce que le moteur donnait ne change. */
export function calculerBilansAvecFiabilite(
  faits: FaitsMoteur,
  faitsBudgets: FaitsBudgets,
  faitsReport: FaitsReport,
  options: OptionsCalcul,
  optionsReport: OptionsReport = {},
  optionsFiabilite: OptionsFiabilite = {},
): ResultatFiabilite {
  const resultat = calculerBilansAvecBudgets(faits, faitsBudgets, options);
  return ajouterFiabilite(resultat, { faits, faitsBudgets, options }, faitsReport, optionsReport, optionsFiabilite);
}
