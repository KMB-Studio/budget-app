// Temps 2C, lot 2C-1 : le report entre les périodes, « il me reste X » (confirmation du reste) et le déficit « non reporté ».
// Le moteur reste PUR (aucun écran, aucun stockage, aucune horloge, aucun hasard) et n'est pas branché sur l'application.
//
// Le report est un calcul APRÈS le calcul des temps 2A et 2B : il lit le reste libre PROPRE de chaque période (celui du moteur des budgets,
// déplacements et remboursements compris) et n'en change aucun chiffre. Il ajoute seulement le champ `report` à chaque période.
//
// Le modèle (décision D-C19 = A, 12 décembre 2026) : le report est un ensemble de PARTS, chacune avec sa période d'origine.
//  - un reste libre propre positif devient, pour la période suivante, une part « non confirmée » ; rien ne le rend sûr sauf une déclaration
//    « il me reste X » (ou « je confirme ces X € » pour une somme à vérifier) ;
//  - un reste libre propre négatif est absorbé d'abord par les parts SÛRES (les plus anciennes d'abord) ; le reste est une part « déficit »
//    qui reste TOUJOURS dans le montant principal ; une part non confirmée n'est JAMAIS consommée par un déficit (R10.3, R10.4, R-C3) ;
//  - « ne pas reporter » annule au plus le déficit propre de la période ; l'excédent est une somme À VÉRIFIER, jamais de l'argent utilisable ;
//  - une déclaration remplace tout ce qui est porté à la fin de sa période : ce que les faits soutiennent d'abord, le confirmé ensuite (F-6) ;
//  - un report inconnu n'est jamais un zéro : tous ses montants sont absents (R-C4) ; seule une déclaration le fait repartir.
// KOMBIEN calcule, explique, conseille et alerte. L'utilisateur reste toujours libre de décider : aucun geste n'est refusé, un écart est signalé.

import { calculerBilansAvecBudgets } from './budgets.ts';
import type { FaitsBudgets, ResultatBudgets } from './budgets-types.ts';
import { comparerDates, estDateValide, type DateCivile } from './dates.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import {
  MOTIFS_DECLARATION,
  MOTIFS_DEFICIT_NON_REPORTE,
  NATURES_DES_MONTANTS_REPORT,
  type AjustementReport,
  type BilanPeriodeReport,
  type CauseDeficit,
  type ConfirmationEcart,
  type ConfirmationHorsPeriodes,
  type DeclarationHorsPeriodes,
  type DeclarationReste,
  type EcartReport,
  type FaitSansEffet,
  type FaitsReport,
  type HistoriqueDeclaration,
  type MentionPeriode,
  type MotifDeclaration,
  type PartReport,
  type RaisonFaitHorsPeriodes,
  type RaisonReportInconnu,
  type ReportPeriode,
  type ResultatReport,
  type StatutPart,
  type TraitementDeficit,
  type TraitementHorsPeriodes,
} from './report-types.ts';
import type { Centimes, FaitsMoteur, OptionsCalcul } from './types.ts';

// ───────────────────────────── Les parts ─────────────────────────────

const RANG: Record<StatutPart, number> = { sur: 0, 'non-confirme': 1, 'a-verifier': 2, deficit: 3 };

function comparerParts(a: PartReport, b: PartReport): number {
  const parDate = comparerDates(a.origine, b.origine);
  return parDate !== 0 ? parDate : RANG[a.statut] - RANG[b.statut];
}

/** Réunit les parts de même origine et de même statut, retire les parts nulles, range dans un ordre fixe (le résultat ne dépend jamais de l'ordre des faits). */
function fusionner(parts: readonly PartReport[]): PartReport[] {
  const reunies = new Map<string, PartReport>();
  for (const part of parts) {
    if (part.montant === 0) {
      continue;
    }
    const cle = `${part.origine}|${part.statut}`;
    const existante = reunies.get(cle);
    if (existante === undefined) {
      reunies.set(cle, { ...part });
    } else {
      existante.montant += part.montant;
    }
  }
  return [...reunies.values()].filter((p) => p.montant !== 0).sort(comparerParts);
}

function somme(parts: readonly PartReport[]): Centimes {
  let total = 0;
  for (const part of parts) {
    total += part.montant;
  }
  return total;
}

/** Un reste libre négatif consomme d'abord les parts SÛRES, les plus anciennes d'abord ; jamais une part non confirmée ni à vérifier (R-C3). */
function absorber(parts: readonly PartReport[], manque: Centimes): { parts: PartReport[]; reste: Centimes } {
  let restant = manque;
  const sortie: PartReport[] = parts.filter((p) => p.statut !== 'sur').map((p) => ({ ...p }));
  const sures = parts.filter((p) => p.statut === 'sur').sort(comparerParts);
  for (const sure of sures) {
    const pris = Math.min(sure.montant, restant);
    restant -= pris;
    if (sure.montant - pris > 0) {
      sortie.push({ ...sure, montant: sure.montant - pris });
    }
  }
  return { parts: sortie, reste: restant };
}

// ───────────────────────────── Les faits ─────────────────────────────

interface FaitsLus {
  declarations: DeclarationReste[];
  traitements: TraitementDeficit[];
  confirmations: ConfirmationEcart[];
}

function verifierIdentifiant(id: unknown, vus: Set<string>, contexte: string): asserts id is string {
  if (typeof id !== 'string' || id === '') {
    throw new ErreurMoteur(`${contexte} : l'identifiant doit être un texte non vide.`);
  }
  if (vus.has(id)) {
    throw new ErreurMoteur(`${contexte} « ${id} » : cet identifiant existe déjà (un identifiant est unique).`);
  }
  vus.add(id);
}

function verifierDate(date: unknown, contexte: string): asserts date is DateCivile {
  if (!estDateValide(date)) {
    throw new ErreurMoteur(`${contexte} : « ${String(date)} » n'est pas une date du calendrier (AAAA-MM-JJ).`);
  }
}

function lireFaits(faits: FaitsReport): FaitsLus {
  const declarations: DeclarationReste[] = [];
  const vusDeclarations = new Set<string>();
  for (const d of faits.declarations ?? []) {
    verifierIdentifiant(d.id, vusDeclarations, 'Déclaration');
    const contexte = `Déclaration « ${d.id} »`;
    verifierDate(d.periodeDebut, contexte);
    verifierCentimes(d.montant, contexte);
    if (d.ajustement !== null && d.ajustement !== undefined) {
      verifierCentimes(d.ajustement, `${contexte}, ajustement`);
    }
    if (d.motif !== undefined && d.motif !== null && !(MOTIFS_DECLARATION as readonly string[]).includes(d.motif)) {
      throw new ErreurMoteur(`${contexte} : le motif « ${String(d.motif)} » n'existe pas (motifs : ${MOTIFS_DECLARATION.join(', ')}).`);
    }
    if (d.ajustement !== null && d.ajustement !== undefined && d.ajustement !== 0 && (d.motif === undefined || d.motif === null)) {
      throw new ErreurMoteur(`${contexte} : un ajustement n'est jamais caché, il a toujours un motif (il vaut ${d.ajustement} centimes).`);
    }
    if (typeof d.faiteLe !== 'string' || Number.isNaN(Date.parse(d.faiteLe))) {
      throw new ErreurMoteur(`${contexte} : l'instant de la déclaration « ${String(d.faiteLe)} » n'est pas lisible (texte ISO 8601 attendu).`);
    }
    declarations.push({ ...d, ajustement: d.ajustement ?? null });
  }
  const traitements: TraitementDeficit[] = [];
  const vusTraitements = new Set<string>();
  for (const t of faits.traitementsDeficit ?? []) {
    verifierIdentifiant(t.id, vusTraitements, 'Déficit non reporté');
    const contexte = `Déficit non reporté « ${t.id} »`;
    verifierDate(t.periodeDebut, contexte);
    verifierCentimes(t.montant, contexte);
    if (t.montant <= 0) {
      throw new ErreurMoteur(`${contexte} : le montant doit être positif (il se ressaisit, il ne se soustrait pas).`);
    }
    if (!(MOTIFS_DEFICIT_NON_REPORTE as readonly string[]).includes(t.motif)) {
      throw new ErreurMoteur(`${contexte} : le motif « ${String(t.motif)} » n'existe pas (motifs : ${MOTIFS_DEFICIT_NON_REPORTE.join(', ')}).`);
    }
    traitements.push({ ...t });
  }
  const confirmations: ConfirmationEcart[] = [];
  const vusConfirmations = new Set<string>();
  for (const c of faits.confirmationsEcart ?? []) {
    verifierIdentifiant(c.id, vusConfirmations, 'Confirmation');
    verifierDate(c.periodeDebut, `Confirmation « ${c.id} »`);
    confirmations.push({ ...c });
  }
  return { declarations, traitements, confirmations };
}

/** L'instant d'une déclaration, comparé en nombre (un décalage horaire ne change jamais l'ordre). */
const instant = (d: DeclarationReste): number => Date.parse(d.faiteLe);

function comparerDeclarations(a: DeclarationReste, b: DeclarationReste): number {
  const parInstant = instant(a) - instant(b);
  if (parInstant !== 0) {
    return parInstant;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** La plus récente non annulée est retenue ; toutes les autres restent dans l'historique, remplacées ou annulées. */
function ordonnerDeclarations(liste: readonly DeclarationReste[]): { historique: HistoriqueDeclaration[]; retenue: DeclarationReste | null } {
  const triees = [...liste].sort(comparerDeclarations);
  const retenue = [...triees].reverse().find((d) => d.annulee !== true) ?? null;
  const historique = triees.map((d): HistoriqueDeclaration => ({
    declaration: { ...d },
    etat: d.annulee === true ? 'annulee' : d === retenue ? 'retenue' : 'remplacee',
  }));
  return { historique, retenue };
}

const parId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function ajouterA<T>(table: Map<number, T[]>, index: number, element: T): void {
  const liste = table.get(index);
  if (liste === undefined) {
    table.set(index, [element]);
  } else {
    liste.push(element);
  }
}

// ───────────────────────────── Le calcul ─────────────────────────────

/**
 * Ajoute le report à un résultat du moteur des budgets. Ne modifie jamais ses arguments ; rend un résultat qui ne partage aucun objet modifiable
 * avec les faits. Les temps 2A et 2B ne bougent pas : chaque période est celle du moteur des budgets plus le champ `report`.
 */
export function ajouterReport(resultat: ResultatBudgets, faitsReport: FaitsReport = {}): ResultatReport {
  const { declarations, traitements, confirmations } = lireFaits(faitsReport);
  const periodes = resultat.periodes;
  const indexParDebut = new Map<DateCivile, number>(periodes.map((p, i) => [p.periode.debut, i]));
  const premier = periodes[0]?.periode.debut;
  const finDeTout = periodes.at(-1)?.periode.fin;

  /** Où va un fait daté d'un début de période : dans une période réelle, ou à part avec sa raison. Une date qui n'est pas un début est refusée. */
  const placer = (date: DateCivile, contexte: string): { index: number } | { raison: RaisonFaitHorsPeriodes } => {
    if (premier === undefined || finDeTout === undefined) {
      return { raison: 'apres-les-periodes-calculees' };
    }
    if (comparerDates(date, premier) < 0) {
      return { raison: 'avant-le-debut-du-suivi' };
    }
    if (comparerDates(date, finDeTout) >= 0) {
      return { raison: 'apres-les-periodes-calculees' };
    }
    const index = indexParDebut.get(date);
    if (index === undefined) {
      throw new ErreurMoteur(`${contexte} : le ${date} n'est pas le début d'une période. Le moteur ne décale jamais une date, il la refuse : choisissez le début de la période voulue.`);
    }
    if (periodes[index]!.periode.previsionnelle) {
      return { raison: 'periode-previsionnelle' };
    }
    return { index };
  };

  const declParPeriode = new Map<number, DeclarationReste[]>();
  const traitParPeriode = new Map<number, TraitementDeficit[]>();
  const confParPeriode = new Map<number, ConfirmationEcart[]>();
  const declarationsHorsPeriodes: DeclarationHorsPeriodes[] = [];
  const traitementsHorsPeriodes: TraitementHorsPeriodes[] = [];
  const confirmationsHorsPeriodes: ConfirmationHorsPeriodes[] = [];
  for (const d of declarations) {
    const place = placer(d.periodeDebut, `Déclaration « ${d.id} »`);
    if ('index' in place) {
      ajouterA(declParPeriode, place.index, d);
    } else {
      declarationsHorsPeriodes.push({ id: d.id, periodeDebut: d.periodeDebut, montant: d.montant, annulee: d.annulee === true, raison: place.raison });
    }
  }
  for (const t of traitements) {
    const place = placer(t.periodeDebut, `Déficit non reporté « ${t.id} »`);
    if ('index' in place) {
      ajouterA(traitParPeriode, place.index, t);
    } else {
      traitementsHorsPeriodes.push({ id: t.id, periodeDebut: t.periodeDebut, montant: t.montant, annule: t.annule === true, raison: place.raison });
    }
  }
  for (const c of confirmations) {
    const place = placer(c.periodeDebut, `Confirmation « ${c.id} »`);
    if ('index' in place) {
      ajouterA(confParPeriode, place.index, c);
    } else {
      confirmationsHorsPeriodes.push({ id: c.id, periodeDebut: c.periodeDebut, annulee: c.annulee === true, raison: place.raison });
    }
  }
  const parDebutPuisId = <T extends { id: string; periodeDebut: DateCivile }>(a: T, b: T): number => comparerDates(a.periodeDebut, b.periodeDebut) || parId(a, b);
  declarationsHorsPeriodes.sort(parDebutPuisId);
  traitementsHorsPeriodes.sort(parDebutPuisId);
  confirmationsHorsPeriodes.sort(parDebutPuisId);

  // `null` = le report est inconnu : il ne repart que d'une déclaration.
  let stock: PartReport[] | null = [];
  let ouverts: EcartReport[] = [];
  const sorties: BilanPeriodeReport[] = [];

  for (let i = 0; i < periodes.length; i++) {
    const bilan = periodes[i]!;
    const debut = bilan.periode.debut;
    const { historique, retenue } = ordonnerDeclarations(declParPeriode.get(i) ?? []);
    const traitementsActifs = (traitParPeriode.get(i) ?? []).filter((t) => t.annule !== true).sort(parId);
    const confirmee = (confParPeriode.get(i) ?? []).some((c) => c.annulee !== true);
    const propre: Centimes | null = bilan.periode.previsionnelle ? null : bilan.resteLibre;
    const entrantInconnu = stock === null;
    const entrant: PartReport[] = stock === null ? [] : stock.map((p) => ({ ...p }));

    let raison: RaisonReportInconnu | null = null;
    if (propre === null) {
      raison = bilan.periode.previsionnelle ? 'periode-previsionnelle' : bilan.aVerifier ? 'a-verifier' : 'calcul-partiel';
    } else if (stock === null) {
      raison = 'report-precedent-inconnu';
    }

    const ajustements: AjustementReport[] = [];
    const sansEffet: FaitSansEffet[] = [];
    let calcule: Centimes | null = null;
    let ecart: EcartReport | null = null;
    let nouveau: PartReport[] | null;

    if (propre === null || stock === null) {
      // Rien à comparer : une déclaration fait repartir la chaîne sur ce que l'utilisateur dit, sans ajustement ; sinon le report reste inconnu.
      for (const t of traitementsActifs) {
        sansEffet.push({ id: t.id, genre: 'traitement-non-reporte', raison: 'rien-a-comparer' });
      }
      if (retenue !== null) {
        if (retenue.ajustement !== null && retenue.ajustement !== 0) {
          sansEffet.push({ id: retenue.id, genre: 'ajustement-de-declaration', raison: 'rien-a-comparer' });
        }
        nouveau = fusionner([{ origine: debut, montant: retenue.montant, statut: retenue.montant < 0 ? 'deficit' : 'sur' }]);
        raison = null;
      } else {
        nouveau = null;
      }
    } else {
      let parts: PartReport[] = entrant.map((p) => ({ ...p }));
      let deficitPropre = 0;
      if (propre > 0) {
        parts.push({ origine: debut, montant: propre, statut: 'non-confirme' });
      } else if (propre < 0) {
        const absorbe = absorber(parts, -propre);
        parts = absorbe.parts;
        deficitPropre = absorbe.reste;
      }
      // « Ne pas reporter » : au plus le déficit PROPRE de la période ; l'excédent est à vérifier, jamais de l'argent utilisable.
      const demande = traitementsActifs.reduce((t, x) => t + x.montant, 0);
      const annule = Math.min(demande, deficitPropre);
      if (deficitPropre - annule > 0) {
        parts.push({ origine: debut, montant: -(deficitPropre - annule), statut: 'deficit' });
      }
      if (demande - annule > 0) {
        parts.push({ origine: debut, montant: demande - annule, statut: 'a-verifier' });
      }
      for (const t of traitementsActifs) {
        ajustements.push({ id: t.id, genre: 'deficit-non-reporte', montant: t.montant, motif: t.motif });
      }
      parts = fusionner(parts);
      calcule = somme(parts);
      if (retenue !== null) {
        const ajustement = retenue.ajustement ?? 0;
        const soutenu = calcule + ajustement;
        const confirme = retenue.montant;
        const garde = confirme > soutenu ? soutenu : confirme;
        const remplacement: PartReport[] = [];
        if (garde !== 0) {
          remplacement.push({ origine: debut, montant: garde, statut: garde < 0 ? 'deficit' : 'sur' });
        }
        if (confirme < soutenu) {
          remplacement.push({ origine: debut, montant: soutenu - confirme, statut: 'a-verifier' });
        }
        parts = fusionner(remplacement);
        if (ajustement !== 0) {
          ajustements.push({ id: retenue.id, genre: 'declaration', montant: ajustement, motif: retenue.motif as MotifDeclaration });
        }
        if (confirme !== soutenu) {
          ecart = { periodeDebut: debut, confirme, soutenu, ecart: confirme - soutenu, sens: confirme > soutenu ? 'faits-plus-bas' : 'faits-plus-haut' };
        }
      }
      if (confirmee) {
        // « Je confirme ces X € » : la somme à vérifier née dans CETTE période devient sûre, par un geste explicite.
        parts = fusionner(parts.map((p): PartReport => (p.statut === 'a-verifier' && p.origine === debut ? { ...p, statut: 'sur' } : p)));
        if (ecart !== null && ecart.sens === 'faits-plus-haut') {
          ecart = null;
        }
      }
      nouveau = parts;
      // Rien n'est perdu ni doublé : total = ce qui entre + reste libre propre + ajustements. Un défaut ici ne serait jamais présenté comme juste.
      const attendu = somme(entrant) + propre + ajustements.reduce((t, a) => t + a.montant, 0);
      if (somme(parts) !== attendu) {
        nouveau = null;
        raison = 'continuite-rompue';
      }
    }

    if (retenue !== null) {
      ouverts = [];
    }
    if (ecart !== null) {
      ouverts.push(ecart);
    }

    const connu = nouveau !== null;
    const sortant = nouveau === null ? [] : nouveau;
    const total = connu ? somme(sortant) : null;
    const nonConfirme = connu ? sortant.filter((p) => p.statut === 'non-confirme' && comparerDates(p.origine, debut) < 0).reduce((t, p) => t + p.montant, 0) : null;
    const aVerifier = connu ? sortant.filter((p) => p.statut === 'a-verifier').reduce((t, p) => t + p.montant, 0) : null;
    const principal = total !== null && nonConfirme !== null && aVerifier !== null ? total - nonConfirme - aVerifier : null;

    const causes: CauseDeficit[] = [];
    if (propre !== null && propre < 0) {
      const b = bilan.budgets;
      if (b.depensesHorsBudget > 0) {
        causes.push({ code: 'depenses-hors-budget', montant: b.depensesHorsBudget });
      }
      if (b.depassements > 0) {
        causes.push({ code: 'depassements-de-budgets', montant: b.depassements });
      }
      const sortantsDuResteLibre = b.deplacements.liste.filter((d) => d.de.genre === 'reste-libre').reduce((t, d) => t + d.montant, 0);
      if (sortantsDuResteLibre > 0) {
        causes.push({ code: 'deplacements-depuis-le-reste-libre', montant: sortantsDuResteLibre });
      }
    }

    let deplacementsNonCouverts: ReportPeriode['deplacementsNonCouverts'] = null;
    let coupleSiConfirme: Centimes | null = null;
    if (principal !== null && nonConfirme !== null && principal < 0) {
      if (nonConfirme > 0) {
        coupleSiConfirme = Math.min(nonConfirme, -principal);
      }
      const depuisLeResteLibre = bilan.budgets.deplacements.liste.filter((d) => d.de.genre === 'reste-libre');
      const montantDeplace = depuisLeResteLibre.reduce((t, d) => t + d.montant, 0);
      if (montantDeplace > 0) {
        deplacementsNonCouverts = { deplacementIds: depuisLeResteLibre.map((d) => d.id).sort(), montant: Math.min(montantDeplace, -principal) };
      }
    }

    const mention: MentionPeriode | null = bilan.periodeProvisoire
      ? { genre: 'periode-provisoire' }
      : bilan.periode.suiviCommenceLe !== null
        ? { genre: 'suivi-commence-le', date: bilan.periode.suiviCommenceLe }
        : null;

    const continuite: ReportPeriode['continuite'] =
      connu && propre !== null && !entrantInconnu && total !== null
        ? (() => {
            const droite = somme(entrant) + propre + ajustements.reduce((t, a) => t + a.montant, 0);
            return { gauche: total, droite, juste: total === droite };
          })()
        : null;

    const report: ReportPeriode = {
      connu,
      raisonInconnu: connu ? null : raison,
      entrantInconnu,
      entrant,
      sortant: sortant.map((p) => ({ ...p })),
      propre,
      calculeAvantDeclaration: connu ? calcule : null,
      declaration: retenue === null ? null : { ...retenue },
      historique,
      ajustements,
      faitsSansEffet: sansEffet,
      ecart,
      ecartsOuverts: ouverts.map((e) => ({ ...e })),
      ecartNonResolu: ouverts.length > 0 || (aVerifier ?? 0) > 0,
      coupleSiConfirme,
      deplacementsNonCouverts,
      causes,
      mention,
      continuite,
      principal,
      nonConfirme,
      aVerifier,
      total,
      natures: NATURES_DES_MONTANTS_REPORT,
    };
    sorties.push({ ...bilan, report });
    stock = nouveau;
  }

  return { ...resultat, periodes: sorties, declarationsHorsPeriodes, traitementsHorsPeriodes, confirmationsHorsPeriodes };
}

/** Calcule les périodes (temps 2A et 2B) puis y ajoute le report. Les faits du temps 2A et 2B ne sont jamais modifiés. */
export function calculerBilansAvecReport(faits: FaitsMoteur, faitsBudgets: FaitsBudgets, faitsReport: FaitsReport, options: OptionsCalcul): ResultatReport {
  return ajouterReport(calculerBilansAvecBudgets(faits, faitsBudgets, options), faitsReport);
}
