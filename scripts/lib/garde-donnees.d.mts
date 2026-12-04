export const EXTENSIONS_INTERDITES: string[];
export const DOSSIERS_IMAGES_AUTORISES: string[];
export const EXTENSIONS_IMAGES_AUTORISEES: string[];
export const DOMAINES_EMAIL_AUTORISES: string[];
export function ibanValide(texte: string): boolean;
export function luhnValide(chiffres: string): boolean;
export function analyserChemin(chemin: string): string[];
export function analyserContenu(chemin: string, contenu: string): string[];
export function estFichierTexte(chemin: string): boolean;
