import { expect, test } from '@playwright/test';
import { allerA, choisirEspace, nommerEspace, ouvrirAccueil } from './utilitaires';

test.describe('espaces de données', () => {
  test('la démonstration est clairement signalée et ne touche pas au budget réel', async ({ page }) => {
    await ouvrirAccueil(page);
    await expect(page.getByTestId('bandeau-espace')).toHaveCount(0);
    await nommerEspace(page, 'Budget Exemple');

    await choisirEspace(page, 'Démonstration');
    await expect(page.getByTestId('bandeau-espace')).toContainText('ESPACE DE DÉMONSTRATION');
    await expect(page.getByTestId('bandeau-espace')).toContainText('aucun effet sur votre vrai budget');
    await expect(page.getByTestId('nom-espace')).toHaveText('Démonstration');

    // Le bandeau reste affiché sur toutes les pages, et après un rechargement.
    await allerA(page, 'Sauvegarde');
    await expect(page.getByTestId('bandeau-espace')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('bandeau-espace')).toContainText('ESPACE DE DÉMONSTRATION');

    await page.getByRole('button', { name: 'Revenir à mon budget' }).click();
    await expect(page.getByTestId('bandeau-espace')).toHaveCount(0);
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget Exemple');
  });

  test('l\'espace de test a son propre bandeau', async ({ page }) => {
    await ouvrirAccueil(page);
    await choisirEspace(page, 'Test');
    await expect(page.getByTestId('bandeau-espace')).toContainText('ESPACE DE TEST');
  });

  test('on peut effacer la démonstration d\'un clic confirmé ; le budget réel n\'a pas ce bouton rapide', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Réglages');
    // « Mon budget » ne s'efface que par la suppression volontaire, plus protégée (voir etape-1-1.spec.ts).
    await expect(page.getByRole('button', { name: 'Effacer les données de « Mon budget »', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Effacer les données de « Mon budget »…' })).toBeVisible();

    await choisirEspace(page, 'Démonstration');
    await nommerEspace(page, 'Ma démo à effacer');
    await page.getByRole('button', { name: 'Effacer les données de « Démonstration »' }).click();
    await expect(page.getByText(/Effacer toutes les données de l'espace « Ma démo à effacer »/)).toBeVisible();
    await page.getByRole('button', { name: 'Non, garder' }).click();
    await expect(page.getByTestId('nom-espace')).toHaveText('Ma démo à effacer');

    await page.getByRole('button', { name: 'Effacer les données de « Démonstration »' }).click();
    await page.getByRole('button', { name: 'Oui, tout effacer' }).click();
    await expect(page.getByText('Les données de cet espace sont effacées.')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Démonstration');
  });
});

test.describe('apparence', () => {
  test('le thème et la taille du texte sont mémorisés', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Réglages');

    await page.getByRole('radio', { name: 'Sombre' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(21, 24, 32)');

    await page.getByRole('radio', { name: 'Clair' }).check();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(245, 247, 249)');

    await page.getByRole('radio', { name: 'Très grande' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-taille', 'tres-grande');
    const avant = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));

    await page.getByRole('radio', { name: 'Sombre' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre');
    // Laisse le temps à l'enregistrement de se terminer avant de recharger.
    await page.waitForFunction(
      () =>
        new Promise<boolean>((resolve) => {
          const requete = indexedDB.open('kombien-meta');
          requete.onsuccess = () => {
            const base = requete.result;
            const lecture = base.transaction('preferences').objectStore('preferences').get('theme');
            lecture.onsuccess = () => {
              base.close();
              resolve(lecture.result?.valeur === 'sombre');
            };
          };
        }),
    );
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sombre');
    await expect(page.locator('html')).toHaveAttribute('data-taille', 'tres-grande');
    const apres = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    expect(apres).toBe(avant);
    expect(apres).toBeGreaterThan(22);

    await page.getByRole('radio', { name: 'Normale' }).check();
    await expect(page.locator('html')).not.toHaveAttribute('data-taille', /.+/);
  });

  test('suit le mode sombre de l\'appareil quand rien n\'est choisi', async ({ browser }) => {
    const contexte = await browser.newContext({ colorScheme: 'dark' });
    const page = await contexte.newPage();
    await page.goto('http://localhost:4173/budget-app/');
    await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(21, 24, 32)');
    await contexte.close();
  });
});

test.describe('licences et mentions', () => {
  test('la page Licences cite le droit d\'auteur et les composants libres', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Réglages');
    await page.getByRole('link', { name: 'Licences et mentions légales' }).click();
    await expect(page.getByRole('heading', { name: 'Licences', level: 1 })).toBeVisible();
    await expect(page.getByText('© KMB-Studio. Tous droits réservés.')).toBeVisible();
    for (const nom of ['preact', 'dexie', 'workbox-core']) {
      await expect(page.getByRole('region', { name: nom })).toBeVisible();
    }
    await expect(page.getByRole('region', { name: 'dexie' })).toContainText('Apache-2.0');
    await expect(page.getByRole('region', { name: 'preact' })).toContainText('MIT');
    await page.getByRole('region', { name: 'preact' }).getByText('Afficher le texte de la licence').click();
    await expect(page.getByRole('region', { name: 'preact' }).locator('pre')).toContainText('Permission is hereby granted');
    // Dans la page Licences, l'onglet « Réglages » reste marqué comme actif.
    await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Réglages' })).toHaveAttribute('aria-current', 'page');
  });
});
