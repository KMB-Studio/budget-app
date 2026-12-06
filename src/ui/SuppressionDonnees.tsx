// Suppression volontaire des données de « Mon budget » (cahier des charges §15).
// Trois garde-fous : une sauvegarde est conseillée d'abord, il faut écrire un mot, et l'action est annulable
// à chaque étape tant qu'on n'a pas cliqué sur le bouton final.

import { useContext, useState } from 'preact/hooks';
import { fr } from '../i18n/fr';
import { confirmationSuppressionValide, ESPACES, MOT_CONFIRMATION_SUPPRESSION, supprimerDonneesReelles } from '../storage/spaces';
import { Alerte } from './composants';
import { Contexte } from './contexte';
import { formaterDateHeure } from './dates';
import { adresseRoute } from './route';

export function SuppressionDonnees() {
  const ctx = useContext(Contexte)!;
  const t = fr.suppression;
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const fermer = (): void => {
    setOuvert(false);
    setSaisie('');
    setErreur(null);
  };

  const supprimer = async (): Promise<void> => {
    setErreur(null);
    setEnCours(true);
    try {
      await supprimerDonneesReelles(saisie);
      await ctx.rafraichirDonnees();
      ctx.copiesChangees();
      fermer();
      setMessage(t.terminee);
    } catch {
      setErreur(t.echec);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <section class="carte carte-danger" aria-label={t.titre(ESPACES.reel.libelle)}>
      <h2>{t.titre(ESPACES.reel.libelle)}</h2>
      {message ? (
        <Alerte type="succes" role="status">
          {message}
        </Alerte>
      ) : null}
      {!ouvert ? (
        <div>
          <p>{t.texte(ctx.nomAffiche)}</p>
          <div class="actions">
            <button
              type="button"
              class="secondaire"
              onClick={() => {
                setMessage(null);
                setOuvert(true);
              }}
            >
              {t.bouton(ESPACES.reel.libelle)}
            </button>
          </div>
        </div>
      ) : (
        <div>
          <Alerte type="danger">
            <strong>{t.avertissement(ctx.nomAffiche)}</strong>
          </Alerte>
          <p>{t.sauvegardeAvant}</p>
          <p>
            <strong>{ctx.derniereSauvegarde ? t.derniere(formaterDateHeure(ctx.derniereSauvegarde)) : t.aucuneSauvegarde}</strong>
          </p>
          <div class="actions">
            <a class="bouton secondaire" href={adresseRoute('sauvegarde')}>
              {t.boutonSauvegarder}
            </a>
          </div>
          <p class="aide">{t.fichiersEnregistres}</p>
          <div class="champ">
            <label for="confirmation-suppression">{t.champ(MOT_CONFIRMATION_SUPPRESSION)}</label>
            <input
              id="confirmation-suppression"
              type="text"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck={false}
              value={saisie}
              onInput={(e) => setSaisie((e.target as HTMLInputElement).value)}
            />
          </div>
          {erreur ? (
            <Alerte type="danger" role="alert">
              {erreur}
            </Alerte>
          ) : null}
          <div class="actions">
            <button
              type="button"
              class="danger"
              disabled={enCours || !confirmationSuppressionValide(saisie)}
              onClick={() => void supprimer()}
            >
              {t.boutonConfirmer}
            </button>
            <button type="button" class="secondaire" disabled={enCours} onClick={fermer}>
              {t.boutonAnnuler}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
