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

import type { AttributionsRemboursement, OrigineSomme } from './budgets-types.ts';
import { calculerBilansAvecExtension, type ContexteExtension, type ExtensionCalcul, type SaisieDepense } from './calcul.ts';
import { ajouterJours, comparerDates, estDateValide, libelleDate, type DateCivile } from './dates.ts';
import { fusionnerMorceaux, libelleEuros, ordreQuiCouvreLeMieux, prelever, sommeMorceaux, type EtatDeBudget, type Morceau } from './deplacements.ts';
import { lireCleEcheance } from './echeances.ts';
import { ajouterProjectionsProvisions, planifierProvisions, type PlanProvisions } from './provisions-integration.ts';
import { RegistreOriginesEpargne } from './epargne-origines.ts';
import type { VersementOrigineEpargne } from './epargne-types.ts';
import type { PontOriginesReport } from './pont-report.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { indexPeriodeContenant } from './periodes.ts';
import { repartirAuPlusGrandReste } from './remboursements.ts';
import {
  NATURES_DES_MONTANTS,
  type BilanPeriodeBudgets,
  type BudgetsPeriode,
  type ChangementDeBudgets,
  NATURES_DES_DEPLACEMENTS,
  NATURES_DES_REMBOURSEMENTS,
  type ChoixDeplacement,
  type ChoixDepense,
  type CoutNetCharge,
  type CoutNetDepense,
  type CreditDeBon,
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
  type CouvertureParEpargne,
  type DemandeCouvertureEpargne,
  type DepenseHorsPeriodes,
  type DepensePeriode,
  type EtatDepenses,
  type FaitsBudgets,
  type GroupeDoublons,
  type ImputationDepense,
  type MontantsBudget,
  type OrigineBon,
  type PartRemboursee,
  type PropositionTicket,
  type RemboursementCompte,
  type RemboursementDeCout,
  type RemboursementHorsPeriodes,
  type RemboursementsPeriode,
  type ResultatBudgets,
  type SignalementBon,
  type TicketACommenter,
  type TicketRetrouve,
} from './budgets-types.ts';
import type { Anomalie, Avertissement, Centimes, FaitsMoteur, Incoherence, OptionsCalcul, Periode, Rapprochement, Versement } from './types.ts';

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
  /** Ce que des bons ou des avoirs ont payé de cette dépense (temps 2B-3). */
  bons: { bonId: string; montant: Centimes }[];
  totalBons: Centimes;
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

const CLES_BUDGETS = [
  'budgets',
  'liensProvisions',
  'cumulsInitiauxProvisions',
  'depenses',
  'tickets',
  'confirmations',
  'depensesDistinctes',
  'deplacements',
  'especesRetirees',
  'deplacementsDistincts',
  'remboursements',
  'bons',
];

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

function lireParts(
  parts: readonly { id?: string; categorie: string | null; montant: Centimes; echeanceCle?: string | null }[],
  depenseId: string,
  autoriserAucunePart = false,
): PartLue[] {
  // Une dépense payée ENTIÈREMENT par un bon ou un avoir n'a aucune part : aucun argent n'est sorti (R9.8, M13).
  if (parts.length === 0 && !autoriserAucunePart) {
    throw new ErreurMoteur(`La dépense ${depenseId} n'a aucune part.`);
  }
  return parts.map((part, i) => {
    verifierCentimes(part.montant, `Part de la dépense ${depenseId}`);
    if (part.montant <= 0) {
      throw new ErreurMoteur(`Une part de la dépense ${depenseId} n'est pas positive : un remboursement est un fait à part, jamais une part négative.`);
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
    const bonsDeLaDepense = lirePaiementsParBon(depense.paiementsParBon, id, depense.montant);
    let parts = lireParts(depense.parts, id, bonsDeLaDepense.length > 0);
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
      bons: bonsDeLaDepense,
      totalBons: bonsDeLaDepense.reduce((total, b) => total + b.montant, 0),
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

/** @internal Même lecture des dépenses/tickets que le moteur de budgets, sans calculer de période ni de dotation. */
export function lireDepensesPourCoutsAnnuels(faits: FaitsBudgets) {
  const tickets = lireTickets(faits);
  const depenses = lireDepenses(faits, tickets);
  verifierPaiementsParBon(depenses, lireBons(faits));
  return { depenses, tickets };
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

// ───────────────────────────── Temps 2B-3 : lecture des bons, des avoirs et des remboursements ─────────────────────────────

/** Ce que des bons ou des avoirs ont payé d'UNE dépense. Le total du ticket (`montant`) est alors obligatoire : sans lui, rien à comparer. */
function lirePaiementsParBon(
  paiements: readonly { bonId: string; montant: Centimes }[] | undefined,
  depenseId: string,
  total: Centimes | undefined,
): { bonId: string; montant: Centimes }[] {
  if (paiements === undefined || paiements.length === 0) {
    return [];
  }
  if (total === undefined) {
    throw new ErreurMoteur(`La dépense ${depenseId} est payée en partie par un bon ou un avoir : le total du ticket (« montant ») est obligatoire pour savoir ce qui a été payé en argent.`);
  }
  const vus = new Set<string>();
  return paiements.map((p) => {
    const bonId = lireChaine(p.bonId, `Bon utilisé pour la dépense ${depenseId}`);
    if (vus.has(bonId)) {
      throw new ErreurMoteur(`Le bon ${bonId} est utilisé deux fois pour la même dépense ${depenseId} : additionnez les montants.`);
    }
    vus.add(bonId);
    verifierCentimes(p.montant, `Montant payé par le bon ${bonId} (dépense ${depenseId})`);
    if (p.montant <= 0) {
      throw new ErreurMoteur(`Le montant payé par le bon ${bonId} (dépense ${depenseId}) n'est pas positif.`);
    }
    return { bonId, montant: p.montant };
  });
}

interface BonLu {
  id: string;
  libelle: string;
  origine: OrigineBon;
  montant: Centimes;
  date: DateCivile;
  depenseAchatId: string | null;
  supprime: boolean;
}

const ORIGINES_DE_BONS: readonly OrigineBon[] = ['achete', 'cadeau', 'avoir-de-retour'];

function lireBons(faits: FaitsBudgets): BonLu[] {
  const vus = new Set<string>();
  const resultat: BonLu[] = [];
  for (const bon of faits.bons ?? []) {
    const id = lireChaine(bon.id, 'Identifiant de bon');
    if (vus.has(id)) {
      throw new ErreurMoteur(`Le bon ${id} est présent deux fois (un bon ne compte qu'une fois).`);
    }
    vus.add(id);
    verifierCentimes(bon.montant, `Montant du bon ${id}`);
    if (bon.montant <= 0) {
      throw new ErreurMoteur(`Le montant du bon ${id} n'est pas positif.`);
    }
    if (!ORIGINES_DE_BONS.includes(bon.origine)) {
      throw new ErreurMoteur(`L'origine du bon ${id} est inconnue : « acheté », « cadeau » ou « avoir de retour » est attendu.`);
    }
    resultat.push({
      id,
      libelle: bon.libelle,
      origine: bon.origine,
      montant: bon.montant,
      date: lireDateFait(bon.date, `Date du bon ${id}`),
      depenseAchatId: bon.depenseAchatId === undefined || bon.depenseAchatId === null ? null : bon.depenseAchatId,
      supprime: bon.supprime === true,
    });
  }
  return resultat.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Un bon utilisé doit exister et ne pas être dans la corbeille : sinon le calcul le dit, il n'invente jamais un usage. */
function verifierPaiementsParBon(depenses: readonly DepenseLue[], bons: readonly BonLu[]): void {
  for (const depense of depenses) {
    if (depense.supprimee) {
      continue;
    }
    for (const paiement of depense.bons) {
      const bon = bons.find((b) => b.id === paiement.bonId);
      if (bon === undefined) {
        throw new ErreurMoteur(`La dépense ${depense.id} est payée en partie par le bon ${paiement.bonId}, qui n'existe pas.`);
      }
      if (bon.supprime) {
        throw new ErreurMoteur(`La dépense ${depense.id} est payée en partie par le bon ${paiement.bonId}, qui est dans la corbeille : récupérez le bon ou corrigez la dépense.`);
      }
    }
  }
}

interface RemboursementLu {
  id: string;
  date: DateCivile;
  montant: Centimes;
  libelle: string | null;
  depenseIds: string[];
  partReference: string | null;
  echeanceCle: string | null;
  supprime: boolean;
  modifieeLe: string | null;
  datePrecedente: DateCivile | null;
}

function lireRemboursements(faits: FaitsBudgets, depenses: readonly DepenseLue[]): RemboursementLu[] {
  const vus = new Set<string>();
  const resultat: RemboursementLu[] = [];
  for (const r of faits.remboursements ?? []) {
    const id = lireChaine(r.id, 'Identifiant de remboursement');
    if (vus.has(id)) {
      throw new ErreurMoteur(`Le remboursement ${id} est présent deux fois (un remboursement ne compte qu'une fois).`);
    }
    vus.add(id);
    const date = lireDateFait(r.date, `Date du remboursement ${id}`);
    verifierCentimes(r.montant, `Montant du remboursement ${id}`);
    if (r.montant <= 0) {
      throw new ErreurMoteur(`Le montant du remboursement ${id} n'est pas positif : un remboursement est toujours un montant positif, c'est le fait « remboursement » qui donne le sens.`);
    }
    const depenseIds = (r.depenseIds ?? []).map((x) => lireChaine(x, `Dépense liée au remboursement ${id}`));
    if (new Set(depenseIds).size !== depenseIds.length) {
      throw new ErreurMoteur(`Le remboursement ${id} est lié deux fois à la même dépense.`);
    }
    const echeanceCle = r.echeanceCle === undefined || r.echeanceCle === null ? null : lireChaine(r.echeanceCle, `Charge liée au remboursement ${id}`);
    if (echeanceCle !== null && depenseIds.length > 0) {
      throw new ErreurMoteur(`Le remboursement ${id} est lié à une dépense ET à une charge : il ne corrige qu'une seule chose.`);
    }
    const partReference = r.partReference === undefined || r.partReference === null ? null : lireChaine(r.partReference, `Part liée au remboursement ${id}`);
    if (partReference !== null) {
      if (depenseIds.length !== 1) {
        throw new ErreurMoteur(`Le remboursement ${id} désigne une part (« pour cette part ») : il doit être lié à une seule dépense.`);
      }
      const depense = depenses.find((d) => d.id === depenseIds[0]);
      if (depense !== undefined && !depense.supprimee && !depense.parts.some((p) => p.reference === partReference)) {
        throw new ErreurMoteur(`Le remboursement ${id} désigne la part ${partReference}, qui n'existe pas dans la dépense ${depense.id}.`);
      }
    }
    resultat.push({
      id,
      date,
      montant: r.montant,
      libelle: r.libelle === undefined ? null : r.libelle,
      depenseIds,
      partReference,
      echeanceCle,
      supprime: r.supprime === true,
      modifieeLe: r.modifieeLe === undefined || r.modifieeLe === null ? null : lireInstant(r.modifieeLe, `Modification du remboursement ${id}`),
      datePrecedente: r.datePrecedente === undefined || r.datePrecedente === null ? null : lireDateFait(r.datePrecedente, `Date précédente du remboursement ${id}`),
    });
  }
  return resultat.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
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
  /** V1.93 : couverture par l'épargne (correction comptable interne), JAMAIS une opération saisie : absente de la liste présentée, des apports et des hors-périodes. */
  couverture?: { budgetId: string; paiementMouvementId: string };
}

const PREFIXE_VERSEMENT_DEPLACEMENT = 'deplacement:';

function lireExtremite(valeur: unknown, contexte: string, budgets: readonly BudgetLu[], verifierBudget: boolean): ExtremiteDeplacement {
  const genre = typeof valeur === 'object' && valeur !== null ? (valeur as { genre?: unknown }).genre : undefined;
  if (genre === 'reste-libre') return { genre };
  if (genre === 'epargne') {
    const compteId=(valeur as { compteId?: unknown }).compteId;
    return compteId===undefined?{genre}:{genre,compteId:lireChaine(compteId, `${contexte} (compte d'épargne)`)};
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
    const interneValide=de.genre==='epargne'&&vers.genre==='epargne'&&de.compteId!==undefined&&vers.compteId!==undefined&&de.compteId!==vers.compteId;
    if (!interneValide && de.genre === vers.genre && (de.genre !== 'budget' || (vers.genre === 'budget' && de.budgetId === vers.budgetId))) {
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

/** V1.93 : les couvertures par l'épargne demandées par E1 rejoignent les faits du jour, au même rang qu'avant (ordre des identifiants), mais restent des couvertures. */
function fusionnerCouvertures(saisis: DeplacementLu[], couvertures: readonly DemandeCouvertureEpargne[], budgets: readonly BudgetLu[]): DeplacementLu[] {
  if (couvertures.length === 0) return saisis;
  const vus = new Set(saisis.map((d) => d.id));
  const ajoutes: DeplacementLu[] = [];
  for (const c of couvertures) {
    const id = lireChaine(c.id, 'Identifiant de couverture');
    if (vus.has(id)) throw new ErreurMoteur(`La couverture ${id} existe déjà : un identifiant ne sert qu'une fois.`);
    vus.add(id);
    const date = lireDateFait(c.date, `Date de la couverture ${id}`);
    verifierCentimes(c.montant, `Montant de la couverture ${id}`);
    if (c.montant <= 0) throw new ErreurMoteur(`Le montant de la couverture ${id} n'est pas positif.`);
    const budgetId = lireChaine(c.budgetId, `Provision de la couverture ${id}`);
    if (!budgets.some((b) => b.id === budgetId)) throw new ErreurMoteur(`La couverture ${id} désigne le budget ${budgetId}, qui n'existe pas.`);
    ajoutes.push({ id, date, montant: c.montant, de: { genre: 'epargne', compteId: lireChaine(c.compteId, `Livret de la couverture ${id}`) }, vers: { genre: 'reste-libre' },
      libelle: null, echeanceCle: null, annule: false, gardeCouvertA: null, couverture: { budgetId, paiementMouvementId: lireChaine(c.paiementMouvementId, `Paiement de la couverture ${id}`) } });
  }
  return [...saisis, ...ajoutes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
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
  /** Ce que les dépenses (et le règlement d'un dépassement) ont consommé, par période d'origine : sert à rendre un remboursement dans l'ordre INVERSE (M10). */
  consomme: Map<number, Centimes>;
  /** Dans le calcul avec report, priorité au moment de la consommation,
   * distincte du statut final recalculé. Une confirmation tardive peut
   * changer le second, pas le premier (R-C9/M10). Aucun stockage persistant. */
  consommeNonConfirme?: Map<number, Centimes>;
  /** Ce que les remboursements de la période ont rendu à ce budget (le dépassement payé par le reste libre d'abord). */
  remboursements: Centimes;
  /** V1.93 : les couvertures par l'épargne de ce budget dans la période (le dépassement qu'elles couvrent n'est pas à la charge du reste libre). */
  couvertures: CouvertureParEpargne[];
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
  /** V1.93 : couvertures par l'épargne (jamais des apports). */
  couvertures: CouvertureParEpargne[];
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
  /** Les remboursements reçus dans la période (les charges nettes sont complétées avec le bilan). */
  remboursements: RemboursementsPeriode;
}

interface Modele {
  periodes: ModelePeriode[];
  horsPeriodes: DepenseHorsPeriodes[];
  deplacementsHorsPeriodes: DeplacementHorsPeriodes[];
  remboursementsHorsPeriodes: RemboursementHorsPeriodes[];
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

/**
 * Une confirmation tombe si une dépense OU un remboursement a été ajouté, modifié ou supprimé après elle dans sa couverture, ou en est sorti
 * (R11.10, R12.8, M11). Un remboursement supprimé compte aussi : sa suppression change la couverture.
 */
function confirmationValide(confirmation: ConfirmationDepenses, depenses: readonly DepenseLue[], remboursements: readonly RemboursementLu[]): boolean {
  const dansLaCouverture = (date: DateCivile): boolean => comparerDates(date, confirmation.periodeDebut) >= 0 && comparerDates(date, confirmation.jusquau) <= 0;
  return (
    !depenses.some(
      (d) =>
        d.modifieeLe !== null &&
        d.modifieeLe > confirmation.faiteLe &&
        (dansLaCouverture(d.date) || dansLaCouverture(d.dateComptee) || (d.datePrecedente !== null && dansLaCouverture(d.datePrecedente))),
    ) &&
    !remboursements.some(
      (r) =>
        r.modifieeLe !== null &&
        r.modifieeLe > confirmation.faiteLe &&
        (dansLaCouverture(r.date) || (r.datePrecedente !== null && dansLaCouverture(r.datePrecedente))),
    )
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

/** Ce qu'un remboursement rend à un budget, ce jour-là (après les dépenses et les déplacements du jour). */
interface Restitution {
  jour: DateCivile;
  budgetId: string;
  montant: Centimes;
  /** V1.95 : le remboursement d'une provision (jamais renseigné pour les dépenses ordinaires). */
  remboursementId?: string;
}

interface PlacementRemboursements {
  parPeriode: RemboursementsPeriode[];
  restitutions: Restitution[][];
  horsPeriodes: RemboursementHorsPeriodes[];
}

/** 2C-4 : une seule imputation, selon le cycle explicitement lié. On ne
 * modifie pas la préparation partagée entre les deux passes du moteur :
 * la restitution utilise les morceaux du registre, par le chemin M10. */
function rattacherRemboursementsProvisions(placement:PlacementRemboursements,plan:PlanProvisions|undefined):PlacementRemboursements {
  if(plan===undefined||plan.remboursementsAuBudget.size===0)return placement;
  const restitutions=placement.restitutions.map(l=>[...l]);
  const parPeriode=placement.parPeriode.map((periode,index)=>{
    let montantRendu=0;
    const liste=periode.liste.map(r=>{
      const budgetId=plan.remboursementsAuBudget.get(r.id);
      if(budgetId===undefined)return r;
      const part=r.repartition[0];
      if(r.repartition.length!==1||part?.traitement!=='deduit-de-la-charge'||part.montant!==r.montant)
        throw new ErreurMoteur('Le remboursement de provision ne correspond pas à une charge de la même période.');
      montantRendu+=r.montant;
      restitutions[index]!.push({jour:r.date,budgetId,montant:r.montant,remboursementId:r.id});
      return {...r,repartition:[{...part,budgetId,traitement:'rendu-au-budget' as const}]};
    });
    return montantRendu===0?periode:{...periode,liste,
      deduitsDesCharges:periode.deduitsDesCharges-montantRendu,
      rendusAuxBudgets:periode.rendusAuxBudgets+montantRendu};
  });
  return {...placement,parPeriode,restitutions};
}

const parDateEtId = (a: { date: DateCivile; id: string }, b: { date: DateCivile; id: string }): number =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/**
 * Où va chaque remboursement (R9.1 à R9.4, R9.9, R9.10, M8, M9, M12) :
 *  - même période que la dépense qu'il corrige : il la réduit part par part (au prorata, au plus grand reste, ou « pour cette part ») ;
 *    ce qui revient à un budget lui est rendu ; ce qui corrige une dépense hors budget baisse ce que le reste libre paie ;
 *  - autre période, ou sans dépense d'origine, ou dépense retrouvée nulle part : une dépense NÉGATIVE hors budget, à la date de réception.
 *    La période d'origine ne bouge pas ; ce n'est JAMAIS un revenu ;
 *  - lié à deux dépenses ou plus : K8 (le moteur ne choisit jamais), compté comme une dépense négative en attendant ;
 *  - une charge ou un crédit : la charge reste payée à son montant réel, le coût net baisse (M9).
 * Chaque remboursement est compté UNE seule fois : dans une période, ou à part (hors des périodes calculées). Rien n'est perdu.
 */
function placerRemboursements(
  contexte: Pick<ContexteExtension, 'periodes' | 'periodeParCle' | 'incoherencesParPeriode'>,
  regles: FaitsMoteur['regles'],
  depenses: readonly DepenseLue[],
  remboursements: readonly RemboursementLu[],
  attributions: readonly Attribution[],
): PlacementRemboursements {
  const periodes = contexte.periodes;
  const premiere = periodes[0];
  const parPeriode: RemboursementsPeriode[] = periodes.map(() => ({
    liste: [],
    rendusAuxBudgets: 0,
    deduitsDesDepensesHorsBudget: 0,
    deduitsDesDepensesNonAttribuees: 0,
    deduitsDesCharges: 0,
    depensesNegativesHorsBudget: 0,
    total: 0,
    horsBudgetTotal: 0,
    chargesNettes: 0,
    signalements: [],
    natures: NATURES_DES_REMBOURSEMENTS,
  }));
  const restitutions: Restitution[][] = periodes.map(() => []);
  const horsPeriodes: RemboursementHorsPeriodes[] = [];
  const depensesParId = new Map(depenses.map((d) => [d.id, d] as const));
  // Index : les attributions de chaque dépense, dans l'ordre où elles sont données (le même résultat qu'un filtre sur toute la liste, sans
  // reparcourir toute la liste pour chaque remboursement).
  const attributionsParDepense = new Map<string, Attribution[]>();
  for (const a of attributions) {
    const liste = attributionsParDepense.get(a.depense.id);
    if (liste === undefined) {
      attributionsParDepense.set(a.depense.id, [a]);
    } else {
      liste.push(a);
    }
  }

  for (const r of remboursements) {
    if (r.supprime) {
      continue;
    }
    const index = indexPeriodeContenant(periodes, r.date);
    const periode = parPeriode[index];
    if (index < 0 || periode === undefined) {
      horsPeriodes.push({
        id: r.id,
        date: r.date,
        montant: r.montant,
        motif: premiere === undefined || comparerDates(r.date, premiere.debut) < 0 ? 'avant-le-debut-du-suivi' : 'apres-les-periodes-calculees',
      });
      continue;
    }
    const nom = r.libelle ?? r.id;
    const signaler = (code: 'sans-depense-d-origine' | 'depense-d-origine-non-retrouvee' | 'charge-d-origine-non-retrouvee' | 'avant-sa-depense', message: string): void => {
      periode.signalements.push({ code, remboursementId: r.id, message });
    };
    const negatif = (): PartRemboursee[] => [{ reference: null, budgetId: null, montant: r.montant, traitement: 'depense-negative-hors-budget' }];
    let repartition: PartRemboursee[];

    if (r.echeanceCle !== null) {
      const cle = lireCleEcheance(r.echeanceCle);
      const regle = cle === null ? undefined : regles.find((x) => x.id === cle.regleId);
      const periodeDeLaCharge = contexte.periodeParCle.get(r.echeanceCle);
      const trouvee = regle !== undefined && (regle.nature === 'charge' || regle.nature === 'credit') && regle.informative !== true && periodeDeLaCharge !== undefined;
      if (!trouvee) {
        signaler(
          'charge-d-origine-non-retrouvee',
          `Le remboursement « ${nom} » du ${libelleDate(r.date)} est lié à la charge ${r.echeanceCle}, qui n'est pas comptée dans les périodes calculées : il est accepté et compté comme une dépense négative (jamais comme un revenu).`,
        );
        repartition = negatif();
      } else if (periodeDeLaCharge === index) {
        repartition = [{ reference: null, budgetId: null, montant: r.montant, traitement: 'deduit-de-la-charge' }];
      } else {
        repartition = negatif();
      }
    } else if (r.depenseIds.length === 0) {
      signaler(
        'sans-depense-d-origine',
        `Le remboursement « ${nom} » du ${libelleDate(r.date)} n'est lié à aucune dépense : il est accepté et compté comme une dépense négative (jamais comme un revenu). Liez-le à la dépense qu'il corrige pour connaître son coût net.`,
      );
      repartition = negatif();
    } else if (r.depenseIds.length >= 2) {
      contexte.incoherencesParPeriode[index]?.push({
        code: 'K8',
        message: `Le remboursement « ${nom} » est lié à plusieurs dépenses (${r.depenseIds.join(', ')}) : le moteur ne choisit jamais laquelle il corrige. Indiquez-en une seule.`,
        donnees: { remboursementId: r.id, depenseIds: r.depenseIds.join(',') },
      });
      repartition = negatif();
    } else {
      const depense = depensesParId.get(r.depenseIds[0] ?? '');
      if (depense === undefined || depense.supprimee) {
        signaler(
          'depense-d-origine-non-retrouvee',
          `Le remboursement « ${nom} » du ${libelleDate(r.date)} corrige la dépense ${r.depenseIds[0] ?? ''}, qui n'existe plus (corbeille ou supprimée) : il reste compté comme une dépense négative, rien n'est perdu.`,
        );
        repartition = negatif();
      } else {
        if (comparerDates(r.date, depense.dateComptee) < 0) {
          signaler('avant-sa-depense', `Le remboursement « ${nom} » est daté du ${libelleDate(r.date)}, avant sa dépense « ${depense.libelle} » (${libelleDate(depense.dateComptee)}) : à vérifier, rien n'est modifié.`);
        }
        const placees = attributionsParDepense.get(depense.id) ?? [];
        const periodeDeLaDepense = placees[0]?.index ?? indexPeriodeContenant(periodes, depense.dateComptee);
        const poids = depense.parts.map((p) => (r.partReference === null || p.reference === r.partReference ? p.montant : 0));
        if (periodeDeLaDepense !== index || poids.every((p) => p === 0)) {
          repartition = negatif();
        } else {
          const montants = repartirAuPlusGrandReste(r.montant, poids);
          repartition = [];
          depense.parts.forEach((part, i) => {
            const montant = montants[i] ?? 0;
            if (montant <= 0) {
              return;
            }
            if (part.echeanceCle !== null) {
              repartition.push({ reference: part.reference, budgetId: null, montant, traitement: 'deduit-de-la-charge' });
              return;
            }
            const placee = placees.find((a) => a.part.reference === part.reference);
            if (placee?.imputation === 'budget' && placee.budgetId !== null) {
              repartition.push({ reference: part.reference, budgetId: placee.budgetId, montant, traitement: 'rendu-au-budget' });
              const jourDeLaDepense = placee.rattachee ? (periodes[placee.index]?.debut ?? r.date) : placee.depense.dateComptee;
              restitutions[index]?.push({ jour: comparerDates(r.date, jourDeLaDepense) >= 0 ? r.date : jourDeLaDepense, budgetId: placee.budgetId, montant });
            } else if (placee?.imputation === 'non-attribuee') {
              repartition.push({ reference: part.reference, budgetId: null, montant, traitement: 'deduit-des-depenses-non-attribuees' });
            } else {
              repartition.push({ reference: part.reference, budgetId: null, montant, traitement: 'deduit-des-depenses-hors-budget' });
            }
          });
        }
      }
    }
    const compte: RemboursementCompte = {
      id: r.id,
      date: r.date,
      montant: r.montant,
      libelle: r.libelle,
      depenseId: r.depenseIds.length === 1 ? (r.depenseIds[0] ?? null) : null,
      echeanceCle: r.echeanceCle,
      repartition,
    };
    periode.liste.push(compte);
  }

  for (const periode of parPeriode) {
    periode.liste.sort(parDateEtId);
    periode.signalements.sort((a, b) => (a.remboursementId < b.remboursementId ? -1 : a.remboursementId > b.remboursementId ? 1 : a.code < b.code ? -1 : 1));
    const somme = (traitement: PartRemboursee['traitement']): Centimes =>
      periode.liste.flatMap((x) => x.repartition).filter((p) => p.traitement === traitement).reduce((total, p) => total + p.montant, 0);
    periode.rendusAuxBudgets = somme('rendu-au-budget');
    periode.deduitsDesDepensesHorsBudget = somme('deduit-des-depenses-hors-budget');
    periode.deduitsDesDepensesNonAttribuees = somme('deduit-des-depenses-non-attribuees');
    periode.deduitsDesCharges = somme('deduit-de-la-charge');
    periode.depensesNegativesHorsBudget = somme('depense-negative-hors-budget');
    periode.total = periode.liste.reduce((total, x) => total + x.montant, 0);
    periode.horsBudgetTotal = periode.deduitsDesDepensesHorsBudget + periode.depensesNegativesHorsBudget;
  }
  horsPeriodes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { parPeriode, restitutions, horsPeriodes };
}

// Les étapes 1–5 ne dépendent ni du pont de report, ni des versements directs.
// Le contexte réduit empêche de dépendre accidentellement des autres données de la passe.
type ContextePlacement = Pick<ContexteExtension, 'periodes' | 'periodesConnues' | 'periodeParCle' | 'incoherencesParPeriode'>;

function preparerModele(
  contexte: ContextePlacement,
  regles: FaitsMoteur['regles'],
  budgets: readonly BudgetLu[],
  bons: readonly BonLu[],
  depenses: readonly DepenseLue[],
  remboursements: readonly RemboursementLu[],
  confirmations: readonly ConfirmationDepenses[],
  deplacements: readonly DeplacementLu[],
) {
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
  const valides = confirmations.filter((c) => confirmationValide(c, depenses, remboursements));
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
  // Index transitoires du calcul : mêmes attributions et même ordre que les filtres historiques.
  const attributionsParPeriode: Attribution[][] = periodes.map(() => []);
  const horsPeriodes: DepenseHorsPeriodes[] = [];
  const premierePeriode = periodes[0];
  const periodeDeLaDepense = new Map<string, number>();
  for (const depense of depenses) {
    if (depense.supprimee) {
      continue;
    }
    // K2 : les parts doivent faire le total déclaré, MOINS ce que des bons ou des avoirs ont payé (R9.8, M13).
    const aPlacer = depense.parts.filter((p) => p.echeanceCle === null);
    let index = indexPeriodeContenant(periodes, depense.dateComptee);
    let rattachee = false;
    if (index < 0 && premierePeriode !== undefined && comparerDates(depense.dateComptee, premierePeriode.debut) < 0 && depense.compterDansLaPremierePeriode) {
      index = 0;
      rattachee = true;
    }
    periodeDeLaDepense.set(depense.id, index);
    if (depense.totalDeclare !== null) {
      const attendu = depense.totalBons === 0 ? depense.totalDeclare : Math.max(0, depense.totalDeclare - depense.totalBons);
      if (attendu !== depense.totalParts) {
        const message =
          depense.totalBons === 0
            ? `Les parts de la dépense « ${depense.libelle} » (${depense.id}) font ${depense.totalParts} centimes, mais son total déclaré est ${depense.totalDeclare} : à corriger.`
            : `Les parts de la dépense « ${depense.libelle} » (${depense.id}) font ${depense.totalParts} centimes, mais son total déclaré (${depense.totalDeclare}) moins ce que les bons ont payé (${depense.totalBons}) est ${attendu} : à corriger.`;
        if (index >= 0) {
          contexte.incoherencesParPeriode[index]?.push({ code: 'K2', message, donnees: { depenseId: depense.id } });
        }
      }
      if (depense.totalBons > depense.totalDeclare && index >= 0) {
        contexte.incoherencesParPeriode[index]?.push({
          code: 'K11',
          message: `Les bons et avoirs utilisés pour la dépense « ${depense.libelle} » (${libelleEuros(depense.totalBons)}) dépassent le total du ticket (${libelleEuros(depense.totalDeclare)}) : à corriger.`,
          donnees: { depenseId: depense.id, bons: depense.totalBons, total: depense.totalDeclare },
        });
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
      const attribution: Attribution = {
        depense,
        part,
        index,
        budgetId: budget?.id ?? null,
        imputation: candidats.length === 0 ? 'hors-budget' : candidats.length === 1 ? 'budget' : 'non-attribuee',
        rattachee,
      };
      attributions.push(attribution);
      attributionsParPeriode[index]?.push(attribution);
    }
  }
  const depensesParTicket = new Map<string, DepenseLue[]>();
  for (const depense of depenses) {
    if (depense.ticketId === null || depense.supprimee) continue;
    const groupe = depensesParTicket.get(depense.ticketId);
    if (groupe === undefined) depensesParTicket.set(depense.ticketId,[depense]);
    else groupe.push(depense);
  }
  for (const depense of depenses) {
    if (depense.ticketId !== null && !depense.supprimee) {
      const memes = depensesParTicket.get(depense.ticketId) ?? [];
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

  // 4 bis. K11 : un bon ou un avoir utilisé pour plus que son montant (R9.11). Le crédit restant n'est jamais négatif ; la période est « à vérifier ».
  const usagesParBon = indexerUsagesDesBons(depenses);
  for (const bon of bons) {
    if (bon.supprime) {
      continue;
    }
    const usages = usagesParBon.get(bon.id) ?? [];
    const utilise = usages.reduce((total, d) => total + (d.bons.find((b) => b.bonId === bon.id)?.montant ?? 0), 0);
    if (utilise > bon.montant) {
      const touchees = new Set(usages.map((d) => periodeDeLaDepense.get(d.id) ?? -1).filter((i) => i >= 0));
      for (const i of touchees) {
        contexte.incoherencesParPeriode[i]?.push({
          code: 'K11',
          message: `Le bon « ${bon.libelle} » (${libelleEuros(bon.montant)}) est utilisé pour ${libelleEuros(utilise)} : plus que son montant. Corrigez un des paiements.`,
          donnees: { bonId: bon.id, montant: bon.montant, utilise },
        });
      }
    }
  }

  // 4 ter. Les remboursements : où va chacun, ce qu'il rend à un budget (jamais un revenu).
  const placement = placerRemboursements(contexte, regles, depenses, remboursements, attributions);

  // 5. Les déplacements : placés dans leur période, ou listés à part (avant le début du suivi, après les périodes calculées).
  const deplacementsParPeriode: DeplacementLu[][] = periodes.map(() => []);
  const deplacementsHorsPeriodes: DeplacementHorsPeriodes[] = [];
  for (const deplacement of deplacements) {
    if (deplacement.annule) {
      continue;
    }
    const index = indexPeriodeContenant(periodes, deplacement.date);
    if (index < 0) {
      if (deplacement.couverture !== undefined) continue;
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

  return { attributionsParPeriode, horsPeriodes, placement, deplacementsParPeriode, deplacementsHorsPeriodes, confirmeJusquau, sures };
}

/** Observation préparatoire E1 : aucune affectation, aucun effet financier.
 * Les morceaux sont lus AU JOUR du déplacement, sans déplacer la réserve. */
export interface EtatReserveProvision {
  budgetId: string;
  date: DateCivile;
  periodeDebut: DateCivile;
  reserve: Centimes;
  nonConfirmee: Centimes;
  archive: boolean;
  originesSures: OrigineSomme[];
  originesConnues: OrigineSomme[];
}
export interface ObservationReserveProvision extends EtatReserveProvision {
  mouvementId: string;
  autreFaitBudgetMemeJour: boolean;
}
export interface ObserverReserveProvision {
  budgetParMouvement: ReadonlyMap<string,string>;
  reinitialiser: () => void;
  lire: (observation: ObservationReserveProvision) => void;
  // Suivi facultatif après les faits du jour, sans ajouter de jour au calcul.
  suivre?: {budgets:ReadonlySet<string>;jusquau:DateCivile;dates?:readonly DateCivile[];lire:(etat:EtatReserveProvision)=>void};
}

function construireModele(
  contexte: ContexteExtension,
  budgets: readonly BudgetLu[],
  deplacements: readonly DeplacementLu[],
  preparation: ReturnType<typeof preparerModele>,
  dotationsParDebut: Map<string, Centimes>,
  pont?: PontOriginesReport,
  versementsDirects: readonly VersementOrigineEpargne[] = [],
  provisions?: PlanProvisions,
  observation?: ObserverReserveProvision,
  attributions?: AttributionsRemboursement,
): Modele {
  const periodes = contexte.periodes;
  const { attributionsParPeriode, horsPeriodes, deplacementsParPeriode, deplacementsHorsPeriodes, confirmeJusquau, sures } = preparation;
  const placement=rattacherRemboursementsProvisions(preparation.placement,provisions);

  // Les versements réels déjà comptés dans une ligne ne sont que des transferts de provenance.
  const versementsDirectsParPeriode: VersementOrigineEpargne[][] = periodes.map(() => []);
  for (const v of versementsDirects) versementsDirectsParPeriode[indexPeriodeContenant(periodes,v.date)]?.push(v);

  // 6. Les budgets et les déplacements, période après période, JOUR après jour : des morceaux par période d'origine (M1, M6).
  //    Le même jour, les dépenses passent d'abord (M4) ; l'heure d'un déplacement est inconnue.
  const morceauxParBudget = new Map<string, Morceau[]>();
  let epargne: Morceau[] = [];
  // Chemin historique strictement inchangé sans compte renseigné.
  const registreEpargne = versementsDirects.some(v=>v.compteId!==undefined) || deplacements.some(d=>!d.annule&&((d.de.genre==='epargne'&&d.de.compteId!==undefined)||(d.vers.genre==='epargne'&&d.vers.compteId!==undefined))) ? new RegistreOriginesEpargne() : null;
  const lignesParPeriode: MontantsBudget[][] = periodes.map(() => []);
  const donneesParPeriode: DonneesDeplacements[] = [];
  const surResteLibreParPeriode: Centimes[] = [];
  for (const [index, periode] of periodes.entries()) {
    const origineBudget = pont?.cleBudget(index) ?? index;
    const originePropre = pont?.clePropre(index) ?? index;
    const estSure = (m: Morceau): boolean => m.origine >= 0 && (pont === undefined
      ? m.origine === index || sures[m.origine] === true
      : pont.sureDansPeriode(m, index, sures));
    let jourCourant = periode.debut;
    const estSurePourOrdre = (m: Morceau): boolean => m.origine >= 0 && (pont?.surePourOrdre(m, index, sures, jourCourant) ?? estSure(m));
    const lireOrigines = (morceaux: readonly Morceau[]) => pont?.lireOrigines(morceaux, estSure) ??
      morceaux.map(m => ({ periodeDebut: periodes[m.origine]?.debut ?? periode.debut, montant: m.montant, statut: estSure(m) ? 'sur' as const : 'non-confirme' as const }));
    const suivis = new Map<string, Suivi>();
    for (const budget of budgets) {
      if (!existe(budget, periode)) {
        continue;
      }
      const archive = estArchive(budget, periode);
      const arretProvision = provisions?.arrets.get(budget.id);
      const dotation = archive || (arretProvision !== undefined && index > arretProvision) ? 0 : dotationDe(budget, periode);
      const initial=provisions?.cumulsInitiaux.get(budget.id);
      const anciens=morceauxParBudget.get(budget.id) ?? [];
      const avant=initial!==undefined&&initial.montant>0&&periode.debut===budget.debut
        ? fusionnerMorceaux([...anciens,{origine:initial.origine,montant:initial.montant}]) : anciens;
      suivis.set(budget.id, {
        budget,
        archive,
        dotation,
        avant,
        morceaux: fusionnerMorceaux([...avant, { origine: origineBudget, montant: dotation }]),
        dette: 0,
        depense: 0,
        entrants: 0,
        entrantsNonConfirmes: 0,
        sortants: 0,
        sortantsNonConfirmes: 0,
        nonCouverts: 0,
        consomme: new Map<number, Centimes>(),
        remboursements: 0,
        couvertures: [],
      });
    }
    const etatReserve=(suivi:Suivi,date:DateCivile):EtatReserveProvision=>{
      const sure=(m:Morceau)=>m.origine>=0&&(pont?.surePourOrdre(m,index,sures,date)??estSure(m));
      const parts=suivi.morceaux.filter(sure);
      const connues=suivi.morceaux.filter(m=>m.origine>=0);
      const lues:OrigineSomme[]=pont?.lireOrigines(connues,sure)??connues.map(m=>({periodeDebut:periodes[m.origine]!.debut,statut:sure(m)?'sur':'non-confirme',montant:m.montant}));
      const originesConnues=lues.filter(m=>!m.origineIndeterminee).map(({periodeDebut,statut,montant})=>({periodeDebut,statut,montant}));
      const originesSures=originesConnues.filter(m=>m.statut==='sur');
      return {budgetId:suivi.budget.id,date,periodeDebut:periode.debut,reserve:sommeMorceaux(suivi.morceaux),
        nonConfirmee:sommeMorceaux(suivi.morceaux)-sommeMorceaux(parts),archive:suivi.archive,originesSures,originesConnues};
    };
    const suiviEtats=observation?.suivre;
    const lireEtats=(date:DateCivile)=>{
      if(suiviEtats===undefined||date>suiviEtats.jusquau)return;
      for(const id of suiviEtats.budgets){const budget=suivis.get(id);if(budget!==undefined)suiviEtats.lire(etatReserve(budget,date));}
    };
    // Les sondes sans fait ne déclenchent ni actualisation du pont ni mouvement.
    const datesSondes=suiviEtats===undefined?[]:[...new Set([periode.debut,suiviEtats.jusquau,...(suiviEtats.dates??[])])]
      .filter(d=>periode.debut<=d&&d<periode.fin&&d<=suiviEtats.jusquau).sort();
    let indexSonde=0;
    const consommer = (suivi: Suivi, pris: readonly Morceau[]): void => {
      for (const m of pris) {
        suivi.consomme.set(m.origine, (suivi.consomme.get(m.origine) ?? 0) + m.montant);
        if (pont !== undefined && !estSurePourOrdre(m)) {
          const nonConfirmes = suivi.consommeNonConfirme ??= new Map<number, Centimes>();
          nonConfirmes.set(m.origine, (nonConfirmes.get(m.origine) ?? 0) + m.montant);
        }
      }
    };
    /**
     * V1.95 (décision 4) : défaire `aRendre` de couverture par l'épargne ordinaire. Sans preuve : la plus récente d'abord, comme avant, SAUF quand des livrets DISTINCTS portent une couverture et
     * que la partie rendue n'est ni nulle ni totale : le choix du livret serait arbitraire, le calcul est signalé « à préciser » (jamais présenté). Un seul livret (aucun impact physique) : inchangé.
     * Avec la preuve explicite de TOUS les remboursements de provision du jour : chaque livret rend exactement sa part (la plus récente d'abord DANS le livret), jamais plus que ce qu'il a financé,
     * et la somme est exactement `aRendre`, sinon « incohérente ».
     */
    const defaireCouvertures = (suivi: Suivi, aRendre: Centimes, contexte?: {jour: DateCivile; budgetId: string; ids: readonly string[]}): void => {
      const recentes = [...suivi.couvertures].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
      const defaire = (liste: readonly CouvertureParEpargne[], montant: Centimes): void => {
        let x = montant;
        for (const c of liste) {
          const part = Math.min(c.montant, x);
          c.montant -= part;
          c.rendu += part;
          x -= part;
        }
      };
      const rapporter = (type: 'a-preciser' | 'incoherente' | 'appliquee'): void => {
        if (attributions !== undefined && contexte !== undefined) attributions.rapporter({ type, budgetId: contexte.budgetId, jour: contexte.jour, remboursementIds: contexte.ids });
      };
      const demandes = attributions === undefined || contexte === undefined ? [] : contexte.ids.flatMap(id => { const d = attributions.demandes.get(id); return d === undefined ? [] : [d]; });
      if (demandes.length === 0) {
        if (attributions !== undefined && aRendre > 0) {
          const livrets = new Set(recentes.filter(c => c.montant > 0).map(c => c.compteId));
          if (livrets.size >= 2 && aRendre < recentes.reduce((total, c) => total + c.montant, 0)) rapporter('a-preciser');
        }
        defaire(recentes, aRendre);
        return;
      }
      // Une preuve existe pour au moins un remboursement du jour : elle doit couvrir TOUS ceux de ce budget ce jour-là (une preuve partielle ne dit rien du reste).
      const parts = new Map<string, Centimes>();
      for (const d of demandes) for (const p of d) parts.set(p.compteId, (parts.get(p.compteId) ?? 0) + p.montant);
      const net = (compteId: string): Centimes => recentes.filter(c => c.compteId === compteId).reduce((total, c) => total + c.montant, 0);
      const somme = [...parts.values()].reduce((total, v) => total + v, 0);
      if (demandes.length !== (contexte?.ids.length ?? 0) || somme !== aRendre || [...parts].some(([compteId, part]) => part > net(compteId))) {
        rapporter('incoherente');
        defaire(recentes, aRendre);
        return;
      }
      for (const [compteId, part] of [...parts].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) defaire(recentes.filter(c => c.compteId === compteId), part);
      rapporter('appliquee');
    };
    /**
     * Un remboursement rend l'argent d'un budget (M10) : d'abord le dépassement que le reste libre avait payé, puis ce que les dépenses ont
     * consommé, dans l'ordre INVERSE de la consommation (le non confirmé d'abord, par période d'origine décroissante, puis le sûr), jamais
     * plus que ce qui a été consommé ; l'éventuel excédent (A1) va à la période en cours, toujours sûre. Un remboursement ne rend donc
     * JAMAIS sûr de l'argent qui ne l'était pas, et revient exactement à la situation où la dépense aurait été plus petite.
     */
    const restituer = (suivi: Suivi, montant: Centimes, contexte?: {jour: DateCivile; budgetId: string; ids: readonly string[]}): void => {
      let reste = montant;
      // V1.93 (décision 3) : la part du dépassement qu'une couverture par l'épargne a payée n'a JAMAIS été payée par le reste libre : elle ne lui est pas rendue.
      // Le remboursement la rend en dernier (après la part que la provision avait financée), à l'épargne ordinaire, jamais deux fois la même part.
      const couvert = suivi.couvertures.reduce((total, c) => total + c.montant, 0);
      const protege = Math.min(suivi.dette, couvert);
      const regle = Math.min(suivi.dette - protege, reste);
      suivi.dette -= regle;
      reste -= regle;
      // M10 : restituer selon la priorité lors de la consommation, pas
      // celle du jour du remboursement. Dans le chemin historique sans
      // report, conserver le calcul antérieur. Avec report, une même
      // origine peut avoir été consommée avant ET après sa confirmation.
      const ordre: { origine: number; consomme: Centimes; surLorsConsommation: boolean }[] = [];
      for (const [origine, consomme] of suivi.consomme) {
        if (consomme <= 0) continue;
        if (pont === undefined) {
          ordre.push({ origine, consomme, surLorsConsommation: estSurePourOrdre({ origine, montant: 0 }) });
        } else {
          const nonConfirme = suivi.consommeNonConfirme?.get(origine) ?? 0;
          if (nonConfirme > 0) ordre.push({ origine, consomme: nonConfirme, surLorsConsommation: false });
          if (consomme > nonConfirme) ordre.push({ origine, consomme: consomme - nonConfirme, surLorsConsommation: true });
        }
      }
      ordre.sort((a,b) => Number(a.surLorsConsommation) - Number(b.surLorsConsommation) || b.origine - a.origine);
      const rendus: Morceau[] = [];
      for (const { origine, consomme, surLorsConsommation } of ordre) {
        const part = Math.min(consomme, reste);
        if (part > 0) {
          rendus.push({ origine, montant: part });
          suivi.consomme.set(origine, (suivi.consomme.get(origine) ?? 0) - part);
          if (!surLorsConsommation && suivi.consommeNonConfirme !== undefined) {
            suivi.consommeNonConfirme.set(origine, (suivi.consommeNonConfirme.get(origine) ?? 0) - part);
          }
          reste -= part;
        }
      }
      if (protege > 0 && reste > 0) {
        // Ce qui dépasse la part financée par la provision défait d'abord la couverture par l'épargne (la plus récente d'abord), centime pour centime.
        const aRendre = Math.min(protege, reste);
        suivi.dette -= aRendre;
        reste -= aRendre;
        defaireCouvertures(suivi, aRendre, contexte);
      } else if (attributions !== undefined && contexte !== undefined) {
        defaireCouvertures(suivi, 0, contexte);   // rien n'est rendu à l'épargne ordinaire : une éventuelle preuve doit le dire aussi
      }
      if (reste > 0) {
        rendus.push({ origine: origineBudget, montant: reste });
      }
      suivi.morceaux = fusionnerMorceaux([...suivi.morceaux, ...rendus]);
      suivi.remboursements += montant;
    };
    const suiviDe = (budgetId: string): Suivi => {
      const suivi = suivis.get(budgetId);
      if (suivi === undefined) {
        throw new ErreurMoteur(`Le budget ${budgetId} n'existe pas encore dans la période du ${libelleDate(periode.debut)}.`);
      }
      return suivi;
    };
    const imputerDepense = (budgetId:string,montant:Centimes):void => {
      const suivi = suiviDe(budgetId);
      const prelevement = prelever(suivi.morceaux, montant, estSurePourOrdre);
      suivi.morceaux = prelevement.reste;
      suivi.dette += prelevement.manque;
      suivi.depense += montant;
      consommer(suivi, prelevement.pris);
    };
    let resteLibre: Morceau[] = pont?.commencer(periode.debut) ?? [];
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
      couvertures: [],
    };

    const appliquerVersementDirect = (v: VersementOrigineEpargne): void => {
      const prelevement = prelever(resteLibre,v.montant,m=>!estSurePourOrdre(m));
      resteLibre = prelevement.reste;
      const deplace = fusionnerMorceaux([...(pont?.detacherLibre(prelevement.pris,jourCourant) ?? prelevement.pris),{origine:prelevement.manque>0?(pont?.cleProprePourMouvement(index,jourCourant)??originePropre):originePropre,montant:prelevement.manque}]);
      pont?.signalerIncertitude(v.id,v.date,deplace);
      if (registreEpargne !== null) registreEpargne.entrer(v.compteId,deplace);
      else epargne = fusionnerMorceaux([...epargne,...deplace]);
      donnees.epargneNonConfirmeeEntree += sommeMorceaux(deplace.filter(m=>!estSure(m)));
    };

    const appliquer = (d: DeplacementLu): void => {
      if (d.de.genre==='epargne' && d.vers.genre==='epargne' && registreEpargne!==null && d.de.compteId!==undefined && d.vers.compteId!==undefined) {
        const transfert=registreEpargne.transferer(d.de.compteId,d.vers.compteId,d.montant,estSurePourOrdre);
        pont?.signalerIncertitude(d.id,d.date,transfert.pris);
        donnees.liste.push({id:d.id,libelle:d.libelle,date:d.date,montant:d.montant,de:d.de,vers:d.vers,echeanceCle:null,
          origines: lireOrigines(transfert.pris),
          dontNonConfirme:sommeMorceaux(transfert.pris.filter(m=>!estSure(m))),couvert:d.montant,nonCouvert:0,garde:false,
          montantEpargneNonSuivi:transfert.nonSuivi,localisationEpargneIncertaine:transfert.localisationIncertaine});
        // Aucun apport, versement, déficit ni origine nouvelle pour un mouvement interne.
        return;
      }
      let localisationEpargneIncertaine=false;
      let pris: Morceau[];
      let frais = 0;
      let couvert = d.montant;
      if (d.de.genre === 'budget') {
        const suivi = suiviDe(d.de.budgetId);
        const prelevement = prelever(suivi.morceaux, d.montant, estSurePourOrdre); // un budget rend le sûr d'abord (R4.14.1)
        suivi.morceaux = prelevement.reste;
        suivi.dette += prelevement.manque;
        suivi.nonCouverts += prelevement.manque;
        suivi.sortants += d.montant;
        suivi.sortantsNonConfirmes += sommeMorceaux(prelevement.pris.filter((m) => !estSure(m)));
        pris = prelevement.pris;
        frais = prelevement.manque; // ce que le budget n'avait pas est payé par le reste libre : de l'argent « frais » de cette période
        couvert = d.montant - prelevement.manque;
      } else {
        if (d.de.genre==='epargne'&&registreEpargne!==null) {
          const prelevement=registreEpargne.sortir(d.de.compteId,d.montant,estSurePourOrdre);
          pris=prelevement.pris;
          frais=prelevement.manque;
          localisationEpargneIncertaine=prelevement.localisationIncertaine;
        } else {
          const prelevement = prelever(d.de.genre === 'reste-libre' ? resteLibre : epargne, d.montant, (m) => !estSurePourOrdre(m)); // le non confirmé suit l'argent
          if (d.de.genre === 'reste-libre') {
            resteLibre = prelevement.reste;
          } else {
            epargne = prelevement.reste;
          }
          pris = prelevement.pris;
          frais = prelevement.manque; // de l'argent de la période du déplacement : se comporte comme une dotation de cette période (M6)
        }
      }
      const deplace = fusionnerMorceaux([...(d.de.genre === 'reste-libre' ? pont?.detacherLibre(pris,jourCourant) ?? pris : pris), { origine: d.de.genre === 'reste-libre' ? (frais>0?(pont?.cleProprePourMouvement(index,jourCourant)??originePropre):originePropre) : origineBudget, montant: frais }]);
      pont?.signalerIncertitude(d.id,d.date,deplace);
      const nonConfirme = sommeMorceaux(deplace.filter((m) => !estSure(m)));
      if (d.vers.genre === 'budget') {
        const suivi = suiviDe(d.vers.budgetId);
        suivi.morceaux = fusionnerMorceaux([...suivi.morceaux, ...deplace]);
        suivi.entrants += d.montant;
        suivi.entrantsNonConfirmes += nonConfirme;
        if (suivi.dette > 0) {
          // Ce qui entre couvre d'abord le dépassement déjà payé par le reste libre (R6 : « vous pouvez déplacer une somme pour le couvrir »).
          const reglement = prelever(suivi.morceaux, suivi.dette, estSurePourOrdre);
          suivi.morceaux = reglement.reste;
          suivi.dette = reglement.manque;
          consommer(suivi, reglement.pris);
        }
      } else if (d.vers.genre === 'reste-libre') {
        resteLibre = fusionnerMorceaux([...resteLibre, ...deplace]);
      } else {
        if(registreEpargne!==null) registreEpargne.entrer(d.vers.compteId,deplace);
        else epargne = fusionnerMorceaux([...epargne, ...deplace]);
        donnees.epargneNonConfirmeeEntree += nonConfirme;
      }
      const garde = d.gardeCouvertA !== null && d.gardeCouvertA === couvert;
      if (d.de.genre === 'budget' && d.vers.genre === 'reste-libre') {
        donnees.budgetsVersResteLibre += d.montant;
      } else if (d.de.genre === 'reste-libre' && d.vers.genre === 'budget') {
        donnees.resteLibreVersBudgets += d.montant;
      } else if (d.de.genre === 'epargne' && d.vers.genre === 'reste-libre') {
        if (d.couverture !== undefined && d.de.compteId !== undefined) {
          // V1.93 : une couverture n'est ni un apport ni une opération : elle est suivie à part, avec sa provision.
          const couverture: CouvertureParEpargne = { id: d.id, date: d.date, budgetId: d.couverture.budgetId, compteId: d.de.compteId, montant: d.montant, rendu: 0 };
          donnees.couvertures.push(couverture);
          suiviDe(d.couverture.budgetId).couvertures.push(couverture);
        } else {
          donnees.apportsVersResteLibre += d.montant;
        }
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
      if (d.couverture === undefined) donnees.liste.push({
        id: d.id,
        libelle: d.libelle,
        date: d.date,
        montant: d.montant,
        de: d.de,
        vers: d.vers,
        echeanceCle: d.echeanceCle,
        origines: lireOrigines(deplace),
        dontNonConfirme: nonConfirme,
        couvert,
        nonCouvert: d.montant - couvert,
        garde,
        ...(localisationEpargneIncertaine?{localisationEpargneIncertaine:true}:{}),
      });
      const affectation=d.vers.genre==='budget'?provisions?.affectationsInitiales.get(d.vers.budgetId):undefined;
      if(affectation?.deplacementId===d.id&&couvert!==d.montant){
        // M5 « je garde » conserve le déplacement et sa part financée par le
        // reste libre, mais cette dernière ne prouve pas une réserve ancienne.
        for(const liste of contexte.incoherencesParPeriode)liste.push({code:'K7',
          message:'La réserve initiale ne couvre pas entièrement le déplacement lié à la provision.',
          donnees:{echeances:affectation.echeanceCle,raison:'reserve-initiale-insuffisante',deplacementId:d.id,montant:d.montant,couvert}});
      }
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

    const attribuees = attributionsParPeriode[index] ?? [];
    // Les faits du jour sont regroupés une seule fois. La chronologie, l'ordre
    // de consommation et les départages des mouvements sont identiques.
    const faitsParJour = new Map<DateCivile, {
      depenses: Map<string,Centimes>;
      deplacements: DeplacementLu[];
      versements: VersementOrigineEpargne[];
      rendus: Map<string,Centimes>;
      /** V1.95 : les remboursements de provision de ce jour, par budget. */
      rendusIds: Map<string,string[]>;
    }>();
    const jourDe = (date: DateCivile) => {
      let j = faitsParJour.get(date);
      if (j === undefined) {
        j = {depenses:new Map(),deplacements:[],versements:[],rendus:new Map(),rendusIds:new Map()};
        faitsParJour.set(date,j);
      }
      return j;
    };
    for (const a of attribuees) if (a.budgetId !== null) {
      const parBudget = jourDe(a.rattachee ? periode.debut : a.depense.dateComptee).depenses;
      parBudget.set(a.budgetId,(parBudget.get(a.budgetId) ?? 0)+a.part.montant);
    }
    const previsionsDifferees = new Map<string,Centimes>();
    for (const c of provisions?.consommations[index] ?? []) {
      if(c.previsionDifferee===true){
        previsionsDifferees.set(c.budgetId,(previsionsDifferees.get(c.budgetId)??0)+c.montant);
        continue;
      }
      const parBudget = jourDe(c.date).depenses;
      parBudget.set(c.budgetId,(parBudget.get(c.budgetId) ?? 0)+c.montant);
    }
    for (const d of deplacementsParPeriode[index] ?? []) jourDe(d.date).deplacements.push(d);
    for (const v of versementsDirectsParPeriode[index] ?? []) jourDe(v.date).versements.push(v);
    for (const x of placement.restitutions[index] ?? []) {
      const rendus = jourDe(x.jour).rendus;
      rendus.set(x.budgetId,(rendus.get(x.budgetId) ?? 0)+x.montant);
      if (x.remboursementId !== undefined) {
        const ids = jourDe(x.jour).rendusIds;
        ids.set(x.budgetId,[...(ids.get(x.budgetId) ?? []),x.remboursementId]);
      }
    }
    for (const jour of [...faitsParJour.keys()].sort()) {
      while(indexSonde<datesSondes.length&&datesSondes[indexSonde]!<jour)lireEtats(datesSondes[indexSonde++]!);
      jourCourant = jour;
      resteLibre = pont?.actualiserLibre(resteLibre,jour) ?? resteLibre;
      const faits = faitsParJour.get(jour)!;
      // 1. Les dépenses du jour d'abord (M4) : elles consomment le sûr d'abord.
      const parBudget = faits.depenses;
      for (const [budgetId, montant] of [...parBudget.entries()].sort()) {
        imputerDepense(budgetId,montant);
      }
      // 2. Puis les déplacements du jour, dans l'ordre qui les couvre le mieux (tous les ordres sont essayés) : l'heure est inconnue, K17 ne signale que ce qu'AUCUN
      //    ordre ne couvrirait. À égalité, l'ordre des identifiants (le résultat ne dépend jamais de l'ordre de saisie).
      const duJour = faits.deplacements;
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
          const budgetId=observation?.budgetParMouvement.get(prochain.id);
          if(budgetId!==undefined&&prochain.de.genre==='reste-libre'&&prochain.vers.genre==='epargne'&&prochain.vers.compteId!==undefined){
            const suivi=suivis.get(budgetId);
            if(suivi!==undefined){
              // L'ordre du moteur est une convention ; un autre fait le même
              // jour empêche d'en déduire une heure ou une capacité certaine.
              const autreFaitBudgetMemeJour=faits.depenses.has(budgetId)||faits.rendus.has(budgetId)||
                duJour.some(d=>d.id!==prochain.id&&[d.de,d.vers].some(e=>e.genre==='budget'&&e.budgetId===budgetId));
              observation!.lire({...etatReserve(suivi,jour),mouvementId:prochain.id,autreFaitBudgetMemeJour});
            }
          }
          appliquer(prochain);
        }
      }
      // Convention déterministe, pas une heure réelle : les versements directs
      // suivent les déplacements explicites du jour. Les montants restent inchangés.
      for (const v of faits.versements.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)) {
        appliquerVersementDirect(v);
      }
      // 3. Puis les remboursements du jour : APRÈS les déplacements, jamais avant (choix prudent : un remboursement ne masque jamais un
      //    déficit réel, K17 reste possible et « je garde » le lève ; l'heure est inconnue).
      const rendusDuJour = faits.rendus;
      for (const [budgetId, montant] of [...rendusDuJour.entries()].sort()) {
        restituer(suiviDe(budgetId), montant, {jour, budgetId, ids: faits.rendusIds.get(budgetId) ?? []});
      }
      lireEtats(jour);
      if(datesSondes[indexSonde]===jour)indexSonde++;
    }
    while(indexSonde<datesSondes.length)lireEtats(datesSondes[indexSonde++]!);

    // Pour une facture provisionnée encore ouverte et remboursée, la
    // consommation du solde attendu est exclusivement une projection :
    // elle ne peut servir de provenance à un remboursement réel.
    if(previsionsDifferees.size>0){
      jourCourant=ajouterJours(periode.fin,-1);
      for(const [budgetId,montant] of [...previsionsDifferees.entries()].sort())imputerDepense(budgetId,montant);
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
      const initial=provisions?.cumulsInitiaux.get(suivi.budget.id);
      const cumulInitialDeclare=initial===undefined?undefined:{
        sourceId:initial.sourceId,
        ajoute:periode.debut===suivi.budget.debut?initial.montant:0,
        entrantNonConfirme:sommeMorceaux(suivi.avant.filter(m=>m.origine===initial.origine)),
        restantNonConfirme:sommeMorceaux(suivi.morceaux.filter(m=>m.origine===initial.origine)),
      };
      lignesParPeriode[index]?.push({
        budgetId: suivi.budget.id,
        libelle: suivi.budget.libelle,
        archive: suivi.archive,
        dotation: suivi.dotation,
        cumuleEntrant: cumuleEntrantSur + cumuleEntrantNonConfirme,
        cumuleEntrantSur,
        cumuleEntrantNonConfirme,
        ...(cumulInitialDeclare===undefined?{}:{cumulInitialDeclare}),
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
        remboursements: suivi.remboursements,
        coutNet: suivi.depense - suivi.remboursements,
      });
    }
    donnees.nonConfirmePorteParLeResteLibre = pont?.nonConfirmeNouveau(resteLibre, estSure) ?? sommeMorceaux(resteLibre.filter((m) => !estSure(m)));
    pont?.terminer(periode.debut, resteLibre, sures);
    donnees.epargneNonConfirmee = sommeMorceaux((registreEpargne?.global()??epargne).filter((m) => !estSure(m)));
    donneesParPeriode.push(donnees);
    surResteLibreParPeriode.push(
      attribuees.filter((a) => a.imputation === 'hors-budget').reduce((total, a) => total + a.part.montant, 0) +
        [...suivis.values()].reduce((total, s) => total + s.dette, 0) +
        donnees.resteLibreVersBudgets -
        donnees.budgetsVersResteLibre -
        donnees.apportsVersResteLibre -
        donnees.couvertures.reduce((total, c) => total + c.montant, 0) -
        (placement.parPeriode[index]?.horsBudgetTotal ?? 0) -
        (placement.parPeriode[index]?.deduitsDesCharges ?? 0),
    );
  }

  // 7. Les totaux de chaque période.
  const modelesPeriodes: ModelePeriode[] = periodes.map((_periode, index) => {
    const lignes = lignesParPeriode[index] ?? [];
    const attribuees = attributionsParPeriode[index] ?? [];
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
      remboursements: placement.parPeriode[index] as RemboursementsPeriode,
    };
  });
  return {
    periodes: modelesPeriodes,
    horsPeriodes: [...horsPeriodes].sort((a, b) => (a.depenseId < b.depenseId ? -1 : a.depenseId > b.depenseId ? 1 : 0)),
    deplacementsHorsPeriodes: [...deplacementsHorsPeriodes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    remboursementsHorsPeriodes: placement.horsPeriodes,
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
  // Index : les dépenses sans ticket, rangées par date (dans l'ordre d'origine), pour ne plus parcourir toute la liste à chaque ticket.
  const sansTicketParDate = new Map<string, DepenseLue[]>();
  for (const d of depenses) {
    if (!d.supprimee && d.ticketId === null) {
      const liste = sansTicketParDate.get(d.date);
      if (liste === undefined) {
        sansTicketParDate.set(d.date, [d]);
      } else {
        liste.push(d);
      }
    }
  }
  const propositions: PropositionTicket[] = [];
  for (const ticket of tickets.values()) {
    if (utilises.has(ticket.id)) {
      continue;
    }
    const totalDuTicket = somme(ticket.partsLues);
    const candidates = (sansTicketParDate.get(ticket.date) ?? []).filter((d) => d.totalParts === totalDuTicket).map((d) => d.id);
    if (candidates.length > 0) {
      propositions.push({ ticketId: ticket.id, depenseIds: candidates });
    }
  }
  // Index : la saisie d'origine de chaque dépense (la première qui porte cet identifiant, comme le faisait la recherche d'avant).
  const brutesParId = new Map<string, NonNullable<FaitsBudgets['depenses']>[number]>();
  for (const d of faits.depenses ?? []) {
    if (!brutesParId.has(d.id)) {
      brutesParId.set(d.id, d);
    }
  }
  const achoisir: TicketACommenter[] = [];
  for (const depense of depenses) {
    const ticket = depense.ticketId === null ? undefined : tickets.get(depense.ticketId);
    const brute = brutesParId.get(depense.id);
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
export function calculerBilansAvecBudgets(faits: FaitsMoteur, faitsBudgets: FaitsBudgets, options: OptionsCalcul, pont?: PontOriginesReport, versementsDirects: readonly VersementOrigineEpargne[] = []): ResultatBudgets {
  return preparerCalculBudgets(faits, faitsBudgets, options)(pont, versementsDirects);
}

/** @internal Préparation limitée à un appel synchrone de l'intégration épargne.
 * Aucun partage entre appels publics, aucune conservation de résultats ni de registre d'origines.
 * Les faits et options restent identiques pendant les deux passes.
 */
export function preparerCalculBudgets(faits: FaitsMoteur, faitsBudgets: FaitsBudgets, options: OptionsCalcul, couvertures: readonly DemandeCouvertureEpargne[] = [], attributions?: AttributionsRemboursement) {
  if (options.budgetsReserves !== undefined) {
    throw new ErreurMoteur('Les budgets sont fournis : « budgetsReserves » ne peut pas l\'être aussi (les dotations viennent des budgets).');
  }
  const budgets = lireBudgets(faitsBudgets);
  const tickets = lireTickets(faitsBudgets);
  const depenses = lireDepenses(faitsBudgets, tickets);
  const bons = lireBons(faitsBudgets);
  verifierPaiementsParBon(depenses, bons);
  const remboursements = lireRemboursements(faitsBudgets, depenses);
  const confirmations = lireConfirmations(faitsBudgets);
  const distinctes = new Set(faitsBudgets.depensesDistinctes ?? []);
  const deplacements = fusionnerCouvertures(lireDeplacements(faitsBudgets, budgets, faits.regles), couvertures, budgets);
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

  // À la seconde passe, mêmes faits et mêmes options de calendrier. Les seules
  // données variant (dotations et supplément) sont lues après controler dans calcul.ts.
  // La garde de calendrier permet de repartir de zéro si cette dépendance évolue.
  let commun: { calendrier: string; preparation: ReturnType<typeof preparerModele>; alertes: Incoherence[][] } | undefined;
  return (pont?: PontOriginesReport, versementsDirects: readonly VersementOrigineEpargne[] = [], observation?: ObserverReserveProvision): ResultatBudgets => {
    const dotationsParDebut = new Map<string, Centimes>();
    const garde: { modele?: Modele; provisions?: PlanProvisions; rapprochementsDepenses: ResultatBudgets['rapprochementsDepenses']; premierePeriodeSansPaieRecue: boolean } = {
      rapprochementsDepenses: [],
      premierePeriodeSansPaieRecue: false,
    };
    const extension: ExtensionCalcul = {
      ...(Array.isArray(faitsBudgets.liensProvisions)?{clesProvisions:faitsBudgets.liensProvisions.filter(l=>l.mode==='provisionnee').map(l=>l.echeanceCle)}:{}),
      saisiesDepenses: saisies.map((s) =>
        dateDesSaisies.get(s.reference) === true ? { ...s, dansLaPremierePeriode: true } : s,
      ),
      controler: (contexte) => {
        const calendrier = JSON.stringify([contexte.periodes, contexte.periodesConnues, [...contexte.periodeParCle]]);
        if (commun === undefined || commun.calendrier !== calendrier) {
          const alertes: Incoherence[][] = contexte.periodes.map(() => []);
          const preparation = preparerModele({ ...contexte, incoherencesParPeriode: alertes }, faits.regles, budgets, bons, depenses, remboursements, confirmations, deplacements);
          commun = { calendrier, preparation, alertes };
        }
        // Les listes d'alertes et les registres de provenance de chaque passe sont distincts.
        commun.alertes.forEach((liste, i) => {
          for (const k of liste) contexte.incoherencesParPeriode[i]?.push({ ...k, donnees: { ...k.donnees } });
        });
        const provisions = planifierProvisions(contexte, faits, faitsBudgets, options);
        if (provisions !== undefined) garde.provisions = provisions;
        const construit = construireModele(contexte, budgets, deplacements, commun.preparation, dotationsParDebut, pont, versementsDirects, provisions, observation, attributions);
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
      const rp = m.remboursements;
      // V1.93 : la couverture par l'épargne est une entrée de l'équation (elle annule un dépassement payé par le reste libre) mais jamais un apport.
      const couvertures = d.couvertures.reduce((total, c) => total + c.montant, 0);
      const gaucheTotal = bilan.revenus + m.cumulesEntrants + apports + couvertures;
      // Avec les remboursements (jamais des revenus) : les charges et les dépenses sont comptées NETTES de ce qui leur a été rendu.
      const droiteTotal =
        bilan.charges -
        rp.deduitsDesCharges +
        bilan.epargnePrevue +
        (m.depensesDansLesBudgets - rp.rendusAuxBudgets) +
        (m.depensesHorsBudget - rp.horsBudgetTotal) +
        m.budgetsRestants +
        d.budgetsVersEpargne +
        (bilan.resteLibre ?? 0);
      const equation = bilan.resteLibre === null ? null : { gauche: gaucheTotal, droite: droiteTotal, juste: gaucheTotal === droiteTotal };
      // M7 : un déplacement hors du reste libre au-delà de son montant est permis ; le reste libre devient négatif, exact, et un simple
      // avertissement le dit. Jamais de K17 pour le reste libre : c'est le résultat de la période entière, pas une réserve qui se vide.
      const resteLibre = bilan.resteLibre;
      const resteLibreNonConfirme = resteLibre === null ? null : Math.min(d.nonConfirmePorteParLeResteLibre, Math.max(0, resteLibre));
      const deplacementsPeriode: DeplacementsPeriode = {
        liste: d.liste,
        apportsEpargne: apports,
        ...(d.couvertures.length === 0 ? {} : { couverturesParEpargne: d.couvertures.map((c) => ({ ...c })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) }),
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
        remboursements: { ...rp, chargesNettes: bilan.charges - rp.deduitsDesCharges },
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
    // Temps 2B-3 : coût net de chaque dépense et de chaque charge remboursées, avertissement A1, crédit des bons et des avoirs.
    const coutsNets = calculerCoutsNets(depenses, remboursements);
    const coutsNetsCharges = calculerCoutsNetsCharges(faits.regles, remboursements, periodes);
    ajouterAvertissementsA1(periodes, coutsNets, coutsNetsCharges);
    ajouterProjectionsProvisions(periodes,garde.provisions,options.aujourdhui);
    const credits = calculerCredits(bons, depenses);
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
      coutsNets,
      coutsNetsCharges,
      remboursementsHorsPeriodes: garde.modele?.remboursementsHorsPeriodes ?? horsPeriodesDeRemboursements(remboursements),
      credits: credits.credits,
      signalementsDesBons: credits.signalements,
    };
  };
}

// ───────────────────────────── Temps 2B-3 : coûts nets, avertissement A1, crédit des bons ─────────────────────────────

const parDateEtIdDeCout = (a: RemboursementDeCout, b: RemboursementDeCout): number =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** Les remboursements qu'aucune période ne contient quand aucune période n'est calculée : tous sont « avant le début du suivi ». */
function horsPeriodesDeRemboursements(remboursements: readonly RemboursementLu[]): RemboursementHorsPeriodes[] {
  return remboursements
    .filter((r) => !r.supprime)
    .map((r) => ({ id: r.id, date: r.date, montant: r.montant, motif: 'avant-le-debut-du-suivi' as const }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Le coût net d'une dépense : ce qu'elle a coûté, moins TOUS ses remboursements (toutes périodes, hors corbeille). Négatif : « à vérifier » (A1). */
function calculerCoutsNets(depenses: readonly DepenseLue[], remboursements: readonly RemboursementLu[]): CoutNetDepense[] {
  const resultat: CoutNetDepense[] = [];
  // Index : les remboursements de chaque dépense (ceux qui lui sont liés seule, hors charge, hors corbeille), dans l'ordre où ils sont donnés.
  const remboursementsParDepense = new Map<string, RemboursementLu[]>();
  for (const r of remboursements) {
    if (!r.supprime && r.echeanceCle === null && r.depenseIds.length === 1) {
      const idDeLaDepense = r.depenseIds[0] ?? '';
      const liste = remboursementsParDepense.get(idDeLaDepense);
      if (liste === undefined) {
        remboursementsParDepense.set(idDeLaDepense, [r]);
      } else {
        liste.push(r);
      }
    }
  }
  for (const depense of depenses) {
    if (depense.supprimee) {
      continue;
    }
    const liste: RemboursementDeCout[] = (remboursementsParDepense.get(depense.id) ?? [])
      .map((r) => ({ id: r.id, date: r.date, montant: r.montant }))
      .sort(parDateEtIdDeCout);
    if (liste.length === 0) {
      continue;
    }
    const totalRembourse = liste.reduce((total, r) => total + r.montant, 0);
    const coutNet = depense.totalParts - totalRembourse;
    resultat.push({ depenseId: depense.id, libelle: depense.libelle, montant: depense.totalParts, remboursements: liste, totalRembourse, coutNet, aVerifier: coutNet < 0 });
  }
  return resultat.sort((a, b) => (a.depenseId < b.depenseId ? -1 : a.depenseId > b.depenseId ? 1 : 0));
}

/** Le coût net d'une charge ou d'un crédit remboursé : ce que la ligne compte dans le bilan, moins ses remboursements (M9). */
function calculerCoutsNetsCharges(regles: FaitsMoteur['regles'], remboursements: readonly RemboursementLu[], periodes: readonly BilanPeriodeBudgets[]): CoutNetCharge[] {
  const parCle = new Map<string, RemboursementDeCout[]>();
  for (const r of remboursements) {
    if (r.supprime || r.echeanceCle === null) {
      continue;
    }
    const liste = parCle.get(r.echeanceCle);
    if (liste === undefined) {
      parCle.set(r.echeanceCle, [{ id: r.id, date: r.date, montant: r.montant }]);
    } else {
      liste.push({ id: r.id, date: r.date, montant: r.montant });
    }
  }
  const lignes = periodes.flatMap((p) => p.lignes);
  // Index : la première ligne de chaque identifiant (comme la recherche d'avant).
  const lignesParId = new Map<string, (typeof lignes)[number]>();
  for (const l of lignes) {
    if (!lignesParId.has(l.id)) {
      lignesParId.set(l.id, l);
    }
  }
  const resultat: CoutNetCharge[] = [];
  for (const [echeanceCle, liste] of parCle) {
    liste.sort(parDateEtIdDeCout);
    const ligne = lignesParId.get(echeanceCle);
    const cle = lireCleEcheance(echeanceCle);
    const regle = cle === null ? undefined : regles.find((x) => x.id === cle.regleId);
    const montantCompte = ligne?.montantCompte ?? null;
    const totalRembourse = liste.reduce((total, r) => total + r.montant, 0);
    const coutNet = montantCompte === null ? null : montantCompte - totalRembourse;
    resultat.push({
      echeanceCle,
      libelle: ligne?.libelle ?? regle?.libelle ?? echeanceCle,
      montantCompte,
      remboursements: liste,
      totalRembourse,
      coutNet,
      aVerifier: coutNet !== null && coutNet < 0,
    });
  }
  return resultat.sort((a, b) => (a.echeanceCle < b.echeanceCle ? -1 : a.echeanceCle > b.echeanceCle ? 1 : 0));
}

/** Le premier remboursement (dans l'ordre des dates) qui fait dépasser le total remboursé au-delà de ce qui a été payé (A1). */
function remboursementQuiDepasse(montant: Centimes, liste: readonly RemboursementDeCout[]): RemboursementDeCout | null {
  let cumul = 0;
  for (const r of liste) {
    cumul += r.montant;
    if (cumul > montant) {
      return r;
    }
  }
  return null;
}

/**
 * A1 : des remboursements supérieurs à ce qui a été payé (R9.5). Tout est compté, rien n'est bloqué ; l'avertissement est donné dans la période
 * du remboursement qui fait dépasser (s'il est dans une période calculée), et le coût net négatif est dit « à vérifier ».
 */
function ajouterAvertissementsA1(periodes: BilanPeriodeBudgets[], coutsNets: readonly CoutNetDepense[], coutsNetsCharges: readonly CoutNetCharge[]): void {
  const dans = (date: DateCivile): BilanPeriodeBudgets | undefined => periodes.find((p) => comparerDates(p.periode.debut, date) <= 0 && comparerDates(date, p.periode.fin) < 0);
  const ajouter = (date: DateCivile, avertissement: (periode: DateCivile) => Avertissement): void => {
    const bilan = dans(date);
    if (bilan === undefined) {
      return;
    }
    bilan.avertissements.push(avertissement(bilan.periode.debut));
    bilan.avertissements.sort(
      (a, b) =>
        (a.code < b.code ? -1 : a.code > b.code ? 1 : 0) ||
        (a.message < b.message ? -1 : a.message > b.message ? 1 : 0) ||
        (JSON.stringify(a.donnees) < JSON.stringify(b.donnees) ? -1 : JSON.stringify(a.donnees) > JSON.stringify(b.donnees) ? 1 : 0),
    );
  };
  for (const c of coutsNets) {
    const depasse = remboursementQuiDepasse(c.montant, c.remboursements);
    if (depasse !== null) {
      ajouter(depasse.date, (periode) => ({
        code: 'A1',
        periode,
        message: `Les remboursements de « ${c.libelle} » (${libelleEuros(c.totalRembourse)}) dépassent ce qui a été payé (${libelleEuros(c.montant)}) : tout est compté, le coût net est négatif. À vérifier.`,
        donnees: { depenseId: c.depenseId, remboursementId: depasse.id, montant: c.montant, totalRembourse: c.totalRembourse },
      }));
    }
  }
  for (const c of coutsNetsCharges) {
    const depasse = c.montantCompte === null ? null : remboursementQuiDepasse(c.montantCompte, c.remboursements);
    if (depasse !== null && c.montantCompte !== null) {
      ajouter(depasse.date, (periode) => ({
        code: 'A1',
        periode,
        message: `Les remboursements de la charge « ${c.libelle} » (${libelleEuros(c.totalRembourse)}) dépassent ce qui a été payé (${libelleEuros(c.montantCompte ?? 0)}) : tout est compté, le coût net est négatif. À vérifier.`,
        donnees: { echeanceCle: c.echeanceCle, remboursementId: depasse.id, montant: c.montantCompte, totalRembourse: c.totalRembourse },
      }));
    }
  }
}

/** Index : pour chaque bon, les dépenses (hors corbeille) qu'il a payées en partie, dans l'ordre où elles sont données. */
function indexerUsagesDesBons(depenses: readonly DepenseLue[]): Map<string, DepenseLue[]> {
  const parBon = new Map<string, DepenseLue[]>();
  for (const d of depenses) {
    if (d.supprimee) {
      continue;
    }
    const dejaVus = new Set<string>();
    for (const b of d.bons) {
      if (dejaVus.has(b.bonId)) {
        continue;
      }
      dejaVus.add(b.bonId);
      const liste = parBon.get(b.bonId);
      if (liste === undefined) {
        parBon.set(b.bonId, [d]);
      } else {
        liste.push(d);
      }
    }
  }
  return parBon;
}

/**
 * Le crédit restant de chaque bon et avoir : montant moins ce qui a été utilisé, jamais négatif (K11 quand l'usage le dépasse). C'est une
 * INFORMATION calculée d'après les saisies : jamais dans le reste libre, jamais un revenu (R9.11). Un bon acheté dont la dépense d'achat est
 * inconnue est signalé, jamais bloquant : le moteur n'invente aucune dépense.
 */
function calculerCredits(bons: readonly BonLu[], depenses: readonly DepenseLue[]): { credits: CreditDeBon[]; signalements: SignalementBon[] } {
  const credits: CreditDeBon[] = [];
  const signalements: SignalementBon[] = [];
  const usagesParBon = indexerUsagesDesBons(depenses);
  const idsDesDepensesActives = new Set(depenses.filter((d) => !d.supprimee).map((d) => d.id));
  for (const bon of bons) {
    if (bon.supprime) {
      continue;
    }
    const utilisations = (usagesParBon.get(bon.id) ?? [])
      .map((d) => ({ depenseId: d.id, date: d.dateComptee, montant: d.bons.find((b) => b.bonId === bon.id)?.montant ?? 0 }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.depenseId < b.depenseId ? -1 : 1));
    const utilise = utilisations.reduce((total, u) => total + u.montant, 0);
    credits.push({
      bonId: bon.id,
      libelle: bon.libelle,
      origine: bon.origine,
      montant: bon.montant,
      utilise,
      creditRestant: Math.max(0, bon.montant - utilise),
      utilisations,
      depenseAchatId: bon.depenseAchatId,
      nature: 'calcule-d-apres-les-saisies',
    });
    if (bon.origine === 'achete' && (bon.depenseAchatId === null || !idsDesDepensesActives.has(bon.depenseAchatId))) {
      signalements.push({
        code: 'bon-achete-sans-depense-d-achat',
        bonId: bon.id,
        message: `Le bon « ${bon.libelle} » est un bon acheté, mais la dépense qui l'a payé n'est pas connue : saisissez-la pour que l'argent sorti soit compté (le moteur n'invente jamais une dépense).`,
      });
    }
  }
  return { credits, signalements };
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
