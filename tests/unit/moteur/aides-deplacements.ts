// Aides communes aux tests du temps 2B-2 (déplacements d'argent). Ce fichier n'est pas un test.
// TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).

import type {
  BilanPeriodeBudgets,
  Centimes,
  Deplacement,
  ExtremiteDeplacement,
  FaitsBudgets,
  FaitsMoteur,
  ResultatBudgets,
} from '../../../src/engine/index';

export const RESTE_LIBRE: ExtremiteDeplacement = { genre: 'reste-libre' };
export const EPARGNE: ExtremiteDeplacement = { genre: 'epargne' };
export const bud = (budgetId: string): ExtremiteDeplacement => ({ genre: 'budget', budgetId });

export function deplacement(
  id: string,
  date: string,
  montant: Centimes,
  de: ExtremiteDeplacement,
  vers: ExtremiteDeplacement,
  supplement: Partial<Deplacement> = {},
): Deplacement {
  return { id, date, montant, de, vers, ...supplement };
}

/** Le même résultat, sans les périodes qui dépendent de la durée demandée : sert à comparer deux calculs. */
export function sansDeplacements(b: FaitsBudgets): FaitsBudgets {
  const { deplacements: _d, deplacementsDistincts: _x, especesRetirees: _e, ...reste } = b;
  return reste;
}

/** Le total « non confirmé » d'une période : budgets, reste libre (avant plafond) et épargne. Les déplacements ne le changent jamais. */
export function totalNonConfirme(bilan: BilanPeriodeBudgets): Centimes {
  return (
    bilan.budgets.lignes.reduce((total, l) => total + l.restantNonConfirme, 0) +
    bilan.budgets.deplacements.nonConfirmePorteParLeResteLibre +
    bilan.budgets.deplacements.epargneNonConfirmee
  );
}

const MOTS_INTERDITS = [/en banque/i, /sur (votre|ton|le) compte/i, /solde bancaire/i, /argent présent/i, /mis de côté réellement/i];

/**
 * Les contrôles du temps 2B-2, à refaire après CHAQUE calcul. Ils ne recalculent pas le moteur : ils vérifient des vérités qui doivent
 * tenir quels que soient les faits (conservation au centime, couverture dite, rien de perdu ni de compté deux fois, jamais de négatif
 * dans un budget, jamais de somme non confirmée « réellement disponible »).
 */
export function verifierInvariantsDeplacements(_f: FaitsMoteur, b: FaitsBudgets, resultat: ResultatBudgets): string[] {
  const problemes: string[] = [];
  const periodes = resultat.periodes;
  const precedent = new Map<string, number>();
  let vus = 0;
  for (const bilan of periodes) {
    const m = bilan.budgets;
    const d = m.deplacements;
    const nom = `période ${bilan.periode.debut}`;
    const dotations = m.lignes.reduce((s, l) => s + l.dotation, 0);
    if (bilan.budgetsReserves !== dotations) {
      problemes.push(`${nom} : les budgets réservés ne sont pas la somme des dotations`);
    }
    // Les budgets, un par un.
    for (const l of m.lignes) {
      const n = `${nom}, budget ${l.budgetId}`;
      const valeurs = Object.values({ ...l, archive: 0, budgetId: 0, libelle: 0 }) as number[];
      if (valeurs.some((v) => !Number.isSafeInteger(v))) {
        problemes.push(`${n} : un montant n'est pas un nombre entier de centimes`);
      }
      if (l.restant < 0 || l.depassement < 0 || l.restantSur < 0 || l.restantNonConfirme < 0 || l.deplacementsEntrants < 0 || l.deplacementsSortants < 0) {
        problemes.push(`${n} : un montant est négatif`);
      }
      if (l.disponible !== l.dotation + l.cumuleEntrant) {
        problemes.push(`${n} : disponible ≠ dotation + cumulé`);
      }
      if (l.disponibleApresDeplacements !== l.disponible + l.deplacementsEntrants - l.deplacementsSortants) {
        problemes.push(`${n} : disponible après déplacements ≠ disponible + entrées − sorties`);
      }
      // Le restant est ce qui reste après les entrées, les sorties et les dépenses ; ce qui manque est payé par le reste libre.
      if (l.restant !== l.disponible + l.deplacementsEntrants - l.deplacementsSortants - l.depense + l.depassement) {
        problemes.push(`${n} : restant ≠ disponible + entrées − sorties − dépensé + dépassement`);
      }
      if (l.restant !== l.restantSur + l.restantNonConfirme) {
        problemes.push(`${n} : restant ≠ sûr + non confirmé`);
      }
      if (l.reellementDisponible !== l.restantSur) {
        problemes.push(`${n} : « réellement disponible » n'est pas la part sûre seule`);
      }
      if (l.cumuleEntrant !== l.cumuleEntrantSur + l.cumuleEntrantNonConfirme) {
        problemes.push(`${n} : cumulé ≠ sûr + non confirmé`);
      }
      // Rien ne rend une somme sûre sauf une confirmation : le sûr qui reste ne peut venir que du sûr qui est entré (dotation, cumulé sûr,
      // déplacements entrants sûrs). Un déplacement qui « blanchirait » du non confirmé ferait dépasser cette borne.
      // Le sûr qui part avec un déplacement sortant n'est plus là non plus : ce qui reste de sûr est au plus ce qui est entré de sûr moins
      // ce qui est sorti de sûr (la part non couverte d'un déplacement n'a rien pris ; les dépenses, elles, ne peuvent qu'en retirer davantage).
      const sureSorti = l.deplacementsSortants - l.deplacementsSortantsNonConfirmes - l.deplacementsNonCouverts;
      if (l.restantSur > l.cumuleEntrantSur + l.dotation + l.deplacementsEntrants - l.deplacementsEntrantsNonConfirmes - sureSorti) {
        problemes.push(`${n} : le sûr (${l.restantSur}) dépasse ce qui est entré de sûr moins ce qui est sorti de sûr : une somme non confirmée est devenue sûre`);
      }
      if (l.deplacementsEntrantsNonConfirmes > l.deplacementsEntrants || l.deplacementsSortantsNonConfirmes > l.deplacementsSortants) {
        problemes.push(`${n} : la part non confirmée d'un déplacement dépasse le déplacement`);
      }
      if (l.deplacementsNonCouverts > l.deplacementsSortants) {
        problemes.push(`${n} : plus de déplacement non couvert que de déplacement sortant`);
      }
      if (l.archive && (l.dotation !== 0 || l.depense !== 0 || l.deplacementsEntrants !== 0)) {
        problemes.push(`${n} : un budget archivé reçoit une dotation, une dépense ou un déplacement`);
      }
      const avant = precedent.get(l.budgetId);
      if (avant !== undefined && avant !== l.cumuleEntrant) {
        problemes.push(`${n} : le cumulé entrant (${l.cumuleEntrant}) n'est pas le restant de la période précédente (${avant})`);
      }
      precedent.set(l.budgetId, l.restant);
    }

    // Chaque déplacement : sa couverture est dite, et ce qu'il emporte est la somme de ses origines.
    const entrants = { resteLibreVersBudgets: 0, budgetsVersResteLibre: 0, epargneVersResteLibre: 0, epargneVersBudgets: 0, budgetsVersEpargne: 0, resteLibreVersEpargne: 0 };
    for (const x of d.liste) {
      vus += 1;
      if (x.couvert + x.nonCouvert !== x.montant || x.couvert < 0 || x.nonCouvert < 0) {
        problemes.push(`${nom} : le déplacement ${x.id} ne dit pas exactement ce qu'il couvre`);
      }
      if (x.de.genre !== 'budget' && x.nonCouvert !== 0) {
        problemes.push(`${nom} : le déplacement ${x.id} n'est pas hors d'un budget et pourtant il est « non couvert »`);
      }
      if (x.origines.reduce((s, o) => s + o.montant, 0) !== x.montant) {
        problemes.push(`${nom} : les origines du déplacement ${x.id} ne font pas son montant`);
      }
      if (x.origines.filter((o) => o.statut === 'non-confirme').reduce((s, o) => s + o.montant, 0) !== x.dontNonConfirme) {
        problemes.push(`${nom} : la part non confirmée du déplacement ${x.id} n'est pas la somme de ses origines non confirmées`);
      }
      const attendueK17 = x.de.genre === 'budget' && x.nonCouvert > 0 && !x.garde;
      const dite = bilan.incoherences.some((k) => k.code === 'K17' && k.donnees['deplacementId'] === x.id);
      if (attendueK17 !== dite) {
        problemes.push(`${nom} : le déplacement ${x.id} ${attendueK17 ? 'n\'est pas couvert et K17 manque' : 'est couvert (ou gardé) et pourtant K17 est donné'}`);
      }
      if (x.de.genre === 'reste-libre' && x.vers.genre === 'budget') entrants.resteLibreVersBudgets += x.montant;
      if (x.de.genre === 'budget' && x.vers.genre === 'reste-libre') entrants.budgetsVersResteLibre += x.montant;
      if (x.de.genre === 'epargne' && x.vers.genre === 'reste-libre') entrants.epargneVersResteLibre += x.montant;
      if (x.de.genre === 'epargne' && x.vers.genre === 'budget') entrants.epargneVersBudgets += x.montant;
      if (x.de.genre === 'budget' && x.vers.genre === 'epargne') entrants.budgetsVersEpargne += x.montant;
      if (x.de.genre === 'reste-libre' && x.vers.genre === 'epargne') entrants.resteLibreVersEpargne += x.montant;
    }
    if (d.apportsEpargne !== entrants.epargneVersResteLibre + entrants.epargneVersBudgets) {
      problemes.push(`${nom} : les apports d'épargne ne sont pas la somme des déplacements qui en viennent`);
    }
    if (d.versementsEpargneDepuisBudgets !== entrants.budgetsVersEpargne || d.versementsEpargneDepuisResteLibre !== entrants.resteLibreVersEpargne) {
      problemes.push(`${nom} : les versements vers l'épargne ne sont pas la somme des déplacements qui y vont`);
    }
    const sorties = m.lignes.reduce((s, l) => s + l.deplacementsSortants, 0);
    const entrees = m.lignes.reduce((s, l) => s + l.deplacementsEntrants, 0);
    // Ce que les budgets perdent par déplacement = ce qui part vers le reste libre, l'épargne, ou un autre budget.
    const budgetVersBudget = sorties - entrants.budgetsVersResteLibre - entrants.budgetsVersEpargne;
    if (entrees !== budgetVersBudget + entrants.resteLibreVersBudgets + entrants.epargneVersBudgets) {
      problemes.push(`${nom} : ce qui entre dans les budgets par déplacement n'est pas ce qui sort des autres endroits`);
    }
    if (m.depensesNonAttribuees !== 0 && !bilan.incoherences.some((k) => k.code === 'K16')) {
      problemes.push(`${nom} : une dépense non attribuée sans K16`);
    }

    // Ce que le reste libre paie en plus : hors budget, dépassements, et le solde de ses déplacements.
    const surResteLibre = m.depensesHorsBudget + m.depassements + entrants.resteLibreVersBudgets - entrants.budgetsVersResteLibre - entrants.epargneVersResteLibre;
    if (bilan.depensesSurResteLibre !== surResteLibre) {
      problemes.push(`${nom} : le reste libre paie ${String(bilan.depensesSurResteLibre)} au lieu de ${surResteLibre}`);
    }
    if (bilan.resteLibre !== null) {
      const attendu = bilan.revenus - bilan.charges - bilan.epargnePrevue - dotations - surResteLibre;
      if (bilan.resteLibre !== attendu) {
        problemes.push(`${nom} : reste libre ${bilan.resteLibre} au lieu de ${attendu}`);
      }
      // L'équation de conservation, au centime : de l'argent qui entre (revenus, cumulés, apports d'épargne) = de l'argent qui est rangé.
      const gauche = bilan.revenus + m.cumulesEntrants + d.apportsEpargne;
      const droite = bilan.charges + bilan.epargnePrevue + m.depensesDansLesBudgets + m.depensesHorsBudget + m.budgetsRestants + bilan.resteLibre + d.versementsEpargneDepuisBudgets;
      if (m.equation === null || m.equation.gauche !== gauche || m.equation.droite !== droite || !m.equation.juste || gauche !== droite) {
        problemes.push(`${nom} : l'équation de conservation est fausse (${gauche} ≠ ${droite})`);
      }
      if (bilan.incoherences.length > 0) {
        problemes.push(`${nom} : un reste libre est donné alors qu'une incohérence existe`);
      }
      if (d.resteLibreNonConfirme === null || d.resteLibreReellementDisponible === null) {
        problemes.push(`${nom} : le « réellement disponible » du reste libre manque alors que le reste libre est connu`);
      } else {
        if (d.resteLibreNonConfirme > Math.max(0, bilan.resteLibre) || d.resteLibreNonConfirme > d.nonConfirmePorteParLeResteLibre || d.resteLibreNonConfirme < 0) {
          problemes.push(`${nom} : la part non confirmée du reste libre dépasse ce qui reste du reste libre ou ce qu'il porte`);
        }
        if (d.resteLibreReellementDisponible !== bilan.resteLibre - d.resteLibreNonConfirme) {
          problemes.push(`${nom} : « réellement disponible » du reste libre ≠ reste libre − part non confirmée`);
        }
        if (d.resteLibreReellementDisponible > bilan.resteLibre) {
          problemes.push(`${nom} : le « réellement disponible » du reste libre dépasse le reste libre`);
        }
      }
      if (d.avertissementResteLibre !== null && bilan.resteLibre >= 0) {
        problemes.push(`${nom} : un avertissement « reste libre dépassé » alors que le reste libre n'est pas négatif`);
      }
    } else {
      if (m.equation !== null) {
        problemes.push(`${nom} : une équation est donnée sans reste libre`);
      }
      if (d.resteLibreNonConfirme !== null || d.resteLibreReellementDisponible !== null || d.avertissementResteLibre !== null) {
        problemes.push(`${nom} : des montants du reste libre sont donnés alors qu'il est inconnu`);
      }
    }
    if (d.nonConfirmePorteParLeResteLibre < 0 || d.epargneNonConfirmee < 0 || d.epargneNonConfirmeeEntree < 0) {
      problemes.push(`${nom} : un montant non confirmé est négatif`);
    }
    if (d.natures.apportEpargne !== 'saisi' || d.natures.resteLibreNonConfirme !== 'calcule-d-apres-les-saisies') {
      problemes.push(`${nom} : la nature des montants des déplacements n'est pas dite`);
    }
    if (bilan.fiabilite !== 'insuffisant' && bilan.fiabilite !== 'probable') {
      problemes.push(`${nom} : fiabilité « ${String(bilan.fiabilite)} » (jamais « certain » avant le temps 2C)`);
    }
  }

  // Chaque déplacement qui n'est pas annulé est quelque part, une seule fois : dans une période, ou à part. Jamais perdu.
  const attendus = (b.deplacements ?? []).filter((x) => x.annule !== true).map((x) => x.id).sort();
  const presents = [...periodes.flatMap((p) => p.budgets.deplacements.liste.map((x) => x.id)), ...resultat.deplacementsHorsPeriodes.map((x) => x.id)].sort();
  if (JSON.stringify(attendus) !== JSON.stringify(presents)) {
    problemes.push(`les déplacements comptés (${presents.join(', ')}) ne sont pas ceux qui existent (${attendus.join(', ')})`);
  }
  if (vus !== periodes.reduce((s, p) => s + p.budgets.deplacements.liste.length, 0)) {
    problemes.push('un déplacement est compté de travers');
  }
  const annules = (b.deplacements ?? []).filter((x) => x.annule === true).map((x) => x.id).sort();
  if (JSON.stringify(annules) !== JSON.stringify(resultat.deplacementsAnnules.map((x) => x.id).sort())) {
    problemes.push('les déplacements annulés ne sont pas listés');
  }
  // Les espèces prises au distributeur n'ont aucun effet : aucune dépense, aucune ligne, jamais comptées dans une période.
  const especes = (b.especesRetirees ?? []).filter((e) => e.annule !== true).reduce((s, e) => s + e.montant, 0);
  if (resultat.especesRetirees.total !== especes) {
    problemes.push('le total des espèces prises n\'est pas celui des faits');
  }
  // K15 : un déplacement proposé met sa période « à vérifier », et jamais rattaché seul.
  for (const r of resultat.rapprochementsDeplacements) {
    if (r.candidats.length === 0) {
      problemes.push(`le rapprochement du déplacement ${r.deplacementId} n'a aucun candidat`);
    }
    if (r.suggestion !== null && !r.candidats.some((c) => c.cle === r.suggestion && !c.eloigne)) {
      problemes.push(`la suggestion pour ${r.deplacementId} n'est pas un candidat proche`);
    }
    const lui = (b.deplacements ?? []).find((x) => x.id === r.deplacementId);
    if (lui !== undefined && lui.echeanceCle !== undefined && lui.echeanceCle !== null) {
      problemes.push(`le déplacement ${r.deplacementId} est déjà rattaché et pourtant proposé au rapprochement`);
    }
    // Un déplacement annulé n'a jamais existé : il n'est jamais proposé au rapprochement (annulation = absence).
    if (lui === undefined || lui.annule === true) {
      problemes.push(`le déplacement ${r.deplacementId} est annulé (ou inconnu) et pourtant proposé au rapprochement`);
    }
    // La période qui contient ce déplacement est « à vérifier » (K15) : une proposition sans alerte ferait donner un reste libre à tort.
    const periode = periodes.find((p) => p.budgets.deplacements.liste.some((x) => x.id === r.deplacementId));
    if (periode !== undefined && !periode.incoherences.some((k) => k.code === 'K15' && k.donnees['deplacementId'] === r.deplacementId)) {
      problemes.push(`le déplacement ${r.deplacementId} est proposé au rapprochement et K15 manque dans sa période`);
    }
  }
  // Et l'inverse : une alerte K15 sans proposition ne correspond à rien.
  const proposes = new Set(resultat.rapprochementsDeplacements.map((r) => r.deplacementId));
  for (const bilan of periodes) {
    for (const k of bilan.incoherences) {
      if (k.code === 'K15' && !proposes.has(String(k.donnees['deplacementId']))) {
        problemes.push(`période ${bilan.periode.debut} : une alerte K15 pour un déplacement qui n'est pas proposé au rapprochement`);
      }
    }
  }
  if (resultat.rapprochements.some((r) => r.reference.startsWith('deplacement:'))) {
    problemes.push('un déplacement est proposé comme un versement saisi à la main');
  }
  if (resultat.versementsHorsPeriodes.some((v) => v.id.startsWith('deplacement:'))) {
    problemes.push('un déplacement est listé comme un versement hors périodes');
  }
  // Les mots que le moteur ne doit jamais employer pour un montant calculé (R4.14, point 6).
  const texte = JSON.stringify(resultat);
  for (const motif of MOTS_INTERDITS) {
    if (motif.test(texte)) {
      problemes.push(`le résultat emploie une formule interdite (${String(motif)})`);
    }
  }
  // Le total des dépenses ne dépend jamais des déplacements : un déplacement n'est jamais une dépense (R6).
  const totalDepenses =
    periodes.reduce((s, p) => s + p.budgets.depensesDansLesBudgets + p.budgets.depensesHorsBudget + p.budgets.depensesNonAttribuees, 0) + resultat.totalDepensesHorsPeriodes;
  const attenduDepenses = (b.depenses ?? [])
    .filter((x) => x.supprimee !== true)
    .reduce((s, x) => s + x.parts.filter((p) => p.echeanceCle === undefined || p.echeanceCle === null).reduce((t, p) => t + p.montant, 0), 0);
  if (totalDepenses !== attenduDepenses) {
    problemes.push(`le total des dépenses est ${totalDepenses} au lieu de ${attenduDepenses} : un déplacement a été pris pour une dépense`);
  }
  return problemes;
}
