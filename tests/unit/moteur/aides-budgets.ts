// Aides communes aux tests du temps 2B-1 (budgets et dépenses). Ce fichier n'est pas un test.
// TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).

import {
  calculerBilansAvecBudgets,
  type Budget,
  type Centimes,
  type DateCivile,
  type Depense,
  type FaitsBudgets,
  type FaitsMoteur,
  type MontantsBudget,
  type OptionsCalcul,
  type PartDepense,
  type RegleRecurrente,
  type ResultatBudgets,
  type BilanPeriodeBudgets,
} from '../../../src/engine/index';
import { E, faits, jeuCommun } from './aides';

/**
 * Les catégories des charges du jeu de départ commun. Depuis la vérification du 9 décembre 2026, une charge SANS catégorie rend la
 * période « à vérifier » dès qu'une dépense y est comptée (K18) : chaque charge et chaque crédit porte donc sa catégorie, comme le
 * fera l'écran de création d'une charge. Seule « énergie » (EDF) est celle des dépenses des scénarios (K14).
 */
export const CATEGORIES_DES_CHARGES: Record<string, string> = {
  loyer: 'logement',
  'credit-voiture': 'credit',
  edf: 'energie',
  mutuelle: 'sante',
  'assurance-auto': 'assurance',
  internet: 'internet',
  telephone: 'telephone',
  cantine: 'cantine',
};

/** Le jeu de départ commun, avec une catégorie sur chaque charge (EDF : « énergie », pour K14). */
export function reglesJeuDeDepart(): RegleRecurrente[] {
  return jeuCommun().regles.map((r) => {
    const categorie = CATEGORIES_DES_CHARGES[r.id];
    return categorie === undefined ? r : { ...r, categorie };
  });
}

export function faitsJeuDeDepart(supplement: Partial<FaitsMoteur> = {}): FaitsMoteur {
  return faits({ regles: reglesJeuDeDepart(), ...supplement });
}

/** Un budget à dotation constante, qui existe depuis `debut` (début d'une période). */
export function budget(
  id: string,
  dotation: Centimes,
  categories: string[],
  options: { debut?: DateCivile; archiveLe?: DateCivile; libelle?: string; dotations?: { dateEffet: DateCivile; montant: Centimes }[] } = {},
): Budget {
  const debut = options.debut ?? '2027-01-01';
  return {
    id,
    libelle: options.libelle ?? id,
    debut,
    ...(options.archiveLe === undefined ? {} : { archiveLe: options.archiveLe }),
    dotations: options.dotations ?? [{ dateEffet: debut, montant: dotation }],
    categories: categories.map((categorie) => ({ categorie })),
  };
}

/** Les cinq budgets du jeu de départ commun (910,00 € par période). */
export function budgetsJeuDeDepart(debut: DateCivile = '2027-01-01'): Budget[] {
  return [
    budget('courses', E('500,00'), ['courses'], { debut }),
    budget('vetements', E('150,00'), ['vetements'], { debut }),
    budget('carburant', E('100,00'), ['carburant'], { debut }),
    budget('achats-personnels', E('60,00'), ['achats personnels'], { debut }),
    budget('imprevus', E('100,00'), ['imprevus'], { debut }),
  ];
}

/** Une dépense d'une seule part. */
export function depense(id: string, date: DateCivile, montant: Centimes, categorie: string | null, supplement: Partial<Depense> = {}): Depense {
  return { id, date, libelle: id, parts: [{ categorie, montant }], ...supplement };
}

export function ventilee(id: string, date: DateCivile, parts: PartDepense[], supplement: Partial<Depense> = {}): Depense {
  return { id, date, libelle: id, parts, ...supplement };
}

export const OPTIONS_MARS: OptionsCalcul = { jusquau: '2027-03-31', aujourdhui: '2027-03-31' };

export function calculerB(f: FaitsMoteur, b: FaitsBudgets, options: OptionsCalcul = OPTIONS_MARS): ResultatBudgets {
  return calculerBilansAvecBudgets(f, b, options);
}

export function bilanDu(resultat: ResultatBudgets, debut: DateCivile): BilanPeriodeBudgets {
  const bilan = resultat.periodes.find((p) => p.periode.debut === debut);
  if (bilan === undefined) {
    throw new Error(`Aucune période ne commence le ${debut} (périodes : ${resultat.periodes.map((p) => p.periode.debut).join(', ')})`);
  }
  return bilan;
}

export function ligneDe(resultat: ResultatBudgets, debut: DateCivile, budgetId: string): MontantsBudget {
  const ligne = bilanDu(resultat, debut).budgets.lignes.find((l) => l.budgetId === budgetId);
  if (ligne === undefined) {
    throw new Error(`Aucune ligne pour le budget ${budgetId} dans la période du ${debut}`);
  }
  return ligne;
}

/** Une confirmation « j'ai tout noté jusqu'au dernier jour de la période ». */
export function confirmation(id: string, periodeDebut: DateCivile, jusquau: DateCivile, faiteLe: string): NonNullable<FaitsBudgets['confirmations']>[number] {
  return { id, periodeDebut, jusquau, faiteLe };
}

// ─── Les contrôles « anti-double comptage » du temps 2B-1, réutilisables après CHAQUE calcul ───

const MOTS_INTERDITS = [/en banque/i, /sur (votre|ton|le) compte/i, /solde bancaire/i, /argent présent/i];

export function verifierInvariantsBudgets(f: FaitsMoteur, b: FaitsBudgets, resultat: ResultatBudgets): string[] {
  const problemes: string[] = [];
  const periodes = resultat.periodes;

  // Les dépenses comptées : chacune (chaque part non rattachée à une échéance, hors corbeille) est dans UNE SEULE place.
  const attendues = new Map<string, { montant: Centimes; date: DateCivile; depenseId: string }>();
  for (const d of b.depenses ?? []) {
    if (d.supprimee === true) {
      continue;
    }
    const ticket = d.ticketId === undefined || d.ticketId === null ? undefined : (b.tickets ?? []).find((t) => t.id === d.ticketId);
    const totalSaisi = d.parts.reduce((s, p) => s + p.montant, 0);
    const totalTicket = ticket === undefined ? 0 : ticket.parts.reduce((s, p) => s + p.montant, 0);
    const utiliseTicket = ticket !== undefined && ((totalTicket === totalSaisi && ticket.date === d.date) || ticket.choix === 'prendre-le-ticket');
    const parts = utiliseTicket && ticket !== undefined ? ticket.parts : d.parts;
    parts.forEach((p, i) => {
      if (p.echeanceCle === undefined || p.echeanceCle === null) {
        const reference = p.id ?? (parts.length === 1 ? d.id : `${d.id}#${i + 1}`);
        attendues.set(reference, { montant: p.montant, date: d.date, depenseId: d.id });
      }
    });
  }
  const vues = new Map<string, number>();
  for (const bilan of periodes) {
    for (const dep of bilan.budgets.depenses) {
      vues.set(dep.reference, (vues.get(dep.reference) ?? 0) + 1);
      const attendue = attendues.get(dep.reference);
      if (attendue === undefined) {
        problemes.push(`la part ${dep.reference} est comptée mais n'existe pas`);
      } else {
        if (attendue.montant !== dep.montant) {
          problemes.push(`la part ${dep.reference} compte ${dep.montant} au lieu de ${attendue.montant}`);
        }
        if (attendue.date !== dep.dateReelle && !(b.tickets ?? []).some((t) => t.choix === 'prendre-le-ticket')) {
          problemes.push(`la dépense ${dep.depenseId} a vu sa date changer (${attendue.date} → ${dep.dateReelle})`);
        }
      }
    }
  }
  for (const dep of resultat.depensesHorsPeriodes) {
    for (const part of dep.parts) {
      vues.set(part.reference, (vues.get(part.reference) ?? 0) + 1);
    }
  }
  for (const [reference] of attendues) {
    const nombre = vues.get(reference) ?? 0;
    if (nombre !== 1) {
      problemes.push(`la part ${reference} est comptée ${nombre} fois (elle doit l'être une seule fois)`);
    }
  }
  const totalAttendu = [...attendues.values()].reduce((s, a) => s + a.montant, 0);
  const totalVu =
    periodes.reduce((s, p) => s + p.budgets.depensesDansLesBudgets + p.budgets.depensesHorsBudget + p.budgets.depensesNonAttribuees, 0) + resultat.totalDepensesHorsPeriodes;
  if (totalVu !== totalAttendu) {
    problemes.push(`le total des dépenses est ${totalVu} au lieu de ${totalAttendu}`);
  }

  // Aucun double comptage silencieux (vérification du 9 décembre 2026) : jamais de reste libre quand une charge SANS catégorie, encore
  // libre, partage sa période avec une dépense qui a une catégorie : le moteur ne peut pas vérifier qu'elle ne la double pas.
  for (const bilan of periodes) {
    if (bilan.resteLibre === null || !bilan.budgets.depenses.some((d) => d.categorie !== null && d.categorie !== '')) {
      continue;
    }
    for (const ligne of bilan.lignes) {
      if (ligne.origine !== 'echeance' || ligne.informative || ligne.regleId === null || ligne.versementIds.length > 0 || ligne.etat === 'non-verse') {
        continue;
      }
      const regle = f.regles.find((r) => r.id === ligne.regleId);
      if (regle !== undefined && (regle.nature === 'charge' || regle.nature === 'credit') && (regle.categorie ?? '') === '') {
        problemes.push(`période ${bilan.periode.debut} : un reste libre est donné alors que la charge « ${regle.libelle} », sans catégorie et encore libre, partage la période d'une dépense (double comptage invisible)`);
      }
    }
  }

  // Une seule alerte par charge sans catégorie : au plus un K18 par charge et par période, et « chargesSansCategorie » (une entrée par
  // charge) dit exactement les mêmes périodes que les incohérences K18.
  const attendu = new Map<string, string[]>();
  for (const bilan of periodes) {
    const vus = new Set<string>();
    for (const k of bilan.incoherences) {
      if (k.code !== 'K18') {
        continue;
      }
      const regleId = String(k.donnees['regleId']);
      if (vus.has(regleId)) {
        problemes.push(`période ${bilan.periode.debut} : plusieurs alertes K18 pour la même charge (${regleId})`);
      }
      vus.add(regleId);
      attendu.set(regleId, [...(attendu.get(regleId) ?? []), bilan.periode.debut]);
    }
  }
  const dites = new Map(resultat.chargesSansCategorie.map((c) => [c.regleId, c.periodes] as const));
  if (dites.size !== resultat.chargesSansCategorie.length) {
    problemes.push('« chargesSansCategorie » contient deux fois la même charge');
  }
  if (JSON.stringify([...attendu.entries()].sort()) !== JSON.stringify([...dites.entries()].sort())) {
    problemes.push('« chargesSansCategorie » ne dit pas les mêmes périodes que les incohérences K18');
  }
  if (resultat.anomalies.filter((a) => a.code === 'charge-sans-categorie').length !== attendu.size) {
    problemes.push('il doit y avoir exactement une anomalie « charge sans catégorie » par charge');
  }

  // Les budgets, période après période.
  const restantPrecedent = new Map<string, number>();
  for (const bilan of periodes) {
    const m = bilan.budgets;
    const dotations = m.lignes.reduce((s, l) => s + l.dotation, 0);
    if (bilan.budgetsReserves !== dotations) {
      problemes.push(`période ${bilan.periode.debut} : les budgets réservés ne sont pas la somme des dotations`);
    }
    for (const l of m.lignes) {
      const nom = `période ${bilan.periode.debut}, budget ${l.budgetId}`;
      const valeurs = [l.dotation, l.cumuleEntrant, l.cumuleEntrantSur, l.cumuleEntrantNonConfirme, l.disponible, l.depense, l.depassement, l.restant, l.restantSur, l.restantNonConfirme, l.reellementDisponible];
      if (valeurs.some((v) => !Number.isSafeInteger(v))) {
        problemes.push(`${nom} : un montant n'est pas un nombre entier de centimes`);
      }
      if (l.restant < 0 || l.depassement < 0 || l.restantSur < 0 || l.restantNonConfirme < 0 || l.cumuleEntrantNonConfirme < 0 || l.cumuleEntrantSur < 0) {
        problemes.push(`${nom} : un montant est négatif`);
      }
      if (l.disponible !== l.dotation + l.cumuleEntrant) {
        problemes.push(`${nom} : disponible ≠ dotation + cumulé`);
      }
      if (l.cumuleEntrant !== l.cumuleEntrantSur + l.cumuleEntrantNonConfirme) {
        problemes.push(`${nom} : cumulé ≠ sûr + non confirmé`);
      }
      if (l.restant !== l.disponible - (l.depense - l.depassement)) {
        problemes.push(`${nom} : restant ≠ disponible − dépensé (le dépassement est payé par le reste libre)`);
      }
      if (l.restant !== l.restantSur + l.restantNonConfirme) {
        problemes.push(`${nom} : restant ≠ sûr + non confirmé`);
      }
      if (l.reellementDisponible !== l.restantSur) {
        problemes.push(`${nom} : « réellement disponible » n'est pas la part sûre seule (une somme non confirmée y entrerait)`);
      }
      if (l.restantNonConfirme > l.cumuleEntrantNonConfirme) {
        problemes.push(`${nom} : du non confirmé est apparu (un déplacement ou le temps ne confirme rien, mais ne crée pas non plus de non confirmé)`);
      }
      if (l.archive && (l.dotation !== 0 || l.depense !== 0)) {
        problemes.push(`${nom} : un budget archivé reçoit une dotation ou une dépense`);
      }
      const avant = restantPrecedent.get(l.budgetId);
      if (avant !== undefined && avant !== l.cumuleEntrant) {
        problemes.push(`${nom} : le cumulé entrant (${l.cumuleEntrant}) n'est pas le restant de la période précédente (${avant})`);
      }
      restantPrecedent.set(l.budgetId, l.restant);
    }
    if (m.cumulesEntrants !== m.lignes.reduce((s, l) => s + l.cumuleEntrant, 0) || m.budgetsRestants !== m.lignes.reduce((s, l) => s + l.restant, 0)) {
      problemes.push(`période ${bilan.periode.debut} : cumuls ou restants mal totalisés`);
    }
    if (m.depensesDansLesBudgets !== m.lignes.reduce((s, l) => s + l.depense, 0) || m.depassements !== m.lignes.reduce((s, l) => s + l.depassement, 0)) {
      problemes.push(`période ${bilan.periode.debut} : dépenses ou dépassements mal totalisés`);
    }
    if (bilan.depensesSurResteLibre !== m.depensesHorsBudget + m.depassements) {
      problemes.push(`période ${bilan.periode.debut} : le reste libre ne paie pas exactement le hors budget et les dépassements`);
    }
    // Le reste libre et l'équation de conservation du temps 2B (T6), au centime.
    if (bilan.resteLibre !== null) {
      const attendu = bilan.revenus - bilan.charges - bilan.epargnePrevue - dotations - m.depensesHorsBudget - m.depassements;
      if (bilan.resteLibre !== attendu) {
        problemes.push(`période ${bilan.periode.debut} : reste libre ${String(bilan.resteLibre)} au lieu de ${attendu}`);
      }
      const gauche = bilan.revenus + m.cumulesEntrants;
      const droite = bilan.charges + bilan.epargnePrevue + m.depensesDansLesBudgets + m.depensesHorsBudget + m.budgetsRestants + bilan.resteLibre;
      if (m.equation === null || m.equation.gauche !== gauche || m.equation.droite !== droite || !m.equation.juste || gauche !== droite) {
        problemes.push(`période ${bilan.periode.debut} : l'équation de conservation est fausse (${gauche} ≠ ${droite})`);
      }
      if (bilan.equation === null || !bilan.equation.juste) {
        problemes.push(`période ${bilan.periode.debut} : l'équation du temps 2A est fausse`);
      }
      if (m.depensesNonAttribuees !== 0) {
        problemes.push(`période ${bilan.periode.debut} : une dépense non attribuée est présentée avec un reste libre`);
      }
    } else if (m.equation !== null) {
      problemes.push(`période ${bilan.periode.debut} : une équation est donnée sans reste libre`);
    }
    if (bilan.fiabilite !== 'insuffisant' && bilan.fiabilite !== 'probable') {
      problemes.push(`période ${bilan.periode.debut} : fiabilité « ${String(bilan.fiabilite)} » (jamais « certain » avant le temps 2C)`);
    }
    if (m.depensesNonAttribuees > 0 && !bilan.incoherences.some((k) => k.code === 'K16')) {
      problemes.push(`période ${bilan.periode.debut} : une dépense non attribuée sans K16`);
    }
    if (m.natures.dotation !== 'reservation' || m.natures.reellementDisponible !== 'reservation-confirmee' || m.natures.resteLibre !== 'calcule-d-apres-les-saisies') {
      problemes.push(`période ${bilan.periode.debut} : la nature des montants n'est pas dite`);
    }
  }

  // K14 : une dépense proposée au rapprochement met ses périodes « à vérifier » ; aucun candidat vide ; jamais rattachée seule.
  for (const r of resultat.rapprochementsDepenses) {
    if (r.candidats.length === 0) {
      problemes.push(`le rapprochement de ${r.reference} n'a aucun candidat`);
    }
    if (r.suggestion !== null && !r.candidats.some((c) => c.cle === r.suggestion && !c.eloigne)) {
      problemes.push(`la suggestion de ${r.reference} n'est pas un candidat proche`);
    }
    // Une proposition touche les périodes qui comptent la dépense et celles des échéances candidates qui sont calculées. Une saisie
    // datée après la dernière période calculée, dont les candidates sont aussi au-delà, ne touche aucune période affichée (comme K13).
    const touche = periodes.some((p) => p.budgets.depenses.some((d) => d.reference === r.reference) || r.candidats.some((c) => p.lignes.some((l) => l.id === c.cle)));
    if (touche && !periodes.some((p) => p.incoherences.some((k) => k.code === 'K14' && k.donnees.reference === r.reference))) {
      problemes.push(`la dépense ${r.reference} est proposée au rapprochement sans qu'aucune période soit « à vérifier »`);
    }
  }
  for (const bilan of periodes) {
    if (bilan.incoherences.length > 0 && (bilan.resteLibre !== null || bilan.fiabilite !== 'insuffisant')) {
      problemes.push(`période ${bilan.periode.debut} : une incohérence est présentée avec un reste libre`);
    }
    for (const k of bilan.incoherences.filter((i) => i.code === 'K14')) {
      if (!resultat.rapprochementsDepenses.some((r) => r.reference === k.donnees.reference)) {
        problemes.push(`période ${bilan.periode.debut} : K14 sans rapprochement proposé`);
      }
    }
  }

  // Doublons : des groupes d'au moins deux dépenses, disjoints, une alerte par groupe.
  const dansUnGroupe = new Set<string>();
  for (const g of resultat.doublons) {
    if (g.depenseIds.length < 2) {
      problemes.push('un groupe de doublons a moins de deux dépenses');
    }
    for (const id of g.depenseIds) {
      if (dansUnGroupe.has(id)) {
        problemes.push(`la dépense ${id} est dans deux groupes de doublons`);
      }
      dansUnGroupe.add(id);
    }
  }

  // Les mots que le moteur ne doit jamais employer pour un montant calculé (R4.14, point 6).
  const texte = JSON.stringify(resultat);
  for (const motif of MOTS_INTERDITS) {
    if (motif.test(texte)) {
      problemes.push(`le résultat emploie une formule interdite (${String(motif)})`);
    }
  }
  return problemes;
}
