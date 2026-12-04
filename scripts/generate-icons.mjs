// Génère les icônes PNG de l'application (provisoires : un « K » vert sur fond sombre).
// Lancer avec : npm run icones   (utilise Chromium installé avec Playwright)
// Les PNG produits sont enregistrés dans le dépôt : ce script n'est utile que pour les refaire.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const dossier = join(racine, 'public', 'icons');
mkdirSync(dossier, { recursive: true });

const FOND = '#151820';
const VERT = '#C4F75B';

/** « K » dessiné avec des traits ; `echelle` réduit le dessin (zone sûre des icônes « maskable »). */
function svg(taille, { arrondi, echelle }) {
  const rayon = arrondi ? 96 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rayon}" fill="${FOND}"/>
  <g transform="translate(256 256) scale(${echelle}) translate(-256 -256)" fill="none" stroke="${VERT}" stroke-width="62" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 179 118 L 179 394"/>
    <path d="M 200 266 L 338 122"/>
    <path d="M 236 240 L 352 392"/>
  </g>
</svg>`;
}

const icones = [
  { fichier: 'icon-192.png', taille: 192, arrondi: true, echelle: 1 },
  { fichier: 'icon-512.png', taille: 512, arrondi: true, echelle: 1 },
  // Les icônes « maskable » sont recadrées par le système : le dessin reste dans les 70 % centraux.
  { fichier: 'icon-maskable-512.png', taille: 512, arrondi: false, echelle: 0.7 },
  // iPhone : fond plein sans transparence (iOS arrondit lui-même les coins).
  { fichier: 'apple-touch-icon.png', taille: 180, arrondi: false, echelle: 0.85 },
];

const navigateur = await chromium.launch();
try {
  for (const icone of icones) {
    const page = await navigateur.newPage({ viewport: { width: icone.taille, height: icone.taille } });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg(icone.taille, icone)}</body></html>`,
    );
    const png = await page.screenshot({ omitBackground: true, type: 'png' });
    writeFileSync(join(dossier, icone.fichier), png);
    await page.close();
    console.log(`Icône écrite : public/icons/${icone.fichier}`);
  }
} finally {
  await navigateur.close();
}
