// Droits d'accès aux fonctionnalités (version Gratuite / version Premium).
//
// Décision D13 : en version 1, AUCUN paiement, AUCUN abonnement et AUCUN verrou n'existe.
// Toutes les fonctionnalités sont accessibles à tous. Ce fichier ne sert qu'à préparer
// l'architecture : plus tard, une fonctionnalité pourra être réservée au Premium en
// changeant son palier ici, sans réécrire les écrans.
// Rappel : GitHub Pages ne doit pas servir de caisse de paiement (conditions d'utilisation
// de GitHub). Un futur paiement devra passer par un service extérieur.

export type Palier = 'gratuit' | 'premium';

/** Liste des fonctionnalités connues. Ajouter une ligne ici à chaque nouvelle fonctionnalité. */
export const FONCTIONNALITES = {
  sauvegardeChiffree: 'gratuit',
  espacesDemoEtTest: 'gratuit',
  themesEtTailleTexte: 'gratuit',
} as const satisfies Record<string, Palier>;

export type Fonctionnalite = keyof typeof FONCTIONNALITES;

/** Palier de l'utilisateur. En version 1, personne n'est « premium » et personne n'est bloqué. */
export const PALIER_UTILISATEUR: Palier = 'gratuit';

/** Indique si l'utilisateur peut utiliser la fonctionnalité. En version 1 : toujours « oui ». */
export function estAutorise(fonctionnalite: Fonctionnalite, palier: Palier = PALIER_UTILISATEUR): boolean {
  const requis: Palier = FONCTIONNALITES[fonctionnalite];
  return requis === 'gratuit' || palier === 'premium';
}
