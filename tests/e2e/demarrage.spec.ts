import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { demarrerServeurVersions } from './serveur-versions';
import { ouvrirAccueil } from './utilitaires';

test.describe('démarrage et installation', () => {
  test('affiche l\'accueil en français, sans aucune erreur', async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') {
        erreurs.push(`console: ${m.text()}`);
      }
    });
    await ouvrirAccueil(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page).toHaveTitle(/KOMBIEN/);
    // Politique de sécurité : le site ne charge que ses propres fichiers (et aucune violation n'est signalée ci-dessous).
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /default-src 'self'/);
    // Accueil épuré (étape 1.2A) : seulement la sauvegarde et le stockage ; plus de cartes « Installation » ni « Sans connexion ».
    for (const titre of ['Sauvegarde', 'Stockage sur cet appareil']) {
      await expect(page.getByRole('region', { name: titre })).toBeVisible();
    }
    for (const titre of ['Installation', 'Sans connexion']) {
      await expect(page.getByRole('region', { name: titre })).toHaveCount(0);
    }
    // Chaque carte d'état dit son état avec un mot (pas seulement une couleur) ; rien à sauvegarder : pas de bouton inutile.
    await expect(page.getByRole('region', { name: 'Sauvegarde' }).getByText('Info')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Sauvegarde' }).getByText('Il n\'y a rien à sauvegarder pour l\'instant.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });

  test('propose un manifeste complet avec des icônes valides', async ({ page, request }) => {
    await ouvrirAccueil(page);
    const adresseManifeste = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(adresseManifeste).toBeTruthy();
    const reponse = await request.get(new URL(adresseManifeste!, page.url()).toString());
    expect(reponse.ok()).toBe(true);
    const manifeste = await reponse.json();
    expect(manifeste.name).toContain('KOMBIEN');
    expect(manifeste.lang).toBe('fr');
    expect(manifeste.display).toBe('standalone');
    expect(manifeste.start_url).toBe('/budget-app/');
    expect(manifeste.scope).toBe('/budget-app/');
    const tailles: Record<string, number> = {};
    for (const icone of manifeste.icons as Array<{ src: string; sizes: string; purpose: string }>) {
      const r = await request.get(new URL(icone.src, new URL(adresseManifeste!, page.url())).toString());
      expect(r.ok(), `icône introuvable : ${icone.src}`).toBe(true);
      const octets = await r.body();
      // En-tête PNG : largeur et hauteur aux octets 16 à 23.
      const largeur = octets.readUInt32BE(16);
      const hauteur = octets.readUInt32BE(20);
      expect(`${largeur}x${hauteur}`).toBe(icone.sizes);
      tailles[`${icone.sizes}:${icone.purpose}`] = largeur;
    }
    expect(Object.keys(tailles)).toEqual(expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable']));
  });

  test('fonctionne sans connexion après la première visite', async ({ page, context }) => {
    await ouvrirAccueil(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // La page doit être contrôlée par le service worker avant de couper la connexion.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    // Plus d'explication permanente sur l'accueil : le repère discret n'apparaît qu'en l'absence de connexion.
    await expect(page.getByTestId('repere-hors-connexion')).toHaveText('');

    await context.setOffline(true);
    await expect(page.getByTestId('repere-hors-connexion')).toContainText('Hors connexion');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
    await expect(page.getByTestId('repere-hors-connexion')).toContainText('Hors connexion · tout fonctionne');
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Sauvegarde' }).click();
    await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 1 })).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByTestId('repere-hors-connexion')).toHaveText('');
    // L'explication complète reste disponible dans Réglages > À propos.
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Réglages' }).click();
    await expect(page.getByText('KOMBIEN fonctionne même sans internet.')).toBeVisible();
  });

  test('ne déborde jamais de l\'écran (largeur du téléphone) sur toutes les pages', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await ouvrirAccueil(page);
    for (const adresse of ['#/', '#/sauvegarde', '#/reglages', '#/licences']) {
      await page.goto(`./${adresse}`);
      await page.waitForLoadState('networkidle');
      const largeurs = await page.evaluate(() => ({
        contenu: document.documentElement.scrollWidth,
        fenetre: window.innerWidth,
      }));
      expect(largeurs.contenu, `débordement sur ${adresse}`).toBeLessThanOrEqual(largeurs.fenetre);
    }
  });

  test('chaque champ de saisie a une étiquette lisible', async ({ page }) => {
    await ouvrirAccueil(page);
    for (const adresse of ['#/sauvegarde', '#/reglages']) {
      await page.goto(`./${adresse}`);
      await page.waitForLoadState('networkidle');
      const sansEtiquette = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLInputElement>('input:not([type="hidden"])'))
          .filter((champ) => (champ.labels?.length ?? 0) === 0 && !champ.getAttribute('aria-label'))
          .map((champ) => champ.id || champ.name || champ.type),
      );
      expect(sansEtiquette, `champs sans étiquette sur ${adresse}`).toEqual([]);
    }
  });
});

test.describe('mise à jour de l\'application', () => {
  test('propose la nouvelle version sans l\'imposer, puis l\'applique après accord en gardant les données', async ({ page }) => {
    const serveur = await demarrerServeurVersions(join(process.cwd(), 'dist'));
    try {
      await page.goto(serveur.adresse);
      await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await page.reload();
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

      // Une donnée saisie avant la mise à jour doit survivre à la mise à jour.
      await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Réglages' }).click();
      await page.getByLabel('Nom de cet espace').fill('Nom conservé');
      await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
      await expect(page.getByTestId('nom-espace')).toHaveText('Nom conservé');
      await page.evaluate(() => {
        (window as unknown as { __avantMiseAJour: boolean }).__avantMiseAJour = true;
      });

      // Publication simulée d'une nouvelle version, puis vérification faite par l'application.
      serveur.publierNouvelleVersion();
      await page.evaluate(async () => {
        const enregistrement = await navigator.serviceWorker.getRegistration();
        await enregistrement?.update();
      });

      // Le bandeau apparaît, mais la page n'est PAS rechargée toute seule.
      await expect(page.getByText('Une nouvelle version de KOMBIEN est prête.')).toBeVisible();
      expect(await page.evaluate(() => (window as unknown as { __avantMiseAJour?: boolean }).__avantMiseAJour)).toBe(true);
      await expect(page.getByTestId('nom-espace')).toHaveText('Nom conservé');

      // Après accord : la page se recharge sur la nouvelle version, les données sont intactes.
      await page.getByRole('button', { name: 'Mettre à jour' }).click();
      await expect
        .poll(
          async () => {
            try {
              const marque = await page.evaluate(() => (window as unknown as { __avantMiseAJour?: boolean }).__avantMiseAJour);
              return marque === undefined ? 'rechargée' : 'pas encore';
            } catch {
              return 'en cours de rechargement';
            }
          },
          { timeout: 15_000 },
        )
        .toBe('rechargée');
      await expect(page.getByTestId('nom-espace')).toHaveText('Nom conservé');
      await expect(page.getByText('Une nouvelle version de KOMBIEN est prête.')).toHaveCount(0);
    } finally {
      await serveur.arreter();
    }
  });
});
