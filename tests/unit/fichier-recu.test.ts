import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  compterLancement,
  deposerFichierRecu,
  fichierRecuEnAttente,
  FENETRE_LANCEMENTS_MS,
  installerReceptionFichiers,
  installerReceptionPartage,
  oublierLancements,
  prendreFichierRecu,
  surFichierRecu,
  surNombreOuvert,
} from '../../src/platform/fichier-recu';
import { CACHE_PARTAGE, clePartage, ENTETE_NOM, ENTETE_NOMBRE, ENTETE_RECU_A } from '../../src/platform/partage-constantes';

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
  oublierLancements();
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
    expect(prendreFichierRecu()).toEqual({ fichier, nombre: 1, origine: 'ordinateur' });
  });

  it('plusieurs fichiers ouverts ensemble : le premier seulement, et le nombre est gardé pour prévenir l\'utilisateur', async () => {
    const f = fenetre(true);
    installerReceptionFichiers();
    const premier = new File(['1'], 'a.kombien');
    const second = new File(['2'], 'b.kombien');
    await f.consommateur()({ files: [{ getFile: async () => premier }, { getFile: async () => second }] });
    expect(prendreFichierRecu()).toEqual({ fichier: premier, nombre: 2, origine: 'ordinateur' });
  });

  it('un fichier illisible (déplacé, supprimé) est signalé sans planter', async () => {
    const f = fenetre(true);
    installerReceptionFichiers();
    await f.consommateur()({ files: [{ getFile: async () => { throw new DOMException('introuvable', 'NotFoundError'); } }] });
    expect(prendreFichierRecu()).toEqual({ fichier: null, nombre: 1, origine: 'ordinateur' });
    expect(f.hash()).toBe('#/sauvegarde/recuperer');
  });
});

describe('deux fichiers ouverts ensemble = deux lancements d\'un fichier (cas observé sous Windows)', () => {
  it('regroupe les lancements rapprochés : le premier fichier est gardé, le nombre augmente', () => {
    expect(compterLancement(1, 1000)).toEqual({ premier: true, nombre: 1, rang: 1, delaiMs: null });
    expect(compterLancement(1, 1400)).toEqual({ premier: false, nombre: 2, rang: 2, delaiMs: 400 });
    expect(compterLancement(1, 1900)).toEqual({ premier: false, nombre: 3, rang: 3, delaiMs: 500 });
  });

  it('un lancement plus tardif (autre ouverture volontaire) repart de zéro', () => {
    compterLancement(1, 1000);
    expect(compterLancement(1, 1000 + FENETRE_LANCEMENTS_MS).premier).toBe(true);
    expect(compterLancement(1, 1000 + FENETRE_LANCEMENTS_MS + 50).premier).toBe(false);
  });

  it('le second lancement ne remplace pas le fichier : il prévient seulement (nombre mis à jour, abonnés prévenus)', async () => {
    const f = fenetre(true);
    installerReceptionFichiers();
    const nombres: number[] = [];
    const arreter = surNombreOuvert((n) => nombres.push(n));
    const premier = new File(['1'], 'a.kombien');
    const second = new File(['2'], 'b.kombien');
    await f.consommateur()({ files: [{ getFile: async () => premier }] });
    await f.consommateur()({ files: [{ getFile: async () => second }] });
    arreter();
    expect(nombres).toEqual([2]);
    expect(prendreFichierRecu()).toEqual({ fichier: premier, nombre: 2, origine: 'ordinateur' });
  });

  it('même si le premier fichier est déjà pris par l\'écran, le second lancement met le nombre à jour', async () => {
    const f = fenetre(true);
    installerReceptionFichiers();
    const nombres: number[] = [];
    surNombreOuvert((n) => nombres.push(n));
    await f.consommateur()({ files: [{ getFile: async () => new File(['1'], 'a.kombien') }] });
    expect(prendreFichierRecu()?.nombre).toBe(1);
    await f.consommateur()({ files: [{ getFile: async () => new File(['2'], 'b.kombien') }] });
    expect(nombres).toEqual([2]);
    expect(fichierRecuEnAttente()).toBe(false);
  });
});

function cacheFictif(): { caches: unknown; contenu: Map<string, Response>; supprimes: string[] } {
  const contenu = new Map<string, Response>();
  const supprimes: string[] = [];
  const caches = {
    delete: async (nom: string) => {
      supprimes.push(nom);
      contenu.clear();
      return true;
    },
    open: async () => ({
      match: async (cle: string) => contenu.get(cle)?.clone(),
      put: async (cle: string, reponse: Response) => void contenu.set(cle, reponse),
    }),
  };
  return { caches, contenu, supprimes };
}

function fenetrePartage(recherche: string): { adresse: () => string; hash: () => string } {
  const lieu = { search: recherche, pathname: '/budget-app/', hash: '#/sauvegarde/recuperer', origin: 'https://exemple.test' };
  vi.stubGlobal('window', {
    location: lieu,
    history: { replaceState: (_a: unknown, _b: string, url: string) => void (lieu.search = url.includes('?') ? '?' : '') },
  });
  return { adresse: () => lieu.search, hash: () => lieu.hash };
}

describe('réception par « Partager » (Android, expérimental)', () => {
  const cle = clePartage('https://exemple.test/budget-app/');

  function reponsePartagee(texte: string, nom: string, nombre = 1): Response {
    return new Response(texte, {
      headers: { [ENTETE_NOM]: encodeURIComponent(nom), [ENTETE_NOMBRE]: String(nombre), [ENTETE_RECU_A]: String(Date.now() - 120) },
    });
  }

  it('lit le fichier du cache temporaire, VIDE le cache aussitôt, et le dépose pour « Récupérer » (rien n\'est restauré)', async () => {
    const c = cacheFictif();
    c.contenu.set(cle, reponsePartagee('contenu chiffré', 'KOMBIEN-06-12-26-14h30.kombien'));
    vi.stubGlobal('caches', c.caches);
    const f = fenetrePartage('?partage=1');
    await installerReceptionPartage();
    const recu = prendreFichierRecu();
    expect(recu?.origine).toBe('partage');
    expect(recu?.nombre).toBe(1);
    expect(recu?.fichier?.name).toBe('KOMBIEN-06-12-26-14h30.kombien');
    expect(await recu?.fichier?.text()).toBe('contenu chiffré');
    expect(c.supprimes).toContain(CACHE_PARTAGE);
    expect(c.contenu.size).toBe(0);
    expect(f.adresse()).toBe('');
    expect(f.hash()).toBe('#/sauvegarde/recuperer');
  });

  it('un nom de fichier avec accents et espaces est retrouvé tel quel (jamais utilisé pour décider quoi que ce soit)', async () => {
    const c = cacheFictif();
    c.contenu.set(cle, reponsePartagee('x', 'Sauvegarde été 2026 (1).kombien', 2));
    vi.stubGlobal('caches', c.caches);
    fenetrePartage('?partage=1');
    await installerReceptionPartage();
    const recu = prendreFichierRecu();
    expect(recu?.fichier?.name).toBe('Sauvegarde été 2026 (1).kombien');
    expect(recu?.nombre).toBe(2);
  });

  it('partage annoncé mais fichier introuvable : message prévu (fichier nul), cache vidé, rien ne plante', async () => {
    const c = cacheFictif();
    vi.stubGlobal('caches', c.caches);
    fenetrePartage('?partage=1');
    await installerReceptionPartage();
    expect(prendreFichierRecu()).toEqual({ fichier: null, nombre: 1, origine: 'partage' });
  });

  it('échec annoncé par le service worker (fichier vide, trop gros, erreur) : message prévu, cache vidé', async () => {
    for (const echec of ['vide', 'trop-gros', 'erreur']) {
      const c = cacheFictif();
      vi.stubGlobal('caches', c.caches);
      fenetrePartage(`?partage=${echec}`);
      await installerReceptionPartage();
      expect(prendreFichierRecu()).toEqual({ fichier: null, nombre: 1, origine: 'partage' });
      expect(c.supprimes).toContain(CACHE_PARTAGE);
    }
  });

  it('démarrage normal (sans « ?partage= ») : tout fichier partagé resté dans le cache est supprimé, rien n\'est déposé', async () => {
    const c = cacheFictif();
    c.contenu.set(cle, reponsePartagee('oublié', 'a.kombien'));
    vi.stubGlobal('caches', c.caches);
    fenetrePartage('');
    await installerReceptionPartage();
    expect(fichierRecuEnAttente()).toBe(false);
    expect(c.supprimes).toContain(CACHE_PARTAGE);
    expect(c.contenu.size).toBe(0);
  });

  it('sans cache disponible dans le navigateur : aucune erreur', async () => {
    vi.stubGlobal('caches', undefined);
    fenetrePartage('');
    await expect(installerReceptionPartage()).resolves.toBeUndefined();
  });
});
