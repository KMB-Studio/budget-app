import { expect, test } from '@playwright/test';
import { ouvrirAccueil } from './utilitaires';

const AGENT_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

test.describe('invitation à installer l\'application', () => {
  test.describe('sur iPhone (Safari, non installée)', () => {
    test.use({ userAgent: AGENT_IPHONE });

    test('montre les instructions pour l\'écran d\'accueil, puis les masque après « Plus tard »', async ({ page }) => {
      await ouvrirAccueil(page);
      await expect(page.getByRole('heading', { name: 'Pour installer KOMBIEN sur iPhone ou iPad' })).toBeVisible();
      await expect(page.getByText('Touchez « Sur l\'écran d\'accueil ».', { exact: false })).toBeVisible();
      await expect(page.getByText('Safari peut effacer les données d\'un site peu utilisé', { exact: false })).toBeVisible();

      await page.getByRole('button', { name: 'Plus tard' }).click();
      await expect(page.getByRole('heading', { name: 'Pour installer KOMBIEN sur iPhone ou iPad' })).toHaveCount(0);
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Pour installer KOMBIEN sur iPhone ou iPad' })).toHaveCount(0);

      // Réglages > À propos permet de revoir les instructions à tout moment (plus de carte sur l'accueil).
      await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Réglages' }).click();
      await page.getByRole('button', { name: 'Voir comment installer' }).click();
      await expect(page.getByRole('heading', { name: 'Pour installer KOMBIEN sur iPhone ou iPad' })).toBeVisible();
    });
  });

  test('propose le bouton d\'installation quand le navigateur le permet (Android, ordinateur)', async ({ page }) => {
    await ouvrirAccueil(page);
    await expect(page.getByRole('button', { name: 'Installer l\'application' })).toHaveCount(0);

    await page.evaluate(() => {
      const evenement = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: string }>;
      };
      (window as unknown as { __installationDemandee: boolean }).__installationDemandee = false;
      evenement.prompt = async () => {
        (window as unknown as { __installationDemandee: boolean }).__installationDemandee = true;
      };
      evenement.userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(evenement);
    });

    const bouton = page.getByRole('button', { name: 'Installer l\'application' });
    await expect(bouton).toBeVisible();
    await bouton.click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __installationDemandee: boolean }).__installationDemandee)).toBe(true);
    // Refus : l'invitation disparaît (elle ne sera reproposée que dans 30 jours).
    await expect(page.getByRole('button', { name: 'Installer l\'application' })).toHaveCount(0);
  });
});
