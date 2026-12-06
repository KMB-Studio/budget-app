// Informations de dépannage : un petit journal et un résumé de ce que l'appareil sait faire.
// Règles : AUCUNE donnée personnelle (ni contenu, ni mot de passe, ni nom saisi), RIEN n'est envoyé nulle part.
// Le journal est gardé dans la session du navigateur (il disparaît à la fermeture) ; c'est l'utilisateur
// qui décide de copier le texte pour le montrer à quelqu'un.

import { VERSION_APPLICATION } from '../config/app-config';
import { lireDernierPartage } from '../storage/preferences';
import { detecterPlateforme, estInstallee } from './capabilities';

const CLE_JOURNAL = 'kombien:journal';
const CLE_SELECTEUR = 'kombien:selecteur-ouvert-a';
const TAILLE_MAX_JOURNAL = 40;
/** Au-delà de ce délai après l'ouverture du sélecteur, un redémarrage n'est plus attribué au sélecteur. */
const DELAI_REDEMARRAGE_SELECTEUR_MS = 2 * 60 * 1000;

function stockage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

function heure(date: Date): string {
  const deux = (n: number): string => String(n).padStart(2, '0');
  return `${deux(date.getHours())}:${deux(date.getMinutes())}:${deux(date.getSeconds())}`;
}

/** Ajoute une ligne au journal (ex. « enregistrement : chemin choisi = téléchargement »). */
export function noter(evenement: string, maintenant: Date = new Date()): void {
  const s = stockage();
  if (!s) {
    return;
  }
  try {
    const actuel = lireJournal();
    actuel.push(`${heure(maintenant)}  ${evenement}`);
    s.setItem(CLE_JOURNAL, JSON.stringify(actuel.slice(-TAILLE_MAX_JOURNAL)));
  } catch {
    // Le journal est facultatif : on ne gêne jamais l'utilisateur.
  }
}

export function lireJournal(): string[] {
  const s = stockage();
  if (!s) {
    return [];
  }
  try {
    const brut: unknown = JSON.parse(s.getItem(CLE_JOURNAL) ?? '[]');
    return Array.isArray(brut) ? brut.filter((l): l is string => typeof l === 'string') : [];
  } catch {
    return [];
  }
}

export function viderJournal(): void {
  stockage()?.removeItem(CLE_JOURNAL);
}

/** Mesure une durée : appeler `demarrer()`, puis la fonction retournée donne les millisecondes écoulées. */
export function chronometre(): () => number {
  const debut = typeof performance === 'undefined' ? Date.now() : performance.now();
  return () => Math.round((typeof performance === 'undefined' ? Date.now() : performance.now()) - debut);
}

/** À appeler quand l'utilisateur ouvre le sélecteur de fichiers du système. */
export function noterOuvertureSelecteur(maintenant: number = Date.now()): void {
  try {
    stockage()?.setItem(CLE_SELECTEUR, String(maintenant));
  } catch {
    // facultatif
  }
  noter('sélecteur de fichiers ouvert');
}

/** À appeler quand un fichier a été choisi (ou que le choix est terminé). */
export function noterFinSelecteur(): void {
  stockage()?.removeItem(CLE_SELECTEUR);
}

/**
 * Au démarrage : l'application a-t-elle été relancée PENDANT le choix d'un fichier ?
 * (Android peut fermer une application en arrière-plan quand la mémoire manque.)
 */
export function redemarreePendantSelecteur(maintenant: number = Date.now()): boolean {
  const s = stockage();
  if (!s) {
    return false;
  }
  const valeur = Number(s.getItem(CLE_SELECTEUR));
  s.removeItem(CLE_SELECTEUR);
  return Number.isFinite(valeur) && valeur > 0 && maintenant - valeur >= 0 && maintenant - valeur <= DELAI_REDEMARRAGE_SELECTEUR_MS;
}

function dateHeureLocale(date: Date): string {
  const deux = (n: number): string => String(n).padStart(2, '0');
  return `${deux(date.getDate())}/${deux(date.getMonth() + 1)}/${date.getFullYear()} ${deux(date.getHours())}:${deux(date.getMinutes())}`;
}

function oui(valeur: boolean): string {
  return valeur ? 'oui' : 'non';
}

export interface DonneesRapport {
  pretHorsConnexion: boolean;
  installee: boolean;
}

/** Rapport lisible, sans donnée personnelle. */
export async function construireRapport(donnees: DonneesRapport): Promise<string> {
  const lignes: string[] = [];
  lignes.push(`Version de l'application : ${VERSION_APPLICATION}`);
  lignes.push(`Appareil : ${detecterPlateforme()} · ${typeof navigator === 'undefined' ? '?' : navigator.userAgent}`);
  lignes.push(`Ouverte comme application installée : ${oui(estInstallee())}`);
  lignes.push(`Application considérée comme installée : ${oui(donnees.installee)}`);
  lignes.push(`Prête sans connexion : ${oui(donnees.pretHorsConnexion)} · réseau annoncé : ${typeof navigator !== 'undefined' && navigator.onLine ? 'oui' : 'non'}`);

  const nav = typeof navigator === 'undefined' ? undefined : navigator;
  const essai = new File(['x'], 'essai.kombien', { type: 'application/octet-stream' });
  let partage = 'indisponible';
  if (nav && typeof nav.canShare === 'function' && typeof nav.share === 'function') {
    try {
      partage = nav.canShare({ files: [essai] })
        ? 'annoncée possible pour un fichier .kombien (ce n\'est pas une garantie : Chrome peut refuser ensuite)'
        : 'refusée pour un fichier .kombien';
    } catch {
      partage = 'erreur lors du test';
    }
  }
  lignes.push(`Feuille de partage : ${partage}`);
  let dernier = 'aucun essai enregistré';
  try {
    const p = await lireDernierPartage();
    if (p) {
      const issue = p.resultat === 'reussi' ? 'réussi' : p.resultat === 'annule' ? 'annulé' : `refusé${p.erreur ? ` (${p.erreur})` : ''}`;
      dernier = `${dateHeureLocale(new Date(p.date))} · ${p.nature === 'essai-texte' ? 'essai avec un fichier texte' : 'fichier de sauvegarde'} · ${issue} · ${p.dureeMs} ms`;
    }
  } catch {
    dernier = 'illisible';
  }
  lignes.push(`Dernier partage réel : ${dernier}`);
  lignes.push(`Fenêtre « Enregistrer sous » : ${typeof window !== 'undefined' && typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function' ? 'disponible' : 'non disponible'}`);
  // « launchQueue » existe aussi dans Chrome pour Android, qui ne sait pourtant PAS ouvrir un fichier par double-clic :
  // on ne l'annonce donc que sur ordinateur.
  const ouvertureDirecte = typeof window !== 'undefined' && 'launchQueue' in window && detecterPlateforme() === 'ordinateur';
  lignes.push(
    `Ouverture d'un fichier par double-clic : ${ouvertureDirecte ? 'possible avec ce navigateur (si l\'application est installée)' : 'non prise en charge sur cet appareil'}`,
  );
  lignes.push(
    `Réception par « Partager » : ${detecterPlateforme() === 'android' ? 'prévue sur Android (essai en cours : application installée et à jour requise, à confirmer par un essai réel)' : 'non prévue sur cet appareil'}`,
  );
  let installees = 'non disponible';
  if (nav && typeof (nav as Navigator & { getInstalledRelatedApps?: unknown }).getInstalledRelatedApps === 'function') {
    try {
      const apps = await (nav as Navigator & { getInstalledRelatedApps: () => Promise<unknown[]> }).getInstalledRelatedApps();
      installees = `${apps.length} application(s) trouvée(s)`;
    } catch {
      installees = 'erreur lors du test';
    }
  }
  lignes.push(`Détection de l'installation depuis un onglet : ${installees}`);
  lignes.push('');
  lignes.push('Dernières actions (heure locale) :');
  const journal = lireJournal();
  lignes.push(...(journal.length > 0 ? journal : ['(aucune)']));
  return lignes.join('\n');
}
