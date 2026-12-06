import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { allerA, choisirEspace, creerEtTelechargerSauvegarde, MOT_DE_PASSE, nommerEspace, ouvrirAccueil, ouvrirAction } from './utilitaires';

function dossierTemporaire(): string {
  return mkdtempSync(join(tmpdir(), 'kombien-e2e-'));
}

test.describe('sauvegarde chiffrée', () => {
  test('exige deux mots de passe identiques et assez longs', async ({ page }) => {
    await ouvrirAccueil(page);
    await ouvrirAction(page, 'Sauvegarder mes données');
    await page.getByLabel('Mot de passe (8 caractères au minimum)').fill('abcdefgh');
    await page.getByLabel('Confirmez le mot de passe').fill('abcdefgx');
    await page.getByRole('button', { name: 'Créer le fichier' }).click();
    await expect(page.getByRole('alert')).toContainText('Les deux mots de passe ne sont pas identiques.');
    await expect(page.getByRole('button', { name: 'Télécharger le fichier' })).toHaveCount(0);

    // Un mot de passe de moins de 8 caractères est refusé par le formulaire lui-même.
    await page.getByLabel('Mot de passe (8 caractères au minimum)').fill('court');
    await page.getByLabel('Confirmez le mot de passe').fill('court');
    await page.getByRole('button', { name: 'Créer le fichier' }).click();
    await expect(page.getByRole('button', { name: 'Télécharger le fichier' })).toHaveCount(0);
  });

  test('crée un fichier chiffré, le restaure, et permet d\'annuler la restauration', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget Exemple');
    const dossier = dossierTemporaire();
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossier, 'sauvegarde.kombien'));

    // Le fichier est bien chiffré : le nom saisi n'apparaît nulle part en clair.
    const texte = readFileSync(fichier, 'utf-8');
    expect(texte).toContain('"format": "kombien-sauvegarde"');
    expect(texte).toContain('"algorithme": "AES-256-GCM"');
    expect(texte).toContain('"iterations": 600000');
    expect(texte).not.toContain('Budget Exemple');
    expect(texte).not.toContain(MOT_DE_PASSE);

    // L'accueil affiche la date de la dernière sauvegarde.
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Dernière sauvegarde');
    await expect(page.getByRole('region', { name: 'Sauvegarde' }).getByText('OK')).toBeVisible();

    // On change les données, puis on restaure.
    await nommerEspace(page, 'Nom modifié après la sauvegarde');
    await ouvrirAction(page, 'Récupérer mes données');
    await page.locator('#fichier-sauvegarde').setInputFiles(fichier);
    await expect(page.getByText('Espace : Mon budget')).toBeVisible();

    // Mauvais mot de passe : refus clair, aucune donnée touchée.
    await page.getByLabel('Mot de passe de cette sauvegarde').fill('mauvais-mot-de-passe');
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByRole('alert')).toContainText('Mot de passe incorrect, ou fichier abîmé');
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié après la sauvegarde');

    // Bon mot de passe : aperçu, puis confirmation explicite.
    await page.getByLabel('Mot de passe de cette sauvegarde').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByText('Mot de passe correct')).toBeVisible();
    await expect(page.getByText(/va remplacer toutes les données actuelles de l'espace « Nom modifié après la sauvegarde »/)).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié après la sauvegarde');
    await page.getByRole('button', { name: 'Remplacer mes données' }).click();
    await expect(page.getByText('La sauvegarde est restaurée.')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget Exemple');

    // Annulation : les données d'avant la restauration reviennent.
    await page.getByRole('button', { name: 'Annuler la restauration' }).click();
    await expect(page.getByText('La restauration est annulée')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Nom modifié après la sauvegarde');
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toHaveCount(0);
  });

  test('refuse un fichier qui n\'est pas une sauvegarde', async ({ page }) => {
    await ouvrirAccueil(page);
    await ouvrirAction(page, 'Récupérer mes données');
    await page.locator('#fichier-sauvegarde').setInputFiles({
      name: 'photo.kombien',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('ceci n\'est pas du tout une sauvegarde'),
    });
    await expect(page.getByRole('alert')).toContainText('n\'est pas une sauvegarde KOMBIEN valide');
    await expect(page.getByRole('button', { name: 'Vérifier la sauvegarde' })).toHaveCount(0);
  });

  test('refuse une sauvegarde d\'un autre espace (démonstration vers budget réel)', async ({ page }) => {
    await ouvrirAccueil(page);
    await choisirEspace(page, 'Démonstration');
    const dossier = dossierTemporaire();
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossier, 'demo.kombien'));
    expect(readFileSync(fichier, 'utf-8')).toContain('"espace": "demo"');

    await page.getByRole('button', { name: 'Revenir à mon budget' }).click();
    await ouvrirAction(page, 'Récupérer mes données');
    await page.locator('#fichier-sauvegarde').setInputFiles(fichier);
    await expect(page.getByRole('alert')).toContainText('vient de l\'espace « Démonstration »');
    await expect(page.getByRole('alert')).toContainText('ne peut pas être restaurée dans « Mon budget »');
    await expect(page.getByRole('button', { name: 'Vérifier la sauvegarde' })).toHaveCount(0);
  });

  test('refuse un fichier dont l\'en-tête a été modifié à la main', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget Exemple');
    const dossier = dossierTemporaire();
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossier, 'original.kombien'));
    const objet = JSON.parse(readFileSync(fichier, 'utf-8')) as Record<string, unknown>;
    objet['creeLe'] = '2020-01-01T00:00:00.000Z';

    await ouvrirAction(page, 'Récupérer mes données');
    await page.locator('#fichier-sauvegarde').setInputFiles({
      name: 'modifie.kombien',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(JSON.stringify(objet)),
    });
    await page.getByLabel('Mot de passe de cette sauvegarde').fill(MOT_DE_PASSE);
    await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
    await expect(page.getByRole('alert')).toContainText('Mot de passe incorrect, ou fichier abîmé');
  });
});
