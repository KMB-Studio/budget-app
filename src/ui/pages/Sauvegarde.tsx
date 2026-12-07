import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { creerSauvegarde } from '../../backup/export';
import { JOURS_CONSERVATION_COPIES_TEMPORAIRES } from '../../config/app-config';
import { messagePourUtilisateur } from '../../backup/errors';
import { EXTENSION_FICHIER, type FichierSauvegarde } from '../../backup/format';
import { examinerFichier, ouvrirSauvegarde, restaurer, type SauvegardeOuverte } from '../../backup/restore';
import { fr } from '../../i18n/fr';
import { chronometre, noter, noterFinSelecteur, noterOuvertureSelecteur, redemarreePendantSelecteur } from '../../platform/depannage';
import { prendreFichierRecu, surFichierRecu, surNombreOuvert, type OrigineFichierRecu } from '../../platform/fichier-recu';
import { TAILLE_MAX_FICHIER } from '../../platform/partage-constantes';
import { ESPACES } from '../../storage/spaces';
import { Alerte, ChampMotDePasse, EtapeTitre } from '../composants';
import { Contexte } from '../contexte';
import { CopieTemporaire } from '../CopieTemporaire';
import { formaterDateHeure } from '../dates';
import { decrire, FormulaireSauvegarde } from '../FormulaireSauvegarde';
import { adresseSauvegarde, useModeSauvegarde, type ModeSauvegarde } from '../route';


function retourAuxActions(): void {
  window.location.hash = adresseSauvegarde(null);
}

function CreerFichier({ action }: { action: 'sauvegarder' | 'transferer' }) {
  const ctx = useContext(Contexte)!;
  const t = fr.sauvegarde;
  return (
    <section class="carte" aria-label={t.actions[action].titre}>
      <FormulaireSauvegarde
        action={action}
        creer={(motDePasse) => creerSauvegarde(ctx.base, ctx.espace, motDePasse)}
        // Seule l'action « Sauvegarder » compte comme sauvegarde : un fichier envoyé n'est pas une copie rangée.
        surEnregistre={action === 'sauvegarder' ? (r) => ctx.noterSauvegardeFaite({ nom: r.nom, moyen: r.moyen }) : undefined}
        surRetour={retourAuxActions}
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
  const [lecture, setLecture] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState<SauvegardeOuverte | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [cleChamp, setCleChamp] = useState(0);
  const [interrompu] = useState(() => redemarreePendantSelecteur());
  // Fichier ouvert par le système (double-clic sur ordinateur) : nombre de fichiers ouverts ensemble, ou null si le fichier vient du sélecteur.
  const [ouvertParLeSysteme, setOuvertParLeSysteme] = useState<number | null>(null);
  const [origineRecu, setOrigineRecu] = useState<OrigineFichierRecu>('ordinateur');

  useEffect(() => {
    if (interrompu) {
      noter('l\'application a redémarré pendant le choix d\'un fichier');
    }
  }, [interrompu]);

  const reinitialiser = (): void => {
    setTexteFichier(null);
    setNomFichier('');
    setFichier(null);
    setMotDePasse('');
    setOuverte(null);
    setErreur(null);
    setCleChamp((n) => n + 1);
  };

  // Même chemin pour un fichier choisi à la main et pour un fichier ouvert par le système : rien n'est restauré tant que
  // l'utilisateur n'a pas donné le mot de passe, vu l'aperçu et confirmé le remplacement.
  const charger = async (choisi: File | undefined): Promise<void> => {
    noterFinSelecteur();
    reinitialiser();
    setSucces(null);
    if (!choisi) {
      noter('sélecteur de fichiers fermé sans fichier');
      return;
    }
    if (choisi.size > TAILLE_MAX_FICHIER) {
      setErreur(fr.sauvegarde.fichierTropGros);
      return;
    }
    // Retour immédiat : sans lui, la lecture d'un fichier lent (cloud, WhatsApp…) ressemble à un blocage.
    setLecture(true);
    const duree = chronometre();
    noter('fichier choisi, lecture en cours');
    try {
      const texte = await choisi.text();
      noter(`fichier lu (${duree()} ms)`);
      const lu = examinerFichier(texte, ctx.espace);
      setTexteFichier(texte);
      setNomFichier(choisi.name);
      setFichier(lu);
    } catch (e) {
      noter(`fichier refusé (${duree()} ms)`);
      setErreur(messagePourUtilisateur(e));
    } finally {
      setLecture(false);
    }
  };

  const choisir = async (evenement: Event): Promise<void> => {
    const champ = evenement.target as HTMLInputElement;
    setOuvertParLeSysteme(null);
    await charger(champ.files?.[0]);
  };

  const occupee = useRef(false);
  occupee.current = enCours || lecture;
  const ctxEspace = useRef(ctx.espace);
  ctxEspace.current = ctx.espace;
  const chargerRef = useRef(charger);
  chargerRef.current = charger;

  // Un fichier ouvert par le système (double-clic) est pris ici, jamais restauré tout seul. S'il arrive pendant une lecture ou
  // une vérification en cours, il attend la fin de l'opération.
  useEffect(() => {
    const appliquer = (): void => {
      if (occupee.current) {
        return;
      }
      const recu = prendreFichierRecu();
      if (!recu) {
        return;
      }
      setOuvertParLeSysteme(recu.nombre);
      setOrigineRecu(recu.origine ?? 'ordinateur');
      if (!recu.fichier) {
        reinitialiser();
        setSucces(null);
        setErreur(recu.origine === 'partage' ? fr.sauvegarde.partageImpossible : fr.sauvegarde.ouvertureImpossible);
        return;
      }
      void chargerRef.current(recu.fichier);
    };
    appliquer();
    const arreterNombre = surNombreOuvert((nombre) => setOuvertParLeSysteme((actuel) => (actuel === null ? actuel : nombre)));
    const arreter = surFichierRecu(appliquer);
    return () => {
      arreter();
      arreterNombre();
    };
  }, [enCours, lecture]);

  const verifier = async (evenement: Event): Promise<void> => {
    evenement.preventDefault();
    if (!fichier || enCours) {
      return;
    }
    setErreur(null);
    setEnCours(true);
    const duree = chronometre();
    try {
      setOuverte(await ouvrirSauvegarde(fichier, motDePasse, ctx.base));
      noter(`vérification réussie (${duree()} ms)`);
    } catch (e) {
      noter(`vérification refusée (${duree()} ms)`);
      setErreur(messagePourUtilisateur(e));
    } finally {
      setEnCours(false);
    }
  };

  const remplacer = async (): Promise<void> => {
    if (!ouverte || enCours) {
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

  const plusAncienne =
    fichier !== null && ctx.derniereSauvegarde !== null && Date.parse(fichier.entete.creeLe) < Date.parse(ctx.derniereSauvegarde);

  const aide = t.aideFichier;

  // Une fois la restauration faite : message de réussite, puis l'annulation (possible tant que la copie temporaire existe).
  if (succes) {
    return (
      <section class="carte" aria-label={t.actions.recuperer.titre}>
        <EtapeTitre numero={3} total={3} titre={t.termineTitre} />
        <Alerte type="succes" role="status">
          {succes}
        </Alerte>
        <CopieTemporaire />
        <div class="actions">
          <button type="button" onClick={retourAuxActions}>
            {t.fini.terminer}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section class="carte" aria-label={t.actions.recuperer.titre}>
      {!fichier ? (
        <div>
          <EtapeTitre numero={1} total={3} titre={t.etapeFichier} />
          <p>{t.introRestaurer}</p>
          <div class="champ">
            {/* Pas d'attribut « accept » : sur iPhone, il grise parfois les fichiers « .kombien ».
                Le champ natif est caché et remplacé par un gros bouton en français. */}
            <input key={cleChamp} id="fichier-sauvegarde" class="champ-fichier" type="file" onChange={(e) => void choisir(e)} />
            <label for="fichier-sauvegarde" class="bouton" onClick={() => noterOuvertureSelecteur()}>
              {t.choisirFichier}
            </label>
            <p class="aide">{t.extensionAttendue(EXTENSION_FICHIER)}</p>
          </div>
          {lecture ? (
            <Alerte type="info" role="status">
              {t.lectureEnCours}
            </Alerte>
          ) : null}
          {interrompu && !lecture ? (
            <Alerte type="attention" role="status">
              {t.redemarre}
            </Alerte>
          ) : null}
          <details class="aide-fichier">
            <summary>{t.ouEstMonFichier}</summary>
            <ul class="liste">
              <li>{aide.whatsapp}</li>
              <li>{aide.email}</li>
              <li>{aide.telecharge[ctx.plateforme]}</li>
              <li>{aide.cle}</li>
              {ctx.plateforme === 'ordinateur' ? <li>{aide.doubleClic}</li> : null}
              {ctx.plateforme === 'android' ? <li>{aide.partager}</li> : null}
              <li>{aide.nom}</li>
            </ul>
          </details>
        </div>
      ) : null}

      {erreur ? (
        <Alerte type="danger" role="alert">
          {erreur}
        </Alerte>
      ) : null}

      {fichier && !ouverte ? (
        <form onSubmit={(e) => void verifier(e)}>
          <EtapeTitre numero={2} total={3} titre={t.etapeMotDePasseRestauration} />
          {ouvertParLeSysteme !== null ? (
            <Alerte type="info" role="status">
              {origineRecu === 'partage' ? t.recuParPartage : t.ouvertDepuisOrdinateur}
            </Alerte>
          ) : null}
          {ouvertParLeSysteme !== null && ouvertParLeSysteme > 1 ? (
            <Alerte type="attention" role="status">
              {t.plusieursFichiersOuverts}
            </Alerte>
          ) : null}
          <Alerte type="info">
            <h3>{t.apercuTitre}</h3>
            <p>{nomFichier}</p>
            <p>{t.apercuEspace(ESPACES[fichier.entete.espace].libelle)}</p>
            <p>
              <strong>{t.apercuDate(formaterDateHeure(fichier.entete.creeLe))}</strong>
            </p>
            <p>{t.apercuVersion(fichier.entete.versionApplication)}</p>
          </Alerte>
          {plusAncienne ? (
            <Alerte type="attention" role="status">
              {t.plusAncienne}
            </Alerte>
          ) : null}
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
            <button type="button" class="secondaire" disabled={enCours} onClick={reinitialiser}>
              {t.boutonAutreFichier}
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
          <EtapeTitre numero={3} total={3} titre={t.etapeConfirmer} />
          <Alerte type="succes" role="status">
            <p>
              <strong>{t.verifieeTitre}</strong>
            </p>
            <p>{t.verifieeContenu(decrire(ouverte.resume))}</p>
            <p>{t.rienChange}</p>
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

      {!fichier ? (
        <div class="actions">
          <button type="button" class="secondaire" onClick={retourAuxActions}>
            {t.retour}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function ChoixAction({ mode }: { mode: ModeSauvegarde }) {
  const t = fr.sauvegarde.actions[mode];
  return (
    <a class="action-carte" href={adresseSauvegarde(mode)}>
      <strong>{t.titre}</strong>
      <span>{t.aide}</span>
    </a>
  );
}

function DerniereSauvegarde() {
  const ctx = useContext(Contexte)!;
  const t = fr.sauvegarde;
  if (!ctx.derniereSauvegarde) {
    return null;
  }
  return (
    <section class="carte" aria-label={t.derniereTitre}>
      <h2>{t.derniereTitre}</h2>
      <p>{t.derniereDate(formaterDateHeure(ctx.derniereSauvegarde))}</p>
      {ctx.dernierFichier ? (
        <div>
          <p>{t.derniereFichier(ctx.dernierFichier.nom)}</p>
          <p class="aide">{t.derniereLieu[ctx.dernierFichier.moyen]}</p>
        </div>
      ) : null}
    </section>
  );
}

function FamillesDeCopies() {
  const t = fr.sauvegarde;
  return (
    <section class="carte" aria-label={t.deuxFamillesTitre}>
      <h2>{t.deuxFamillesTitre}</h2>
      <ul class="liste">
        <li>{t.familleCopie(JOURS_CONSERVATION_COPIES_TEMPORAIRES)}</li>
        <li>{t.familleEspace}</li>
        <li>{t.familleSauvegardes}</li>
      </ul>
    </section>
  );
}

export function Sauvegarde() {
  const t = fr.sauvegarde;
  const mode = useModeSauvegarde();
  return (
    <div>
      <h1>{t.titre}</h1>
      {mode === 'sauvegarder' || mode === 'transferer' ? <CreerFichier action={mode} /> : null}
      {mode === 'recuperer' ? <RestaurerSauvegarde /> : null}
      {mode === null ? (
        <div>
          <div class="actions-grandes">
            <ChoixAction mode="sauvegarder" />
            <ChoixAction mode="transferer" />
            <ChoixAction mode="recuperer" />
          </div>
          <DerniereSauvegarde />
          <CopieTemporaire />
          <FamillesDeCopies />
        </div>
      ) : null}
    </div>
  );
}
