/// <reference lib="webworker" />
// Service worker de KOMBIEN, écrit à la main avec les briques de Workbox.
// Rôle : garder l'application disponible sans connexion (précache) et ne
// changer de version qu'avec l'accord de l'utilisateur (mise à jour en deux temps).
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import {
  CACHE_PARTAGE,
  CHAMP_PARTAGE,
  CHEMIN_PARTAGE,
  clePartage,
  ENTETE_NOM,
  ENTETE_NOMBRE,
  ENTETE_RECU_A,
  PARAMETRE_PARTAGE,
  TAILLE_MAX_FICHIER,
  type EchecPartage,
} from './platform/partage-constantes';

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

// Réception d'un fichier par « Partager → application » (Android, lot B2, EXPÉRIMENTAL).
// Android envoie le fichier par une requête POST à l'adresse « partage-recu » : GitHub Pages ne sait pas la traiter,
// le service worker l'intercepte donc ICI, sans aucun réseau. Le fichier est posé dans un cache temporaire que la page lit puis
// VIDE aussitôt (et que chaque démarrage normal vide aussi). Rien n'est restauré par le service worker : la page applique
// le parcours habituel (aperçu, mot de passe, vérification, confirmation explicite).
function adresseApresPartage(etat: '1' | EchecPartage): string {
  const portee = self.registration.scope;
  return `${portee}?${PARAMETRE_PARTAGE}=${etat}#/sauvegarde/recuperer`;
}

async function recevoirPartage(requete: Request): Promise<Response> {
  try {
    const formulaire = await requete.formData();
    const fichiers = formulaire.getAll(CHAMP_PARTAGE).filter((valeur): valeur is File => typeof valeur !== 'string');
    const premier = fichiers[0];
    if (!premier || premier.size === 0) {
      return Response.redirect(adresseApresPartage('vide'), 303);
    }
    if (premier.size > TAILLE_MAX_FICHIER) {
      return Response.redirect(adresseApresPartage('trop-gros'), 303);
    }
    await caches.delete(CACHE_PARTAGE);
    const cache = await caches.open(CACHE_PARTAGE);
    await cache.put(
      clePartage(self.registration.scope),
      new Response(premier, {
        headers: {
          'content-type': 'application/octet-stream',
          [ENTETE_NOM]: encodeURIComponent(premier.name),
          [ENTETE_NOMBRE]: String(fichiers.length),
          [ENTETE_RECU_A]: String(Date.now()),
        },
      }),
    );
    return Response.redirect(adresseApresPartage('1'), 303);
  } catch {
    return Response.redirect(adresseApresPartage('erreur'), 303);
  }
}

self.addEventListener('fetch', (evenement) => {
  const requete = evenement.request;
  if (requete.method !== 'POST') {
    return;
  }
  const portee = new URL(self.registration.scope);
  if (new URL(requete.url).pathname === `${portee.pathname}${CHEMIN_PARTAGE}`) {
    evenement.respondWith(recevoirPartage(requete));
  }
});
