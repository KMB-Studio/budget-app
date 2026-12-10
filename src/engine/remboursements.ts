// Temps 2B-3 : remboursements, bons d'achat et avoirs. SQUELETTE : les interfaces existent, le comportement n'est pas encore programmé
// (les tests du lot sont écrits et lancés AVANT le code : ils doivent échouer).

import type { Centimes } from './types.ts';
import type { LigneDeTicket } from './budgets-types.ts';

/** Répartit un montant au prorata de poids, au centime, au plus grand reste. */
export function repartirAuPlusGrandReste(_montant: Centimes, _poids: readonly Centimes[]): Centimes[] {
  throw new Error('pas encore programmé');
}

/** L'argent réellement payé par ligne d'un ticket payé en partie par bon ou avoir (R9.8). */
export function ventilerArgentPaye(_lignes: readonly LigneDeTicket[], _partBon: Centimes, _lignesDuBon?: readonly number[]): Centimes[] {
  throw new Error('pas encore programmé');
}
