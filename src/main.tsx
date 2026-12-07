import { render } from 'preact';
import { App, chargerEtatInitial } from './app';
import { ErreurSauvegarde, messagePourUtilisateur } from './backup/errors';
import { fr } from './i18n/fr';
import { purgerCopiesPerimees } from './storage/copies';
import { installerReceptionFichiers, installerReceptionPartage } from './platform/fichier-recu';
import { diagnostiquerEspaces, migrerEspace } from './storage/migration-donnees';
import { lireEspaceActif } from './storage/preferences';
import { ouvrirMeta, type IdEspace } from './storage/spaces';
import { appliquerApparence } from './ui/apparence';
import { EcranMigration } from './ui/EcranMigration';
import { EcranErreur } from './ui/Layout';
import './ui/styles.css';

/** Zone d'affichage de l'application, vidée (l'écran précédent est proprement retiré d'abord). */
function racine(): HTMLElement | null {
  const element = document.getElementById('app');
  if (element) {
    render(null, element);
    element.textContent = '';
  }
  return element;
}

/** Met à jour les espaces de démonstration et de test sans rien demander : leur contenu n'a rien de réel. */
async function migrerEspacesSansDonneesReelles(): Promise<void> {
  for (const espace of ['demo', 'test'] as IdEspace[]) {
    try {
      await migrerEspace(espace);
    } catch {
      // On ne bloque jamais le budget réel à cause de la démonstration ou du test.
    }
  }
}

async function demarrer(): Promise<void> {
  if (!document.getElementById('app')) {
    return;
  }
  try {
    // 1. Nettoyage des copies de sécurité temporaires périmées (même après une très longue fermeture).
    await purgerCopiesPerimees(ouvrirMeta()).catch(() => undefined);

    // 2. Les données de l'appareil viennent-elles d'une version plus récente, ou faut-il les mettre à jour ?
    const diagnostics = await diagnostiquerEspaces();
    if (Object.values(diagnostics).some((d) => d.statut === 'trop-recente')) {
      // On n'ouvre rien et on ne modifie rien : les données sont protégées.
      render(<EcranErreur message={messagePourUtilisateur(new ErreurSauvegarde('DONNEES_TROP_RECENTES'))} />, racine()!);
      return;
    }
    if (diagnostics.reel.statut === 'a-migrer') {
      // Le budget réel : l'utilisateur peut d'abord faire une sauvegarde (copie de sécurité faite dans tous les cas).
      render(
        <EcranMigration
          surMiseAJour={async () => {
            await migrerEspace('reel');
            await migrerEspacesSansDonneesReelles();
            await lancer();
          }}
        />,
        racine()!,
      );
      return;
    }
    await migrerEspacesSansDonneesReelles();
    await lancer();
  } catch {
    // Stockage impossible (navigation privée stricte, disque plein, blocage du navigateur…).
    render(<EcranErreur message={fr.etat.erreurDemarrage} />, racine()!);
  }
}

async function lancer(): Promise<void> {
  const espace = await lireEspaceActif();
  const initial = await chargerEtatInitial(espace);
  appliquerApparence(initial.theme, initial.tailleTexte);
  render(<App initial={initial} />, racine()!);
}

// La réception d'un fichier ouvert par le système (double-clic) est branchée avant tout affichage : rien n'est perdu.
installerReceptionFichiers();
void installerReceptionPartage();
void demarrer();
