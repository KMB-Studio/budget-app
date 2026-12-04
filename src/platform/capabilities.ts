// Détection de l'appareil et du navigateur : installation, stockage durable, partage de fichier.
// Aucune donnée n'est envoyée nulle part : tout est lu localement.

export type Plateforme = 'ios' | 'android' | 'ordinateur';

/** Reconnaît iPhone, iPad (y compris iPadOS qui se fait passer pour un Mac) et iPod. */
export function detecterPlateforme(
  agent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  pointsTactiles: number = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints,
): Plateforme {
  if (/iPhone|iPad|iPod/i.test(agent)) {
    return 'ios';
  }
  if (/Macintosh/i.test(agent) && pointsTactiles > 1) {
    return 'ios';
  }
  if (/Android/i.test(agent)) {
    return 'android';
  }
  return 'ordinateur';
}

/** Vrai si l'application tourne comme une application installée (écran d'accueil), pas dans un onglet. */
export function estInstallee(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches
  );
}

export interface EtatStockage {
  /** « true » si le navigateur promet de ne pas effacer les données, « false » sinon, null si on ne peut pas le savoir. */
  durable: boolean | null;
  octetsUtilises: number | null;
  octetsDisponibles: number | null;
  apiDisponible: boolean;
}

export async function lireEtatStockage(): Promise<EtatStockage> {
  const stockage = typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (!stockage) {
    return { durable: null, octetsUtilises: null, octetsDisponibles: null, apiDisponible: false };
  }
  let durable: boolean | null = null;
  let utilises: number | null = null;
  let quota: number | null = null;
  try {
    if (typeof stockage.persisted === 'function') {
      durable = await stockage.persisted();
    }
  } catch {
    durable = null;
  }
  try {
    if (typeof stockage.estimate === 'function') {
      const estimation = await stockage.estimate();
      utilises = estimation.usage ?? null;
      quota = estimation.quota ?? null;
    }
  } catch {
    utilises = null;
    quota = null;
  }
  return { durable, octetsUtilises: utilises, octetsDisponibles: quota, apiDisponible: true };
}

/** Demande au navigateur de protéger les données contre l'effacement automatique. */
export async function demanderStockageDurable(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
  } catch {
    return false;
  }
  return false;
}

/** Vrai si le navigateur peut ouvrir la feuille de partage avec un fichier (pratique sur téléphone). */
export function peutPartagerUnFichier(fichier: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof navigator.share !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files: [fichier] });
  } catch {
    return false;
  }
}

/** Texte lisible d'une taille en octets (« 12,3 Mo »). */
export function formaterTaille(octets: number): string {
  const unites = ['octets', 'Ko', 'Mo', 'Go'];
  let valeur = octets;
  let rang = 0;
  while (valeur >= 1024 && rang < unites.length - 1) {
    valeur /= 1024;
    rang += 1;
  }
  const arrondi = rang === 0 ? String(Math.round(valeur)) : valeur.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return `${arrondi} ${unites[rang]}`;
}
