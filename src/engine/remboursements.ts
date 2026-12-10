// Temps 2B-3 : remboursements, bons d'achat et avoirs. Outils PURS : aucun écran, aucun stockage, aucune horloge, aucun hasard.
//
// Deux outils, tous deux EXACTS au centime (aucune division décimale : le moteur ne calcule jamais en nombres à virgule) :
//  - `repartirAuPlusGrandReste` : le prorata d'un montant sur des poids (point de modèle M12) ;
//  - `ventilerArgentPaye` : l'argent réellement payé par ligne d'un ticket payé en partie par un bon ou un avoir (point de modèle M13).

import type { LigneDeTicket } from './budgets-types.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import type { Centimes } from './types.ts';

/**
 * Répartit un montant au prorata de poids, au centime, au plus grand reste : chaque part est le quotient entier (par défaut), puis les
 * centimes qui manquent vont aux plus grands restes (à égalité, au premier rang : le résultat ne dépend jamais de l'ordre de saisie).
 * La somme des parts est EXACTEMENT le montant ; un poids nul ne reçoit jamais rien. Refuse (sans rien inventer) un montant ou un poids
 * négatif ou non entier, une liste vide, ou des poids qui font zéro.
 */
export function repartirAuPlusGrandReste(montant: Centimes, poids: readonly Centimes[]): Centimes[] {
  verifierCentimes(montant, 'Montant à répartir');
  if (montant < 0) {
    throw new ErreurMoteur('Le montant à répartir ne peut pas être négatif.');
  }
  if (poids.length === 0) {
    throw new ErreurMoteur('Il faut au moins une part pour répartir un montant.');
  }
  for (const p of poids) {
    verifierCentimes(p, 'Poids d\'une part');
    if (p < 0) {
      throw new ErreurMoteur('Le poids d\'une part ne peut pas être négatif.');
    }
  }
  // Les produits peuvent dépasser 2^53 : les calculs intermédiaires sont des entiers exacts (BigInt).
  const total = poids.reduce((somme, p) => somme + BigInt(p), 0n);
  if (total === 0n) {
    throw new ErreurMoteur('Les poids des parts font zéro : rien à répartir.');
  }
  const grand = BigInt(montant);
  const entieres = poids.map((p) => (grand * BigInt(p)) / total);
  const restes = poids.map((p) => (grand * BigInt(p)) % total);
  let manque = montant - entieres.reduce((somme, e) => somme + Number(e), 0);
  const parRestes = poids
    .map((_p, rang) => rang)
    .filter((rang) => (poids[rang] ?? 0) > 0)
    .sort((a, b) => {
      const ra = restes[a] ?? 0n;
      const rb = restes[b] ?? 0n;
      return ra === rb ? a - b : ra > rb ? -1 : 1;
    });
  const parts = entieres.map((e) => Number(e));
  for (const rang of parRestes) {
    if (manque <= 0) {
      break;
    }
    parts[rang] = (parts[rang] ?? 0) + 1;
    manque -= 1;
  }
  return parts;
}

/**
 * L'argent réellement payé par ligne d'un ticket payé en partie par un bon ou un avoir (R9.8, M13). Le prix de chaque ligne n'est jamais
 * modifié par le bon (R9.6) : le bon est un moyen de paiement. Par défaut, l'argent payé (total moins le bon) est réparti au prorata du prix
 * des lignes, au plus grand reste. Si l'utilisateur dit sur quelles lignes il a utilisé le bon (`lignesDuBon`, des rangs), le bon est pris
 * d'abord sur ces lignes (au prorata, sans jamais dépasser une ligne), puis, s'il en reste, sur les autres. Un bon égal ou supérieur au
 * total : rien n'est payé en argent (le reliquat reste un crédit, jamais rendu ici). Le résultat suit l'ordre des lignes.
 */
export function ventilerArgentPaye(lignes: readonly LigneDeTicket[], partBon: Centimes, lignesDuBon?: readonly number[]): Centimes[] {
  if (lignes.length === 0) {
    throw new ErreurMoteur('Un ticket sans ligne ne peut pas être ventilé.');
  }
  for (const ligne of lignes) {
    verifierCentimes(ligne.montant, 'Montant d\'une ligne de ticket');
    if (ligne.montant <= 0) {
      throw new ErreurMoteur('Le montant d\'une ligne de ticket doit être positif.');
    }
  }
  verifierCentimes(partBon, 'Part payée par bon');
  if (partBon < 0) {
    throw new ErreurMoteur('La part payée par bon ne peut pas être négative.');
  }
  const montants = lignes.map((l) => l.montant);
  const total = montants.reduce((somme, m) => somme + m, 0);
  const bon = Math.min(partBon, total);
  if (bon === total) {
    return montants.map(() => 0);
  }
  if (lignesDuBon === undefined || lignesDuBon.length === 0) {
    return repartirAuPlusGrandReste(total - bon, montants);
  }
  const choisies = new Set<number>();
  for (const rang of lignesDuBon) {
    if (!Number.isInteger(rang) || rang < 0 || rang >= lignes.length) {
      throw new ErreurMoteur(`La ligne ${String(rang)} du bon n'existe pas dans ce ticket.`);
    }
    if (choisies.has(rang)) {
      throw new ErreurMoteur(`La ligne ${String(rang)} du bon est donnée deux fois.`);
    }
    choisies.add(rang);
  }
  const rangsChoisis = [...choisies].sort((a, b) => a - b);
  const rangsAutres = montants.map((_m, rang) => rang).filter((rang) => !choisies.has(rang));
  const totalChoisi = rangsChoisis.reduce((somme, rang) => somme + (montants[rang] ?? 0), 0);
  const surLesChoisies = Math.min(bon, totalChoisi);
  const bonParLigne = montants.map(() => 0);
  repartirAuPlusGrandReste(
    surLesChoisies,
    rangsChoisis.map((rang) => montants[rang] ?? 0),
  ).forEach((valeur, i) => {
    bonParLigne[rangsChoisis[i] ?? 0] = valeur;
  });
  if (bon > surLesChoisies) {
    repartirAuPlusGrandReste(
      bon - surLesChoisies,
      rangsAutres.map((rang) => montants[rang] ?? 0),
    ).forEach((valeur, i) => {
      bonParLigne[rangsAutres[i] ?? 0] = valeur;
    });
  }
  return montants.map((m, rang) => m - (bonParLigne[rang] ?? 0));
}
