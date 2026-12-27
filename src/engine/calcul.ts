// Calcul d'une période : lignes de revenus et de charges, totaux, reste libre « propre », avertissements.
// Temps 2A : revenus (R1), périodes (R2), charges et crédits (R3). Les budgets, les dépenses, le report,
// les provisions, l'épargne réelle et la fiabilité « certain / probable / insuffisant » viennent aux temps 2B et 2C.
//
// Principes appliqués ici :
//  - une échéance = une ligne ; prévue puis réelle sur la MÊME ligne, jamais comptée deux fois (P2, C1) ;
//  - la date nominale choisit la période ; la date réelle ne la change pas (sauf choix visible de l'utilisateur) ;
//  - un montant inconnu n'est JAMAIS compté pour zéro : calcul partiel, sans montant unique (P4, R11) ;
//  - un zéro connu est un montant : il se calcule ;
//  - un versement sans échéance devient une ligne « non prévue » : jamais perdu, jamais compté deux fois (C1) ;
//  - le moteur ne devine rien, ne lisse rien, ne déplace rien tout seul.

import {
  ajouterJours,
  comparerDates,
  differenceEnJours,
  indexDuMois,
  lireDate,
  libelleDate,
  moisDepuisIndex,
  type DateCivile,
} from './dates.ts';
import { genererEcheances, lireCleEcheance, type Echeance } from './echeances.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import {
  ajouterPeriodesPrevisionnelles,
  genererPeriodes,
  indexPeriodeContenant,
  SEUIL_PERIODE_COURTE,
  SEUIL_PERIODE_LONGUE,
  type EcheancePrincipaleAttendue,
} from './periodes.ts';
import type {
  Anomalie,
  Avertissement,
  BilanPeriode,
  CandidatRapprochement,
  CategorieFaits,
  Centimes,
  CompletudeFaits,
  DeclarationCompletude,
  EtatCompletude,
  EtatLigne,
  FaitsMoteur,
  Incoherence,
  Ligne,
  ManqueLigne,
  NatureRegle,
  OptionsCalcul,
  Periode,
  Rapprochement,
  RapprochementDepense,
  RegleRecurrente,
  RentreeOccasionnelle,
  ResultatMoteur,
  StatutEcheance,
  Versement,
  ZeroConnu,
} from './types.ts';

/**
 * Au-delà du dernier jour calculé, les échéances restent générées sur cette marge (en jours) : un versement rattaché à une
 * échéance un peu plus tardive (payée d'avance) retrouve son échéance, et le résultat d'une période ne dépend jamais de
 * la durée demandée. 400 jours couvrent une fréquence annuelle.
 */
const MARGE_ECHEANCES_EN_JOURS = 800;

/** Écart minimal (en jours) dans lequel une échéance voisine peut être SUGGÉRÉE pour un rattachement (seuil provisoire, D-A4). */
const RAYON_RAPPROCHEMENT_MINIMAL = 45;

/**
 * Au-delà du rayon, une échéance voisine restée libre est quand même PROPOSÉE (jamais suggérée) : un rattachement incertain
 * ne doit jamais produire un reste libre trompeur (demande du 8 décembre 2026). Une année suffit pour toute fréquence
 * (annuelle comprise) et reste très en deçà de la marge d'échéances, donc le résultat ne dépend pas de la durée demandée.
 */
export const DISTANCE_MAXIMALE_RAPPROCHEMENT = 366;

/**
 * Saisie sans rattachement (K13) : une échéance attendue peut doubler une saisie à la main quand sa date nominale est à moins de
 * 45 jours de la date saisie (seuil provisoire, comme le rayon des échéances voisines)…
 */
export const RAYON_SAISIE_SANS_RATTACHEMENT = 45;
/**
 * … et que les montants se ressemblent : à 15 % près pour un montant exact, à 40 % près pour un montant approximatif ; un
 * montant prévu inconnu ne permet pas d'écarter le doute. Seuils provisoires, à confirmer avec l'écran de saisie.
 */
const TOLERANCE_MONTANT_EXACT_EN_POURCENT = 15;
const TOLERANCE_MONTANT_APPROXIMATIF_EN_POURCENT = 40;
/** Une suggestion exige en plus un seul candidat, à 15 jours au plus, et un montant à 5 % près. */
const ECART_MAXIMAL_SUGGESTION_EN_JOURS = 15;
const TOLERANCE_MONTANT_SUGGESTION_EN_POURCENT = 5;

/**
 * Pour ranger une échéance qui « va à la période suivante » (ou « précédente »), le moteur connaît toujours la période
 * située juste APRÈS le dernier jour demandé : elle sert à placer les lignes, jamais à les afficher. Ainsi le résultat d'une
 * période ne dépend pas de la durée demandée. 62 jours : au moins une période de plus, quel que soit le réglage.
 */
const JOURS_DE_PERIODE_SUPPLEMENTAIRE = 62;

const CATEGORIES: readonly CategorieFaits[] = ['revenus', 'charges', 'epargne', 'budgets'];
const ETATS_COMPLETUDE: readonly EtatCompletude[] = ['complete', 'a-completer', 'je-ne-sais-pas', 'prefere-ne-pas-repondre', 'plus-tard'];

/** Les quatre catégories déclarées « complètes » (« c'est tout » ou « aucun »). À n'utiliser que si l'utilisateur l'a dit. */
export function toutesCompletes(): Record<CategorieFaits, EtatCompletude> {
  return { revenus: 'complete', charges: 'complete', epargne: 'complete', budgets: 'complete' };
}

/** Les déclarations de complétude, validées : un état sans date (valable pour toutes les périodes) ou des déclarations datées. */
type DeclarationsCompletude = Record<CategorieFaits, EtatCompletude | readonly DeclarationCompletude[]>;

function lireCompletude(declaree: CompletudeFaits | undefined): DeclarationsCompletude {
  for (const cle of Object.keys(declaree ?? {})) {
    if (!CATEGORIES.includes(cle as CategorieFaits)) {
      throw new ErreurMoteur(`Catégorie de complétude inconnue (${cle}).`);
    }
  }
  const resultat = { revenus: 'a-completer', charges: 'a-completer', epargne: 'a-completer', budgets: 'a-completer' } as DeclarationsCompletude;
  for (const categorie of CATEGORIES) {
    const declaration = declaree?.[categorie];
    if (declaration === undefined) {
      continue; // par défaut : « à compléter » (R19.3)
    }
    if (typeof declaration === 'string') {
      if (!ETATS_COMPLETUDE.includes(declaration)) {
        throw new ErreurMoteur(`État de complétude inconnu pour « ${categorie} » (${String(declaration)}).`);
      }
      resultat[categorie] = declaration;
      continue;
    }
    if (!Array.isArray(declaration)) {
      throw new ErreurMoteur(`La complétude de « ${categorie} » est un état, ou une liste de déclarations datées.`);
    }
    for (const element of declaration) {
      if (element === null || typeof element !== 'object' || !ETATS_COMPLETUDE.includes(element.etat)) {
        throw new ErreurMoteur(`État de complétude inconnu pour « ${categorie} » (${String((element as { etat?: unknown } | null)?.etat)}).`);
      }
      lireDate(element.depuis, `Complétude de « ${categorie} » (date d'effet)`);
    }
    resultat[categorie] = declaration;
  }
  return resultat;
}

/** Quand deux déclarations datées portent le même jour, la plus PRUDENTE l'emporte (jamais « complet » par hasard d'ordre). */
const ORDRE_DE_PRUDENCE: readonly EtatCompletude[] = ['a-completer', 'je-ne-sais-pas', 'plus-tard', 'prefere-ne-pas-repondre'];

/**
 * L'état de chaque catégorie pour UNE période. Sans date : le même pour toutes. Avec des déclarations datées : celle en vigueur
 * à la FIN de la période (une déclaration du jour s'applique à la période qui la contient, pas à celles déjà terminées) ;
 * aucune déclaration applicable : « à compléter ». Ne dépend jamais de l'ordre des déclarations.
 */
function completudePourPeriode(declarations: DeclarationsCompletude, periode: Periode): Record<CategorieFaits, EtatCompletude> {
  const resultat = {} as Record<CategorieFaits, EtatCompletude>;
  for (const categorie of CATEGORIES) {
    const declaration = declarations[categorie];
    if (typeof declaration === 'string') {
      resultat[categorie] = declaration;
      continue;
    }
    const applicables = declaration.filter((d) => comparerDates(d.depuis, periode.fin) < 0);
    if (applicables.length === 0) {
      resultat[categorie] = 'a-completer';
      continue;
    }
    const dernier = applicables.reduce((jour, d) => (comparerDates(d.depuis, jour) > 0 ? d.depuis : jour), applicables[0]?.depuis ?? periode.debut);
    const etats = applicables.filter((d) => d.depuis === dernier).map((d) => d.etat);
    resultat[categorie] = ORDRE_DE_PRUDENCE.find((etat) => etats.includes(etat)) ?? 'complete';
  }
  return resultat;
}

const ORDRE_NATURE: Record<NatureRegle, number> = { revenu: 0, credit: 1, charge: 2, epargne: 3 };

const NOMBRES_EN_LETTRES = ['aucune', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];

function nombreEnLettres(n: number): string {
  return NOMBRES_EN_LETTRES[n] ?? String(n);
}

function somme(valeurs: readonly number[]): number {
  return valeurs.reduce((total, valeur) => total + valeur, 0);
}

// ---------------------------------------------------------------------------------------------------------------
// Vérification des faits reçus
// ---------------------------------------------------------------------------------------------------------------

interface FaitsVerifies {
  versements: Versement[];
  rentrees: RentreeOccasionnelle[];
  statuts: Map<string, StatutEcheance>;
  completude: DeclarationsCompletude;
  /** Éléments que l'utilisateur a confirmés comme distincts de toute échéance attendue. */
  distincts: ReadonlySet<string>;
  anomalies: Anomalie[];
}

/** @internal Validation commune, également utilisée par la lecture calendaire R-C12. */
export function verifierFaits(faits: FaitsMoteur): FaitsVerifies {
  lireDate(faits.debutSuivi, 'Début du suivi');
  const anomalies: Anomalie[] = [];

  const identifiants = new Set<string>();
  for (const regle of faits.regles) {
    if (identifiants.has(regle.id)) {
      throw new ErreurMoteur(`Deux règles portent le même identifiant (${regle.id}).`);
    }
    identifiants.add(regle.id);
  }

  const versements: Versement[] = [];
  const vus = new Set<string>();
  for (const versement of faits.versements ?? []) {
    if (vus.has(versement.id)) {
      anomalies.push({
        code: 'versement-en-double',
        message: `Le versement ${versement.id} est présent deux fois : la seconde copie est ignorée (un versement ne compte qu'une fois).`,
        versementId: versement.id,
      });
      continue;
    }
    vus.add(versement.id);
    lireDate(versement.dateReelle, 'Versement (date réelle)');
    verifierCentimes(versement.montant, 'Versement');
    if (versement.montant <= 0) {
      throw new ErreurMoteur('Un versement est toujours un montant positif (le sens vient de la nature de la ligne).');
    }
    versements.push(versement);
  }

  const rentrees: RentreeOccasionnelle[] = [];
  const rentreesVues = new Set<string>();
  for (const rentree of faits.rentreesOccasionnelles ?? []) {
    if (rentreesVues.has(rentree.id)) {
      throw new ErreurMoteur(`Deux rentrées occasionnelles portent le même identifiant (${rentree.id}).`);
    }
    rentreesVues.add(rentree.id);
    lireDate(rentree.dateReelle, 'Rentrée occasionnelle (date réelle)');
    verifierCentimes(rentree.montant, 'Rentrée occasionnelle');
    if (rentree.montant <= 0) {
      throw new ErreurMoteur('Une rentrée occasionnelle est un montant positif.');
    }
    rentrees.push(rentree);
  }

  const statuts = new Map<string, StatutEcheance>();
  for (const statut of faits.statuts ?? []) {
    if (statuts.has(statut.cle)) {
      throw new ErreurMoteur(`Deux statuts décrivent la même échéance (${statut.cle}).`);
    }
    if (statut.montant !== undefined && statut.montant !== null) {
      verifierCentimes(statut.montant, 'Montant « ce mois uniquement »');
      if (statut.montant < 0) {
        throw new ErreurMoteur('Un montant n\'est jamais négatif.');
      }
    }
    if (statut.dateNominale !== undefined) {
      lireDate(statut.dateNominale, 'Date déplacée d\'une échéance');
    }
    statuts.set(statut.cle, statut);
  }
  const distincts = new Set<string>();
  for (const identifiant of faits.elementsDistincts ?? []) {
    if (typeof identifiant !== 'string' || identifiant === '') {
      throw new ErreurMoteur('Un élément confirmé comme distinct est désigné par son identifiant (un texte non vide).');
    }
    distincts.add(identifiant);
  }
  return { versements, rentrees, statuts, completude: lireCompletude(faits.completude), distincts, anomalies };
}

// ---------------------------------------------------------------------------------------------------------------
// Construction d'une ligne
// ---------------------------------------------------------------------------------------------------------------

function construireLigneEcheance(
  echeance: Echeance,
  statut: StatutEcheance | undefined,
  versements: readonly Versement[],
  periode: Periode,
  anomalies: Anomalie[],
): Ligne {
  const montantPrevu = statut !== undefined && statut.montant !== undefined ? statut.montant : echeance.montantPrevu;
  const precision = statut?.precision ?? echeance.precision;
  const recu = somme(versements.map((v) => v.montant));
  const datesReelles = versements.map((v) => v.dateReelle).sort(comparerDates);

  let etat: EtatLigne;
  let compte: Centimes | null;
  if (versements.length === 0) {
    if (statut?.nonVerse === true) {
      etat = 'non-verse';
      compte = 0;
    } else if (montantPrevu === null) {
      etat = 'inconnu';
      compte = null;
    } else {
      etat = precision === 'approximatif' ? 'estime' : 'attendu';
      compte = montantPrevu;
    }
  } else {
    if (statut?.nonVerse === true) {
      anomalies.push({
        code: 'non-verse-mais-recu',
        message: `L'échéance « ${echeance.libelle} » du ${libelleDate(echeance.dateNominale)} est déclarée non versée alors qu'un versement existe : le versement l'emporte.`,
        cle: echeance.cle,
      });
    }
    if (statut?.complete === true) {
      etat = 'recu-paye';
      compte = recu;
    } else if (montantPrevu === null) {
      // Le total attendu est inconnu : on ne compte que ce qui est réellement arrivé, et on signale ce qui manque.
      etat = 'partiel';
      compte = recu;
    } else if (recu >= montantPrevu) {
      etat = 'recu-paye';
      compte = recu;
    } else {
      // Reçu en plusieurs fois : la ligne compte le plus grand du prévu et du déjà reçu, jusqu'à « c'est complet ».
      etat = 'partiel';
      compte = Math.max(montantPrevu, recu);
    }
  }

  const horsPeriode = datesReelles.some((d) => comparerDates(d, periode.debut) < 0 || comparerDates(d, periode.fin) >= 0);
  return {
    id: echeance.cle,
    origine: 'echeance',
    regleId: echeance.regleId,
    libelle: echeance.libelle,
    nature: echeance.nature,
    personne: echeance.personne,
    dateNominale: echeance.dateNominale,
    dateNominaleInitiale: echeance.dateInitiale,
    jourApproximatif: echeance.jourApproximatif,
    etat,
    montantPrevu,
    precisionPrevue: montantPrevu === null ? null : precision,
    montantRecu: recu,
    montantCompte: compte,
    informative: echeance.informative,
    versementIds: versements.map((v) => v.id).sort(),
    datesReelles,
    recuHorsPeriode: horsPeriode,
    rattachement: statut?.rattachement ?? null,
  };
}

function construireLigneNonPrevue(versement: Versement, regle: RegleRecurrente | undefined, nature: NatureRegle): Ligne {
  return {
    id: `versement:${versement.id}`,
    origine: 'non-prevue',
    regleId: regle?.id ?? null,
    libelle: versement.libelle ?? regle?.libelle ?? 'Non prévu',
    nature,
    personne: versement.personne ?? regle?.personne ?? null,
    dateNominale: null,
    dateNominaleInitiale: null,
    jourApproximatif: false,
    etat: 'recu-paye',
    montantPrevu: null,
    precisionPrevue: null,
    montantRecu: versement.montant,
    montantCompte: versement.montant,
    informative: regle?.informative === true,
    versementIds: [versement.id],
    datesReelles: [versement.dateReelle],
    recuHorsPeriode: false,
    rattachement: null,
  };
}

function construireLigneOccasionnelle(rentree: RentreeOccasionnelle): Ligne {
  return {
    id: `rentree:${rentree.id}`,
    origine: 'occasionnelle',
    regleId: null,
    libelle: rentree.libelle,
    nature: 'revenu',
    personne: rentree.personne ?? null,
    dateNominale: null,
    dateNominaleInitiale: null,
    jourApproximatif: false,
    etat: 'recu-paye',
    montantPrevu: null,
    precisionPrevue: null,
    montantRecu: rentree.montant,
    montantCompte: rentree.montant,
    informative: false,
    versementIds: [],
    datesReelles: [rentree.dateReelle],
    recuHorsPeriode: false,
    rattachement: null,
  };
}

function dateDeTri(ligne: Ligne): DateCivile {
  return ligne.dateNominale ?? ligne.datesReelles[0] ?? '9999-12-31';
}

function comparerLignes(a: Ligne, b: Ligne): number {
  return (
    comparerDates(dateDeTri(a), dateDeTri(b)) ||
    ORDRE_NATURE[a.nature] - ORDRE_NATURE[b.nature] ||
    (a.libelle < b.libelle ? -1 : a.libelle > b.libelle ? 1 : 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Rattachement des échéances aux périodes
// ---------------------------------------------------------------------------------------------------------------

function receptionsRevenuPrincipal(faits: FaitsMoteur, versements: readonly Versement[]): Record<string, DateCivile[]> {
  const resultat: Record<string, DateCivile[]> = {};
  const principaux = new Set(
    faits.reglagesPeriode.filter((r) => r.type === 'paie-a-paie').map((r) => r.regleRevenuPrincipalId ?? ''),
  );
  const parCle = new Map<string, { regleId: string; date: DateCivile }>();
  for (const versement of versements) {
    if (versement.echeanceCle === null) {
      continue;
    }
    const cle = lireCleEcheance(versement.echeanceCle);
    if (cle === null || !principaux.has(cle.regleId)) {
      continue;
    }
    const existant = parCle.get(versement.echeanceCle);
    if (existant === undefined || comparerDates(versement.dateReelle, existant.date) < 0) {
      parCle.set(versement.echeanceCle, { regleId: cle.regleId, date: versement.dateReelle });
    }
  }
  for (const { regleId, date } of parCle.values()) {
    (resultat[regleId] ??= []).push(date);
  }
  return resultat;
}

/** Index de la période d'une échéance, avant tout rattachement manuel (-1 : aucune période calculée ne la contient). */
function periodeDeBase(echeance: Echeance, versements: readonly Versement[], periodes: readonly Periode[]): number {
  // Une échéance du revenu principal encore attendue ouvre la période prévisionnelle qui porte sa clé.
  const prevue = periodes.findIndex((p) => p.ouvertePar === echeance.cle);
  if (prevue >= 0) {
    return prevue;
  }
  const index = indexPeriodeContenant(periodes, echeance.dateNominale);
  const nominale = periodes[index];
  // En paie à paie, l'échéance du revenu principal appartient à la période QU'ELLE OUVRE (R2.5), pas à celle de sa date nominale.
  const principalEnPaieAPaie =
    nominale !== undefined && nominale.type === 'paie-a-paie' && nominale.revenuPrincipalId === echeance.regleId;
  const premiereReception = versements.map((v) => v.dateReelle).sort(comparerDates)[0];
  if (premiereReception !== undefined) {
    const ouverte = periodes.findIndex(
      (p) => p.type === 'paie-a-paie' && p.revenuPrincipalId === echeance.regleId && p.debut === premiereReception,
    );
    if (ouverte >= 0) {
      return ouverte;
    }
    // La période qu'elle ouvre n'est pas dans la durée calculée : on ne la range pas dans la période précédente.
    return principalEnPaieAPaie ? -1 : index;
  }
  if (principalEnPaieAPaie) {
    // Revenu principal pas encore reçu : il ouvrira la période SUIVANTE, qui n'existe pas encore.
    return index + 1 < periodes.length ? index + 1 : -1;
  }
  return index;
}

function appliquerRattachement(
  base: number,
  statut: StatutEcheance | undefined,
  versements: readonly Versement[],
  periodes: readonly Periode[],
  echeance: Echeance,
  anomalies: Anomalie[],
): number {
  const choix = statut?.rattachement;
  if (choix === undefined) {
    return base;
  }
  if (base < 0 && (choix !== 'date-reelle' || versements.length === 0)) {
    return base;
  }
  let cible = base;
  if (choix === 'date-reelle') {
    const premiere = versements.map((v) => v.dateReelle).sort(comparerDates)[0];
    if (premiere !== undefined) {
      const derniere = periodes[periodes.length - 1];
      // Une date réelle après le dernier jour calculé n'est pas « impossible » : la période n'est simplement pas encore calculée.
      cible = derniere !== undefined && comparerDates(premiere, derniere.fin) >= 0 ? periodes.length : indexPeriodeContenant(periodes, premiere);
    }
  } else if (choix === 'periode-precedente') {
    cible = base - 1;
  } else {
    cible = base + 1;
  }
  // « Période suivante » depuis la dernière période calculée : la suivante n'est pas encore calculée, l'échéance n'est pas
  // perdue (une durée plus longue la rangerait là). Seule une période avant la première est réellement impossible.
  if (cible >= periodes.length) {
    return periodes.length;
  }
  if (cible < 0) {
    anomalies.push({
      code: 'rattachement-impossible',
      message: `Le rattachement demandé pour « ${echeance.libelle} » du ${libelleDate(echeance.dateNominale)} n'est pas possible (aucune période voisine) : la période de la date nominale est conservée.`,
      cle: echeance.cle,
    });
    return base;
  }
  return cible;
}

// ---------------------------------------------------------------------------------------------------------------
// Avertissements
// ---------------------------------------------------------------------------------------------------------------

function reglesActives(regles: readonly RegleRecurrente[], periode: Periode): RegleRecurrente[] {
  return regles.filter((regle) => {
    if (regle.informative === true) {
      return false;
    }
    const premiere = regle.versions[0];
    if (premiere === undefined || comparerDates(premiere.dateEffet, periode.fin) >= 0) {
      return false;
    }
    if (regle.debut !== undefined && regle.debut !== null && comparerDates(regle.debut, periode.fin) >= 0) {
      return false;
    }
    if (
      regle.derniereEcheance !== undefined &&
      regle.derniereEcheance !== null &&
      comparerDates(regle.derniereEcheance, periode.debut) < 0
    ) {
      return false;
    }
    return true;
  });
}

function versionAu(regle: RegleRecurrente, date: DateCivile): { version: RegleRecurrente['versions'][number]; finVersion: DateCivile | null } | null {
  let trouvee: RegleRecurrente['versions'][number] | null = null;
  let finVersion: DateCivile | null = null;
  for (const version of regle.versions) {
    if (comparerDates(version.dateEffet, date) <= 0) {
      trouvee = version;
      finVersion = null;
    } else if (trouvee !== null && finVersion === null) {
      finVersion = version.dateEffet;
    }
  }
  return trouvee === null ? null : { version: trouvee, finVersion };
}

function moisToucheParLaPeriode(periode: Periode): number[] {
  const debut = lireDate(periode.debut);
  const dernier = lireDate(ajouterJours(periode.fin, -1));
  const mois: number[] = [];
  for (let index = indexDuMois(debut.annee, debut.mois); index <= indexDuMois(dernier.annee, dernier.mois); index += 1) {
    mois.push(moisDepuisIndex(index).mois);
  }
  return mois;
}

// ---------------------------------------------------------------------------------------------------------------
// Calcul principal
// ---------------------------------------------------------------------------------------------------------------

/**
 * Une précision qui CHANGE le calcul à elle seule (un montant « ce mois uniquement », « non versé », une date déplacée…).
 * « C'est complet » n'a d'effet qu'avec des versements : il suit son versement et ne déclenche aucune alerte seul.
 */
export function statutSubstantiel(statut: StatutEcheance): boolean {
  return (
    statut.montant !== undefined ||
    statut.nonVerse !== undefined ||
    statut.rattachement !== undefined ||
    statut.dateNominale !== undefined ||
    statut.precision !== undefined
  );
}

/**
 * Les échéances voisines (la précédente et la suivante dans le calendrier de la règle) qui pourraient recevoir un élément
 * orphelin : libres (rien n'y est rattaché). Une voisine libre est TOUJOURS proposée (jusqu'à un an) : au-delà du rayon, elle
 * est marquée « éloignée » et jamais suggérée, mais le doute sur un double comptage reste signalé (demande du 8 décembre 2026).
 * Le rayon dépend du rythme LOCAL de la règle (la moitié de l'écart entre les deux voisines, au moins 45 jours) : il ne
 * dépend donc jamais de la durée demandée au calcul.
 */
export function candidatsPourOrphelin(
  dateDeLaCle: DateCivile,
  echeancesDeLaRegle: readonly Echeance[],
  estLibre: (echeance: Echeance) => boolean,
): CandidatRapprochement[] {
  const triees = [...echeancesDeLaRegle].sort((a, b) => comparerDates(a.dateNominale, b.dateNominale));
  let precedente: Echeance | undefined;
  let suivante: Echeance | undefined;
  let avantPrecedente: Echeance | undefined;
  let apresSuivante: Echeance | undefined;
  for (const echeance of triees) {
    if (comparerDates(echeance.dateNominale, dateDeLaCle) < 0) {
      avantPrecedente = precedente;
      precedente = echeance;
    } else if (comparerDates(echeance.dateNominale, dateDeLaCle) > 0) {
      if (suivante === undefined) {
        suivante = echeance;
      } else if (apresSuivante === undefined) {
        apresSuivante = echeance;
      }
    }
  }
  let ecartLocal = 0;
  if (precedente !== undefined && suivante !== undefined) {
    ecartLocal = differenceEnJours(precedente.dateNominale, suivante.dateNominale);
  } else if (suivante !== undefined && apresSuivante !== undefined) {
    ecartLocal = differenceEnJours(suivante.dateNominale, apresSuivante.dateNominale);
  } else if (precedente !== undefined && avantPrecedente !== undefined) {
    ecartLocal = differenceEnJours(avantPrecedente.dateNominale, precedente.dateNominale);
  }
  const rayon = Math.max(RAYON_RAPPROCHEMENT_MINIMAL, Math.ceil(ecartLocal / 2));
  const resultat: CandidatRapprochement[] = [];
  for (const voisine of [precedente, suivante]) {
    if (voisine === undefined || !estLibre(voisine)) {
      continue;
    }
    const ecart = Math.abs(differenceEnJours(dateDeLaCle, voisine.dateNominale));
    if (ecart <= DISTANCE_MAXIMALE_RAPPROCHEMENT) {
      resultat.push({
        cle: voisine.cle,
        regleId: voisine.regleId,
        dateNominale: voisine.dateNominale,
        ecartEnJours: ecart,
        ecartDateReelleEnJours: null,
        eloigne: ecart > rayon,
      });
    }
  }
  return resultat.sort((a, b) => a.ecartEnJours - b.ecartEnJours || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
}

function prolongerParPrevisions(
  periodes: Periode[],
  faits: FaitsMoteur,
  versements: readonly Versement[],
  statuts: ReadonlyMap<string, StatutEcheance>,
  jusquau: DateCivile,
): Periode[] {
  const derniere = periodes[periodes.length - 1];
  if (derniere === undefined || !derniere.ouverte || derniere.type !== 'paie-a-paie' || derniere.revenuPrincipalId === null) {
    return periodes;
  }
  if (comparerDates(derniere.fin, jusquau) > 0) {
    return periodes;
  }
  const regle = faits.regles.find((r) => r.id === derniere.revenuPrincipalId);
  if (regle === undefined) {
    return periodes;
  }
  const dejaRecues = new Set<string>();
  for (const versement of versements) {
    if (versement.echeanceCle !== null) {
      dejaRecues.add(versement.echeanceCle);
    }
  }
  // Seules les échéances DÉCLARÉES de la règle du revenu principal, pas encore reçues, ouvrent les périodes à venir :
  // aucun revenu n'est inventé, et une règle terminée ou sans date saisie ne prévoit aucune période.
  // La première est celle que la période ouverte attend. Les suivantes ouvrent une période seulement si leur date habituelle
  // est après la fin prévue de la période ouverte : un salaire en retard de plusieurs mois n'invente pas de périodes d'un jour
  // (les échéances en retard restent « attendues depuis le… » dans la période qui suit, comme avant).
  const candidates: EcheancePrincipaleAttendue[] = [];
  for (const echeance of genererEcheances(regle, derniere.debut, ajouterJours(jusquau, MARGE_ECHEANCES_EN_JOURS))) {
    const statut = statuts.get(echeance.cle);
    const date = statut?.dateNominale ?? echeance.dateNominale;
    if (!dejaRecues.has(echeance.cle) && statut?.nonVerse !== true && comparerDates(date, derniere.debut) >= 0) {
      candidates.push({ cle: echeance.cle, dateNominale: date });
    }
  }
  candidates.sort((a, b) => comparerDates(a.dateNominale, b.dateNominale) || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
  const attendues = candidates.filter((c, i) => i === 0 || comparerDates(c.dateNominale, derniere.fin) >= 0);
  return ajouterPeriodesPrevisionnelles(periodes, attendues, jusquau);
}

/**
 * Une dépense (ou une part de dépense) saisie à la main, avec la catégorie d'une charge : elle peut ressembler à une échéance
 * attendue de cette charge (K14, R5.9). `date` est la date à laquelle le moteur la COMPTE.
 */
export interface SaisieDepense {
  reference: string;
  libelle: string;
  date: DateCivile;
  montant: Centimes;
  /** `null` : la part n'a pas de catégorie (le doute ne peut alors pas être écarté par la catégorie). */
  categorie: string | null;
  /**
   * La dépense est datée avant la première période et l'utilisateur a choisi de la compter DANS la première période : pour la
   * comparer aux échéances, le moteur la place alors au début de cette période (sa vraie date n'est jamais modifiée ailleurs).
   */
  dansLaPremierePeriode?: boolean;
}

/** Ce que le moteur donne à une extension (temps 2B) une fois les périodes et les rapprochements connus. */
export interface ContexteExtension {
  /** Les périodes affichées, dans l'ordre. */
  periodes: readonly Periode[];
  /** Toutes les périodes connues, y compris celles qui servent seulement à placer (au-delà du dernier jour demandé). */
  periodesConnues: readonly Periode[];
  /** Les incohérences de chaque période (même ordre que `periodes`) : une extension peut en ajouter (K2, K8, K16). */
  incoherencesParPeriode: Incoherence[][];
  anomalies: Anomalie[];
  /** Les dépenses proposées au rapprochement (K14), du plus proche au plus éloigné pour chacune. */
  rapprochementsDepenses: readonly RapprochementDepense[];
  /**
   * « De paie à paie » et AUCUNE réception du revenu principal : la première période n'est pas un cycle de paie, c'est la période
   * provisoire que le temps 2A ouvre au début du suivi (R2.4, fin seulement prévue). Elle ne doit jamais être présentée comme un cycle réel.
   */
  premierePeriodeSansPaieRecue: boolean;
  /** Pour chaque échéance placée dans une période affichée : le rang de cette période (temps 2B-3 : un remboursement de charge ne se rattache qu'à une échéance existante). */
  periodeParCle: ReadonlyMap<string, number>;
  /** Lignes déjà rattachées, mêmes montants et dates que dans le bilan. */
  lignesParPeriode: readonly (readonly Ligne[])[];
  /** Lignes normalisées d'occurrences provisionnées ayant des versements, hors affichage.
   * Le rang est null si la période future n'est pas encore déterminée. Ces lignes ne sont jamais ajoutées aux bilans. */
  lignesProvisionsHorsAffichage: ReadonlyMap<string, { ligne: Ligne; rang: number | null }>;
}

/**
 * Point d'extension du temps 2B : les budgets et les dépenses s'ajoutent au calcul des périodes SANS dupliquer son code (mêmes
 * échéances, mêmes périodes, mêmes seuils de rapprochement). Le calcul du temps 2A n'en a pas besoin : sans extension, rien ne change.
 */
export interface ExtensionCalcul {
  /** Occurrences explicites dont le règlement peut arrêter une provision avant la période comptable. */
  clesProvisions?: readonly string[];
  /** Dépenses à comparer aux échéances libres des charges (K14). */
  saisiesDepenses?: readonly SaisieDepense[];
  /**
   * Appelée une fois les périodes et les rapprochements trouvés, avant les bilans. Rend, pour chaque période affichée, ce que le
   * reste libre paie en plus des dotations (dépenses hors budget et dépassements).
   */
  controler(contexte: ContexteExtension): { surResteLibre: readonly Centimes[] };
}

/**
 * Calcule les périodes et leurs bilans (temps 2A). Fonction PURE : mêmes faits et mêmes options, même résultat,
 * quel que soit l'ordre des faits ; aucun effet de bord ; aucune horloge (la date du jour est un paramètre).
 */
export function calculerBilans(faits: FaitsMoteur, options: OptionsCalcul): ResultatMoteur {
  return calculerBilansAvecExtension(faits, options, undefined);
}

/** Le calcul des périodes avec, au temps 2B, une extension pour les budgets et les dépenses (`budgets.ts`). */
export function calculerBilansAvecExtension(faits: FaitsMoteur, options: OptionsCalcul, extension: ExtensionCalcul | undefined): ResultatMoteur {
  lireDate(options.jusquau, 'Dernier jour à couvrir');
  if (options.aujourdhui !== undefined) {
    lireDate(options.aujourdhui, 'Date du jour');
  }
  const { versements, rentrees, statuts, completude, distincts, anomalies } = verifierFaits(faits);

  const jusquauEtendu = ajouterJours(options.jusquau, JOURS_DE_PERIODE_SUPPLEMENTAIRE);
  const receptionsParRegle = receptionsRevenuPrincipal(faits, versements);
  let toutes = genererPeriodes(
    {
      debutSuivi: faits.debutSuivi,
      reglagesPeriode: faits.reglagesPeriode,
      receptionsParRegle,
    },
    jusquauEtendu,
    options.aujourdhui,
  );
  if (options.avecPrevisions === true) {
    toutes = prolongerParPrevisions(toutes, faits, versements, statuts, jusquauEtendu);
  }
  // Les périodes AFFICHÉES : celles qui commencent au plus tard le dernier jour demandé (les autres servent seulement à placer).
  const periodes = toutes.filter((p) => comparerDates(p.debut, options.jusquau) <= 0);
  const premiere = periodes[0];
  const derniere = periodes[periodes.length - 1];
  if (premiere === undefined || derniere === undefined) {
    const parId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    return {
      periodes: [],
      horizonCouvert: false,
      rapprochements: [],
      versementsHorsPeriodes: [...versements].sort(parId),
      rentreesHorsPeriodes: [...rentrees].sort(parId),
      anomalies,
    };
  }

  // Les échéances de toutes les règles, sur toute la durée couverte ET sur une marge au-delà : une par date prévue, jamais deux.
  // Rien n'est préparé avant le début du suivi (R2.7) : la première période peut commencer plus tôt, pas ses échéances.
  const debutDesEcheances = comparerDates(premiere.debut, faits.debutSuivi) >= 0 ? premiere.debut : faits.debutSuivi;
  const finDesEcheances = ajouterJours(derniere.fin, MARGE_ECHEANCES_EN_JOURS);
  const echeances = new Map<string, Echeance>();
  for (const regle of faits.regles) {
    for (const echeance of genererEcheances(regle, debutDesEcheances, finDesEcheances)) {
      const statut = statuts.get(echeance.cle);
      if (statut?.dateNominale !== undefined && statut.dateNominale !== echeance.dateNominale) {
        // « Cette échéance-ci tombe un autre jour » : la clé ne change pas, donc ses versements restent rattachés.
        echeances.set(echeance.cle, { ...echeance, dateNominale: statut.dateNominale, dateInitiale: echeance.dateNominale, jourApproximatif: false });
      } else {
        echeances.set(echeance.cle, echeance);
      }
    }
  }
  const versementsParCle = new Map<string, Versement[]>();
  for (const versement of versements) {
    if (versement.echeanceCle !== null && echeances.has(versement.echeanceCle)) {
      const liste = versementsParCle.get(versement.echeanceCle) ?? [];
      liste.push(versement);
      versementsParCle.set(versement.echeanceCle, liste);
    }
  }

  const lignesParPeriode: Ligne[][] = periodes.map(() => []);
  const periodeParCle = new Map<string, number>();
  const horsPeriodes: Versement[] = [];
  const clesProvisions = new Set(extension?.clesProvisions ?? []);
  const lignesProvisionsHorsAffichage = new Map<string, { ligne: Ligne; rang: number | null }>();

  // 1. Les échéances.
  for (const echeance of echeances.values()) {
    const rattaches = versementsParCle.get(echeance.cle) ?? [];
    const statut = statuts.get(echeance.cle);
    const base = periodeDeBase(echeance, rattaches, toutes);
    const index = appliquerRattachement(base, statut, rattaches, toutes, echeance, anomalies);
    // Une échéance déplacée AVANT le début du suivi n'est pas préparée (R2.7), comme toute échéance de cette époque.
    const deplaceeAvantLeSuivi = echeance.dateInitiale !== null && comparerDates(echeance.dateNominale, debutDesEcheances) < 0;
    const periode = deplaceeAvantLeSuivi || index >= periodes.length ? undefined : periodes[index];
    if (periode === undefined) {
      if (!deplaceeAvantLeSuivi && clesProvisions.has(echeance.cle) && rattaches.length > 0) {
        const rattachee = toutes[index];
        // Le bilan reste inchangé. Sans période de rattachement connue, le
        // premier calendrier sert seulement à normaliser l'état et les montants
        // de la ligne (le champ recuHorsPeriode n'est pas utilisé par le contrôle).
        lignesProvisionsHorsAffichage.set(echeance.cle, {
          ligne: construireLigneEcheance(echeance, statut, rattaches, rattachee ?? premiere, []),
          rang: rattachee === undefined ? null : index,
        });
      }
      if (deplaceeAvantLeSuivi) {
        anomalies.push({
          code: 'echeance-hors-periodes',
          message: `L'échéance « ${echeance.libelle} » déplacée au ${libelleDate(echeance.dateNominale)} tombe avant le début du suivi : elle n'est comptée dans aucune période.`,
          cle: echeance.cle,
        });
      }
      // Aucune période calculée ne contient cette échéance (elle ouvrira une période à venir, ou elle tombe après le dernier
      // jour couvert) : ses versements, s'il y en a, sont conservés à part. Jamais perdus.
      for (const versement of rattaches) {
        horsPeriodes.push(versement);
        anomalies.push({
          code: 'versement-hors-periodes',
          message: `Le versement ${versement.id} du ${libelleDate(versement.dateReelle)} appartient à une période qui n'est pas dans la durée calculée : il est conservé à part.`,
          versementId: versement.id,
        });
      }
      continue;
    }
    periodeParCle.set(echeance.cle, index);
    lignesParPeriode[index]?.push(construireLigneEcheance(echeance, statut, rattaches, periode, anomalies));
  }

  // 2. Les versements sans échéance : filet de sécurité (C1). Jamais perdus, jamais comptés deux fois.
  for (const versement of versements) {
    if (versement.echeanceCle !== null && echeances.has(versement.echeanceCle)) {
      continue;
    }
    const cle = versement.echeanceCle === null ? null : lireCleEcheance(versement.echeanceCle);
    const regle = cle === null ? undefined : faits.regles.find((r) => r.id === cle.regleId);
    if (versement.echeanceCle !== null) {
      anomalies.push({
        code: 'echeance-introuvable',
        message: `Le versement ${versement.id} est rattaché à une échéance qui n'existe pas (règle terminée, dates changées ou échéance hors de la durée couverte) : il est compté comme « non prévu ».`,
        versementId: versement.id,
        cle: versement.echeanceCle,
      });
    }
    const nature = versement.nature ?? regle?.nature;
    if (nature === undefined) {
      throw new ErreurMoteur(
        `Le versement ${versement.id} n'est rattaché à aucune échéance : sa nature (revenu, charge…) est obligatoire.`,
      );
    }
    const index = indexPeriodeContenant(periodes, versement.dateReelle);
    if (index < 0) {
      horsPeriodes.push(versement);
      anomalies.push({
        code: 'versement-hors-periodes',
        message: `Le versement ${versement.id} du ${libelleDate(versement.dateReelle)} n'est dans aucune période calculée : il est conservé à part.`,
        versementId: versement.id,
      });
      continue;
    }
    lignesParPeriode[index]?.push(construireLigneNonPrevue(versement, regle, nature));
  }

  // 3. Les rentrées occasionnelles : une seule fois, à leur date réelle.
  const rentreesHorsPeriodes: RentreeOccasionnelle[] = [];
  for (const rentree of rentrees) {
    const index = indexPeriodeContenant(periodes, rentree.dateReelle);
    if (index < 0) {
      rentreesHorsPeriodes.push(rentree);
      continue;
    }
    lignesParPeriode[index]?.push(construireLigneOccasionnelle(rentree));
  }

  // 4. Les statuts qui ne correspondent à aucune échéance de la durée couverte (information).
  for (const statut of statuts.values()) {
    const cle = lireCleEcheance(statut.cle);
    if (
      cle !== null &&
      !echeances.has(statut.cle) &&
      comparerDates(debutDesEcheances, cle.dateNominale) <= 0 &&
      comparerDates(cle.dateNominale, finDesEcheances) < 0
    ) {
      anomalies.push({
        code: 'statut-sans-echeance',
        message: `Une précision porte sur l'échéance ${statut.cle}, qui n'existe pas : elle est ignorée.`,
        cle: statut.cle,
      });
    }
  }

  // 5. Les éléments orphelins (échéance disparue après un changement de date) : proposés, jamais rattachés tout seuls.
  const incoherencesParPeriode: Incoherence[][] = periodes.map(() => []);
  const rapprochements = chercherRapprochements({
    faits,
    versements,
    statuts,
    echeances,
    versementsParCle,
    periodes,
    periodeParCle,
    debutDesEcheances,
    finDesEcheances,
    anomalies,
    incoherencesParPeriode,
  });
  // 5 bis. Les saisies à la main sans rattachement (primes, 13ᵉ mois, charges payées) qui ressemblent à une échéance attendue.
  rapprochements.push(
    ...chercherSaisiesSansRattachement({
      faits,
      versements,
      rentrees,
      distincts,
      statuts,
      echeances,
      versementsParCle,
      periodes,
      periodeParCle,
      debutDesEcheances,
      finDesEcheances,
      anomalies,
      incoherencesParPeriode,
    }),
  );
  // 5 ter. (temps 2B-1) Les dépenses saisies à la main qui ressemblent à une charge attendue (K14, R5.9).
  const rapprochementsDepenses: RapprochementDepense[] = [];
  if (extension?.saisiesDepenses !== undefined && extension.saisiesDepenses.length > 0) {
    rapprochementsDepenses.push(
      ...chercherDepensesRessemblantes(
        {
          faits,
          versements,
          rentrees,
          distincts,
          statuts,
          echeances,
          versementsParCle,
          periodes,
          periodeParCle,
          debutDesEcheances,
          finDesEcheances,
          anomalies,
          incoherencesParPeriode,
        },
        extension.saisiesDepenses,
      ),
    );
  }
  rapprochements.sort(
    (a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : 0) || (a.reference < b.reference ? -1 : a.reference > b.reference ? 1 : 0),
  );

  // 6. Les contrôles de cohérence qui ne dépendent pas d'un montant : K4 (périodes) et K10 (règle impossible).
  for (let i = 1; i < periodes.length; i += 1) {
    const avant = periodes[i - 1];
    const courante = periodes[i];
    if (avant !== undefined && courante !== undefined && avant.fin !== courante.debut) {
      const incoherence: Incoherence = {
        code: 'K4',
        message: `Les périodes du ${libelleDate(avant.debut)} et du ${libelleDate(courante.debut)} se chevauchent ou laissent un trou.`,
        donnees: { finPrecedente: avant.fin, debut: courante.debut },
      };
      incoherencesParPeriode[i - 1]?.push(incoherence);
      incoherencesParPeriode[i]?.push(incoherence);
    }
  }
  for (const regle of faits.regles) {
    if (
      regle.informative !== true &&
      regle.debut !== undefined &&
      regle.debut !== null &&
      regle.derniereEcheance !== undefined &&
      regle.derniereEcheance !== null &&
      comparerDates(regle.derniereEcheance, regle.debut) < 0
    ) {
      for (const liste of incoherencesParPeriode) {
        liste.push({
          code: 'K10',
          message: `La dernière échéance de « ${regle.libelle} » (${libelleDate(regle.derniereEcheance)}) précède son début (${libelleDate(regle.debut)}) : cette règle ne produit aucune échéance.`,
          donnees: { regleId: regle.id },
        });
      }
    }
  }

  // 6 bis. (temps 2B) Les budgets et les dépenses : contrôles propres au temps 2B, et ce que le reste libre paie en plus.
  const premierePeriodeSansPaieRecue =
    premiere.type === 'paie-a-paie' && premiere.revenuPrincipalId !== null && (receptionsParRegle[premiere.revenuPrincipalId] ?? []).length === 0;
  const supplement = extension?.controler({
    periodes,
    periodesConnues: toutes,
    incoherencesParPeriode,
    anomalies,
    rapprochementsDepenses,
    premierePeriodeSansPaieRecue,
    periodeParCle,
    lignesParPeriode,
    lignesProvisionsHorsAffichage,
  });
  if (supplement !== undefined && supplement.surResteLibre.length !== periodes.length) {
    throw new ErreurMoteur('Une extension du calcul doit donner, pour chaque période, ce que le reste libre paie en plus.');
  }

  // 7. Les bilans.
  const bilans = periodes.map((periode, index) =>
    construireBilan(
      periode,
      (lignesParPeriode[index] ?? []).sort(comparerLignes),
      faits,
      options,
      completudePourPeriode(completude, periode),
      incoherencesParPeriode[index] ?? [],
      supplement === undefined ? undefined : (supplement.surResteLibre[index] ?? 0),
    ),
  );

  // 8. Les avertissements qui comparent les périodes voisines (A6), puis ceux qui dépendent de la date du jour.
  ajouterAvertissementsA6(bilans, faits.regles);
  if (options.aujourdhui !== undefined) {
    ajouterAvertissementsDeRetard(bilans, versements, rentrees, options.aujourdhui);
  }
  for (const bilan of bilans) {
    bilan.avertissements.sort(
      (a, b) =>
        (a.code < b.code ? -1 : a.code > b.code ? 1 : 0) ||
        (a.message < b.message ? -1 : a.message > b.message ? 1 : 0) ||
        (JSON.stringify(a.donnees) < JSON.stringify(b.donnees) ? -1 : JSON.stringify(a.donnees) > JSON.stringify(b.donnees) ? 1 : 0),
    );
  }

  anomalies.sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0) || (a.message < b.message ? -1 : a.message > b.message ? 1 : 0));
  const parId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return {
    periodes: bilans,
    horizonCouvert: indexPeriodeContenant(periodes, options.jusquau) >= 0,
    rapprochements,
    versementsHorsPeriodes: horsPeriodes.sort(parId),
    rentreesHorsPeriodes: rentreesHorsPeriodes.sort(parId),
    anomalies,
  };
}

interface ContexteRapprochements {
  faits: FaitsMoteur;
  versements: readonly Versement[];
  statuts: ReadonlyMap<string, StatutEcheance>;
  echeances: ReadonlyMap<string, Echeance>;
  versementsParCle: ReadonlyMap<string, Versement[]>;
  periodes: readonly Periode[];
  periodeParCle: ReadonlyMap<string, number>;
  debutDesEcheances: DateCivile;
  finDesEcheances: DateCivile;
  anomalies: Anomalie[];
  incoherencesParPeriode: Incoherence[][];
}

/**
 * Cherche les versements et les précisions rattachés à une échéance qui n'existe plus (règle dont la date a changé,
 * « jour approximatif » précisé, date de fin avancée…). Quand une échéance voisine de la MÊME règle reste libre, le même
 * argent risque d'être compté deux fois : les périodes concernées sont déclarées « à vérifier » (K12) tant que
 * l'utilisateur n'a pas rattaché ou détaché l'élément. Le moteur propose ; il ne rattache jamais tout seul (P8).
 */
function chercherRapprochements(contexte: ContexteRapprochements): Rapprochement[] {
  const { faits, versements, statuts, echeances, versementsParCle, periodes, periodeParCle, anomalies, incoherencesParPeriode } = contexte;
  const reglesParId = new Map(faits.regles.map((r) => [r.id, r] as const));
  const echeancesParRegle = new Map<string, Echeance[]>();
  for (const echeance of echeances.values()) {
    const liste = echeancesParRegle.get(echeance.regleId) ?? [];
    liste.push(echeance);
    echeancesParRegle.set(echeance.regleId, liste);
  }
  const statutLibre = (echeance: Echeance): boolean => !versementsParCle.has(echeance.cle) && statuts.get(echeance.cle)?.nonVerse !== true;
  const rapprochements: Rapprochement[] = [];

  const nettementPremier = (valeurs: readonly number[], position: number): boolean =>
    valeurs.every((valeur, i) => i === position || (valeurs[position] ?? Infinity) < valeur);

  const signaler = (
    reference: string,
    type: 'versement' | 'statut',
    regleId: string,
    cleIntrouvable: string,
    candidats: CandidatRapprochement[],
    periodesTouchees: number[],
    alerte: boolean,
  ): void => {
    const regle = reglesParId.get(regleId);
    // Aucune devinette : un candidat n'est suggéré que s'il est nettement le plus proche de l'ancienne date ET de la date réelle.
    const parAncienneDate = candidats.map((c) => c.ecartEnJours);
    const parDateReelle = candidats.map((c) => c.ecartDateReelleEnJours);
    const premier = candidats[0];
    const suggestion =
      premier !== undefined &&
      !premier.eloigne &&
      nettementPremier(parAncienneDate, 0) &&
      (type === 'statut' || nettementPremier(parDateReelle.map((v) => v ?? 0), 0))
        ? premier.cle
        : null;
    rapprochements.push({ type, motif: 'echeance-disparue', reference, cleIntrouvable, regleId, candidats, suggestion });
    if (!alerte) {
      return;
    }
    const objet = type === 'versement' ? `Le versement ${reference}` : `La précision sur ${reference}`;
    const touchees = [...new Set(periodesTouchees)].sort((a, b) => a - b);
    for (const index of touchees) {
      incoherencesParPeriode[index]?.push({
        code: 'K12',
        message: `${objet} est rattaché à une échéance de « ${regle?.libelle ?? regleId} » qui n'existe plus, alors qu'une échéance de la même règle reste à payer${candidats.every((c) => c.eloigne) ? ' (plus loin dans le calendrier)' : ''} : le même argent risque d'être compté deux fois. Rattachez-le à cette échéance ou détachez-le (« non prévu »).`,
        donnees: { reference, type, regleId, cleIntrouvable },
      });
    }
  };

  for (const versement of versements) {
    if (versement.echeanceCle === null || echeances.has(versement.echeanceCle)) {
      continue;
    }
    const cle = lireCleEcheance(versement.echeanceCle);
    if (cle === null || !reglesParId.has(cle.regleId)) {
      continue;
    }
    const candidats = candidatsPourOrphelin(cle.dateNominale, echeancesParRegle.get(cle.regleId) ?? [], statutLibre).map((c) => ({
      ...c,
      ecartDateReelleEnJours: Math.abs(differenceEnJours(versement.dateReelle, c.dateNominale)),
    }));
    if (candidats.length === 0) {
      continue;
    }
    const touchees: number[] = [];
    const ligneNonPrevue = indexPeriodeContenant(periodes, versement.dateReelle);
    if (ligneNonPrevue >= 0) {
      touchees.push(ligneNonPrevue);
    }
    for (const candidat of candidats) {
      const index = periodeParCle.get(candidat.cle);
      if (index !== undefined) {
        touchees.push(index);
      }
    }
    anomalies.push({
      code: 'versement-a-rapprocher',
      message: `Le versement ${versement.id} est rattaché à l'échéance ${versement.echeanceCle}, qui n'existe plus ; ${candidats.length === 1 ? 'une autre échéance' : 'deux autres échéances'} de la même règle ${candidats.length === 1 ? 'reste' : 'restent'} à payer. À rattacher ou à détacher.`,
      versementId: versement.id,
      cle: versement.echeanceCle,
    });
    signaler(versement.id, 'versement', cle.regleId, versement.echeanceCle, candidats, touchees, true);
  }

  for (const statut of statuts.values()) {
    if (echeances.has(statut.cle) || !(statutSubstantiel(statut) || statut.complete === true)) {
      continue;
    }
    const cle = lireCleEcheance(statut.cle);
    if (
      cle === null ||
      !reglesParId.has(cle.regleId) ||
      comparerDates(cle.dateNominale, contexte.debutDesEcheances) < 0 ||
      comparerDates(cle.dateNominale, contexte.finDesEcheances) >= 0
    ) {
      continue;
    }
    const candidats = candidatsPourOrphelin(
      cle.dateNominale,
      echeancesParRegle.get(cle.regleId) ?? [],
      (echeance) => statutLibre(echeance) && !statuts.has(echeance.cle),
    );
    if (candidats.length === 0) {
      continue;
    }
    const touchees = candidats.map((c) => periodeParCle.get(c.cle)).filter((i): i is number => i !== undefined);
    signaler(statut.cle, 'statut', cle.regleId, statut.cle, candidats, touchees, statutSubstantiel(statut));
  }

  return rapprochements.sort(
    (a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : 0) || (a.reference < b.reference ? -1 : a.reference > b.reference ? 1 : 0),
  );
}

interface ContexteSaisies {
  faits: FaitsMoteur;
  versements: readonly Versement[];
  rentrees: readonly RentreeOccasionnelle[];
  distincts: ReadonlySet<string>;
  statuts: ReadonlyMap<string, StatutEcheance>;
  echeances: ReadonlyMap<string, Echeance>;
  versementsParCle: ReadonlyMap<string, Versement[]>;
  periodes: readonly Periode[];
  periodeParCle: ReadonlyMap<string, number>;
  debutDesEcheances: DateCivile;
  finDesEcheances: DateCivile;
  anomalies: Anomalie[];
  incoherencesParPeriode: Incoherence[][];
}

/** Une charge de crédit se range avec les charges : une saisie « charge » peut doubler l'échéance d'un crédit. */
function familleDeNature(nature: NatureRegle): 'revenu' | 'charge' | 'epargne' {
  return nature === 'credit' ? 'charge' : nature;
}

/** `montant` est-il assez proche de `reference` (en pourcent, sans aucun calcul décimal) ? */
function proche(montant: Centimes, reference: Centimes, pourcent: number): boolean {
  return montant * 100 >= reference * (100 - pourcent) && montant * 100 <= reference * (100 + pourcent);
}

interface EntreesCandidats {
  echeancesParRegle: ReadonlyMap<string, Echeance[]>;
  echeances: ReadonlyMap<string, Echeance>;
  statuts: ReadonlyMap<string, StatutEcheance>;
  estLibre: (echeance: Echeance) => boolean;
}

/** Les échéances de chaque règle, triées par date, et ce qui les rend « libres » (aucun versement, pas déclarées non versées). */
export function preparerRechercheDeCandidats(
  echeances: ReadonlyMap<string, Echeance>,
  statuts: ReadonlyMap<string, StatutEcheance>,
  versementsParCle: ReadonlyMap<string, readonly unknown[]>,
): EntreesCandidats {
  const echeancesParRegle = new Map<string, Echeance[]>();
  for (const echeance of echeances.values()) {
    if (echeance.informative) {
      continue;
    }
    const liste = echeancesParRegle.get(echeance.regleId) ?? [];
    liste.push(echeance);
    echeancesParRegle.set(echeance.regleId, liste);
  }
  for (const liste of echeancesParRegle.values()) {
    liste.sort((a, b) => comparerDates(a.dateNominale, b.dateNominale) || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
  }
  const estLibre = (echeance: Echeance): boolean => !versementsParCle.has(echeance.cle) && statuts.get(echeance.cle)?.nonVerse !== true;
  return { echeancesParRegle, echeances, statuts, estLibre };
}

interface SaisieACompare {
  date: DateCivile;
  montant: Centimes;
  nature: NatureRegle;
  personne: string | null;
}

/**
 * Les échéances libres qui ressemblent à une saisie à la main : même nature, même personne quand les deux la connaissent, date
 * nominale à `rayon` jours au plus, montant proche (15 % pour un montant exact, 40 % pour un approximatif ; prévu inconnu : le doute
 * demeure). Pour chaque règle, seules l'échéance libre la plus proche avant et celle la plus proche après la date saisie comptent.
 * Au-delà de 45 jours, un candidat est « éloigné » : proposé, jamais suggéré. Une suggestion exige UNE seule règle candidate, strictement
 * la plus proche, à 15 jours au plus et 5 % au plus d'écart, pour un montant connu.
 */
export function chercherCandidats(
  saisie: SaisieACompare,
  entrees: EntreesCandidats,
  parametres: { rayon: number; regleAcceptee: (regleId: string) => boolean; montantConnuExige?: boolean },
): { candidats: CandidatRapprochement[]; suggestion: string | null } {
  const { echeancesParRegle, echeances, statuts, estLibre } = entrees;
  const candidats: CandidatRapprochement[] = [];
  for (const [regleId, liste] of echeancesParRegle) {
    const premiere = liste[0];
    if (premiere === undefined || familleDeNature(premiere.nature) !== familleDeNature(saisie.nature) || !parametres.regleAcceptee(regleId)) {
      continue;
    }
    // La plus proche libre AVANT la date saisie, et la plus proche libre à cette date ou APRÈS.
    let avant: Echeance | undefined;
    let apres: Echeance | undefined;
    for (const echeance of liste) {
      if (!estLibre(echeance)) {
        continue;
      }
      if (comparerDates(echeance.dateNominale, saisie.date) < 0) {
        avant = echeance;
      } else if (apres === undefined) {
        apres = echeance;
      }
    }
    for (const echeance of [avant, apres]) {
      if (echeance === undefined) {
        continue;
      }
      const ecart = Math.abs(differenceEnJours(saisie.date, echeance.dateNominale));
      if (ecart > parametres.rayon) {
        continue;
      }
      if (saisie.personne !== null && echeance.personne !== null && saisie.personne !== echeance.personne) {
        continue;
      }
      const statut = statuts.get(echeance.cle);
      const attendu = statut !== undefined && statut.montant !== undefined ? statut.montant : echeance.montantPrevu;
      const precision = statut?.precision ?? echeance.precision;
      if (attendu === null) {
        // Un prévu inconnu laisse le doute entier, sauf quand rien d'autre ne rapproche les deux (catégorie manquante) : sans montant,
        // le calcul de la période est de toute façon incomplet (aucun reste libre).
        if (parametres.montantConnuExige === true) {
          continue;
        }
      } else {
        const tolerance = precision === 'approximatif' ? TOLERANCE_MONTANT_APPROXIMATIF_EN_POURCENT : TOLERANCE_MONTANT_EXACT_EN_POURCENT;
        if (!proche(saisie.montant, attendu, tolerance)) {
          continue;
        }
      }
      candidats.push({
        cle: echeance.cle,
        regleId,
        dateNominale: echeance.dateNominale,
        ecartEnJours: ecart,
        ecartDateReelleEnJours: null,
        eloigne: ecart > RAYON_SAISIE_SANS_RATTACHEMENT,
      });
    }
  }
  candidats.sort((a, b) => a.ecartEnJours - b.ecartEnJours || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));

  // Aucune devinette : une suggestion exige UNE seule règle candidate (deux règles aux montants voisins : aucune suggestion),
  // dont l'échéance la plus proche l'est nettement plus que l'autre voisine, très proche en date et en montant, au montant connu.
  const premierCandidat = candidats[0];
  const secondCandidat = candidats[1];
  const unique =
    premierCandidat !== undefined &&
    new Set(candidats.map((c) => c.regleId)).size === 1 &&
    (secondCandidat === undefined || premierCandidat.ecartEnJours < secondCandidat.ecartEnJours)
      ? premierCandidat
      : undefined;
  const echeanceUnique = unique === undefined ? undefined : echeances.get(unique.cle);
  const statutUnique = unique === undefined ? undefined : statuts.get(unique.cle);
  const attenduUnique =
    echeanceUnique === undefined ? null : statutUnique !== undefined && statutUnique.montant !== undefined ? statutUnique.montant : echeanceUnique.montantPrevu;
  const suggestion =
    unique !== undefined &&
    attenduUnique !== null &&
    unique.ecartEnJours <= ECART_MAXIMAL_SUGGESTION_EN_JOURS &&
    proche(saisie.montant, attenduUnique, TOLERANCE_MONTANT_SUGGESTION_EN_POURCENT)
      ? unique.cle
      : null;
  return { candidats, suggestion };
}

/**
 * Les saisies faites à la main SANS échéance (une rentrée occasionnelle : prime, 13ᵉ mois, cadeau… ; un versement « non prévu » :
 * charge payée, revenu reçu) qui ressemblent à une échéance attendue encore libre (K13). Deux conditions, jamais l'une sans l'autre :
 *  - la date nominale de l'échéance est à 45 jours au plus de la date saisie ;
 *  - les montants se ressemblent (15 % pour un montant exact, 40 % pour un montant approximatif ; montant prévu inconnu : le
 *    doute ne peut pas être écarté).
 * L'échéance doit être de même nature (un revenu ne double pas une charge), de la même personne quand les deux la connaissent,
 * et libre : aucun versement rattaché, pas déclarée « non versée ». Pour chaque règle, seules l'échéance libre la plus proche
 * avant et celle la plus proche après la date saisie comptent.
 * Le moteur PROPOSE : il ne rattache jamais tout seul. L'utilisateur rattache la saisie, ou confirme qu'elle est distincte
 * (`elementsDistincts`). Tant que le doute demeure, les périodes concernées sont « à vérifier » : aucun reste libre trompeur.
 */
function chercherSaisiesSansRattachement(contexte: ContexteSaisies): Rapprochement[] {
  const { faits, versements, rentrees, distincts, statuts, echeances, versementsParCle, periodes, periodeParCle, anomalies, incoherencesParPeriode } = contexte;
  const entrees = preparerRechercheDeCandidats(echeances, statuts, versementsParCle);

  interface Saisie {
    type: 'versement' | 'rentree';
    id: string;
    date: DateCivile;
    montant: Centimes;
    nature: NatureRegle;
    personne: string | null;
    libelle: string;
  }
  const saisies: Saisie[] = [];
  for (const versement of versements) {
    if (versement.echeanceCle === null && versement.nature !== undefined) {
      saisies.push({
        type: 'versement',
        id: versement.id,
        date: versement.dateReelle,
        montant: versement.montant,
        nature: versement.nature,
        personne: versement.personne ?? null,
        libelle: versement.libelle ?? 'Non prévu',
      });
    }
  }
  for (const rentree of rentrees) {
    saisies.push({ type: 'rentree', id: rentree.id, date: rentree.dateReelle, montant: rentree.montant, nature: 'revenu', personne: rentree.personne ?? null, libelle: rentree.libelle });
  }

  const resultat: Rapprochement[] = [];
  for (const saisie of saisies) {
    if (distincts.has(saisie.id)) {
      continue;
    }
    // Une saisie datée AVANT la première période n'est comptée nulle part : aucun double comptage possible. Une saisie datée
    // APRÈS la dernière période calculée est signalée quand même sur les échéances voisines qui sont calculées : ainsi le résultat
    // d'une période ne dépend jamais de la durée demandée.
    const indexSaisie = indexPeriodeContenant(periodes, saisie.date);
    const premiere = periodes[0];
    if (indexSaisie < 0 && (premiere === undefined || comparerDates(saisie.date, premiere.debut) < 0)) {
      continue;
    }
    const { candidats, suggestion } = chercherCandidats(saisie, entrees, { rayon: RAYON_SAISIE_SANS_RATTACHEMENT, regleAcceptee: () => true });
    if (candidats.length === 0) {
      continue;
    }
    resultat.push({ type: saisie.type, motif: 'saisie-sans-rattachement', reference: saisie.id, cleIntrouvable: null, regleId: null, candidats, suggestion });

    const premier = candidats[0];
    const regleDuPremier = premier === undefined ? undefined : faits.regles.find((r) => r.id === premier.regleId);
    const objet = saisie.type === 'versement' ? `Le versement « ${saisie.libelle} » (${saisie.id})` : `La rentrée « ${saisie.libelle} » (${saisie.id})`;
    anomalies.push({
      code: 'saisie-a-rapprocher',
      message: `${objet} du ${libelleDate(saisie.date)} n'est rattaché à aucune échéance, alors qu'${candidats.length === 1 ? 'une échéance attendue lui ressemble' : 'des échéances attendues lui ressemblent'} : à rattacher, ou à confirmer comme distinct.`,
      ...(saisie.type === 'versement' ? { versementId: saisie.id } : {}),
    });
    const touchees = new Set<number>(indexSaisie >= 0 ? [indexSaisie] : []);
    for (const candidat of candidats) {
      const index = periodeParCle.get(candidat.cle);
      if (index !== undefined) {
        touchees.add(index);
      }
    }
    for (const index of [...touchees].sort((a, b) => a - b)) {
      incoherencesParPeriode[index]?.push({
        code: 'K13',
        message: `${objet} du ${libelleDate(saisie.date)} ressemble à une échéance attendue de « ${regleDuPremier?.libelle ?? premier?.regleId ?? ''} » (${libelleDate(premier?.dateNominale ?? saisie.date)}) : le même argent risque d'être compté deux fois. Rattachez-le à cette échéance, ou confirmez qu'il est distinct.`,
        donnees: { reference: saisie.id, type: saisie.type, candidats: candidats.length },
      });
    }
  }
  return resultat;
}

/**
 * Les dépenses saisies à la main (ou leurs parts, une par catégorie) qui ressemblent à une charge attendue encore libre (K14, R5.9).
 * Comme K13, côté dépenses : même nature (une charge), même seuils de montant (15 % si le prévu est exact, 40 % s'il est approximatif ;
 * prévu inconnu : le doute demeure).
 *  - Catégorie connue des DEUX côtés et identique : échéance libre jusqu'à 366 jours ; au-delà de 45 jours elle est proposée mais
 *    jamais suggérée (R5.9.4). Deux catégories connues et différentes : aucune alerte (R5.9.5).
 *  - Part SANS catégorie : rien ne permet d'écarter le doute par la catégorie. Elle est comparée à toutes les charges sur le montant
 *    et la date seulement (mêmes seuils de montant, 45 jours au plus, montant prévu connu) et n'est jamais suggérée.
 *  - Charge SANS catégorie (K18) : le moteur ne peut pas vérifier qu'une dépense saisie ne la double pas, et se taire compterait la
 *    même somme deux fois sans le dire. Comparer les seuls montants proposerait une dépense sur deux (un plein de courses de 240 €
 *    ressemble à un crédit de 250 €) : la période où cette charge a une échéance libre ET où une dépense est comptée est donc « à
 *    vérifier » (aucun reste libre) tant que la charge n'a pas de catégorie. C'est le prérequis, à la création de chaque charge.
 * Le moteur propose, il ne rattache jamais seul : l'utilisateur rattache la part, ou confirme qu'elle est distincte (`elementsDistincts`).
 */
function chercherDepensesRessemblantes(contexte: ContexteSaisies, saisies: readonly SaisieDepense[]): RapprochementDepense[] {
  const { faits, distincts, statuts, echeances, versementsParCle, periodes, periodeParCle, anomalies, incoherencesParPeriode } = contexte;
  const entrees = preparerRechercheDeCandidats(echeances, statuts, versementsParCle);
  const reglesParId = new Map(faits.regles.map((r) => [r.id, r] as const));
  const categorieDeLaRegle = (regleId: string): string | null => {
    const categorie = reglesParId.get(regleId)?.categorie;
    return categorie === undefined || categorie === null || categorie === '' ? null : categorie;
  };
  const resultat: RapprochementDepense[] = [];
  // Les périodes où une dépense AVEC catégorie est comptée (une charge sans catégorie y est invérifiable, K18).
  const periodesAvecDepenseCategorisee = new Set<number>();
  for (const saisie of saisies) {
    // Une dépense datée AVANT la première période n'est comptée dans aucune période (sauf choix de l'utilisateur de la compter dans
    // la première) : aucun double comptage possible.
    const premiere = periodes[0];
    const dateDeComptage =
      saisie.dansLaPremierePeriode === true && premiere !== undefined && comparerDates(saisie.date, premiere.debut) < 0 ? premiere.debut : saisie.date;
    const indexSaisie = indexPeriodeContenant(periodes, dateDeComptage);
    if (indexSaisie < 0 && (premiere === undefined || comparerDates(dateDeComptage, premiere.debut) < 0)) {
      continue;
    }
    const sansCategorie = saisie.categorie === null || saisie.categorie === '';
    if (indexSaisie >= 0 && !sansCategorie) {
      periodesAvecDepenseCategorisee.add(indexSaisie);
    }
    if (distincts.has(saisie.reference)) {
      continue;
    }
    const aComparer = { date: dateDeComptage, montant: saisie.montant, nature: 'charge' as const, personne: null };
    const { candidats, suggestion } = sansCategorie
      ? {
          // Part sans catégorie : le montant et la date seulement, jamais de suggestion.
          candidats: chercherCandidats(aComparer, entrees, { rayon: RAYON_SAISIE_SANS_RATTACHEMENT, montantConnuExige: true, regleAcceptee: () => true }).candidats,
          suggestion: null,
        }
      : chercherCandidats(aComparer, entrees, { rayon: DISTANCE_MAXIMALE_RAPPROCHEMENT, regleAcceptee: (regleId) => categorieDeLaRegle(regleId) === saisie.categorie });
    if (candidats.length === 0) {
      continue;
    }
    resultat.push({ reference: saisie.reference, candidats, suggestion, categorieComparee: !sansCategorie });
    const premier = candidats[0];
    const regleDuPremier = premier === undefined ? undefined : reglesParId.get(premier.regleId);
    const objet = `La dépense « ${saisie.libelle} » (${saisie.reference})`;
    anomalies.push({
      code: 'depense-a-rapprocher',
      message: `${objet} du ${libelleDate(saisie.date)} ressemble à ${candidats.length === 1 ? 'une échéance attendue' : 'des échéances attendues'}${sansCategorie ? ' (cette dépense n\'a pas de catégorie : seuls le montant et la date ont pu être comparés)' : ' de la même catégorie'} : à rattacher, ou à confirmer comme distincte.`,
    });
    const touchees = new Set<number>(indexSaisie >= 0 ? [indexSaisie] : []);
    for (const candidat of candidats) {
      const index = periodeParCle.get(candidat.cle);
      if (index !== undefined) {
        touchees.add(index);
      }
    }
    for (const index of [...touchees].sort((a, b) => a - b)) {
      incoherencesParPeriode[index]?.push({
        code: 'K14',
        message: `${objet} du ${libelleDate(saisie.date)} ressemble à l'échéance attendue de « ${regleDuPremier?.libelle ?? premier?.regleId ?? ''} » (${libelleDate(premier?.dateNominale ?? saisie.date)}) : le même argent risque d'être compté deux fois. Rattachez-la à cette échéance, ou confirmez qu'elle est distincte.`,
        donnees: { reference: saisie.reference, type: 'depense', candidats: candidats.length, categorieComparee: !sansCategorie },
      });
    }
  }

  // K18 : une charge sans catégorie dont une échéance libre tombe dans une période où une dépense est comptée. UNE seule incohérence
  // par charge et par période (une période longue peut contenir deux échéances de la même charge), UNE seule anomalie par charge.
  const signalees = new Set<string>();
  const parPeriode = new Set<string>();
  for (const [regleId, liste] of entrees.echeancesParRegle) {
    const regle = reglesParId.get(regleId);
    const premiere = liste[0];
    if (
      regle === undefined ||
      regle.informative === true ||
      premiere === undefined ||
      familleDeNature(premiere.nature) !== 'charge' ||
      categorieDeLaRegle(regleId) !== null
    ) {
      continue;
    }
    for (const echeance of liste) {
      const index = periodeParCle.get(echeance.cle);
      if (index === undefined || !periodesAvecDepenseCategorisee.has(index) || !entrees.estLibre(echeance)) {
        continue;
      }
      if (!signalees.has(regleId)) {
        signalees.add(regleId);
        anomalies.push({
          code: 'charge-sans-categorie',
          message: `La charge « ${regle.libelle} » n'a pas de catégorie : l'application ne peut pas vérifier qu'une dépense saisie ne la double pas. Indiquez sa catégorie.`,
        });
      }
      if (parPeriode.has(`${index}|${regleId}`)) {
        continue;
      }
      parPeriode.add(`${index}|${regleId}`);
      incoherencesParPeriode[index]?.push({
        code: 'K18',
        message: `La charge « ${regle.libelle} » (échéance du ${libelleDate(echeance.dateNominale)}) n'a pas de catégorie, alors que des dépenses sont saisies dans cette période : le même argent risque d'être compté deux fois sans qu'on puisse le voir. Indiquez la catégorie de cette charge.`,
        donnees: { regleId, cle: echeance.cle },
      });
    }
  }
  return resultat;
}

/** Ce que le moteur propose quand des versements ou des précisions n'ont plus d'échéance (aucun calcul n'est modifié). */
export function proposerRapprochements(faits: FaitsMoteur, options: OptionsCalcul): Rapprochement[] {
  return calculerBilans(faits, options).rapprochements;
}

/**
 * Le choix de l'utilisateur pour un élément proposé :
 *  - une échéance (`cle`) : le versement, la précision ou la rentrée occasionnelle s'y rattache ;
 *  - `null` : un versement est détaché (« non prévu ») et, comme une rentrée, CONFIRMÉ comme distinct de toute échéance attendue.
 * `complete` (versement ou rentrée rattachés) dit « c'est tout ce que j'ai reçu pour cette échéance » : la ligne compte alors
 * la somme réellement reçue et non le plus grand du prévu et du reçu.
 */
export interface ChoixRapprochement {
  type: 'versement' | 'statut' | 'rentree';
  reference: string;
  cle: string | null;
  complete?: boolean;
}

/**
 * Applique les choix de l'utilisateur et rend de NOUVEAUX faits (les faits reçus ne sont jamais modifiés).
 * Un versement garde sa date réelle et son montant ; seule sa clé change (ou il devient « non prévu » avec sa nature).
 * Une rentrée occasionnelle rattachée devient un versement de l'échéance choisie (même identifiant, même date, même montant).
 * Rien n'est vérifié ici : si la clé choisie n'existe pas, le calcul suivant le signalera de nouveau.
 */
export function appliquerRapprochements(faits: FaitsMoteur, choix: readonly ChoixRapprochement[]): FaitsMoteur {
  const versements = [...(faits.versements ?? [])];
  const statuts = [...(faits.statuts ?? [])];
  let rentrees = [...(faits.rentreesOccasionnelles ?? [])];
  const distincts = new Set(faits.elementsDistincts ?? []);
  const reglesConnues = (cle: string): { regleId: string; dateNominale: DateCivile } => {
    const cible = lireCleEcheance(cle);
    if (cible === null || !faits.regles.some((r) => r.id === cible.regleId)) {
      throw new ErreurMoteur(`« ${cle} » n'est pas une échéance d'une règle connue.`);
    }
    return cible;
  };
  const marquerComplete = (cle: string): void => {
    const position = statuts.findIndex((s) => s.cle === cle);
    const statut = statuts[position];
    if (statut === undefined) {
      statuts.push({ cle, complete: true });
    } else {
      statuts[position] = { ...statut, complete: true };
    }
  };
  for (const element of choix) {
    if (element.type === 'versement') {
      const position = versements.findIndex((v) => v.id === element.reference);
      const versement = versements[position];
      if (versement === undefined) {
        throw new ErreurMoteur(`Le versement ${element.reference} n'existe pas : rien n'a été rattaché.`);
      }
      if (element.cle === null) {
        const cleActuelle = versement.echeanceCle === null ? null : lireCleEcheance(versement.echeanceCle);
        const regle = cleActuelle === null ? undefined : faits.regles.find((r) => r.id === cleActuelle.regleId);
        const nature = versement.nature ?? regle?.nature;
        if (nature === undefined) {
          throw new ErreurMoteur(`Le versement ${element.reference} ne peut pas devenir « non prévu » : sa nature (revenu, charge…) est inconnue.`);
        }
        versements[position] = { ...versement, echeanceCle: null, nature };
        distincts.add(versement.id);
      } else {
        reglesConnues(element.cle);
        versements[position] = { ...versement, echeanceCle: element.cle };
        distincts.delete(versement.id);
        if (element.complete === true) {
          marquerComplete(element.cle);
        }
      }
    } else if (element.type === 'rentree') {
      const position = rentrees.findIndex((r) => r.id === element.reference);
      const rentree = rentrees[position];
      if (rentree === undefined) {
        throw new ErreurMoteur(`La rentrée occasionnelle ${element.reference} n'existe pas : rien n'a été rattaché.`);
      }
      if (element.cle === null) {
        distincts.add(rentree.id);
        continue;
      }
      const cible = reglesConnues(element.cle);
      const regle = faits.regles.find((r) => r.id === cible.regleId);
      if (regle?.nature !== 'revenu') {
        throw new ErreurMoteur(`Une rentrée occasionnelle ne se rattache qu'à l'échéance d'un revenu (« ${element.cle} » n'en est pas une).`);
      }
      if (versements.some((v) => v.id === rentree.id)) {
        throw new ErreurMoteur(`Un versement porte déjà l'identifiant ${rentree.id} : la rentrée n'a pas été rattachée.`);
      }
      versements.push({
        id: rentree.id,
        echeanceCle: element.cle,
        dateReelle: rentree.dateReelle,
        montant: rentree.montant,
        libelle: rentree.libelle,
        ...(rentree.personne !== undefined ? { personne: rentree.personne } : {}),
      });
      rentrees = rentrees.filter((r) => r.id !== rentree.id);
      distincts.delete(rentree.id);
      if (element.complete === true) {
        marquerComplete(element.cle);
      }
    } else {
      const position = statuts.findIndex((s) => s.cle === element.reference);
      const statut = statuts[position];
      if (statut === undefined) {
        throw new ErreurMoteur(`Aucune précision ne porte sur ${element.reference} : rien n'a été rattaché.`);
      }
      if (element.cle === null) {
        throw new ErreurMoteur('Une précision se rattache à une échéance : elle ne peut pas être détachée (supprimez-la si elle ne sert plus).');
      }
      reglesConnues(element.cle);
      if (statuts.some((s, i) => i !== position && s.cle === element.cle)) {
        throw new ErreurMoteur(`L'échéance ${element.cle} a déjà sa propre précision : rien n'a été écrasé.`);
      }
      statuts[position] = { ...statut, cle: element.cle };
    }
  }
  // « C'est complet » suit son versement : quand le dernier versement quitte une clé, la précision de cette clé le suit
  // (sauf si l'utilisateur a choisi autre chose pour elle, ou si la cible a déjà sa propre précision). Sans cela, la ligne
  // rattachée compterait le plus grand du prévu et du reçu au lieu de la somme réellement payée.
  for (const element of choix) {
    if (element.type !== 'versement' || element.cle === null) {
      continue;
    }
    const avant = (faits.versements ?? []).find((v) => v.id === element.reference)?.echeanceCle ?? null;
    if (
      avant === null ||
      choix.some((c) => c.type === 'statut' && c.reference === avant) ||
      versements.some((v) => v.echeanceCle === avant)
    ) {
      continue;
    }
    const position = statuts.findIndex((s) => s.cle === avant);
    const statut = statuts[position];
    if (statut !== undefined && !statuts.some((s) => s.cle === element.cle)) {
      statuts[position] = { ...statut, cle: element.cle };
    }
  }
  return {
    ...faits,
    versements,
    statuts,
    ...(faits.rentreesOccasionnelles !== undefined || rentrees.length !== (faits.rentreesOccasionnelles ?? []).length ? { rentreesOccasionnelles: rentrees } : {}),
    ...(distincts.size > 0 || faits.elementsDistincts !== undefined ? { elementsDistincts: [...distincts].sort() } : {}),
  };
}

function construireBilan(
  periode: Periode,
  lignes: Ligne[],
  faits: FaitsMoteur,
  options: OptionsCalcul,
  completude: Record<CategorieFaits, EtatCompletude>,
  incoherencesDeLaPeriode: readonly Incoherence[],
  surResteLibre?: Centimes,
): BilanPeriode {
  let revenus = 0;
  let charges = 0;
  let epargnePrevue = 0;
  const manques: ManqueLigne[] = [];
  const estimes: string[] = [];
  for (const ligne of lignes) {
    if (ligne.informative) {
      continue;
    }
    if (ligne.montantCompte === null) {
      manques.push({ ligneId: ligne.id, libelle: ligne.libelle, nature: ligne.nature, motif: 'montant-inconnu' });
      continue;
    }
    if (ligne.etat === 'partiel' && ligne.montantPrevu === null) {
      manques.push({ ligneId: ligne.id, libelle: ligne.libelle, nature: ligne.nature, motif: 'total-inconnu' });
    }
    if (ligne.nature === 'revenu') {
      revenus += ligne.montantCompte;
    } else if (ligne.nature === 'epargne') {
      epargnePrevue += ligne.montantCompte;
    } else if (ligne.provisionBudgetId === undefined) {
      charges += ligne.montantCompte;
    }
    if (
      ligne.etat === 'estime' ||
      (ligne.etat === 'partiel' && ligne.precisionPrevue === 'approximatif' && (ligne.montantPrevu ?? 0) > ligne.montantRecu)
    ) {
      estimes.push(ligne.id);
    }
  }

  const reserve = options.budgetsReserves;
  const budgetsReserves = typeof reserve === 'function' ? reserve(periode) : (reserve ?? 0);
  verifierCentimes(budgetsReserves, 'Budgets réservés');

  verifierCentimes(surResteLibre ?? 0, 'Dépenses payées par le reste libre');
  const sousTotalConnu = revenus - charges - epargnePrevue - budgetsReserves - (surResteLibre ?? 0);
  // Une catégorie qui n'est pas déclarée « complète » est un MANQUE (R19.3) : aucun reste libre, même si chaque ligne connue est exacte.
  const categoriesACompleter = CATEGORIES.filter((categorie) => completude[categorie] !== 'complete');
  const calculPartiel = manques.length > 0 || categoriesACompleter.length > 0;

  // K1 : les totaux doivent être la somme des lignes, recalculée ici autrement que dans la boucle ci-dessus.
  const incoherences: Incoherence[] = [...incoherencesDeLaPeriode];
  const sommeParNature = (natures: readonly NatureRegle[]): number =>
    lignes
      .filter((l) => !l.informative && l.provisionBudgetId === undefined && l.montantCompte !== null && natures.includes(l.nature))
      .reduce((total, l) => total + (l.montantCompte ?? 0), 0);
  if (
    sommeParNature(['revenu']) !== revenus ||
    sommeParNature(['charge', 'credit']) !== charges ||
    sommeParNature(['epargne']) !== epargnePrevue
  ) {
    incoherences.push({
      code: 'K1',
      message: 'Les totaux de la période ne sont pas la somme de ses lignes (l\'équation de conservation n\'est pas vraie au centime).',
      donnees: { revenus, charges, epargnePrevue },
    });
  }
  incoherences.sort(
    (a, b) =>
      (a.code < b.code ? -1 : a.code > b.code ? 1 : 0) ||
      (a.message < b.message ? -1 : a.message > b.message ? 1 : 0) ||
      (JSON.stringify(a.donnees) < JSON.stringify(b.donnees) ? -1 : JSON.stringify(a.donnees) > JSON.stringify(b.donnees) ? 1 : 0),
  );
  const aVerifier = incoherences.length > 0;
  const resteLibre = calculPartiel || aVerifier ? null : sousTotalConnu;

  // Toujours triées : le résultat ne dépend jamais de l'ordre dans lequel les règles ont été saisies.
  const actives = reglesActives(faits.regles, periode).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const echeancesParRegle = actives.map((regle) => ({
    regleId: regle.id,
    libelle: regle.libelle,
    nombre: lignes.filter((l) => l.origine === 'echeance' && l.regleId === regle.id).length,
  }));

  const mois = moisToucheParLaPeriode(periode);
  const zerosConnus: ZeroConnu[] = [];
  for (const regle of actives) {
    const nombre = echeancesParRegle.find((e) => e.regleId === regle.id)?.nombre ?? 0;
    const actuelle = versionAu(regle, periode.debut)?.version;
    if (
      nombre === 0 &&
      actuelle?.moisConcernes !== undefined &&
      actuelle.moisConcernes.length > 0 &&
      mois.every((m) => !actuelle.moisConcernes?.includes(m))
    ) {
      zerosConnus.push({ regleId: regle.id, libelle: regle.libelle, nature: regle.nature, motif: 'mois-non-concerne' });
    }
  }

  const avertissements: Avertissement[] = [];
  const tropLongue = periode.nombreDeJours > SEUIL_PERIODE_LONGUE;
  const tropCourte = periode.nombreDeJours < SEUIL_PERIODE_COURTE;
  if (tropLongue || tropCourte || periode.bornesModifiees !== null) {
    const multiples = echeancesParRegle.filter((e) => e.nombre >= 2);
    const qualite = tropLongue ? 'inhabituellement longue' : tropCourte ? 'inhabituellement courte' : 'modifiée';
    const modifiee =
      periode.bornesModifiees === null
        ? ''
        : ` Elle a été ${periode.bornesModifiees === 'prolongee' ? 'prolongée' : 'raccourcie'} par un changement de type de période.`;
    const detail =
      multiples.length > 0
        ? ` ${multiples.map((e) => `${capitaliser(nombreEnLettres(e.nombre))} échéances de « ${e.libelle} »`).join(', ')} y figurent.`
        : '';
    avertissements.push({
      code: 'A3',
      periode: periode.debut,
      message: `Période ${qualite} (${periode.nombreDeJours} jours).${modifiee}${detail}`,
      donnees: {
        nombreDeJours: periode.nombreDeJours,
        bornesModifiees: periode.bornesModifiees,
        reglesAvecPlusieursEcheances: multiples.length,
        plusGrandNombreDEcheances: multiples.reduce((max, e) => Math.max(max, e.nombre), 0),
      },
    });
  }

  return {
    periode,
    lignes,
    revenus,
    charges,
    epargnePrevue,
    budgetsReserves,
    ...(surResteLibre === undefined ? {} : { depensesSurResteLibre: surResteLibre }),
    resteLibre,
    sousTotalConnu,
    calculPartiel,
    manques,
    categoriesACompleter,
    completudeUtilisee: completude,
    incoherences,
    aVerifier,
    fiabilite: calculPartiel || aVerifier ? 'insuffisant' : 'probable',
    estimes,
    zerosConnus,
    echeancesParRegle,
    avertissements,
    equation:
      resteLibre === null
        ? null
        : {
            gauche: revenus,
            droite: charges + epargnePrevue + budgetsReserves + (surResteLibre ?? 0) + resteLibre,
            juste: revenus === charges + epargnePrevue + budgetsReserves + (surResteLibre ?? 0) + resteLibre,
          },
  };
}

function capitaliser(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** A6 : une règle MENSUELLE a zéro ou deux (ou plus) échéances dans une période de durée normale (R2.11, P3). */
function ajouterAvertissementsA6(bilans: BilanPeriode[], regles: readonly RegleRecurrente[]): void {
  for (let i = 0; i < bilans.length; i += 1) {
    const bilan = bilans[i];
    if (bilan === undefined) {
      continue;
    }
    const periode = bilan.periode;
    const duree = periode.nombreDeJours;
    if (
      duree < SEUIL_PERIODE_COURTE ||
      duree > SEUIL_PERIODE_LONGUE ||
      periode.suiviCommenceLe !== null ||
      periode.ouverte ||
      periode.previsionnelle ||
      periode.bornesModifiees !== null
    ) {
      continue;
    }
    const dernierJour = ajouterJours(periode.fin, -1);
    for (const regle of regles) {
      if (regle.informative === true) {
        continue;
      }
      const active = versionAu(regle, periode.debut);
      if (active === null || active.version.frequence.type !== 'mensuelle') {
        continue;
      }
      const couvreToutLaPeriode = active.finVersion === null || comparerDates(active.finVersion, periode.fin) >= 0;
      const commenceAvant = regle.debut === undefined || regle.debut === null || comparerDates(regle.debut, periode.debut) <= 0;
      const finitApres =
        regle.derniereEcheance === undefined || regle.derniereEcheance === null || comparerDates(regle.derniereEcheance, dernierJour) >= 0;
      if (!couvreToutLaPeriode || !commenceAvant || !finitApres) {
        continue;
      }
      if (active.version.moisConcernes !== undefined && active.version.moisConcernes.length > 0) {
        continue;
      }
      const nombre = bilan.echeancesParRegle.find((e) => e.regleId === regle.id)?.nombre ?? 0;
      if (nombre === 1) {
        continue;
      }
      const precedente = bilans[i - 1]?.echeancesParRegle.find((e) => e.regleId === regle.id)?.nombre ?? null;
      const suivante = bilans[i + 1]?.echeancesParRegle.find((e) => e.regleId === regle.id)?.nombre ?? null;
      const phrase = (n: number): string => `${nombreEnLettres(n)} échéance${n > 1 ? 's' : ''}`;
      let message = `Cette période contient ${phrase(nombre)} de « ${regle.libelle} ».`;
      if (suivante !== null && suivante !== 1) {
        message += ` La période suivante en contiendra ${phrase(suivante)}.`;
      } else if (precedente !== null && precedente !== 1) {
        message += ` La période précédente en contenait ${phrase(precedente)}.`;
      }
      bilan.avertissements.push({
        code: 'A6',
        periode: periode.debut,
        message,
        donnees: { regleId: regle.id, libelle: regle.libelle, nombre, precedente, suivante },
      });
    }
  }
}

/** A4 (attendu en retard) et A5 (date du jour antérieure à une date réelle déjà saisie) : ils dépendent de la date du jour. */
function ajouterAvertissementsDeRetard(
  bilans: BilanPeriode[],
  versements: readonly Versement[],
  rentrees: readonly RentreeOccasionnelle[],
  aujourdhui: DateCivile,
): void {
  const periodes = bilans.map((b) => b.periode);
  for (const bilan of bilans) {
    for (const ligne of bilan.lignes) {
      if (
        ligne.origine === 'echeance' &&
        !ligne.informative &&
        ligne.nature !== 'epargne' &&
        (ligne.etat === 'attendu' || ligne.etat === 'estime' || ligne.etat === 'inconnu' || ligne.etat === 'partiel') &&
        ligne.dateNominale !== null &&
        comparerDates(ligne.dateNominale, aujourdhui) < 0
      ) {
        bilan.avertissements.push({
          code: 'A4',
          periode: bilan.periode.debut,
          message: `« ${ligne.libelle} » est attendu depuis le ${libelleDate(ligne.dateNominale)}.`,
          donnees: { ligneId: ligne.id, depuisLe: ligne.dateNominale },
        });
      }
    }
  }
  const dates: { date: DateCivile; ref: string }[] = [
    ...versements.map((v) => ({ date: v.dateReelle, ref: v.id })),
    ...rentrees.map((r) => ({ date: r.dateReelle, ref: r.id })),
  ];
  for (const { date, ref } of dates) {
    if (comparerDates(date, aujourdhui) > 0) {
      const index = indexPeriodeContenant(periodes, date);
      const cible = index >= 0 ? bilans[index] : undefined;
      const avertissement: Avertissement = {
        code: 'A5',
        periode: cible?.periode.debut ?? null,
        message: `La date du jour (${libelleDate(aujourdhui)}) est antérieure à une date réelle déjà saisie (${libelleDate(date)}).`,
        donnees: { reference: ref, dateReelle: date },
      };
      (cible ?? bilans[0])?.avertissements.push(avertissement);
    }
  }
}

