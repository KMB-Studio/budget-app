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
  indexDuMois,
  lireDate,
  libelleDate,
  moisDepuisIndex,
  type DateCivile,
} from './dates.ts';
import { genererEcheances, lireCleEcheance, type Echeance } from './echeances.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { genererPeriodes, indexPeriodeContenant, SEUIL_PERIODE_COURTE, SEUIL_PERIODE_LONGUE } from './periodes.ts';
import type {
  Anomalie,
  Avertissement,
  BilanPeriode,
  Centimes,
  EtatLigne,
  FaitsMoteur,
  Ligne,
  ManqueLigne,
  NatureRegle,
  OptionsCalcul,
  Periode,
  RegleRecurrente,
  RentreeOccasionnelle,
  ResultatMoteur,
  StatutEcheance,
  Versement,
  ZeroConnu,
} from './types.ts';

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
  anomalies: Anomalie[];
}

function verifierFaits(faits: FaitsMoteur): FaitsVerifies {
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
    statuts.set(statut.cle, statut);
  }
  return { versements, rentrees, statuts, anomalies };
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
  if (choix === undefined || base < 0) {
    return base;
  }
  let cible = base;
  if (choix === 'date-reelle') {
    const premiere = versements.map((v) => v.dateReelle).sort(comparerDates)[0];
    if (premiere !== undefined) {
      cible = indexPeriodeContenant(periodes, premiere);
    }
  } else if (choix === 'periode-precedente') {
    cible = base - 1;
  } else {
    cible = base + 1;
  }
  if (cible < 0 || cible >= periodes.length) {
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
 * Calcule les périodes et leurs bilans (temps 2A). Fonction PURE : mêmes faits et mêmes options, même résultat,
 * quel que soit l'ordre des faits ; aucun effet de bord ; aucune horloge (la date du jour est un paramètre).
 */
export function calculerBilans(faits: FaitsMoteur, options: OptionsCalcul): ResultatMoteur {
  lireDate(options.jusquau, 'Dernier jour à couvrir');
  if (options.aujourdhui !== undefined) {
    lireDate(options.aujourdhui, 'Date du jour');
  }
  const { versements, rentrees, statuts, anomalies } = verifierFaits(faits);

  const periodes = genererPeriodes(
    {
      debutSuivi: faits.debutSuivi,
      reglagesPeriode: faits.reglagesPeriode,
      receptionsParRegle: receptionsRevenuPrincipal(faits, versements),
    },
    options.jusquau,
    options.aujourdhui,
  );
  const premiere = periodes[0];
  const derniere = periodes[periodes.length - 1];
  if (premiere === undefined || derniere === undefined) {
    const parId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    return { periodes: [], versementsHorsPeriodes: [...versements].sort(parId), rentreesHorsPeriodes: [...rentrees].sort(parId), anomalies };
  }

  // Les échéances de toutes les règles, sur toute la durée couverte : une par date prévue, jamais deux.
  // Rien n'est préparé avant le début du suivi (R2.7) : la première période peut commencer plus tôt, pas ses échéances.
  const debutDesEcheances = comparerDates(premiere.debut, faits.debutSuivi) >= 0 ? premiere.debut : faits.debutSuivi;
  const echeances = new Map<string, Echeance>();
  for (const regle of faits.regles) {
    for (const echeance of genererEcheances(regle, debutDesEcheances, derniere.fin)) {
      echeances.set(echeance.cle, echeance);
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
  const horsPeriodes: Versement[] = [];

  // 1. Les échéances.
  for (const echeance of echeances.values()) {
    const rattaches = versementsParCle.get(echeance.cle) ?? [];
    const statut = statuts.get(echeance.cle);
    const base = periodeDeBase(echeance, rattaches, periodes);
    const index = appliquerRattachement(base, statut, rattaches, periodes, echeance, anomalies);
    const periode = periodes[index];
    if (periode === undefined) {
      // Aucune période calculée ne contient cette échéance (elle ouvrira une période à venir) : ses versements, s'il y en a,
      // sont conservés à part. Jamais perdus.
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
      comparerDates(cle.dateNominale, derniere.fin) < 0
    ) {
      anomalies.push({
        code: 'statut-sans-echeance',
        message: `Une précision porte sur l'échéance ${statut.cle}, qui n'existe pas : elle est ignorée.`,
        cle: statut.cle,
      });
    }
  }

  // 5. Les bilans.
  const bilans = periodes.map((periode, index) =>
    construireBilan(periode, (lignesParPeriode[index] ?? []).sort(comparerLignes), faits, options),
  );

  // 6. Les avertissements qui comparent les périodes voisines (A6), puis ceux qui dépendent de la date du jour.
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
    versementsHorsPeriodes: horsPeriodes.sort(parId),
    rentreesHorsPeriodes: rentreesHorsPeriodes.sort(parId),
    anomalies,
  };
}

function construireBilan(periode: Periode, lignes: Ligne[], faits: FaitsMoteur, options: OptionsCalcul): BilanPeriode {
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
    } else {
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

  const sousTotalConnu = revenus - charges - epargnePrevue - budgetsReserves;
  const calculPartiel = manques.length > 0;
  const resteLibre = calculPartiel ? null : sousTotalConnu;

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
    resteLibre,
    sousTotalConnu,
    calculPartiel,
    manques,
    estimes,
    zerosConnus,
    echeancesParRegle,
    avertissements,
    equation:
      resteLibre === null
        ? null
        : { gauche: revenus, droite: charges + epargnePrevue + budgetsReserves + resteLibre, juste: revenus === charges + epargnePrevue + budgetsReserves + resteLibre },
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

