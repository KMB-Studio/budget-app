// Réglages généraux de l'application.
// Le nom et le slogan sont dans identite.ts (un seul endroit pour les changer).

export { NOM_APPLICATION, SLOGAN } from './identite';
export const VERSION_APPLICATION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0-test';

/** Chemin de base du site publié (« /budget-app/ »). */
export const CHEMIN_BASE: string = typeof __APP_BASE__ === 'string' ? __APP_BASE__ : '/';

/** Adresse publique du dépôt de code (lecture seule pour le public). */
export const ADRESSE_DEPOT = 'https://github.com/KMB-Studio/budget-app';

/** Mention de droits d'auteur, affichée dans la page « Licences ». */
export const MENTION_DROITS = '© KMB-Studio. Tous droits réservés.';

/** Délai (en millisecondes) entre deux vérifications automatiques de mise à jour quand l'application reste ouverte. */
export const DELAI_VERIFICATION_MISE_A_JOUR = 60 * 60 * 1000;

/** Nombre de jours avant de reproposer l'installation sur l'écran d'accueil après un refus. */
export const JOURS_AVANT_NOUVELLE_PROPOSITION_INSTALLATION = 30;

/** Fréquences de rappel de sauvegarde proposées (en jours) ; 0 = pas de rappel. */
export const FREQUENCES_RAPPEL = [7, 15, 30, 0] as const;
export type FrequenceRappel = (typeof FREQUENCES_RAPPEL)[number];

/** Fréquence de rappel par défaut : tous les 15 jours. */
export const FREQUENCE_RAPPEL_PAR_DEFAUT: FrequenceRappel = 15;

/**
 * Nombre de jours après lesquels une copie de sécurité TEMPORAIRE (interne à l'application) est supprimée.
 * Valeur provisoire. Elle ne concerne JAMAIS les sauvegardes que l'utilisateur a enregistrées lui-même.
 */
export const JOURS_CONSERVATION_COPIES_TEMPORAIRES = 30;
