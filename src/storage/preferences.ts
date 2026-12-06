// Préférences de l'appareil : espace actif, thème, taille du texte, dates de sauvegarde…
// Elles sont stockées dans la base « meta », séparée des données de budget.

import { FREQUENCES_RAPPEL, FREQUENCE_RAPPEL_PAR_DEFAUT, type FrequenceRappel } from '../config/app-config';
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
  // Les clés propres à un espace se terminent par « :<espace> » : elles sont effacées avec lui.
  dernierFichier: (espace: IdEspace) => `dernierFichier:${espace}`,
  rappelReporteJusqua: (espace: IdEspace) => `rappelReporteJusqua:${espace}`,
  rappelFrequenceJours: 'rappelFrequenceJours',
  applicationInstalleeVue: 'applicationInstalleeVue',
  dernierPartage: 'dernierPartage',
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

/** Renseignements sur le dernier fichier de sauvegarde (nom et manière de le ranger). Aucune donnée personnelle. */
export interface DernierFichier {
  nom: string;
  moyen: 'fenetre' | 'partage' | 'telechargement';
}

export async function lireDernierFichier(espace: IdEspace): Promise<DernierFichier | null> {
  const valeur = await lire(CLES.dernierFichier(espace));
  if (valeur === null || typeof valeur !== 'object') {
    return null;
  }
  const { nom, moyen } = valeur as Record<string, unknown>;
  if (typeof nom !== 'string' || (moyen !== 'fenetre' && moyen !== 'partage' && moyen !== 'telechargement')) {
    return null;
  }
  return { nom, moyen };
}

export async function ecrireDernierFichier(espace: IdEspace, fichier: DernierFichier): Promise<void> {
  await ecrire(CLES.dernierFichier(espace), { nom: fichier.nom, moyen: fichier.moyen });
}

/**
 * Résultat du dernier partage RÉEL tenté par le navigateur (feuille de partage). Sert uniquement aux informations de dépannage.
 * Aucune donnée personnelle : ni nom de fichier, ni contenu, ni application choisie.
 */
export interface DernierPartage {
  /** Date (ISO) de l'essai. */
  date: string;
  /** « sauvegarde » : un vrai fichier de sauvegarde (iPhone) ; « essai-texte » : l'essai technique des informations de dépannage. */
  nature: 'sauvegarde' | 'essai-texte';
  resultat: 'reussi' | 'annule' | 'refuse';
  /** Nom de l'erreur du navigateur (par exemple NotAllowedError), si le partage a été refusé. */
  erreur: string | null;
  dureeMs: number;
}

export async function lireDernierPartage(): Promise<DernierPartage | null> {
  const valeur = await lire(CLES.dernierPartage);
  if (valeur === null || typeof valeur !== 'object') {
    return null;
  }
  const { date, nature, resultat, erreur, dureeMs } = valeur as Record<string, unknown>;
  if (
    typeof date !== 'string' ||
    (nature !== 'sauvegarde' && nature !== 'essai-texte') ||
    (resultat !== 'reussi' && resultat !== 'annule' && resultat !== 'refuse') ||
    typeof dureeMs !== 'number'
  ) {
    return null;
  }
  return { date, nature, resultat, erreur: typeof erreur === 'string' ? erreur : null, dureeMs };
}

export async function ecrireDernierPartage(partage: DernierPartage): Promise<void> {
  await ecrire(CLES.dernierPartage, {
    date: partage.date,
    nature: partage.nature,
    resultat: partage.resultat,
    erreur: partage.erreur,
    dureeMs: partage.dureeMs,
  });
}

/** Fréquence des rappels de sauvegarde (réglage de l'appareil) : 7, 15 ou 30 jours, 0 = pas de rappel. 15 par défaut. */
export async function lireFrequenceRappel(): Promise<FrequenceRappel> {
  const valeur = await lire(CLES.rappelFrequenceJours);
  return (FREQUENCES_RAPPEL as readonly unknown[]).includes(valeur) ? (valeur as FrequenceRappel) : FREQUENCE_RAPPEL_PAR_DEFAUT;
}

export async function ecrireFrequenceRappel(frequence: FrequenceRappel): Promise<void> {
  await ecrire(CLES.rappelFrequenceJours, frequence);
}

/** Date (ISO) jusqu'à laquelle le rappel est reporté (« Me le rappeler demain »), ou null. */
export async function lireRappelReporteJusqua(espace: IdEspace): Promise<string | null> {
  const valeur = await lire(CLES.rappelReporteJusqua(espace));
  return typeof valeur === 'string' ? valeur : null;
}

export async function ecrireRappelReporteJusqua(espace: IdEspace, dateIso: string | null): Promise<void> {
  if (dateIso === null) {
    await ouvrirMeta().preferences.delete(CLES.rappelReporteJusqua(espace));
  } else {
    await ecrire(CLES.rappelReporteJusqua(espace), dateIso);
  }
}

/** Mémoire locale : l'application a déjà été ouverte comme application installée sur cet appareil. */
export async function lireApplicationInstalleeVue(): Promise<boolean> {
  return (await lire(CLES.applicationInstalleeVue)) === true;
}

export async function ecrireApplicationInstalleeVue(vue: boolean): Promise<void> {
  if (vue) {
    await ecrire(CLES.applicationInstalleeVue, true);
  } else {
    await ouvrirMeta().preferences.delete(CLES.applicationInstalleeVue);
  }
}
