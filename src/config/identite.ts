// Identité de l'application : nom, slogan et couleurs de marque.
// C'est le SEUL endroit où ces textes sont écrits (cahier des charges §14) : pour changer le nom ou le
// slogan, on modifie uniquement ce fichier. Il est lu par l'application, par la page d'accueil du site
// (index.html) et par le manifeste d'installation (vite.config.ts).
// Un test automatique (tests/unit/identite.test.ts) refuse tout nom ou slogan écrit ailleurs.
// Le nom est PROVISOIRE : sa disponibilité juridique n'est pas vérifiée (à faire avant toute commercialisation).

/** Nom provisoire de l'application. */
export const NOM_APPLICATION = 'KOMBIEN';

/** Slogan officiel (cahier des charges §14). */
export const SLOGAN = 'Ton argent. Enfin clair.';

/** Autre accroche possible (cahier des charges §14) : non affichée pour l'instant. */
export const ACCROCHE_ALTERNATIVE = 'Moins de calculs. Plus de vie.';

/** Nom complet, affiché dans l'onglet du navigateur et lors de l'installation. */
export const NOM_COMPLET = `${NOM_APPLICATION} — gestion de budget`;

/** Courte description, affichée par les moteurs de recherche et lors de l'installation. */
export const DESCRIPTION = 'Gérez votre budget simplement, sur votre appareil, sans compte et sans lien avec votre banque.';

/** Couleurs de fond du navigateur et de l'écran de démarrage (identiques à la palette de styles.css). */
export const COULEUR_FOND_SOMBRE = '#151820';
export const COULEUR_FOND_CLAIR = '#F5F7F9';
