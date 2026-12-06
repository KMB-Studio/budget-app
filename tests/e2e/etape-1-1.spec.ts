import AxeBuilder from '@axe-core/playwright';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  allerA,
  ouvrirAction,
  choisirEspace,
  creerEtTelechargerSauvegarde,
  MOT_DE_PASSE,
  nommerEspace,
  ouvrirAccueil,
  restaurerDepuisFichier,
  sansFenetreEnregistrerSous,
} from './utilitaires';

// Étape 1.1 : corrections issues du bilan de l'étape 1 (identité, copies temporaires, suppression volontaire,
// mises à jour, mots de passe, accessibilité). Toutes les données sont inventées.

const JOUR = 24 * 60 * 60 * 1000;
const ADRESSE = 'http://localhost:4173/budget-app/';

function dossierTemporaire(): string {
  return mkdtempSync(join(tmpdir(), 'kombien-e2e-'));
}

/** Avance l'horloge du navigateur (sans attendre) puis recharge : simule un retour après une longue absence. */
async function revenirDansLongtemps(page: Page, jours: number): Promise<void> {
  await page.clock.setFixedTime(new Date(Date.now() + jours * JOUR));
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
}

test.describe('identité', () => {
  test('affiche le slogan officiel sur l\'accueil et le nom officiel dans la page', async ({ page }) => {
    await ouvrirAccueil(page);
    await expect(page.getByTestId('slogan')).toHaveText('Ton argent. Enfin clair.');
    await expect(page).toHaveTitle('KOMBIEN — gestion de budget');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /sans compte et sans lien avec votre banque/);
  });

  test('le mode sombre suit les couleurs du cahier : fond #151820, cartes #242832, texte blanc', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Réglages');
    await page.getByRole('radio', { name: 'Sombre' }).check();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(21, 24, 32)');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.getByRole('region', { name: 'Apparence' })).toHaveCSS('background-color', 'rgb(36, 40, 50)');
    await expect(page.locator('.aide').first()).toHaveCSS('color', 'rgb(196, 200, 208)');
  });
});

test.describe('réinitialisation du mode Test', () => {
  test('efface tout, y compris la date de dernière sauvegarde, sans toucher aux autres espaces', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget réel exemple');
    await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'reel.kombien'));

    await choisirEspace(page, 'Test');
    await nommerEspace(page, 'Mon test');
    await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'test.kombien'));
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Dernière sauvegarde');

    await allerA(page, 'Réglages');
    await page.getByRole('button', { name: 'Effacer les données de « Test »' }).click();
    await page.getByRole('button', { name: 'Oui, tout effacer' }).click();
    await expect(page.getByText('Les données de cet espace sont effacées.')).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Test');
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).not.toContainText('Dernière sauvegarde');

    // Le budget réel n'a rien perdu, ni son nom ni sa date de dernière sauvegarde.
    await page.getByRole('button', { name: 'Revenir à mon budget' }).click();
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget réel exemple');
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Dernière sauvegarde');
  });
});

test.describe('suppression volontaire de « Mon budget »', () => {
  test('demande une sauvegarde, exige le mot SUPPRIMER, puis efface sans toucher aux autres espaces ni au fichier de sauvegarde', async ({ page }) => {
    await ouvrirAccueil(page);
    await choisirEspace(page, 'Démonstration');
    await nommerEspace(page, 'Ma démo à garder');
    await page.getByRole('button', { name: 'Revenir à mon budget' }).click();
    await nommerEspace(page, 'Budget à supprimer');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'avant-suppression.kombien'));
    const contenuFichier = readFileSync(fichier, 'utf-8');

    await allerA(page, 'Réglages');
    await page.getByRole('button', { name: 'Effacer les données de « Mon budget »…' }).click();
    await expect(page.getByText('Cette action est définitive.')).toBeVisible();
    await expect(page.getByText(/Dernière sauvegarde :/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Créer une sauvegarde d\'abord' })).toBeVisible();

    // Garde-fou 1 : sans le mot, le bouton final reste bloqué.
    const confirmer = page.getByRole('button', { name: 'Supprimer définitivement mes données' });
    await expect(confirmer).toBeDisabled();
    await page.getByLabel('Pour confirmer, écrivez le mot SUPPRIMER').fill('SUPPRIME');
    await expect(confirmer).toBeDisabled();

    // Garde-fou 2 : on peut renoncer, rien n'a changé.
    await page.getByRole('button', { name: 'Ne rien supprimer' }).click();
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget à supprimer');
    await expect(page.getByRole('button', { name: 'Effacer les données de « Mon budget »…' })).toBeVisible();

    // Suppression confirmée.
    await page.getByRole('button', { name: 'Effacer les données de « Mon budget »…' }).click();
    await page.getByLabel('Pour confirmer, écrivez le mot SUPPRIMER').fill('supprimer');
    await expect(confirmer).toBeEnabled();
    await confirmer.click();
    await expect(page.getByText(/Toutes vos données ont été supprimées de cet appareil/)).toBeVisible();
    await expect(page.getByTestId('nom-espace')).toHaveText('Mon budget');
    await allerA(page, 'Accueil');
    await expect(page.getByRole('region', { name: 'Sauvegarde' })).toContainText('Il n\'y a rien à sauvegarder pour l\'instant.');

    // La démonstration est intacte ; le fichier enregistré aussi, et il permet de tout retrouver.
    await choisirEspace(page, 'Démonstration');
    await expect(page.getByTestId('nom-espace')).toHaveText('Ma démo à garder');
    await page.getByRole('button', { name: 'Revenir à mon budget' }).click();
    expect(readFileSync(fichier, 'utf-8')).toBe(contenuFichier);
    await restaurerDepuisFichier(page, fichier);
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget à supprimer');
  });

  test('efface aussi la copie de sécurité temporaire qui contenait les données supprimées', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Données du jour');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'sauvegarde.kombien'));
    await nommerEspace(page, 'Données modifiées');
    await restaurerDepuisFichier(page, fichier);
    await expect(page.getByRole('region', { name: 'Copie de sécurité temporaire' })).toContainText('faite avant une restauration');

    await allerA(page, 'Réglages');
    await page.getByRole('button', { name: 'Effacer les données de « Mon budget »…' }).click();
    await page.getByLabel('Pour confirmer, écrivez le mot SUPPRIMER').fill('SUPPRIMER');
    await page.getByRole('button', { name: 'Supprimer définitivement mes données' }).click();
    await expect(page.getByText(/Toutes vos données ont été supprimées/)).toBeVisible();

    await allerA(page, 'Sauvegarde');
    await expect(page.getByRole('region', { name: 'Copie de sécurité temporaire' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toHaveCount(0);
  });
});

test.describe('copies de sécurité temporaires', () => {
  test('sont visibles avec leur date de suppression, et distinctes de « Mes sauvegardes »', async ({ page }) => {
    await ouvrirAccueil(page);
    await allerA(page, 'Sauvegarde');
    await expect(page.getByRole('region', { name: 'Mes copies et ce que KOMBIEN peut supprimer' })).toContainText('ne le supprime, ne le modifie et ne le déplace jamais');
    await expect(page.getByRole('region', { name: 'Copie de sécurité temporaire' })).toHaveCount(0);

    await nommerEspace(page, 'Avant');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 's.kombien'));
    await nommerEspace(page, 'Après');
    await restaurerDepuisFichier(page, fichier);
    const carte = page.getByRole('region', { name: 'Copie de sécurité temporaire' });
    await expect(carte).toContainText('faite avant une restauration');
    await expect(carte).toContainText('Suppression automatique prévue le');
    await expect(carte.getByRole('button', { name: 'Annuler la restauration' })).toBeVisible();
  });

  test('peuvent être supprimées à la main, après confirmation', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Avant');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 's.kombien'));
    await restaurerDepuisFichier(page, fichier);
    const carte = page.getByRole('region', { name: 'Copie de sécurité temporaire' });
    await carte.getByRole('button', { name: 'Supprimer la copie temporaire' }).click();
    await carte.getByRole('button', { name: 'Non, la garder' }).click();
    await expect(carte.getByRole('button', { name: 'Supprimer la copie temporaire' })).toBeVisible();
    await carte.getByRole('button', { name: 'Supprimer la copie temporaire' }).click();
    await carte.getByRole('button', { name: 'Oui, supprimer la copie' }).click();
    await expect(carte).toContainText('La copie de sécurité temporaire est supprimée.');
    await expect(carte.getByRole('button', { name: 'Annuler la restauration' })).toHaveCount(0);
    // Les données, elles, n'ont pas bougé.
    await expect(page.getByTestId('nom-espace')).toHaveText('Avant');
  });

  test('sont supprimées au retour dans l\'application après 31 jours de fermeture, jamais les fichiers enregistrés', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'garde.kombien'));
    const avant = readFileSync(fichier, 'utf-8');
    const tailleAvant = statSync(fichier).size;
    await restaurerDepuisFichier(page, fichier);
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toBeVisible();

    // 29 jours plus tard : la copie est toujours là.
    await revenirDansLongtemps(page, 29);
    await allerA(page, 'Sauvegarde');
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toBeVisible();

    // 31 jours plus tard (application fermée entre-temps) : elle a disparu dès le retour.
    await revenirDansLongtemps(page, 31);
    await allerA(page, 'Sauvegarde');
    await expect(page.getByRole('region', { name: 'Copie de sécurité temporaire' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toHaveCount(0);

    // Le fichier que l'utilisateur a enregistré n'a pas bougé et reste restaurable, des mois plus tard.
    expect(existsSync(fichier)).toBe(true);
    expect(statSync(fichier).size).toBe(tailleAvant);
    expect(readFileSync(fichier, 'utf-8')).toBe(avant);
    await nommerEspace(page, 'Nom changé');
    await restaurerDepuisFichier(page, fichier);
    await expect(page.getByTestId('nom-espace')).toHaveText('Budget exemple');
  });

  test('sont aussi supprimées quand on revient dans l\'application déjà ouverte (sans la recharger)', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'garde.kombien'));
    await restaurerDepuisFichier(page, fichier);
    await expect(page.getByRole('button', { name: 'Annuler la restauration' })).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { __sansRechargement: boolean }).__sansRechargement = true;
    });

    // L'application reste ouverte en arrière-plan 31 jours, puis revient au premier plan.
    await page.clock.setFixedTime(new Date(Date.now() + 31 * JOUR));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('region', { name: 'Copie de sécurité temporaire' })).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __sansRechargement?: boolean }).__sansRechargement)).toBe(true);
  });
});

test.describe('mots de passe de sauvegarde', () => {
  test('indiquent la robustesse en toutes lettres, rappellent de ne pas envoyer le mot de passe, sans bloquer au-delà de 8 caractères', async ({ page }) => {
    await ouvrirAccueil(page);
    await sansFenetreEnregistrerSous(page);
    await ouvrirAction(page, 'Sauvegarder mes données');
    const champ = page.getByLabel('Mot de passe (8 caractères au minimum)');
    const indicateur = page.getByTestId('robustesse');
    await expect(indicateur).toHaveCount(0);
    await champ.fill('court');
    await expect(indicateur).toContainText('Robustesse du mot de passe : trop court');
    await champ.fill('chocolat');
    await expect(indicateur).toContainText('faible');
    await champ.fill('trois chats verts dansent');
    await expect(indicateur).toContainText('solide');
    await expect(page.getByText(/Ne joignez jamais le mot de passe au fichier/).first()).toBeVisible();
    await expect(page.getByText(/Astuce : une phrase de quelques mots/)).toBeVisible();

    // Un mot de passe « faible » mais de 8 caractères ou plus reste accepté.
    await champ.fill('chocolat');
    await page.getByLabel('Confirmez le mot de passe').fill('chocolat');
    await page.getByRole('button', { name: 'Créer le fichier' }).click();
    await expect(page.getByText(/^Votre fichier est prêt : KOMBIEN-/)).toBeVisible({ timeout: 30_000 });
    const attente = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le fichier' }).click();
    await attente;
    await expect(page.getByText('Gardez bien votre mot de passe : sans lui, personne ne pourra rouvrir ce fichier.')).toBeVisible();
  });
});

test.describe('autre appareil et mises à jour', () => {
  test('un appareil vierge restaure un fichier créé sur un autre appareil', async ({ browser }) => {
    const appareilA = await browser.newContext();
    const pageA = await appareilA.newPage();
    await pageA.goto(ADRESSE);
    await expect(pageA.getByRole('heading', { name: 'Accueil', level: 1 })).toBeVisible();
    await nommerEspace(pageA, 'Budget de l\'appareil A');
    const fichier = await creerEtTelechargerSauvegarde(pageA, join(dossierTemporaire(), 'transfert.kombien'));
    await appareilA.close();

    // Appareil B : navigateur entièrement vierge (aucune donnée en commun).
    const appareilB = await browser.newContext();
    const pageB = await appareilB.newPage();
    await pageB.goto(ADRESSE);
    await expect(pageB.getByTestId('nom-espace')).toHaveText('Mon budget');
    await restaurerDepuisFichier(pageB, fichier);
    await expect(pageB.getByTestId('nom-espace')).toHaveText('Budget de l\'appareil A');
    await appareilB.close();
  });

  test('refuse, sans rien modifier, des données enregistrées par une version plus récente', async ({ page }) => {
    // On prépare une base « du futur » sans démarrer l'application (page de l'icône : même adresse, aucun script).
    await page.goto('./icons/icon.svg');
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const requete = indexedDB.open('kombien-reel', 20); // Dexie multiplie par 10 : « version 2 »
          requete.onupgradeneeded = () => {
            const magasin = requete.result.createObjectStore('parametres', { keyPath: 'cle' });
            magasin.put({ cle: 'nomAffiche', valeur: 'Données du futur' });
          };
          requete.onsuccess = () => {
            requete.result.close();
            resolve();
          };
          requete.onerror = () => reject(requete.error);
        }),
    );

    await page.goto('./');
    await expect(page.getByRole('alert')).toContainText('version plus récente');
    await expect(page.getByRole('heading', { name: 'Accueil', level: 1 })).toHaveCount(0);

    // Rien n'a été modifié : même version, mêmes données.
    await page.goto('./icons/icon.svg');
    const etat = await page.evaluate(
      () =>
        new Promise<{ version: number; nom: unknown }>((resolve, reject) => {
          const requete = indexedDB.open('kombien-reel');
          requete.onsuccess = () => {
            const base = requete.result;
            const lecture = base.transaction('parametres').objectStore('parametres').get('nomAffiche');
            lecture.onsuccess = () => {
              const version = base.version;
              base.close();
              resolve({ version, nom: lecture.result?.valeur });
            };
            lecture.onerror = () => reject(lecture.error);
          };
          requete.onerror = () => reject(requete.error);
        }),
    );
    expect(etat).toEqual({ version: 20, nom: 'Données du futur' });
  });
});

test.describe('accessibilité automatique (axe-core)', () => {
  const ECRANS: Array<{ nom: string; aller: (page: Page) => Promise<void> }> = [
    { nom: 'Accueil', aller: async () => undefined },
    { nom: 'Sauvegarde', aller: (page) => allerA(page, 'Sauvegarde') },
    { nom: 'Réglages', aller: (page) => allerA(page, 'Réglages') },
  ];

  async function controler(page: Page): Promise<void> {
    const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const resume = resultat.violations.map((v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
    expect(resume, 'anomalies d\'accessibilité').toEqual([]);
  }

  for (const theme of ['Clair', 'Sombre'] as const) {
    for (const ecran of ECRANS) {
      test(`${ecran.nom}, thème ${theme.toLowerCase()} : aucune anomalie bloquante`, async ({ page }) => {
        await ouvrirAccueil(page);
        await allerA(page, 'Réglages');
        await page.getByRole('radio', { name: theme }).check();
        await ecran.aller(page);
        await controler(page);
      });
    }
  }

  test('le contrôle sait échouer : une image sans texte alternatif est bien signalée', async ({ page }) => {
    await ouvrirAccueil(page);
    await page.evaluate(() => {
      const image = document.createElement('img');
      image.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
      document.querySelector('main')?.append(image);
    });
    const resultat = await new AxeBuilder({ page }).withTags(['wcag2a']).analyze();
    expect(resultat.violations.map((v) => v.id)).toContain('image-alt');
  });

  test('écrans ouverts (mot de passe saisi, suppression des données, copie temporaire, espace de test)', async ({ page }) => {
    await ouvrirAccueil(page);
    await nommerEspace(page, 'Budget exemple');
    const fichier = await creerEtTelechargerSauvegarde(page, join(dossierTemporaire(), 'a11y.kombien'));
    await restaurerDepuisFichier(page, fichier);
    await controler(page); // fin de la récupération, avec la copie temporaire
    await ouvrirAction(page, 'Sauvegarder mes données');
    await page.getByLabel('Mot de passe (8 caractères au minimum)').fill('chocolat');
    await controler(page); // création du fichier avec l'indicateur de robustesse
    await allerA(page, 'Sauvegarde');
    await controler(page); // les trois actions, la copie temporaire et les familles de copies

    await allerA(page, 'Réglages');
    await page.getByRole('button', { name: 'Effacer les données de « Mon budget »…' }).click();
    await controler(page);

    await choisirEspace(page, 'Test');
    await controler(page); // bandeau « test » et réinitialisation
    for (const theme of ['Sombre']) {
      await page.getByRole('radio', { name: theme }).check();
      await controler(page);
    }
  });
});

// Le mot de passe de test est le même pour tous les essais.
test('rappel : le mot de passe de test est inventé', () => {
  expect(MOT_DE_PASSE).toBe('mot-de-passe-de-test');
});
