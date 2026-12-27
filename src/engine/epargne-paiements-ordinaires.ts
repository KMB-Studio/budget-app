// V1.93 : lecture des confirmations de PAIEMENT INTÉGRALEMENT ORDINAIRE (réserve de la provision épuisée, le reste de la facture payé par l'épargne ordinaire du livret).
// Comme pour le paiement mixte (V1.90), ce module ne lit que des faits explicites et ne crée aucun mouvement, aucun virement, aucun revenu : il dit seulement si une
// confirmation correspond encore, champ pour champ, au paiement réel d'aujourd'hui. Aucun arrondi, aucune tolérance. Une confirmation de paiement mixte n'est jamais lue ici.
import { lireDate } from './dates.ts';
import type { DateCivile } from './dates.ts';
import { ErreurMoteur } from './erreurs.ts';
import type { PaiementReel } from './epargne-paiements-mixtes.ts';
import type { ConfirmationPaiementOrdinaire } from './epargne-types.ts';

const idValide = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** Forme seulement : liste, objets, identifiants non vides et distincts. Tout le reste est jugé au paiement (jamais ignoré en silence). */
export function lireConfirmationsPaiementOrdinaire(liste: readonly ConfirmationPaiementOrdinaire[] | undefined): readonly ConfirmationPaiementOrdinaire[] {
  if (liste === undefined) return [];
  if (!Array.isArray(liste)) throw new ErreurMoteur('Confirmations de paiement ordinaire : liste attendue.');
  const ids = new Set<string>();
  for (const e of liste as readonly unknown[]) {
    if (e === null || typeof e !== 'object') throw new ErreurMoteur('Confirmation de paiement ordinaire : fait invalide.');
    const id = (e as { id?: unknown }).id;
    if (!idValide(id) || ids.has(id)) throw new ErreurMoteur('Confirmation de paiement ordinaire : identifiant vide ou déjà utilisé.');
    ids.add(id);
  }
  return liste;
}

function dateValide(v: unknown): v is DateCivile {
  if (!idValide(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  try { lireDate(v); return true; } catch { return false; }
}

/**
 * Vrai si et seulement si l'instantané de la confirmation est EXACTEMENT celui des faits actuels : même versement, même provision, même compte, même date,
 * même montant total (strictement positif), même révision financière (absente = 0) ; confirmée un jour valide compris entre la date du paiement (incluse)
 * et la date du calcul (incluse). Un fait portant une part ordinaire (`montantOrdinaire`) est une confirmation de paiement MIXTE : il ne correspond jamais ici.
 */
export function confirmationOrdinaireCorrespond(c: ConfirmationPaiementOrdinaire, p: PaiementReel, aujourdhui: DateCivile): boolean {
  if (c === null || typeof c !== 'object' || 'montantOrdinaire' in c) return false;
  if (c.versementId !== p.versementId || c.compteId !== p.compteId || c.budgetId !== p.budgetId) return false;
  if (c.date !== p.date || c.montant !== p.montant || (c.revisionFinanciere ?? 0) !== p.revisionFinanciere) return false;
  if (!(p.montant > 0)) return false;
  return dateValide(c.faiteLe) && c.faiteLe >= p.date && c.faiteLe <= aujourdhui;
}
