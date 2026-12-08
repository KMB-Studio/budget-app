// Erreur levée par le moteur financier quand les faits reçus sont inutilisables
// (date inexistante, montant non entier, règle incohérente…). Le message est en français et dit quoi corriger.
// Le moteur ne « répare » jamais une donnée à la place de l'utilisateur : il refuse et explique.

export class ErreurMoteur extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurMoteur';
  }
}

/** Vérifie qu'un montant est un nombre entier de centimes sûr (jamais de décimale, jamais NaN). */
export function verifierCentimes(valeur: unknown, contexte: string): asserts valeur is number {
  if (typeof valeur !== 'number' || !Number.isSafeInteger(valeur)) {
    throw new ErreurMoteur(`${contexte} : le montant doit être un nombre entier de centimes.`);
  }
}
