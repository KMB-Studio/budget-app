import { expect, type Page } from '@playwright/test';

/** Mot de passe de test (données synthétiques uniquement). */
export const MOT_DE_PASSE = 'mot-de-passe-de-test';

/** Ouvre l'application et attend que l'écran d'accueil soit affiché. */
export async function ouvrirAccueil(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
}

export async function allerA(page: Page, nom: 'Accueil' | 'Sauvegarde' | 'Réglages'): Promise<void> {
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: nom }).click();
  await expect(page.getByRole('heading', { name: nom, level: 1 })).toBeVisible();
}

export async function nommerEspace(page: Page, nom: string): Promise<void> {
  await allerA(page, 'Réglages');
  await page.getByLabel('Nom de cet espace').fill(nom);
  await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
  await expect(page.getByText('Nom enregistré.')).toBeVisible();
  await expect(page.getByTestId('nom-espace')).toHaveText(nom);
}

export async function choisirEspace(page: Page, libelle: 'Mon budget' | 'Démonstration' | 'Test'): Promise<void> {
  await allerA(page, 'Réglages');
  const radio = page.getByRole('radio', { name: new RegExp(`^${libelle}`) });
  // « click » plutôt que « check » : l'écran se recharge entièrement au changement d'espace,
  // donc le bouton cliqué est remplacé par un nouveau avant que Playwright ne puisse le relire.
  await radio.click();
  await expect(page.getByRole('radio', { name: new RegExp(`^${libelle}`) })).toBeChecked();
}

/** Crée une sauvegarde et retourne le chemin du fichier téléchargé. */
export async function creerEtTelechargerSauvegarde(page: Page, chemin: string): Promise<string> {
  await allerA(page, 'Sauvegarde');
  await page.getByLabel('Mot de passe (8 caractères au minimum)').fill(MOT_DE_PASSE);
  await page.getByLabel('Confirmez le mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Créer la sauvegarde' }).click();
  await expect(page.getByText(/^Sauvegarde prête : budget-/)).toBeVisible({ timeout: 30_000 });
  const attente = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Enregistrer le fichier' }).click();
  const telechargement = await attente;
  await telechargement.saveAs(chemin);
  await expect(page.getByText('Fichier enregistré. Gardez-le en lieu sûr.')).toBeVisible();
  return chemin;
}

/** Restaure un fichier de sauvegarde dans l'espace actif (parcours complet : choix du fichier, mot de passe, confirmation). */
export async function restaurerDepuisFichier(page: Page, chemin: string, motDePasse: string = MOT_DE_PASSE): Promise<void> {
  await allerA(page, 'Sauvegarde');
  await page.locator('#fichier-sauvegarde').setInputFiles(chemin);
  await page.getByLabel('Mot de passe de cette sauvegarde').fill(motDePasse);
  await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
  await expect(page.getByText('Mot de passe correct')).toBeVisible();
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page.getByText('La sauvegarde est restaurée.')).toBeVisible();
}
