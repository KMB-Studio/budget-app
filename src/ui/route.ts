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

export function lireRoute(hash: string): Route {
  const chemin = hash.replace(/^#/, '');
  return ROUTES[chemin] ?? 'accueil';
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
