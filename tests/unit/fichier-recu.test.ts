import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deposerFichierRecu,
  fichierRecuEnAttente,
  installerReceptionFichiers,
  prendreFichierRecu,
  surFichierRecu,
} from '../../src/platform/fichier-recu';

type Consommateur = (parametres: { files?: Array<{ getFile: () => Promise<File> }> }) => void | Promise<void>;

function fenetre(avecFileAttente: boolean): { consommateur: () => Consommateur; hash: () => string } {
  let consommateur: Consommateur | null = null;
  const lieu = { hash: '#/' };
  vi.stubGlobal('window', {
    location: lieu,
    ...(avecFileAttente ? { launchQueue: { setConsumer: (c: Consommateur) => void (consommateur = c) } } : {}),
  });
  return { consommateur: () => consommateur!, hash: () => lieu.hash };
}

beforeEach(() => {
  prendreFichierRecu(); // vide la mémoire entre deux tests
});
afterEach(() => vi.unstubAllGlobals());

describe('fichier ouvert par le système (double-clic)', () => {
  it('un fichier déposé ne peut être pris qu\'une seule fois, puis il est oublié', () => {
    const fichier = new File(['x'], 'KOMBIEN-06-12-26-14h30.kombien');
    deposerFichierRecu({ fichier, nombre: 1 });
    expect(fichierRecuEnAttente()).toBe(true);
    expect(prendreFichierRecu()?.fichier).toBe(fichier);
    expect(fichierRecuEnAttente()).toBe(false);
    expect(prendreFichierRecu()).toBeNull();
  });

  it('prévient les abonnés à l\'arrivée d\'un fichier, et plus après le désabonnement', () => {
    const ecouteur = vi.fn();
    const arreter = surFichierRecu(ecouteur);
    deposerFichierRecu({ fichier: null, nombre: 1 });
    expect(ecouteur).toHaveBeenCalledTimes(1);
    arreter();
    deposerFichierRecu({ fichier: null, nombre: 1 });
    expect(ecouteur).toHaveBeenCalledTimes(1);
  });

  it('ne branche rien (et le dit) quand le navigateur ne gère pas l\'ouverture de fichiers (Android, iPhone, Firefox)', () => {
    fenetre(false);
    expect(installerReceptionFichiers()).toBe(false);
  });

  it('un lancement normal (icône, lien) ne dépose rien et ne change pas d\'écran', async () => {
    const f = fenetre(true);
    expect(installerReceptionFichiers()).toBe(true);
    await f.consommateur()({ files: [] });
    await f.consommateur()({});
    expect(fichierRecuEnAttente()).toBe(false);
    expect(f.hash()).toBe('#/');
  });

  it('un fichier ouvert est déposé en mémoire et mène à « Récupérer mes données » : aucune restauration', async () => {
    const f = fenetre(true);
    installerReceptionFichiers();
    const fichier = new File(['contenu'], 'KOMBIEN-06-12-26-14h30.kombien');
    await f.consommateur()({ files: [{ getFile: async () => fichier }] });
    expect(f.hash()).toBe('#/sauvegarde/recuperer');
    expect(prendreFichierRecu()).toEqual({ fichier, nombre: 1 });
  });

  it('plusieurs fichiers ouverts ensemble : le premier seulement, et le nombre est gardé pour prévenir l\'utilisateur', async () => {
    const f = fenetre(true);
    installerReceptionFichiers();
    const premier = new File(['1'], 'a.kombien');
    const second = new File(['2'], 'b.kombien');
    await f.consommateur()({ files: [{ getFile: async () => premier }, { getFile: async () => second }] });
    expect(prendreFichierRecu()).toEqual({ fichier: premier, nombre: 2 });
  });

  it('un fichier illisible (déplacé, supprimé) est signalé sans planter', async () => {
    const f = fenetre(true);
    installerReceptionFichiers();
    await f.consommateur()({ files: [{ getFile: async () => { throw new DOMException('introuvable', 'NotFoundError'); } }] });
    expect(prendreFichierRecu()).toEqual({ fichier: null, nombre: 1 });
    expect(f.hash()).toBe('#/sauvegarde/recuperer');
  });
});
