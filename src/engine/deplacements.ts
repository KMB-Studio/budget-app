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

/**
 * Fusionne les morceaux de même origine, écarte les morceaux vides, range du plus ancien au plus récent.
 *
 * Chemin rapide (indexation, résultat strictement identique) : quand les morceaux sont déjà ranges (origines strictement croissantes,
 * montants strictement positifs, ce que produit cette fonction elle-même), il n'y a rien à fusionner ni à trier : on rend des copies.
 */
export function fusionnerMorceaux(morceaux: readonly Morceau[]): Morceau[] {
  let precedent = -Infinity;
  let range = true;
  for (const morceau of morceaux) {
    if (!(morceau.montant > 0) || !(morceau.origine > precedent)) {
      range = false;
      break;
    }
    precedent = morceau.origine;
  }
  if (range) {
    return morceaux.map((morceau) => ({ origine: morceau.origine, montant: 0 + morceau.montant }));
  }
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
  // Les morceaux ranges (un par origine, du plus ancien au plus récent). Indexation : au lieu de retrier toute la liste avec une
  // fonction de comparaison, on passe deux fois sur la liste rangée (d'abord « enPremier », puis les autres), ce qui donne exactement
  // le même ordre (les origines sont uniques) ; les parts prises sont rangées par position, donc « pris » et « reste » sortent déjà
  // du plus ancien au plus récent, sans nouvelle fusion.
  const ranges = fusionnerMorceaux(morceaux);
  const premiers = ranges.map((morceau) => Boolean(enPremier(morceau)));
  const parts: number[] = new Array<number>(ranges.length).fill(0);
  let aPrendre = montant;
  for (const passe of [true, false]) {
    for (let i = 0; i < ranges.length; i += 1) {
      if (premiers[i] !== passe) {
        continue;
      }
      const morceau = ranges[i] as Morceau;
      const part = Math.min(morceau.montant, aPrendre);
      aPrendre -= part;
      parts[i] = part;
    }
  }
  const pris: Morceau[] = [];
  const reste: Morceau[] = [];
  for (let i = 0; i < ranges.length; i += 1) {
    const morceau = ranges[i] as Morceau;
    const part = parts[i] as number;
    if (part > 0) {
      pris.push({ origine: morceau.origine, montant: part });
    }
    if (morceau.montant - part > 0) {
      reste.push({ origine: morceau.origine, montant: morceau.montant - part });
    }
  }
  return { pris, reste, manque: aPrendre };
}

/** Un montant en euros, pour les messages : « 40,00 € » (aucune division : le moteur ne calcule jamais en décimales). */
export function libelleEuros(centimes: Centimes): string {
  const negatif = centimes < 0;
  const chiffres = String(Math.abs(centimes)).padStart(3, '0');
  const entiers = chiffres.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${negatif ? '−' : ''}${entiers},${chiffres.slice(-2)} €`;
}

// ───────────────────────── L'ordre des déplacements d'une même date (heure inconnue) ─────────────────────────
//
// Le même jour, les DÉPENSES passent toujours d'abord (M4). Entre eux, des déplacements de la même date n'ont pas d'heure : le moteur
// cherche, parmi TOUS les ordres possibles, celui qui laisse le moins d'argent « non couvert » (zéro s'il en existe un) ; à égalité, le
// premier dans l'ordre des identifiants (le résultat ne dépend jamais de l'ordre de saisie). Deux garanties, testées :
//  - JAMAIS de déficit masqué : une alerte (K17) est donnée exactement quand AUCUN ordre ne couvre tout, et ce que le budget n'avait pas
//    reste un dépassement payé par le reste libre ;
//  - JAMAIS d'opération modifiée : l'ordre est interne au calcul, la date, le montant, le sens et l'identifiant restent ceux qui ont été saisis.

/** Un déplacement vu seulement par ses montants : le budget qu'il quitte (ou `null`) et celui où il entre (ou `null`). */
export interface MouvementDeBudget {
  id: string;
  montant: Centimes;
  depuis: string | null;
  vers: string | null;
}

/** Ce qu'un budget contient (`solde`) et ce que le reste libre a déjà payé pour lui (`dette`) à un moment du jour. */
export interface EtatDeBudget {
  solde: Centimes;
  dette: Centimes;
}

/**
 * Au plus ce nombre de déplacements à la même date : tous les ordres sont essayés ; au-delà, un ordre glouton (sûr, mais pas toujours le meilleur).
 * Limite validée PROVISOIREMENT par le propriétaire (9 décembre 2026, 19 h 58 UTC) : revue OBLIGATOIRE au lot 2B-4, avec les performances sur téléphone.
 */
export const LIMITE_ORDRE_COMPLET = 6;

/** Passe un déplacement sur des états de budgets (les mêmes règles que le calcul) et rend ce que le budget d'origine n'avait pas. */
function passerMouvement(etats: Map<string, EtatDeBudget>, m: MouvementDeBudget): Centimes {
  let manque = 0;
  if (m.depuis !== null) {
    const etat = etats.get(m.depuis);
    if (etat !== undefined) {
      const couvert = Math.min(etat.solde, m.montant);
      etat.solde -= couvert;
      manque = m.montant - couvert;
      etat.dette += manque;
    }
  }
  if (m.vers !== null) {
    const etat = etats.get(m.vers);
    if (etat !== undefined) {
      // Ce qui entre couvre d'abord le dépassement déjà payé par le reste libre (R6).
      const reglement = Math.min(etat.dette, etat.solde + m.montant);
      etat.solde += m.montant - reglement;
      etat.dette -= reglement;
    }
  }
  return manque;
}

const copieEtats = (etats: Map<string, EtatDeBudget>): Map<string, EtatDeBudget> => new Map([...etats.entries()].map(([id, e]) => [id, { ...e }]));

/** L'ordre (liste d'identifiants) dans lequel passer des déplacements de la même date : celui qui couvre le mieux, puis l'ordre des identifiants. */
export function ordreQuiCouvreLeMieux(mouvements: readonly MouvementDeBudget[], etats: ReadonlyMap<string, EtatDeBudget>): string[] {
  const tries = [...mouvements].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (tries.length <= 1) {
    return tries.map((m) => m.id);
  }
  if (tries.length > LIMITE_ORDRE_COMPLET) {
    // Ordre glouton : le premier déplacement couvert, sinon le premier. Toujours sûr (un ordre qui couvre tout est une preuve), parfois
    // une alerte inutile quand il existe un meilleur ordre : limite validée provisoirement, à revoir obligatoirement au lot 2B-4 (chaînes complexes, performances sur téléphone).
    const restants = [...tries];
    const etatsGlouton = copieEtats(new Map(etats));
    const ordre: string[] = [];
    while (restants.length > 0) {
      const couvrable = restants.findIndex((m) => m.depuis === null || (etatsGlouton.get(m.depuis)?.solde ?? 0) >= m.montant);
      const [prochain] = restants.splice(couvrable < 0 ? 0 : couvrable, 1);
      if (prochain !== undefined) {
        passerMouvement(etatsGlouton, prochain);
        ordre.push(prochain.id);
      }
    }
    return ordre;
  }
  let meilleur: { manque: Centimes; ordre: string[] } = { manque: Number.POSITIVE_INFINITY, ordre: tries.map((m) => m.id) };
  const explorer = (restants: readonly MouvementDeBudget[], etatsCourants: Map<string, EtatDeBudget>, manque: Centimes, ordre: readonly string[]): void => {
    if (manque >= meilleur.manque) {
      return; // à égalité on garde le premier trouvé : l'ordre des identifiants
    }
    if (restants.length === 0) {
      meilleur = { manque, ordre: [...ordre] };
      return;
    }
    for (let i = 0; i < restants.length && meilleur.manque > 0; i += 1) {
      const m = restants[i]!;
      const suite = copieEtats(etatsCourants);
      const perdu = passerMouvement(suite, m);
      explorer([...restants.slice(0, i), ...restants.slice(i + 1)], suite, manque + perdu, [...ordre, m.id]);
    }
  };
  explorer(tries, copieEtats(new Map(etats)), 0, []);
  return meilleur.ordre;
}
