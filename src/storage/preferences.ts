// Préférences de l'appareil : espace actif, thème, taille du texte, dates de sauvegarde…
// Elles sont stockées dans la base « meta », séparée des données de budget.

import { ouvrirMeta, ESPACE_PAR_DEFAUT, estIdEspace, type IdEspace } from './spaces';

export type Theme = 'systeme' | 'clair' | 'sombre';
export type TailleTexte = 'normale' | 'grande' | 'tres-grande';

export const THEMES: Theme[] = ['systeme', 'clair', 'sombre'];
export const TAILLES_TEXTE: TailleTexte[] = ['normale', 'grande', 'tres-grande'];

const CLES = {
  espaceActif: 'espaceActif',
  theme: 'theme',
  tailleTexte: 'tailleTexte',
  installationRefuseeLe: 'installationRefuseeLe',
  derniereSauvegarde: (espace: IdEspace) => `derniereSauvegarde:${espace}`,
} as const;

async function lire(cle: string): Promise<unknown> {
  const ligne = await ouvrirMeta().preferences.get(cle);
  return ligne?.valeur;
}

async function ecrire(cle: string, valeur: unknown): Promise<void> {
  await ouvrirMeta().preferences.put({ cle, valeur });
}

export async function lireEspaceActif(): Promise<IdEspace> {
  const valeur = await lire(CLES.espaceActif);
  return estIdEspace(valeur) ? valeur : ESPACE_PAR_DEFAUT;
}

export async function ecrireEspaceActif(espace: IdEspace): Promise<void> {
  await ecrire(CLES.espaceActif, espace);
}

export async function lireTheme(): Promise<Theme> {
  const valeur = await lire(CLES.theme);
  return THEMES.includes(valeur as Theme) ? (valeur as Theme) : 'systeme';
}

export async function ecrireTheme(theme: Theme): Promise<void> {
  await ecrire(CLES.theme, theme);
}

export async function lireTailleTexte(): Promise<TailleTexte> {
  const valeur = await lire(CLES.tailleTexte);
  return TAILLES_TEXTE.includes(valeur as TailleTexte) ? (valeur as TailleTexte) : 'normale';
}

export async function ecrireTailleTexte(taille: TailleTexte): Promise<void> {
  await ecrire(CLES.tailleTexte, taille);
}

/** Date (ISO) du dernier refus de l'invitation à installer l'application, ou null. */
export async function lireInstallationRefuseeLe(): Promise<string | null> {
  const valeur = await lire(CLES.installationRefuseeLe);
  return typeof valeur === 'string' ? valeur : null;
}

export async function ecrireInstallationRefuseeLe(dateIso: string | null): Promise<void> {
  if (dateIso === null) {
    await ouvrirMeta().preferences.delete(CLES.installationRefuseeLe);
  } else {
    await ecrire(CLES.installationRefuseeLe, dateIso);
  }
}

/** Date (ISO) de la dernière sauvegarde réussie d'un espace sur cet appareil, ou null. */
export async function lireDerniereSauvegarde(espace: IdEspace): Promise<string | null> {
  const valeur = await lire(CLES.derniereSauvegarde(espace));
  return typeof valeur === 'string' ? valeur : null;
}

export async function ecrireDerniereSauvegarde(espace: IdEspace, dateIso: string): Promise<void> {
  await ecrire(CLES.derniereSauvegarde(espace), dateIso);
}
