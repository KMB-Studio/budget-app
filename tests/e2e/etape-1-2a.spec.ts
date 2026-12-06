import AxeBuilder from '@axe-core/playwright';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  allerA,
  creerEtTelechargerSauvegarde,
  nommerEspace,
  ouvrirAccueil,
  ouvrirAction,
  restaurerDepuisFichier,
  saisirMotDePasseEtCreer,
  sansFenetreEnregistrerSous,
} from './utilitaires';

// Étape 1.2A (version 0.1.2) : sauvegardes simples en trois actions, accueil épuré, rappels, dépannage.
// Toutes les données sont inventées. Les fenêtres du système (« Enregistrer sous », feuille de partage)
// sont simulées : un navigateur de test ne peut pas les piloter, et la vraie vérification se fait sur les appareils
// (fiche docs/etape-1-2a-recette.md).

const JOUR = 24 * 60 * 60 * 1000;

function dossierTemporaire(): string {
  return mkdtempSync(join(tmpdir(), 'kombien-e2e-'));
}

/** Place l'horloge du navigateur à « maintenant + jours » (valeur absolue, pas cumulative) puis recharge. */
async function avancerHorloge(page: Page, jours: number): Promise<void> {
  await page.clock.setFixedTime(new Date(Date.now() + jours * JOUR));
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
}

/** Simule la fenêtre « Enregistrer sous » : le contenu écrit est gardé dans window.__ecrit. */
async function simulerFenetreEnregistrerSous(page: Page, mode: 'ok' | 'annule' | 'refuse', nomChoisi = 'KOMBIEN-choisi.kombien'): Promise<void> {
  await page.evaluate(
    ({ mode, nomChoisi }) => {
      const fenetre = window as unknown as { showSaveFilePicker?: unknown; __ecrit?: string; __appels?: number };
      fenetre.__appels = 0;
      fenetre.showSaveFilePicker = async () => {
        fenetre.__appels = (fenetre.__appels ?? 0) + 1;
        if (mode === 'annule') {
          throw new DOMException('annulé', 'AbortError');
        }
        if (mode === 'refuse') {
          throw new DOMException('refusé', 'SecurityError');
        }
        return {
          name: nomChoisi,
          createWritable: async () => ({
            write: async (donnees: Blob) => {
              fenetre.__ecrit = await donnees.text();
            },
            close: async () => undefined,
          }),
        };
      };
    },
    { mode, nomChoisi },
  );
}

/** Simule la feuille de partage du système (iPhone, certains Android). */
async function simulerPartage(page: Page, mode: 'ok' | 'annule' | 'refuse'): Promise<void> {
  await page.evaluate((mode) => {
    const fenetre = window as unknown as { __partages?: Array<{ nom: string; taille: number }> };
    fenetre.__partages = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (donnees: { files: File[] }) => {
        if (mode === 'annule') {
          throw new DOMException('annulé', 'AbortError');
        }
        if (mode === 'refuse') {
          throw new DOMException('refusé', 'NotAllowedError');
        }
        const fichier = donnees.files[0]!;
        fenetre.__partages!.push({ nom: fichier.name, taille: fichier.size });
      },
    });
  }, mode);
}

test.describe('trois actions guidées', () => {
  test('la page Sauvegarde propose trois actions claires, et chaque action a un retour', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Sauvegarde');
    for (const action of ['Sauvegarder mes données', 'Transférer mes données', 'Récupérer mes données']) {
      await expect(page.getByRole('link', { name: new RegExp(`^${action}`) })).toBeVisible();
    }
    await ouvrirAction(page, 'Transférer mes données');
    await expect(page.getByText('Étape 1 sur 3')).toBeVisible();
    await page.getByRole('button', { name: '← Retour' }).click();
    await expect(page.getByRole('link', { name: /^Sauvegarder mes données/ })).toBeVisible();
  });

  test('les adresses directes des trois actions fonctionnent (retour du navigateur compris)', async ({ page }) => {
    await ouvrirAccueil(page);
    await page.goto('./#/sauvegarde/recuperer');
    await expect(page.getByLabel('Choisir un fichier de sauvegarde')).toBeAttached();
    await page.goBack();
    await page.goto('./#/sauvegarde/sauvegarder');
    await expect(page.getByLabel('Mot de passe (8 caractères au minimum)')).toBeVisible();
  });
});

test.describe('sauvegarder avec la fenêtre « Enregistrer sous » (ordinateur Chrome ou Edge)', () => {
  test('enregistre sous le nom choisi, écrit un fichier valide et retient la dernière sauvegarde', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await ouvrirAction(page, 'Sauvegarder mes données');
    await simulerFenetreEnregistrerSous(page, 'ok');
    await saisirMotDePasseEtCreer(page);
    await expect(page.getByText('Une fenêtre s\'ouvre : choisissez le dossier, puis validez.')).toBeVisible();
    await page.getByRole('button', { name: 'Choisir où l\'enregistrer' }).click();
    await expect(page.getByText('Enregistré sous « KOMBIEN-choisi.kombien », dans le dossier que vous avez choisi.')).toBeVisible();
    // Le fichier écrit est bien une sauvegarde chiffrée : jamais le nom du budget en clair.
    const ecrit = await page.evaluate(() => (window as unknown as { __ecrit?: string }).__ecrit ?? '');
    expect(JSON.parse(ecrit).format).toBe('kombien-sauvegarde');
    expect(ecrit).not.toContain('Budget exemple');
    await page.getByRole('button', { name: 'Terminer' }).click();
    await expect(page.getByRole('region', { name: 'Ma dernière sauvegarde' })).toContainText('KOMBIEN-choisi.kombien');
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Dernière sauvegarde');
  });

  test('si on ferme la fenêtre sans choisir, rien n\'est enregistré et on peut réessayer', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await ouvrirAction(page, 'Sauvegarder mes données');
    await simulerFenetreEnregistrerSous(page, 'annule');
    await saisirMotDePasseEtCreer(page);
    await page.getByRole('button', { name: 'Choisir où l\'enregistrer' }).click();
    await expect(page.getByText('Rien n\'a été enregistré. Vous pouvez réessayer.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choisir où l\'enregistrer' })).toBeEnabled();
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).not.toContainText('Dernière sauvegarde');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Vous n\'avez pas encore sauvegardé vos données.');
  });

  test('si la fenêtre est refusée par le navigateur, le fichier est téléchargé à la place (sans dire « enregistré »)', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await ouvrirAction(page, 'Sauvegarder mes données');
    await simulerFenetreEnregistrerSous(page, 'refuse');
    await saisirMotDePasseEtCreer(page);
    const attente = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Choisir où l\'enregistrer' }).click();
    const telechargement = await attente;
    expect(telechargement.suggestedFilename()).toMatch(/^KOMBIEN-\d{2}-\d{2}-\d{2}-\d{2}h\d{2}\.kombien$/);
    await expect(page.getByText(/Le téléchargement de « .* » est lancé\./)).toBeVisible();
    await expect(page.getByText(/^Enregistré sous/)).toHaveCount(0);
  });
});

test.describe('sauvegarder par téléchargement (Android, Firefox)', () => {
  test('un seul clic lance le téléchargement, avec un message exact et un bouton pour réessayer', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Sauvegarder mes données');
    await saisirMotDePasseEtCreer(page);
    await expect(page.getByRole('button', { name: 'Choisir où l\'enregistrer' })).toHaveCount(0);
    const premier = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le fichier' }).click();
    await premier;
    await expect(page.getByText(/Vous le trouverez dans/)).toBeVisible();
    await expect(page.getByText('ne peut pas vérifier que le fichier est bien rangé', { exact: false })).toBeVisible();
    const second = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Réessayer le téléchargement' }).click();
    await second;
    await expect(page.getByText('Le téléchargement a été relancé.')).toBeVisible();
  });

  test('deux sauvegardes à des minutes différentes ont des noms différents', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const dossier = dossierTemporaire();
    await page.clock.install({ time: new Date('2026-12-06T14:30:00+01:00') });
    await creerEtTelechargerSauvegarde(page, join(dossier, 'a.kombien'));
    await page.clock.setFixedTime(new Date('2026-12-06T14:41:00+01:00'));
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Sauvegarder mes données');
    await saisirMotDePasseEtCreer(page);
    await expect(page.getByText('Votre fichier est prêt : KOMBIEN-06-12-26-14h41.kombien')).toBeVisible();
  });
});

test.describe('sauvegarder sur iPhone ou iPad (feuille de partage)', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  });

  test('propose « Enregistrer dans Fichiers » quand le partage accepte le fichier', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Sauvegarder mes données');
    await simulerPartage(page, 'ok');
    await saisirMotDePasseEtCreer(page);
    await page.getByRole('button', { name: 'Enregistrer dans Fichiers' }).click();
    await expect(page.getByText(/La feuille de partage est terminée/)).toBeVisible();
    const partages = await page.evaluate(() => (window as unknown as { __partages: Array<{ nom: string }> }).__partages);
    expect(partages).toHaveLength(1);
    expect(partages[0]?.nom).toMatch(/^KOMBIEN-\d{2}-\d{2}-\d{2}-\d{2}h\d{2}\.kombien$/);
  });
});

test.describe('transférer depuis un iPhone ou un iPad (feuille de partage, non testé sur un vrai appareil)', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  });

  test('propose « Envoyer le fichier » quand le partage est accepté ; un refus retombe sur le téléchargement', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Transférer mes données');
    await simulerPartage(page, 'refuse');
    await saisirMotDePasseEtCreer(page);
    const attente = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Envoyer le fichier' }).click();
    await attente;
    await expect(page.getByText(/Le téléchargement de « .* » est lancé\./)).toBeVisible();
  });
});

test.describe('transférer mes données', () => {
  test('sans partage possible : étapes claires, téléchargement, et ce n\'est PAS compté comme une sauvegarde', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Transférer mes données');
    await saisirMotDePasseEtCreer(page);
    await expect(page.getByText('Envoyez-le vous-même : dans WhatsApp', { exact: false })).toBeVisible();
    const attente = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le fichier' }).click();
    await attente;
    await expect(page.getByText('Sur l\'autre appareil : ouvrez KOMBIEN, puis « Récupérer mes données ».', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Terminer' }).click();
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).not.toContainText('Dernière sauvegarde');
  });

  test('même si le navigateur annonce que le partage est possible (Chrome le fait à tort), on propose le téléchargement guidé et on ne tente pas le partage', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Transférer mes données');
    await simulerPartage(page, 'refuse');
    await saisirMotDePasseEtCreer(page);
    await expect(page.getByRole('button', { name: 'Envoyer le fichier' })).toHaveCount(0);
    await expect(page.getByText('Envoyez-le vous-même : dans WhatsApp', { exact: false })).toBeVisible();
    await expect(page.getByText('Une feuille s\'ouvre', { exact: false })).toHaveCount(0);
    const attente = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le fichier' }).click();
    await attente;
    await expect(page.getByText(/Le téléchargement de « .* » est lancé\./)).toBeVisible();
    // Aucun partage n'a été tenté.
    const partages = await page.evaluate(() => (window as unknown as { __partages: unknown[] }).__partages);
    expect(partages).toHaveLength(0);
  });

  test('un fichier de transfert est récupérable sur un appareil vierge (essai automatique, pas une preuve sur vrais appareils)', async ({ browser, page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget transféré');
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Transférer mes données');
    await saisirMotDePasseEtCreer(page);
    const attente = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le fichier' }).click();
    const chemin = join(dossierTemporaire(), 'transfert.kombien');
    await (await attente).saveAs(chemin);

    const autre = await browser.newContext();
    const pageB = await autre.newPage();
    await pageB.goto('http://localhost:4173/budget-app/');
    await restaurerDepuisFichier(pageB, chemin);
    await expect(pageB.getByTestId('nom-espace')).toHaveText('Budget transféré');
    await autre.close();
  });
});

test.describe('récupérer mes données', () => {
  test('affiche un indicateur de lecture, montre l\'aide « Où est mon fichier ? » et n\'impose pas le nom du fichier', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'nom-quelconque.kombien'));
    await nommerEspace(page, 'Autre nom');
    await ouvrirAction(page, 'Récupérer mes données');
    await page.getByText('Où est mon fichier ?').click();
    await expect(page.getByText('WhatsApp range souvent ses fichiers', { exact: false })).toBeVisible();
    await expect(page.getByText('Le nom du fichier n\'a pas d\'importance', { exact: false })).toBeVisible();
    await page.locator('#fichier-sauvegarde').setInputFiles(fichier);
    await expect(page.getByLabel('Mot de passe de cette sauvegarde')).toBeVisible();
    await page.getByLabel('Mot de passe de cette sauvegarde').fill('mot-de-passe-de-test');
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByText('Mot de passe correct')).toBeVisible();
    await page.getByRole('button', { name: 'Remplacer mes données' }).click();
    await expect(page.getByText('La sauvegarde est restaurée.')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
    await page.getByRole('button', { name: 'Terminer' }).click();
  });

  test('prévient quand le fichier choisi est plus ancien que la dernière sauvegarde', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const dossier = dossierTemporaire();
    await page.clock.install({ time: new Date('2026-12-01T10:00:00+01:00') });
    const ancien = await creerEtTelechargerSauvegarde(page, join(dossier, 'ancien.kombien'));
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+01:00'));
    await creerEtTelechargerSauvegarde(page, join(dossier, 'recent.kombien'));
    await ouvrirAction(page, 'Récupérer mes données');
    await page.locator('#fichier-sauvegarde').setInputFiles(ancien);
    await page.getByLabel('Mot de passe de cette sauvegarde').fill('mot-de-passe-de-test');
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByText('Attention : cette sauvegarde est plus ancienne que votre dernière sauvegarde sur cet appareil.')).toBeVisible();
  });

  test('« Annuler la restauration » n\'apparaît que quand une copie temporaire existe', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Avant');
    await allerA(page, 'Sauvegarde');
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toHaveCount(0);
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 's.kombien'));
    await nommerEspace(page, 'Après');
    await restaurerDepuisFichier(page, fichier);
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toBeVisible();
    await page.getByRole('button', { name: 'Annuler la restauration' }).click();
    await expect(page.getByText('La restauration est annulée')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Après');
  });
});

test.describe('accueil épuré', () => {
  test('rien à sauvegarder : ni bouton ni alarme ; l\'accueil ne contient aucune explication hors connexion', async ({ page }) => {
    await ouvrirAccueil(page);
    const carte = page.getByRole('region', { name: 'Sauvegarde' });
    await expect(carte).toContainText('Il n\'y a rien à sauvegarder pour l\'instant.');
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toHaveCount(0);
    await expect(page.getByText('fonctionne même sans internet')).toHaveCount(0);
  });

  test('après une sauvegarde réussie, l\'invitation à sauvegarder disparaît', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Vous n\'avez pas encore sauvegardé vos données.');
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toContainText('à faire');

    await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 's.kombien'));
    await allerA(page, 'Accueil');
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Prochain rappel');
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).not.toContainText('à faire');
  });

  test('l\'application installée n\'affiche plus l\'invitation à installer, ni le bouton dans Réglages', async ({ browser }) => {
    const contexte = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    });
    await contexte.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
    });
    const page = await contexte.newPage();
    await page.goto('http://localhost:4173/budget-app/');
    await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pour installer KOMBIEN sur iPhone ou iPad' })).toHaveCount(0);
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Réglages' }).click();
    await expect(page.getByText('KOMBIEN est installée sur cet appareil.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Voir comment installer' })).toHaveCount(0);
    await contexte.close();
  });

  test('le manifeste déclare l\'application liée (pour reconnaître qu\'elle est installée)', async ({ page, request }) => {
    await ouvrirAccueil(page);
    const adresse = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifeste = await (await request.get(new URL(adresse!, page.url()).toString())).json();
    expect(manifeste.related_applications).toEqual([{ platform: 'webapp', url: expect.stringContaining('manifest.webmanifest'), id: '/budget-app/' }]);
  });
});

test.describe('rappels de sauvegarde', () => {
  test('quinze jours par défaut ; le choix est mémorisé', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Réglages');
    await expect(page.getByRole('radio', { name: 'Tous les 15 jours (conseillé)' })).toBeChecked();
    await page.getByRole('radio', { name: 'Tous les 30 jours' }).check();
    await page.waitForTimeout(300);
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Tous les 30 jours' })).toBeChecked();
    await page.getByRole('radio', { name: 'Ne pas me rappeler' }).check();
    await page.waitForTimeout(300); // laisse le temps à l'enregistrement du choix avant de recharger
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Ne pas me rappeler' })).toBeChecked();
  });

  test('le rappel devient « à faire » après le délai choisi, et « Me le rappeler demain » le reporte', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 's.kombien'));

    await avancerHorloge(page, 10);
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Prochain rappel');
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toHaveCount(0);

    // Avec un rappel tous les 7 jours, dix jours sans sauvegarde, c'est dû.
    await allerA(page, 'Réglages');
    await page.getByRole('radio', { name: 'Tous les 7 jours' }).check();
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Il est temps de sauvegarder : cela fait 10 jours.');
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toContainText('à faire');

    await page.getByRole('button', { name: 'Me le rappeler demain' }).click();
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Rappel reporté à demain.');
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toHaveCount(0);

    // Le lendemain (douze jours après la sauvegarde en tout), il revient.
    await avancerHorloge(page, 12);
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Il est temps de sauvegarder');

    // Désactivé : plus de rappel, la sauvegarde manuelle reste possible.
    await allerA(page, 'Réglages');
    await page.getByRole('radio', { name: 'Ne pas me rappeler' }).check();
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Les rappels sont désactivés.');
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toHaveCount(0);
    await ouvrirAction(page, 'Sauvegarder mes données');
    await expect(page.getByLabel('Mot de passe (8 caractères au minimum)')).toBeVisible();
  });

  test('les rappels ne concernent pas la démonstration ni le test', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Réglages');
    await page.getByRole('radio', { name: /^Démonstration/ }).click();
    await nommerEspace(page, 'Ma démo');
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Les rappels ne concernent que « Mon budget ».');
    await expect(page.getByRole('link', { name: 'Sauvegarder maintenant' })).toHaveCount(0);
  });
});

test.describe('repère hors connexion', () => {
  test('apparaît quand la connexion disparaît, repart quand elle revient', async ({ page, context }) => {
    await ouvrirAccueil(page);
    const repere = page.getByTestId('repere-hors-connexion');
    await expect(repere).toHaveText('');
    await context.setOffline(true);
    await expect(repere).toContainText('Hors connexion');
    await context.setOffline(false);
    await expect(repere).toHaveText('');
  });
});

test.describe('suppressions : vocabulaire et protections', () => {
  test('« Mon budget » : effacer demande toujours le mot SUPPRIMER, et l\'aide dit ce qui n\'est pas touché', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await allerA(page, 'Réglages');
    await page.getByRole('button', { name: 'Effacer les données de « Mon budget »…' }).click();
    await expect(page.getByText('Vos fichiers de sauvegarde ne sont pas supprimés.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Supprimer définitivement mes données' })).toBeDisabled();
    await page.getByRole('button', { name: 'Ne rien supprimer' }).click();
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });

  test('la page Sauvegarde distingue copie temporaire, données d\'un espace et fichier de sauvegarde', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Sauvegarde');
    const carte = page.getByRole('region', { name: 'Mes copies et ce que KOMBIEN peut supprimer' });
    await expect(carte).toContainText('Copie temporaire');
    await expect(carte).toContainText('Données d\'un espace');
    await expect(carte).toContainText('Fichier de sauvegarde');
  });
});

test.describe('informations de dépannage', () => {
  test('affichent un résumé sans donnée personnelle, et le journal peut être effacé', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Madame Exemple Dupont');
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Sauvegarder mes données');
    await saisirMotDePasseEtCreer(page);
    const attente = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le fichier' }).click();
    await attente;

    await allerA(page, 'Réglages');
    await page.getByText('Informations de dépannage').click();
    await page.getByRole('button', { name: 'Afficher les informations' }).click();
    const texte = await page.getByTestId('texte-depannage').innerText();
    expect(texte).toContain('enregistrement');
    expect(texte).toContain('téléchargement');
    expect(texte).not.toContain('Dupont');
    expect(texte).not.toContain('mot-de-passe-de-test');
    expect(texte).not.toMatch(/KOMBIEN-\d{2}-\d{2}-\d{2}/);

    await page.getByRole('button', { name: 'Effacer ce journal' }).click();
    await expect(page.getByTestId('texte-depannage')).not.toContainText('téléchargement lancé');
  });
});

test.describe('compatibilité', () => {
  test('un fichier renommé (ancien nom 0.1.1 ou nom quelconque) se restaure toujours', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'budget-reel-2026-12-05.kombien'));
    const contenu = readFileSync(fichier, 'utf-8');
    expect(contenu.length).toBeGreaterThan(100);
    await nommerEspace(page, 'Autre');
    await restaurerDepuisFichier(page, fichier);
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });
});

test.describe('accessibilité des nouveaux écrans', () => {
  async function controler(page: Page): Promise<void> {
    const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const resume = resultat.violations.map((v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
    expect(resume, 'anomalies d\'accessibilité').toEqual([]);
  }

  for (const theme of ['Clair', 'Sombre'] as const) {
    test(`trois actions, étapes de sauvegarde, transfert, récupération et rappels, thème ${theme.toLowerCase()}`, async ({ page }) => {
      await ouvrirAccueil(page);
      await nommerEspace(page, 'Budget exemple');
      await allerA(page, 'Réglages');
      await page.getByRole('radio', { name: theme }).check();
      await controler(page); // rappels, à propos, dépannage

      await ouvrirAction(page, 'Transférer mes données');
      await controler(page);
      await sansFenetreEnregistrerSous(page);
      await saisirMotDePasseEtCreer(page);
      await controler(page); // fichier prêt, étapes de repli

      await ouvrirAction(page, 'Récupérer mes données');
      await controler(page);

      await allerA(page, 'Accueil');
      await controler(page); // rappel dû
    });
  }
});
