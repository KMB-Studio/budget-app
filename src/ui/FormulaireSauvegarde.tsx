// Création d'un fichier de sauvegarde chiffré en trois étapes : mot de passe → préparation → rangement ou envoi.
// Utilisé par « Sauvegarder mes données », « Transférer mes données » et l'écran de mise à jour des données.

import { useContext, useMemo, useState } from 'preact/hooks';
import { messagePourUtilisateur } from '../backup/errors';
import type { ResultatSauvegarde } from '../backup/export';
import { LONGUEUR_MIN_MOT_DE_PASSE } from '../backup/format';
import { evaluerMotDePasse } from '../backup/mot-de-passe';
import { fr } from '../i18n/fr';
import { detecterPlateforme } from '../platform/capabilities';
import { Alerte, ChampMotDePasse, EtapeTitre } from './composants';
import { Contexte } from './contexte';
import {
  choisirMoyen,
  creerFichier,
  enregistrerFichier,
  moyensDisponibles,
  type Action,
  type Moyen,
  type ResultatEnregistrement,
} from './enregistrer-fichier';

/** Résumé lisible : « 12 éléments » (les noms de tables techniques ne sont pas montrés). */
export function decrire(resume: Record<string, number>): string {
  const total = Object.values(resume).reduce((somme, n) => somme + n, 0);
  return total === 0 ? fr.sauvegarde.aucunContenu : fr.sauvegarde.elements(total);
}

type Phase = 'mot-de-passe' | 'preparation' | 'pret' | 'termine';

function libelleBouton(action: Action, moyen: Moyen): string {
  const b = fr.sauvegarde.boutons;
  if (moyen === 'fenetre') {
    return b.fenetre;
  }
  if (moyen === 'partage') {
    return action === 'sauvegarder' ? b.partageSauvegarde : b.partageEnvoi;
  }
  return b.telechargement;
}

function aideAvantClic(action: Action, moyen: Moyen, plateforme: ReturnType<typeof detecterPlateforme>): string {
  const a = fr.sauvegarde.avantClic;
  if (moyen === 'fenetre') {
    return a.fenetre;
  }
  if (moyen === 'partage') {
    return action === 'sauvegarder' ? a.partageSauvegarde : a.partageEnvoi;
  }
  return a.telechargement[plateforme];
}

export function FormulaireSauvegarde({
  action,
  creer,
  surEnregistre,
  surRetour,
}: {
  action: Action;
  /** Crée le fichier chiffré à partir du mot de passe saisi. */
  creer: (motDePasse: string) => Promise<ResultatSauvegarde>;
  /** Appelé une fois le fichier rangé (ou le téléchargement lancé), jamais après une annulation. */
  surEnregistre?: (resultat: ResultatEnregistrement) => Promise<void> | void;
  /** Bouton « Retour » (étape 1) et « Terminer » (fin). */
  surRetour?: () => void;
}) {
  const t = fr.sauvegarde;
  const ctx = useContext(Contexte);
  const plateforme = ctx?.plateforme ?? detecterPlateforme();
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [afficher, setAfficher] = useState(false);
  const [phase, setPhase] = useState<Phase>('mot-de-passe');
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatSauvegarde | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [rangement, setRangement] = useState<ResultatEnregistrement | null>(null);
  const [relance, setRelance] = useState(false);

  const niveau = evaluerMotDePasse(motDePasse);
  const fichier = useMemo(() => (resultat ? creerFichier(resultat.texte, resultat.nomFichier) : null), [resultat]);
  const moyen: Moyen | null = useMemo(
    () => (fichier ? choisirMoyen(action, moyensDisponibles(fichier), plateforme) : null),
    [fichier, action, plateforme],
  );

  const lancer = async (evenement: Event): Promise<void> => {
    evenement.preventDefault();
    setErreur(null);
    if (motDePasse !== confirmation) {
      setErreur(t.motsDePasseDifferents);
      return;
    }
    setPhase('preparation');
    try {
      setResultat(await creer(motDePasse));
      setMotDePasse('');
      setConfirmation('');
      setPhase('pret');
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
      setPhase('mot-de-passe');
    }
  };

  const ranger = async (moyenDemande: Moyen): Promise<void> => {
    if (!fichier || enCours) {
      return;
    }
    // Un seul clic = une seule action : le bouton est bloqué pendant l'opération, avec un retour immédiat.
    setEnCours(true);
    setMessage(t.enregistrementEnCours);
    setRelance(false);
    try {
      const issue = await enregistrerFichier(fichier, moyenDemande);
      if (issue.issue === 'annule') {
        setMessage(t.annule);
        return;
      }
      setMessage(null);
      setRangement(issue);
      setRelance(phase === 'termine');
      await surEnregistre?.(issue);
      setPhase('termine');
    } finally {
      setEnCours(false);
    }
  };

  if (phase === 'termine' && rangement && resultat) {
    const lieu = t.fini.lieux[plateforme];
    return (
      <div>
        <EtapeTitre numero={3} total={3} titre={t.termineTitre} />
        <Alerte type="succes" role="status">
          <p>
            <strong>
              {rangement.issue === 'enregistre'
                ? t.fini.fenetre(rangement.nom)
                : rangement.issue === 'lance'
                  ? t.fini.telechargement(rangement.nom, lieu)
                  : action === 'sauvegarder'
                    ? t.fini.partageSauvegarde
                    : t.fini.partageEnvoi}
            </strong>
          </p>
          {rangement.issue !== 'enregistre' ? <p>{t.fini.verifier}</p> : null}
        </Alerte>
        {rangement.issue === 'lance' ? (
          <div>
            {relance ? (
              <Alerte type="info" role="status">
                {t.fini.relance}
              </Alerte>
            ) : null}
            <p class="aide">{t.fini.rienVu}</p>
            <div class="actions">
              <button type="button" class="secondaire" disabled={enCours} onClick={() => void ranger('telechargement')}>
                {t.fini.reessayer}
              </button>
            </div>
          </div>
        ) : null}
        <p>{t.fini.gardezMotDePasse}</p>
        {action === 'transferer' ? <p>{t.fini.suiteTransfert}</p> : null}
        {surRetour ? (
          <div class="actions">
            <button type="button" onClick={surRetour}>
              {t.fini.terminer}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  if (phase === 'preparation') {
    return (
      <div>
        <EtapeTitre numero={2} total={3} titre={t.etapePreparation} />
        <Alerte type="info" role="status">
          {t.creationEnCours}
        </Alerte>
      </div>
    );
  }

  if (phase === 'pret' && resultat && moyen) {
    const repli = action === 'transferer' && moyen === 'telechargement';
    return (
      <div>
        <EtapeTitre numero={3} total={3} titre={action === 'sauvegarder' ? t.etapeRanger : t.etapeEnvoyer} />
        <Alerte type="succes" role="status">
          <p>
            <strong>{t.pret(resultat.nomFichier)}</strong>
          </p>
          <p>{t.contient(decrire(resultat.resume))}</p>
        </Alerte>
        {repli ? (
          <ol>
            {t.repliTransfert.map((ligne) => (
              <li key={ligne}>{ligne}</li>
            ))}
          </ol>
        ) : null}
        <p class="aide">{aideAvantClic(action, moyen, plateforme)}</p>
        <div class="actions">
          <button type="button" disabled={enCours} onClick={() => void ranger(moyen)}>
            {libelleBouton(action, moyen)}
          </button>
        </div>
        {message ? (
          <Alerte type="info" role="status">
            {message}
          </Alerte>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <EtapeTitre numero={1} total={3} titre={t.etapeMotDePasse} />
      <p>{action === 'sauvegarder' ? t.introSauvegarder : t.introTransferer}</p>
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
          <button type="submit">{t.boutonCreer}</button>
          {surRetour ? (
            <button type="button" class="secondaire" onClick={surRetour}>
              {t.retour}
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
