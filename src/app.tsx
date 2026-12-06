import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { calculerRappel, espaceContientDonnees, type EtatRappel } from './backup/rappels';
import { JOURS_AVANT_NOUVELLE_PROPOSITION_INSTALLATION, type FrequenceRappel } from './config/app-config';
import { detecterPlateforme, estInstallee } from './platform/capabilities';
import {
  ecouterInvitationInstallation,
  enregistrerServiceWorker,
  type ControleServiceWorker,
  type EtatMiseAJour,
  type EvenementInstallation,
} from './platform/pwa';
import {
  ecrireApplicationInstalleeVue,
  ecrireDernierFichier,
  ecrireDerniereSauvegarde,
  ecrireFrequenceRappel,
  ecrireRappelReporteJusqua,
  lireApplicationInstalleeVue,
  lireDernierFichier,
  lireFrequenceRappel,
  lireRappelReporteJusqua,
  type DernierFichier,
  ecrireEspaceActif,
  ecrireInstallationRefuseeLe,
  ecrireTailleTexte,
  ecrireTheme,
  lireDerniereSauvegarde,
  lireInstallationRefuseeLe,
  lireTailleTexte,
  lireTheme,
  type TailleTexte,
  type Theme,
} from './storage/preferences';
import { noter } from './platform/depannage';
import { purgerCopiesPerimees } from './storage/copies';
import { ecrireNomAffiche, lireNomAffiche } from './storage/reglages-espace';
import { ouvrirEspace, ouvrirMeta, type IdEspace } from './storage/spaces';
import { appliquerApparence } from './ui/apparence';
import { Contexte, type ContexteApplication } from './ui/contexte';
import { joursDepuis } from './ui/dates';
import { Layout } from './ui/Layout';
import { Accueil } from './ui/pages/Accueil';
import { Licences } from './ui/pages/Licences';
import { Reglages } from './ui/pages/Reglages';
import { Sauvegarde } from './ui/pages/Sauvegarde';
import { useRoute } from './ui/route';

export interface EtatInitial {
  espace: IdEspace;
  theme: Theme;
  tailleTexte: TailleTexte;
  nomAffiche: string;
  derniereSauvegarde: string | null;
  dernierFichier: DernierFichier | null;
  frequenceRappel: FrequenceRappel;
  rappelReporteJusqua: string | null;
  installationRefuseeLe: string | null;
}

export async function chargerEtatInitial(espace: IdEspace): Promise<EtatInitial> {
  const [theme, tailleTexte, nomAffiche, derniereSauvegarde, dernierFichier, frequenceRappel, rappelReporteJusqua, installationRefuseeLe] =
    await Promise.all([
      lireTheme(),
      lireTailleTexte(),
      lireNomAffiche(espace),
      lireDerniereSauvegarde(espace),
      lireDernierFichier(espace),
      lireFrequenceRappel(),
      lireRappelReporteJusqua(espace),
      lireInstallationRefuseeLe(),
    ]);
  return {
    espace,
    theme,
    tailleTexte,
    nomAffiche,
    derniereSauvegarde,
    dernierFichier,
    frequenceRappel,
    rappelReporteJusqua,
    installationRefuseeLe,
  };
}

export function App({ initial }: { initial: EtatInitial }) {
  const route = useRoute();
  const [espace, setEspace] = useState(initial.espace);
  const [theme, setTheme] = useState(initial.theme);
  const [tailleTexte, setTailleTexte] = useState(initial.tailleTexte);
  const [nomAffiche, setNomAffiche] = useState(initial.nomAffiche);
  const [derniereSauvegarde, setDerniereSauvegarde] = useState(initial.derniereSauvegarde);
  const [dernierFichier, setDernierFichier] = useState(initial.dernierFichier);
  const [frequenceRappel, setFrequenceRappel] = useState(initial.frequenceRappel);
  const [rappelReporteJusqua, setRappelReporteJusqua] = useState(initial.rappelReporteJusqua);
  const [rappel, setRappel] = useState<EtatRappel>({ type: 'rien-a-sauvegarder', jours: null, prochainLe: null, du: false });
  const [revisionDonnees, setRevisionDonnees] = useState(0);
  const [installationRefuseeLe, setInstallationRefuseeLe] = useState(initial.installationRefuseeLe);
  const [invitation, setInvitation] = useState<EvenementInstallation | null>(null);
  const [installee, setInstallee] = useState(() => estInstallee());
  const [etatPwa, setEtatPwa] = useState<EtatMiseAJour>({ miseAJourDisponible: false, pretHorsConnexion: false });
  const [revisionCopies, setRevisionCopies] = useState(0);
  const controleSw = useRef<ControleServiceWorker | null>(null);
  const plateforme = useMemo(() => detecterPlateforme(), []);

  useEffect(() => {
    noter(`application démarrée (${estInstallee() ? 'installée' : 'dans le navigateur'})`);
  }, []);

  useEffect(() => {
    appliquerApparence(theme, tailleTexte);
  }, [theme, tailleTexte]);

  // Détection de l'installation, du plus sûr au moins sûr :
  //  - ouverte comme application : installée (et on s'en souvient, le stockage étant partagé avec l'onglet sur ordinateur et Android) ;
  //  - le navigateur propose lui-même l'installation : elle n'est PAS faite (on oublie le souvenir éventuel) ;
  //  - Chrome / Edge récents savent dire « installée » depuis un onglet (getInstalledRelatedApps).
  // Si on ne sait pas, on ne dit rien : aucune invitation n'est affichée sans signe positif.
  useEffect(() => {
    let actif = true;
    if (estInstallee()) {
      void ecrireApplicationInstalleeVue(true).catch(() => undefined);
    } else {
      void lireApplicationInstalleeVue()
        .then((vue) => {
          if (actif && vue) {
            setInstallee(true);
          }
        })
        .catch(() => undefined);
      const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
      if (typeof nav.getInstalledRelatedApps === 'function') {
        nav
          .getInstalledRelatedApps()
          .then((apps) => {
            if (actif && apps.length > 0) {
              setInstallee(true);
              void ecrireApplicationInstalleeVue(true).catch(() => undefined);
            }
          })
          .catch(() => undefined);
      }
    }
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    const arreter = ecouterInvitationInstallation((evenement) => {
      setInvitation(evenement);
      if (evenement === null) {
        setInstallee(true);
        void ecrireApplicationInstalleeVue(true).catch(() => undefined);
      } else {
        setInstallee(false);
        void ecrireApplicationInstalleeVue(false).catch(() => undefined);
      }
    });
    if (import.meta.env.PROD) {
      void enregistrerServiceWorker((partiel) => setEtatPwa((avant) => ({ ...avant, ...partiel }))).then((controle) => {
        controleSw.current = controle;
      });
    }
    return arreter;
  }, []);

  // Nettoyage des copies de sécurité temporaires périmées : à CHAQUE retour dans l'application (réaffichage de la page,
  // retour au premier plan), pas seulement au démarrage. Une application laissée en arrière-plan ou fermée pendant des
  // semaines est ainsi nettoyée dès qu'on y revient, sans dépendre d'un minuteur.
  useEffect(() => {
    const verifier = (): void => {
      if (document.visibilityState === 'hidden') {
        return;
      }
      purgerCopiesPerimees(ouvrirMeta())
        .then((purgees) => {
          if (purgees.length > 0) {
            setRevisionCopies((n) => n + 1);
          }
        })
        .catch(() => undefined);
    };
    document.addEventListener('visibilitychange', verifier);
    window.addEventListener('pageshow', verifier);
    window.addEventListener('focus', verifier);
    return () => {
      document.removeEventListener('visibilitychange', verifier);
      window.removeEventListener('pageshow', verifier);
      window.removeEventListener('focus', verifier);
    };
  }, []);

  const base = ouvrirEspace(espace);
  const meta = ouvrirMeta();

  // Rappel de sauvegarde : recalculé quand les données, les réglages ou la date changent, et à chaque retour dans l'application.
  useEffect(() => {
    let actif = true;
    const recalculer = (): void => {
      void espaceContientDonnees(ouvrirEspace(espace))
        .then((contientDonnees) => {
          if (actif) {
            setRappel(
              calculerRappel({
                espace,
                frequence: frequenceRappel,
                derniereSauvegarde,
                contientDonnees,
                reporteJusqua: rappelReporteJusqua,
                maintenant: new Date(),
              }),
            );
          }
        })
        .catch(() => undefined);
    };
    recalculer();
    const surRetour = (): void => {
      if (document.visibilityState === 'visible') {
        recalculer();
      }
    };
    document.addEventListener('visibilitychange', surRetour);
    return () => {
      actif = false;
      document.removeEventListener('visibilitychange', surRetour);
    };
  }, [espace, frequenceRappel, derniereSauvegarde, rappelReporteJusqua, revisionDonnees]);

  const contexte: ContexteApplication = {
    espace,
    base,
    meta,
    nomAffiche,
    theme,
    tailleTexte,
    derniereSauvegarde,
    dernierFichier,
    frequenceRappel,
    rappel,
    plateforme,
    installee,
    invitationInstallation: invitation,
    etatPwa,
    revisionCopies,
    async changerEspace(nouvelEspace) {
      await ecrireEspaceActif(nouvelEspace);
      const [nom, derniere, fichier, report] = await Promise.all([
        lireNomAffiche(nouvelEspace),
        lireDerniereSauvegarde(nouvelEspace),
        lireDernierFichier(nouvelEspace),
        lireRappelReporteJusqua(nouvelEspace),
      ]);
      setNomAffiche(nom);
      setDerniereSauvegarde(derniere);
      setDernierFichier(fichier);
      setRappelReporteJusqua(report);
      setEspace(nouvelEspace);
    },
    async changerTheme(nouveau) {
      // L'affichage change tout de suite ; l'enregistrement suit.
      setTheme(nouveau);
      await ecrireTheme(nouveau);
    },
    async changerTailleTexte(nouvelle) {
      setTailleTexte(nouvelle);
      await ecrireTailleTexte(nouvelle);
    },
    async changerNomAffiche(nom) {
      setNomAffiche(await ecrireNomAffiche(espace, nom));
      // Les données ont changé : le rappel de sauvegarde se recalcule (il y a maintenant quelque chose à protéger).
      setRevisionDonnees((n) => n + 1);
    },
    async noterSauvegardeFaite(fichier) {
      const maintenant = new Date().toISOString();
      await ecrireDerniereSauvegarde(espace, maintenant);
      await ecrireDernierFichier(espace, fichier);
      await ecrireRappelReporteJusqua(espace, null);
      setDerniereSauvegarde(maintenant);
      setDernierFichier(fichier);
      setRappelReporteJusqua(null);
    },
    async changerFrequenceRappel(frequence) {
      setFrequenceRappel(frequence);
      await ecrireFrequenceRappel(frequence);
    },
    async reporterRappel() {
      const demain = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      setRappelReporteJusqua(demain);
      await ecrireRappelReporteJusqua(espace, demain);
    },
    async rafraichirDonnees() {
      const [nom, derniere, fichier] = await Promise.all([
        lireNomAffiche(espace),
        lireDerniereSauvegarde(espace),
        lireDernierFichier(espace),
      ]);
      setNomAffiche(nom);
      setDerniereSauvegarde(derniere);
      setDernierFichier(fichier);
      setRevisionDonnees((n) => n + 1);
    },
    copiesChangees() {
      setRevisionCopies((n) => n + 1);
    },
    async lancerInstallation() {
      if (!invitation) {
        return;
      }
      await invitation.prompt();
      const choix = await invitation.userChoice;
      setInvitation(null);
      if (choix.outcome === 'dismissed') {
        const maintenant = new Date().toISOString();
        await ecrireInstallationRefuseeLe(maintenant);
        setInstallationRefuseeLe(maintenant);
      }
    },
    async refuserInstallation() {
      const maintenant = new Date().toISOString();
      await ecrireInstallationRefuseeLe(maintenant);
      setInstallationRefuseeLe(maintenant);
    },
    appliquerMiseAJour() {
      controleSw.current?.appliquerMiseAJour();
    },
  };

  const peutProposer = !installee && (plateforme === 'ios' || invitation !== null);
  const refuseRecemment =
    installationRefuseeLe !== null && joursDepuis(installationRefuseeLe) < JOURS_AVANT_NOUVELLE_PROPOSITION_INSTALLATION;
  const invitationVisible = peutProposer && !refuseRecemment;

  return (
    <Contexte.Provider value={contexte}>
      <Layout route={route} invitationInstallationVisible={invitationVisible}>
        {route === 'accueil' ? <Accueil /> : null}
        {route === 'sauvegarde' ? <Sauvegarde key={espace} /> : null}
        {route === 'reglages' ? <Reglages key={espace} /> : null}
        {route === 'licences' ? <Licences /> : null}
      </Layout>
    </Contexte.Provider>
  );
}
