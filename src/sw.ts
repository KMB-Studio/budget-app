/// <reference lib="webworker" />
// Service worker de KOMBIEN, écrit à la main avec les briques de Workbox.
// Rôle : garder l'application disponible sans connexion (précache) et ne
// changer de version qu'avec l'accord de l'utilisateur (mise à jour en deux temps).
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>;
};

// Liste des fichiers de l'application, injectée à la construction.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Toute navigation (ouverture, rechargement) retombe sur la page de l'application.
// L'application utilise des adresses à base de « # », donc aucune règle serveur n'est nécessaire.
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// Prise de contrôle immédiate à la première installation, pour fonctionner hors connexion tout de suite.
clientsClaim();

// Mise à jour en deux temps : la nouvelle version attend, et ne s'active
// que lorsque l'utilisateur appuie sur « Mettre à jour ».
self.addEventListener('message', (evenement) => {
  if (evenement.data && evenement.data.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});
