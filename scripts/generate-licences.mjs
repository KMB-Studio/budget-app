// Génère src/generated/licences.json : la liste des composants libres embarqués dans
// l'application, avec le texte de leur licence (affichée dans Réglages > Licences).
// À relancer quand une dépendance change (c'est automatique avant « npm run build »).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Paquets dont le code est réellement livré dans l'application.
 * Les outils de construction et de test ne sont pas livrés : ils n'apparaissent pas ici.
 * Un test automatique vérifie que tout paquet importé par le code de l'application figure dans cette liste.
 */
export const PAQUETS_EMBARQUES = [
  'dexie',
  'preact',
  'workbox-core',
  'workbox-precaching',
  'workbox-routing',
  'workbox-strategies',
];

const NOMS_FICHIERS_LICENCE = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'license', 'license.md', 'license.txt'];

function texteLicence(dossier) {
  for (const nom of NOMS_FICHIERS_LICENCE) {
    const chemin = join(dossier, nom);
    if (existsSync(chemin)) {
      return readFileSync(chemin, 'utf-8').replace(/\r\n/g, '\n').trim();
    }
  }
  return '';
}

function adresseDepot(paquet) {
  const depot = paquet.repository;
  const brut = typeof depot === 'string' ? depot : depot?.url;
  if (typeof brut === 'string') {
    return brut.replace(/^git\+/, '').replace(/^git:\/\//, 'https://').replace(/\.git$/, '');
  }
  return paquet.homepage ?? '';
}

export function genererLicences() {
  const paquets = PAQUETS_EMBARQUES.map((nom) => {
    const dossier = join(racine, 'node_modules', nom);
    const infos = JSON.parse(readFileSync(join(dossier, 'package.json'), 'utf-8'));
    const licence = typeof infos.license === 'string' ? infos.license : (infos.license?.type ?? 'Inconnue');
    return {
      nom,
      version: infos.version,
      licence,
      adresse: adresseDepot(infos),
      texte: texteLicence(dossier),
    };
  }).sort((a, b) => a.nom.localeCompare(b.nom));
  return { paquets };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sortie = join(racine, 'src', 'generated', 'licences.json');
  mkdirSync(dirname(sortie), { recursive: true });
  const contenu = JSON.stringify(genererLicences(), null, 2) + '\n';
  writeFileSync(sortie, contenu);
  console.log(`Licences écrites dans src/generated/licences.json (${PAQUETS_EMBARQUES.length} composants).`);
}
