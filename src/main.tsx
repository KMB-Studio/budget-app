import { render } from 'preact';
import { App, chargerEtatInitial } from './app';
import { fr } from './i18n/fr';
import { lireEspaceActif } from './storage/preferences';
import { appliquerApparence } from './ui/apparence';
import { EcranErreur } from './ui/Layout';
import './ui/styles.css';

async function demarrer(): Promise<void> {
  const racine = document.getElementById('app');
  if (!racine) {
    return;
  }
  try {
    const espace = await lireEspaceActif();
    const initial = await chargerEtatInitial(espace);
    appliquerApparence(initial.theme, initial.tailleTexte);
    racine.textContent = '';
    render(<App initial={initial} />, racine);
  } catch {
    // Stockage impossible (navigation privée stricte, disque plein, blocage du navigateur…).
    racine.textContent = '';
    render(<EcranErreur message={fr.etat.erreurDemarrage} />, racine);
  }
}

void demarrer();
