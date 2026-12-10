// Aides communes aux tests du temps 2B-3 (remboursements, bons d'achat, avoirs). Ce fichier n'est pas un test.
// TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).

import type { Bon, Centimes, FaitsBudgets, FaitsMoteur, Remboursement, ResultatBudgets } from '../../../src/engine/index';

export function remboursement(id: string, date: string, montant: Centimes, supplement: Partial<Remboursement> = {}): Remboursement {
  return { id, date, montant, ...supplement };
}

/** Un remboursement lié à UNE dépense. */
export function rembourse(id: string, date: string, montant: Centimes, depenseId: string, supplement: Partial<Remboursement> = {}): Remboursement {
  return { id, date, montant, depenseIds: [depenseId], ...supplement };
}

export function bon(id: string, origine: Bon['origine'], montant: Centimes, date = '2027-01-02', supplement: Partial<Bon> = {}): Bon {
  return { id, libelle: id, origine, montant, date, ...supplement };
}

/** Les mêmes faits, sans aucun remboursement ni bon (ce que le moteur du temps 2B-2 recevrait). */
export function sansRemboursements(b: FaitsBudgets): FaitsBudgets {
  const { remboursements: _r, bons: _b, ...reste } = b;
  return reste;
}

const MOTS_INTERDITS = [/en banque/i, /sur (votre|ton|le) compte/i, /solde bancaire/i, /argent présent/i, /mis de côté réellement/i];

/**
 * Les contrôles du temps 2B-3, à refaire après CHAQUE calcul : conservation au centime AVEC les remboursements, un remboursement compté une
 * seule fois et jamais comme un revenu, jamais de négatif dans un budget, crédit des bons jamais négatif, rien de perdu.
 * Ils ne recalculent pas le moteur : ils vérifient des vérités qui doivent tenir quels que soient les faits.
 */
export function verifierInvariantsRemboursements(f: FaitsMoteur, b: FaitsBudgets, resultat: ResultatBudgets): string[] {
  const problemes: string[] = [];
  const periodes = resultat.periodes;
  const precedent = new Map<string, number>();
  const comptes = new Map<string, number>();
  for (const bilan of periodes) {
    const m = bilan.budgets;
    const r = m.remboursements;
    const d = m.deplacements;
    const nom = `période ${bilan.periode.debut}`;

    // Les budgets, un par un.
    for (const l of m.lignes) {
      const n = `${nom}, budget ${l.budgetId}`;
      const valeurs = [l.dotation, l.cumuleEntrant, l.disponible, l.depense, l.depassement, l.restant, l.restantSur, l.restantNonConfirme, l.remboursements, l.coutNet];
      if (valeurs.some((v) => !Number.isSafeInteger(v))) {
        problemes.push(`${n} : un montant n'est pas un nombre entier de centimes`);
      }
      if (l.restant < 0 || l.depassement < 0 || l.restantSur < 0 || l.restantNonConfirme < 0 || l.remboursements < 0) {
        problemes.push(`${n} : un montant est négatif`);
      }
      if (l.restant !== l.disponible + l.deplacementsEntrants - l.deplacementsSortants - l.depense + l.remboursements + l.depassement) {
        problemes.push(`${n} : restant ≠ disponible + entrées − sorties − dépensé + remboursé + dépassement`);
      }
      if (l.restant !== l.restantSur + l.restantNonConfirme) {
        problemes.push(`${n} : restant ≠ sûr + non confirmé`);
      }
      if (l.reellementDisponible !== l.restantSur) {
        problemes.push(`${n} : « réellement disponible » n'est pas la part sûre seule`);
      }
      if (l.coutNet !== l.depense - l.remboursements) {
        problemes.push(`${n} : coût net ≠ dépensé − remboursé`);
      }
      // Un remboursement ne « blanchit » jamais : du non confirmé n'apparaît que par ce qui entrait déjà (reporté ou déplacé), et le sûr ne
      // monte jamais au-delà de la dotation, du sûr reporté ou déplacé, et de ce qui est rendu (M10).
      if (l.restantNonConfirme > l.cumuleEntrantNonConfirme + l.deplacementsEntrantsNonConfirmes) {
        problemes.push(`${n} : du non confirmé est apparu`);
      }
      if (l.restantSur > l.dotation + l.cumuleEntrantSur + (l.deplacementsEntrants - l.deplacementsEntrantsNonConfirmes) + l.remboursements) {
        problemes.push(`${n} : du sûr est apparu (plus que la dotation, le sûr reporté ou déplacé et ce qui est rendu)`);
      }
      if (l.archive && (l.dotation !== 0 || l.depense !== 0 || l.remboursements !== 0)) {
        problemes.push(`${n} : un budget archivé reçoit une dotation, une dépense ou un remboursement`);
      }
      const avant = precedent.get(l.budgetId);
      if (avant !== undefined && avant !== l.cumuleEntrant) {
        problemes.push(`${n} : le cumulé entrant (${l.cumuleEntrant}) n'est pas le restant de la période précédente (${avant})`);
      }
      precedent.set(l.budgetId, l.restant);
    }

    // Les remboursements de la période : chacun est réparti en entier, et les totaux sont la somme de ce qui est listé.
    for (const x of r.liste) {
      comptes.set(x.id, (comptes.get(x.id) ?? 0) + 1);
      if (x.repartition.reduce((s, p) => s + p.montant, 0) !== x.montant || x.repartition.some((p) => p.montant <= 0)) {
        problemes.push(`${nom} : le remboursement ${x.id} n'est pas réparti exactement (${x.repartition.map((p) => p.montant).join(' + ')} ≠ ${x.montant})`);
      }
      if (x.montant <= 0) {
        problemes.push(`${nom} : le remboursement ${x.id} n'est pas positif`);
      }
    }
    const somme = (traitement: string): Centimes => r.liste.flatMap((x) => x.repartition).filter((p) => p.traitement === traitement).reduce((s, p) => s + p.montant, 0);
    if (
      r.rendusAuxBudgets !== somme('rendu-au-budget') ||
      r.deduitsDesDepensesHorsBudget !== somme('deduit-des-depenses-hors-budget') ||
      r.deduitsDesDepensesNonAttribuees !== somme('deduit-des-depenses-non-attribuees') ||
      r.deduitsDesCharges !== somme('deduit-de-la-charge') ||
      r.depensesNegativesHorsBudget !== somme('depense-negative-hors-budget')
    ) {
      problemes.push(`${nom} : les totaux des remboursements ne sont pas la somme de ce qui est réparti`);
    }
    if (r.total !== r.liste.reduce((s, x) => s + x.montant, 0)) {
      problemes.push(`${nom} : le total des remboursements n'est pas la somme de la liste`);
    }
    if (r.total !== r.rendusAuxBudgets + r.deduitsDesDepensesHorsBudget + r.deduitsDesDepensesNonAttribuees + r.deduitsDesCharges + r.depensesNegativesHorsBudget) {
      problemes.push(`${nom} : un remboursement n'est dans aucune case (ou dans deux)`);
    }
    if (r.horsBudgetTotal !== r.deduitsDesDepensesHorsBudget + r.depensesNegativesHorsBudget) {
      problemes.push(`${nom} : « hors budget total » des remboursements mal calculé`);
    }
    if (r.rendusAuxBudgets !== m.lignes.reduce((s, l) => s + l.remboursements, 0)) {
      problemes.push(`${nom} : ce qui est rendu aux budgets n'est pas la somme des lignes`);
    }
    if (r.chargesNettes !== bilan.charges - r.deduitsDesCharges) {
      problemes.push(`${nom} : charges nettes ≠ charges − remboursements de charges`);
    }

    // Ce que le reste libre paie en plus : hors budget NET, dépassements, charges nettes, et le solde de ses déplacements.
    let resteLibreVersBudgets = 0;
    let budgetsVersResteLibre = 0;
    let epargneVersResteLibre = 0;
    for (const x of d.liste) {
      if (x.de.genre === 'reste-libre' && x.vers.genre === 'budget') resteLibreVersBudgets += x.montant;
      if (x.de.genre === 'budget' && x.vers.genre === 'reste-libre') budgetsVersResteLibre += x.montant;
      if (x.de.genre === 'epargne' && x.vers.genre === 'reste-libre') epargneVersResteLibre += x.montant;
    }
    const surResteLibre = m.depensesHorsBudget - r.horsBudgetTotal + m.depassements - r.deduitsDesCharges + resteLibreVersBudgets - budgetsVersResteLibre - epargneVersResteLibre;
    if (bilan.depensesSurResteLibre !== surResteLibre) {
      problemes.push(`${nom} : le reste libre paie ${String(bilan.depensesSurResteLibre)} au lieu de ${surResteLibre}`);
    }
    const dotations = m.lignes.reduce((s, l) => s + l.dotation, 0);
    if (bilan.resteLibre !== null) {
      const attendu = bilan.revenus - bilan.charges - bilan.epargnePrevue - dotations - surResteLibre;
      if (bilan.resteLibre !== attendu) {
        problemes.push(`${nom} : reste libre ${bilan.resteLibre} au lieu de ${attendu}`);
      }
      // L'équation de conservation, au centime, avec les remboursements (qui ne sont jamais des revenus).
      const gauche = bilan.revenus + m.cumulesEntrants + d.apportsEpargne;
      const droite =
        r.chargesNettes +
        bilan.epargnePrevue +
        (m.depensesDansLesBudgets - r.rendusAuxBudgets) +
        (m.depensesHorsBudget - r.horsBudgetTotal) +
        m.budgetsRestants +
        bilan.resteLibre +
        d.versementsEpargneDepuisBudgets;
      if (m.equation === null || m.equation.gauche !== gauche || m.equation.droite !== droite || !m.equation.juste || gauche !== droite) {
        problemes.push(`${nom} : l'équation de conservation est fausse (${gauche} ≠ ${droite})`);
      }
      if (bilan.incoherences.length > 0) {
        problemes.push(`${nom} : un reste libre est donné alors qu'une incohérence existe`);
      }
    } else if (m.equation !== null) {
      problemes.push(`${nom} : une équation est donnée sans reste libre`);
    }
    if (bilan.fiabilite !== 'insuffisant' && bilan.fiabilite !== 'probable') {
      problemes.push(`${nom} : fiabilité « ${String(bilan.fiabilite)} » (jamais « certain » avant le temps 2C)`);
    }
    if (m.natures.dotation !== 'reservation' || r.natures.coutNet !== 'calcule-d-apres-les-saisies') {
      problemes.push(`${nom} : la nature des montants n'est pas dite`);
    }
    // K8 et K11 rendent la période « à vérifier » : jamais de reste libre. Les signalements ne la rendent JAMAIS « à vérifier ».
    if (bilan.incoherences.some((k) => k.code === 'K8' || k.code === 'K11') && bilan.resteLibre !== null) {
      problemes.push(`${nom} : K8 ou K11 et pourtant un reste libre`);
    }
  }

  // Chaque remboursement (hors corbeille) est compté UNE SEULE fois : dans une période, ou listé à part. Jamais perdu.
  for (const x of resultat.remboursementsHorsPeriodes) {
    comptes.set(x.id, (comptes.get(x.id) ?? 0) + 1);
  }
  for (const x of b.remboursements ?? []) {
    const attendu = x.supprime === true ? 0 : 1;
    if ((comptes.get(x.id) ?? 0) !== attendu) {
      problemes.push(`le remboursement ${x.id} est compté ${comptes.get(x.id) ?? 0} fois au lieu de ${attendu}`);
    }
  }

  // Coûts nets : dépense − remboursements ; négatif = « à vérifier » (A1, dans la période du remboursement qui fait dépasser, s'il est dans une période).
  const periodeDe = (date: string): string | null => periodes.find((p) => p.periode.debut <= date && date < p.periode.fin)?.periode.debut ?? null;
  const remboursementQuiDepasse = (montant: Centimes, liste: readonly { id: string; date: string; montant: Centimes }[]): { id: string; date: string } | null => {
    let cumul = 0;
    for (const x of [...liste].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1))) {
      cumul += x.montant;
      if (cumul > montant) {
        return x;
      }
    }
    return null;
  };
  for (const c of resultat.coutsNets) {
    if (c.coutNet !== c.montant - c.totalRembourse || c.totalRembourse !== c.remboursements.reduce((s, x) => s + x.montant, 0)) {
      problemes.push(`le coût net de la dépense ${c.depenseId} est faux`);
    }
    if (c.aVerifier !== c.coutNet < 0) {
      problemes.push(`le coût net négatif de la dépense ${c.depenseId} n'est pas dit « à vérifier »`);
    }
    const depasse = remboursementQuiDepasse(c.montant, c.remboursements);
    const debut = depasse === null ? null : periodeDe(depasse.date);
    if (debut !== null && !periodes.some((p) => p.periode.debut === debut && p.avertissements.some((a) => a.code === 'A1' && a.donnees['depenseId'] === c.depenseId))) {
      problemes.push(`le remboursement de la dépense ${c.depenseId} dépasse la dépense sans avertissement A1`);
    }
    if (depasse === null && periodes.some((p) => p.avertissements.some((a) => a.code === 'A1' && a.donnees['depenseId'] === c.depenseId))) {
      problemes.push(`un avertissement A1 est donné pour la dépense ${c.depenseId} alors que ses remboursements ne la dépassent pas`);
    }
  }
  for (const c of resultat.coutsNetsCharges) {
    if (c.montantCompte !== null && c.coutNet !== c.montantCompte - c.totalRembourse) {
      problemes.push(`le coût net de la charge ${c.echeanceCle} est faux`);
    }
    if (c.montantCompte === null && c.coutNet !== null) {
      problemes.push(`le coût net de la charge ${c.echeanceCle} est donné alors que son montant est inconnu`);
    }
    if (c.aVerifier !== (c.coutNet !== null && c.coutNet < 0)) {
      problemes.push(`le coût net négatif de la charge ${c.echeanceCle} n'est pas dit « à vérifier »`);
    }
    const depasse = c.montantCompte === null ? null : remboursementQuiDepasse(c.montantCompte, c.remboursements);
    const debut = depasse === null ? null : periodeDe(depasse.date);
    if (debut !== null && !periodes.some((p) => p.periode.debut === debut && p.avertissements.some((a) => a.code === 'A1' && a.donnees['echeanceCle'] === c.echeanceCle))) {
      problemes.push(`le remboursement de la charge ${c.echeanceCle} dépasse la charge sans avertissement A1`);
    }
  }

  // Les bons : un crédit jamais négatif, un usage compté une seule fois, jamais dans les revenus ni dans le reste libre.
  for (const c of resultat.credits) {
    if (c.creditRestant < 0 || c.creditRestant !== Math.max(0, c.montant - c.utilise)) {
      problemes.push(`le crédit du bon ${c.bonId} est faux (${c.creditRestant})`);
    }
    if (c.utilise !== c.utilisations.reduce((s, u) => s + u.montant, 0)) {
      problemes.push(`l'usage du bon ${c.bonId} n'est pas la somme de ses utilisations`);
    }
  }
  for (const bon of (b.bons ?? []).filter((x) => x.supprime !== true)) {
    if (resultat.credits.filter((c) => c.bonId === bon.id).length !== 1) {
      problemes.push(`le bon ${bon.id} n'a pas exactement un crédit`);
    }
  }

  // Les mots que le moteur ne doit jamais employer pour un montant calculé (R4.14, point 6).
  const texte = JSON.stringify(resultat);
  for (const motif of MOTS_INTERDITS) {
    if (motif.test(texte)) {
      problemes.push(`le résultat emploie une formule interdite (${String(motif)})`);
    }
  }
  void f;
  return problemes;
}
