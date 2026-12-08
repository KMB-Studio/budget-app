// Les contrôles « anti-double comptage » du moteur, réutilisables : après CHAQUE calcul, dans chaque test.
// Ce fichier n'est pas un test : il est utilisé par proprietes.test.ts et par les « défauts volontaires ».

import {
  comparerDates,
  genererEcheances,
  type FaitsMoteur,
  type ResultatMoteur,
} from '../../../src/engine/index';


/**
 * L'état de complétude d'une catégorie pour une période qui se termine (fin exclue) à la date donnée : écrit ici indépendamment
 * du moteur. Un état sans date vaut pour toutes les périodes ; avec des déclarations datées, la plus récente dont la date est
 * strictement avant la fin exclue de la période, la plus prudente en cas d'égalité ; aucune applicable : « à compléter ».
 */
const PRUDENCE = ['a-completer', 'je-ne-sais-pas', 'plus-tard', 'prefere-ne-pas-repondre', 'complete'] as const;
export function etatAttendu(f: FaitsMoteur, categorie: 'revenus' | 'charges' | 'epargne' | 'budgets', finExclue: string): string {
  const declaration = f.completude?.[categorie];
  if (declaration === undefined) {
    return 'a-completer';
  }
  if (typeof declaration === 'string') {
    return declaration;
  }
  const applicables = declaration.filter((d) => d.depuis < finExclue);
  if (applicables.length === 0) {
    return 'a-completer';
  }
  const recente = applicables.map((d) => d.depuis).sort().at(-1)!;
  const etats = applicables.filter((d) => d.depuis === recente).map((d) => d.etat as string);
  return PRUDENCE.find((e) => etats.includes(e)) ?? 'a-completer';
}

export function verifierInvariants(f: FaitsMoteur, resultat: ResultatMoteur): string[] {
  const problemes: string[] = [];
  const periodes = resultat.periodes;

  // 1. Périodes : aucun chevauchement, aucun trou, durées exactes.
  for (let i = 0; i < periodes.length; i += 1) {
    const p = periodes[i]!.periode;
    if (i > 0 && periodes[i - 1]!.periode.fin !== p.debut) {
      problemes.push(`période ${p.debut} : chevauchement ou trou avec la précédente`);
    }
    if (comparerDates(p.debut, p.fin) >= 0) {
      problemes.push(`période ${p.debut} : fin avant le début`);
    }
  }

  // 2. Chaque ligne est unique dans tout le résultat.
  const identifiants = periodes.flatMap((b) => b.lignes.map((l) => l.id));
  if (new Set(identifiants).size !== identifiants.length) {
    problemes.push('une ligne apparaît deux fois');
  }

  // 3. Couverture des versements : chacun est dans exactement une ligne, ou conservé à part. Jamais perdu, jamais doublé.
  const dansLesLignes = new Map<string, number>();
  for (const bilan of periodes) {
    for (const ligne of bilan.lignes) {
      for (const id of ligne.versementIds) {
        dansLesLignes.set(id, (dansLesLignes.get(id) ?? 0) + 1);
      }
    }
  }
  for (const v of resultat.versementsHorsPeriodes) {
    dansLesLignes.set(v.id, (dansLesLignes.get(v.id) ?? 0) + 1);
  }
  for (const id of new Set((f.versements ?? []).map((v) => v.id))) {
    const nombre = dansLesLignes.get(id) ?? 0;
    if (nombre !== 1) {
      problemes.push(`le versement ${id} est compté ${nombre} fois (il doit l'être une seule fois)`);
    }
  }

  // 4. Rentrées occasionnelles : une seule fois, jamais recopiées.
  for (const r of f.rentreesOccasionnelles ?? []) {
    const nombre = identifiants.filter((id) => id === `rentree:${r.id}`).length + resultat.rentreesHorsPeriodes.filter((x) => x.id === r.id).length;
    if (nombre !== 1) {
      problemes.push(`la rentrée ${r.id} est comptée ${nombre} fois`);
    }
  }

  // 5. Échéances : une ligne par échéance qui appartient à une période calculée.
  const premiere = periodes[0]?.periode;
  const derniere = periodes[periodes.length - 1]?.periode;
  if (premiere !== undefined && derniere !== undefined) {
    const principaux = new Set(f.reglagesPeriode.filter((r) => r.type === 'paie-a-paie').map((r) => r.regleRevenuPrincipalId));
    for (const regle of f.regles) {
      const debutDesEcheances = comparerDates(premiere.debut, f.debutSuivi) >= 0 ? premiere.debut : f.debutSuivi;
      for (const e of genererEcheances(regle, debutDesEcheances, derniere.fin)) {
        const lignes = periodes.flatMap((b) => b.lignes.filter((l) => l.id === e.cle));
        if (lignes.length > 1) {
          problemes.push(`l'échéance ${e.cle} est comptée ${lignes.length} fois`);
        }
        const aUnPaiement = (f.versements ?? []).some((v) => v.echeanceCle === e.cle);
        // Une échéance que l'utilisateur a déplacée (autre date, autre période) peut sortir des périodes calculées : visible, jamais perdue en silence.
        const statut = (f.statuts ?? []).find((s) => s.cle === e.cle);
        const deplacee = statut?.dateNominale !== undefined || statut?.rattachement !== undefined;
        if (lignes.length === 0 && !principaux.has(regle.id) && !aUnPaiement && !deplacee) {
          problemes.push(`l'échéance ${e.cle} est perdue`);
        }
      }
    }
  }

  // 5 bis. Rien n'est préparé ni inventé avant le début du suivi (R2.7).
  for (const bilan of periodes) {
    for (const l of bilan.lignes) {
      if (l.origine === 'echeance' && l.dateNominale !== null && comparerDates(l.dateNominale, f.debutSuivi) < 0) {
        problemes.push(`l'échéance ${l.id} est préparée avant le début du suivi`);
      }
    }
  }

  // 5 ter. Périodes prévisionnelles (de paie à paie) : elles ne suivent que la période ouverte, et chacune est ouverte par UNE
  // échéance du revenu principal, jamais la même deux fois (aucun revenu n'est inventé ni compté deux fois).
  const ouvertesPar = new Set<string>();
  for (let i = 0; i < periodes.length; i += 1) {
    const p = periodes[i]!.periode;
    const avant = periodes[i - 1]?.periode;
    if (p.previsionnelle) {
      if (avant === undefined || !(avant.ouverte || avant.previsionnelle)) {
        problemes.push(`période ${p.debut} : prévisionnelle sans période ouverte avant elle`);
      }
      if (p.ouverte || !p.finPrevue || p.ouvertePar === null) {
        problemes.push(`période ${p.debut} : une période prévisionnelle a une fin prévue, n'est pas ouverte et a son échéance d'ouverture`);
      } else if (ouvertesPar.has(p.ouvertePar)) {
        problemes.push(`l'échéance ${p.ouvertePar} ouvre deux périodes prévisionnelles`);
      } else {
        ouvertesPar.add(p.ouvertePar);
      }
    } else if (p.ouvertePar !== null) {
      problemes.push(`période ${p.debut} : une période réelle ne porte pas d'échéance d'ouverture prévue`);
    }
    if (p.ouverte && periodes[i + 1] !== undefined && !periodes[i + 1]!.periode.previsionnelle) {
      problemes.push(`période ${p.debut} : ouverte mais suivie d'une période qui n'est pas prévisionnelle`);
    }
  }

  // 5 quater. Éléments à rapprocher : proposés avec au moins un candidat, et la période qui les compte est « à vérifier »
  // (K12 pour un versement dont l'échéance a disparu, K13 pour une saisie à la main sans rattachement).
  const ligneDe = (r: { type: string; reference: string }): string => (r.type === 'rentree' ? `rentree:${r.reference}` : `versement:${r.reference}`);
  for (const r of resultat.rapprochements) {
    if (r.candidats.length === 0) {
      problemes.push(`le rapprochement de ${r.reference} n'a aucun candidat`);
    }
    if (r.suggestion !== null && !r.candidats.some((c) => c.cle === r.suggestion && !c.eloigne)) {
      problemes.push(`la suggestion de ${r.reference} n'est pas un candidat proche`);
    }
    if (r.motif === 'saisie-sans-rattachement') {
      if (r.type === 'statut' || r.cleIntrouvable !== null || r.regleId !== null) {
        problemes.push(`le rapprochement de ${r.reference} est une saisie sans rattachement mais ne le dit pas comme tel`);
      }
      if ((f.elementsDistincts ?? []).includes(r.reference)) {
        problemes.push(`${r.reference} est confirmé distinct mais reste proposé au rapprochement`);
      }
    }
    if (r.type !== 'statut') {
      const code = r.motif === 'saisie-sans-rattachement' ? 'K13' : 'K12';
      const bilan = periodes.find((b) => b.lignes.some((l) => l.id === ligneDe(r)));
      if (bilan !== undefined && !bilan.incoherences.some((k) => k.code === code && k.donnees.reference === r.reference)) {
        problemes.push(`le versement orphelin ${r.reference} est compté dans une période qui n'est pas « à vérifier »`);
      }
    }
  }
  for (const bilan of periodes) {
    for (const k of bilan.incoherences.filter((i) => i.code === 'K12' || i.code === 'K13')) {
      if (!resultat.rapprochements.some((r) => r.reference === k.donnees.reference)) {
        problemes.push(`période ${bilan.periode.debut} : ${k.code} sans rapprochement proposé`);
      }
    }
  }

  // 5 quinquies. Aucun montant inventé : une ligne d'échéance vient d'une règle déclarée, et sans versement elle compte
  // exactement son montant prévu (ou zéro si elle est déclarée non versée, ou rien si le montant est inconnu).
  for (const bilan of periodes) {
    for (const l of bilan.lignes) {
      if (l.origine !== 'echeance') {
        continue;
      }
      if (!f.regles.some((r) => r.id === l.regleId)) {
        problemes.push(`la ligne ${l.id} ne vient d'aucune règle déclarée`);
      }
      if (l.versementIds.length === 0) {
        const attendu = l.etat === 'non-verse' ? 0 : l.montantPrevu;
        if (l.montantCompte !== attendu) {
          problemes.push(`la ligne ${l.id} n'a aucun versement mais compte ${String(l.montantCompte)} au lieu de ${String(attendu)} (montant inventé)`);
        }
      }
    }
  }

  // 6. Totaux et équation de conservation (au centime).
  for (const bilan of periodes) {
    let revenus = 0;
    let charges = 0;
    let epargne = 0;
    const inconnus: string[] = [];
    for (const l of bilan.lignes) {
      if (l.informative) {
        continue;
      }
      if (l.montantCompte === null) {
        inconnus.push(l.id);
        continue;
      }
      if (!Number.isSafeInteger(l.montantCompte)) {
        problemes.push(`la ligne ${l.id} n'a pas un montant entier de centimes`);
      }
      if (l.nature === 'revenu') {
        revenus += l.montantCompte;
      } else if (l.nature === 'epargne') {
        epargne += l.montantCompte;
      } else {
        charges += l.montantCompte;
      }
      // États cohérents avec les montants.
      if (l.etat === 'non-verse' && l.montantCompte !== 0) {
        problemes.push(`la ligne ${l.id} est non versée mais compte ${l.montantCompte}`);
      }
      if (l.etat === 'recu-paye' && l.montantCompte !== l.montantRecu) {
        problemes.push(`la ligne ${l.id} est reçue mais ne compte pas la somme reçue`);
      }
      if (l.etat === 'partiel' && l.montantCompte < l.montantRecu) {
        problemes.push(`la ligne ${l.id} compte moins que ce qui est déjà reçu`);
      }
    }
    if (bilan.revenus !== revenus || bilan.charges !== charges || bilan.epargnePrevue !== epargne) {
      problemes.push(`période ${bilan.periode.debut} : les totaux ne sont pas la somme des lignes`);
    }
    const manquants = bilan.manques.filter((m) => m.motif === 'montant-inconnu').map((m) => m.ligneId).sort();
    if (JSON.stringify(manquants) !== JSON.stringify([...inconnus].sort())) {
      problemes.push(`période ${bilan.periode.debut} : un montant inconnu n'est pas signalé comme manquant`);
    }
    if (bilan.calculPartiel !== (bilan.manques.length > 0 || bilan.categoriesACompleter.length > 0)) {
      problemes.push(`période ${bilan.periode.debut} : calcul partiel incohérent`);
    }
    // R19.3 : une catégorie qui n'est pas déclarée complète est un manque (déclaration absente = « à compléter »).
    // Avec des déclarations datées, celle en vigueur à la fin de la période (écrite ici indépendamment du moteur).
    const attenduesIncompletes = (['revenus', 'charges', 'epargne', 'budgets'] as const).filter((c) => etatAttendu(f, c, bilan.periode.fin) !== 'complete');
    for (const c of ['revenus', 'charges', 'epargne', 'budgets'] as const) {
      if (bilan.completudeUtilisee[c] !== etatAttendu(f, c, bilan.periode.fin)) {
        problemes.push(`période ${bilan.periode.debut} : la complétude de « ${c} » utilisée n'est pas celle déclarée`);
      }
    }
    if (JSON.stringify(bilan.categoriesACompleter) !== JSON.stringify(attenduesIncompletes)) {
      problemes.push(`période ${bilan.periode.debut} : les catégories à compléter ne sont pas celles déclarées`);
    }
    if (bilan.aVerifier !== (bilan.incoherences.length > 0)) {
      problemes.push(`période ${bilan.periode.debut} : « à vérifier » incohérent`);
    }
    if (bilan.calculPartiel || bilan.aVerifier) {
      if (bilan.resteLibre !== null) {
        problemes.push(`période ${bilan.periode.debut} : un manque ou une incohérence est présenté avec un reste libre`);
      }
      if (bilan.fiabilite !== 'insuffisant') {
        problemes.push(`période ${bilan.periode.debut} : un résultat insuffisant n'est pas déclaré insuffisant`);
      }
    } else {
      if (bilan.fiabilite !== 'probable') {
        problemes.push(`période ${bilan.periode.debut} : au temps 2A, un résultat complet est « probable » (jamais « certain »)`);
      }
      const attendu = revenus - charges - epargne - bilan.budgetsReserves;
      if (bilan.resteLibre !== attendu) {
        problemes.push(`période ${bilan.periode.debut} : reste libre ${String(bilan.resteLibre)} au lieu de ${attendu}`);
      }
      if (bilan.equation === null || !bilan.equation.juste || bilan.equation.gauche !== revenus) {
        problemes.push(`période ${bilan.periode.debut} : l'équation de conservation est fausse`);
      }
    }
  }
  return problemes;
}
