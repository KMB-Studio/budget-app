import AxeBuilder from '@axe-core/playwright';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  allerA,
  choisirEspace,
  creerEtTelechargerSauvegarde,
  MOT_DE_PASSE,
  nommerEspace,
  ouvrirAccueil,
} from './utilitaires';

// Étape 1.2B, lot B1 (version 0.1.4) : double-clic sur un fichier « .kombien » sur ordinateur.
// Un navigateur de test ne peut pas faire ouvrir un fichier par le système d'exploitation : on simule la file de lancement
// (« launchQueue ») de Chrome. Le vrai double-clic (association de fichiers de Windows, autorisation du navigateur)
// ne peut être vérifié que sur un vrai ordinateur : voir docs/etape-1-2b-b1-recette.md. Toutes les données sont inventées.

function dossierTemporaire(): string {
  return mkdtempSync(join(tmpdir(), 'kombien-e2e-'));
}

/** Remplace la file de lancement du navigateur par une fausse, que le test peut actionner. */
async function avecFileDeLancement(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const f = window as unknown as { __consommateur?: (p: unknown) => unknown };
    Object.defineProperty(window, 'launchQueue', {
      configurable: true,
      value: { setConsumer: (consommateur: (p: unknown) => unknown) => void (f.__consommateur = consommateur) },
    });
  });
}

/** Simule « le système d'exploitation ouvre ces fichiers avec KOMBIEN ». */
async function ouvrirParLeSysteme(page: Page, fichiers: Array<{ nom: string; texte: string } | 'illisible'>): Promise<void> {
  await page.evaluate(async (liste) => {
    const f = window as unknown as { __consommateur?: (p: unknown) => unknown };
    const files = liste.map((element) => ({
      getFile: async () => {
        if (element === 'illisible') {
          throw new DOMException('introuvable', 'NotFoundError');
        }
        return new File([element.texte], element.nom, { type: 'application/octet-stream' });
      },
    }));
    await f.__consommateur!({ files });
  }, fichiers);
}

async function fichierEtTexte(page: Page, nom: string): Promise<{ nom: string; texte: string }> {
  const chemin = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), nom));
  return { nom, texte: readFileSync(chemin, 'utf-8') };
}

test.describe('ouverture directe d\'un fichier .kombien (ordinateur)', () => {
  test('mène à « Entrez le mot de passe » avec le fichier prêt ; RIEN n\'est remplacé avant la confirmation', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await nommerEspace(page, 'Nom modifié depuis');
    await allerA(page, 'Accueil');

    await ouvrirParLeSysteme(page, [fichier]);
    await expect(page).toHaveURL(/#\/sauvegarde\/recuperer$/);
    await expect(page.getByText('Ce fichier a été ouvert depuis votre ordinateur.', { exact: false })).toBeVisible();
    await expect(page.getByText('KOMBIEN-06-12-26-14h30.kombien')).toBeVisible();
    await expect(page.getByText('Étape 2 sur 3')).toBeVisible();
    // Aperçu affiché, mais aucune donnée remplacée et aucune copie temporaire créée.
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié depuis');
    await expect(page.getByRole('region', { name: 'Copie de sécurité temporaire' })).toHaveCount(0);

    await page.getByLabel('Mot de passe de cette sauvegarde').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByText('Mot de passe correct')).toBeVisible();
    // Même mot de passe donné : toujours rien de remplacé tant qu'on n'a pas confirmé.
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié depuis');
    await expect(page.getByText('Attention : cela va remplacer toutes les données actuelles', { exact: false })).toBeVisible();

    await page.getByRole('button', { name: 'Remplacer mes données' }).click();
    await expect(page.getByText('La sauvegarde est restaurée.')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toBeVisible();
  });

  test('un mauvais mot de passe est refusé, sans rien modifier', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await nommerEspace(page, 'Nom modifié depuis');
    await ouvrirParLeSysteme(page, [fichier]);
    await page.getByLabel('Mot de passe de cette sauvegarde').fill('mauvais-mot-de-passe');
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié depuis');
  });

  test('un fichier qui n\'est pas une sauvegarde est refusé clairement, sans rien modifier', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await ouvrirParLeSysteme(page, [{ nom: 'faux.kombien', texte: 'ceci n\'est pas une sauvegarde' }]);
    await expect(page.getByRole('alert')).toContainText('n\'est pas une sauvegarde');
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toHaveCount(0);
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
    // Le bouton de choix manuel reste disponible.
    await expect(page.locator('#fichier-sauvegarde')).toBeAttached();
  });

  test('un fichier d\'un autre espace (créé dans « Test ») est refusé, avec « Mon budget » intact', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await choisirEspace(page, 'Test');
    await nommerEspace(page, 'Données du test');
    const fichier = await fichierEtTexte(page, 'TEST-06-12-26-14h30.kombien');
    await page.getByRole('button', { name: 'Revenir à mon budget' }).click();
    await nommerEspace(page, 'Budget exemple');
    await ouvrirParLeSysteme(page, [fichier]);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toHaveCount(0);
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });

  test('plusieurs fichiers ouverts ensemble : le premier seulement, avec un avertissement', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await ouvrirParLeSysteme(page, [fichier, { nom: 'second.kombien', texte: 'autre' }]);
    await expect(page.getByText('KOMBIEN-06-12-26-14h30.kombien')).toBeVisible();
    await expect(page.getByText('Plusieurs fichiers ont été ouverts ensemble.', { exact: false })).toBeVisible();
  });

  test('un fichier annoncé mais illisible (déplacé, supprimé) : message clair, choix manuel disponible', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await ouvrirParLeSysteme(page, ['illisible']);
    await expect(page.getByRole('alert')).toContainText('n\'a pas pu être lu');
    await expect(page.locator('#fichier-sauvegarde')).toBeAttached();
  });

  test('un lancement sans fichier (icône de l\'application) ne change rien', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await ouvrirParLeSysteme(page, []);
    await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
    await expect(page).not.toHaveURL(/sauvegarde/);
  });

  test('fonctionne sans connexion (aucune requête réseau pour lire le fichier)', async ({ page, context }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await nommerEspace(page, 'Nom modifié depuis');
    await context.setOffline(true);
    await page.reload();
    await ouvrirParLeSysteme(page, [fichier]);
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toBeVisible();
    await page.getByLabel('Mot de passe de cette sauvegarde').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByText('Mot de passe correct')).toBeVisible();
    await context.setOffline(false);
  });

  test('accessibilité de l\'écran « fichier ouvert » (aperçu et mot de passe)', async ({ page }) => {
    await avecFileDeLancement(page);
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await ouvrirParLeSysteme(page, [fichier, { nom: 'autre.kombien', texte: 'x' }]);
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toBeVisible();
    const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(resultat.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });
});

test.describe('manifeste et appareils sans ouverture directe', () => {
  test('le manifeste déclare l\'association « .kombien » dans la portée de l\'application', async ({ page, request }) => {
    await ouvrirAccueil(page);
    const adresse = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifeste = await (await request.get(new URL(adresse!, page.url()).toString())).json();
    expect(manifeste.file_handlers).toEqual([
      { action: '/budget-app/', accept: { 'application/octet-stream': ['.kombien'] } },
    ]);
    expect(manifeste.file_handlers[0].action.startsWith(manifeste.scope)).toBe(true);
    // Rien d'autre n'a changé dans le manifeste utile à l'installation.
    expect(manifeste.scope).toBe('/budget-app/');
    expect(manifeste.start_url).toBe('/budget-app/');
    expect(manifeste.display).toBe('standalone');
    expect(manifeste.related_applications).toHaveLength(1);
  });

  test('sans file de lancement (Android, iPhone, Firefox) : « Récupérer mes données » est exactement le même', async ({ page, isMobile }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'launchQueue', { configurable: true, value: undefined });
    });
    await ouvrirAccueil(page);
    await allerA(page, 'Sauvegarde');
    await page.getByRole('link', { name: /^Récupérer mes données/ }).click();
    const champ = page.locator('#fichier-sauvegarde');
    await expect(champ).not.toHaveAttribute('accept', /.*/);
    await page.getByText('Où est mon fichier ?').click();
    if (isMobile) {
      await expect(page.getByText('double-cliquez sur le fichier', { exact: false })).toHaveCount(0);
    } else {
      await expect(page.getByText('double-cliquez sur le fichier', { exact: false })).toBeVisible();
    }
  });
});
