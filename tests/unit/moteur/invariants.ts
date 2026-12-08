// Les contrôles « anti-double comptage » du moteur, réutilisables : après CHAQUE calcul, dans chaque test.
// Ce fichier n'est pas un test : il est utilisé par proprietes.test.ts et par les « défauts volontaires ».

import {
  comparerDates,
  genererEcheances,
  type FaitsMoteur,
  type ResultatMoteur,
} from '../../../src/engine/index';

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
        if (lignes.length === 0 && !principaux.has(regle.id) && !aUnPaiement) {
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
    if (bilan.calculPartiel !== (bilan.manques.length > 0)) {
      problemes.push(`période ${bilan.periode.debut} : calcul partiel incohérent`);
    }
    if (bilan.calculPartiel) {
      if (bilan.resteLibre !== null) {
        problemes.push(`période ${bilan.periode.debut} : un montant inconnu est présenté avec un reste libre`);
      }
    } else {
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
