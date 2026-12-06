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

/** Ouvre une des trois actions de la page Sauvegarde. */
export async function ouvrirAction(
  page: Page,
  action: 'Sauvegarder mes données' | 'Transférer mes données' | 'Récupérer mes données',
): Promise<void> {
  await allerA(page, 'Sauvegarde');
  await page.getByRole('link', { name: new RegExp(`^${action}`) }).click();
}

/** Simule un appareil sans fenêtre « Enregistrer sous » (Android, Firefox, iPhone) : le fichier est alors téléchargé. */
export async function sansFenetreEnregistrerSous(page: Page): Promise<void> {
  await page.evaluate(() => {
    delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  });
}

/** Saisit le mot de passe de test (deux fois) et crée le fichier. */
export async function saisirMotDePasseEtCreer(page: Page, motDePasse: string = MOT_DE_PASSE): Promise<void> {
  await page.getByLabel('Mot de passe (8 caractères au minimum)').fill(motDePasse);
  await page.getByLabel('Confirmez le mot de passe').fill(motDePasse);
  await page.getByRole('button', { name: 'Créer le fichier' }).click();
  await expect(page.getByText(/^Votre fichier est prêt : (KOMBIEN|TEST|DEMO)-\d{2}-\d{2}-\d{2}-\d{2}h\d{2}\.kombien$/)).toBeVisible({
    timeout: 30_000,
  });
}

/** Crée une sauvegarde (action « Sauvegarder ») sans fenêtre « Enregistrer sous » et retourne le chemin du fichier téléchargé. */
export async function creerEtTelechargerSauvegarde(page: Page, chemin: string): Promise<string> {
  await allerA(page, 'Sauvegarde');
  await sansFenetreEnregistrerSous(page);
  await ouvrirAction(page, 'Sauvegarder mes données');
  await saisirMotDePasseEtCreer(page);
  const attente = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger le fichier' }).click();
  const telechargement = await attente;
  expect(telechargement.suggestedFilename()).toMatch(/^(KOMBIEN|TEST|DEMO)-\d{2}-\d{2}-\d{2}-\d{2}h\d{2}\.kombien$/);
  await telechargement.saveAs(chemin);
  await expect(page.getByText(/Le téléchargement de « .*\.kombien » est lancé\./)).toBeVisible();
  await page.getByRole('button', { name: 'Terminer' }).click();
  return chemin;
}

/** Restaure un fichier de sauvegarde dans l'espace actif (parcours complet : choix du fichier, mot de passe, confirmation). */
export async function restaurerDepuisFichier(page: Page, chemin: string, motDePasse: string = MOT_DE_PASSE): Promise<void> {
  await ouvrirAction(page, 'Récupérer mes données');
  await page.locator('#fichier-sauvegarde').setInputFiles(chemin);
  await page.getByLabel('Mot de passe de cette sauvegarde').fill(motDePasse);
  await page.getByRole('button', { name: 'Vérifier la sauvegarde' }).click();
  await expect(page.getByText('Mot de passe correct')).toBeVisible();
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page.getByText('La sauvegarde est restaurée.')).toBeVisible();
}
