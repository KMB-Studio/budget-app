// V1.95, décision 4 : la preuve EXPLICITE, par livret, de la part ordinaire d'un remboursement (`AttributionRemboursement`).
// Ce module ne lit que des faits explicites : il ne devine jamais quel livret a financé quoi (ni « le dernier paiement d'abord », ni le compte crédité). Il dit seulement quelles preuves
// correspondent encore, champ pour champ, au remboursement d'aujourd'hui, et lesquelles sont périmées. Aucun argent n'est créé ni déplacé ici : la répartition des couvertures est
// appliquée par le calcul des budgets, et vérifiée par la lecture E1.
import type { DateCivile } from './dates.ts';
import { ErreurMoteur } from './erreurs.ts';
import type { Remboursement } from './budgets-types.ts';
import { instantaneCorrespond, remboursementRealise } from './epargne-destinations-remboursement.ts';
import type { AttributionRemboursement, PartAttribuee } from './epargne-types.ts';

export interface AttributionsLues {
  /** Remboursement → parts, pour les preuves valides et réalisées (jamais dupliquées). */
  demandes: Map<string, readonly PartAttribuee[]>;
  /** Les preuves périmées ou impossibles (désignent la preuve, jamais le remboursement). */
  invalides: string[];
}

const idValide = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const empreinte = (parts: readonly PartAttribuee[]): string => JSON.stringify([...parts].map(p => [p.compteId, p.montant]).sort((a, b) => cmp(String(a[0]), String(b[0]))));

/** Forme seulement : liste, objets, identifiants non vides et distincts, parts = liste de {livret, montant entier strictement positif} sur des livrets distincts. Tout le reste est jugé au remboursement. */
function lireForme(liste: readonly AttributionRemboursement[]): void {
  if (!Array.isArray(liste)) throw new ErreurMoteur('Attributions de remboursement : liste attendue.');
  const ids = new Set<string>();
  for (const e of liste as readonly unknown[]) {
    if (e === null || typeof e !== 'object') throw new ErreurMoteur('Attribution de remboursement : fait invalide.');
    const f = e as Partial<AttributionRemboursement>;
    if (!idValide(f.id) || ids.has(f.id)) throw new ErreurMoteur('Attribution de remboursement : identifiant vide ou déjà utilisé.');
    ids.add(f.id);
    if (!idValide(f.remboursementId)) throw new ErreurMoteur('Attribution de remboursement : le remboursement concerné est requis.');
    if (!Array.isArray(f.parts)) throw new ErreurMoteur('Attribution de remboursement : la liste des parts est requise.');
    const livrets = new Set<string>();
    for (const p of f.parts as readonly unknown[]) {
      const part = p as Partial<PartAttribuee> | null;
      if (part === null || typeof part !== 'object' || !idValide(part.compteId) || livrets.has(part.compteId)) throw new ErreurMoteur('Attribution de remboursement : livret vide ou répété.');
      livrets.add(part.compteId);
      if (typeof part.montant !== 'number' || !Number.isSafeInteger(part.montant) || part.montant <= 0) throw new ErreurMoteur('Attribution de remboursement : une part est un montant entier strictement positif.');
    }
  }
}

export function lireAttributionsRemboursement(a: {
  liste: readonly AttributionRemboursement[] | undefined;
  remboursements: readonly Remboursement[];
  comptes: ReadonlySet<string>;
  aujourdhui: DateCivile | undefined;
}): AttributionsLues {
  const lus: AttributionsLues = { demandes: new Map(), invalides: [] };
  if (a.liste === undefined) return lus;
  lireForme(a.liste);
  if (a.aujourdhui === undefined || a.liste.length === 0) return lus;
  const aujourdhui = a.aujourdhui;
  const parRemboursement = new Map<string, AttributionRemboursement[]>();
  for (const f of [...a.liste].sort((x, y) => cmp(x.id, y.id))) {
    const groupe = parRemboursement.get(f.remboursementId);
    if (groupe === undefined) parRemboursement.set(f.remboursementId, [f]);
    else groupe.push(f);
  }
  const remboursements = new Map<string, Remboursement>();
  for (const r of a.remboursements) if (!remboursements.has(r.id)) remboursements.set(r.id, r);
  for (const remboursementId of [...parRemboursement.keys()].sort(cmp)) {
    const faits = parRemboursement.get(remboursementId)!;
    const r = remboursements.get(remboursementId);
    if (r === undefined || r.supprime === true) { for (const f of faits) lus.invalides.push(f.id); continue; }
    // Un remboursement non réalisé n'a encore rendu aucun argent : la preuve est sans effet (comme un paiement prévu), jamais refusée.
    if (!remboursementRealise(r, aujourdhui)) continue;
    const bons = faits.filter(f => instantaneCorrespond(f, r, aujourdhui) && f.parts.every(p => a.comptes.has(p.compteId)) && f.parts.reduce((total, p) => total + p.montant, 0) <= r.montant);
    for (const f of faits) if (!bons.includes(f)) lus.invalides.push(f.id);
    if (bons.length === 0) continue;
    // Deux preuves identiques comptent une seule fois ; deux preuves qui se contredisent : aucune n'est retenue.
    if (new Set(bons.map(f => empreinte(f.parts))).size > 1) { for (const f of bons) lus.invalides.push(f.id); continue; }
    lus.demandes.set(remboursementId, bons[0]!.parts);
  }
  return lus;
}
