// Moteur financier de l'étape 2 — temps 2A : revenus, périodes et charges.
// Le moteur est PUR : aucun écran, aucun stockage, aucune horloge, aucun hasard.
// Il ne reçoit jamais d'information sur la personne : il ne calcule que des faits (montants, dates, règles).

export * from './dates.ts';
export { cleEcheance, genererEcheances, lireCleEcheance } from './echeances.ts';
export type { Echeance } from './echeances.ts';
export { ErreurMoteur } from './erreurs.ts';
export {
  ajouterPeriodesPrevisionnelles,
  genererPeriodes,
  indexPeriodeContenant,
  SEUIL_PERIODE_COURTE,
  SEUIL_PERIODE_LONGUE,
} from './periodes.ts';
export type { EcheancePrincipaleAttendue, EntreePeriodes } from './periodes.ts';
export { appliquerRapprochements, calculerBilans, calculerBilansAvecExtension, proposerRapprochements, toutesCompletes } from './calcul.ts';
export type { ChoixRapprochement, ContexteExtension, ExtensionCalcul, SaisieDepense } from './calcul.ts';
export type * from './types.ts';
export { appliquerChoixDepenses, appliquerChoixDeplacements, calculerBilansAvecBudgets, comparerBudgets, incoherencesDe } from './budgets.ts';
export { NATURES_DES_DEPLACEMENTS, NATURES_DES_MONTANTS, NATURES_DES_REMBOURSEMENTS } from './budgets-types.ts';
export { repartirAuPlusGrandReste, ventilerArgentPaye } from './remboursements.ts';
export { libelleEuros } from './deplacements.ts';
export type * from './budgets-types.ts';
