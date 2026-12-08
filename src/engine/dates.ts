// Dates du calendrier local, au format AAAA-MM-JJ (sans heure, sans fuseau horaire).
// Le moteur n'utilise ni l'horloge de l'appareil ni l'objet Date : tout est calculé en numéros de jour,
// donc le résultat est le même partout et à toute heure (le moteur est « pur »).

import { ErreurMoteur } from './erreurs.ts';

/** Une date du calendrier local : « AAAA-MM-JJ ». */
export type DateCivile = string;

export interface DateDecomposee {
  annee: number;
  mois: number;
  jour: number;
}

const MOTIF_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const JOURS_PAR_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function estBissextile(annee: number): boolean {
  return (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
}

export function joursDansLeMois(annee: number, mois: number): number {
  if (mois === 2 && estBissextile(annee)) {
    return 29;
  }
  return JOURS_PAR_MOIS[mois - 1] ?? 0;
}

function decomposerSansErreur(texte: string): DateDecomposee | null {
  const m = MOTIF_DATE.exec(texte);
  if (m === null) {
    return null;
  }
  const annee = Number(m[1]);
  const mois = Number(m[2]);
  const jour = Number(m[3]);
  if (annee < 1 || mois < 1 || mois > 12 || jour < 1 || jour > joursDansLeMois(annee, mois)) {
    return null;
  }
  return { annee, mois, jour };
}

export function estDateValide(texte: unknown): texte is DateCivile {
  return typeof texte === 'string' && decomposerSansErreur(texte) !== null;
}

/** Décompose « AAAA-MM-JJ ». Refuse une date inexistante (par exemple le 30 février). */
export function lireDate(texte: string, contexte = 'Date'): DateDecomposee {
  const decomposee = typeof texte === 'string' ? decomposerSansErreur(texte) : null;
  if (decomposee === null) {
    throw new ErreurMoteur(`${contexte} : « ${String(texte)} » n'est pas une date valide (format AAAA-MM-JJ).`);
  }
  return decomposee;
}

export function ecrireDate(annee: number, mois: number, jour: number): DateCivile {
  if (annee < 1 || annee > 9999 || mois < 1 || mois > 12 || jour < 1 || jour > joursDansLeMois(annee, mois)) {
    throw new ErreurMoteur(`La date ${annee}-${mois}-${jour} n'existe pas.`);
  }
  return `${String(annee).padStart(4, '0')}-${String(mois).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
}

/** Nombre de jours écoulés depuis le 1er janvier 1970 (négatif avant). Algorithme du calendrier grégorien. */
function numeroDeJourDecompose(annee: number, mois: number, jour: number): number {
  const a = mois <= 2 ? annee - 1 : annee;
  const ere = Math.floor(a / 400);
  const anneeDeLEre = a - ere * 400;
  const moisDepuisMars = (mois + 9) % 12;
  const jourDeLAnnee = Math.floor((153 * moisDepuisMars + 2) / 5) + jour - 1;
  const jourDeLEre = anneeDeLEre * 365 + Math.floor(anneeDeLEre / 4) - Math.floor(anneeDeLEre / 100) + jourDeLAnnee;
  return ere * 146097 + jourDeLEre - 719468;
}

export function numeroDeJour(date: DateCivile): number {
  const d = lireDate(date);
  return numeroDeJourDecompose(d.annee, d.mois, d.jour);
}

export function dateDepuisNumero(numero: number): DateCivile {
  const z = numero + 719468;
  const ere = Math.floor(z / 146097);
  const jourDeLEre = z - ere * 146097;
  const anneeDeLEre = Math.floor(
    (jourDeLEre - Math.floor(jourDeLEre / 1460) + Math.floor(jourDeLEre / 36524) - Math.floor(jourDeLEre / 146096)) /
      365,
  );
  const jourDeLAnnee = jourDeLEre - (365 * anneeDeLEre + Math.floor(anneeDeLEre / 4) - Math.floor(anneeDeLEre / 100));
  const moisDepuisMars = Math.floor((5 * jourDeLAnnee + 2) / 153);
  const jour = jourDeLAnnee - Math.floor((153 * moisDepuisMars + 2) / 5) + 1;
  const mois = moisDepuisMars < 10 ? moisDepuisMars + 3 : moisDepuisMars - 9;
  const annee = anneeDeLEre + ere * 400 + (mois <= 2 ? 1 : 0);
  return ecrireDate(annee, mois, jour);
}

export function ajouterJours(date: DateCivile, jours: number): DateCivile {
  return dateDepuisNumero(numeroDeJour(date) + jours);
}

/** Nombre de jours entre deux dates : positif si `fin` est après `debut`. */
export function differenceEnJours(debut: DateCivile, fin: DateCivile): number {
  return numeroDeJour(fin) - numeroDeJour(debut);
}

export function comparerDates(a: DateCivile, b: DateCivile): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Jour de la semaine : 1 = lundi … 7 = dimanche. */
export function jourDeLaSemaine(date: DateCivile): number {
  const n = numeroDeJour(date);
  return ((((n + 3) % 7) + 7) % 7) + 1;
}

/** Numéro de mois absolu : permet de compter des mois d'une année à l'autre (janvier 2027 = 2027 × 12). */
export function indexDuMois(annee: number, mois: number): number {
  return annee * 12 + (mois - 1);
}

export function moisDepuisIndex(index: number): { annee: number; mois: number } {
  const annee = Math.floor(index / 12);
  return { annee, mois: index - annee * 12 + 1 };
}

/**
 * La date d'un jour donné dans un mois donné. Quand le jour n'existe pas dans ce mois
 * (29, 30 ou 31 dans un mois plus court), c'est le DERNIER JOUR du mois (règle R2.3).
 */
export function dateDuMois(annee: number, mois: number, jour: number): DateCivile {
  return ecrireDate(annee, mois, Math.min(jour, joursDansLeMois(annee, mois)));
}

/** Ajoute des mois en gardant le jour voulu (ramené au dernier jour du mois s'il n'existe pas). */
export function ajouterMois(date: DateCivile, mois: number, jourVoulu?: number): DateCivile {
  const d = lireDate(date);
  const cible = moisDepuisIndex(indexDuMois(d.annee, d.mois) + mois);
  return dateDuMois(cible.annee, cible.mois, jourVoulu ?? d.jour);
}

export function premierDuMois(date: DateCivile): DateCivile {
  const d = lireDate(date);
  return ecrireDate(d.annee, d.mois, 1);
}

const NOMS_DES_MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** « 26 mars 2027 » : pour les messages du moteur (l'affichage final dépend de l'écran). */
export function libelleDate(date: DateCivile): string {
  const d = lireDate(date);
  const jour = d.jour === 1 ? '1er' : String(d.jour);
  return `${jour} ${NOMS_DES_MOIS[d.mois - 1] ?? ''} ${d.annee}`;
}
