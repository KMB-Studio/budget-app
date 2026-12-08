import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  allerA,
  creerEtTelechargerSauvegarde,
  nommerEspace,
  ouvrirAccueil,
} from './utilitaires';

// Versions 0.1.5 et 0.1.6 : deux petites corrections du lot B1 (avertissement quand deux fichiers sont ouverts par deux lancements,
// message de fichier invalide). Le lot B2 (« Partager → KOMBIEN » sur Android) a été abandonné puis retiré en 0.1.6 : ces tests
// vérifient aussi qu'il ne reste aucune trace dans le manifeste. Toutes les données sont inventées.

function dossierTemporaire(): string {
  return mkdtempSync(join(tmpdir(), 'kombien-e2e-'));
}

async function avecFileDeLancement(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const f = window as unknown as { __consommateur?: (p: unknown) => unknown };
    Object.defineProperty(window, 'launchQueue', {
      configurable: true,
      value: { setConsumer: (consommateur: (p: unknown) => unknown) => void (f.__consommateur = consommateur) },
    });
  });
}

/** Simule UN lancement de l'application par le système avec ces fichiers. */
async function lancement(page: Page, fichiers: Array<{ nom: string; texte: string }>): Promise<void> {
  await page.evaluate(async (liste) => {
    const f = window as unknown as { __consommateur?: (p: unknown) => unknown };
    await f.__consommateur!({
      files: liste.map((e) => ({ getFile: async () => new File([e.texte], e.nom, { type: 'application/octet-stream' }) })),
    });
  }, fichiers);
}

async function fichierEtTexte(page: Page, nom: string): Promise<{ nom: string; texte: string }> {
  const chemin = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), nom));
  return { nom, texte: readFileSync(chemin, 'utf-8') };
}

test.describe('correction : deux fichiers ouverts en deux lancements (Windows)', () => {
  test('le premier fichier est gardé et l\'avertissement s\'affiche, même si le second lancement arrive après', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'TEST-06-12-26-14h30.kombien');
    await lancement(page, [fichier]);
    await expect(page.getByText('TEST-06-12-26-14h30.kombien')).toBeVisible();
    await expect(page.getByText('Plusieurs fichiers ont été ouverts ensemble.', { exact: false })).toHaveCount(0);
    // Le second lancement (autre fichier, quelques centaines de millisecondes plus tard) ne remplace rien : il prévient.
    await lancement(page, [{ nom: 'TEST-06-12-26-14h31.kombien', texte: 'autre' }]);
    await expect(page.getByText('Plusieurs fichiers ont été ouverts ensemble.', { exact: false })).toBeVisible();
    await expect(page.getByText('TEST-06-12-26-14h30.kombien')).toBeVisible();
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toBeVisible();
  });

  test('un lancement tardif (autre ouverture volontaire, plus de 3 secondes après) est traité comme une nouvelle ouverture', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'TEST-06-12-26-14h30.kombien');
    await lancement(page, [fichier]);
    await expect(page.getByText('TEST-06-12-26-14h30.kombien')).toBeVisible();
    await page.waitForTimeout(3200);
    await lancement(page, [{ nom: 'faux.kombien', texte: 'pas une sauvegarde' }]);
    await expect(page.getByRole('alert')).toContainText('n\'est pas une sauvegarde');
    await expect(page.getByText('Plusieurs fichiers ont été ouverts ensemble.', { exact: false })).toHaveCount(0);
  });
});

test.describe('correction : message d\'un fichier invalide', () => {
  test('dit que le contenu est invalide, sans demander de choisir un fichier « .kombien », et ne modifie rien', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await lancement(page, [{ nom: 'faux.kombien', texte: 'ceci n\'est pas une sauvegarde' }]);
    const alerte = page.getByRole('alert');
    await expect(alerte).toContainText('son contenu est invalide');
    await expect(alerte).toContainText('Vos données actuelles n\'ont pas été modifiées');
    await expect(alerte).not.toContainText('se terminant par');
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });
});

test.describe('B2 abandonné et retiré : aucune régression', () => {
  test('le manifeste ne déclare plus de cible de partage ; le double-clic ordinateur et l\'installation sont intacts', async ({ page, request }) => {
    await ouvrirAccueil(page);
    const adresse = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifeste = await (await request.get(new URL(adresse!, page.url()).toString())).json();
    expect(manifeste.share_target).toBeUndefined();
    expect(manifeste.file_handlers).toEqual([{ action: '/budget-app/', accept: { 'application/octet-stream': ['.kombien'] } }]);
    expect(manifeste.scope).toBe('/budget-app/');
    expect(manifeste.start_url).toBe('/budget-app/');
    expect(manifeste.display).toBe('standalone');
    expect(manifeste.related_applications).toHaveLength(1);
  });

  test('« Récupérer mes données » : sélecteur de fichiers identique, aucune aide « Partager », pas de ligne « Partager » dans le dépannage', async ({ page, isMobile }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Sauvegarde');
    await page.getByRole('link', { name: /^Récupérer mes données/ }).click();
    const champ = page.locator('#fichier-sauvegarde');
    await expect(champ).not.toHaveAttribute('accept', /.*/);
    await expect(page.locator('label[for="fichier-sauvegarde"]')).toContainText('Choisir un fichier de sauvegarde');
    await page.getByText('Où est mon fichier ?').click();
    await expect(page.getByText('touchez « Partager »', { exact: false })).toHaveCount(0);
    if (isMobile) {
      await expect(page.getByText('double-cliquez sur le fichier', { exact: false })).toHaveCount(0);
    }
    await allerA(page, 'Réglages');
    await page.getByText('Informations de dépannage').click();
    await page.getByRole('button', { name: 'Afficher les informations' }).click();
    const texte = await page.getByTestId('texte-depannage').innerText();
    expect(texte).not.toContain('Réception par « Partager »');
  });

  test('aucun cache de partage n\'est créé par l\'application', async ({ page }) => {
    await ouvrirAccueil(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const caches = await page.evaluate(async () => (await window.caches.keys()).filter((n) => n.includes('partage')));
    expect(caches).toEqual([]);
  });
});
