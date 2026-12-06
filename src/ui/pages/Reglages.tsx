import { useContext, useState } from 'preact/hooks';
import { VERSION_APPLICATION } from '../../config/app-config';
import { fr } from '../../i18n/fr';
import { LONGUEUR_MAX_NOM } from '../../storage/reglages-espace';
import { FREQUENCES_RAPPEL } from '../../config/app-config';
import { TAILLES_TEXTE, THEMES } from '../../storage/preferences';
import { ESPACES, IDS_ESPACES, reinitialiserEspace } from '../../storage/spaces';
import { Alerte } from '../composants';
import { Contexte } from '../contexte';
import { InformationsDepannage } from '../InformationsDepannage';
import { InstallationPanneau } from '../InstallationPanneau';
import { adresseRoute } from '../route';
import { SuppressionDonnees } from '../SuppressionDonnees';

export function Reglages() {
  const ctx = useContext(Contexte);
  const [nom, setNom] = useState(ctx?.nomAffiche ?? '');
  const [messageNom, setMessageNom] = useState<string | null>(null);
  const [confirmerEffacement, setConfirmerEffacement] = useState(false);
  const [messageEffacement, setMessageEffacement] = useState<string | null>(null);
  // Choix d'espace affiché tout de suite, avant la fin du chargement des données de l'espace.
  const [espaceChoisi, setEspaceChoisi] = useState(ctx?.espace);
  const [montrerInstallation, setMontrerInstallation] = useState(false);

  if (!ctx) {
    return null;
  }
  const t = fr.reglages;
  const infoEspace = ESPACES[ctx.espace];

  const enregistrerNom = async (evenement: Event): Promise<void> => {
    evenement.preventDefault();
    await ctx.changerNomAffiche(nom);
    setMessageNom(t.nomEspaceOk);
  };

  const effacer = async (): Promise<void> => {
    await reinitialiserEspace(ctx.espace);
    await ctx.rafraichirDonnees();
    ctx.copiesChangees();
    setConfirmerEffacement(false);
    setMessageEffacement(t.reinitialiserOk);
  };

  return (
    <div>
      <h1>{t.titre}</h1>

      <section class="carte" aria-label={t.apparenceTitre}>
        <h2>{t.apparenceTitre}</h2>
        <fieldset>
          <legend>{t.theme}</legend>
          {THEMES.map((theme) => (
            <label key={theme} class={`choix${ctx.theme === theme ? ' actif' : ''}`}>
              <input
                type="radio"
                name="theme"
                value={theme}
                checked={ctx.theme === theme}
                onChange={() => void ctx.changerTheme(theme)}
              />
              {t.themes[theme]}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>{t.tailleTexte}</legend>
          {TAILLES_TEXTE.map((taille) => (
            <label key={taille} class={`choix${ctx.tailleTexte === taille ? ' actif' : ''}`}>
              <input
                type="radio"
                name="taille-texte"
                value={taille}
                checked={ctx.tailleTexte === taille}
                onChange={() => void ctx.changerTailleTexte(taille)}
              />
              {t.tailles[taille]}
            </label>
          ))}
        </fieldset>
      </section>

      <section class="carte" aria-label={t.espacesTitre}>
        <h2>{t.espacesTitre}</h2>
        <p>{t.espacesTexte}</p>
        <fieldset>
          <legend>{t.espaceActif}</legend>
          {IDS_ESPACES.map((id) => (
            <label key={id} class={`choix${espaceChoisi === id ? ' actif' : ''}`}>
              <input
                type="radio"
                name="espace"
                value={id}
                checked={espaceChoisi === id}
                onChange={() => {
                  setEspaceChoisi(id);
                  void ctx.changerEspace(id);
                }}
              />
              <span>
                {ESPACES[id].libelle}
                <small>{ESPACES[id].description}</small>
              </span>
            </label>
          ))}
        </fieldset>
      </section>

      <section class="carte" aria-label={t.rappelsTitre}>
        <h2>{t.rappelsTitre}</h2>
        <p>{t.rappelsTexte}</p>
        <fieldset>
          <legend>{t.rappelsLegende}</legend>
          {FREQUENCES_RAPPEL.map((jours) => (
            <label key={jours} class={`choix${ctx.frequenceRappel === jours ? ' actif' : ''}`}>
              <input
                type="radio"
                name="frequence-rappel"
                value={jours}
                checked={ctx.frequenceRappel === jours}
                onChange={() => void ctx.changerFrequenceRappel(jours)}
              />
              {t.rappelsChoix[jours]}
            </label>
          ))}
        </fieldset>
      </section>

      <section class="carte" aria-label={t.nomEspaceTitre}>
        <h2>{t.nomEspaceTitre}</h2>
        <form onSubmit={(e) => void enregistrerNom(e)}>
          <div class="champ">
            <label for="nom-espace">{t.nomEspaceLabel}</label>
            <input
              id="nom-espace"
              type="text"
              maxLength={LONGUEUR_MAX_NOM}
              value={nom}
              onInput={(e) => {
                setNom((e.target as HTMLInputElement).value);
                setMessageNom(null);
              }}
            />
            <p class="aide">{t.nomEspaceAide}</p>
          </div>
          <div class="actions">
            <button type="submit">{t.nomEspaceBouton}</button>
          </div>
        </form>
        {messageNom ? (
          <Alerte type="succes" role="status">
            {messageNom}
          </Alerte>
        ) : null}
      </section>

      {infoEspace.estReel ? (
        <SuppressionDonnees />
      ) : (
        <section class="carte" aria-label={t.reinitialiser(infoEspace.libelle)}>
          {confirmerEffacement ? (
            <div>
              <Alerte type="attention">
                <strong>{t.reinitialiserConfirmation(ctx.nomAffiche)}</strong>
              </Alerte>
              <div class="actions">
                <button type="button" class="danger" onClick={() => void effacer()}>
                  {t.reinitialiserOui}
                </button>
                <button type="button" class="secondaire" onClick={() => setConfirmerEffacement(false)}>
                  {t.reinitialiserNon}
                </button>
              </div>
            </div>
          ) : (
            <div class="actions">
              <button type="button" class="secondaire" onClick={() => setConfirmerEffacement(true)}>
                {t.reinitialiser(infoEspace.libelle)}
              </button>
            </div>
          )}
          {messageEffacement ? (
            <Alerte type="succes" role="status">
              {messageEffacement}
            </Alerte>
          ) : null}
        </section>
      )}

      <section class="carte" aria-label={t.aProposTitre}>
        <h2>{t.aProposTitre}</h2>
        <p>{t.versionAppli(VERSION_APPLICATION)}</p>
        <p>{t.donneesLocales}</p>
        <p>{ctx.installee ? t.installee : t.nonInstallee}</p>
        {!ctx.installee && (ctx.plateforme === 'ios' || ctx.invitationInstallation !== null) ? (
          montrerInstallation ? (
            <InstallationPanneau />
          ) : (
            <div class="actions">
              <button type="button" class="secondaire" onClick={() => setMontrerInstallation(true)}>
                {t.voirInstallation}
              </button>
            </div>
          )
        ) : null}
        <p>
          {ctx.etatPwa.pretHorsConnexion
            ? fr.horsConnexion.pret
            : typeof navigator !== 'undefined' && 'serviceWorker' in navigator
              ? fr.horsConnexion.enCours
              : fr.horsConnexion.nonDisponible}
        </p>
        <InformationsDepannage />
        <p>
          <a href={adresseRoute('licences')}>{t.licences}</a>
        </p>
      </section>
    </div>
  );
}
