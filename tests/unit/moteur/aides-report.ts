// Aides communes aux tests du temps 2C, lot 2C-1 (report entre périodes, confirmation du reste, déficit, ajustements). Ce fichier n'est pas un test.
// TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).
//
// MÉTHODE « TESTS AVANT PROGRAMMATION » : les chiffres attendus viennent des documents validés (`docs/temps-2c-scenarios.md`,
// `docs/scenarios-etape-2.md`) ou d'un calcul à la main, JAMAIS de la sortie du moteur. Le « modèle de référence » ci-dessous est un second
// calcul, écrit autrement (quatre sommes au lieu d'une liste d'origines) : il sert aux tirages au hasard et ne lit jamais le moteur du report.

import {
  calculerBilansAvecBudgets,
  calculerBilansAvecReport,
  type BilanPeriodeReport,
  type Centimes,
  type DateCivile,
  type DeclarationReste,
  type FaitsBudgets,
  type FaitsMoteur,
  type FaitsReport,
  type MotifDeclaration,
  type MotifDeficitNonReporte,
  type OptionsCalcul,
  type OptionsReport,
  type PartReport,
  type ResultatBudgets,
  type ResultatReport,
  type TraitementDeficit,
} from '../../../src/engine/index';
import { budgetsJeuDeDepart, faitsJeuDeDepart } from './aides-budgets';

/** Début du mois n de 2027. */
export const MOIS = (n: number): DateCivile => `2027-${String(n).padStart(2, '0')}-01`;
const FIN_DE_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** Dernier jour du mois n de 2027. */
export const FIN = (n: number): DateCivile => `2027-${String(n).padStart(2, '0')}-${FIN_DE_MOIS[n - 1]}`;
export const jusquaMois = (n: number): OptionsCalcul => ({ jusquau: FIN(n), aujourdhui: FIN(n) });

/** Une déclaration « il me reste X » : `ajustement` = déclaré − calculé AU MOMENT de la déclaration (figé), `null` = rien à comparer. */
export function declaration(
  id: string,
  periodeDebut: DateCivile,
  montant: Centimes,
  ajustement: Centimes | null,
  options: { motif?: MotifDeclaration | null; faiteLe?: string; annulee?: boolean } = {},
): DeclarationReste {
  return {
    id,
    periodeDebut,
    montant,
    ajustement,
    motif: options.motif === undefined ? (ajustement === null || ajustement === 0 ? null : 'depenses-non-saisies') : options.motif,
    faiteLe: options.faiteLe ?? '2027-12-01T10:00:00Z',
    ...(options.annulee === undefined ? {} : { annulee: options.annulee }),
  };
}

/** « Ne pas reporter ce déficit » (R10.6, troisième façon) : un ajustement visible de montant fixe, avec motif. */
export function nonReporte(id: string, periodeDebut: DateCivile, montant: Centimes, motif: MotifDeficitNonReporte = 'couvert-autrement-hors-kombien', annule?: boolean): TraitementDeficit {
  return { id, periodeDebut, montant, motif, ...(annule === undefined ? {} : { annule }) };
}

/** Le jeu de départ commun : reste libre propre de 322,32 € par mois (revenus 3 500,00 − charges 2 067,68 − budgets 910,00 − épargne 200,00). */
export function jeuDeDepart(supplement: Partial<FaitsBudgets> = {}): { f: FaitsMoteur; b: FaitsBudgets } {
  return { f: faitsJeuDeDepart(), b: { budgets: budgetsJeuDeDepart(), ...supplement } };
}

/** Le calcul complet jusqu'au mois n. Le dernier paramètre, facultatif, sert à demander explicitement un réglage du report (par exemple l'ancien départage par identifiant) ; sans lui, le comportement par défaut du moteur s'applique. */
export function calculerR(f: FaitsMoteur, b: FaitsBudgets, r: FaitsReport, mois: number, optionsReport?: OptionsReport): ResultatReport {
  return optionsReport === undefined
    ? calculerBilansAvecReport(f, b, r, jusquaMois(mois))
    : calculerBilansAvecReport(f, b, r, jusquaMois(mois), optionsReport);
}

export function rapportDe(resultat: ResultatReport, debut: DateCivile): BilanPeriodeReport {
  const bilan = resultat.periodes.find((p) => p.periode.debut === debut);
  if (bilan === undefined) {
    throw new Error(`Aucune période ne commence le ${debut} (périodes : ${resultat.periodes.map((p) => p.periode.debut).join(', ')})`);
  }
  return bilan;
}

export interface Resume {
  principal: Centimes | null;
  nonConfirme: Centimes | null;
  aVerifier: Centimes | null;
  total: Centimes | null;
}

export function resume(resultat: ResultatReport, debut: DateCivile): Resume {
  const { principal, nonConfirme, aVerifier, total } = rapportDe(resultat, debut).report;
  return { principal, nonConfirme, aVerifier, total };
}

/** Comme `sansHistorique`, et sans l'instant des déclarations (deux déclarations identiques faites à des instants différents donnent les mêmes chiffres). */
export function sansInstants(resultat: ResultatReport): unknown {
  return JSON.parse(JSON.stringify(sansHistorique(resultat), (cle, valeur: unknown) => (cle === 'faiteLe' ? undefined : valeur))) as unknown;
}

export const partsDe = (parts: readonly PartReport[]): string[] => parts.map((p) => `${p.origine}|${p.statut}|${p.montant}`).sort();

/** Le résultat sans ce qui n'est QUE l'historique des déclarations (pour comparer « annulée » et « jamais saisie »). */
export function sansHistorique(resultat: ResultatReport): unknown {
  return JSON.parse(
    JSON.stringify(resultat, (cle, valeur: unknown) => (cle === 'historique' || cle === 'declarationsHorsPeriodes' || cle === 'traitementsHorsPeriodes' || cle === 'confirmationsHorsPeriodes' ? undefined : valeur)),
  ) as unknown;
}

// ───────────────────────────── Le modèle de référence (quatre sommes, pas de liste d'origines) ─────────────────────────────

export interface EntreeReference {
  /** Reste libre propre de la période (donné par le moteur des temps 2A et 2B), `null` = calcul partiel ou « à vérifier ». */
  propre: Centimes | null;
  declaration?: { montant: Centimes; ajustement: Centimes | null };
  /** Montants « ne pas reporter » de la période. */
  nonReportes?: Centimes[];
  /** « Je confirme ces X € » pour la période. */
  confirmeEcart?: boolean;
}

export interface SortieReference {
  principal: Centimes | null;
  nonConfirme: Centimes | null;
  aVerifier: Centimes | null;
  total: Centimes | null;
  /** Confirmé − soutenu par les faits, 0 = aucun écart. */
  ecart: Centimes;
  calcule: Centimes | null;
}

/**
 * Le report avec QUATRE SOMMES : S = parts sûres (positives), N = déficits (négatifs, sans statut), C = parts non confirmées des périodes
 * précédentes, V = sommes à vérifier. Un déficit absorbe d'abord S, puis devient une part de N ; C et V ne sont JAMAIS consommés par un
 * déficit ; une déclaration remplace tout ; un report inconnu reste inconnu jusqu'à une déclaration (R-C4).
 */
export function simulerReference(entrees: readonly EntreeReference[]): SortieReference[] {
  const sorties: SortieReference[] = [];
  let sure = 0;
  let deficits = 0;
  let nonConfirme = 0;
  let aVerifier = 0;
  let inconnu = false;
  for (const e of entrees) {
    if (inconnu || e.propre === null) {
      if (e.declaration !== undefined) {
        // Rien à comparer : la chaîne repart de ce que l'utilisateur dit (sûr s'il est positif, déficit s'il est négatif), sans ajustement ni écart.
        sure = Math.max(e.declaration.montant, 0);
        deficits = Math.min(e.declaration.montant, 0);
        nonConfirme = 0;
        aVerifier = 0;
        inconnu = false;
        sorties.push({ principal: e.declaration.montant, nonConfirme: 0, aVerifier: 0, total: e.declaration.montant, ecart: 0, calcule: null });
      } else {
        inconnu = true;
        sorties.push({ principal: null, nonConfirme: null, aVerifier: null, total: null, ecart: 0, calcule: null });
      }
      continue;
    }
    let propre = 0;
    let nouveauDeficit = 0;
    if (e.propre >= 0) {
      propre = e.propre;
    } else {
      const manque = -e.propre;
      const absorbe = Math.min(sure, manque);
      sure -= absorbe;
      nouveauDeficit = manque - absorbe;
      deficits -= nouveauDeficit;
    }
    let verifieCetteFois = 0;
    for (const montant of e.nonReportes ?? []) {
      const annule = Math.min(montant, nouveauDeficit);
      nouveauDeficit -= annule;
      deficits += annule;
      verifieCetteFois += montant - annule;
    }
    aVerifier += verifieCetteFois;
    const calcule = sure + deficits + nonConfirme + propre + aVerifier;
    let ecart = 0;
    if (e.declaration !== undefined) {
      const soutenu = calcule + (e.declaration.ajustement ?? 0);
      const confirme = e.declaration.montant;
      const garde = confirme > soutenu ? soutenu : confirme;
      sure = Math.max(garde, 0);
      deficits = Math.min(garde, 0);
      nonConfirme = 0;
      propre = 0;
      aVerifier = 0;
      verifieCetteFois = 0;
      if (confirme < soutenu) {
        aVerifier = soutenu - confirme;
        verifieCetteFois = aVerifier;
      }
      ecart = confirme - soutenu;
    }
    if (e.confirmeEcart === true) {
      sure += verifieCetteFois;
      aVerifier -= verifieCetteFois;
      if (ecart < 0) {
        ecart = 0;
      }
    }
    const total = sure + deficits + nonConfirme + propre + aVerifier;
    sorties.push({ principal: total - nonConfirme - aVerifier, nonConfirme, aVerifier, total, ecart, calcule });
    nonConfirme += propre; // la part propre de cette période devient du report non confirmé pour la suivante
  }
  return sorties;
}

/** Le départage de deux déclarations d'une même période : l'ancien (instant puis identifiant) ou l'ordre d'enregistrement (par défaut du moteur depuis le 13 décembre 2026). */
export type Departage = 'identifiant' | 'enregistrement';

/**
 * Le départage de référence d'une période : la déclaration retenue (ou `undefined`) et, pour l'ordre d'enregistrement, les identifiants des déclarations
 * AMBIGUËS (à égalité pour la dernière place : aucune n'est retenue). Écrit autrement que le moteur : candidats explicites, aucun tri.
 * Ordre d'enregistrement : toutes les déclarations non annulées numérotées → le numéro le plus élevé ; sinon l'instant le plus récent, et à instant égal
 * le numéro le plus élevé SI toutes celles qui sont à égalité sont numérotées ; ce que rien ne départage est ambigu.
 */
export function departagerReference(declarations: readonly DeclarationReste[], debut: DateCivile, departage: Departage = 'identifiant'): { retenue: DeclarationReste | undefined; ambigues: string[] } {
  const actives = declarations.filter((d) => d.periodeDebut === debut && d.annulee !== true);
  if (departage === 'identifiant') {
    const retenue = [...actives].sort((a, b) => (a.faiteLe < b.faiteLe ? 1 : a.faiteLe > b.faiteLe ? -1 : a.id < b.id ? 1 : -1))[0];
    return { retenue, ambigues: [] };
  }
  if (actives.length === 0) {
    return { retenue: undefined, ambigues: [] };
  }
  const numerote = (d: DeclarationReste): boolean => d.rang !== undefined && d.rang !== null;
  const lesPlusHautsParNumero = (liste: readonly DeclarationReste[]): DeclarationReste[] => liste.filter((d) => liste.every((e) => (e.rang ?? 0) <= (d.rang ?? 0)));
  let candidats: DeclarationReste[];
  if (actives.every(numerote)) {
    candidats = lesPlusHautsParNumero(actives);
  } else {
    const plusRecentes = actives.filter((d) => actives.every((e) => e.faiteLe <= d.faiteLe));
    candidats = plusRecentes.length > 1 && plusRecentes.every(numerote) ? lesPlusHautsParNumero(plusRecentes) : plusRecentes;
  }
  return candidats.length === 1 ? { retenue: candidats[0], ambigues: [] } : { retenue: undefined, ambigues: candidats.map((d) => d.id).sort() };
}

/** La déclaration retenue d'une période : la plus récente non annulée (puis l'identifiant le plus grand), ou selon l'ordre d'enregistrement si on le demande. */
export function declarationRetenue(declarations: readonly DeclarationReste[], debut: DateCivile, departage: Departage = 'identifiant'): DeclarationReste | undefined {
  return departagerReference(declarations, debut, departage).retenue;
}

/** Les entrées du modèle de référence, tirées des faits et du reste libre propre que le moteur donne pour chaque période. */
export function entreesDeReference(resultat: ResultatReport, r: FaitsReport, departage: Departage = 'identifiant'): EntreeReference[] {
  return resultat.periodes.map((bilan) => {
    const debut = bilan.periode.debut;
    const retenue = declarationRetenue(r.declarations ?? [], debut, departage);
    return {
      propre: bilan.periode.previsionnelle ? null : bilan.resteLibre,
      // Une déclaration sur une période PRÉVISIONNELLE n'est jamais appliquée (elle est gardée à part) : le modèle ne la voit pas.
      ...(retenue === undefined || bilan.periode.previsionnelle ? {} : { declaration: { montant: retenue.montant, ajustement: retenue.ajustement } }),
      nonReportes: (r.traitementsDeficit ?? []).filter((t) => t.periodeDebut === debut && t.annule !== true).map((t) => t.montant),
      confirmeEcart: (r.confirmationsEcart ?? []).some((c) => c.periodeDebut === debut && c.annulee !== true),
    };
  });
}

/** Compare le résultat au modèle de référence, période par période. Rend la liste des écarts (vide = identiques). */
export function comparerAvecReference(resultat: ResultatReport, r: FaitsReport, departage: Departage = 'identifiant'): string[] {
  const attendu = simulerReference(entreesDeReference(resultat, r, departage));
  const problemes: string[] = [];
  resultat.periodes.forEach((bilan, i) => {
    const a = attendu[i]!;
    const rep = bilan.report;
    const nom = `période ${bilan.periode.debut}`;
    if (rep.principal !== a.principal) problemes.push(`${nom} : principal ${String(rep.principal)} au lieu de ${String(a.principal)}`);
    if (rep.nonConfirme !== a.nonConfirme) problemes.push(`${nom} : non confirmé ${String(rep.nonConfirme)} au lieu de ${String(a.nonConfirme)}`);
    if (rep.aVerifier !== a.aVerifier) problemes.push(`${nom} : à vérifier ${String(rep.aVerifier)} au lieu de ${String(a.aVerifier)}`);
    if (rep.total !== a.total) problemes.push(`${nom} : total ${String(rep.total)} au lieu de ${String(a.total)}`);
    if (rep.calculeAvantDeclaration !== a.calcule && a.calcule !== null) problemes.push(`${nom} : calculé ${String(rep.calculeAvantDeclaration)} au lieu de ${String(a.calcule)}`);
    const ecart = rep.ecart === null ? 0 : rep.ecart.ecart;
    if (ecart !== a.ecart) problemes.push(`${nom} : écart ${ecart} au lieu de ${a.ecart}`);
  });
  return problemes;
}

// ───────────────────────────── Les contrôles « rien de perdu, rien de doublé, rien de caché » ─────────────────────────────

const MOTS_INTERDITS = [/en banque/i, /sur (votre|ton|le) compte/i, /solde bancaire/i, /argent présent/i];

/**
 * Les vérités qui doivent tenir quels que soient les faits (à refaire après CHAQUE calcul). Elles ne recalculent pas le report : elles
 * vérifient la conservation au centime, les signes, les statuts, la continuité entre deux périodes, l'historique et le zéro faux.
 */
export interface OptionsControles {
  /** Le résultat du moteur des budgets, s'il est déjà calculé (évite de le recalculer des milliers de fois). */
  sansReport?: ResultatBudgets;
  /** Faux : ne compare pas chaque période du report à celle du moteur des budgets (coûteux ; fait une fois par monde dans les tirages). */
  comparer2A2B?: boolean;
  /** Le départage de référence des déclarations d'une même période (défaut : l'ancien, par identifiant). */
  departage?: Departage;
}

export function verifierInvariantsReport(
  f: FaitsMoteur,
  b: FaitsBudgets,
  r: FaitsReport,
  resultat: ResultatReport,
  options: OptionsCalcul,
  controles: OptionsControles = {},
): string[] {
  const problemes: string[] = [];
  const periodes = resultat.periodes;
  const comparer2A2B = controles.comparer2A2B !== false;
  const departage: Departage = controles.departage ?? 'identifiant';
  // Une ambiguïté reste ouverte jusqu'à la prochaine période qui a une déclaration retenue (modèle écrit à part du moteur).
  let ambiguiteOuverte = false;
  const sansReport = comparer2A2B ? (controles.sansReport ?? calculerBilansAvecBudgets(f, b, options)) : null;
  let precedent: BilanPeriodeReport | null = null;
  for (const bilan of periodes) {
    const rep = bilan.report;
    const nom = `période ${bilan.periode.debut}`;
    const montants: (number | null)[] = [rep.principal, rep.nonConfirme, rep.aVerifier, rep.total, rep.propre, rep.calculeAvantDeclaration];
    for (const part of [...rep.entrant, ...rep.sortant]) {
      montants.push(part.montant);
    }
    for (const a of rep.ajustements) {
      montants.push(a.montant);
    }
    if (montants.some((m) => m !== null && !Number.isSafeInteger(m))) {
      problemes.push(`${nom} : un montant n'est pas un nombre entier de centimes`);
    }
    // Un report inconnu n'est JAMAIS un zéro : tous les totaux sont absents ensemble ou présents ensemble.
    const nulls = [rep.principal, rep.nonConfirme, rep.aVerifier, rep.total].filter((m) => m === null).length;
    if (nulls !== 0 && nulls !== 4) {
      problemes.push(`${nom} : les montants du report sont à moitié connus`);
    }
    if (rep.connu !== (nulls === 0)) {
      problemes.push(`${nom} : « connu » ne dit pas la vérité`);
    }
    if (rep.connu && rep.principal !== null && rep.nonConfirme !== null && rep.aVerifier !== null && rep.total !== null) {
      if (rep.principal + rep.nonConfirme + rep.aVerifier !== rep.total) {
        problemes.push(`${nom} : principal + non confirmé + à vérifier ≠ total`);
      }
      const somme = rep.sortant.reduce((total, p) => total + p.montant, 0);
      if (somme !== rep.total) {
        // Le total d'une période est la somme de ce qui en sort, la part propre positive comprise.
        problemes.push(`${nom} : la somme de ce qui sort (${somme}) n'est pas le total (${rep.total})`);
      }
      const ncAvant = rep.sortant.filter((p) => p.statut === 'non-confirme' && p.origine < bilan.periode.debut).reduce((t, p) => t + p.montant, 0);
      if (ncAvant !== rep.nonConfirme) {
        problemes.push(`${nom} : le non confirmé n'est pas la somme des parts non confirmées des périodes précédentes`);
      }
      const verifier = rep.sortant.filter((p) => p.statut === 'a-verifier').reduce((t, p) => t + p.montant, 0);
      if (verifier !== rep.aVerifier) {
        problemes.push(`${nom} : « à vérifier » n'est pas la somme des parts à vérifier`);
      }
      // Continuité (R-C6, P-20) : rien n'est perdu ni doublé entre deux périodes connues.
      if (precedent?.report.total !== null && precedent?.report.total !== undefined && rep.propre !== null) {
        const ajust = rep.ajustements.reduce((t, a) => t + a.montant, 0);
        if (rep.total !== precedent.report.total + rep.propre + ajust) {
          problemes.push(`${nom} : continuité rompue (total ${rep.total}, attendu ${precedent.report.total + rep.propre + ajust})`);
        }
      }
    }
    // Signes et statuts.
    for (const part of rep.sortant) {
      if (part.montant === 0) problemes.push(`${nom} : une part de montant nul`);
      if (part.statut === 'deficit' && part.montant >= 0) problemes.push(`${nom} : un déficit positif`);
      if (part.statut !== 'deficit' && part.montant < 0) problemes.push(`${nom} : une part négative qui a un statut`);
      if (part.statut === 'sur') {
        const retenue = declarationRetenue(r.declarations ?? [], part.origine, departage);
        const confirmee = (r.confirmationsEcart ?? []).some((c) => c.periodeDebut === part.origine && c.annulee !== true);
        if (retenue === undefined && !confirmee) {
          problemes.push(`${nom} : une part sûre (origine ${part.origine}) sans déclaration ni confirmation`);
        }
      }
    }
    // Une seule part par (origine, statut) : les parts de même origine et de même statut sont réunies, jamais en double.
    const clesParts = rep.sortant.map((p) => `${p.origine}|${p.statut}`);
    if (new Set(clesParts).size !== clesParts.length) {
      problemes.push(`${nom} : deux parts ont la même origine et le même statut (elles doivent être réunies)`);
    }
    // Écarts : ouverts tant qu'aucune déclaration retenue d'une période POSTÉRIEURE (ou de la même période, plus récente) ne les remplace.
    const ouverts: unknown[] = [];
    for (const q of periodes.slice(0, periodes.indexOf(bilan) + 1)) {
      if (q.report.ecart === null) continue;
      const absorbe = periodes
        .slice(periodes.indexOf(q) + 1, periodes.indexOf(bilan) + 1)
        .some((x) => declarationRetenue(r.declarations ?? [], x.periode.debut, departage) !== undefined);
      if (!absorbe) ouverts.push(q.report.ecart);
    }
    if (JSON.stringify(ouverts) !== JSON.stringify(rep.ecartsOuverts)) {
      problemes.push(`${nom} : la liste des écarts ouverts n'est pas celle que disent les déclarations`);
    }
    const departageDeLaPeriode = bilan.periode.previsionnelle ? { retenue: undefined, ambigues: [] as string[] } : departagerReference(r.declarations ?? [], bilan.periode.debut, departage);
    if (departageDeLaPeriode.retenue !== undefined) {
      ambiguiteOuverte = false;
    }
    if (departageDeLaPeriode.ambigues.length > 0) {
      ambiguiteOuverte = true;
    }
    if (rep.ecartNonResolu !== (rep.ecartsOuverts.length > 0 || (rep.aVerifier ?? 0) > 0 || ambiguiteOuverte)) {
      problemes.push(`${nom} : « écart non résolu » ne dit pas la vérité`);
    }
    // Ce que la période reçoit est ce que la précédente a donné.
    if (precedent !== null && !rep.entrantInconnu && partsDe(rep.entrant).join() !== partsDe(precedent.report.sortant).join()) {
      problemes.push(`${nom} : ce qui entre n'est pas ce qui est sorti de la période précédente`);
    }
    // L'historique garde TOUTES les déclarations de la période, annulées ou remplacées comprises (sauf une période prévisionnelle : gardées à part).
    const attendues = bilan.periode.previsionnelle
      ? []
      : (r.declarations ?? []).filter((d) => d.periodeDebut === bilan.periode.debut).map((d) => d.id).sort();
    const gardees = rep.historique.map((h) => h.declaration.id).sort();
    if (attendues.join() !== gardees.join()) {
      problemes.push(`${nom} : l'historique ne garde pas toutes les déclarations (${gardees.join(',')} au lieu de ${attendues.join(',')})`);
    }
    // La déclaration retenue est la plus récente non annulée, et seulement elle.
    const retenueFaits = bilan.periode.previsionnelle ? undefined : declarationRetenue(r.declarations ?? [], bilan.periode.debut, departage);
    if ((rep.declaration?.id ?? null) !== (retenueFaits?.id ?? null)) {
      problemes.push(`${nom} : la déclaration retenue n'est pas la plus récente non annulée`);
    }
    for (const h of rep.historique) {
      const fait = (r.declarations ?? []).find((d) => d.id === h.declaration.id);
      if (fait === undefined || fait.montant !== h.declaration.montant || fait.ajustement !== h.declaration.ajustement) {
        problemes.push(`${nom} : une déclaration de l'historique a changé`);
      }
    }
    // Les temps 2A et 2B ne sont JAMAIS modifiés par le report.
    const avant = sansReport?.periodes.find((p) => p.periode.debut === bilan.periode.debut);
    if (avant !== undefined) {
      const { report: _report, ...reste } = bilan;
      if (JSON.stringify(reste) !== JSON.stringify(avant)) {
        problemes.push(`${nom} : le report a modifié un chiffre du moteur des budgets`);
      }
    }
    // Les mots interdits (aucun solde bancaire inventé).
    if (MOTS_INTERDITS.some((m) => m.test(JSON.stringify(rep)))) {
      problemes.push(`${nom} : un mot interdit (« en banque »…)`);
    }
    precedent = bilan;
  }
  return problemes;
}

/** Tous les contrôles : les vérités qui tiennent toujours + la comparaison avec le modèle de référence. Vide = tout est juste. */
export function controlerTout(
  f: FaitsMoteur,
  b: FaitsBudgets,
  r: FaitsReport,
  resultat: ResultatReport,
  options: OptionsCalcul,
  controles: OptionsControles = {},
): string[] {
  return [...verifierInvariantsReport(f, b, r, resultat, options, controles), ...comparerAvecReference(resultat, r, controles.departage ?? 'identifiant')];
}

/** Un résultat gelé : si le moteur écrit dans ses entrées, le test échoue. */
export function geler<T>(x: T): T {
  if (x !== null && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const valeur of Object.values(x as Record<string, unknown>)) {
      geler(valeur);
    }
  }
  return x;
}

/** Le même calcul de graines que les tests de chaînes du temps 2B-4. */
export function melangeur(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
