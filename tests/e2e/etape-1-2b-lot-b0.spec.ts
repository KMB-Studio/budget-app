import { expect, test, type Page } from '@playwright/test';
import { allerA, nommerEspace, ouvrirAccueil, ouvrirAction } from './utilitaires';

// Étape 1.2B, lot B0 (version 0.1.3) : informations de dépannage corrigées, essai technique du partage,
// protection du sélecteur de fichiers Android. Toutes les données sont inventées.
// Les vraies feuilles de partage ne sont pas testables ici : elles sont simulées (essais réels : docs/etape-1-2b-b0-recette.md).

async function simulerPartage(page: Page, mode: 'ok' | 'annule' | 'refuse', annonce = true): Promise<void> {
  await page.evaluate(
    ({ mode, annonce }) => {
      const fenetre = window as unknown as { __essais?: Array<{ nom: string; type: string; texte: Promise<string> }> };
      fenetre.__essais = [];
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => annonce });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (donnees: { files: File[] }) => {
          if (mode === 'annule') {
            throw new DOMException('fermée', 'AbortError');
          }
          if (mode === 'refuse') {
            throw new DOMException('refusé', 'NotAllowedError');
          }
          const f = donnees.files[0]!;
          fenetre.__essais!.push({ nom: f.name, type: f.type, texte: f.text() });
        },
      });
    },
    { mode, annonce },
  );
}

async function ouvrirDepannage(page: Page): Promise<void> {
  await allerA(page, 'Réglages');
  await page.getByText('Informations de dépannage').click();
}

test.describe('informations de dépannage : libellés exacts', () => {
  test('« partage annoncé » n\'est plus présenté comme « accepté » ; aucun essai enregistré au départ', async ({ page }) => {
    await ouvrirAccueil(page);
    await simulerPartage(page, 'ok', true);
    await ouvrirDepannage(page);
    await page.getByRole('button', { name: 'Afficher les informations' }).click();
    const texte = await page.getByTestId('texte-depannage').innerText();
    expect(texte).toContain('annoncée possible pour un fichier .kombien');
    expect(texte).toContain('ce n\'est pas une garantie');
    expect(texte).not.toMatch(/accepté pour un fichier/);
    expect(texte).toContain('Dernier partage réel : aucun essai enregistré');
  });

  test('l\'ouverture par double-clic est annoncée « possible » sur ordinateur et « non prise en charge » sur un téléphone Android', async ({ page, isMobile }) => {
    await ouvrirAccueil(page);
    await ouvrirDepannage(page);
    await page.getByRole('button', { name: 'Afficher les informations' }).click();
    const texte = await page.getByTestId('texte-depannage').innerText();
    if (isMobile) {
      expect(texte).toContain('Ouverture d\'un fichier par double-clic : non prise en charge sur cet appareil');
    } else {
      expect(texte).toContain('Ouverture d\'un fichier par double-clic : possible avec ce navigateur');
    }
  });
});

test.describe('essai technique du partage (fichier texte, sans donnée)', () => {
  test('absent quand le navigateur ne sait pas partager', async ({ page }) => {
    await ouvrirAccueil(page);
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }));
    await ouvrirDepannage(page);
    await expect(page.getByRole('button', { name: 'Essayer le partage d\'un fichier texte' })).toHaveCount(0);
  });

  test('réussi : partage un petit fichier texte sans donnée personnelle et retient le résultat', async ({ page }) => {
    await ouvrirAccueil(page);
    await simulerPartage(page, 'ok');
    await nommerEspace(page, 'Madame Exemple Dupont');
    await ouvrirDepannage(page);
    await page.getByRole('button', { name: 'Essayer le partage d\'un fichier texte' }).click();
    await expect(page.getByText('Partage réussi', { exact: false })).toBeVisible();
    const essais = await page.evaluate(async () => {
      const liste = (window as unknown as { __essais: Array<{ nom: string; type: string; texte: Promise<string> }> }).__essais;
      return Promise.all(liste.map(async (e) => ({ nom: e.nom, type: e.type, texte: await e.texte })));
    });
    expect(essais).toHaveLength(1);
    expect(essais[0]).toMatchObject({ nom: 'essai-kombien.txt', type: 'text/plain' });
    expect(essais[0]!.texte).not.toContain('Dupont');
    await page.getByRole('button', { name: 'Afficher les informations' }).click();
    const rapport = await page.getByTestId('texte-depannage').innerText();
    expect(rapport).toMatch(/Dernier partage réel : \d{2}\/\d{2}\/\d{4} \d{2}:\d{2} · essai avec un fichier texte · réussi · \d+ ms/);
    expect(rapport).not.toContain('Dupont');
  });

  test('refusé : le nom de l\'erreur est affiché et retenu ; annulé : message dédié', async ({ page }) => {
    await ouvrirAccueil(page);
    await simulerPartage(page, 'refuse');
    await ouvrirDepannage(page);
    await page.getByRole('button', { name: 'Essayer le partage d\'un fichier texte' }).click();
    await expect(page.getByText('Partage refusé par le navigateur (NotAllowedError).')).toBeVisible();
    await page.getByRole('button', { name: 'Afficher les informations' }).click();
    await expect(page.getByTestId('texte-depannage')).toContainText('essai avec un fichier texte · refusé (NotAllowedError)');
    await simulerPartage(page, 'annule');
    await page.getByRole('button', { name: 'Essayer le partage d\'un fichier texte' }).click();
    await expect(page.getByText('Partage annulé', { exact: false })).toBeVisible();
    await expect(page.getByTestId('texte-depannage')).toContainText('essai avec un fichier texte · annulé');
  });

  test('l\'essai ne modifie rien : ni données, ni dernière sauvegarde', async ({ page }) => {
    await ouvrirAccueil(page);
    await simulerPartage(page, 'ok');
    await nommerEspace(page, 'Budget exemple');
    await ouvrirDepannage(page);
    await page.getByRole('button', { name: 'Essayer le partage d\'un fichier texte' }).click();
    await expect(page.getByText('Partage réussi', { exact: false })).toBeVisible();
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).not.toContainText('Dernière sauvegarde');
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });
});

test.describe('protection du sélecteur de fichiers (amélioration Android à préserver)', () => {
  test('le champ de choix du fichier garde ses propriétés : aucun filtre de types, étiquette, bouton visible, message de lecture', async ({ page }) => {
    await ouvrirAccueil(page);
    await ouvrirAction(page, 'Récupérer mes données');
    const champ = page.locator('#fichier-sauvegarde');
    await expect(champ).toHaveAttribute('type', 'file');
    await expect(champ).not.toHaveAttribute('accept', /.*/);
    await expect(champ).not.toHaveAttribute('capture', /.*/);
    await expect(champ).not.toHaveAttribute('multiple', /.*/);
    await expect(page.getByLabel('Choisir un fichier de sauvegarde')).toBeAttached();
    await expect(page.locator('label[for="fichier-sauvegarde"]')).toBeVisible();
    await expect(page.locator('label[for="fichier-sauvegarde"]')).toHaveText('Choisir un fichier de sauvegarde');
    await expect(page.getByText('Où est mon fichier ?')).toBeVisible();
  });

  test('un fichier qui n\'est pas une sauvegarde est refusé clairement, sans rien changer', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    await ouvrirAction(page, 'Récupérer mes données');
    await page.locator('#fichier-sauvegarde').setInputFiles({ name: 'essai.txt', mimeType: 'text/plain', buffer: Buffer.from('rien à voir') });
    await expect(page.getByRole('alert')).toContainText('n\'est pas une sauvegarde');
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });
});
