// Temps 2C-4 : factures payées DIRECTEMENT depuis un compte d'épargne.
// Ce module ne lit que des faits explicites (`PaiementDepuisEpargne`) qui désignent un versement DÉJÀ saisi d'une charge ou d'un crédit.
// Il ne crée aucun versement, aucune dépense, aucun déplacement ni aucun revenu : le montant, la date et l'état « réalisé / prévu / à confirmer »
// sont ceux du versement (le même état que celui qui décide si le versement consomme la provision). La sortie du compte est un fait de
// provenance : elle ne change AUCUN montant du budget, donc aucun euro ne peut être compté deux fois.
import { lireCleEcheance } from './echeances.ts';
import { ErreurMoteur } from './erreurs.ts';
import type { DateCivile } from './dates.ts';
import type { AvertissementEpargne, MouvementEpargne, PaiementDepuisEpargne } from './epargne-types.ts';
import type { Centimes, FaitsMoteur, NatureRegle } from './types.ts';

type EtatDuVersement = (versementId: string, nature: NatureRegle) => { date: DateCivile; montant: Centimes; realise: boolean } | null;
export interface PaiementsDirectsLus {
  mouvements: Extract<MouvementEpargne, { type: 'paiement' }>[];
  avertissements: AvertissementEpargne[];
}

const idValide = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
export const PREFIXE_PAIEMENT_DIRECT = 'paiement-direct:';

/**
 * `etat` n'est construit que si au moins un fait est fourni (aucun coût sans le fait).
 * Rien n'est jamais refusé pour une raison financière : un fait incohérent donne un avertissement et aucune sortie inventée.
 */
export function lirePaiementsDepuisEpargne(
  faits: FaitsMoteur,
  liste: readonly PaiementDepuisEpargne[] | undefined,
  etat: () => EtatDuVersement,
): PaiementsDirectsLus {
  const lus: PaiementsDirectsLus = { mouvements: [], avertissements: [] };
  if (liste === undefined) return lus;
  if (!Array.isArray(liste)) throw new ErreurMoteur('Paiements directs depuis l’épargne : liste attendue.');
  const ids = new Set<string>();
  for (const e of liste as readonly unknown[]) {
    if (e === null || typeof e !== 'object') throw new ErreurMoteur('Paiement direct depuis l’épargne : fait invalide.');
    const f = e as Partial<PaiementDepuisEpargne>;
    if (!idValide(f.id) || ids.has(f.id)) throw new ErreurMoteur('Paiement direct depuis l’épargne : identifiant vide ou déjà utilisé.');
    ids.add(f.id);
    if (!idValide(f.versementId)) throw new ErreurMoteur('Paiement direct depuis l’épargne : le versement payé est requis.');
    if (!idValide(f.compteId)) throw new ErreurMoteur('Paiement direct depuis l’épargne : le compte d’épargne est requis.');
  }
  if (liste.length === 0) return lus;

  const parVersement = new Map<string, PaiementDepuisEpargne[]>();
  for (const e of [...liste].sort((a, b) => cmp(a.id, b.id))) {
    const groupe = parVersement.get(e.versementId);
    if (groupe === undefined) parVersement.set(e.versementId, [e]);
    else groupe.push(e);
  }
  const versements = new Map<string, NonNullable<FaitsMoteur['versements']>[number]>();
  for (const v of faits.versements ?? []) if (!versements.has(v.id)) versements.set(v.id, v);
  const lireEtat = etat();

  for (const versementId of [...parVersement.keys()].sort(cmp)) {
    const entrees = parVersement.get(versementId)!;
    const avertir = (code: AvertissementEpargne['code']): void => {
      for (const e of entrees) lus.avertissements.push({ code, mouvementId: e.id, compteId: e.compteId });
    };
    const v = versements.get(versementId);
    if (v === undefined) { avertir('paiement-direct-introuvable'); continue; }
    // Comme les versements d'épargne : un fait antérieur au début du suivi n'est jamais compté.
    if (v.dateReelle < faits.debutSuivi) continue;
    let nature: NatureRegle | undefined;
    let informative = false;
    if (v.echeanceCle === null) nature = v.nature;
    else {
      const cle = lireCleEcheance(v.echeanceCle);
      const regle = cle === null ? undefined : faits.regles.find(r => r.id === cle.regleId);
      nature = regle?.nature;
      informative = regle?.informative === true;
    }
    // Seule une charge ou un crédit se paie : un revenu, une épargne ou une aide versée au propriétaire (informative) n'est pas une facture.
    if ((nature !== 'charge' && nature !== 'credit') || informative) { avertir('paiement-direct-incompatible'); continue; }
    const fait = lireEtat(versementId, nature);
    if (fait === null) { avertir('paiement-direct-introuvable'); continue; }
    const comptes = new Set(entrees.map(e => e.compteId));
    // Un même versement déclaré plusieurs fois ne sort qu'UNE fois du compte. Deux comptes différents : jamais devinés (stock ambigu).
    if (entrees.length > 1) lus.avertissements.push({ code: 'paiement-direct-duplique', mouvementId: entrees[0]!.id, ...(comptes.size === 1 ? { compteId: entrees[0]!.compteId } : {}) });
    lus.mouvements.push({
      id: PREFIXE_PAIEMENT_DIRECT + entrees[0]!.id, date: fait.date, montant: fait.montant, realise: fait.realise,
      type: 'paiement', versementId, echeanceCle: v.echeanceCle, entreeIds: entrees.map(e => e.id),
      ...(comptes.size === 1 ? { compteId: entrees[0]!.compteId } : {}),
    });
  }
  return lus;
}
