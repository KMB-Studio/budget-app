// Tirages au hasard et vérificateur INDÉPENDANT du moteur pour la CORRECTION D-C29 (paiement déclaré par anticipation : confirmation effective exigée).
// Ce fichier n'est pas un test. TOUTES les données sont inventées.
//
// On part d'un monde « en milieu de mois » (`tirerCasMilieu` : salaire, charges, épargne, rentrées, dépenses, certains faits datés APRÈS la date du calcul),
// puis on déclare « payé par anticipation » une partie des faits, avec des confirmations de toutes sortes : aucune, valide (le jour du paiement ou après),
// trop tôt (avant la date du paiement), trop tard (après la date du calcul), ou périmée (le montant ou la date du fait a changé depuis).
// Le calcul de référence est écrit AUTREMENT que le moteur : des sommes et des comparaisons sur les faits bruts, jamais un appel au moteur.

import { cleEcheance, type Centimes, type FaitsBudgets, type FaitsMoteur, type PaiementAnticipe, type ResultatFiabilite } from '../../../src/engine/index';
import { type CasMilieu, reference, tirerCasMilieu } from './aides-fiabilite-tirages';
import { choisir, entier, jour } from './aides-report-tirages';

export type NatureFaitTire = 'revenu' | 'charge' | 'epargne' | 'rentree' | 'depense';

export type RaisonReference = 'non-confirme' | 'confirmation-avant-la-date' | 'confirmation-apres-le-calcul' | 'modifie-depuis-la-confirmation';
export type EtatReference = 'prevu' | 'realise' | RaisonReference;

export interface FaitMarque {
  /** L'identifiant sous lequel le moteur doit le lister (clé d'échéance, `rentree:<id>` ou identifiant de la dépense). */
  id: string;
  nature: NatureFaitTire;
  /** +1 : de l'argent qui entre (revenu, rentrée) ; −1 : de l'argent qui sort (charge, épargne, dépense). */
  signe: 1 | -1;
  jour: number;
  montant: Centimes;
  marqueur: PaiementAnticipe | null;
}

export interface CasAnticipe {
  /** Le monde SANS aucun marqueur (celui de l'ancien moteur). */
  base: CasMilieu;
  /** Le même monde avec les marqueurs tirés. */
  f: FaitsMoteur;
  b: FaitsBudgets;
  faits: FaitMarque[];
}

const date = (j: number): string => `2027-01-${jour(j)}`;

function tirerMarqueur(h: () => number, fait: Omit<FaitMarque, 'marqueur'>, t: number): PaiementAnticipe {
  const etat = choisir(h, ['aucune', 'valide', 'avant', 'apres', 'modifiee'] as const);
  const confirmation = (faiteLe: number, montant: Centimes, dateDuFait: string): PaiementAnticipe => ({ confirmation: { faiteLe: date(faiteLe), montant, dateDuFait } });
  switch (etat) {
    case 'aucune':
      return { confirmation: null };
    case 'valide':
      return confirmation(entier(h, fait.jour, Math.max(fait.jour, t)), fait.montant, date(fait.jour));
    case 'avant':
      return fait.jour > 1 ? confirmation(entier(h, 1, fait.jour - 1), fait.montant, date(fait.jour)) : { confirmation: null };
    case 'apres':
      return confirmation(entier(h, Math.max(t + 1, fait.jour), 28), fait.montant, date(fait.jour));
    case 'modifiee': {
      const faiteLe = entier(h, fait.jour, Math.max(fait.jour, t));
      if (h() < 0.5) {
        return confirmation(faiteLe, fait.montant + entier(h, 1, 500), date(fait.jour));
      }
      const autre = fait.jour === 28 ? 27 : fait.jour + 1;
      return confirmation(faiteLe, fait.montant, date(autre));
    }
  }
}

/**
 * Le monde « en milieu de mois » ; dans un quart des cas, TOUT est payé au plus tard le jour du calcul (c'est là que « tous les montants confirmés » est vrai, et que
 * la condition de « certain » dépend uniquement des paiements anticipés).
 */
function tirerMondeAnticipe(h: () => number): CasMilieu {
  const base = tirerCasMilieu(h);
  if (h() >= 0.25) {
    return base;
  }
  const t = base.jourDuCalcul;
  const lignes = base.lignes.map((l) => (l.jourReel !== null && l.jourReel <= t ? l : { ...l, jourReel: Math.max(1, Math.min(t, l.jourNominal)) }));
  const rentrees = base.rentrees.map((r) => ({ ...r, jour: Math.min(r.jour, t) }));
  const f: FaitsMoteur = {
    ...base.f,
    versements: lignes.map((l) => ({ id: `v-${l.id}`, echeanceCle: cleEcheance(l.id, date(l.jourNominal)), dateReelle: date(l.jourReel!), montant: l.montant })),
    statuts: lignes.map((l) => ({ cle: cleEcheance(l.id, date(l.jourNominal)), complete: true })),
    rentreesOccasionnelles: rentrees.map((r) => ({ id: r.id, dateReelle: date(r.jour), montant: r.montant, libelle: r.id })),
  };
  return { ...base, lignes, rentrees, f };
}

export function tirerCasAnticipe(h: () => number): CasAnticipe {
  const base = tirerMondeAnticipe(h);
  const t = base.jourDuCalcul;
  const faits: FaitMarque[] = [];
  for (const l of base.lignes) {
    if (l.jourReel !== null) {
      faits.push({ id: `${l.id}@${date(l.jourNominal)}`, nature: l.nature, signe: l.nature === 'revenu' ? 1 : -1, jour: l.jourReel, montant: l.montant, marqueur: null });
    }
  }
  for (const r of base.rentrees) {
    faits.push({ id: `rentree:${r.id}`, nature: 'rentree', signe: 1, jour: r.jour, montant: r.montant, marqueur: null });
  }
  for (const d of base.depenses) {
    faits.push({ id: d.id, nature: 'depense', signe: -1, jour: d.jour, montant: d.montant, marqueur: null });
  }
  for (const fait of faits) {
    if (h() < 0.4) {
      fait.marqueur = tirerMarqueur(h, fait, t);
    }
  }
  const marqueurDe = (id: string): PaiementAnticipe | null => faits.find((x) => x.id === id)?.marqueur ?? null;
  const versements = (base.f.versements ?? []).map((v) => {
    const l = base.lignes.find((x) => `v-${x.id}` === v.id);
    const m = l === undefined ? null : marqueurDe(`${l.id}@${date(l.jourNominal)}`);
    return m === null ? v : { ...v, paiementAnticipe: m };
  });
  const rentrees = (base.f.rentreesOccasionnelles ?? []).map((r) => {
    const m = marqueurDe(`rentree:${r.id}`);
    return m === null ? r : { ...r, paiementAnticipe: m };
  });
  const depenses = (base.b.depenses ?? []).map((d) => {
    const m = marqueurDe(d.id);
    return m === null ? d : { ...d, paiementAnticipe: m };
  });
  return { base, f: { ...base.f, versements, rentreesOccasionnelles: rentrees }, b: { ...base.b, depenses }, faits };
}

/** Le même monde où chaque marqueur est une confirmation EFFECTIVE (faite le jour même du paiement, pour le montant et la date actuels) : doit donner le résultat sans marqueur. */
export function confirmerPartout(cas: CasAnticipe): { f: FaitsMoteur; b: FaitsBudgets } {
  const effectif = (id: string): PaiementAnticipe | null => {
    const fait = cas.faits.find((x) => x.id === id);
    return fait === undefined || fait.marqueur === null ? null : { confirmation: { faiteLe: date(fait.jour), montant: fait.montant, dateDuFait: date(fait.jour) } };
  };
  const { base } = cas;
  return {
    f: {
      ...base.f,
      versements: (base.f.versements ?? []).map((v) => {
        const l = base.lignes.find((x) => `v-${x.id}` === v.id);
        const m = l === undefined ? null : effectif(`${l.id}@${date(l.jourNominal)}`);
        return m === null ? v : { ...v, paiementAnticipe: m };
      }),
      rentreesOccasionnelles: (base.f.rentreesOccasionnelles ?? []).map((r) => {
        const m = effectif(`rentree:${r.id}`);
        return m === null ? r : { ...r, paiementAnticipe: m };
      }),
    },
    b: {
      ...base.b,
      depenses: (base.b.depenses ?? []).map((d) => {
        const m = effectif(d.id);
        return m === null ? d : { ...d, paiementAnticipe: m };
      }),
    },
  };
}

// ───────────────────────────── La référence (écrite autrement que le moteur) ─────────────────────────────

/** L'état d'un fait, par comparaison directe des dates et des montants (aucun appel au moteur). */
export function etatDeReference(fait: FaitMarque, t: number): EtatReference {
  if (fait.jour > t) {
    return 'prevu';
  }
  const m = fait.marqueur;
  if (m === null) {
    return 'realise';
  }
  if (m.confirmation === null) {
    return 'non-confirme';
  }
  const c = m.confirmation;
  if (c.montant !== fait.montant || c.dateDuFait !== date(fait.jour)) {
    return 'modifie-depuis-la-confirmation';
  }
  if (c.faiteLe < date(fait.jour)) {
    return 'confirmation-avant-la-date';
  }
  if (c.faiteLe > date(t)) {
    return 'confirmation-apres-le-calcul';
  }
  return 'realise';
}

const somme = (valeurs: readonly Centimes[]): Centimes => valeurs.reduce((total, x) => total + x, 0);

export interface ReferenceAnticipee {
  argent: Centimes;
  dejaSaisiPlusTard: Centimes;
  dejaSaisiAConfirmer: Centimes;
  aConfirmer: { id: string; raison: RaisonReference; nature: NatureFaitTire; jour: number; montant: Centimes }[];
  etat: 'exact' | 'au-plus' | 'au-moins' | 'partiel';
  prevus: number;
}

export function referenceAnticipee(cas: CasAnticipe): ReferenceAnticipee {
  const t = cas.base.jourDuCalcul;
  const etats = cas.faits.map((fait) => ({ fait, etat: etatDeReference(fait, t) }));
  const signe = (x: { fait: FaitMarque }): Centimes => x.fait.signe * x.fait.montant;
  const aConfirmer = etats
    .filter((x) => x.etat !== 'prevu' && x.etat !== 'realise')
    .map((x) => ({ id: x.fait.id, raison: x.etat as RaisonReference, nature: x.fait.nature, jour: x.fait.jour, montant: x.fait.montant }));
  // Les échéances passées sans versement saisi : des manques (le passage d'une date n'est pas une preuve de paiement).
  const manques = reference(cas.base).passeesNonSaisies.map((l) => l.nature);
  const haut = manques.includes('revenu') || aConfirmer.some((x) => x.nature === 'revenu' || x.nature === 'rentree');
  const bas = manques.some((n) => n !== 'revenu') || aConfirmer.some((x) => x.nature !== 'revenu' && x.nature !== 'rentree');
  let etat: ReferenceAnticipee['etat'];
  if (!haut && !bas) {
    etat = 'exact';
  } else if (haut && bas) {
    etat = 'partiel';
  } else if (bas) {
    etat = 'au-plus';
  } else {
    etat = cas.base.aJour ? 'au-moins' : 'partiel';
  }
  return {
    argent: somme(etats.filter((x) => x.etat === 'realise').map(signe)),
    dejaSaisiPlusTard: somme(etats.filter((x) => x.etat === 'prevu').map(signe)),
    dejaSaisiAConfirmer: somme(etats.filter((x) => x.etat !== 'prevu' && x.etat !== 'realise').map(signe)),
    aConfirmer,
    etat,
    prevus: etats.filter((x) => x.etat === 'prevu').length,
  };
}

type Bilan = ResultatFiabilite['periodes'][number];

/** Les problèmes d'un bilan, comparé à la référence. Vide = conforme. */
export function verifierAnticipes(cas: CasAnticipe, bilan: Bilan): string[] {
  const attendu = referenceAnticipee(cas);
  const normal = reference(cas.base);
  const t = bilan.fiabiliteDetaillee.trois;
  const erreurs: string[] = [];

  // 1. L'argent restant : état, valeur (jamais de valeur pour un calcul partiel).
  const a = t.argentRestant;
  if (a === null) {
    erreurs.push('argent restant absent alors que la date du calcul est donnée');
  } else {
    if (a.etat !== attendu.etat) {
      erreurs.push(`argent restant : état ${a.etat} au lieu de ${attendu.etat}`);
    }
    const valeur = attendu.etat === 'partiel' ? null : attendu.argent;
    if (a.valeur !== valeur) {
      erreurs.push(`argent restant ${String(a.valeur)} au lieu de ${String(valeur)}`);
    }
    if (a.niveau === 'certain' && attendu.aConfirmer.length > 0) {
      erreurs.push('argent restant « certain » alors qu\'un paiement anticipé n\'est pas confirmé');
    }
    if (a.etat !== 'exact' && a.niveau !== 'insuffisant') {
      erreurs.push(`une borne est toujours « insuffisante » (niveau ${a.niveau})`);
    }
  }

  // 2. Rien d'autre ne change : reste libre, reste prévisionnel (valeurs du temps 2A), déjà saisi plus tard, termes à venir.
  if (t.restePrevisionnel.valeur !== normal.prevu) {
    erreurs.push(`reste prévisionnel ${String(t.restePrevisionnel.valeur)} au lieu de ${normal.prevu}`);
  }
  if (t.resteLibre.valeur !== normal.resteLibre || bilan.resteLibre !== normal.resteLibre) {
    erreurs.push(`reste libre ${String(t.resteLibre.valeur)} (moteur ${String(bilan.resteLibre)}) au lieu de ${normal.resteLibre}`);
  }
  if (t.termes.dejaSaisiDatePlusTard !== attendu.dejaSaisiPlusTard) {
    erreurs.push(`déjà saisi daté plus tard ${t.termes.dejaSaisiDatePlusTard} au lieu de ${attendu.dejaSaisiPlusTard}`);
  }
  if (t.faitsDatesPlusTard.length !== attendu.prevus) {
    erreurs.push(`${t.faitsDatesPlusTard.length} faits datés plus tard au lieu de ${attendu.prevus}`);
  }
  for (const [nom, valeur] of [
    ['revenusAVenir', normal.revenusAVenir],
    ['chargesAVenir', normal.chargesAVenir],
    ['epargneAVenir', normal.epargneAVenir],
    ['budgetsRestants', normal.budgetsRestants],
  ] as const) {
    if (t.termes[nom] !== valeur) {
      erreurs.push(`terme ${nom} : ${t.termes[nom]} au lieu de ${valeur}`);
    }
  }

  // 3. Le terme « déjà saisi à confirmer » : présent seulement s'il y a un fait à confirmer ; la chaîne se referme au centime.
  const aConfirmerTerme = t.termes.dejaSaisiAConfirmer;
  if (attendu.aConfirmer.length === 0) {
    if (aConfirmerTerme !== undefined || t.faitsAConfirmer !== undefined) {
      erreurs.push('un terme ou une liste « à confirmer » existe alors qu\'aucun fait n\'est à confirmer');
    }
  } else if (aConfirmerTerme !== attendu.dejaSaisiAConfirmer) {
    erreurs.push(`déjà saisi à confirmer ${String(aConfirmerTerme)} au lieu de ${attendu.dejaSaisiAConfirmer}`);
  }
  if (!t.termes.juste) {
    erreurs.push('la chaîne n\'est pas déclarée juste');
  }
  if (a !== null && a.valeur !== null && t.restePrevisionnel.valeur !== null) {
    const chaine = a.valeur + t.termes.revenusAVenir - t.termes.chargesAVenir - t.termes.epargneAVenir + t.termes.dejaSaisiDatePlusTard + (aConfirmerTerme ?? 0);
    if (chaine !== t.restePrevisionnel.valeur) {
      erreurs.push(`la chaîne ne se referme pas (${chaine} au lieu de ${t.restePrevisionnel.valeur})`);
    }
  }

  // 4. La liste des faits à confirmer : exactement les bons, chacun avec sa raison, jamais un fait prévu ni réalisé.
  const lus = (t.faitsAConfirmer ?? []).map((x) => `${x.id}|${x.raison}|${x.montant}|${x.nature}`).sort();
  const voulus = attendu.aConfirmer.map((x) => `${x.id}|${x.raison}|${x.montant}|${x.nature}`).sort();
  if (JSON.stringify(lus) !== JSON.stringify(voulus)) {
    erreurs.push(`faits à confirmer ${lus.join(', ') || '(aucun)'} au lieu de ${voulus.join(', ') || '(aucun)'}`);
  }

  // 5. Un avertissement A9 par fait à confirmer, jamais un seul de plus.
  const a9 = bilan.fiabiliteDetaillee.avertissements.filter((w) => w.code === ('A9' as string));
  if (a9.length !== attendu.aConfirmer.length) {
    erreurs.push(`${a9.length} avertissements A9 au lieu de ${attendu.aConfirmer.length}`);
  }

  // 6. « Tous les montants confirmés » : vrai exactement quand toutes les lignes sont payées au plus tard le jour du calcul ET qu'aucun paiement anticipé n'est à confirmer.
  const toutPaye = cas.base.lignes.every((l) => l.jourReel !== null && l.jourReel <= cas.base.jourDuCalcul) && cas.base.rentrees.every((r) => r.jour <= cas.base.jourDuCalcul);
  if (bilan.fiabiliteDetaillee.conditionsCertain.montantsConfirmes !== (toutPaye && attendu.aConfirmer.length === 0)) {
    erreurs.push(`« tous les montants confirmés » vaut ${String(bilan.fiabiliteDetaillee.conditionsCertain.montantsConfirmes)} au lieu de ${String(toutPaye && attendu.aConfirmer.length === 0)}`);
  }
  if (attendu.aConfirmer.length > 0 && (bilan.fiabiliteDetaillee.propre.niveau === 'certain' || bilan.fiabiliteDetaillee.total.niveau === 'certain')) {
    erreurs.push('un montant est « certain » alors qu\'un paiement anticipé n\'est pas confirmé');
  }
  return erreurs;
}
