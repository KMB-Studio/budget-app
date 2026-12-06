// Écran affiché au démarrage quand les données de « Mon budget » doivent être mises à jour
// vers une nouvelle structure (cahier des charges §15 : « sauvegarde proposée avant migration »).
// Il n'apparaît qu'à partir de la première vraie migration (étape 3) : aucune n'existe pour l'instant.

import { useState } from 'preact/hooks';
import { JOURS_CONSERVATION_COPIES_TEMPORAIRES } from '../config/app-config';
import { messagePourUtilisateur } from '../backup/errors';
import { creerSauvegardeDepuisContenu } from '../backup/export';
import { fr } from '../i18n/fr';
import { ecrireDerniereSauvegarde } from '../storage/preferences';
import { lireContenuAvantMigration } from '../storage/migration-donnees';
import { ESPACES } from '../storage/spaces';
import { Alerte } from './composants';
import { FormulaireSauvegarde } from './FormulaireSauvegarde';

export function EcranMigration({ surMiseAJour }: { surMiseAJour: () => Promise<void> }) {
  const t = fr.migration;
  const [montrerSauvegarde, setMontrerSauvegarde] = useState(false);
  const [sauvegardeFaite, setSauvegardeFaite] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const mettreAJour = async (): Promise<void> => {
    setErreur(null);
    setEnCours(true);
    try {
      await surMiseAJour();
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
      setEnCours(false);
    }
  };

  return (
    <div class="plein-ecran">
      <div>
        <h1>{fr.appNom}</h1>
        <section class="carte" aria-label={t.titre}>
          <h2>{t.titre}</h2>
          <p>{t.texte}</p>
          <p>{t.sauvegardeConseil}</p>
          <p class="aide">{t.copieAuto(JOURS_CONSERVATION_COPIES_TEMPORAIRES)}</p>

          {sauvegardeFaite ? (
            <Alerte type="succes" role="status">
              {t.sauvegardeFaite}
            </Alerte>
          ) : montrerSauvegarde ? (
            <FormulaireSauvegarde
              action="sauvegarder"
              creer={async (motDePasse) =>
                creerSauvegardeDepuisContenu(
                  await lireContenuAvantMigration(ESPACES.reel.nomBase),
                  'reel',
                  motDePasse,
                )
              }
              surEnregistre={async () => {
                await ecrireDerniereSauvegarde('reel', new Date().toISOString());
                setSauvegardeFaite(true);
              }}
            />
          ) : (
            <div class="actions">
              <button type="button" class="secondaire" disabled={enCours} onClick={() => setMontrerSauvegarde(true)}>
                {t.boutonSauvegarder}
              </button>
            </div>
          )}

          {erreur ? (
            <Alerte type="danger" role="alert">
              <strong>{t.erreurTitre}</strong>
              <p>{erreur}</p>
            </Alerte>
          ) : null}
          {enCours ? (
            <Alerte type="info" role="status">
              {t.enCours}
            </Alerte>
          ) : null}
          <div class="actions">
            <button type="button" disabled={enCours} onClick={() => void mettreAJour()}>
              {t.boutonMettreAJour}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
