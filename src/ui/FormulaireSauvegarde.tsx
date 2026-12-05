// Formulaire de création d'une sauvegarde chiffrée (mot de passe, robustesse, enregistrement du fichier).
// Utilisé par la page « Sauvegarde » et par l'écran de mise à jour des données.

import { useState } from 'preact/hooks';
import { messagePourUtilisateur } from '../backup/errors';
import type { ResultatSauvegarde } from '../backup/export';
import { LONGUEUR_MIN_MOT_DE_PASSE } from '../backup/format';
import { evaluerMotDePasse } from '../backup/mot-de-passe';
import { fr } from '../i18n/fr';
import { Alerte, ChampMotDePasse } from './composants';
import { enregistrerFichier } from './enregistrer-fichier';

/** Résumé lisible : « 12 éléments » (les noms de tables techniques ne sont pas montrés). */
export function decrire(resume: Record<string, number>): string {
  const total = Object.values(resume).reduce((somme, n) => somme + n, 0);
  return total === 0 ? fr.sauvegarde.aucunContenu : fr.sauvegarde.elements(total);
}

export function FormulaireSauvegarde({
  creer,
  surEnregistre,
}: {
  /** Crée le fichier chiffré à partir du mot de passe saisi. */
  creer: (motDePasse: string) => Promise<ResultatSauvegarde>;
  /** Appelé une fois le fichier enregistré par l'utilisateur. */
  surEnregistre?: () => Promise<void> | void;
}) {
  const t = fr.sauvegarde;
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [afficher, setAfficher] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatSauvegarde | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rappelEnvoi, setRappelEnvoi] = useState(false);

  const niveau = evaluerMotDePasse(motDePasse);

  const lancer = async (evenement: Event): Promise<void> => {
    evenement.preventDefault();
    setErreur(null);
    setMessage(null);
    setRappelEnvoi(false);
    setResultat(null);
    if (motDePasse !== confirmation) {
      setErreur(t.motsDePasseDifferents);
      return;
    }
    setEnCours(true);
    try {
      setResultat(await creer(motDePasse));
      setMotDePasse('');
      setConfirmation('');
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
    } finally {
      setEnCours(false);
    }
  };

  const enregistrer = async (): Promise<void> => {
    if (!resultat) {
      return;
    }
    setMessage(null);
    const issue = await enregistrerFichier(resultat.texte, resultat.nomFichier);
    if (issue === 'enregistre') {
      await surEnregistre?.();
      setMessage(t.enregistreOk);
      setRappelEnvoi(true);
    } else {
      setMessage(t.enregistreAnnule);
    }
  };

  return (
    <div>
      <Alerte type="attention">
        <strong>{t.alerteMotDePasse}</strong>
      </Alerte>
      <form onSubmit={(e) => void lancer(e)}>
        <div class="champ">
          <label for="mdp-creation">{t.motDePasse}</label>
          <ChampMotDePasse
            id="mdp-creation"
            valeur={motDePasse}
            afficher={afficher}
            autocomplete="new-password"
            minLength={LONGUEUR_MIN_MOT_DE_PASSE}
            surChangement={setMotDePasse}
          />
          {motDePasse !== '' ? (
            <p class={`robustesse ${niveau}`} role="status" data-testid="robustesse">
              <span aria-hidden="true">{t.symbolesRobustesse[niveau]} </span>
              <strong>
                {t.robustesse} : {t.niveauxRobustesse[niveau]}
              </strong>
            </p>
          ) : null}
          <p class="aide">{t.conseilPhrase}</p>
        </div>
        <div class="champ">
          <label for="mdp-confirmation">{t.confirmation}</label>
          <ChampMotDePasse
            id="mdp-confirmation"
            valeur={confirmation}
            afficher={afficher}
            autocomplete="new-password"
            surChangement={setConfirmation}
          />
        </div>
        <label class="case">
          <input type="checkbox" checked={afficher} onChange={(e) => setAfficher((e.target as HTMLInputElement).checked)} />
          {t.afficher}
        </label>
        <p class="aide">{t.rappelEnvoi}</p>
        {erreur ? (
          <Alerte type="danger" role="alert">
            {erreur}
          </Alerte>
        ) : null}
        <div class="actions">
          <button type="submit" disabled={enCours}>
            {t.boutonCreer}
          </button>
        </div>
      </form>
      {enCours ? (
        <Alerte type="info" role="status">
          {t.creationEnCours}
        </Alerte>
      ) : null}
      {resultat ? (
        <Alerte type="succes" role="status">
          <p>
            <strong>{t.pret(resultat.nomFichier)}</strong>
          </p>
          <p>{t.contient(decrire(resultat.resume))}</p>
          <div class="actions">
            <button type="button" onClick={() => void enregistrer()}>
              {t.boutonEnregistrer}
            </button>
          </div>
        </Alerte>
      ) : null}
      {message ? (
        <Alerte type="info" role="status">
          {message}
          {rappelEnvoi ? <p>{t.enregistreRappel}</p> : null}
        </Alerte>
      ) : null}
    </div>
  );
}
