import { describe, expect, it } from 'vitest';
import { appliquerChoixDepenses, ErreurMoteur, type FaitsBudgets, type FaitsMoteur } from '../../../src/engine/index';
import { E, faits, mensuelle, regle } from './aides';
import {
  bilanDu,
  budget,
  budgetsJeuDeDepart,
  calculerB,
  confirmation,
  depense,
  faitsJeuDeDepart,
  ligneDe,
  verifierInvariantsBudgets,
  ventilee,
} from './aides-budgets';

// Temps 2B-1 : S-209 (cumulés confirmés et non confirmés), S-214, S-215, S-217, S-218, S-222, S-223, S-224 et S-120 rejoué.
// Les chiffres attendus sont ceux des documents validés (copiés ici, jamais recalculés avec le moteur).

const MARS = { jusquau: '2027-03-31', aujourdhui: '2027-03-31' };

function sain(f: FaitsMoteur, b: FaitsBudgets, resultat: ReturnType<typeof calculerB>): void {
  expect(verifierInvariantsBudgets(f, b, resultat)).toEqual([]);
}

describe('2B-1 — S-209 : budgets cumulés après trois mois d\'absence (confirmés et non confirmés)', () => {
  const salaire = [mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28)];
  const f = faits({ regles: salaire, debutSuivi: '2027-01-01' });
  const budgets = [
    budget('courses', E('300,00'), ['courses']),
    budget('loisirs', E('80,00'), ['loisirs']),
    budget('provision', E('40,00'), ['provision']),
  ];
  const t = (jour: string): string => `${jour}T09:00:00Z`;
  // Janvier à mars : courses 180 + 300 + 300 (restant 120,00 €), loisirs tout dépensé (80 par mois), provision intacte (120,00 €).
  const dependesDuTrimestre = [
    depense('c-jan', '2027-01-15', E('180,00'), 'courses', { modifieeLe: t('2027-01-15') }),
    depense('c-fev', '2027-02-15', E('300,00'), 'courses', { modifieeLe: t('2027-02-15') }),
    depense('c-mar', '2027-03-15', E('300,00'), 'courses', { modifieeLe: t('2027-03-15') }),
    depense('l-jan', '2027-01-20', E('80,00'), 'loisirs', { modifieeLe: t('2027-01-20') }),
    depense('l-fev', '2027-02-20', E('80,00'), 'loisirs', { modifieeLe: t('2027-02-20') }),
    depense('l-mar', '2027-03-20', E('80,00'), 'loisirs', { modifieeLe: t('2027-03-20') }),
  ];
  const confirmeesJusquaMars = [
    confirmation('c1', '2027-01-01', '2027-01-31', t('2027-04-01')),
    confirmation('c2', '2027-02-01', '2027-02-28', t('2027-04-01')),
    confirmation('c3', '2027-03-01', '2027-03-31', t('2027-04-01')),
  ];
  const JUILLET = { jusquau: '2027-07-31', aujourdhui: '2027-07-01' };

  it('au 1er juillet 2027 : courses 1 320,00 € dont 900,00 € non confirmés ; loisirs 320,00 € dont 240,00 € ; provision 280,00 € dont 120,00 € ; total 1 920,00 € dont 1 260,00 € non confirmés', () => {
    const b: FaitsBudgets = { budgets, depenses: dependesDuTrimestre, confirmations: confirmeesJusquaMars };
    const r = calculerB(f, b, JUILLET);
    const courses = ligneDe(r, '2027-07-01', 'courses');
    expect([courses.dotation, courses.cumuleEntrantSur, courses.cumuleEntrantNonConfirme, courses.disponible]).toEqual([E('300,00'), E('120,00'), E('900,00'), E('1 320,00')]);
    expect(courses.reellementDisponible).toBe(E('420,00'));
    const loisirs = ligneDe(r, '2027-07-01', 'loisirs');
    expect([loisirs.cumuleEntrantSur, loisirs.cumuleEntrantNonConfirme, loisirs.disponible]).toEqual([0, E('240,00'), E('320,00')]);
    const provision = ligneDe(r, '2027-07-01', 'provision');
    expect([provision.cumuleEntrantSur, provision.cumuleEntrantNonConfirme, provision.disponible]).toEqual([E('120,00'), E('120,00'), E('280,00')]);
    const lignes = bilanDu(r, '2027-07-01').budgets.lignes;
    expect(lignes.reduce((s, l) => s + l.disponible, 0)).toBe(E('1 920,00'));
    expect(lignes.reduce((s, l) => s + l.cumuleEntrantNonConfirme, 0)).toBe(E('1 260,00'));
    // Le reste libre n'est pas touché (aucun dépassement) : revenus 3 500,00 − dotations 420,00 = 3 080,00 €.
    expect(bilanDu(r, '2027-07-01').resteLibre).toBe(E('3 080,00'));
    sain(f, b, r);
  });

  it('(a) elle confirme avril seul : non confirmés courses 600,00 €, loisirs 160,00 €, provision 80,00 € (840,00 € en tout)', () => {
    const b: FaitsBudgets = {
      budgets,
      depenses: dependesDuTrimestre,
      confirmations: [...confirmeesJusquaMars, confirmation('c4', '2027-04-01', '2027-04-30', t('2027-07-01'))],
    };
    const r = calculerB(f, b, JUILLET);
    const nonConfirme = (id: string): number => ligneDe(r, '2027-07-01', id).cumuleEntrantNonConfirme;
    expect([nonConfirme('courses'), nonConfirme('loisirs'), nonConfirme('provision')]).toEqual([E('600,00'), E('160,00'), E('80,00')]);
    expect(nonConfirme('courses') + nonConfirme('loisirs') + nonConfirme('provision')).toBe(E('840,00'));
    sain(f, b, r);
  });

  it('(b) elle saisit ses dépenses réelles (courses 700,00 €, loisirs 150,00 €) et confirme les trois périodes : courses 320,00 € (620,00 € disponibles), loisirs 90,00 € (170,00 €), provision 280,00 €, plus rien de non confirmé', () => {
    const reelles = [
      depense('c-avr', '2027-04-10', E('300,00'), 'courses', { modifieeLe: t('2027-07-01') }),
      depense('c-mai', '2027-05-10', E('300,00'), 'courses', { modifieeLe: t('2027-07-01') }),
      depense('c-juin', '2027-06-10', E('100,00'), 'courses', { modifieeLe: t('2027-07-01') }),
      depense('l-avr', '2027-04-12', E('50,00'), 'loisirs', { modifieeLe: t('2027-07-01') }),
      depense('l-mai', '2027-05-12', E('50,00'), 'loisirs', { modifieeLe: t('2027-07-01') }),
      depense('l-juin', '2027-06-12', E('50,00'), 'loisirs', { modifieeLe: t('2027-07-01') }),
    ];
    const toutes = [
      ...confirmeesJusquaMars,
      confirmation('c4', '2027-04-01', '2027-04-30', t('2027-07-02')),
      confirmation('c5', '2027-05-01', '2027-05-31', t('2027-07-02')),
      confirmation('c6', '2027-06-01', '2027-06-30', t('2027-07-02')),
    ];
    const b: FaitsBudgets = { budgets, depenses: [...dependesDuTrimestre, ...reelles], confirmations: toutes };
    const r = calculerB(f, b, JUILLET);
    const courses = ligneDe(r, '2027-07-01', 'courses');
    const loisirs = ligneDe(r, '2027-07-01', 'loisirs');
    const provision = ligneDe(r, '2027-07-01', 'provision');
    expect([courses.cumuleEntrant, courses.disponible]).toEqual([E('320,00'), E('620,00')]);
    expect([loisirs.cumuleEntrant, loisirs.disponible]).toEqual([E('90,00'), E('170,00')]);
    expect(provision.disponible).toBe(E('280,00'));
    for (const l of [courses, loisirs, provision]) {
      expect(l.cumuleEntrantNonConfirme).toBe(0);
    }
    expect(bilanDu(r, '2027-07-01').resteLibre).toBe(E('3 080,00')); // aucun dépassement : le reste libre ne bouge pas
    sain(f, b, r);
  });

  it('(c) une dépense de 40,00 € datée de mai, ajoutée après la confirmation de mai : la confirmation de mai tombe ; la part de mai redevient non confirmée', () => {
    const toutes = [
      ...confirmeesJusquaMars,
      confirmation('c4', '2027-04-01', '2027-04-30', t('2027-07-01')),
      confirmation('c5', '2027-05-01', '2027-05-31', t('2027-07-01')),
      confirmation('c6', '2027-06-01', '2027-06-30', t('2027-07-01')),
    ];
    const apres = depense('l-mai', '2027-05-20', E('40,00'), 'loisirs', { modifieeLe: '2027-07-01T10:00:00Z' });
    const b: FaitsBudgets = { budgets, depenses: [...dependesDuTrimestre, apres], confirmations: toutes };
    const r = calculerB(f, b, JUILLET);
    expect(bilanDu(r, '2027-05-01').budgets.etatDepenses).toBe('non-confirmees');
    expect(bilanDu(r, '2027-04-01').budgets.etatDepenses).toBe('a-jour');
    expect(bilanDu(r, '2027-06-01').budgets.etatDepenses).toBe('a-jour');
    const loisirs = ligneDe(r, '2027-07-01', 'loisirs');
    // La dépense prend dans le sûr d'abord (avril) ; la dotation de mai (80,00 €) devient la part non confirmée.
    expect([loisirs.cumuleEntrantSur, loisirs.cumuleEntrantNonConfirme]).toEqual([E('120,00'), E('80,00')]);
    expect(ligneDe(r, '2027-07-01', 'courses').cumuleEntrantNonConfirme).toBe(E('300,00'));
    sain(f, { budgets, depenses: [...dependesDuTrimestre, apres], confirmations: toutes }, r);
  });

  it('(d) aucune somme ne revient dans le reste libre ni ne part vers l\'épargne toute seule : le reste libre est le même, confirmé ou non', () => {
    const sans = calculerB(f, { budgets, depenses: dependesDuTrimestre }, JUILLET);
    const avec = calculerB(f, { budgets, depenses: dependesDuTrimestre, confirmations: confirmeesJusquaMars }, JUILLET);
    expect(sans.periodes.map((p) => p.resteLibre)).toEqual(avec.periodes.map((p) => p.resteLibre));
    expect(sans.periodes.map((p) => p.epargnePrevue)).toEqual(avec.periodes.map((p) => p.epargnePrevue));
    // Sans aucune confirmation, tout est non confirmé : jamais « réellement disponible ».
    expect(ligneDe(sans, '2027-07-01', 'courses').reellementDisponible).toBe(E('300,00'));
  });
});

describe('2B-1 — S-214 et S-215', () => {
  it('S-214 : « pharmacie » dans deux budgets : K16, période à vérifier, aucun reste libre ; retirée d\'un des deux : imprévus restant 70,00 €, achats 60,00 €, reste libre 322,32 €', () => {
    const f = faitsJeuDeDepart();
    const deux: FaitsBudgets = {
      budgets: budgetsJeuDeDepart().map((x) =>
        x.id === 'imprevus' || x.id === 'achats-personnels' ? { ...x, categories: [...x.categories, { categorie: 'pharmacie' }] } : x,
      ),
      depenses: [depense('ph', '2027-01-12', E('30,00'), 'pharmacie')],
    };
    const r = calculerB(f, deux, { jusquau: '2027-01-31', aujourdhui: '2027-01-31' });
    const janvier = bilanDu(r, '2027-01-01');
    expect(janvier.incoherences.map((k) => k.code)).toContain('K16');
    expect(janvier.aVerifier).toBe(true);
    expect(janvier.resteLibre).toBeNull();
    expect(janvier.fiabilite).toBe('insuffisant');
    // Le moteur ne choisit jamais : la dépense n'est rangée dans aucun des deux budgets, jamais comptée deux fois.
    expect(janvier.budgets.depensesNonAttribuees).toBe(E('30,00'));
    expect(ligneDe(r, '2027-01-01', 'imprevus').depense).toBe(0);
    expect(ligneDe(r, '2027-01-01', 'achats-personnels').depense).toBe(0);
    sain(f, deux, r);

    const corrige: FaitsBudgets = {
      budgets: deux.budgets.map((x) => (x.id === 'achats-personnels' ? { ...x, categories: [{ categorie: 'achats personnels' }] } : x)),
      depenses: deux.depenses ?? [],
    };
    const apres = calculerB(f, corrige, { jusquau: '2027-01-31', aujourdhui: '2027-01-31' });
    expect(ligneDe(apres, '2027-01-01', 'imprevus').restant).toBe(E('70,00'));
    expect(ligneDe(apres, '2027-01-01', 'achats-personnels').restant).toBe(E('60,00'));
    expect(bilanDu(apres, '2027-01-01').resteLibre).toBe(E('322,32'));
    sain(f, corrige, apres);
  });

  it('S-215 : le budget achats personnels (60,00 €) archivé avec 60,00 € restants : budgets 850,00 € ; reste libre propre 382,32 € ; une dépense de 25,00 € dans sa catégorie est hors budget : 357,32 € ; les 60,00 € restent affectés', () => {
    const f = faitsJeuDeDepart();
    const budgets = budgetsJeuDeDepart().map((x) => (x.id === 'achats-personnels' ? { ...x, archiveLe: '2027-02-01' } : x));
    const sans: FaitsBudgets = { budgets };
    const propre = calculerB(f, sans, { jusquau: '2027-02-28', aujourdhui: '2027-02-28' });
    expect(bilanDu(propre, '2027-02-01').budgetsReserves).toBe(E('850,00'));
    expect(bilanDu(propre, '2027-02-01').resteLibre).toBe(E('382,32'));
    const avec: FaitsBudgets = { budgets, depenses: [depense('ap', '2027-02-10', E('25,00'), 'achats personnels')] };
    const r = calculerB(f, avec, { jusquau: '2027-02-28', aujourdhui: '2027-02-28' });
    expect(bilanDu(r, '2027-02-01').resteLibre).toBe(E('357,32'));
    expect(bilanDu(r, '2027-02-01').budgets.depenses[0]?.imputation).toBe('hors-budget');
    const archive = ligneDe(r, '2027-02-01', 'achats-personnels');
    expect([archive.archive, archive.dotation, archive.depense, archive.restant]).toEqual([true, 0, 0, E('60,00')]);
    sain(f, avec, r);
  });
});

describe('2B-1 — S-217 : une dépense qui ressemble à la charge attendue (K14)', () => {
  const f = faitsJeuDeDepart();
  const edf = depense('d-edf', '2027-03-14', E('94,10'), 'energie');
  const base: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [edf] };

  it('sans réponse : proposée avec suggestion (2 jours, 4,56 %), période à vérifier, aucun reste libre', () => {
    const r = calculerB(f, base, MARS);
    expect(r.rapprochementsDepenses).toHaveLength(1);
    expect(r.rapprochementsDepenses[0]?.reference).toBe('d-edf');
    expect(r.rapprochementsDepenses[0]?.suggestion).toBe('edf@2027-03-12');
    expect(bilanDu(r, '2027-03-01').incoherences.map((k) => k.code)).toContain('K14');
    expect(bilanDu(r, '2027-03-01').resteLibre).toBeNull();
    sain(f, base, r);
  });

  it('(a) tu rattaches : la dépense devient le paiement, comptée une fois ; reste libre 318,22 € (S-102)', () => {
    const { faits: f2, budgets } = appliquerChoixDepenses(f, base, [{ genre: 'part', reference: 'd-edf', echeanceCle: 'edf@2027-03-12' }]);
    const r = calculerB(f2, budgets, MARS);
    expect(r.rapprochementsDepenses).toEqual([]);
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('318,22'));
    expect(bilanDu(r, '2027-03-01').budgets.depensesHorsBudget).toBe(0);
    expect(r.depensesHorsPeriodes).toEqual([]);
    sain(f2, budgets, r);
  });

  it('(b) « c\'est distinct » : l\'électricité reste à payer 90,00 € et la dépense compte hors budget ; reste libre 228,22 € ; jamais redemandé', () => {
    const { faits: f2, budgets } = appliquerChoixDepenses(f, base, [{ genre: 'part', reference: 'd-edf', echeanceCle: null }]);
    const r = calculerB(f2, budgets, MARS);
    expect(r.rapprochementsDepenses).toEqual([]);
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('228,22'));
    // Aucune redemande, quel que soit le calcul suivant.
    expect(calculerB(f2, budgets, { jusquau: '2027-03-31' }).rapprochementsDepenses).toEqual([]);
    sain(f2, budgets, r);
  });

  it('(c) une dépense d\'une autre catégorie (loisirs) : aucune alerte, rien n\'est proposé', () => {
    const autre: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d-loisirs', '2027-03-14', E('94,10'), 'loisirs')] };
    const r = calculerB(f, autre, MARS);
    expect(r.rapprochementsDepenses).toEqual([]);
    expect(bilanDu(r, '2027-03-01').incoherences).toEqual([]);
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('228,22'));
  });

  it('(d) à 80 jours de l\'échéance : proposée sans suggestion (éloignée), période à vérifier', () => {
    const taxe = { ...regle('taxe', 'charge', 'Taxe', E('94,00'), { type: 'annuelle', ancrage: '2026-06-01' }), categorie: 'taxe' };
    const f2 = faits({ regles: [...faitsJeuDeDepart().regles, taxe] });
    const loin: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d-taxe', '2027-03-13', E('94,10'), 'taxe')] };
    const r = calculerB(f2, loin, { jusquau: '2027-06-30', aujourdhui: '2027-06-30' });
    expect(r.rapprochementsDepenses).toHaveLength(1);
    expect(r.rapprochementsDepenses[0]?.suggestion).toBeNull();
    expect(r.rapprochementsDepenses[0]?.candidats[0]?.eloigne).toBe(true);
    expect(r.rapprochementsDepenses[0]?.candidats[0]?.ecartEnJours).toBe(80);
    expect(bilanDu(r, '2027-03-01').resteLibre).toBeNull();
    sain(f2, loin, r);
  });

  it('(e) dépense ventilée : seule la part « énergie » (94,10 €) est comparée ; rattachée, elle paie l\'électricité ; la part « courses » (65,90 €) reste une dépense ; 94,10 + 65,90 = 160,00 €', () => {
    const caisse = ventilee('caisse', '2027-03-14', [
      { categorie: 'energie', montant: E('94,10') },
      { categorie: 'courses', montant: E('65,90') },
    ]);
    const ventile: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [caisse] };
    const r = calculerB(f, ventile, MARS);
    expect(r.rapprochementsDepenses.map((x) => x.reference)).toEqual(['caisse#1']);
    expect(r.rapprochementsDepenses[0]?.suggestion).toBe('edf@2027-03-12');

    const rattache = appliquerChoixDepenses(f, ventile, [{ genre: 'part', reference: 'caisse#1', echeanceCle: 'edf@2027-03-12' }]);
    const r1 = calculerB(rattache.faits, rattache.budgets, MARS);
    expect(bilanDu(r1, '2027-03-01').resteLibre).toBe(E('318,22'));
    // La part « courses » reste une dépense dans son budget : janvier et février n'ont rien dépensé, le cumulé est de 1 000,00 €.
    expect(ligneDe(r1, '2027-03-01', 'courses').depense).toBe(E('65,90'));
    expect(ligneDe(r1, '2027-03-01', 'courses').restant).toBe(E('1 434,10'));
    expect(E('94,10') + E('65,90')).toBe(E('160,00'));
    sain(rattache.faits, rattache.budgets, r1);

    const distincte = appliquerChoixDepenses(f, ventile, [{ genre: 'part', reference: 'caisse#1', echeanceCle: null }]);
    const r2 = calculerB(distincte.faits, distincte.budgets, MARS);
    expect(bilanDu(r2, '2027-03-01').resteLibre).toBe(E('228,22'));
    expect(r2.rapprochementsDepenses).toEqual([]);
    expect(ligneDe(r2, '2027-03-01', 'courses').depense).toBe(E('65,90'));
    sain(distincte.faits, distincte.budgets, r2);
  });
});

describe('2B-1 — S-218 : deux dépenses identiques le même jour (doublons, R5.10)', () => {
  const f = faitsJeuDeDepart();
  const JAN = { jusquau: '2027-01-31', aujourdhui: '2027-01-31' };
  const deux = (): FaitsBudgets => ({
    budgets: budgetsJeuDeDepart(),
    depenses: [depense('s1', '2027-01-09', E('23,40'), 'courses', { libelle: 'Supermarché' }), depense('s2', '2027-01-09', E('23,40'), 'courses', { libelle: 'Supermarché' })],
  });

  it('sans réponse : un doublon probable, courses restant 453,20 €, reste libre 322,32 € (aucun effet sur le reste libre)', () => {
    const r = calculerB(f, deux(), JAN);
    expect(r.doublons).toEqual([{ depenseIds: ['s1', 's2'], date: '2027-01-09', total: E('23,40'), libelle: 'Supermarché' }]);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('453,20'));
    expect(bilanDu(r, '2027-01-01').resteLibre).toBe(E('322,32'));
    expect(bilanDu(r, '2027-01-01').aVerifier).toBe(false);
    sain(f, deux(), r);
  });

  it('(a) « c\'est un doublon » : la dépense va à la corbeille, restant 476,60 € ; elle revient si on annule', () => {
    const { budgets } = appliquerChoixDepenses(f, deux(), [{ genre: 'doublon', depenseId: 's2', reponse: 'doublon' }]);
    const r = calculerB(f, budgets, JAN);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('476,60'));
    expect(r.doublons).toEqual([]);
    const annule = { ...budgets, depenses: (budgets.depenses ?? []).map((d) => ({ ...d, supprimee: false })) };
    expect(ligneDe(calculerB(f, annule, JAN), '2027-01-01', 'courses').restant).toBe(E('453,20')); // (f) rien n'est supprimé seul
  });

  it('(b) « c\'est distinct » : 453,20 €, jamais redemandé', () => {
    const { budgets } = appliquerChoixDepenses(f, deux(), [
      { genre: 'doublon', depenseId: 's1', reponse: 'distincte' },
      { genre: 'doublon', depenseId: 's2', reponse: 'distincte' },
    ]);
    const r = calculerB(f, budgets, JAN);
    expect(r.doublons).toEqual([]);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('453,20'));
  });

  it('(c) même total, même jour, magasin différent, ou total différent d\'un centime : aucun avertissement ; casse, accents et espaces ignorés', () => {
    const magasins: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('m1', '2027-01-09', E('23,40'), 'courses', { libelle: 'Marché' }), depense('m2', '2027-01-09', E('23,40'), 'courses', { libelle: 'Primeur' })] };
    const centime: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('m1', '2027-01-09', E('23,40'), 'courses', { libelle: 'Marché' }), depense('m2', '2027-01-09', E('23,41'), 'courses', { libelle: 'Marché' })] };
    const jour: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('m1', '2027-01-09', E('23,40'), 'courses', { libelle: 'Marché' }), depense('m2', '2027-01-10', E('23,40'), 'courses', { libelle: 'Marché' })] };
    for (const b of [magasins, centime, jour]) {
      expect(calculerB(f, b, JAN).doublons).toEqual([]);
    }
    const ecritures: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('m1', '2027-01-09', E('23,40'), 'courses', { libelle: 'Café  Délice' }), depense('m2', '2027-01-09', E('23,40'), 'courses', { libelle: 'cafe délice ' })] };
    expect(calculerB(f, ecritures, JAN).doublons).toHaveLength(1);
  });

  it('(d) trois dépenses identiques : UN groupe, UNE alerte ; une à la corbeille et les deux autres distinctes : restant 453,20 €', () => {
    const trois: FaitsBudgets = {
      budgets: budgetsJeuDeDepart(),
      depenses: ['t1', 't2', 't3'].map((id) => depense(id, '2027-01-09', E('23,40'), 'courses', { libelle: 'Supermarché' })),
    };
    const r = calculerB(f, trois, JAN);
    expect(r.doublons).toHaveLength(1);
    expect(r.doublons[0]?.depenseIds).toEqual(['t1', 't2', 't3']);
    const { budgets } = appliquerChoixDepenses(f, trois, [
      { genre: 'doublon', depenseId: 't3', reponse: 'doublon' },
      { genre: 'doublon', depenseId: 't1', reponse: 'distincte' },
      { genre: 'doublon', depenseId: 't2', reponse: 'distincte' },
    ]);
    const apres = calculerB(f, budgets, JAN);
    expect(apres.doublons).toEqual([]);
    expect(ligneDe(apres, '2027-01-01', 'courses').restant).toBe(E('453,20'));
  });

  it('(e) pas de relance : le lendemain, après un rechargement ou une restauration, la même liste, une seule alerte ; « c\'est distinct » la fait disparaître pour toujours', () => {
    const premier = calculerB(f, deux(), JAN);
    const lendemain = calculerB(f, deux(), { jusquau: '2027-01-31', aujourdhui: '2027-01-10' });
    const restaure = calculerB(JSON.parse(JSON.stringify(f)) as FaitsMoteur, JSON.parse(JSON.stringify(deux())) as FaitsBudgets, { jusquau: '2027-02-28' });
    expect(lendemain.doublons).toEqual(premier.doublons);
    expect(restaure.doublons).toEqual(premier.doublons);
    expect(premier.doublons).toHaveLength(1);
  });
});

describe('2B-1 — S-222 et S-120 : un ticket retrouvé complète une dépense', () => {
  const f = faitsJeuDeDepart();
  const JAN = { jusquau: '2027-01-31', aujourdhui: '2027-01-31' };
  const saisie = depense('super', '2027-01-14', E('92,50'), 'courses', { libelle: 'Supermarché' });
  const ticket = {
    id: 'ticket-1',
    date: '2027-01-14',
    parts: [
      { categorie: 'courses', montant: E('65,00') },
      { categorie: 'achats personnels', montant: E('15,00') },
      { categorie: 'vetements', montant: E('12,50') },
    ],
  };

  it('sans ticket : courses restant 407,50 € ; le ticket proposé (même total, même date) ne rattache rien seul', () => {
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [saisie], tickets: [ticket] };
    const r = calculerB(f, b, JAN);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('407,50'));
    expect(r.propositionsTickets).toEqual([{ ticketId: 'ticket-1', depenseIds: ['super'] }]);
    sain(f, b, r);
  });

  it('après rattachement : UNE dépense de 92,50 € ventilée : courses 435,00 €, achats personnels 45,00 €, vêtements 137,50 € ; reste libre 322,32 €', () => {
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [{ ...saisie, ticketId: 'ticket-1' }], tickets: [ticket] };
    const r = calculerB(f, b, JAN);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('435,00'));
    expect(ligneDe(r, '2027-01-01', 'achats-personnels').restant).toBe(E('45,00'));
    expect(ligneDe(r, '2027-01-01', 'vetements').restant).toBe(E('137,50'));
    expect(bilanDu(r, '2027-01-01').resteLibre).toBe(E('322,32'));
    expect(bilanDu(r, '2027-01-01').budgets.depenses.map((d) => d.montant).sort((a, c) => a - c)).toEqual([E('12,50'), E('15,00'), E('65,00')]);
    expect(bilanDu(r, '2027-01-01').budgets.depenses.reduce((s, d) => s + d.montant, 0)).toBe(E('92,50')); // déduit une seule fois
    expect(r.propositionsTickets).toEqual([]);
    sain(f, b, r);
  });

  it('(a) total différent (ticket de 91,90 €) : rien n\'est modifié seul ; tu choisis', () => {
    const autreTotal = { ...ticket, parts: [{ categorie: 'courses', montant: E('65,00') }, { categorie: 'achats personnels', montant: E('15,00') }, { categorie: 'vetements', montant: E('11,90') }] };
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [{ ...saisie, ticketId: 'ticket-1' }], tickets: [autreTotal] };
    const r = calculerB(f, b, JAN);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('407,50')); // la saisie est gardée
    expect(r.ticketsAChoisir).toEqual([{ depenseId: 'super', ticketId: 'ticket-1', totalSaisi: E('92,50'), totalTicket: E('91,90'), dateSaisie: '2027-01-14', dateTicket: '2027-01-14' }]);
    const prendre = calculerB(f, { ...b, tickets: [{ ...autreTotal, choix: 'prendre-le-ticket' }] }, JAN);
    expect(ligneDe(prendre, '2027-01-01', 'courses').restant).toBe(E('435,00'));
    expect(prendre.ticketsAChoisir).toEqual([]);
    const garder = calculerB(f, { ...b, tickets: [{ ...autreTotal, choix: 'garder-ma-saisie' }] }, JAN);
    expect(ligneDe(garder, '2027-01-01', 'courses').restant).toBe(E('407,50'));
    sain(f, b, r);
  });

  it('(b) date différente (le ticket est du 2 février) : même choix ; si tu prends le ticket, les deux périodes sont recalculées', () => {
    const autreDate = { ...ticket, date: '2027-02-02' };
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [{ ...saisie, ticketId: 'ticket-1' }], tickets: [autreDate] };
    const FEV = { jusquau: '2027-02-28', aujourdhui: '2027-02-28' };
    const rien = calculerB(f, b, FEV);
    expect(ligneDe(rien, '2027-01-01', 'courses').restant).toBe(E('407,50'));
    expect(rien.ticketsAChoisir).toHaveLength(1);
    const choisi: FaitsBudgets = { ...b, tickets: [{ ...autreDate, choix: 'prendre-le-ticket' }] };
    const pris = calculerB(f, choisi, FEV);
    expect(ligneDe(pris, '2027-01-01', 'courses').restant).toBe(E('500,00'));
    expect(ligneDe(pris, '2027-02-01', 'courses').restant).toBe(E('935,00')); // 500 + 500 − 65
    sain(f, choisi, pris);
  });

  it('(c) le même ticket proposé à deux dépenses : K8, période à vérifier ; jamais deux', () => {
    const b: FaitsBudgets = {
      budgets: budgetsJeuDeDepart(),
      depenses: [{ ...saisie, ticketId: 'ticket-1' }, { ...saisie, id: 'super-2', ticketId: 'ticket-1' }],
      tickets: [ticket],
    };
    const r = calculerB(f, b, JAN);
    expect(bilanDu(r, '2027-01-01').incoherences.map((k) => k.code)).toContain('K8');
    expect(bilanDu(r, '2027-01-01').resteLibre).toBeNull();
  });

  it('un ticket inconnu est refusé, jamais deviné', () => {
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [{ ...saisie, ticketId: 'fantome' }] };
    expect(() => calculerB(f, b, JAN)).toThrow(ErreurMoteur);
  });
});
