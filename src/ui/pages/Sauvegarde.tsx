import { useContext, useState } from 'preact/hooks';
import { creerSauvegarde } from '../../backup/export';
import { JOURS_CONSERVATION_COPIES_TEMPORAIRES } from '../../config/app-config';
import { messagePourUtilisateur } from '../../backup/errors';
import { EXTENSION_FICHIER, type FichierSauvegarde } from '../../backup/format';
import { examinerFichier, ouvrirSauvegarde, restaurer, type SauvegardeOuverte } from '../../backup/restore';
import { fr } from '../../i18n/fr';
import { ESPACES } from '../../storage/spaces';
import { Alerte, ChampMotDePasse } from '../composants';
import { Contexte } from '../contexte';
import { CopieTemporaire } from '../CopieTemporaire';
import { formaterDateHeure } from '../dates';
import { decrire, FormulaireSauvegarde } from '../FormulaireSauvegarde';

const TAILLE_MAX_FICHIER = 500 * 1024 * 1024;

function CreerSauvegarde() {
  const ctx = useContext(Contexte)!;
  const t = fr.sauvegarde;
  return (
    <section class="carte" aria-label={t.creerTitre}>
      <h2>{t.creerTitre}</h2>
      <p>{t.introCreer}</p>
      <FormulaireSauvegarde
        creer={(motDePasse) => creerSauvegarde(ctx.base, ctx.espace, motDePasse)}
        surEnregistre={() => ctx.noterSauvegardeFaite()}
      />
    </section>
  );
}

function RestaurerSauvegarde() {
  const ctx = useContext(Contexte)!;
  const t = fr.sauvegarde;
  const [texteFichier, setTexteFichier] = useState<string | null>(null);
  const [nomFichier, setNomFichier] = useState('');
  const [fichier, setFichier] = useState<FichierSauvegarde | null>(null);
  const [motDePasse, setMotDePasse] = useState('');
  const [afficher, setAfficher] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState<SauvegardeOuverte | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [cleChamp, setCleChamp] = useState(0);

  const reinitialiser = (): void => {
    setTexteFichier(null);
    setNomFichier('');
    setFichier(null);
    setMotDePasse('');
    setOuverte(null);
    setErreur(null);
    setCleChamp((n) => n + 1);
  };

  const choisir = async (evenement: Event): Promise<void> => {
    const champ = evenement.target as HTMLInputElement;
    const choisi = champ.files?.[0];
    reinitialiser();
    setSucces(null);
    if (!choisi) {
      return;
    }
    if (choisi.size > TAILLE_MAX_FICHIER) {
      setErreur(fr.sauvegarde.fichierTropGros);
      return;
    }
    try {
      const texte = await choisi.text();
      const lu = examinerFichier(texte, ctx.espace);
      setTexteFichier(texte);
      setNomFichier(choisi.name);
      setFichier(lu);
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
    }
  };

  const verifier = async (evenement: Event): Promise<void> => {
    evenement.preventDefault();
    if (!fichier) {
      return;
    }
    setErreur(null);
    setEnCours(true);
    try {
      setOuverte(await ouvrirSauvegarde(fichier, motDePasse, ctx.base));
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
    } finally {
      setEnCours(false);
    }
  };

  const remplacer = async (): Promise<void> => {
    if (!ouverte) {
      return;
    }
    setErreur(null);
    setEnCours(true);
    try {
      await restaurer(ctx.base, ctx.meta, ctx.espace, ouverte);
      await ctx.rafraichirDonnees();
      ctx.copiesChangees();
      reinitialiser();
      setSucces(t.restaureeOk);
    } catch (e) {
      setErreur(messagePourUtilisateur(e));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <section class="carte" aria-label={t.restaurerTitre}>
      <h2>{t.restaurerTitre}</h2>
      <p>{t.introRestaurer}</p>

      <div class="champ">
        {/* Pas d'attribut « accept » : sur iPhone, il grise parfois les fichiers « .kombien ».
            Le champ natif est caché et remplacé par un gros bouton en français. */}
        <input key={cleChamp} id="fichier-sauvegarde" class="champ-fichier" type="file" onChange={(e) => void choisir(e)} />
        <label for="fichier-sauvegarde" class="bouton secondaire">
          {t.choisirFichier}
        </label>
        <p class="aide">{t.extensionAttendue(EXTENSION_FICHIER)}</p>
      </div>

      {erreur ? (
        <Alerte type="danger" role="alert">
          {erreur}
        </Alerte>
      ) : null}

      {fichier && !ouverte ? (
        <form onSubmit={(e) => void verifier(e)}>
          <Alerte type="info">
            <h3>{t.apercuTitre}</h3>
            <p>{nomFichier}</p>
            <p>{t.apercuEspace(ESPACES[fichier.entete.espace].libelle)}</p>
            <p>{t.apercuDate(formaterDateHeure(fichier.entete.creeLe))}</p>
            <p>{t.apercuVersion(fichier.entete.versionApplication)}</p>
          </Alerte>
          <div class="champ">
            <label for="mdp-restauration">{t.motDePasseSauvegarde}</label>
            <ChampMotDePasse
              id="mdp-restauration"
              valeur={motDePasse}
              afficher={afficher}
              autocomplete="current-password"
              surChangement={setMotDePasse}
            />
          </div>
          <label class="case">
            <input type="checkbox" checked={afficher} onChange={(e) => setAfficher((e.target as HTMLInputElement).checked)} />
            {t.afficher}
          </label>
          <div class="actions">
            <button type="submit" disabled={enCours || texteFichier === null}>
              {t.boutonVerifier}
            </button>
          </div>
          {enCours ? (
            <Alerte type="info" role="status">
              {t.verificationEnCours}
            </Alerte>
          ) : null}
        </form>
      ) : null}

      {ouverte ? (
        <div>
          <Alerte type="succes" role="status">
            <p>
              <strong>{t.verifieeTitre}</strong>
            </p>
            <p>{t.verifieeContenu(decrire(ouverte.resume))}</p>
          </Alerte>
          <Alerte type="attention">
            <strong>{t.avertissementRemplacement(ctx.nomAffiche)}</strong>
          </Alerte>
          <div class="actions">
            <button type="button" class="danger" disabled={enCours} onClick={() => void remplacer()}>
              {t.boutonRemplacer}
            </button>
            <button type="button" class="secondaire" disabled={enCours} onClick={reinitialiser}>
              {t.boutonAutreFichier}
            </button>
          </div>
        </div>
      ) : null}

      {succes ? (
        <Alerte type="succes" role="status">
          {succes}
        </Alerte>
      ) : null}

    </section>
  );
}

export function Sauvegarde() {
  const t = fr.sauvegarde;
  return (
    <div>
      <h1>{t.titre}</h1>
      <section class="carte" aria-label={t.deuxFamillesTitre}>
        <h2>{t.deuxFamillesTitre}</h2>
        <ul class="liste">
          <li>{t.familleSauvegardes}</li>
          <li>{t.familleCopie(JOURS_CONSERVATION_COPIES_TEMPORAIRES)}</li>
        </ul>
      </section>
      <CreerSauvegarde />
      <RestaurerSauvegarde />
      <CopieTemporaire />
    </div>
  );
}
