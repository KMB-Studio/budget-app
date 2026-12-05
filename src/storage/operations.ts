// Suivi des opérations « sensibles » en cours (restauration, mise à jour des données, effacement).
// Tant qu'une de ces opérations est en cours, le nettoyage automatique des copies de sécurité temporaires
// ne supprime rien : une copie ne doit jamais disparaître pendant l'opération qu'elle protège.

let enCours = 0;

/** Exécute un travail en le déclarant « en cours » (même s'il échoue). */
export async function avecOperationProtegee<T>(travail: () => Promise<T>): Promise<T> {
  enCours += 1;
  try {
    return await travail();
  } finally {
    enCours -= 1;
  }
}

/** Vrai quand au moins une opération sensible est en cours dans cette fenêtre. */
export function operationEnCours(): boolean {
  return enCours > 0;
}
