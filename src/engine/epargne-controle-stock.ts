// R-C9 : contrôle informatif des observations. Ce calcul ne reçoit ni les soldes
// en entrée de son registre, ni de prévisions. Il ne modifie aucun morceau du budget.
import type { DateCivile } from './dates.ts';
import { verifierCentimes } from './erreurs.ts';
import type { AvertissementEpargne, MouvementEpargne, SoldeEpargne } from './epargne-types.ts';
import type { Centimes } from './types.ts';

export interface ObservationPourControle {
  compteId: string;
  solde: SoldeEpargne;
}

interface Jour {
  mouvements: MouvementEpargne[];
  observations: ObservationPourControle[];
}

const ajouter = (a: Centimes, b: Centimes): Centimes => {
  const total = a + b;
  verifierCentimes(total, 'Montant suivi en épargne');
  return total;
};

/**
 * Borne basse de la provenance localisée par les seuls mouvements réels.
 * Une observation n'est JAMAIS une entrée dans ce calcul, même si elle corrige un solde.
 *
 * En cas d'opérations multiples dans la même journée, l'heure est inconnue :
 * - toutes les sorties peuvent avoir consommé les entrées du jour ;
 * - une part transférée est certaine au plus à hauteur des morceaux du compte
 *   source qui résistent à toutes ses autres sorties du jour ;
 * - on n'attribue pas un virement ambigu à un compte supposé.
 *
 * Cette borne est volontairement prudente. Quand l'attribution est incertaine,
 * ne pas signaler de différence chiffrée non prouvée. Le registre de provenance
 * du moteur reste intégralement indépendant et n'est jamais effacé par ce contrôle.
 */
export function controlerStockSuivi(
  comptes: ReadonlySet<string>,
  mouvementsReels: readonly MouvementEpargne[],
  observations: readonly ObservationPourControle[],
): AvertissementEpargne[] {
  const jours = new Map<DateCivile, Jour>();
  const jourDe = (date: DateCivile): Jour => {
    let jour = jours.get(date);
    if (!jour) {
      jour = { mouvements: [], observations: [] };
      jours.set(date, jour);
    }
    return jour;
  };
  for (const m of mouvementsReels) jourDe(m.date).mouvements.push(m);
  for (const o of observations) jourDe(o.solde.date).observations.push(o);
  const minimum = new Map<string, Centimes>([...comptes].map(id => [id, 0]));
  const avertissements: AvertissementEpargne[] = [];
  let localisationIncertaine = false;
  const references = (m: MouvementEpargne): (string | undefined)[] =>
    m.type === 'interne' ? [m.deCompteId, m.versCompteId] : [m.compteId];

  for (const date of [...jours.keys()].sort()) {
    const { mouvements, observations: duJour } = jours.get(date)!;
    const anonyme = mouvements.some(m => references(m).some(id => id === undefined || !comptes.has(id)));
    const touches = new Set(mouvements.flatMap(references));
    for (const { compteId, solde } of [...duJour].sort((a,b) => a.compteId < b.compteId ? -1 : a.compteId > b.compteId ? 1 : 0)) {
      if (anonyme || touches.has(compteId)) {
        avertissements.push({ code: 'ordre-mouvement-solde', compteId, soldeId: solde.id, date });
        continue;
      }
      const suivi = minimum.get(compteId) ?? 0;
      const manque = Math.max(0, suivi - Math.max(0, solde.montant));
      if (manque > 0) {
        avertissements.push({ code: 'stock-provenance', compteId, soldeId: solde.id, date, montant: manque, montantSuiviMinimum: suivi });
      }
    }

    if (anonyme) {
      // M1 : en présence d'un mouvement non attribuable, aucun détail local
      // n'est déduit de cette journée. On perd seulement une preuve de borne,
      // jamais les morceaux réellement suivis par le moteur financier.
      localisationIncertaine = true;
      for (const id of comptes) minimum.set(id, 0);
      continue;
    }
    const sorties = new Map<string, Centimes>();
    const entrees = new Map<string, Centimes>();
    const incrementer = (map: Map<string, Centimes>, id: string, montant: Centimes) =>
      map.set(id, ajouter(map.get(id) ?? 0, montant));
    for (const m of mouvements) {
      if (m.type === 'interne') incrementer(sorties, m.deCompteId, m.montant);
      else if (m.compteId !== undefined) incrementer(m.type === 'apport' || m.type === 'paiement' ? sorties : entrees, m.compteId, m.montant);
    }

    if (!localisationIncertaine) {
      for (const m of mouvements) if (m.type === 'interne') {
        // Ignorer d'éventuelles entrées antérieures dans la même journée :
        // elles peuvent avoir eu lieu après ce virement.
        const autresSorties = (sorties.get(m.deCompteId) ?? 0) - m.montant;
        const garanti = Math.min(m.montant, Math.max(0, (minimum.get(m.deCompteId) ?? 0) - autresSorties));
        incrementer(entrees, m.versCompteId, garanti);
      }
    }
    for (const id of comptes) {
      const out = sorties.get(id) ?? 0;
      // Après une attribution indéterminée, une sortie du compte peut aussi
      // déplacer sa localisation (M1). Pas de montant local affirmé dans ce cas.
      const borne = localisationIncertaine && out > 0 ? 0
        : Math.max(0, ajouter(minimum.get(id) ?? 0, entrees.get(id) ?? 0) - out);
      minimum.set(id, borne);
    }
  }
  return avertissements;
}
