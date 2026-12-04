// Conventions communes à toutes les futures tables de données (décidées à l'étape 1,
// utilisées à partir de l'étape 2) :
//  - identifiants stables (UUID) : jamais de numéro qui change ;
//  - suppression « douce » : on marque supprimeLe, on n'efface pas tout de suite (corbeille, annulation) ;
//  - revision : numéro qui augmente à chaque modification (prépare la synchronisation entre appareils) ;
//  - montants en centimes entiers, dates du calendrier local au format AAAA-MM-JJ.

/** Champs communs à tous les enregistrements métier. */
export interface EnregistrementBase {
  id: string;
  creeLe: string;
  modifieLe: string;
  /** Renseigné quand l'élément est dans la corbeille. */
  supprimeLe: string | null;
  revision: number;
}

/** Crée un identifiant unique et stable. */
export function nouvelId(): string {
  return globalThis.crypto.randomUUID();
}

/** Crée les champs communs d'un nouvel enregistrement. */
export function nouvelEnregistrementBase(maintenant: Date = new Date()): EnregistrementBase {
  const iso = maintenant.toISOString();
  return { id: nouvelId(), creeLe: iso, modifieLe: iso, supprimeLe: null, revision: 1 };
}
