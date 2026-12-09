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
// Jamais de solde bancaire : un budget est une réservation dans KOMBIEN, pas de l'argent présent sur un compte (R4.14, point 6).

import { calculerBilansAvecExtension, type ContexteExtension, type ExtensionCalcul, type SaisieDepense } from './calcul.ts';
import { ajouterJours, comparerDates, estDateValide, libelleDate, type DateCivile } from './dates.ts';
import { lireCleEcheance } from './echeances.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { indexPeriodeContenant } from './periodes.ts';
import {
  NATURES_DES_MONTANTS,
  type BilanPeriodeBudgets,
  type BudgetsPeriode,
  type ChangementDeBudgets,
  type ChoixDepense,
  type ConfirmationDepenses,
  type Depense,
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
import type { Centimes, FaitsMoteur, Incoherence, OptionsCalcul, Periode, Versement } from './types.ts';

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

const CLES_BUDGETS = ['budgets', 'depenses', 'tickets', 'confirmations', 'depensesDistinctes'];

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

// ───────────────────────────── Le modèle : budgets, cumulés, confirmations ─────────────────────────────

interface Tranche {
  /** La période dont cette tranche est le reste. Son statut (sûre ou non) se RECALCULE d'après les confirmations : jamais stocké. */
  origine: number;
  montant: Centimes;
}

interface ModelePeriode {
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

  // 5. Les budgets, période après période : tranches par période d'origine (point de modèle 1).
  const tranchesParBudget = new Map<string, Tranche[]>();
  const lignesParPeriode: MontantsBudget[][] = periodes.map(() => []);
  for (const [index, periode] of periodes.entries()) {
    for (const budget of budgets) {
      if (!existe(budget, periode)) {
        continue;
      }
      const archive = estArchive(budget, periode);
      const dotation = archive ? 0 : dotationDe(budget, periode);
      const depense = archive
        ? 0
        : attributions.filter((a) => a.index === index && a.budgetId === budget.id).reduce((total, a) => total + a.part.montant, 0);
      const avant = tranchesParBudget.get(budget.id) ?? [];
      const estSure = (t: Tranche): boolean => sures[t.origine] === true;
      const cumuleEntrantSur = avant.filter(estSure).reduce((total, t) => total + t.montant, 0);
      const cumuleEntrantNonConfirme = avant.filter((t) => !estSure(t)).reduce((total, t) => total + t.montant, 0);
      // Ordre de consommation : le sûr d'abord (la dotation de la période, sûre, est la plus récente), puis le non confirmé ; le plus ancien d'abord.
      const sures_ = [...avant.filter(estSure).sort((a, b) => a.origine - b.origine), { origine: index, montant: dotation }];
      const nonConfirmees = avant.filter((t) => !estSure(t)).sort((a, b) => a.origine - b.origine);
      let aConsommer = depense;
      const consommer = (tranches: Tranche[]): Tranche[] =>
        tranches.map((t) => {
          const pris = Math.min(t.montant, aConsommer);
          aConsommer -= pris;
          return { origine: t.origine, montant: t.montant - pris };
        });
      const suresApres = consommer(sures_);
      const nonConfirmeesApres = consommer(nonConfirmees);
      const depassement = aConsommer;
      const restantSur = suresApres.reduce((total, t) => total + t.montant, 0);
      const restantNonConfirme = nonConfirmeesApres.reduce((total, t) => total + t.montant, 0);
      tranchesParBudget.set(
        budget.id,
        [...suresApres, ...nonConfirmeesApres].filter((t) => t.montant > 0).sort((a, b) => a.origine - b.origine),
      );
      if (!archive) {
        dotationsParDebut.set(periode.debut, (dotationsParDebut.get(periode.debut) ?? 0) + dotation);
      }
      lignesParPeriode[index]?.push({
        budgetId: budget.id,
        libelle: budget.libelle,
        archive,
        dotation,
        cumuleEntrant: cumuleEntrantSur + cumuleEntrantNonConfirme,
        cumuleEntrantSur,
        cumuleEntrantNonConfirme,
        disponible: dotation + cumuleEntrantSur + cumuleEntrantNonConfirme,
        depense,
        depassement,
        restant: restantSur + restantNonConfirme,
        restantSur,
        restantNonConfirme,
        reellementDisponible: restantSur,
      });
    }
  }

  // 6. Les totaux de chaque période.
  const modelesPeriodes: ModelePeriode[] = periodes.map((_periode, index) => {
    const lignes = lignesParPeriode[index] ?? [];
    const attribuees = attributions.filter((a) => a.index === index);
    const depensesHorsBudget = attribuees.filter((a) => a.imputation === 'hors-budget').reduce((total, a) => total + a.part.montant, 0);
    const depensesNonAttribuees = attribuees.filter((a) => a.imputation === 'non-attribuee').reduce((total, a) => total + a.part.montant, 0);
    const jusqua = confirmeJusquau[index] ?? null;
    return {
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
  return { periodes: modelesPeriodes, horsPeriodes: horsPeriodes.sort((a, b) => (a.depenseId < b.depenseId ? -1 : a.depenseId > b.depenseId ? 1 : 0)) };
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
  const faitsCalcul: FaitsMoteur = derives.length === 0 ? faits : { ...faits, versements: [...(faits.versements ?? []), ...derives] };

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
      const construit = construireModele(contexte, budgets, depenses, confirmations, dotationsParDebut);
      garde.modele = construit;
      garde.rapprochementsDepenses = [...contexte.rapprochementsDepenses];
      garde.premierePeriodeSansPaieRecue = contexte.premierePeriodeSansPaieRecue;
      return {
        surResteLibre: construit.periodes.map((p) => p.depensesHorsBudget + p.depassements),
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
    const equation =
      bilan.resteLibre === null
        ? null
        : {
            gauche: bilan.revenus + m.cumulesEntrants,
            droite: bilan.charges + bilan.epargnePrevue + m.depensesDansLesBudgets + m.depensesHorsBudget + m.budgetsRestants + bilan.resteLibre,
            juste:
              bilan.revenus + m.cumulesEntrants ===
              bilan.charges + bilan.epargnePrevue + m.depensesDansLesBudgets + m.depensesHorsBudget + m.budgetsRestants + bilan.resteLibre,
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
    };
    return { ...bilan, periodeProvisoire: index === 0 && garde.premierePeriodeSansPaieRecue, budgets: budgetsPeriode };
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
  return {
    ...resultat,
    periodes,
    chargesSansCategorie: [...parCharge.values()].sort((a, b) => (a.regleId < b.regleId ? -1 : a.regleId > b.regleId ? 1 : 0)),
    rapprochementsDepenses: garde.rapprochementsDepenses,
    depensesHorsPeriodes: horsPeriodes,
    totalDepensesHorsPeriodes: horsPeriodes.reduce((total, d) => total + d.montant, 0),
    doublons: chercherDoublons(depenses, distinctes),
    propositionsTickets: propositions,
    ticketsAChoisir: achoisir,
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
