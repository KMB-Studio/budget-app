// V1.95, décision 3 : le compte RÉELLEMENT crédité par un remboursement réel.
// Ce module ne lit que des faits explicites (`DestinationRemboursement`). Il ne devine jamais le compte (ni d'après la facture, ni d'après le compte débité, ni d'après un libellé
// ou un solde), ne crée ni virement, ni apport, ni revenu, ni second remboursement : il produit au plus UN mouvement d'entrée sur un livret par remboursement, que le stock
// physique additionne une fois, et des avertissements structurés. Le résultat budgétaire n'en dépend jamais.
import { estDateValide } from './dates.ts';
import type { DateCivile } from './dates.ts';
import { ErreurMoteur } from './erreurs.ts';
import { faitEpargneEstRealise } from './fiabilite.ts';
import type { Remboursement } from './budgets-types.ts';
import type { AvertissementEpargne, DestinationRemboursement, MouvementEpargne, RemboursementADestinationInconnue } from './epargne-types.ts';

export interface DestinationsLues {
  mouvements: Extract<MouvementEpargne, { type: 'remboursement' }>[];
  avertissements: AvertissementEpargne[];
  /** Remboursements d'une facture payée depuis un livret, sans aucun fait de destination (voir `concernes`). */
  inconnus: RemboursementADestinationInconnue[];
}

/** Un remboursement réalisé : daté d'un jour passé et, s'il est anticipé, confirmé (même règle que le budget). */
export const remboursementRealise = (r: Remboursement, aujourdhui: DateCivile): boolean =>
  faitEpargneEstRealise(r.date, r.montant, r.paiementAnticipe, aujourdhui, { nature: 'remboursement', sens: 'entree' });
const idValide = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
export const PREFIXE_REMBOURSEMENT = 'remboursement:';
const lien = (echeanceCle: string | null | undefined, depenseIds: readonly string[] | undefined): string => JSON.stringify([echeanceCle ?? null, [...(depenseIds ?? [])].sort()]);
const cleDestination = (d: DestinationRemboursement['destination']): string => (d.genre === 'courant' ? 'courant' : 'epargne:' + d.compteId);

/** Forme seulement : liste, objets, identifiants non vides et distincts, destination connue. Tout le reste est jugé au remboursement (jamais ignoré en silence). */
function lireForme(liste: readonly DestinationRemboursement[]): void {
  if (!Array.isArray(liste)) throw new ErreurMoteur('Destinations de remboursement : liste attendue.');
  const ids = new Set<string>();
  for (const e of liste as readonly unknown[]) {
    if (e === null || typeof e !== 'object') throw new ErreurMoteur('Destination de remboursement : fait invalide.');
    const f = e as Partial<DestinationRemboursement>;
    if (!idValide(f.id) || ids.has(f.id)) throw new ErreurMoteur('Destination de remboursement : identifiant vide ou déjà utilisé.');
    ids.add(f.id);
    if (!idValide(f.remboursementId)) throw new ErreurMoteur('Destination de remboursement : le remboursement concerné est requis.');
    const d = f.destination as { genre?: unknown; compteId?: unknown } | null | undefined;
    if (d === null || typeof d !== 'object') throw new ErreurMoteur('Destination de remboursement : la destination est requise.');
    if (d.genre === 'epargne') {
      if (!idValide(d.compteId)) throw new ErreurMoteur('Destination de remboursement : le livret crédité est requis.');
    } else if (d.genre !== 'courant') throw new ErreurMoteur('Destination de remboursement : « courant » ou « epargne » attendu.');
  }
}

/** Vrai si et seulement si l'instantané du fait est EXACTEMENT celui du remboursement actuel et daté d'un jour valide entre le remboursement et le calcul (partagé avec les attributions). */
export function instantaneCorrespond(f: { date: DateCivile; montant: number; echeanceCle: string | null; depenseIds?: readonly string[]; faiteLe: DateCivile; revisionFinanciere?: number },
  r: Remboursement, aujourdhui: DateCivile): boolean {
  if (f.date !== r.date || f.montant !== r.montant || lien(f.echeanceCle, f.depenseIds) !== lien(r.echeanceCle, r.depenseIds)) return false;
  if ((f.revisionFinanciere ?? 0) !== (r.paiementAnticipe?.revisionFinanciere ?? 0)) return false;
  return estDateValide(f.faiteLe) && f.faiteLe >= r.date && f.faiteLe <= aujourdhui;
}
/** Idem, et le livret existe. */
function correspond(f: DestinationRemboursement, r: Remboursement, aujourdhui: DateCivile, comptes: ReadonlySet<string>): boolean {
  return instantaneCorrespond(f, r, aujourdhui) && (f.destination.genre === 'courant' || comptes.has(f.destination.compteId));
}

/**
 * `concernes` : les clés d'échéance des factures payées DIRECTEMENT depuis un livret (paiement réalisé). Seul le remboursement d'une telle facture, sans aucun fait, est rendu dans
 * `inconnus` (« destination inconnue ») : tout autre remboursement sans fait garde le chemin d'avant. Les inconnus ne sont jamais des avertissements de la situation d'épargne.
 * Sans fait et sans facture concernée, rien n'est construit (aucun coût).
 */
export function lireDestinationsRemboursement(a: {
  liste: readonly DestinationRemboursement[] | undefined;
  remboursements: readonly Remboursement[];
  comptes: ReadonlySet<string>;
  debutSuivi: DateCivile;
  aujourdhui: DateCivile;
  concernes: ReadonlySet<string>;
}): DestinationsLues {
  const lus: DestinationsLues = { mouvements: [], avertissements: [], inconnus: [] };
  const liste = a.liste ?? [];
  if (a.liste !== undefined) lireForme(a.liste);
  if (liste.length === 0 && a.concernes.size === 0) return lus;

  const parRemboursement = new Map<string, DestinationRemboursement[]>();
  for (const f of [...liste].sort((x, y) => cmp(x.id, y.id))) {
    const groupe = parRemboursement.get(f.remboursementId);
    if (groupe === undefined) parRemboursement.set(f.remboursementId, [f]);
    else groupe.push(f);
  }
  const remboursements = new Map<string, Remboursement>();
  for (const r of a.remboursements) if (!remboursements.has(r.id)) remboursements.set(r.id, r);
  const realise = (r: Remboursement): boolean => remboursementRealise(r, a.aujourdhui);

  for (const remboursementId of [...parRemboursement.keys()].sort(cmp)) {
    const faits = parRemboursement.get(remboursementId)!;
    const r = remboursements.get(remboursementId);
    if (r === undefined || r.supprime === true) {
      for (const f of faits) lus.avertissements.push({ code: 'remboursement-destination-introuvable', mouvementId: f.id });
      continue;
    }
    // Un remboursement non réalisé (daté d'un jour à venir, ou anticipé non confirmé) n'a encore reçu aucun argent : le fait est sans effet et sans avertissement, comme un paiement prévu.
    if (!realise(r)) continue;
    const bons: DestinationRemboursement[] = [];
    for (const f of faits) {
      if (correspond(f, r, a.aujourdhui, a.comptes)) bons.push(f);
      else lus.avertissements.push({ code: 'remboursement-destination-incompatible', mouvementId: f.id });
    }
    if (bons.length === 0) continue;
    // Deux destinations différentes pour un même remboursement : aucune n'est retenue (jamais l'une des deux « au hasard »). Deux faits identiques comptent une seule fois.
    if (new Set(bons.map(f => cleDestination(f.destination))).size > 1) {
      lus.avertissements.push({ code: 'remboursement-destination-ambigue', mouvementId: remboursementId });
      continue;
    }
    const destination = bons[0]!.destination;
    if (destination.genre === 'epargne' && r.date >= a.debutSuivi) {
      lus.mouvements.push({ id: PREFIXE_REMBOURSEMENT + remboursementId, date: r.date, montant: r.montant, realise: realise(r), type: 'remboursement',
        compteId: destination.compteId, remboursementId });
    }
  }
  if (a.concernes.size > 0) {
    for (const r of [...remboursements.values()].sort((x, y) => cmp(x.id, y.id))) {
      if (r.supprime === true || parRemboursement.has(r.id) || r.echeanceCle === null || r.echeanceCle === undefined || !a.concernes.has(r.echeanceCle)) continue;
      if (r.date < a.debutSuivi || !realise(r)) continue;
      lus.inconnus.push({ remboursementId: r.id, date: r.date, montant: r.montant });
    }
  }
  return lus;
}
