// Rappels de sauvegarde : quand faut-il inviter l'utilisateur à sauvegarder ?
// Logique pure (aucun accès à l'écran ni au stockage) pour être testée avec une horloge simulée.
// Les rappels n'apparaissent que DANS l'application : sans serveur, un navigateur ne peut pas notifier
// de façon fiable quand l'application est fermée.

import type { FrequenceRappel } from '../config/app-config';
import type { BaseKombien } from '../storage/db';
import type { IdEspace } from '../storage/spaces';

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;
/** Tolérance sur l'horloge : au-delà, une date « dans le futur » est jugée douteuse. */
const TOLERANCE_HORLOGE_MS = 5 * 60 * 1000;

export type TypeRappel =
  /** Espace de démonstration ou de test : aucun rappel. */
  | 'sans-objet'
  /** Rien à protéger pour l'instant et rien de sauvegardé. */
  | 'rien-a-sauvegarder'
  /** Les rappels sont désactivés par l'utilisateur. */
  | 'desactive'
  /** Date de l'appareil incohérente : on ne dit ni « à faire » ni « tout va bien ». */
  | 'horloge-douteuse'
  /** Le rappel est dû et n'a jamais été honoré : aucune sauvegarde. */
  | 'jamais'
  /** Le rappel est dû. */
  | 'du'
  /** Rappel reporté (« Me le rappeler demain »). */
  | 'reporte'
  /** Tout va bien. */
  | 'a-jour';

export interface EtatRappel {
  type: TypeRappel;
  /** Jours écoulés depuis la dernière sauvegarde, si elle existe et si la date est fiable. */
  jours: number | null;
  /** Date du prochain rappel (ISO), pour l'affichage. */
  prochainLe: string | null;
  /** Vrai si le rappel doit être mis en avant (carte « À faire », repère sur l'onglet). */
  du: boolean;
}

export interface EntreesRappel {
  espace: IdEspace;
  frequence: FrequenceRappel;
  /** Date ISO de la dernière sauvegarde de cet espace (action « Sauvegarder »), ou null. */
  derniereSauvegarde: string | null;
  /** L'espace contient-il quelque chose à protéger ? */
  contientDonnees: boolean;
  /** Date ISO jusqu'à laquelle le rappel est reporté, ou null. */
  reporteJusqua: string | null;
  maintenant: Date;
}

function etat(type: TypeRappel, jours: number | null = null, prochainLe: string | null = null): EtatRappel {
  return { type, jours, prochainLe, du: type === 'du' || type === 'jamais' };
}

export function calculerRappel(e: EntreesRappel): EtatRappel {
  if (e.espace !== 'reel') {
    return etat('sans-objet');
  }
  const maintenant = e.maintenant.getTime();
  let jours: number | null = null;
  let derniere: number | null = null;
  if (e.derniereSauvegarde !== null) {
    const date = Date.parse(e.derniereSauvegarde);
    if (Number.isNaN(date) || date - maintenant > TOLERANCE_HORLOGE_MS) {
      return etat('horloge-douteuse');
    }
    derniere = date;
    jours = Math.max(0, Math.floor((maintenant - date) / MS_PAR_JOUR));
  }
  if (e.reporteJusqua !== null) {
    const report = Date.parse(e.reporteJusqua);
    // Un report lointain (horloge déréglée) n'est pas cru : au plus un jour d'avance.
    if (!Number.isNaN(report) && report > maintenant && report - maintenant <= MS_PAR_JOUR + TOLERANCE_HORLOGE_MS) {
      return etat('reporte', jours, e.reporteJusqua);
    }
  }
  if (e.frequence === 0) {
    return etat('desactive', jours);
  }
  if (derniere === null) {
    return e.contientDonnees ? etat('jamais') : etat('rien-a-sauvegarder');
  }
  const prochain = new Date(derniere + e.frequence * MS_PAR_JOUR).toISOString();
  if (maintenant >= derniere + e.frequence * MS_PAR_JOUR) {
    return etat('du', jours, prochain);
  }
  return etat('a-jour', jours, prochain);
}

/** Vrai si au moins une table de l'espace contient une ligne. */
export async function espaceContientDonnees(base: BaseKombien): Promise<boolean> {
  for (const table of base.tables) {
    if ((await table.count()) > 0) {
      return true;
    }
  }
  return false;
}
