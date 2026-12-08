// Échéances : une règle (salaire, loyer, crédit, facture…) produit UNE échéance par date prévue (correction C1).
// Une échéance est identifiée par sa clé (règle + date nominale) : c'est ce qui rend la préparation relançable
// sans jamais créer de doublon.

import {
  ajouterJours,
  comparerDates,
  dateDuMois,
  indexDuMois,
  lireDate,
  moisDepuisIndex,
  numeroDeJour,
  dateDepuisNumero,
  type DateCivile,
} from './dates.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import type { Centimes, Frequence, NatureRegle, PrecisionMontant, RegleRecurrente, VersionRegle } from './types.ts';

export interface Echeance {
  cle: string;
  regleId: string;
  nature: NatureRegle;
  libelle: string;
  personne: string | null;
  informative: boolean;
  /** La date habituelle : elle SEULE choisit la période de l'échéance (R1.2, R2.5). */
  dateNominale: DateCivile;
  /** Date de la règle quand l'utilisateur a déplacé CETTE échéance (la clé, elle, ne change jamais) ; sinon `null`. */
  dateInitiale: DateCivile | null;
  /** Le jour n'était pas connu : le moteur a pris le 1er du mois (V2-3). */
  jourApproximatif: boolean;
  /** Montant prévu ; `null` = inconnu. */
  montantPrevu: Centimes | null;
  precision: PrecisionMontant;
}

const SEPARATEUR_CLE = '@';

export function cleEcheance(regleId: string, dateNominale: DateCivile): string {
  return `${regleId}${SEPARATEUR_CLE}${dateNominale}`;
}

/** Retrouve la règle et la date nominale d'une clé d'échéance (`null` si la clé n'a pas cette forme). */
export function lireCleEcheance(cle: string): { regleId: string; dateNominale: DateCivile } | null {
  const position = cle.lastIndexOf(SEPARATEUR_CLE);
  if (position <= 0) {
    return null;
  }
  return { regleId: cle.slice(0, position), dateNominale: cle.slice(position + 1) };
}

const PAS_EN_MOIS: Record<string, number> = {
  mensuelle: 1,
  bimestrielle: 2,
  trimestrielle: 3,
  semestrielle: 6,
  annuelle: 12,
};

function verifierFrequence(frequence: Frequence, contexte: string): void {
  if (frequence.type === 'irreguliere') {
    const vues = new Set<DateCivile>();
    for (const element of frequence.dates) {
      lireDate(element.date, contexte);
      if (vues.has(element.date)) {
        throw new ErreurMoteur(`${contexte} : la date ${element.date} est saisie deux fois (une échéance par date).`);
      }
      vues.add(element.date);
      if (element.montant !== undefined && element.montant !== null) {
        verifierCentimes(element.montant, contexte);
      }
    }
    return;
  }
  lireDate(frequence.ancrage, `${contexte} (date d'ancrage)`);
  if (frequence.type === 'personnalisee' && (!Number.isSafeInteger(frequence.chaque) || frequence.chaque < 1)) {
    throw new ErreurMoteur(`${contexte} : « tous les N » doit être un nombre entier au moins égal à 1.`);
  }
}

function verifierRegle(regle: RegleRecurrente): void {
  const contexte = `Règle « ${regle.libelle} »`;
  if (regle.versions.length === 0) {
    throw new ErreurMoteur(`${contexte} : au moins une version est nécessaire.`);
  }
  if (regle.debut !== undefined && regle.debut !== null) {
    lireDate(regle.debut, `${contexte} (début)`);
  }
  if (regle.derniereEcheance !== undefined && regle.derniereEcheance !== null) {
    lireDate(regle.derniereEcheance, `${contexte} (dernière échéance)`);
  }
  let precedente: DateCivile | null = null;
  for (const version of regle.versions) {
    lireDate(version.dateEffet, `${contexte} (date d'effet)`);
    if (precedente !== null && comparerDates(precedente, version.dateEffet) >= 0) {
      throw new ErreurMoteur(`${contexte} : les versions doivent avoir des dates d'effet distinctes et croissantes.`);
    }
    precedente = version.dateEffet;
    if (version.montant !== null) {
      verifierCentimes(version.montant, contexte);
      if (version.montant < 0) {
        throw new ErreurMoteur(`${contexte} : un montant n'est jamais négatif (un remboursement n'est pas un revenu négatif).`);
      }
    }
    verifierFrequence(version.frequence, contexte);
    for (const mois of version.moisConcernes ?? []) {
      if (!Number.isInteger(mois) || mois < 1 || mois > 12) {
        throw new ErreurMoteur(`${contexte} : un mois concerné doit être compris entre 1 et 12.`);
      }
    }
  }
}

function moisAutorise(version: VersionRegle, mois: number): boolean {
  return version.moisConcernes === undefined || version.moisConcernes.length === 0 || version.moisConcernes.includes(mois);
}

/** Dates d'une fréquence « tous les N mois » dans [a, b[. Le jour est celui de l'ancrage (ou le 1er si inconnu). */
function datesParMois(version: VersionRegle, ancrage: DateCivile, pas: number, a: DateCivile, b: DateCivile): DateCivile[] {
  const ancre = lireDate(ancrage);
  const jour = version.jourInconnu === true ? 1 : ancre.jour;
  const indexAncrage = indexDuMois(ancre.annee, ancre.mois);
  const da = lireDate(a);
  const db = lireDate(b);
  const resultat: DateCivile[] = [];
  for (let index = indexDuMois(da.annee, da.mois); index <= indexDuMois(db.annee, db.mois); index += 1) {
    if ((((index - indexAncrage) % pas) + pas) % pas !== 0) {
      continue;
    }
    const { annee, mois } = moisDepuisIndex(index);
    if (!moisAutorise(version, mois)) {
      continue;
    }
    // Le jour est calculé à partir de l'ancrage à chaque fois (jamais de mois en mois) : pas de dérive du 31 au 28.
    const date = dateDuMois(annee, mois, jour);
    if (comparerDates(a, date) <= 0 && comparerDates(date, b) < 0) {
      resultat.push(date);
    }
  }
  return resultat;
}

/** Dates d'une fréquence « tous les N jours ou semaines » dans [a, b[ (la suite se prolonge avant l'ancrage). */
function datesParJours(version: VersionRegle, ancrage: DateCivile, pas: number, a: DateCivile, b: DateCivile): DateCivile[] {
  const numeroAncrage = numeroDeJour(ancrage);
  const numeroA = numeroDeJour(a);
  const numeroB = numeroDeJour(b);
  const resultat: DateCivile[] = [];
  const premier = numeroAncrage + Math.ceil((numeroA - numeroAncrage) / pas) * pas;
  for (let numero = premier; numero < numeroB; numero += pas) {
    const date = dateDepuisNumero(numero);
    if (moisAutorise(version, lireDate(date).mois)) {
      resultat.push(date);
    }
  }
  return resultat;
}

interface DateEtMontant {
  date: DateCivile;
  montant: Centimes | null;
}

function datesDeLaVersion(version: VersionRegle, a: DateCivile, b: DateCivile): DateEtMontant[] {
  const frequence = version.frequence;
  if (frequence.type === 'irreguliere') {
    return frequence.dates
      .filter((element) => comparerDates(a, element.date) <= 0 && comparerDates(element.date, b) < 0)
      .map((element) => ({
        date: element.date,
        montant: element.montant !== undefined ? element.montant : version.montant,
      }));
  }
  let dates: DateCivile[];
  if (frequence.type === 'personnalisee') {
    if (frequence.unite === 'mois') {
      dates = datesParMois(version, frequence.ancrage, frequence.chaque, a, b);
    } else {
      dates = datesParJours(version, frequence.ancrage, frequence.unite === 'semaines' ? frequence.chaque * 7 : frequence.chaque, a, b);
    }
  } else {
    dates = datesParMois(version, frequence.ancrage, PAS_EN_MOIS[frequence.type] ?? 1, a, b);
  }
  return dates.map((date) => ({ date, montant: version.montant }));
}

function jourPeutEtreInconnu(frequence: Frequence): boolean {
  return frequence.type !== 'irreguliere' && !(frequence.type === 'personnalisee' && frequence.unite !== 'mois');
}

function maximum(a: DateCivile, b: DateCivile): DateCivile {
  return comparerDates(a, b) >= 0 ? a : b;
}

function minimum(a: DateCivile, b: DateCivile): DateCivile {
  return comparerDates(a, b) <= 0 ? a : b;
}

/**
 * Toutes les échéances d'une règle dont la date nominale est dans [debut, finExclue[.
 * Une échéance par date prévue, jamais deux pour la même date ; triées par date.
 */
export function genererEcheances(regle: RegleRecurrente, debut: DateCivile, finExclue: DateCivile): Echeance[] {
  verifierRegle(regle);
  const resultat: Echeance[] = [];
  const versions = regle.versions;
  for (let i = 0; i < versions.length; i += 1) {
    const version = versions[i];
    if (version === undefined) {
      continue;
    }
    const suivante = versions[i + 1];
    let a = maximum(debut, version.dateEffet);
    if (regle.debut !== undefined && regle.debut !== null) {
      a = maximum(a, regle.debut);
    }
    let b = finExclue;
    if (suivante !== undefined) {
      b = minimum(b, suivante.dateEffet);
    }
    if (regle.derniereEcheance !== undefined && regle.derniereEcheance !== null) {
      b = minimum(b, ajouterJours(regle.derniereEcheance, 1));
    }
    if (comparerDates(a, b) >= 0) {
      continue;
    }
    const approximatif = version.jourInconnu === true && jourPeutEtreInconnu(version.frequence);
    for (const { date, montant } of datesDeLaVersion(version, a, b)) {
      resultat.push({
        cle: cleEcheance(regle.id, date),
        regleId: regle.id,
        nature: regle.nature,
        libelle: regle.libelle,
        personne: regle.personne ?? null,
        informative: regle.informative === true,
        dateNominale: date,
        dateInitiale: null,
        jourApproximatif: approximatif,
        montantPrevu: montant,
        precision: version.precision,
      });
    }
  }
  resultat.sort((x, y) => comparerDates(x.dateNominale, y.dateNominale));
  for (let i = 1; i < resultat.length; i += 1) {
    if (resultat[i]?.cle === resultat[i - 1]?.cle) {
      throw new ErreurMoteur(`Règle « ${regle.libelle} » : deux échéances le même jour (${resultat[i]?.dateNominale ?? ''}).`);
    }
  }
  return resultat;
}
