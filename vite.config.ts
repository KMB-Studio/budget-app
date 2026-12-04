import { readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, type Plugin } from 'vitest/config';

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
        name: 'KOMBIEN — gestion de budget',
        short_name: 'KOMBIEN',
        description: 'Gérez votre budget simplement, sur votre appareil, sans compte et sans lien avec votre banque.',
        lang: 'fr',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'any',
        background_color: '#151820',
        theme_color: '#151820',
        categories: ['finance', 'productivity'],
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
