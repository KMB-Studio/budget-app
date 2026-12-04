// Installation de l'application et mises à jour du service worker.
// Mise à jour « en deux temps » : la nouvelle version est téléchargée en arrière-plan,
// puis l'utilisateur choisit le bon moment pour l'appliquer (jamais au milieu d'une saisie).

import { CHEMIN_BASE, DELAI_VERIFICATION_MISE_A_JOUR } from '../config/app-config';

/** Événement propre à Chrome / Edge / Android : l'invitation à installer l'application. */
export interface EvenementInstallation extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface EtatMiseAJour {
  /** Une nouvelle version est prête et attend l'accord de l'utilisateur. */
  miseAJourDisponible: boolean;
  /** L'application a été mise en cache : elle fonctionne sans connexion. */
  pretHorsConnexion: boolean;
}

export interface ControleServiceWorker {
  /** Active la version en attente ; la page se recharge toute seule ensuite. */
  appliquerMiseAJour(): void;
  /** Vérifie maintenant s'il existe une nouvelle version. */
  verifierMaintenant(): Promise<void>;
}

/**
 * Interprète les changements d'état d'un service worker en cours d'installation.
 * Fonction séparée pour être testée sans navigateur.
 */
export function suivreInstallation(
  registration: Pick<ServiceWorkerRegistration, 'installing' | 'active'> & {
    addEventListener: ServiceWorkerRegistration['addEventListener'];
  },
  aUnControleur: () => boolean,
  surChangement: (etat: Partial<EtatMiseAJour>) => void,
): void {
  const suivre = (worker: ServiceWorker | null): void => {
    if (!worker) {
      return;
    }
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') {
        if (aUnControleur()) {
          // Il existait déjà une version : la nouvelle attend l'accord de l'utilisateur.
          surChangement({ miseAJourDisponible: true });
        } else {
          // Première installation : tout est maintenant disponible hors connexion.
          surChangement({ pretHorsConnexion: true });
        }
      }
    });
  };
  suivre(registration.installing);
  registration.addEventListener('updatefound', () => suivre(registration.installing));
}

export async function enregistrerServiceWorker(
  surChangement: (etat: Partial<EtatMiseAJour>) => void,
): Promise<ControleServiceWorker | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  let registration: ServiceWorkerRegistration;
  try {
    registration = await navigator.serviceWorker.register(`${CHEMIN_BASE}sw.js`, { scope: CHEMIN_BASE });
  } catch {
    return null;
  }

  const aUnControleurAuDepart = navigator.serviceWorker.controller !== null;
  if (registration.active && aUnControleurAuDepart) {
    surChangement({ pretHorsConnexion: true });
  }
  if (registration.waiting && aUnControleurAuDepart) {
    surChangement({ miseAJourDisponible: true });
  }
  suivreInstallation(registration, () => navigator.serviceWorker.controller !== null, surChangement);

  let rechargementEnCours = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Après une mise à jour acceptée, on recharge pour utiliser la nouvelle version.
    // (Pas de rechargement lors de la toute première prise de contrôle.)
    if (aUnControleurAuDepart && !rechargementEnCours) {
      rechargementEnCours = true;
      window.location.reload();
    }
  });

  const verifierMaintenant = async (): Promise<void> => {
    try {
      await registration.update();
    } catch {
      // Hors connexion : sans importance, on réessaiera plus tard.
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void verifierMaintenant();
    }
  });
  window.setInterval(() => void verifierMaintenant(), DELAI_VERIFICATION_MISE_A_JOUR);

  return {
    appliquerMiseAJour: () => {
      registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
    },
    verifierMaintenant,
  };
}

/**
 * Écoute l'invitation d'installation (Chrome, Edge, Android). Retourne une fonction pour arrêter d'écouter.
 * Sur iPhone et iPad, cet événement n'existe pas : l'application affiche des instructions à la place.
 */
export function ecouterInvitationInstallation(
  surInvitation: (evenement: EvenementInstallation | null) => void,
): () => void {
  const quandPropose = (e: Event): void => {
    e.preventDefault();
    surInvitation(e as EvenementInstallation);
  };
  const quandInstallee = (): void => surInvitation(null);
  window.addEventListener('beforeinstallprompt', quandPropose);
  window.addEventListener('appinstalled', quandInstallee);
  return () => {
    window.removeEventListener('beforeinstallprompt', quandPropose);
    window.removeEventListener('appinstalled', quandInstallee);
  };
}
