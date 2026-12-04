import { describe, expect, it } from 'vitest';
import { suivreInstallation, type EtatMiseAJour } from '../../src/platform/pwa';

class FauxWorker extends EventTarget {
  state: ServiceWorkerState = 'installing';
  passerA(etat: ServiceWorkerState): void {
    this.state = etat;
    this.dispatchEvent(new Event('statechange'));
  }
}

function fauxEnregistrement(installing: FauxWorker | null) {
  const cible = new EventTarget();
  const registration = {
    installing: installing as unknown as ServiceWorker | null,
    active: null,
    addEventListener: cible.addEventListener.bind(cible) as ServiceWorkerRegistration['addEventListener'],
    declencher: (w: FauxWorker) => {
      (registration as { installing: ServiceWorker | null }).installing = w as unknown as ServiceWorker;
      cible.dispatchEvent(new Event('updatefound'));
    },
  };
  return registration;
}

describe('mises à jour de l\'application', () => {
  it('annonce « prêt hors connexion » à la première installation', () => {
    const worker = new FauxWorker();
    const registration = fauxEnregistrement(worker);
    const recus: Partial<EtatMiseAJour>[] = [];
    suivreInstallation(registration, () => false, (e) => recus.push(e));
    worker.passerA('installed');
    expect(recus).toEqual([{ pretHorsConnexion: true }]);
  });

  it('propose la mise à jour (sans l\'imposer) quand une version existait déjà', () => {
    const registration = fauxEnregistrement(null);
    const recus: Partial<EtatMiseAJour>[] = [];
    suivreInstallation(registration, () => true, (e) => recus.push(e));
    const nouveau = new FauxWorker();
    registration.declencher(nouveau);
    expect(recus).toEqual([]);
    nouveau.passerA('installed');
    expect(recus).toEqual([{ miseAJourDisponible: true }]);
  });

  it('ne dit rien tant que l\'installation n\'est pas terminée', () => {
    const worker = new FauxWorker();
    const registration = fauxEnregistrement(worker);
    const recus: Partial<EtatMiseAJour>[] = [];
    suivreInstallation(registration, () => true, (e) => recus.push(e));
    worker.passerA('activating');
    worker.passerA('activated');
    expect(recus).toEqual([]);
  });
});
