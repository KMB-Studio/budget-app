// Enregistrement d'un fichier de sauvegarde sur l'appareil.
// Sur téléphone, on ouvre la feuille de partage (« Enregistrer dans Fichiers », messagerie…).
// Ailleurs, on déclenche un téléchargement classique.

import { peutPartagerUnFichier } from '../platform/capabilities';

export type ResultatEnregistrement = 'enregistre' | 'annule';

export async function enregistrerFichier(texte: string, nomFichier: string): Promise<ResultatEnregistrement> {
  const fichier = new File([texte], nomFichier, { type: 'application/octet-stream' });

  if (peutPartagerUnFichier(fichier)) {
    try {
      await navigator.share({ files: [fichier], title: nomFichier });
      return 'enregistre';
    } catch (erreur) {
      if (erreur instanceof DOMException && erreur.name === 'AbortError') {
        return 'annule';
      }
      // Autre problème de partage : on retombe sur le téléchargement classique.
    }
  }

  const adresse = URL.createObjectURL(fichier);
  const lien = document.createElement('a');
  lien.href = adresse;
  lien.download = nomFichier;
  lien.rel = 'noopener';
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  window.setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
  return 'enregistre';
}
