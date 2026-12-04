import { defineConfig, devices } from '@playwright/test';

// Les tests de bout en bout ouvrent l'application construite dans un vrai navigateur (Chromium),
// sur un ordinateur et sur un petit écran de téléphone.
// Limite connue : on ne peut pas tester ici un vrai iPhone (Safari) ni un vrai Android :
// ces essais sont dans docs/etape-1-recette.md, à faire par le propriétaire.

const ADRESSE = 'http://localhost:4173/budget-app/';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: ADRESSE,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'off',
  },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
    { name: 'telephone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: ADRESSE,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
