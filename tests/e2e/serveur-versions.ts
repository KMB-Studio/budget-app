// Petit serveur de test qui sert le site construit (dossier dist) et peut « publier » une nouvelle version :
// le fichier du service worker change d'un coup, comme après une vraie mise en ligne.
// Il sert à tester le vrai cycle de mise à jour du navigateur.

import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import type { AddressInfo } from 'node:net';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export interface ServeurVersions {
  adresse: string;
  publierNouvelleVersion(): void;
  arreter(): Promise<void>;
}

export async function demarrerServeurVersions(racine: string): Promise<ServeurVersions> {
  let suffixe = '';
  const serveur: Server = createServer((requete, reponse) => {
    void (async () => {
      const chemin = decodeURIComponent(new URL(requete.url ?? '/', 'http://localhost').pathname);
      if (!chemin.startsWith('/budget-app/')) {
        reponse.writeHead(404).end();
        return;
      }
      let relatif = normalize(chemin.slice('/budget-app/'.length));
      if (relatif === '' || relatif === '.' || relatif.startsWith('..')) {
        relatif = 'index.html';
      }
      try {
        let contenu: Buffer = await readFile(join(racine, relatif));
        if (relatif === 'sw.js' && suffixe) {
          contenu = Buffer.concat([contenu, Buffer.from(suffixe)]);
        }
        reponse.writeHead(200, {
          'content-type': TYPES[extname(relatif)] ?? 'application/octet-stream',
          'cache-control': 'no-store',
        });
        reponse.end(contenu);
      } catch {
        reponse.writeHead(404).end();
      }
    })();
  });
  await new Promise<void>((resolve) => serveur.listen(0, '127.0.0.1', resolve));
  const { port } = serveur.address() as AddressInfo;
  return {
    adresse: `http://localhost:${port}/budget-app/`,
    publierNouvelleVersion: () => {
      suffixe = `\n// version suivante (simulation de test, ${Date.now()})\n`;
    },
    arreter: () => new Promise<void>((resolve) => serveur.close(() => resolve())),
  };
}
