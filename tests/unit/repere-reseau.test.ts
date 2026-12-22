import { h, options, render } from 'preact';
import { expect, test, vi } from 'vitest';
import { useReseau } from '../../src/ui/Layout';

// Utilise Preact réel avec un composant sans DOM visible : on contrôle seulement
// l'instant de l'effet passif et les événements réseau, sans requête réseau réelle.
async function verifierReseau(initial: boolean, avantAbonnement: boolean): Promise<void> {
  const cible = new EventTarget();
  const ajout = vi.spyOn(cible, 'addEventListener');
  const retrait = vi.spyOn(cible, 'removeEventListener');
  const navigateur = { onLine: initial };
  const effets: Array<() => void> = [];
  const ancienOrdonnanceur = options.requestAnimationFrame;
  options.requestAnimationFrame = (effet) => { effets.push(effet); };
  vi.stubGlobal('window', cible);
  vi.stubGlobal('navigator', navigateur);
  const parent = { childNodes: [], firstChild: null, ownerDocument: {} } as unknown as HTMLElement;
  let observe: boolean | undefined;
  function Sonde() {
    observe = useReseau();
    return null;
  }
  const attendreRendu = () => new Promise<void>((resolve) => setImmediate(resolve));
  async function viderEffets() {
    while (effets.length) effets.splice(0).forEach((effet) => effet());
    await attendreRendu();
  }
  async function changerReseau(enLigne: boolean) {
    navigateur.onLine = enLigne;
    cible.dispatchEvent(new Event(enLigne ? 'online' : 'offline'));
    await attendreRendu();
  }
  try {
    render(h(Sonde, {}), parent);
    expect(observe).toBe(initial);
    expect(ajout).not.toHaveBeenCalled();
    expect(effets).toHaveLength(1);
    if (avantAbonnement) {
      await changerReseau(!initial);
      expect(ajout).not.toHaveBeenCalled();
    }
    await viderEffets();
    expect(ajout.mock.calls.map(([type]) => type)).toEqual(['online', 'offline']);
    // Aucun nouvel événement n'est requis pour rattraper un changement manqué.
    expect(observe).toBe(avantAbonnement ? !initial : initial);
    await changerReseau(false);
    expect(observe).toBe(false);
    await changerReseau(true);
    expect(observe).toBe(true);
    await changerReseau(false);
    expect(observe).toBe(false);
  } finally {
    try {
      render(null, parent);
      await viderEffets();
      expect(retrait.mock.calls).toEqual(ajout.mock.calls);
    } finally {
      options.requestAnimationFrame = ancienOrdonnanceur;
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  }
}

test('repère réseau : coupure et reconnexion après abonnement', async () => {
  await verifierReseau(true, false);
});
test('repère réseau : ouverture hors connexion puis reconnexion', async () => {
  await verifierReseau(false, false);
});
test('repère réseau : coupure entre premier rendu et abonnement', async () => {
  await verifierReseau(true, true);
});
test('repère réseau : reconnexion entre premier rendu et abonnement', async () => {
  await verifierReseau(false, true);
});
