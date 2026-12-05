import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { JOURS_AVANT_NOUVELLE_PROPOSITION_INSTALLATION } from './config/app-config';
import { detecterPlateforme, estInstallee } from './platform/capabilities';
import {
  ecouterInvitationInstallation,
  enregistrerServiceWorker,
  type ControleServiceWorker,
  type EtatMiseAJour,
  type EvenementInstallation,
} from './platform/pwa';
import {
  ecrireDerniereSauvegarde,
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
  installationRefuseeLe: string | null;
}

export async function chargerEtatInitial(espace: IdEspace): Promise<EtatInitial> {
  const [theme, tailleTexte, nomAffiche, derniereSauvegarde, installationRefuseeLe] = await Promise.all([
    lireTheme(),
    lireTailleTexte(),
    lireNomAffiche(espace),
    lireDerniereSauvegarde(espace),
    lireInstallationRefuseeLe(),
  ]);
  return { espace, theme, tailleTexte, nomAffiche, derniereSauvegarde, installationRefuseeLe };
}

export function App({ initial }: { initial: EtatInitial }) {
  const route = useRoute();
  const [espace, setEspace] = useState(initial.espace);
  const [theme, setTheme] = useState(initial.theme);
  const [tailleTexte, setTailleTexte] = useState(initial.tailleTexte);
  const [nomAffiche, setNomAffiche] = useState(initial.nomAffiche);
  const [derniereSauvegarde, setDerniereSauvegarde] = useState(initial.derniereSauvegarde);
  const [installationRefuseeLe, setInstallationRefuseeLe] = useState(initial.installationRefuseeLe);
  const [invitation, setInvitation] = useState<EvenementInstallation | null>(null);
  const [installee, setInstallee] = useState(() => estInstallee());
  const [etatPwa, setEtatPwa] = useState<EtatMiseAJour>({ miseAJourDisponible: false, pretHorsConnexion: false });
  const [revisionCopies, setRevisionCopies] = useState(0);
  const controleSw = useRef<ControleServiceWorker | null>(null);
  const plateforme = useMemo(() => detecterPlateforme(), []);

  useEffect(() => {
    appliquerApparence(theme, tailleTexte);
  }, [theme, tailleTexte]);

  useEffect(() => {
    const arreter = ecouterInvitationInstallation((evenement) => {
      setInvitation(evenement);
      if (evenement === null) {
        setInstallee(true);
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

  const contexte: ContexteApplication = {
    espace,
    base,
    meta,
    nomAffiche,
    theme,
    tailleTexte,
    derniereSauvegarde,
    plateforme,
    installee,
    invitationInstallation: invitation,
    etatPwa,
    revisionCopies,
    async changerEspace(nouvelEspace) {
      await ecrireEspaceActif(nouvelEspace);
      const [nom, derniere] = await Promise.all([lireNomAffiche(nouvelEspace), lireDerniereSauvegarde(nouvelEspace)]);
      setNomAffiche(nom);
      setDerniereSauvegarde(derniere);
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
    },
    async noterSauvegardeFaite() {
      const maintenant = new Date().toISOString();
      await ecrireDerniereSauvegarde(espace, maintenant);
      setDerniereSauvegarde(maintenant);
    },
    async rafraichirDonnees() {
      const [nom, derniere] = await Promise.all([lireNomAffiche(espace), lireDerniereSauvegarde(espace)]);
      setNomAffiche(nom);
      setDerniereSauvegarde(derniere);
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
