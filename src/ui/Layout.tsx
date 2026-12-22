import type { ComponentChildren } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import { fr } from '../i18n/fr';
import { ESPACES } from '../storage/spaces';
import { Alerte } from './composants';
import { Contexte } from './contexte';
import { InstallationPanneau } from './InstallationPanneau';
import { adresseRoute, type Route } from './route';

const ONGLETS: Array<{ route: Route; libelle: string }> = [
  { route: 'accueil', libelle: fr.nav.accueil },
  { route: 'sauvegarde', libelle: fr.nav.sauvegarde },
  { route: 'reglages', libelle: fr.nav.reglages },
];

/** Vrai tant que le navigateur annonce qu'il y a un réseau. « Faux » est fiable ; « vrai » ne garantit pas qu'internet fonctionne. */
export function useReseau(): boolean {
  const [reseau, setReseau] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const enligne = (): void => setReseau(true);
    const horsligne = (): void => setReseau(false);
    window.addEventListener('online', enligne);
    window.addEventListener('offline', horsligne);
    // Rattraper un changement survenu entre le premier rendu et l'abonnement.
    if (typeof navigator !== 'undefined') setReseau(navigator.onLine);
    return () => {
      window.removeEventListener('online', enligne);
      window.removeEventListener('offline', horsligne);
    };
  }, []);
  return reseau;
}

export function Layout({
  route,
  invitationInstallationVisible,
  children,
}: {
  route: Route;
  invitationInstallationVisible: boolean;
  children: ComponentChildren;
}) {
  const ctx = useContext(Contexte);
  if (!ctx) {
    return null;
  }
  const reseau = useReseau();
  const info = ESPACES[ctx.espace];
  const ongletActif: Route = route === 'licences' ? 'reglages' : route;

  return (
    <div class="application">
      <a class="lien-evitement" href="#contenu">
        {fr.lienEvitement}
      </a>

      {ctx.etatPwa.miseAJourDisponible ? (
        <div class="alerte info alerte-miseajour" role="status">
          <div>
            <strong>{fr.miseAJour.disponible}</strong>
            <div>{fr.miseAJour.precision}</div>
          </div>
          <button type="button" onClick={() => ctx.appliquerMiseAJour()}>
            {fr.miseAJour.bouton}
          </button>
        </div>
      ) : null}

      <header class="entete">
        <span class="marque">{fr.appNom}</span>
        <span class="nom-espace" data-testid="nom-espace">
          {ctx.nomAffiche}
        </span>
      </header>

      {/* Repère discret, uniquement sans réseau : un symbole ET des mots, annoncé aux lecteurs d'écran. */}
      <div class="reseau" role="status" data-testid="repere-hors-connexion">
        {reseau ? null : (
          <span class="repere-hors-connexion">
            <span aria-hidden="true">⚠ </span>
            {ctx.etatPwa.pretHorsConnexion ? fr.horsConnexion.repereRassurant : fr.horsConnexion.repere}
          </span>
        )}
      </div>

      {!info.estReel ? (
        <div class="bandeau-espace" role="status" data-testid="bandeau-espace">
          <span>{ctx.espace === 'demo' ? fr.espace.bandeauDemo : fr.espace.bandeauTest}</span>
          <span class="precision">{fr.espace.bandeauPrecision}</span>
          <button type="button" onClick={() => void ctx.changerEspace('reel')}>
            {fr.espace.revenirAuReel}
          </button>
        </div>
      ) : null}

      <main id="contenu" class="principal" tabIndex={-1}>
        {invitationInstallationVisible && route === 'accueil' ? (
          <InstallationPanneau surPlusTard={() => void ctx.refuserInstallation()} />
        ) : null}
        {children}
      </main>

      <nav class="navigation" aria-label={fr.nav.principale}>
        {ONGLETS.map((onglet) => (
          <a
            key={onglet.route}
            href={adresseRoute(onglet.route)}
            aria-current={ongletActif === onglet.route ? 'page' : undefined}
          >
            {onglet.libelle}
            {onglet.route === 'sauvegarde' && ctx.rappel.du ? <span class="repere-afaire"> · à faire</span> : null}
          </a>
        ))}
      </nav>
    </div>
  );
}

export function EcranErreur({ message }: { message: string }) {
  return (
    <div class="plein-ecran">
      <div>
        <h1>{fr.appNom}</h1>
        <Alerte type="danger" role="alert">
          {message}
        </Alerte>
      </div>
    </div>
  );
}
