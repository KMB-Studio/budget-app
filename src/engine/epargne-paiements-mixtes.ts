// V1.90 : lecture des confirmations de PAIEMENT MIXTE (réserve localisée + épargne ordinaire du même livret).
// Ce module ne lit que des faits explicites et ne crée aucun mouvement, aucun virement, aucun revenu : il dit seulement si une confirmation
// correspond encore, champ pour champ, au paiement réel d'aujourd'hui. Aucun arrondi, aucune tolérance, aucune adaptation du montant.
import { lireDate } from './dates.ts';
import type { DateCivile } from './dates.ts';
import { ErreurMoteur } from './erreurs.ts';
import type { ConfirmationPaiementMixte } from './epargne-types.ts';
import type { Centimes } from './types.ts';

const idValide = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** Forme seulement : liste, objets, identifiants non vides et distincts. Tout le reste est jugé au paiement (jamais ignoré en silence). */
export function lireConfirmationsPaiementMixte(liste: readonly ConfirmationPaiementMixte[] | undefined): readonly ConfirmationPaiementMixte[] {
  if (liste === undefined) return [];
  if (!Array.isArray(liste)) throw new ErreurMoteur('Confirmations de paiement mixte : liste attendue.');
  const ids = new Set<string>();
  for (const e of liste as readonly unknown[]) {
    if (e === null || typeof e !== 'object') throw new ErreurMoteur('Confirmation de paiement mixte : fait invalide.');
    const id = (e as { id?: unknown }).id;
    if (!idValide(id) || ids.has(id)) throw new ErreurMoteur('Confirmation de paiement mixte : identifiant vide ou déjà utilisé.');
    ids.add(id);
  }
  return liste;
}

/** Le paiement réel tel que le moteur le lit AUJOURD'HUI (jamais l'instantané de la confirmation). */
export interface PaiementReel {
  versementId: string;
  compteId: string | undefined;
  date: DateCivile;
  montant: Centimes;
  budgetId: string | null;
  /** Révision financière du versement ; absente = 0. */
  revisionFinanciere: number;
}

function dateValide(v: unknown): v is DateCivile {
  if (!idValide(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  try { lireDate(v); return true; } catch { return false; }
}

/**
 * Vrai si et seulement si l'instantané de la confirmation est EXACTEMENT celui des faits actuels : même versement, même provision, même compte, même
 * date, même montant total, même révision financière (absente = 0) ; part ordinaire strictement comprise entre 0 et le montant ; confirmée un jour
 * valide compris entre la date du paiement (incluse) et la date du calcul (incluse). L'égalité avec le paiement réel impose déjà des dates et des montants
 * valides ; l'égalité stricte de la part ordinaire avec ce que la réserve localisée ne couvre pas (au jour du paiement) impose qu'elle soit entière.
 * Une confirmation incomplète (champ absent) ne correspond jamais.
 */
export function confirmationCorrespond(c: ConfirmationPaiementMixte, p: PaiementReel, aujourdhui: DateCivile): boolean {
  if (c === null || typeof c !== 'object') return false;
  if (c.versementId !== p.versementId || c.compteId !== p.compteId || c.budgetId !== p.budgetId) return false;
  if (c.date !== p.date || c.montant !== p.montant || (c.revisionFinanciere ?? 0) !== p.revisionFinanciere) return false;
  if (!(c.montantOrdinaire > 0 && c.montantOrdinaire < c.montant)) return false;
  return dateValide(c.faiteLe) && c.faiteLe >= p.date && c.faiteLe <= aujourdhui;
}
