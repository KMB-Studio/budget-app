// Périodes : mois civil, jour choisi, de paie à paie (règle R2).
//  - début INCLUS, fin EXCLUE : aucun chevauchement, aucun trou, un jour n'appartient qu'à une période ;
//  - jour choisi 29, 30 ou 31 : le dernier jour des mois plus courts ;
//  - paie à paie : la période commence à la réception du revenu principal et finit à la réception suivante ;
//    tant que la suivante n'est pas reçue, la période reste OUVERTE (durée prévue = celle de la précédente) ;
//  - changement de type : la période en cours à la date de décision se termine à la date d'effet (R2.9) ;
//    les périodes déjà terminées gardent leurs bornes ; rien n'est fusionné ni étiré tout seul.

import {
  ajouterJours,
  ajouterMois,
  comparerDates,
  dateDuMois,
  differenceEnJours,
  indexDuMois,
  lireDate,
  moisDepuisIndex,
  premierDuMois,
  type DateCivile,
} from './dates.ts';
import { ErreurMoteur } from './erreurs.ts';
import type { Periode, ReglagePeriode } from './types.ts';

/** Au-delà de ce nombre de jours, une période est « inhabituellement longue » (seuil provisoire, Q7). */
export const SEUIL_PERIODE_LONGUE = 45;
/** En dessous de ce nombre de jours, une période est « inhabituellement courte » (seuil provisoire). */
export const SEUIL_PERIODE_COURTE = 15;

export interface EntreePeriodes {
  debutSuivi: DateCivile;
  reglagesPeriode: ReglagePeriode[];
  /** Pour « de paie à paie » : pour chaque règle de revenu principal, les dates de réception (une par échéance reçue). */
  receptionsParRegle?: Record<string, DateCivile[]>;
}

function verifierReglage(reglage: ReglagePeriode): void {
  lireDate(reglage.dateEffet, 'Réglage de période (date d\'effet)');
  if (reglage.dateDecision !== undefined) {
    lireDate(reglage.dateDecision, 'Réglage de période (date de décision)');
  }
  if (reglage.type === 'jour-choisi') {
    const jour = reglage.jourChoisi;
    if (jour === undefined || !Number.isInteger(jour) || jour < 1 || jour > 31) {
      throw new ErreurMoteur('Période « jour choisi » : le jour doit être un nombre entier de 1 à 31.');
    }
  }
  if (reglage.type === 'paie-a-paie' && (reglage.regleRevenuPrincipalId === undefined || reglage.regleRevenuPrincipalId === '')) {
    throw new ErreurMoteur('Période « de paie à paie » : le revenu principal doit être choisi.');
  }
}

function jourDuReglage(reglage: ReglagePeriode): number {
  return reglage.jourChoisi ?? 1;
}

/** La borne naturelle la plus récente qui n'est pas après `date` (mois civil et jour choisi). */
function debutNaturel(reglage: ReglagePeriode, date: DateCivile): DateCivile {
  if (reglage.type === 'mois-civil') {
    return premierDuMois(date);
  }
  const d = lireDate(date);
  const candidate = dateDuMois(d.annee, d.mois, jourDuReglage(reglage));
  if (comparerDates(candidate, date) <= 0) {
    return candidate;
  }
  const precedent = moisDepuisIndex(indexDuMois(d.annee, d.mois) - 1);
  return dateDuMois(precedent.annee, precedent.mois, jourDuReglage(reglage));
}

/** La première borne naturelle STRICTEMENT après `date` (mois civil et jour choisi). */
function finNaturelle(reglage: ReglagePeriode, date: DateCivile): DateCivile {
  if (reglage.type === 'mois-civil') {
    return ajouterMois(premierDuMois(date), 1, 1);
  }
  const d = lireDate(date);
  const candidate = dateDuMois(d.annee, d.mois, jourDuReglage(reglage));
  if (comparerDates(candidate, date) > 0) {
    return candidate;
  }
  const suivant = moisDepuisIndex(indexDuMois(d.annee, d.mois) + 1);
  return dateDuMois(suivant.annee, suivant.mois, jourDuReglage(reglage));
}

function receptionsTriees(entree: EntreePeriodes, reglage: ReglagePeriode): DateCivile[] {
  const dates = entree.receptionsParRegle?.[reglage.regleRevenuPrincipalId ?? ''] ?? [];
  for (const date of dates) {
    lireDate(date, 'Réception du revenu principal');
  }
  return [...new Set(dates)].sort(comparerDates);
}

function premierDebut(entree: EntreePeriodes, reglage: ReglagePeriode): DateCivile {
  if (reglage.type !== 'paie-a-paie') {
    return debutNaturel(reglage, entree.debutSuivi);
  }
  const receptions = receptionsTriees(entree, reglage);
  const avant = receptions.filter((date) => comparerDates(date, entree.debutSuivi) <= 0);
  const dernierAvant = avant[avant.length - 1];
  if (dernierAvant !== undefined) {
    return dernierAvant;
  }
  return receptions[0] ?? entree.debutSuivi;
}

interface FinDePeriode {
  fin: DateCivile;
  ouverte: boolean;
  finPrevue: boolean;
}

function prochaineFin(
  entree: EntreePeriodes,
  reglage: ReglagePeriode,
  debut: DateCivile,
  precedente: Periode | undefined,
  aujourdhui: DateCivile | undefined,
): FinDePeriode {
  if (reglage.type !== 'paie-a-paie') {
    return { fin: finNaturelle(reglage, debut), ouverte: false, finPrevue: false };
  }
  const suivante = receptionsTriees(entree, reglage).find((date) => comparerDates(date, debut) > 0);
  if (suivante !== undefined) {
    return { fin: suivante, ouverte: false, finPrevue: false };
  }
  // Le revenu principal suivant n'est pas reçu : la période est ouverte. Fin PRÉVUE : même durée que la précédente
  // (à défaut, un mois de calendrier). Si cette date est dépassée, la période reste ouverte jusqu'à aujourd'hui.
  let prevue = precedente !== undefined ? ajouterJours(debut, precedente.nombreDeJours) : ajouterMois(debut, 1);
  if (aujourdhui !== undefined && comparerDates(prevue, aujourdhui) <= 0) {
    prevue = ajouterJours(aujourdhui, 1);
  }
  return { fin: prevue, ouverte: true, finPrevue: true };
}

function creerPeriode(
  debut: DateCivile,
  fin: DateCivile,
  reglage: ReglagePeriode,
  debutSuivi: DateCivile,
  etat: { ouverte: boolean; finPrevue: boolean; bornesModifiees: 'prolongee' | 'raccourcie' | null },
  estLaPremiere: boolean,
): Periode {
  return {
    debut,
    fin,
    nombreDeJours: differenceEnJours(debut, fin),
    type: reglage.type,
    revenuPrincipalId: reglage.type === 'paie-a-paie' ? (reglage.regleRevenuPrincipalId ?? null) : null,
    ouverte: etat.ouverte,
    finPrevue: etat.finPrevue,
    suiviCommenceLe: estLaPremiere && comparerDates(debut, debutSuivi) < 0 ? debutSuivi : null,
    bornesModifiees: etat.bornesModifiees,
    previsionnelle: false,
    ouvertePar: null,
  };
}

/** Une échéance du revenu principal qui n'est pas encore reçue, avec la date habituelle à laquelle on l'attend. */
export interface EcheancePrincipaleAttendue {
  cle: string;
  dateNominale: DateCivile;
}

/**
 * De paie à paie : prolonge la liste des périodes APRÈS la période ouverte, avec des bornes PRÉVISIONNELLES.
 *  - la première période prévisionnelle commence à la fin prévue de la période ouverte (R2.4) ;
 *  - chacune est ouverte par la réception d'une échéance du revenu principal encore attendue (`ouvertePar`) ;
 *  - elle se termine à la date habituelle de l'échéance suivante (jamais moins d'un jour) ;
 *  - quand il n'y a plus d'échéance attendue (règle terminée, aucune date saisie), on s'arrête : rien n'est inventé.
 * Quand une réception réelle arrive, ces bornes sont recalculées : elles ne sont jamais enregistrées.
 */
export function ajouterPeriodesPrevisionnelles(
  periodes: readonly Periode[],
  attendues: readonly EcheancePrincipaleAttendue[],
  jusquau: DateCivile,
): Periode[] {
  const resultat = [...periodes];
  const derniere = resultat[resultat.length - 1];
  if (derniere === undefined || !derniere.ouverte || derniere.type !== 'paie-a-paie' || derniere.revenuPrincipalId === null) {
    return resultat;
  }
  const triees = [...attendues].sort((a, b) => comparerDates(a.dateNominale, b.dateNominale) || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
  let debut = derniere.fin;
  for (let i = 0; i < triees.length; i += 1) {
    if (comparerDates(debut, jusquau) > 0) {
      break;
    }
    const ouvrante = triees[i];
    const suivante = triees[i + 1];
    if (ouvrante === undefined) {
      break;
    }
    // Sans échéance suivante connue, la fin est prévue comme celle de la période ouverte (même durée que la précédente).
    const jourSuivant = ajouterJours(debut, 1);
    const fin =
      suivante === undefined
        ? ajouterJours(debut, resultat[resultat.length - 1]?.nombreDeJours ?? 30)
        : comparerDates(suivante.dateNominale, jourSuivant) >= 0
          ? suivante.dateNominale
          : jourSuivant;
    resultat.push({
      debut,
      fin,
      nombreDeJours: differenceEnJours(debut, fin),
      type: 'paie-a-paie',
      revenuPrincipalId: derniere.revenuPrincipalId,
      ouverte: false,
      finPrevue: true,
      suiviCommenceLe: null,
      bornesModifiees: null,
      previsionnelle: true,
      ouvertePar: ouvrante.cle,
    });
    debut = fin;
  }
  return resultat;
}

/**
 * Toutes les périodes depuis le début du suivi jusqu'à celle qui contient `jusquau` (incluse).
 * « De paie à paie » : les périodes s'arrêtent à la période ouverte (on ne peut pas prévoir les suivantes).
 */
export function genererPeriodes(entree: EntreePeriodes, jusquau: DateCivile, aujourdhui?: DateCivile): Periode[] {
  lireDate(entree.debutSuivi, 'Début du suivi');
  lireDate(jusquau, 'Dernier jour à couvrir');
  if (aujourdhui !== undefined) {
    lireDate(aujourdhui, 'Date du jour');
  }
  if (entree.reglagesPeriode.length === 0) {
    throw new ErreurMoteur('Au moins un réglage de période est nécessaire.');
  }
  const reglages = [...entree.reglagesPeriode].sort((a, b) => comparerDates(a.dateEffet, b.dateEffet));
  reglages.forEach(verifierReglage);
  for (let i = 1; i < reglages.length; i += 1) {
    if (reglages[i]?.dateEffet === reglages[i - 1]?.dateEffet) {
      throw new ErreurMoteur('Deux réglages de période ne peuvent pas prendre effet le même jour.');
    }
  }
  const premier = reglages[0];
  if (premier === undefined || comparerDates(premier.dateEffet, entree.debutSuivi) > 0) {
    throw new ErreurMoteur('Le premier réglage de période doit prendre effet au plus tard au début du suivi.');
  }

  const periodes: Periode[] = [];
  let debut = premierDebut(entree, premier);
  for (let i = 0; i < reglages.length; i += 1) {
    const reglage = reglages[i];
    if (reglage === undefined) {
      continue;
    }
    const suivant = reglages[i + 1];
    const decision = suivant !== undefined ? (suivant.dateDecision ?? suivant.dateEffet) : null;
    for (;;) {
      if (comparerDates(debut, jusquau) > 0) {
        return periodes;
      }
      const naturelle = prochaineFin(entree, reglage, debut, periodes[periodes.length - 1], aujourdhui);
      const enCoursALaDecision =
        suivant !== undefined && decision !== null && (naturelle.ouverte || comparerDates(naturelle.fin, decision) > 0);
      if (suivant !== undefined && enCoursALaDecision) {
        // La période en cours à la date de décision se termine à la date d'effet (R2.9).
        if (comparerDates(suivant.dateEffet, debut) < 0) {
          throw new ErreurMoteur(
            `Le changement de période du ${suivant.dateEffet} ne peut pas prendre effet avant le début de la période en cours (${debut}) : les périodes terminées gardent leurs bornes.`,
          );
        }
        if (suivant.dateEffet === debut) {
          // Le changement prend effet exactement au début de la période en cours : elle est remplacée par celles du nouveau type.
          break;
        }
        const ordre = comparerDates(suivant.dateEffet, naturelle.fin);
        periodes.push(
          creerPeriode(
            debut,
            suivant.dateEffet,
            reglage,
            entree.debutSuivi,
            { ouverte: false, finPrevue: false, bornesModifiees: ordre < 0 ? 'raccourcie' : ordre > 0 ? 'prolongee' : null },
            periodes.length === 0,
          ),
        );
        debut = suivant.dateEffet;
        break;
      }
      periodes.push(
        creerPeriode(
          debut,
          naturelle.fin,
          reglage,
          entree.debutSuivi,
          { ouverte: naturelle.ouverte, finPrevue: naturelle.finPrevue, bornesModifiees: null },
          periodes.length === 0,
        ),
      );
      if (naturelle.ouverte) {
        return periodes;
      }
      debut = naturelle.fin;
    }
  }
  return periodes;
}

/** Index de la période qui contient la date (début inclus, fin exclue), ou -1. */
export function indexPeriodeContenant(periodes: readonly Periode[], date: DateCivile): number {
  return periodes.findIndex((p) => comparerDates(p.debut, date) <= 0 && comparerDates(date, p.fin) < 0);
}
