// Navigation par adresses à base de « # » (par exemple « #/sauvegarde »).
// Elle fonctionne sur GitHub Pages sans aucun réglage serveur, même après un rechargement.

import { useEffect, useState } from 'preact/hooks';

export type Route = 'accueil' | 'sauvegarde' | 'reglages' | 'licences';

const ROUTES: Record<string, Route> = {
  '': 'accueil',
  '/': 'accueil',
  '/sauvegarde': 'sauvegarde',
  '/reglages': 'reglages',
  '/licences': 'licences',
};

/** Les trois actions de la page Sauvegarde : « #/sauvegarde/sauvegarder », « #/sauvegarde/transferer », « #/sauvegarde/recuperer ». */
export type ModeSauvegarde = 'sauvegarder' | 'transferer' | 'recuperer';
const MODES: ModeSauvegarde[] = ['sauvegarder', 'transferer', 'recuperer'];

export function lireRoute(hash: string): Route {
  const chemin = hash.replace(/^#/, '');
  if (chemin.startsWith('/sauvegarde/')) {
    return 'sauvegarde';
  }
  return ROUTES[chemin] ?? 'accueil';
}

export function lireModeSauvegarde(hash: string): ModeSauvegarde | null {
  const chemin = hash.replace(/^#\/sauvegarde\//, '');
  return hash.startsWith('#/sauvegarde/') ? (MODES.find((m) => m === chemin) ?? null) : null;
}

export function adresseSauvegarde(mode: ModeSauvegarde | null): string {
  return mode === null ? '#/sauvegarde' : `#/sauvegarde/${mode}`;
}

/** Action choisie sur la page Sauvegarde (null = les trois cartes). Suit le bouton « Retour » du navigateur. */
export function useModeSauvegarde(): ModeSauvegarde | null {
  const [mode, setMode] = useState<ModeSauvegarde | null>(() => lireModeSauvegarde(window.location.hash));
  useEffect(() => {
    const surChangement = (): void => setMode(lireModeSauvegarde(window.location.hash));
    window.addEventListener('hashchange', surChangement);
    return () => window.removeEventListener('hashchange', surChangement);
  }, []);
  return mode;
}

export function adresseRoute(route: Route): string {
  return route === 'accueil' ? '#/' : `#/${route}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => lireRoute(window.location.hash));
  useEffect(() => {
    const surChangement = (): void => {
      setRoute(lireRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', surChangement);
    return () => window.removeEventListener('hashchange', surChangement);
  }, []);
  return route;
}
