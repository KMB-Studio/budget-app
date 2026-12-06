import { readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, type Plugin } from 'vitest/config';
import {
  COULEUR_FOND_CLAIR,
  COULEUR_FOND_SOMBRE,
  DESCRIPTION,
  NOM_APPLICATION,
  NOM_COMPLET,
} from './src/config/identite.ts';

const paquet = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
  version: string;
};

// Le site est publié sur https://kmb-studio.github.io/budget-app/
// ATTENTION : changer le nom de l'organisation ou du dépôt change l'adresse du site
// et fait perdre aux appareils leurs données locales (voir docs/decisions.md).
const BASE = process.env.KOMBIEN_BASE ?? '/budget-app/';

// Politique de sécurité du contenu : le site ne charge que ses propres fichiers (aucune ressource extérieure,
// aucun script « en ligne »). GitHub Pages ne permet pas d'ajouter des en-têtes HTTP : on la place dans la page.
// Elle n'est ajoutée qu'à la version construite (le serveur de développement a besoin de scripts en ligne).
const POLITIQUE_SECURITE = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// Remplace les repères « %NOM_APPLICATION% »… de index.html par les valeurs de src/config/identite.ts.
const identite: Plugin = {
  name: 'kombien-identite',
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      return html
        .replaceAll('%NOM_COMPLET%', NOM_COMPLET)
        .replaceAll('%NOM_APPLICATION%', NOM_APPLICATION)
        .replaceAll('%DESCRIPTION%', DESCRIPTION)
        .replaceAll('%COULEUR_FOND_CLAIR%', COULEUR_FOND_CLAIR)
        .replaceAll('%COULEUR_FOND_SOMBRE%', COULEUR_FOND_SOMBRE);
    },
  },
};

const politiqueSecurite: Plugin = {
  name: 'kombien-politique-securite',
  apply: 'build',
  transformIndexHtml(html) {
    return html.replace(
      '<meta charset="UTF-8" />',
      `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${POLITIQUE_SECURITE}" />`,
    );
  },
};

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(paquet.version),
    __APP_BASE__: JSON.stringify(BASE),
  },
  plugins: [
    preact(),
    identite,
    politiqueSecurite,
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
      },
      manifest: {
        id: BASE,
        name: NOM_COMPLET,
        short_name: NOM_APPLICATION,
        description: DESCRIPTION,
        lang: 'fr',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'any',
        background_color: COULEUR_FOND_SOMBRE,
        theme_color: COULEUR_FOND_SOMBRE,
        categories: ['finance', 'productivity'],
        // Permet à Chrome / Edge récents de dire « installée » depuis un onglet (navigator.getInstalledRelatedApps).
        // N'oblige jamais à passer par une application externe (pas de prefer_related_applications).
        related_applications: [{ platform: 'webapp', url: `${BASE}manifest.webmanifest`, id: BASE }],
        // Ordinateur (Chrome et Edge, application installée) : double-clic sur un fichier « .kombien » → KOMBIEN s'ouvre sur « Récupérer mes données ».
        // Ignoré par Android et iPhone. Le fichier n'est JAMAIS restauré automatiquement (voir src/platform/fichier-recu.ts).
        file_handlers: [{ action: BASE, accept: { 'application/octet-stream': ['.kombien'] } }],
        // Android (Chrome, application installée) : « Partager → KOMBIEN » depuis WhatsApp, Fichiers, etc. (lot B2, EXPÉRIMENTAL).
        // GitHub Pages ne sait pas recevoir un POST : c'est le service worker (src/sw.ts) qui intercepte « partage-recu ».
        // Le fichier n'est JAMAIS restauré automatiquement (voir src/platform/fichier-recu.ts).
        share_target: {
          action: `${BASE}partage-recu`,
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'fichier', accept: ['.kombien', 'application/octet-stream'] }] },
        },
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/unit/setup.ts'],
  },
});
