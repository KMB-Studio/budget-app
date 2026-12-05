// Copies de sécurité TEMPORAIRES (internes à l'application).
//
// Deux familles à ne jamais confondre :
//  - « Mes sauvegardes » : les fichiers .kombien que l'UTILISATEUR enregistre. L'application ne les garde pas,
//    ne les lit pas à son insu et ne les supprime JAMAIS (elle n'y a d'ailleurs plus accès une fois le fichier enregistré).
//  - « Copies de sécurité temporaires » : copies faites par l'application avant une opération risquée
//    (restauration, mise à jour des données). Elles ne sont pas chiffrées : elles sont donc visibles, supprimables
//    à la main, et supprimées automatiquement après JOURS_CONSERVATION_COPIES_TEMPORAIRES jours.
//
// Ce module ne touche QUE à la table « instantanes » de la base de l'appareil.

import { JOURS_CONSERVATION_COPIES_TEMPORAIRES } from '../config/app-config';
import type { BaseMeta, MotifCopie } from './db';
import { operationEnCours } from './operations';
import { IDS_ESPACES, estIdEspace, type IdEspace } from './spaces';

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

export interface InfoCopie {
  espace: IdEspace;
  creeLe: string;
  /** Date prévue de la suppression automatique. */
  supprimeLe: string;
  motif: MotifCopie;
}

/** Date (ISO) de suppression automatique d'une copie faite à `creeLe`, ou null si la date est illisible. */
export function dateSuppressionPrevue(creeLe: string): string | null {
  const debut = Date.parse(creeLe);
  if (Number.isNaN(debut)) {
    return null;
  }
  return new Date(debut + JOURS_CONSERVATION_COPIES_TEMPORAIRES * MS_PAR_JOUR).toISOString();
}

/**
 * Une copie est périmée quand elle a atteint la durée de conservation. Une date illisible (copie abîmée) est
 * considérée comme périmée : on ne garde pas indéfiniment une copie non chiffrée dont on ignore l'âge.
 * Une date située dans le futur (horloge de l'appareil déréglée) n'est PAS périmée : on ne supprime jamais
 * une copie sur la foi d'une horloge douteuse.
 */
export function estPerimee(creeLe: string, maintenant: Date): boolean {
  const limite = dateSuppressionPrevue(creeLe);
  if (limite === null) {
    return true;
  }
  return Date.parse(limite) <= maintenant.getTime();
}

/** Copie temporaire disponible pour un espace, ou null. */
export async function lireCopie(meta: BaseMeta, espace: IdEspace): Promise<InfoCopie | null> {
  const ligne = await meta.instantanes.get(espace);
  if (!ligne) {
    return null;
  }
  const supprimeLe = dateSuppressionPrevue(ligne.creeLe);
  return {
    espace,
    creeLe: ligne.creeLe,
    supprimeLe: supprimeLe ?? ligne.creeLe,
    motif: ligne.motif ?? 'restauration',
  };
}

/** Supprime la copie temporaire d'un espace (à la demande de l'utilisateur). */
export async function supprimerCopie(meta: BaseMeta, espace: IdEspace): Promise<void> {
  await meta.instantanes.delete(espace);
}

/**
 * Supprime toutes les copies temporaires périmées, dans tous les espaces.
 * À appeler au démarrage et à chaque retour dans l'application : le résultat ne dépend ni d'un minuteur ni de la
 * durée de fermeture (une application fermée pendant des mois est nettoyée dès sa réouverture).
 * Ne fait rien tant qu'une opération sensible est en cours. Retourne les espaces nettoyés.
 */
export async function purgerCopiesPerimees(meta: BaseMeta, maintenant: Date = new Date()): Promise<IdEspace[]> {
  if (operationEnCours()) {
    return [];
  }
  const purgees: IdEspace[] = [];
  for (const ligne of await meta.instantanes.toArray()) {
    if (operationEnCours()) {
      break;
    }
    if (!estPerimee(ligne.creeLe, maintenant)) {
      continue;
    }
    await meta.instantanes.delete(ligne.espace);
    if (estIdEspace(ligne.espace)) {
      purgees.push(ligne.espace);
    }
  }
  return purgees.sort((a, b) => IDS_ESPACES.indexOf(a) - IDS_ESPACES.indexOf(b));
}
