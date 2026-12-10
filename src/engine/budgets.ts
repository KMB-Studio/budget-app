// Temps 2B-1 : budgets et dépenses. Le moteur reste PUR (aucun écran, aucun stockage, aucune horloge : la date du jour et les
// instants sont des faits reçus) et n'est pas branché sur l'application.
//
// Ce qui s'ajoute au calcul des périodes du temps 2A (sans le dupliquer : mêmes périodes, mêmes échéances, mêmes seuils) :
//  - des budgets à dotation datée, cumulés, archivables ; les quatre méthodes ne sont que des formes de budgets (R4.15) ;
//  - des dépenses ventilées par parts, hors budget, dépassements payés par le reste libre (R4.4, R4.5) ;
//  - la part SÛRE et la part NON CONFIRMÉE d'un budget, tranche par tranche (point de modèle 1, R4.14) ;
//  - des dates d'effet qui sont toujours des débuts de période, refusées sinon et jamais décalées (point de modèle 2, R4.15) ;
//  - une dépense avant le début du suivi : listée à part, jamais perdue ni comptée deux fois, rattachable à la première période
//    sur choix de l'utilisateur, avec sa vraie date (point de modèle 3) ;
//  - K2, K8 (ticket), K14 (dépense qui ressemble à une charge), K16 (catégorie dans deux budgets) ; doublons probables ; tickets retrouvés.
//
// Temps 2B-2 : les déplacements d'argent (reste libre, budgets, épargne ; espèces prises au distributeur sans effet).
//  - un déplacement n'est jamais une dépense ni un revenu (R6) ; l'ordre d'une même journée : les dépenses d'abord (M4) ;
//  - le sûr se consomme d'abord dans un budget ; le non confirmé suit l'argent avec sa période d'origine, d'un déplacement à l'autre,
//    y compris par le reste libre et l'épargne (R4.14, M6) ; seule une confirmation le rend sûr ;
//  - un déplacement qui dépasse le restant d'un budget est enregistré (K17), jamais refusé ; « je garde » le lève (M5) ;
//  - hors du reste libre au-delà de son montant : permis, négatif exact, avertissement (M7) ;
//  - annuler un déplacement rétablit EXACTEMENT la situation précédente ; un déplacement en sens inverse est un nouveau déplacement.
//
// Jamais de solde bancaire : un budget est une réservation dans KOMBIEN, pas de l'argent présent sur un compte (R4.14, point 6).

import { calculerBilansAvecExtension, type ContexteExtension, type ExtensionCalcul, type SaisieDepense } from './calcul.ts';
import { ajouterJours, comparerDates, estDateValide, libelleDate, type DateCivile } from './dates.ts';
import { fusionnerMorceaux, libelleEuros, ordreQuiCouvreLeMieux, prelever, sommeMorceaux, type EtatDeBudget, type Morceau } from './deplacements.ts';
import { lireCleEcheance } from './echeances.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { indexPeriodeContenant } from './periodes.ts';
import {
  NATURES_DES_MONTANTS,
  type BilanPeriodeBudgets,
  type BudgetsPeriode,
  type ChangementDeBudgets,
  NATURES_DES_DEPLACEMENTS,
  NATURES_DES_REMBOURSEMENTS,
  type ChoixDeplacement,
  type ChoixDepense,
  type ConfirmationDepenses,
  type Deplacement,
  type DeplacementHorsPeriodes,
  type DeplacementPeriode,
  type DeplacementsPeriode,
  type Depense,
  type EspecesRetireesListe,
  type ExtremiteDeplacement,
  type RapprochementDeplacement,
  type ChargeSansCategorie,
  type DepenseHorsPeriodes,
  type DepensePeriode,
  type EtatDepenses,
  type FaitsBudgets,
  type GroupeDoublons,
  type ImputationDepense,
  type MontantsBudget,
  type PropositionTicket,
  type ResultatBudgets,
  type TicketACommenter,
  type TicketRetrouve,
} from './budgets-types.ts';
import type { Anomalie, Centimes, FaitsMoteur, Incoherence, OptionsCalcul, Periode, Rapprochement, Versement } from './types.ts';

const INSTANT = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}Z$/;

// ───────────────────────────── Lecture et validation des faits ─────────────────────────────

interface LienLu {
  categorie: string;
  depuis: DateCivile | null;
  jusqua: DateCivile | null;
}

interface BudgetLu {
  id: string;
  libelle: string;
  debut: DateCivile;
  archiveLe: DateCivile | null;
  dotations: { dateEffet: DateCivile; montant: Centimes }[];
  liens: LienLu[];
}

interface PartLue {
  reference: string;
  categorie: string | null;
  montant: Centimes;
  echeanceCle: string | null;
}

interface DepenseLue {
  id: string;
  libelle: string;
  magasin: string | null;
  date: DateCivile;
  /** La date à laquelle la dépense est comptée : sa date, ou celle du ticket que l'utilisateur a choisi de prendre. */
  dateComptee: DateCivile;
  supprimee: boolean;
  parts: PartLue[];
  totalDeclare: Centimes | null;
  totalParts: Centimes;
  modifieeLe: string | null;
  datePrecedente: DateCivile | null;
  ticketId: string | null;
  compterDansLaPremierePeriode: boolean;
}

function lireChaine(valeur: unknown, contexte: string): string {
  if (typeof valeur !== 'string' || valeur.trim() === '') {
    throw new ErreurMoteur(`${contexte} : un texte non vide est attendu.`);
  }
  return valeur;
}

function lireDateFait(valeur: unknown, contexte: string): DateCivile {
  if (!estDateValide(valeur)) {
    throw new ErreurMoteur(`${contexte} : date invalide (AAAA-MM-JJ attendu).`);
  }
  return valeur;
}

function lireInstant(valeur: unknown, contexte: string): string {
  if (typeof valeur !== 'string' || !INSTANT.test(valeur) || !estDateValide(valeur.slice(0, 10))) {
    throw new ErreurMoteur(`${contexte} : date et heure attendues au format AAAA-MM-JJTHH:MM:SSZ (heure universelle).`);
  }
  return valeur;
}

const CLES_BUDGETS = ['budgets', 'depenses', 'tickets', 'confirmations', 'depensesDistinctes', 'deplacements', 'especesRetirees', 'deplacementsDistincts'];

function lireBudgets(faits: FaitsBudgets): BudgetLu[] {
  // Le moteur ne reçoit aucun solde bancaire, aucune méthode, aucune information sur la personne : tout autre champ est refusé.
  for (const cle of Object.keys(faits)) {
    if (!CLES_BUDGETS.includes(cle)) {
      throw new ErreurMoteur(`Le champ « ${cle} » n'est pas un fait du moteur des budgets : il ne reçoit ni solde, ni nom de méthode, ni information sur la personne.`);
    }
  }
  const vus = new Set<string>();
  const resultat: BudgetLu[] = [];
  for (const budget of faits.budgets) {
    const id = lireChaine(budget.id, 'Identifiant de budget');
    if (vus.has(id)) {
      throw new ErreurMoteur(`Le budget ${id} est présent deux fois.`);
    }
    vus.add(id);
    const debut = lireDateFait(budget.debut, `Début du budget ${id}`);
    const archiveLe = budget.archiveLe === undefined || budget.archiveLe === null ? null : lireDateFait(budget.archiveLe, `Archivage du budget ${id}`);
    if (archiveLe !== null && comparerDates(archiveLe, debut) <= 0) {
      throw new ErreurMoteur(`Le budget ${id} est archivé avant (ou le jour de) son début.`);
    }
    if (budget.dotations.length === 0) {
      throw new ErreurMoteur(`Le budget ${id} n'a aucune dotation.`);
    }
    const dotations = budget.dotations
      .map((d) => {
        verifierCentimes(d.montant, `Dotation du budget ${id}`);
        if (d.montant < 0) {
          throw new ErreurMoteur(`Dotation négative pour le budget ${id}.`);
        }
        return { dateEffet: lireDateFait(d.dateEffet, `Date d'effet de la dotation du budget ${id}`), montant: d.montant };
      })
      .sort((a, b) => comparerDates(a.dateEffet, b.dateEffet));
    if (dotations[0]?.dateEffet !== debut) {
      throw new ErreurMoteur(`Le budget ${id} doit avoir une dotation dont la date d'effet est son début (${debut}).`);
    }
    for (let i = 1; i < dotations.length; i += 1) {
      if (dotations[i]?.dateEffet === dotations[i - 1]?.dateEffet) {
        throw new ErreurMoteur(`Le budget ${id} a deux dotations à la même date d'effet.`);
      }
    }
    const liens = budget.categories.map((c) => {
      const lien: LienLu = {
        categorie: lireChaine(c.categorie, `Catégorie du budget ${id}`),
        depuis: c.depuis === undefined || c.depuis === null ? null : lireDateFait(c.depuis, `Début du rattachement de « ${c.categorie} »`),
        jusqua: c.jusqua === undefined || c.jusqua === null ? null : lireDateFait(c.jusqua, `Fin du rattachement de « ${c.categorie} »`),
      };
      if (lien.depuis !== null && lien.jusqua !== null && comparerDates(lien.jusqua, lien.depuis) <= 0) {
        throw new ErreurMoteur(`Le rattachement de « ${lien.categorie} » au budget ${id} se termine avant de commencer.`);
      }
      return lien;
    });
    resultat.push({ id, libelle: budget.libelle, debut, archiveLe, dotations, liens });
  }
  return resultat.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function lireParts(parts: readonly { id?: string; categorie: string | null; montant: Centimes; echeanceCle?: string | null }[], depenseId: string): PartLue[] {
  if (parts.length === 0) {
    throw new ErreurMoteur(`La dépense ${depenseId} n'a aucune part.`);
  }
  return parts.map((part, i) => {
    verifierCentimes(part.montant, `Part de la dépense ${depenseId}`);
    if (part.montant <= 0) {
      throw new ErreurMoteur(`Une part de la dépense ${depenseId} n'est pas positive (les remboursements sont du temps 2B-3).`);
    }
    const reference = part.id ?? (parts.length === 1 ? depenseId : `${depenseId}#${i + 1}`);
    return {
      reference,
      categorie: part.categorie === null ? null : lireChaine(part.categorie, `Catégorie d'une part de la dépense ${depenseId}`),
      montant: part.montant,
      echeanceCle: part.echeanceCle === undefined || part.echeanceCle === null ? null : part.echeanceCle,
    };
  });
}

const somme = (parts: readonly { montant: Centimes }[]): Centimes => parts.reduce((total, p) => total + p.montant, 0);

function lireTickets(faits: FaitsBudgets): Map<string, TicketRetrouve & { partsLues: PartLue[] }> {
  const tickets = new Map<string, TicketRetrouve & { partsLues: PartLue[] }>();
  for (const ticket of faits.tickets ?? []) {
    const id = lireChaine(ticket.id, 'Identifiant de ticket');
    if (tickets.has(id)) {
      throw new ErreurMoteur(`Le ticket ${id} est présent deux fois.`);
    }
    lireDateFait(ticket.date, `Date du ticket ${id}`);
    tickets.set(id, { ...ticket, partsLues: lireParts(ticket.parts, id) });
  }
  return tickets;
}

function lireDepenses(faits: FaitsBudgets, tickets: ReadonlyMap<string, TicketRetrouve & { partsLues: PartLue[] }>): DepenseLue[] {
  const vus = new Set<string>();
  const resultat: DepenseLue[] = [];
  for (const depense of faits.depenses ?? []) {
    const id = lireChaine(depense.id, 'Identifiant de dépense');
    if (vus.has(id)) {
      throw new ErreurMoteur(`La dépense ${id} est présente deux fois (une dépense ne compte qu'une fois).`);
    }
    vus.add(id);
    const date = lireDateFait(depense.date, `Date de la dépense ${id}`);
    let parts = lireParts(depense.parts, id);
    let dateComptee = date;
    const ticketId = depense.ticketId === undefined || depense.ticketId === null ? null : depense.ticketId;
    if (ticketId !== null) {
      const ticket = tickets.get(ticketId);
      if (ticket === undefined) {
        throw new ErreurMoteur(`La dépense ${id} renvoie au ticket ${ticketId}, qui n'existe pas.`);
      }
      const memeTotalEtDate = somme(ticket.partsLues) === somme(parts) && ticket.date === date;
      // Le ticket COMPLÈTE la dépense (ventilation) quand tout concorde ; s'il diffère, seul le choix de l'utilisateur décide (R5.8).
      if (memeTotalEtDate || ticket.choix === 'prendre-le-ticket') {
        parts = lireParts(ticket.parts.map((p, i) => ({ ...p, ...(p.id === undefined ? { id: ticket.parts.length === 1 ? id : `${id}#${i + 1}` } : {}) })), id);
        dateComptee = ticket.date;
      }
    }
    if (depense.montant !== undefined) {
      verifierCentimes(depense.montant, `Total de la dépense ${id}`);
    }
    resultat.push({
      id,
      libelle: depense.libelle,
      magasin: depense.magasin ?? null,
      date,
      dateComptee,
      supprimee: depense.supprimee === true,
      parts,
      totalDeclare: depense.montant ?? null,
      totalParts: somme(parts),
      modifieeLe: depense.modifieeLe === undefined || depense.modifieeLe === null ? null : lireInstant(depense.modifieeLe, `Modification de la dépense ${id}`),
      datePrecedente: depense.datePrecedente === undefined || depense.datePrecedente === null ? null : lireDateFait(depense.datePrecedente, `Date précédente de la dépense ${id}`),
      ticketId,
      compterDansLaPremierePeriode: depense.compterDansLaPremierePeriode === true,
    });
  }
  const references = new Set<string>();
  for (const depense of resultat) {
    for (const part of depense.parts) {
      if (references.has(part.reference)) {
        throw new ErreurMoteur(`La part ${part.reference} est présente deux fois.`);
      }
      references.add(part.reference);
    }
  }
  return resultat.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function lireConfirmations(faits: FaitsBudgets): ConfirmationDepenses[] {
  const vus = new Set<string>();
  return (faits.confirmations ?? []).map((c) => {
    const id = lireChaine(c.id, 'Identifiant de confirmation');
    if (vus.has(id)) {
      throw new ErreurMoteur(`La confirmation ${id} est présente deux fois.`);
    }
    vus.add(id);
    const periodeDebut = lireDateFait(c.periodeDebut, `Période de la confirmation ${id}`);
    const jusquau = lireDateFait(c.jusquau, `Couverture de la confirmation ${id}`);
    if (comparerDates(jusquau, periodeDebut) < 0) {
      throw new ErreurMoteur(`La confirmation ${id} couvre une date avant le début de sa période.`);
    }
    return { id, periodeDebut, jusquau, faiteLe: lireInstant(c.faiteLe, `Confirmation ${id}`) };
  });
}

interface DeplacementLu {
  id: string;
  date: DateCivile;
  montant: Centimes;
  de: ExtremiteDeplacement;
  vers: ExtremiteDeplacement;
  libelle: string | null;
  echeanceCle: string | null;
  annule: boolean;
  gardeCouvertA: Centimes | null;
}

const PREFIXE_VERSEMENT_DEPLACEMENT = 'deplacement:';

function lireExtremite(valeur: unknown, contexte: string, budgets: readonly BudgetLu[], verifierBudget: boolean): ExtremiteDeplacement {
  const genre = typeof valeur === 'object' && valeur !== null ? (valeur as { genre?: unknown }).genre : undefined;
  if (genre === 'reste-libre' || genre === 'epargne') {
    return { genre };
  }
  if (genre === 'budget') {
    const budgetId = lireChaine((valeur as { budgetId?: unknown }).budgetId, `${contexte} (budget)`);
    if (verifierBudget && !budgets.some((b) => b.id === budgetId)) {
      throw new ErreurMoteur(`${contexte} : le budget ${budgetId} n'existe pas.`);
    }
    return { genre: 'budget', budgetId };
  }
  throw new ErreurMoteur(`${contexte} : le reste libre, un budget ou l'épargne est attendu.`);
}

function lireDeplacements(faits: FaitsBudgets, budgets: readonly BudgetLu[], regles: FaitsMoteur['regles']): DeplacementLu[] {
  const vus = new Set<string>();
  const resultat: DeplacementLu[] = [];
  for (const d of faits.deplacements ?? []) {
    const id = lireChaine(d.id, 'Identifiant de déplacement');
    if (vus.has(id)) {
      throw new ErreurMoteur(`Le déplacement ${id} est présent deux fois (un déplacement ne compte qu'une fois).`);
    }
    vus.add(id);
    const date = lireDateFait(d.date, `Date du déplacement ${id}`);
    verifierCentimes(d.montant, `Montant du déplacement ${id}`);
    if (d.montant <= 0) {
      throw new ErreurMoteur(`Le montant du déplacement ${id} n'est pas positif : le sens vient de la source et de la destination.`);
    }
    const annule = d.annule === true;
    const de = lireExtremite(d.de, `Source du déplacement ${id}`, budgets, !annule);
    const vers = lireExtremite(d.vers, `Destination du déplacement ${id}`, budgets, !annule);
    if (de.genre === vers.genre && (de.genre !== 'budget' || (vers.genre === 'budget' && de.budgetId === vers.budgetId))) {
      throw new ErreurMoteur(
        de.genre === 'epargne'
          ? `Le déplacement ${id} va de l'épargne vers l'épargne : les comptes d'épargne sont du temps 2C.`
          : `Le déplacement ${id} part et arrive au même endroit : rien n'est déplacé.`,
      );
    }
    const echeanceCle = d.echeanceCle === undefined || d.echeanceCle === null ? null : d.echeanceCle;
    if (echeanceCle !== null) {
      if (de.genre !== 'reste-libre' || vers.genre !== 'epargne') {
        throw new ErreurMoteur(`Le déplacement ${id} ne peut réaliser un versement prévu que du reste libre vers l'épargne.`);
      }
      const cle = lireCleEcheance(echeanceCle);
      const regle = cle === null ? undefined : regles.find((r) => r.id === cle.regleId);
      if (regle === undefined || regle.nature !== 'epargne') {
        throw new ErreurMoteur(`Le déplacement ${id} ne peut réaliser que l'échéance d'une épargne prévue (« ${echeanceCle} » n'en est pas une).`);
      }
    }
    if (d.gardeCouvertA !== undefined && d.gardeCouvertA !== null) {
      verifierCentimes(d.gardeCouvertA, `Couverture gardée du déplacement ${id}`);
      if (d.gardeCouvertA < 0) {
        throw new ErreurMoteur(`La couverture gardée du déplacement ${id} est négative.`);
      }
    }
    resultat.push({
      id,
      date,
      montant: d.montant,
      de,
      vers,
      libelle: d.libelle === undefined ? null : d.libelle,
      echeanceCle,
      annule,
      gardeCouvertA: d.gardeCouvertA === undefined ? null : d.gardeCouvertA,
    });
  }
  return resultat.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function lireEspeces(faits: FaitsBudgets): EspecesRetireesListe {
  const vus = new Set<string>();
  const liste: EspecesRetireesListe['liste'] = [];
  for (const e of faits.especesRetirees ?? []) {
    const id = lireChaine(e.id, 'Identifiant d\'espèces');
    if (vus.has(id)) {
      throw new ErreurMoteur(`Les espèces ${id} sont présentes deux fois.`);
    }
    vus.add(id);
    const date = lireDateFait(e.date, `Date des espèces ${id}`);
    verifierCentimes(e.montant, `Montant des espèces ${id}`);
    if (e.montant <= 0) {
      throw new ErreurMoteur(`Le montant des espèces ${id} n'est pas positif.`);
    }
    if (e.annule !== true) {
      liste.push({ id, date, montant: e.montant, libelle: e.libelle ?? null });
    }
  }
  liste.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { liste, total: liste.reduce((total, e) => total + e.montant, 0) };
}

// ───────────────────────────── Le modèle : budgets, cumulés, confirmations ─────────────────────────────

/** Le suivi d'un budget pendant une période : ses morceaux (par période d'origine, statut recalculé, jamais stocké) et ses mouvements. */
interface Suivi {
  budget: BudgetLu;
  archive: boolean;
  dotation: Centimes;
  /** Ce qui entre dans la période (origine avant la période). */
  avant: Morceau[];
  morceaux: Morceau[];
  /** Ce que le budget n'avait pas à la date d'une dépense ou d'un déplacement : payé par le reste libre (R4.5, R6.4). */
  dette: Centimes;
  depense: Centimes;
  entrants: Centimes;
  entrantsNonConfirmes: Centimes;
  sortants: Centimes;
  sortantsNonConfirmes: Centimes;
  nonCouverts: Centimes;
}

/** Ce que le modèle sait des déplacements d'une période AVANT le reste libre final (que le calcul des périodes donne ensuite). */
interface DonneesDeplacements {
  liste: DeplacementPeriode[];
  /** Épargne → reste libre. */
  apportsVersResteLibre: Centimes;
  /** Épargne → budgets. */
  apportsVersBudgets: Centimes;
  /** Reste libre → budgets. */
  resteLibreVersBudgets: Centimes;
  /** Budgets → reste libre. */
  budgetsVersResteLibre: Centimes;
  /** Reste libre → épargne, en entier. */
  resteLibreVersEpargne: Centimes;
  /** Reste libre → épargne qui ne réalise AUCUN versement prévu : c'est ce que le reste libre paie en plus. */
  resteLibreVersEpargneNonRattache: Centimes;
  budgetsVersEpargne: Centimes;
  nonConfirmePorteParLeResteLibre: Centimes;
  epargneNonConfirmeeEntree: Centimes;
  epargneNonConfirmee: Centimes;
  /** Les déplacements qui sortent du reste libre (pour l'avertissement de la période, M7). */
  sortantsDuResteLibre: string[];
}

interface ModelePeriode {
  /** Ce que le reste libre paie en plus des dotations : hors budget, dépassements, et le solde de ses déplacements. */
  surResteLibre: Centimes;
  deplacements: DonneesDeplacements;
  lignes: MontantsBudget[];
  depenses: DepensePeriode[];
  cumulesEntrants: Centimes;
  depensesDansLesBudgets: Centimes;
  depensesHorsBudget: Centimes;
  depassements: Centimes;
  depensesNonAttribuees: Centimes;
  budgetsRestants: Centimes;
  etatDepenses: EtatDepenses;
  confirmeJusquau: DateCivile | null;
}

interface Modele {
  periodes: ModelePeriode[];
  horsPeriodes: DepenseHorsPeriodes[];
  deplacementsHorsPeriodes: DeplacementHorsPeriodes[];
}

function dernierJour(periode: Periode): DateCivile {
  return ajouterJours(periode.fin, -1);
}

function messageDateEffet(date: DateCivile, contexte: string, debuts: readonly DateCivile[]): string {
  const avant = [...debuts].filter((d) => comparerDates(d, date) <= 0).pop();
  const apres = debuts.find((d) => comparerDates(d, date) > 0);
  const choix = [avant, apres].filter((d): d is DateCivile => d !== undefined).map(libelleDate);
  return `${contexte} : le ${libelleDate(date)} n'est pas le début d'une période${choix.length > 0 ? ` (${choix.join(' ou ')})` : ''}. Un changement de budgets prend effet au début d'une période, jamais au milieu : le moteur ne décale jamais une date tout seul.`;
}

function dotationDe(budget: BudgetLu, periode: Periode): Centimes {
  let montant = 0;
  for (const dotation of budget.dotations) {
    if (comparerDates(dotation.dateEffet, periode.debut) <= 0) {
      montant = dotation.montant;
    }
  }
  return montant;
}

/** Le budget existe pendant la période (son début est avant ou à son début) ; il est actif tant qu'il n'est pas archivé. */
function existe(budget: BudgetLu, periode: Periode): boolean {
  return comparerDates(budget.debut, periode.debut) <= 0;
}
function estArchive(budget: BudgetLu, periode: Periode): boolean {
  return budget.archiveLe !== null && comparerDates(budget.archiveLe, periode.debut) <= 0;
}

function lienActifAu(lien: LienLu, date: DateCivile): boolean {
  return (lien.depuis === null || comparerDates(lien.depuis, date) <= 0) && (lien.jusqua === null || comparerDates(date, lien.jusqua) < 0);
}

/** Une confirmation tombe si une dépense a été ajoutée, modifiée ou supprimée après elle dans sa couverture, ou en est sortie (R11.10, R12.8). */
function confirmationValide(confirmation: ConfirmationDepenses, depenses: readonly DepenseLue[]): boolean {
  const dansLaCouverture = (date: DateCivile): boolean => comparerDates(date, confirmation.periodeDebut) >= 0 && comparerDates(date, confirmation.jusquau) <= 0;
  return !depenses.some(
    (d) =>
      d.modifieeLe !== null &&
      d.modifieeLe > confirmation.faiteLe &&
      (dansLaCouverture(d.date) || dansLaCouverture(d.dateComptee) || (d.datePrecedente !== null && dansLaCouverture(d.datePrecedente))),
  );
}

interface Attribution {
  depense: DepenseLue;
  part: PartLue;
  index: number;
  budgetId: string | null;
  imputation: ImputationDepense;
  rattachee: boolean;
}

function construireModele(
  contexte: ContexteExtension,
  budgets: readonly BudgetLu[],
  depenses: readonly DepenseLue[],
  confirmations: readonly ConfirmationDepenses[],
  deplacements: readonly DeplacementLu[],
  dotationsParDebut: Map<string, Centimes>,
): Modele {
  const periodes = contexte.periodes;
  const debuts = contexte.periodesConnues.map((p) => p.debut);

  // 1. Une date d'effet est TOUJOURS le début d'une période (point de modèle 2) : refusée sinon, jamais décalée.
  const debutsConnus = new Set(debuts);
  const premier = debuts[0];
  for (const budget of budgets) {
    const dates: { date: DateCivile; contexte: string }[] = [{ date: budget.debut, contexte: `Début du budget « ${budget.libelle} »` }];
    if (budget.archiveLe !== null) {
      dates.push({ date: budget.archiveLe, contexte: `Archivage du budget « ${budget.libelle} »` });
    }
    for (const dotation of budget.dotations) {
      dates.push({ date: dotation.dateEffet, contexte: `Dotation du budget « ${budget.libelle} »` });
    }
    for (const { date, contexte: nom } of dates) {
      if (premier !== undefined && comparerDates(date, premier) < 0) {
        throw new ErreurMoteur(`${nom} : le ${libelleDate(date)} est avant le début du suivi (première période : ${libelleDate(premier)}).`);
      }
      if (!debutsConnus.has(date)) {
        throw new ErreurMoteur(messageDateEffet(date, nom, debuts));
      }
    }
  }

  // 2. Les confirmations : chacune concerne une période et ne sort pas de ses bornes.
  const periodeDeConfirmation = (c: ConfirmationDepenses): Periode => {
    const periode = contexte.periodesConnues.find((p) => p.debut === c.periodeDebut);
    if (periode === undefined) {
      throw new ErreurMoteur(messageDateEffet(c.periodeDebut, `Confirmation ${c.id}`, debuts));
    }
    if (comparerDates(c.jusquau, dernierJour(periode)) > 0) {
      throw new ErreurMoteur(`La confirmation ${c.id} couvre une date après la fin de sa période.`);
    }
    return periode;
  };
  for (const confirmation of confirmations) {
    periodeDeConfirmation(confirmation);
  }
  const valides = confirmations.filter((c) => confirmationValide(c, depenses));
  const confirmeJusquau = periodes.map((p) => {
    const couvertures = valides.filter((c) => c.periodeDebut === p.debut).map((c) => c.jusquau);
    return couvertures.length === 0 ? null : couvertures.sort().at(-1) ?? null;
  });
  const sures = periodes.map((p, i) => {
    const jusqua = confirmeJusquau[i];
    return jusqua !== null && jusqua !== undefined && comparerDates(jusqua, dernierJour(p)) >= 0;
  });

  // 3. K16 : une catégorie ne peut avoir qu'un budget à la fois. Le moteur ne choisit jamais.
  periodes.forEach((periode, index) => {
    const actifs = budgets.filter((b) => existe(b, periode) && !estArchive(b, periode));
    for (let a = 0; a < actifs.length; a += 1) {
      for (let b = a + 1; b < actifs.length; b += 1) {
        const budgetA = actifs[a];
        const budgetB = actifs[b];
        if (budgetA === undefined || budgetB === undefined) {
          continue;
        }
        for (const lienA of budgetA.liens) {
          for (const lienB of budgetB.liens) {
            if (lienA.categorie !== lienB.categorie) {
              continue;
            }
            const debutCommun = [periode.debut, lienA.depuis, lienB.depuis].filter((d): d is DateCivile => d !== null).sort().at(-1) ?? periode.debut;
            const finCommune = [periode.fin, lienA.jusqua, lienB.jusqua].filter((d): d is DateCivile => d !== null).sort()[0] ?? periode.fin;
            if (comparerDates(debutCommun, finCommune) < 0) {
              contexte.incoherencesParPeriode[index]?.push({
                code: 'K16',
                message: `La catégorie « ${lienA.categorie} » est rattachée à deux budgets (« ${budgetA.libelle} » et « ${budgetB.libelle} ») à la même date : le moteur ne choisit jamais. Retirez-la de l'un des deux.`,
                donnees: { categorie: lienA.categorie, budgets: `${budgetA.id},${budgetB.id}` },
              });
            }
          }
        }
      }
    }
  });

  // 4. Où va chaque part de dépense : une période, un budget, ou « à part » (avant le début du suivi, après les périodes calculées).
  const attributions: Attribution[] = [];
  const horsPeriodes: DepenseHorsPeriodes[] = [];
  const premierePeriode = periodes[0];
  for (const depense of depenses) {
    if (depense.supprimee) {
      continue;
    }
    // K2 : les parts doivent faire le total déclaré.
    const aPlacer = depense.parts.filter((p) => p.echeanceCle === null);
    let index = indexPeriodeContenant(periodes, depense.dateComptee);
    let rattachee = false;
    if (index < 0 && premierePeriode !== undefined && comparerDates(depense.dateComptee, premierePeriode.debut) < 0 && depense.compterDansLaPremierePeriode) {
      index = 0;
      rattachee = true;
    }
    if (depense.totalDeclare !== null && depense.totalDeclare !== depense.totalParts) {
      const message = `Les parts de la dépense « ${depense.libelle} » (${depense.id}) font ${depense.totalParts} centimes, mais son total déclaré est ${depense.totalDeclare} : à corriger.`;
      if (index >= 0) {
        contexte.incoherencesParPeriode[index]?.push({ code: 'K2', message, donnees: { depenseId: depense.id } });
      }
    }
    if (aPlacer.length === 0) {
      continue;
    }
    if (index < 0) {
      const avant = premierePeriode === undefined || comparerDates(depense.dateComptee, premierePeriode.debut) < 0;
      horsPeriodes.push({
        depenseId: depense.id,
        libelle: depense.libelle,
        date: depense.date,
        montant: somme(aPlacer),
        parts: aPlacer.map((p) => ({ reference: p.reference, categorie: p.categorie, montant: p.montant })),
        motif: avant ? 'avant-le-debut-du-suivi' : 'apres-les-periodes-calculees',
        rattachable: avant,
      });
      continue;
    }
    const periode = periodes[index];
    if (periode === undefined) {
      continue;
    }
    // La date qui sert à choisir le budget : la vraie date, ou le début de la première période quand la dépense y est rattachée.
    const dateDeChoix = rattachee ? periode.debut : depense.dateComptee;
    for (const part of aPlacer) {
      const candidats =
        part.categorie === null
          ? []
          : budgets.filter(
              (b) => existe(b, periode) && !estArchive(b, periode) && b.liens.some((l) => l.categorie === part.categorie && lienActifAu(l, dateDeChoix)),
            );
      const budget = candidats.length === 1 ? candidats[0] : undefined;
      attributions.push({
        depense,
        part,
        index,
        budgetId: budget?.id ?? null,
        imputation: candidats.length === 0 ? 'hors-budget' : candidats.length === 1 ? 'budget' : 'non-attribuee',
        rattachee,
      });
    }
  }
  for (const depense of depenses) {
    if (depense.ticketId !== null && !depense.supprimee) {
      const memes = depenses.filter((d) => d.ticketId === depense.ticketId && !d.supprimee);
      if (memes.length > 1 && memes[0]?.id === depense.id) {
        const touchees = new Set(memes.map((d) => indexPeriodeContenant(periodes, d.dateComptee)).filter((i) => i >= 0));
        for (const i of touchees) {
          contexte.incoherencesParPeriode[i]?.push({
            code: 'K8',
            message: `Le ticket ${depense.ticketId} est rattaché à plusieurs dépenses (${memes.map((d) => d.id).join(', ')}) : un ticket ne complète qu'une seule dépense.`,
            donnees: { ticketId: depense.ticketId ?? '' },
          });
        }
      }
    }
  }

  // 5. Les déplacements : placés dans leur période, ou listés à part (avant le début du suivi, après les périodes calculées).
  const deplacementsParPeriode: DeplacementLu[][] = periodes.map(() => []);
  const deplacementsHorsPeriodes: DeplacementHorsPeriodes[] = [];
  for (const deplacement of deplacements) {
    if (deplacement.annule) {
      continue;
    }
    const index = indexPeriodeContenant(periodes, deplacement.date);
    if (index < 0) {
      const avant = premierePeriode === undefined || comparerDates(deplacement.date, premierePeriode.debut) < 0;
      deplacementsHorsPeriodes.push({
        id: deplacement.id,
        date: deplacement.date,
        montant: deplacement.montant,
        de: deplacement.de,
        vers: deplacement.vers,
        motif: avant ? 'avant-le-debut-du-suivi' : 'apres-les-periodes-calculees',
      });
      continue;
    }
    const periode = periodes[index];
    if (periode === undefined) {
      continue;
    }
    // Vers un budget qui n'existe pas encore à cette date ou qui est archivé : REFUSÉ avec un message (comme une date d'effet, M2).
    // Depuis un budget archivé : permis (c'est ainsi qu'on récupère ses sommes restantes, R4.15.4).
    for (const extremite of [deplacement.de, deplacement.vers]) {
      if (extremite.genre !== 'budget') {
        continue;
      }
      const budget = budgets.find((b) => b.id === extremite.budgetId);
      if (budget === undefined) {
        throw new ErreurMoteur(`Le déplacement ${deplacement.id} désigne le budget ${extremite.budgetId}, qui n'existe pas.`);
      }
      if (!existe(budget, periode)) {
        throw new ErreurMoteur(`Le déplacement ${deplacement.id} du ${libelleDate(deplacement.date)} désigne le budget « ${budget.libelle} », qui n'existe pas encore à cette date (il commence le ${libelleDate(budget.debut)}).`);
      }
      if (extremite === deplacement.vers && estArchive(budget, periode)) {
        throw new ErreurMoteur(`Le déplacement ${deplacement.id} du ${libelleDate(deplacement.date)} va vers le budget « ${budget.libelle} », qui est archivé : on ne déplace plus d'argent vers un budget archivé (on peut en retirer ce qui y reste).`);
      }
    }
    deplacementsParPeriode[index]?.push(deplacement);
  }

  // 6. Les budgets et les déplacements, période après période, JOUR après jour : des morceaux par période d'origine (M1, M6).
  //    Le même jour, les dépenses passent d'abord (M4) ; l'heure d'un déplacement est inconnue.
  const morceauxParBudget = new Map<string, Morceau[]>();
  let epargne: Morceau[] = [];
  const lignesParPeriode: MontantsBudget[][] = periodes.map(() => []);
  const donneesParPeriode: DonneesDeplacements[] = [];
  const surResteLibreParPeriode: Centimes[] = [];
  for (const [index, periode] of periodes.entries()) {
    const estSure = (m: Morceau): boolean => m.origine === index || sures[m.origine] === true;
    const suivis = new Map<string, Suivi>();
    for (const budget of budgets) {
      if (!existe(budget, periode)) {
        continue;
      }
      const archive = estArchive(budget, periode);
      const dotation = archive ? 0 : dotationDe(budget, periode);
      const avant = morceauxParBudget.get(budget.id) ?? [];
      suivis.set(budget.id, {
        budget,
        archive,
        dotation,
        avant,
        morceaux: fusionnerMorceaux([...avant, { origine: index, montant: dotation }]),
        dette: 0,
        depense: 0,
        entrants: 0,
        entrantsNonConfirmes: 0,
        sortants: 0,
        sortantsNonConfirmes: 0,
        nonCouverts: 0,
      });
    }
    const suiviDe = (budgetId: string): Suivi => {
      const suivi = suivis.get(budgetId);
      if (suivi === undefined) {
        throw new ErreurMoteur(`Le budget ${budgetId} n'existe pas encore dans la période du ${libelleDate(periode.debut)}.`);
      }
      return suivi;
    };
    let resteLibre: Morceau[] = [];
    const donnees: DonneesDeplacements = {
      liste: [],
      apportsVersResteLibre: 0,
      apportsVersBudgets: 0,
      resteLibreVersBudgets: 0,
      budgetsVersResteLibre: 0,
      resteLibreVersEpargne: 0,
      resteLibreVersEpargneNonRattache: 0,
      budgetsVersEpargne: 0,
      nonConfirmePorteParLeResteLibre: 0,
      epargneNonConfirmeeEntree: 0,
      epargneNonConfirmee: 0,
      sortantsDuResteLibre: [],
    };

    const appliquer = (d: DeplacementLu): void => {
      let pris: Morceau[];
      let frais = 0;
      let couvert = d.montant;
      if (d.de.genre === 'budget') {
        const suivi = suiviDe(d.de.budgetId);
        const prelevement = prelever(suivi.morceaux, d.montant, estSure); // un budget rend le sûr d'abord (R4.14.1)
        suivi.morceaux = prelevement.reste;
        suivi.dette += prelevement.manque;
        suivi.nonCouverts += prelevement.manque;
        suivi.sortants += d.montant;
        suivi.sortantsNonConfirmes += sommeMorceaux(prelevement.pris.filter((m) => !estSure(m)));
        pris = prelevement.pris;
        frais = prelevement.manque; // ce que le budget n'avait pas est payé par le reste libre : de l'argent « frais » de cette période
        couvert = d.montant - prelevement.manque;
      } else {
        const prelevement = prelever(d.de.genre === 'reste-libre' ? resteLibre : epargne, d.montant, (m) => !estSure(m)); // le non confirmé suit l'argent
        if (d.de.genre === 'reste-libre') {
          resteLibre = prelevement.reste;
        } else {
          epargne = prelevement.reste;
        }
        pris = prelevement.pris;
        frais = prelevement.manque; // de l'argent de la période du déplacement : se comporte comme une dotation de cette période (M6)
      }
      const deplace = fusionnerMorceaux([...pris, { origine: index, montant: frais }]);
      const nonConfirme = sommeMorceaux(deplace.filter((m) => !estSure(m)));
      if (d.vers.genre === 'budget') {
        const suivi = suiviDe(d.vers.budgetId);
        suivi.morceaux = fusionnerMorceaux([...suivi.morceaux, ...deplace]);
        suivi.entrants += d.montant;
        suivi.entrantsNonConfirmes += nonConfirme;
        if (suivi.dette > 0) {
          // Ce qui entre couvre d'abord le dépassement déjà payé par le reste libre (R6 : « vous pouvez déplacer une somme pour le couvrir »).
          const reglement = prelever(suivi.morceaux, suivi.dette, estSure);
          suivi.morceaux = reglement.reste;
          suivi.dette = reglement.manque;
        }
      } else if (d.vers.genre === 'reste-libre') {
        resteLibre = fusionnerMorceaux([...resteLibre, ...deplace]);
      } else {
        epargne = fusionnerMorceaux([...epargne, ...deplace]);
        donnees.epargneNonConfirmeeEntree += nonConfirme;
      }
      const garde = d.gardeCouvertA !== null && d.gardeCouvertA === couvert;
      if (d.de.genre === 'budget' && d.vers.genre === 'reste-libre') {
        donnees.budgetsVersResteLibre += d.montant;
      } else if (d.de.genre === 'reste-libre' && d.vers.genre === 'budget') {
        donnees.resteLibreVersBudgets += d.montant;
      } else if (d.de.genre === 'epargne' && d.vers.genre === 'reste-libre') {
        donnees.apportsVersResteLibre += d.montant;
      } else if (d.de.genre === 'epargne' && d.vers.genre === 'budget') {
        donnees.apportsVersBudgets += d.montant;
      } else if (d.de.genre === 'reste-libre' && d.vers.genre === 'epargne') {
        donnees.resteLibreVersEpargne += d.montant;
        if (d.echeanceCle === null) {
          donnees.resteLibreVersEpargneNonRattache += d.montant;
        }
      } else if (d.de.genre === 'budget' && d.vers.genre === 'epargne') {
        donnees.budgetsVersEpargne += d.montant;
      }
      if (d.de.genre === 'reste-libre' && (d.vers.genre === 'budget' || d.echeanceCle === null)) {
        donnees.sortantsDuResteLibre.push(d.id);
      }
      donnees.liste.push({
        id: d.id,
        libelle: d.libelle,
        date: d.date,
        montant: d.montant,
        de: d.de,
        vers: d.vers,
        echeanceCle: d.echeanceCle,
        origines: deplace.map((m) => ({ periodeDebut: periodes[m.origine]?.debut ?? periode.debut, montant: m.montant, statut: estSure(m) ? ('sur' as const) : ('non-confirme' as const) })),
        dontNonConfirme: nonConfirme,
        couvert,
        nonCouvert: d.montant - couvert,
        garde,
      });
      if (d.montant - couvert > 0 && !garde && d.de.genre === 'budget') {
        const budget = suiviDe(d.de.budgetId).budget;
        contexte.incoherencesParPeriode[index]?.push({
          code: 'K17',
          message:
            couvert === 0
              ? `Le déplacement de ${libelleEuros(d.montant)} du ${libelleDate(d.date)}, hors du budget « ${budget.libelle} », n'est plus couvert à hauteur de ${libelleEuros(d.montant)} : le budget n'avait plus rien à cette date. Corrigez la date d'une dépense, annulez le déplacement, ou gardez-le tel quel.`
              : `Le déplacement de ${libelleEuros(d.montant)} du ${libelleDate(d.date)}, hors du budget « ${budget.libelle} », n'est couvert qu'à hauteur de ${libelleEuros(couvert)} (il manque ${libelleEuros(d.montant - couvert)}). Corrigez la date d'une dépense, annulez le déplacement, ou gardez-le tel quel.`,
          donnees: { deplacementId: d.id, budgetId: budget.id, date: d.date, montant: d.montant, couvert, nonCouvert: d.montant - couvert },
        });
      }
    };

    const attribuees = attributions.filter((a) => a.index === index);
    const dateDe = (a: Attribution): DateCivile => (a.rattachee ? periode.debut : a.depense.dateComptee);
    const jours = [...new Set([...attribuees.filter((a) => a.budgetId !== null).map(dateDe), ...(deplacementsParPeriode[index] ?? []).map((d) => d.date)])].sort();
    for (const jour of jours) {
      // 1. Les dépenses du jour d'abord (M4) : elles consomment le sûr d'abord.
      const parBudget = new Map<string, Centimes>();
      for (const a of attribuees) {
        if (a.budgetId !== null && dateDe(a) === jour) {
          parBudget.set(a.budgetId, (parBudget.get(a.budgetId) ?? 0) + a.part.montant);
        }
      }
      for (const [budgetId, montant] of [...parBudget.entries()].sort()) {
        const suivi = suiviDe(budgetId);
        const prelevement = prelever(suivi.morceaux, montant, estSure);
        suivi.morceaux = prelevement.reste;
        suivi.dette += prelevement.manque;
        suivi.depense += montant;
      }
      // 2. Puis les déplacements du jour, dans l'ordre qui les couvre le mieux (tous les ordres sont essayés) : l'heure est inconnue, K17 ne signale que ce qu'AUCUN
      //    ordre ne couvrirait. À égalité, l'ordre des identifiants (le résultat ne dépend jamais de l'ordre de saisie).
      const duJour = (deplacementsParPeriode[index] ?? []).filter((d) => d.date === jour);
      const etats = new Map<string, EtatDeBudget>();
      for (const d of duJour) {
        for (const extremite of [d.de, d.vers]) {
          if (extremite.genre === 'budget' && !etats.has(extremite.budgetId)) {
            const suivi = suiviDe(extremite.budgetId);
            etats.set(extremite.budgetId, { solde: sommeMorceaux(suivi.morceaux), dette: suivi.dette });
          }
        }
      }
      const ordre = ordreQuiCouvreLeMieux(
        duJour.map((d) => ({ id: d.id, montant: d.montant, depuis: d.de.genre === 'budget' ? d.de.budgetId : null, vers: d.vers.genre === 'budget' ? d.vers.budgetId : null })),
        etats,
      );
      for (const id of ordre) {
        const prochain = duJour.find((d) => d.id === id);
        if (prochain !== undefined) {
          appliquer(prochain);
        }
      }
    }

    for (const suivi of suivis.values()) {
      const cumuleEntrantSur = suivi.avant.filter(estSure).reduce((total, m) => total + m.montant, 0);
      const cumuleEntrantNonConfirme = suivi.avant.filter((m) => !estSure(m)).reduce((total, m) => total + m.montant, 0);
      const restantSur = suivi.morceaux.filter(estSure).reduce((total, m) => total + m.montant, 0);
      const restantNonConfirme = suivi.morceaux.filter((m) => !estSure(m)).reduce((total, m) => total + m.montant, 0);
      morceauxParBudget.set(suivi.budget.id, suivi.morceaux);
      if (!suivi.archive) {
        dotationsParDebut.set(periode.debut, (dotationsParDebut.get(periode.debut) ?? 0) + suivi.dotation);
      }
      const disponible = suivi.dotation + cumuleEntrantSur + cumuleEntrantNonConfirme;
      lignesParPeriode[index]?.push({
        budgetId: suivi.budget.id,
        libelle: suivi.budget.libelle,
        archive: suivi.archive,
        dotation: suivi.dotation,
        cumuleEntrant: cumuleEntrantSur + cumuleEntrantNonConfirme,
        cumuleEntrantSur,
        cumuleEntrantNonConfirme,
        disponible,
        depense: suivi.depense,
        depassement: suivi.dette,
        restant: restantSur + restantNonConfirme,
        restantSur,
        restantNonConfirme,
        reellementDisponible: restantSur,
        deplacementsEntrants: suivi.entrants,
        deplacementsEntrantsNonConfirmes: suivi.entrantsNonConfirmes,
        deplacementsSortants: suivi.sortants,
        deplacementsSortantsNonConfirmes: suivi.sortantsNonConfirmes,
        disponibleApresDeplacements: disponible + suivi.entrants - suivi.sortants,
        deplacementsNonCouverts: suivi.nonCouverts,
        remboursements: 0,
        coutNet: suivi.depense,
      });
    }
    donnees.nonConfirmePorteParLeResteLibre = sommeMorceaux(resteLibre.filter((m) => !estSure(m)));
    donnees.epargneNonConfirmee = sommeMorceaux(epargne.filter((m) => !estSure(m)));
    donneesParPeriode.push(donnees);
    surResteLibreParPeriode.push(
      attributions.filter((a) => a.index === index && a.imputation === 'hors-budget').reduce((total, a) => total + a.part.montant, 0) +
        [...suivis.values()].reduce((total, s) => total + s.dette, 0) +
        donnees.resteLibreVersBudgets -
        donnees.budgetsVersResteLibre -
        donnees.apportsVersResteLibre,
    );
  }

  // 7. Les totaux de chaque période.
  const modelesPeriodes: ModelePeriode[] = periodes.map((_periode, index) => {
    const lignes = lignesParPeriode[index] ?? [];
    const attribuees = attributions.filter((a) => a.index === index);
    const depensesHorsBudget = attribuees.filter((a) => a.imputation === 'hors-budget').reduce((total, a) => total + a.part.montant, 0);
    const depensesNonAttribuees = attribuees.filter((a) => a.imputation === 'non-attribuee').reduce((total, a) => total + a.part.montant, 0);
    const jusqua = confirmeJusquau[index] ?? null;
    return {
      surResteLibre: surResteLibreParPeriode[index] ?? 0,
      deplacements: donneesParPeriode[index] ?? ({} as DonneesDeplacements),
      lignes,
      depenses: attribuees
        .map((a) => ({
          depenseId: a.depense.id,
          reference: a.part.reference,
          libelle: a.depense.libelle,
          categorie: a.part.categorie,
          montant: a.part.montant,
          dateReelle: a.depense.date,
          budgetId: a.budgetId,
          imputation: a.imputation,
          rattacheeALaPremierePeriode: a.rattachee,
        }))
        .sort((x, y) => (x.reference < y.reference ? -1 : x.reference > y.reference ? 1 : 0)),
      cumulesEntrants: lignes.reduce((total, l) => total + l.cumuleEntrant, 0),
      depensesDansLesBudgets: lignes.reduce((total, l) => total + l.depense, 0),
      depensesHorsBudget,
      depassements: lignes.reduce((total, l) => total + l.depassement, 0),
      depensesNonAttribuees,
      budgetsRestants: lignes.reduce((total, l) => total + l.restant, 0),
      etatDepenses: sures[index] === true ? 'a-jour' : jusqua === null ? 'non-confirmees' : 'a-jour-jusquau',
      confirmeJusquau: jusqua,
    };
  });
  return {
    periodes: modelesPeriodes,
    horsPeriodes: horsPeriodes.sort((a, b) => (a.depenseId < b.depenseId ? -1 : a.depenseId > b.depenseId ? 1 : 0)),
    deplacementsHorsPeriodes: deplacementsHorsPeriodes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  };
}

// ───────────────────────────── Doublons, tickets ─────────────────────────────

function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Doublons probables (R5.10) : même date, même total au centime, même libellé ou magasin (casse, accents et espaces ignorés).
 * Aucune tolérance. Un groupe, une alerte. Avertissement seulement : le moteur ne supprime, ne fusionne et ne masque rien, et ne
 * retire aucune dépense d'un budget ; la même liste est rendue à chaque calcul (aucun état caché, aucune relance).
 */
function chercherDoublons(depenses: readonly DepenseLue[], distinctes: ReadonlySet<string>): GroupeDoublons[] {
  const groupes = new Map<string, DepenseLue[]>();
  for (const depense of depenses) {
    if (depense.supprimee || distinctes.has(depense.id)) {
      continue;
    }
    const cle = JSON.stringify([depense.date, depense.totalParts, normaliser(depense.magasin ?? depense.libelle)]);
    const liste = groupes.get(cle) ?? [];
    liste.push(depense);
    groupes.set(cle, liste);
  }
  const resultat: GroupeDoublons[] = [];
  for (const liste of groupes.values()) {
    const premiere = liste[0];
    if (premiere !== undefined && liste.length >= 2) {
      resultat.push({ depenseIds: liste.map((d) => d.id).sort(), date: premiere.date, total: premiere.totalParts, libelle: premiere.magasin ?? premiere.libelle });
    }
  }
  return resultat.sort((a, b) => (a.depenseIds.join() < b.depenseIds.join() ? -1 : 1));
}

function chercherTickets(
  faits: FaitsBudgets,
  tickets: ReadonlyMap<string, TicketRetrouve & { partsLues: PartLue[] }>,
  depenses: readonly DepenseLue[],
): { propositions: PropositionTicket[]; achoisir: TicketACommenter[] } {
  const utilises = new Set(depenses.filter((d) => !d.supprimee && d.ticketId !== null).map((d) => d.ticketId));
  const propositions: PropositionTicket[] = [];
  for (const ticket of tickets.values()) {
    if (utilises.has(ticket.id)) {
      continue;
    }
    const candidates = depenses
      .filter((d) => !d.supprimee && d.ticketId === null && d.date === ticket.date && d.totalParts === somme(ticket.partsLues))
      .map((d) => d.id);
    if (candidates.length > 0) {
      propositions.push({ ticketId: ticket.id, depenseIds: candidates });
    }
  }
  const achoisir: TicketACommenter[] = [];
  for (const depense of depenses) {
    const ticket = depense.ticketId === null ? undefined : tickets.get(depense.ticketId);
    const brute = (faits.depenses ?? []).find((d) => d.id === depense.id);
    if (ticket === undefined || brute === undefined || depense.supprimee) {
      continue;
    }
    const totalSaisi = somme(brute.parts);
    const totalTicket = somme(ticket.partsLues);
    if ((totalSaisi !== totalTicket || brute.date !== ticket.date) && ticket.choix === undefined) {
      achoisir.push({ depenseId: depense.id, ticketId: ticket.id, totalSaisi, totalTicket, dateSaisie: brute.date, dateTicket: ticket.date });
    }
  }
  return { propositions: propositions.sort((a, b) => (a.ticketId < b.ticketId ? -1 : 1)), achoisir: achoisir.sort((a, b) => (a.depenseId < b.depenseId ? -1 : 1)) };
}

// ───────────────────────────── Le calcul ─────────────────────────────

/**
 * Calcule les périodes (temps 2A) AVEC les budgets et les dépenses (temps 2B-1). Fonction PURE : mêmes faits, mêmes options, même
 * résultat, quel que soit l'ordre des faits. `options.budgetsReserves` est refusé : les dotations viennent des budgets.
 */
export function calculerBilansAvecBudgets(faits: FaitsMoteur, faitsBudgets: FaitsBudgets, options: OptionsCalcul): ResultatBudgets {
  if (options.budgetsReserves !== undefined) {
    throw new ErreurMoteur('Les budgets sont fournis : « budgetsReserves » ne peut pas l\'être aussi (les dotations viennent des budgets).');
  }
  const budgets = lireBudgets(faitsBudgets);
  const tickets = lireTickets(faitsBudgets);
  const depenses = lireDepenses(faitsBudgets, tickets);
  const confirmations = lireConfirmations(faitsBudgets);
  const distinctes = new Set(faitsBudgets.depensesDistinctes ?? []);
  const deplacements = lireDeplacements(faitsBudgets, budgets, faits.regles);
  const especes = lireEspeces(faitsBudgets);
  const deplacementsDistincts = new Set(faitsBudgets.deplacementsDistincts ?? []);

  // Les parts rattachées à une échéance de charge DEVIENNENT le paiement de cette échéance (R5.9.3) : un versement, compté une fois.
  const derives: Versement[] = [];
  const existants = new Set((faits.versements ?? []).map((v) => v.id));
  for (const depense of depenses) {
    if (depense.supprimee) {
      continue;
    }
    for (const part of depense.parts) {
      if (part.echeanceCle === null) {
        continue;
      }
      const cle = lireCleEcheance(part.echeanceCle);
      const regle = cle === null ? undefined : faits.regles.find((r) => r.id === cle.regleId);
      if (regle === undefined || (regle.nature !== 'charge' && regle.nature !== 'credit')) {
        throw new ErreurMoteur(`La part ${part.reference} ne peut payer que l'échéance d'une charge ou d'un crédit (« ${part.echeanceCle} » n'en est pas une).`);
      }
      const id = `depense:${part.reference}`;
      if (existants.has(id)) {
        throw new ErreurMoteur(`Le versement ${id} existe déjà : la part ${part.reference} n'a pas été rattachée.`);
      }
      derives.push({ id, echeanceCle: part.echeanceCle, dateReelle: depense.dateComptee, montant: part.montant, nature: regle.nature, libelle: depense.libelle });
    }
  }
  // Un déplacement « reste libre → épargne » EST un versement d'épargne du temps 2A (R6, R6.3) : même logique, aucun doublon de code.
  // Rattaché à un versement prévu, il le RÉALISE (le reste libre ne baisse pas deux fois, S-48, S-49) ; sinon il est « non prévu »
  // (S-43) et, s'il ressemble à un versement prévu resté libre, il est proposé au rapprochement (K15), jamais rattaché seul.
  const versementsDeplacements: Versement[] = [];
  for (const d of deplacements) {
    if (d.annule || d.de.genre !== 'reste-libre' || d.vers.genre !== 'epargne') {
      continue;
    }
    const id = `${PREFIXE_VERSEMENT_DEPLACEMENT}${d.id}`;
    if (existants.has(id)) {
      throw new ErreurMoteur(`Le versement ${id} existe déjà : le déplacement ${d.id} n'a pas pu devenir un versement d'épargne.`);
    }
    versementsDeplacements.push({
      id,
      echeanceCle: d.echeanceCle,
      dateReelle: d.date,
      montant: d.montant,
      nature: 'epargne',
      libelle: d.libelle ?? 'Déplacement vers l\'épargne',
    });
  }
  const distinctsDeplacements = [...deplacementsDistincts].map((id) => `${PREFIXE_VERSEMENT_DEPLACEMENT}${id}`);
  const faitsCalcul: FaitsMoteur =
    derives.length === 0 && versementsDeplacements.length === 0 && distinctsDeplacements.length === 0
      ? faits
      : {
          ...faits,
          versements: [...(faits.versements ?? []), ...derives, ...versementsDeplacements],
          ...(distinctsDeplacements.length === 0 ? {} : { elementsDistincts: [...(faits.elementsDistincts ?? []), ...distinctsDeplacements] }),
        };

  const saisies: SaisieDepense[] = [];
  const dateDesSaisies = new Map<string, boolean>();
  for (const depense of depenses) {
    if (depense.supprimee) {
      continue;
    }
    for (const part of depense.parts) {
      if (part.echeanceCle === null) {
        saisies.push({ reference: part.reference, libelle: depense.libelle, date: depense.dateComptee, montant: part.montant, categorie: part.categorie });
        dateDesSaisies.set(part.reference, depense.compterDansLaPremierePeriode);
      }
    }
  }

  const dotationsParDebut = new Map<string, Centimes>();
  const garde: { modele?: Modele; rapprochementsDepenses: ResultatBudgets['rapprochementsDepenses']; premierePeriodeSansPaieRecue: boolean } = {
    rapprochementsDepenses: [],
    premierePeriodeSansPaieRecue: false,
  };
  const extension: ExtensionCalcul = {
    saisiesDepenses: saisies.map((s) =>
      dateDesSaisies.get(s.reference) === true ? { ...s, dansLaPremierePeriode: true } : s,
    ),
    controler: (contexte) => {
      const construit = construireModele(contexte, budgets, depenses, confirmations, deplacements, dotationsParDebut);
      garde.modele = construit;
      garde.rapprochementsDepenses = [...contexte.rapprochementsDepenses];
      garde.premierePeriodeSansPaieRecue = contexte.premierePeriodeSansPaieRecue;
      return {
        surResteLibre: construit.periodes.map((p) => p.surResteLibre),
      };
    },
  };
  const resultat = calculerBilansAvecExtension(
    faitsCalcul,
    { ...options, budgetsReserves: (periode) => dotationsParDebut.get(periode.debut) ?? 0 },
    extension,
  );

  const periodes: BilanPeriodeBudgets[] = resultat.periodes.map((bilan, index) => {
    const m = garde.modele?.periodes[index];
    if (m === undefined) {
      throw new ErreurMoteur('Le modèle des budgets est incomplet : une période n\'a pas été calculée.');
    }
    const d = m.deplacements;
    const apports = d.apportsVersResteLibre + d.apportsVersBudgets;
    const gaucheTotal = bilan.revenus + m.cumulesEntrants + apports;
    const droiteTotal =
      bilan.charges + bilan.epargnePrevue + m.depensesDansLesBudgets + m.depensesHorsBudget + m.budgetsRestants + d.budgetsVersEpargne + (bilan.resteLibre ?? 0);
    const equation = bilan.resteLibre === null ? null : { gauche: gaucheTotal, droite: droiteTotal, juste: gaucheTotal === droiteTotal };
    // M7 : un déplacement hors du reste libre au-delà de son montant est permis ; le reste libre devient négatif, exact, et un simple
    // avertissement le dit. Jamais de K17 pour le reste libre : c'est le résultat de la période entière, pas une réserve qui se vide.
    const resteLibre = bilan.resteLibre;
    const resteLibreNonConfirme = resteLibre === null ? null : Math.min(d.nonConfirmePorteParLeResteLibre, Math.max(0, resteLibre));
    const deplacementsPeriode: DeplacementsPeriode = {
      liste: d.liste,
      apportsEpargne: apports,
      versementsEpargneDepuisResteLibre: d.resteLibreVersEpargne,
      versementsEpargneDepuisBudgets: d.budgetsVersEpargne,
      nonConfirmePorteParLeResteLibre: d.nonConfirmePorteParLeResteLibre,
      resteLibreNonConfirme,
      resteLibreReellementDisponible: resteLibre === null || resteLibreNonConfirme === null ? null : resteLibre - resteLibreNonConfirme,
      epargneNonConfirmeeEntree: d.epargneNonConfirmeeEntree,
      epargneNonConfirmee: d.epargneNonConfirmee,
      avertissementResteLibre:
        resteLibre !== null && resteLibre < 0 && d.sortantsDuResteLibre.length > 0
          ? { deplacementIds: [...d.sortantsDuResteLibre].sort(), depassement: Math.min(-resteLibre, d.resteLibreVersBudgets + d.resteLibreVersEpargneNonRattache) }
          : null,
      natures: NATURES_DES_DEPLACEMENTS,
    };
    const budgetsPeriode: BudgetsPeriode = {
      lignes: m.lignes,
      depenses: m.depenses,
      cumulesEntrants: m.cumulesEntrants,
      depensesDansLesBudgets: m.depensesDansLesBudgets,
      depensesHorsBudget: m.depensesHorsBudget,
      depassements: m.depassements,
      depensesNonAttribuees: m.depensesNonAttribuees,
      budgetsRestants: m.budgetsRestants,
      etatDepenses: m.etatDepenses,
      confirmeJusquau: m.confirmeJusquau,
      equation,
      natures: NATURES_DES_MONTANTS,
      deplacements: deplacementsPeriode,
      remboursements: {
        liste: [],
        rendusAuxBudgets: 0,
        deduitsDesDepensesHorsBudget: 0,
        deduitsDesDepensesNonAttribuees: 0,
        deduitsDesCharges: 0,
        depensesNegativesHorsBudget: 0,
        total: 0,
        horsBudgetTotal: 0,
        chargesNettes: bilan.charges,
        signalements: [],
        natures: NATURES_DES_REMBOURSEMENTS,
      },
    };
    // K15 : le même contrôle que K13, vu depuis le déplacement (aucun doublon de code, mêmes seuils provisoires).
    const incoherences = bilan.incoherences.map((k): Incoherence => {
      const reference = k.code === 'K13' ? k.donnees['reference'] : undefined;
      if (typeof reference !== 'string' || !reference.startsWith(PREFIXE_VERSEMENT_DEPLACEMENT)) {
        return k;
      }
      const deplacementId = reference.slice(PREFIXE_VERSEMENT_DEPLACEMENT.length);
      const trouve = deplacements.find((x) => x.id === deplacementId);
      return {
        code: 'K15',
        message: `Le déplacement de ${libelleEuros(trouve?.montant ?? 0)} vers l'épargne du ${libelleDate(trouve?.date ?? bilan.periode.debut)} ressemble à un versement d'épargne prévu : le même argent risque d'être compté deux fois. Rattachez-le à ce versement, ou confirmez qu'il est distinct.`,
        donnees: { deplacementId, candidats: k.donnees['candidats'] ?? null },
      };
    });
    // Les avertissements du temps 2A qui parlent du versement d'un déplacement parlent du déplacement (jamais d'un identifiant interne).
    const avertissements = bilan.avertissements.map((a) => {
      const reference = a.donnees['reference'];
      if (typeof reference !== 'string' || !reference.startsWith(PREFIXE_VERSEMENT_DEPLACEMENT)) {
        return a;
      }
      return {
        ...a,
        message: a.message.replace('une date réelle déjà saisie', 'la date d\'un déplacement déjà saisi'),
        donnees: { ...a.donnees, reference: reference.slice(PREFIXE_VERSEMENT_DEPLACEMENT.length) },
      };
    });
    return {
      ...bilan,
      incoherences,
      avertissements,
      periodeProvisoire: index === 0 && garde.premierePeriodeSansPaieRecue,
      budgets: budgetsPeriode,
    };
  });

  // Aucune période (de paie à paie avant la première paie) : toutes les dépenses sont « avant le début du suivi ».
  const horsPeriodes: DepenseHorsPeriodes[] =
    garde.modele !== undefined
      ? garde.modele.horsPeriodes
      : depenses
          .filter((d) => !d.supprimee && d.parts.some((p) => p.echeanceCle === null))
          .map((d) => {
            const aPlacer = d.parts.filter((p) => p.echeanceCle === null);
            return {
              depenseId: d.id,
              libelle: d.libelle,
              date: d.date,
              montant: somme(aPlacer),
              parts: aPlacer.map((p) => ({ reference: p.reference, categorie: p.categorie, montant: p.montant })),
              motif: 'avant-le-debut-du-suivi' as const,
              rattachable: true,
            };
          });
  const { propositions, achoisir } = chercherTickets(faitsBudgets, tickets, depenses);
  // K18 : UNE entrée par charge sans catégorie, avec les périodes qu'elle rend « à vérifier » (un seul geste la lève partout).
  const parCharge = new Map<string, ChargeSansCategorie>();
  for (const bilan of periodes) {
    for (const k of bilan.incoherences) {
      const regleId = k.code === 'K18' ? k.donnees['regleId'] : undefined;
      if (typeof regleId === 'string') {
        const existante = parCharge.get(regleId);
        if (existante === undefined) {
          parCharge.set(regleId, { regleId, libelle: faits.regles.find((r) => r.id === regleId)?.libelle ?? regleId, periodes: [bilan.periode.debut] });
        } else {
          existante.periodes.push(bilan.periode.debut);
        }
      }
    }
  }
  // Les déplacements : listés à part quand aucune période ne les contient ; K15 : proposés, jamais rattachés seuls.
  const hors = garde.modele?.deplacementsHorsPeriodes ?? deplacements.filter((x) => !x.annule).map((x) => ({
    id: x.id,
    date: x.date,
    montant: x.montant,
    de: x.de,
    vers: x.vers,
    motif: 'avant-le-debut-du-suivi' as const,
  }));
  const dejaDit = new Set(hors.map((x) => `${PREFIXE_VERSEMENT_DEPLACEMENT}${x.id}`));
  const estDeplacement = (identifiant: string | undefined): boolean => identifiant !== undefined && identifiant.startsWith(PREFIXE_VERSEMENT_DEPLACEMENT);
  const rapprochementsDeplacements: RapprochementDeplacement[] = resultat.rapprochements
    .filter((r: Rapprochement) => estDeplacement(r.reference))
    .map((r) => ({ deplacementId: r.reference.slice(PREFIXE_VERSEMENT_DEPLACEMENT.length), candidats: r.candidats, suggestion: r.suggestion }));
  const anomalies: Anomalie[] = [];
  for (const a of resultat.anomalies) {
    if (!estDeplacement(a.versementId)) {
      anomalies.push(a);
    } else if (a.code === 'saisie-a-rapprocher') {
      const id = (a.versementId ?? '').slice(PREFIXE_VERSEMENT_DEPLACEMENT.length);
      anomalies.push({ ...a, message: `Le déplacement ${id} vers l'épargne ne réalise aucun versement prévu, alors qu'un versement prévu lui ressemble : à rattacher, ou à confirmer comme distinct.` });
    } else if (a.code !== 'versement-hors-periodes' || !dejaDit.has(a.versementId ?? '')) {
      anomalies.push({ ...a, message: a.message.replaceAll(PREFIXE_VERSEMENT_DEPLACEMENT, 'déplacement ') });
    }
  }
  return {
    ...resultat,
    rapprochements: resultat.rapprochements.filter((r) => !estDeplacement(r.reference)),
    versementsHorsPeriodes: resultat.versementsHorsPeriodes.filter((v) => !estDeplacement(v.id)),
    anomalies,
    periodes,
    chargesSansCategorie: [...parCharge.values()].sort((a, b) => (a.regleId < b.regleId ? -1 : a.regleId > b.regleId ? 1 : 0)),
    rapprochementsDepenses: garde.rapprochementsDepenses,
    depensesHorsPeriodes: horsPeriodes,
    totalDepensesHorsPeriodes: horsPeriodes.reduce((total, d) => total + d.montant, 0),
    doublons: chercherDoublons(depenses, distinctes),
    propositionsTickets: propositions,
    ticketsAChoisir: achoisir,
    deplacementsHorsPeriodes: hors,
    deplacementsAnnules: deplacements.filter((x) => x.annule).map((x) => ({ id: x.id, date: x.date, montant: x.montant })),
    rapprochementsDeplacements,
    especesRetirees: especes,
    coutsNets: [],
    coutsNetsCharges: [],
    remboursementsHorsPeriodes: [],
    credits: [],
    signalementsDesBons: [],
  };
}

// ───────────────────────────── Les choix de l'utilisateur ─────────────────────────────

/**
 * Applique les choix de l'utilisateur et rend de NOUVEAUX faits (les faits reçus ne sont jamais modifiés) :
 *  - une part de dépense qui paie une échéance (`echeanceCle`), ou est confirmée distincte (`null`, jamais redemandée) ;
 *  - « c'est un doublon » (la dépense va à la corbeille, récupérable) ou « c'est distinct » (jamais redemandé) ;
 *  - compter (ou ne plus compter) une dépense datée avant le début du suivi dans la première période : un choix, jamais automatique.
 * Rien n'est vérifié ici : le calcul suivant le fera. Une dépense garde toujours sa vraie date.
 */
export function appliquerChoixDepenses(
  faits: FaitsMoteur,
  faitsBudgets: FaitsBudgets,
  choix: readonly ChoixDepense[],
): { faits: FaitsMoteur; budgets: FaitsBudgets } {
  const depenses: Depense[] = (faitsBudgets.depenses ?? []).map((d) => ({ ...d, parts: d.parts.map((p) => ({ ...p })) }));
  const distinctsDepenses = new Set(faitsBudgets.depensesDistinctes ?? []);
  const distinctsParts = new Set(faits.elementsDistincts ?? []);
  for (const element of choix) {
    if (element.genre === 'part') {
      const trouvee = depenses.flatMap((d) => d.parts.map((p, i) => ({ d, p, ref: p.id ?? (d.parts.length === 1 ? d.id : `${d.id}#${i + 1}`) }))).find((x) => x.ref === element.reference);
      if (trouvee === undefined) {
        throw new ErreurMoteur(`La part ${element.reference} n'existe pas : rien n'a été rattaché.`);
      }
      if (element.echeanceCle === null) {
        trouvee.p.echeanceCle = null;
        distinctsParts.add(element.reference);
      } else {
        trouvee.p.echeanceCle = element.echeanceCle;
        distinctsParts.delete(element.reference);
      }
    } else if (element.genre === 'doublon') {
      const position = depenses.findIndex((d) => d.id === element.depenseId);
      const depense = depenses[position];
      if (depense === undefined) {
        throw new ErreurMoteur(`La dépense ${element.depenseId} n'existe pas.`);
      }
      if (element.reponse === 'distincte') {
        distinctsDepenses.add(element.depenseId);
      } else {
        depenses[position] = { ...depense, supprimee: true, ...(element.le === undefined ? {} : { modifieeLe: element.le }) };
      }
    } else {
      const position = depenses.findIndex((d) => d.id === element.depenseId);
      const depense = depenses[position];
      if (depense === undefined) {
        throw new ErreurMoteur(`La dépense ${element.depenseId} n'existe pas.`);
      }
      depenses[position] = { ...depense, compterDansLaPremierePeriode: element.compter };
    }
  }
  return {
    faits: { ...faits, elementsDistincts: [...distinctsParts].sort() },
    budgets: { ...faitsBudgets, depenses, depensesDistinctes: [...distinctsDepenses].sort() },
  };
}

/**
 * Applique les choix de l'utilisateur sur ses déplacements et rend de NOUVEAUX faits (les faits reçus ne sont jamais modifiés) :
 *  - rattacher un déplacement « reste libre → épargne » à un versement d'épargne prévu (il le RÉALISE), ou confirmer qu'il est distinct
 *    (`echeanceCle: null`, jamais redemandé) ;
 *  - « je garde ce déplacement » (M5) : il n'est plus signalé tant que sa couverture ne change pas, aucun chiffre ne change ;
 *  - ANNULER un déplacement (ou le récupérer) : tout redevient exactement comme avant lui, ce n'est pas un déplacement en sens inverse.
 * Rien n'est vérifié ici : le calcul suivant le fera.
 */
export function appliquerChoixDeplacements(
  faits: FaitsMoteur,
  faitsBudgets: FaitsBudgets,
  choix: readonly ChoixDeplacement[],
): { faits: FaitsMoteur; budgets: FaitsBudgets } {
  const deplacements: Deplacement[] = (faitsBudgets.deplacements ?? []).map((d) => ({ ...d }));
  const distincts = new Set(faitsBudgets.deplacementsDistincts ?? []);
  for (const element of choix) {
    const position = deplacements.findIndex((d) => d.id === element.deplacementId);
    const deplacement = deplacements[position];
    if (deplacement === undefined) {
      throw new ErreurMoteur(`Le déplacement ${element.deplacementId} n'existe pas : rien n'a été changé.`);
    }
    if (element.genre === 'rattacher') {
      if (element.echeanceCle === null) {
        distincts.add(element.deplacementId);
        deplacements[position] = { ...deplacement, echeanceCle: null };
      } else {
        distincts.delete(element.deplacementId);
        deplacements[position] = { ...deplacement, echeanceCle: element.echeanceCle };
      }
    } else if (element.genre === 'garder') {
      deplacements[position] = { ...deplacement, gardeCouvertA: element.couvertA };
    } else {
      deplacements[position] = { ...deplacement, annule: element.annule };
    }
  }
  return { faits, budgets: { ...faitsBudgets, deplacements, deplacementsDistincts: [...distincts].sort() } };
}

/**
 * Ce que change un changement de budgets à partir d'une date d'effet (point de modèle 2) : la date d'effet doit être le début d'une
 * période (sinon refusée, jamais décalée). Rend, période par période, l'ancien et le nouveau reste libre, et dit si les périodes
 * terminées avant la date d'effet sont restées EXACTEMENT les mêmes, au centime.
 */
export function comparerBudgets(
  faits: FaitsMoteur,
  avant: FaitsBudgets,
  apres: FaitsBudgets,
  options: OptionsCalcul,
  dateEffet: DateCivile,
): ChangementDeBudgets {
  lireDateFait(dateEffet, 'Date d\'effet');
  const ancien = calculerBilansAvecBudgets(faits, avant, options);
  const nouveau = calculerBilansAvecBudgets(faits, apres, options);
  const debuts = nouveau.periodes.map((b) => b.periode.debut);
  if (!debuts.includes(dateEffet)) {
    throw new ErreurMoteur(messageDateEffet(dateEffet, 'Changement de budgets', debuts));
  }
  const changements = [];
  let anterieuresInchangees = true;
  for (const [i, bilanNouveau] of nouveau.periodes.entries()) {
    const bilanAncien = ancien.periodes[i];
    const identique = JSON.stringify(bilanAncien) === JSON.stringify(bilanNouveau);
    if (comparerDates(bilanNouveau.periode.fin, dateEffet) <= 0 && !identique) {
      anterieuresInchangees = false;
    }
    if (!identique) {
      const a = bilanAncien?.resteLibre ?? null;
      const n = bilanNouveau.resteLibre;
      changements.push({ debut: bilanNouveau.periode.debut, ancienResteLibre: a, nouveauResteLibre: n, difference: a === null || n === null ? null : n - a });
    }
  }
  return { dateEffet, periodesAnterieuresInchangees: anterieuresInchangees, changements };
}

/** Pour les contrôles : les incohérences d'un type donné dans une période. */
export function incoherencesDe(bilan: { incoherences: readonly Incoherence[] }, code: Incoherence['code']): Incoherence[] {
  return bilan.incoherences.filter((i) => i.code === code);
}
