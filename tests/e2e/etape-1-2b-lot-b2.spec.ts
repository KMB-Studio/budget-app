import AxeBuilder from '@axe-core/playwright';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  allerA,
  creerEtTelechargerSauvegarde,
  MOT_DE_PASSE,
  nommerEspace,
  ouvrirAccueil,
} from './utilitaires';

// Version 0.1.5 : (1) deux petites corrections du lot B1 (avertissement quand deux fichiers sont ouverts par deux lancements,
// message de fichier invalide) ; (2) lot B2, EXPÉRIMENTAL : « Partager → KOMBIEN » sur Android.
// Ce que ces tests prouvent : la logique du service worker et de la page, dans un vrai navigateur (un vrai POST multipart est envoyé
// au service worker). Ce qu'ils NE prouvent PAS : la vraie feuille de partage d'Android, le WebAPK installé, WhatsApp, la mise à jour
// de l'application installée. Voir docs/etape-1-2b-b2-recette.md. Toutes les données sont inventées.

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

/** Prépare l'application : le service worker doit être actif pour pouvoir recevoir un partage. */
async function pretAPartager(page: Page): Promise<void> {
  await ouvrirAccueil(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

/**
 * Envoie un VRAI formulaire multipart à l'adresse de partage du manifeste, comme le fait Android : c'est le service worker qui répond.
 * `fichiers` vide = partage sans fichier.
 */
async function partager(page: Page, fichiers: Array<{ nom: string; texte: string }>): Promise<void> {
  const navigation = page.waitForURL(/#\/sauvegarde\/recuperer$/);
  await page.evaluate(
    ({ liste, action }) => {
      const formulaire = document.createElement('form');
      formulaire.method = 'POST';
      formulaire.enctype = 'multipart/form-data';
      formulaire.action = action;
      const champ = document.createElement('input');
      champ.type = 'file';
      champ.name = 'fichier';
      champ.multiple = true;
      const transfert = new DataTransfer();
      for (const e of liste) {
        transfert.items.add(new File([e.texte], e.nom, { type: 'application/octet-stream' }));
      }
      champ.files = transfert.files;
      formulaire.append(champ);
      document.body.append(formulaire);
      formulaire.submit();
    },
    { liste: fichiers, action: '/budget-app/partage-recu' },
  );
  await navigation;
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 1 })).toBeVisible();
}

async function cachesPresents(page: Page): Promise<string[]> {
  return page.evaluate(async () => caches.keys());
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

test.describe('B2 (expérimental) : « Partager → application » reçu par le service worker', () => {
  test('le manifeste déclare la cible de partage dans la portée, sans changer le reste', async ({ page, request }) => {
    await ouvrirAccueil(page);
    const adresse = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifeste = await (await request.get(new URL(adresse!, page.url()).toString())).json();
    expect(manifeste.share_target).toEqual({
      action: '/budget-app/partage-recu',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: { files: [{ name: 'fichier', accept: ['.kombien', 'application/octet-stream'] }] },
    });
    expect(manifeste.share_target.action.startsWith(manifeste.scope)).toBe(true);
    expect(manifeste.file_handlers).toEqual([{ action: '/budget-app/', accept: { 'application/octet-stream': ['.kombien'] } }]);
    expect(manifeste.scope).toBe('/budget-app/');
    expect(manifeste.start_url).toBe('/budget-app/');
    expect(manifeste.display).toBe('standalone');
  });

  test('un fichier partagé arrive à « Entrez le mot de passe » : rien n\'est remplacé avant la confirmation, et le cache temporaire est vidé', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await nommerEspace(page, 'Nom modifié depuis');
    await pretAPartager(page);

    await partager(page, [fichier]);
    await expect(page.getByText('Ce fichier a été reçu par « Partager ».', { exact: false })).toBeVisible();
    await expect(page.getByText('KOMBIEN-06-12-26-14h30.kombien')).toBeVisible();
    await expect(page.getByText('Étape 2 sur 3')).toBeVisible();
    // Le paramètre technique est retiré de l'adresse, le cache temporaire est vide, rien n'est remplacé.
    await expect(page).toHaveURL(/\/budget-app\/#\/sauvegarde\/recuperer$/);
    expect(await cachesPresents(page)).not.toContain('kombien-partage-recu');
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié depuis');
    await expect(page.getByRole('region', { name: 'Copie de sécurité temporaire' })).toHaveCount(0);

    await page.getByLabel('Mot de passe de cette sauvegarde').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByText('Mot de passe correct')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié depuis');
    await expect(page.getByText('Attention : cela va remplacer toutes les données actuelles', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Remplacer mes données' }).click();
    await expect(page.getByText('La sauvegarde est restaurée.')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });

  test('un mauvais mot de passe est refusé ; un rechargement ne rejoue pas le partage', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await nommerEspace(page, 'Nom modifié depuis');
    await pretAPartager(page);
    await partager(page, [fichier]);
    await page.getByLabel('Mot de passe de cette sauvegarde').fill('mauvais-mot-de-passe');
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié depuis');

    await page.reload();
    await expect(page.getByText('Ce fichier a été reçu par « Partager ».', { exact: false })).toHaveCount(0);
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toHaveCount(0);
    await expect(page.locator('#fichier-sauvegarde')).toBeAttached();
  });

  test('un fichier qui n\'est pas une sauvegarde (reçu par erreur) est refusé clairement', async ({ page }) => {
    await pretAPartager(page);
    await nommerEspace(page, 'Budget exemple');
    await partager(page, [{ nom: 'photo.jpg', texte: 'pas une sauvegarde' }]);
    await expect(page.getByRole('alert')).toContainText('son contenu est invalide');
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });

  test('un partage sans fichier : message clair et choix manuel disponible', async ({ page }) => {
    await pretAPartager(page);
    await partager(page, []);
    await expect(page.getByRole('alert')).toContainText('n\'a pas pu être reçu');
    await expect(page.locator('#fichier-sauvegarde')).toBeAttached();
  });

  test('plusieurs fichiers partagés ensemble : le premier seulement, avec un avertissement', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await pretAPartager(page);
    await partager(page, [fichier, { nom: 'second.kombien', texte: 'autre' }]);
    await expect(page.getByText('KOMBIEN-06-12-26-14h30.kombien')).toBeVisible();
    await expect(page.getByText('Plusieurs fichiers ont été ouverts ensemble.', { exact: false })).toBeVisible();
  });

  test('un fichier laissé dans le cache temporaire est supprimé au démarrage suivant (jamais conservé)', async ({ page }) => {
    await pretAPartager(page);
    await page.evaluate(async () => {
      const cache = await caches.open('kombien-partage-recu');
      await cache.put(new URL('partage-recu/fichier', location.origin + '/budget-app/').href, new Response('oublié'));
    });
    expect(await cachesPresents(page)).toContain('kombien-partage-recu');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
    await expect.poll(() => cachesPresents(page)).not.toContain('kombien-partage-recu');
  });

  test('fonctionne sans connexion (aucune requête réseau pour recevoir le fichier)', async ({ page, context }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await pretAPartager(page);
    await page.reload();
    await context.setOffline(true);
    await partager(page, [fichier]);
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toBeVisible();
    await page.getByLabel('Mot de passe de cette sauvegarde').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByText('Mot de passe correct')).toBeVisible();
    await context.setOffline(false);
  });

  test('accessibilité de l\'écran « fichier reçu par Partager »', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await pretAPartager(page);
    await partager(page, [fichier, { nom: 'autre.kombien', texte: 'x' }]);
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toBeVisible();
    const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(resultat.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });

  test('le journal de dépannage garde la trace du partage (sans nom de fichier ni donnée)', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await fichierEtTexte(page, 'KOMBIEN-06-12-26-14h30.kombien');
    await pretAPartager(page);
    await partager(page, [fichier]);
    const journal = await page.evaluate(() => sessionStorage.getItem('kombien:journal') ?? '');
    expect(journal).toContain('partage reçu : 1 fichier(s)');
    expect(journal).not.toContain('KOMBIEN-06-12-26-14h30');
  });
});

test.describe('B2 : aide et dépannage selon l\'appareil', () => {
  test('« Récupérer mes données » : l\'aide « Partager » n\'apparaît que sur Android, le sélecteur de fichiers reste identique', async ({ page, isMobile }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Sauvegarde');
    await page.getByRole('link', { name: /^Récupérer mes données/ }).click();
    const champ = page.locator('#fichier-sauvegarde');
    await expect(champ).not.toHaveAttribute('accept', /.*/);
    await page.getByText('Où est mon fichier ?').click();
    const aide = page.getByText('touchez « Partager »', { exact: false });
    if (isMobile) {
      await expect(aide).toBeVisible();
    } else {
      await expect(aide).toHaveCount(0);
    }
  });
});
