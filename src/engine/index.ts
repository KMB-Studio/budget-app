// Moteur financier de l'étape 2 — temps 2A : revenus, périodes et charges.
// Le moteur est PUR : aucun écran, aucun stockage, aucune horloge, aucun hasard.
// Il ne reçoit jamais d'information sur la personne : il ne calcule que des faits (montants, dates, règles).

export * from './dates.ts';
export { cleEcheance, genererEcheances, lireCleEcheance } from './echeances.ts';
export type { Echeance } from './echeances.ts';
export { ErreurMoteur } from './erreurs.ts';
export { genererPeriodes, indexPeriodeContenant, SEUIL_PERIODE_COURTE, SEUIL_PERIODE_LONGUE } from './periodes.ts';
export type { EntreePeriodes } from './periodes.ts';
export { calculerBilans } from './calcul.ts';
export type * from './types.ts';
