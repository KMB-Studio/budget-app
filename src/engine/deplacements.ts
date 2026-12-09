// Temps 2B-2 : les outils PURS des déplacements d'argent. Aucun écran, aucun stockage, aucune horloge.
//
// Une somme d'un budget est faite de MORCEAUX : chaque morceau garde la période dont il vient (son « origine »). Son statut (sûr ou non
// confirmé) n'est jamais stocké : il se RECALCULE à chaque calcul d'après les confirmations de sa période d'origine (R4.14, M1). Un
// déplacement emporte donc l'origine des morceaux qu'il prend, et seule la confirmation de la période d'origine les rend sûrs (M6).
//
// Le reste libre et l'épargne ne sont pas des budgets : ils portent des morceaux (ce qui y est entré) et le reste est de l'argent « frais »
// de la période du déplacement, qui se comporte comme une dotation de cette période (M6, point 2).

import type { Centimes } from './types.ts';

/** Un morceau d'argent : la période d'origine (son rang dans les périodes calculées) et le montant. */
export interface Morceau {
  origine: number;
  montant: Centimes;
}

export const sommeMorceaux = (morceaux: readonly Morceau[]): Centimes => morceaux.reduce((total, m) => total + m.montant, 0);

/** Fusionne les morceaux de même origine, écarte les morceaux vides, range du plus ancien au plus récent. */
export function fusionnerMorceaux(morceaux: readonly Morceau[]): Morceau[] {
  const parOrigine = new Map<number, Centimes>();
  for (const morceau of morceaux) {
    if (morceau.montant > 0) {
      parOrigine.set(morceau.origine, (parOrigine.get(morceau.origine) ?? 0) + morceau.montant);
    }
  }
  return [...parOrigine.entries()].map(([origine, montant]) => ({ origine, montant })).sort((a, b) => a.origine - b.origine);
}

export interface Prelevement {
  /** Les morceaux pris (leur origine est conservée). */
  pris: Morceau[];
  /** Ce qui reste après le prélèvement. */
  reste: Morceau[];
  /** Ce que les morceaux ne contenaient pas : jamais inventé, laissé à l'appelant. */
  manque: Centimes;
}

/**
 * Prélève `montant` dans les morceaux : d'abord ceux qui passent en premier (`enPremier`), puis les autres, chacun du plus ancien au
 * plus récent. Un budget consomme le SÛR d'abord (R4.14.1) ; le reste libre et l'épargne rendent d'abord le NON CONFIRMÉ, qui suit
 * l'argent (R4.14.2) : ainsi une somme non confirmée ne devient jamais sûre en passant par eux.
 */
export function prelever(morceaux: readonly Morceau[], montant: Centimes, enPremier: (morceau: Morceau) => boolean): Prelevement {
  const ordre = [...fusionnerMorceaux(morceaux)].sort((a, b) => Number(!enPremier(a)) - Number(!enPremier(b)) || a.origine - b.origine);
  const pris: Morceau[] = [];
  const reste: Morceau[] = [];
  let aPrendre = montant;
  for (const morceau of ordre) {
    const part = Math.min(morceau.montant, aPrendre);
    aPrendre -= part;
    if (part > 0) {
      pris.push({ origine: morceau.origine, montant: part });
    }
    if (morceau.montant - part > 0) {
      reste.push({ origine: morceau.origine, montant: morceau.montant - part });
    }
  }
  return { pris: fusionnerMorceaux(pris), reste: fusionnerMorceaux(reste), manque: aPrendre };
}

/** Un montant en euros, pour les messages : « 40,00 € » (aucune division : le moteur ne calcule jamais en décimales). */
export function libelleEuros(centimes: Centimes): string {
  const negatif = centimes < 0;
  const chiffres = String(Math.abs(centimes)).padStart(3, '0');
  const entiers = chiffres.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${negatif ? '−' : ''}${entiers},${chiffres.slice(-2)} €`;
}
