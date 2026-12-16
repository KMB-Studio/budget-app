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
//  - un fait déjà saisi mais daté plus tard est « prévu » (D-C29 = A) : exclu de l'argent restant, de « certain » et des bornes.
// KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider.

import { calculerBilansAvecBudgets } from './budgets.ts';
import type { BilanPeriodeBudgets, FaitsBudgets, ResultatBudgets } from './budgets-types.ts';
import { comparerDates, libelleDate, type DateCivile } from './dates.ts';
import { ErreurMoteur } from './erreurs.ts';
import {
  NATURES_DES_TROIS_MONTANTS,
  type AvertissementFiabilite,
  type BilanPeriodeFiabilite,
  type ConditionsCertain,
  type EtatMontant,
  type FaitDatePlusTard,
  type FaitsConnus,
  type FiabilitePeriode,
  type MontantFiable,
  type NiveauFiabilite,
  type OptionsFiabilite,
  type RaisonMontant,
  type ResultatFiabilite,
  type SensDuManque,
  type TroisMontants,
} from './fiabilite-types.ts';
import { ajouterReport } from './report.ts';
import type { BilanPeriodeReport, FaitsReport, OptionsReport, ReportPeriode } from './report-types.ts';
import type { Centimes, FaitsMoteur, Ligne, OptionsCalcul } from './types.ts';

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

function basePeriode(bilan: BilanPeriodeBudgets, aujourdhui: DateCivile | undefined, niveauCertain: boolean): BasePeriode {
  const aJour = depensesAJourA(bilan, aujourdhui);
  const directions = directionsDe(bilan);
  const estime = bilan.estimes.length > 0;
  const conditions: ConditionsCertain = {
    montantsConfirmes: montantsConfirmes(bilan, aujourdhui),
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
  return { aJour, directions, estime, conditions, certaine, propre: montantFiable(classement, certaine), faitsConnus, avertissements };
}

// ───────────────────────────── Les trois montants (R18, D-C26, D-C29) ─────────────────────────────

interface Morceau {
  date: DateCivile;
  montant: Centimes;
}

/** Les versements que l'on peut retrouver par leur identifiant : ceux de l'utilisateur, plus ceux que le temps 2B en dérive (dépense rattachée à une charge, déplacement vers l'épargne). */
function versementsConnus(faits: FaitsMoteur, faitsBudgets: FaitsBudgets): Map<string, Morceau> {
  const connus = new Map<string, Morceau>();
  for (const v of faits.versements ?? []) {
    connus.set(v.id, { date: v.dateReelle, montant: v.montant });
  }
  for (const depense of faitsBudgets.depenses ?? []) {
    if (depense.supprimee === true) {
      continue;
    }
    depense.parts.forEach((part, i) => {
      if (part.echeanceCle !== undefined && part.echeanceCle !== null) {
        const reference = part.id ?? (depense.parts.length === 1 ? depense.id : `${depense.id}#${i + 1}`);
        connus.set(`depense:${reference}`, { date: depense.date, montant: part.montant });
      }
    });
  }
  for (const d of faitsBudgets.deplacements ?? []) {
    if (d.annule !== true && d.de.genre === 'reste-libre' && d.vers.genre === 'epargne') {
      connus.set(`deplacement:${d.id}`, { date: d.date, montant: d.montant });
    }
  }
  return connus;
}

/** Les morceaux datés de ce qu'une ligne a reçu ou payé ; `null` si on ne peut pas les séparer sans deviner. */
function morceauxDeLigne(ligne: Ligne, connus: ReadonlyMap<string, Morceau>): Morceau[] | null {
  if (ligne.montantRecu === 0 && ligne.datesReelles.length === 0) {
    return [];
  }
  const premiere = ligne.datesReelles[0];
  if (premiere !== undefined && ligne.datesReelles.every((d) => d === premiere)) {
    return [{ date: premiere, montant: ligne.montantRecu }];
  }
  const trouves = ligne.versementIds.map((id) => connus.get(id));
  if (trouves.length > 0 && trouves.every((m): m is Morceau => m !== undefined) && sommeMontants(trouves.map((m) => m.montant)) === ligne.montantRecu) {
    return trouves;
  }
  return null;
}

interface ContexteTrois {
  aujourdhui: DateCivile | undefined;
  niveauCertain: boolean;
  connus: ReadonlyMap<string, Morceau>;
  /** Les dépenses sont-elles à jour dans TOUTES les périodes précédentes (les cumulés entrants en dépendent) ? */
  precedentesAJour: boolean;
}

const natureDuFait = (ligne: Ligne): FaitDatePlusTard['nature'] =>
  ligne.origine === 'occasionnelle' ? 'rentree' : ligne.nature === 'revenu' ? 'revenu' : ligne.nature === 'epargne' ? 'epargne' : 'charge';

function calculerTrois(bilan: BilanPeriodeReport, base: BasePeriode, contexte: ContexteTrois): TroisMontants {
  const { aujourdhui } = contexte;
  const b = bilan.budgets;
  const realise = (date: DateCivile): boolean => aujourdhui !== undefined && comparerDates(date, aujourdhui) <= 0;

  let revenusAVenir = 0;
  let chargesAVenir = 0;
  let epargneAVenir = 0;
  let dejaSaisi = 0;
  let argent = b.cumulesEntrants;
  let ambigu = false;
  const faitsPlusTard: FaitDatePlusTard[] = [];
  const passees: { id: string; revenu: boolean }[] = [];

  for (const ligne of bilan.lignes) {
    if (ligne.informative) {
      continue;
    }
    const signe = ligne.nature === 'revenu' ? 1 : -1;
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
    const morceaux = morceauxDeLigne(ligne, contexte.connus);
    if (morceaux === null) {
      // Une ligne dont les versements tombent des deux côtés de la date, sans qu'on puisse les séparer : on ne devine pas.
      ambigu = true;
    } else {
      for (const m of morceaux) {
        if (realise(m.date)) {
          argent += signe * m.montant;
        } else {
          dejaSaisi += signe * m.montant;
          faitsPlusTard.push({ id: ligne.id, nature: natureDuFait(ligne), date: m.date, montant: m.montant });
        }
      }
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
    for (const d of b.depenses) {
      if (realise(d.dateReelle)) {
        argent -= d.montant;
      } else {
        dejaSaisi -= d.montant;
        faitsPlusTard.push({ id: d.reference, nature: 'depense', date: d.dateReelle, montant: d.montant });
      }
    }
    for (const r of b.remboursements.liste) {
      if (realise(r.date)) {
        argent += r.montant;
      } else {
        dejaSaisi += r.montant;
        faitsPlusTard.push({ id: r.id, nature: 'remboursement', date: r.date, montant: r.montant });
      }
    }
    // Les déplacements d'argent qui entrent ou sortent de l'argent restant : l'épargne qui revient (apport) et ce qui part d'un budget vers l'épargne.
    // Un déplacement du reste libre vers l'épargne est déjà un versement d'épargne du temps 2A (une ligne ci-dessus).
    for (const d of b.deplacements.liste) {
      const apport = d.de.genre === 'epargne' && d.vers.genre !== 'epargne';
      const versement = d.de.genre === 'budget' && d.vers.genre === 'epargne';
      if (!apport && !versement) {
        continue;
      }
      const signe = apport ? 1 : -1;
      if (realise(d.date)) {
        argent += signe * d.montant;
      } else {
        dejaSaisi += signe * d.montant;
        faitsPlusTard.push({ id: d.id, nature: 'deplacement', date: d.date, montant: d.montant });
      }
    }
  }

  // La chaîne, calculée de deux façons INDÉPENDANTES : les flux (ci-dessus) contre le reste libre du moteur plus les budgets restants.
  const restePrevisionnelConnu = bilan.sousTotalConnu + b.budgetsRestants;
  const juste = aujourdhui === undefined || bilan.periode.previsionnelle ? true : !ambigu && argent + revenusAVenir - chargesAVenir - epargneAVenir + dejaSaisi === restePrevisionnelConnu;

  // L'argent restant à ce jour : les échéances passées sans versement saisi sont des MANQUES (le passage d'une date n'est pas une preuve de paiement).
  let argentRestant: MontantFiable | null = null;
  if (aujourdhui !== undefined) {
    const categories = bilan.categoriesACompleter;
    const directions: Directions = {
      bas: passees.some((p) => !p.revenu) || categories.some((c) => c === 'charges' || c === 'epargne'),
      haut: passees.some((p) => p.revenu) || categories.includes('revenus'),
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
      (b.cumulesEntrants === 0 || contexte.precedentesAJour);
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
  const avecReport =
    entrant === null || report.total === null
      ? null
      : {
          entrant,
          argentRestant: argentRestant === null || argentRestant.valeur === null ? null : argentRestant.valeur + entrant,
          restePrevisionnel: restePrevisionnel.valeur === null ? null : restePrevisionnel.valeur + entrant,
          resteLibre: report.total,
        };

  return {
    dateDuCalcul: aujourdhui ?? null,
    argentRestant,
    restePrevisionnel,
    resteLibre,
    natures: NATURES_DES_TROIS_MONTANTS,
    termes: { revenusAVenir, chargesAVenir, epargneAVenir, dejaSaisiDatePlusTard: dejaSaisi, budgetsRestants: b.budgetsRestants, juste },
    echeancesPasseesNonConfirmees: passees.map((p) => p.id).sort(),
    faitsDatesPlusTard: faitsPlusTard.sort((x, y) => comparerDates(x.date, y.date) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)),
    avecReport,
  };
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
): ResultatFiabilite {
  const niveauCertain = lireOptions(optionsFiabilite);
  const aujourdhui = entrees.options.aujourdhui;
  const bases = resultat.periodes.map((p) => basePeriode(p, aujourdhui, niveauCertain));

  // R-C2 cas 1 : seulement avec l'option, et seulement pour les périodes certaines. Sans option, le report est calculé exactement comme avant.
  const { periodesCertaines: _fourni, ...autresOptions } = optionsReport;
  const certaines = resultat.periodes.filter((_p, i) => bases[i]!.certaine).map((p) => p.periode.debut);
  const rapport = ajouterReport(resultat, faitsReport, certaines.length > 0 ? { ...autresOptions, periodesCertaines: certaines } : autresOptions);

  const connus = versementsConnus(entrees.faits, entrees.faitsBudgets);
  let chaine = chaineNeuve(0);
  let precedentesAJour = true;
  const periodes: BilanPeriodeFiabilite[] = rapport.periodes.map((bilan, i) => {
    const base = bases[i]!;
    const report = bilan.report;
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
    const fiabiliteDetaillee: FiabilitePeriode = {
      depensesAJour: base.aJour,
      sens: sensDe(base.directions),
      conditionsCertain: base.conditions,
      propre: base.propre,
      total: calculerTotal(bilan, base, chaine, niveauCertain),
      faitsConnus: base.faitsConnus,
      trois: calculerTrois(bilan, base, { aujourdhui, niveauCertain, connus, precedentesAJour }),
      avertissements: base.avertissements,
    };
    precedentesAJour = precedentesAJour && base.aJour;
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
