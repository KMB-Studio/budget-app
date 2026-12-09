import { describe, expect, it } from 'vitest';
import { appliquerChoixDeplacements, cleEcheance, type Deplacement, type FaitsBudgets, type FaitsMoteur } from '../../../src/engine/index';
import { E, faits, mensuelle } from './aides';
import { bilanDu, budget, budgetsJeuDeDepart, calculerB, confirmation, depense, faitsJeuDeDepart, ligneDe, reglesJeuDeDepart } from './aides-budgets';
import { bud, deplacement, EPARGNE, RESTE_LIBRE, verifierInvariantsDeplacements } from './aides-deplacements';

// Temps 2B-2 : les 13 scénarios du lot (S-40 à S-49, S-53, S-216, S-219), plus les deux morceaux que le lot 2B-1 avait laissés
// (S-224 g et la variante de S-223), plus les exemples des points de modèle M4 à M7 validés (A, A, A, A).
// Les chiffres attendus sont ceux des documents validés et des exemples calculés à la main : copiés ici, jamais recalculés avec le moteur.

const JANVIER = '2027-01-01';
const t = (jour: string, heure = '09:00:00'): string => `${jour}T${heure}Z`;

function sain(f: FaitsMoteur, b: FaitsBudgets, resultat: ReturnType<typeof calculerB>): void {
  expect(verifierInvariantsDeplacements(f, b, resultat)).toEqual([]);
}

/** Le jeu de départ commun (reste libre 322,32 €), avec les déplacements donnés. */
function jeu(deplacements: Deplacement[], supplement: Partial<FaitsBudgets> = {}): { f: FaitsMoteur; b: FaitsBudgets; r: ReturnType<typeof calculerB> } {
  const f = faitsJeuDeDepart();
  const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), deplacements, ...supplement };
  return { f, b, r: calculerB(f, b) };
}

describe('2B-2 — le jeu de départ sans déplacement donne 322,32 € (point de repère de S-40 à S-49)', () => {
  it('reste libre 322,32 € ; rien dans les déplacements ; les périodes suivantes ne reportent rien', () => {
    const { f, b, r } = jeu([]);
    expect(r.periodes.map((p) => p.resteLibre)).toEqual([E('322,32'), E('322,32'), E('322,32')]);
    expect(bilanDu(r, JANVIER).budgets.deplacements.liste).toEqual([]);
    expect(r.deplacementsHorsPeriodes).toEqual([]);
    sain(f, b, r);
  });
});

describe('2B-2 — S-40 à S-47 : toutes les directions de R6 (un déplacement n\'est jamais une dépense ni un revenu)', () => {
  it('S-40 : 50,00 € du reste libre vers courses → reste libre 272,32 €, courses 550,00 €', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-15', E('50,00'), RESTE_LIBRE, bud('courses'))]);
    const janvier = bilanDu(r, JANVIER);
    expect(janvier.resteLibre).toBe(E('272,32'));
    const courses = ligneDe(r, JANVIER, 'courses');
    expect([courses.restant, courses.disponibleApresDeplacements, courses.deplacementsEntrants, courses.depense]).toEqual([E('550,00'), E('550,00'), E('50,00'), 0]);
    expect(janvier.budgets.equation).toEqual({ gauche: E('3 500,00'), droite: E('3 500,00'), juste: true });
    expect(janvier.budgets.depensesDansLesBudgets + janvier.budgets.depensesHorsBudget).toBe(0); // jamais une dépense
    expect(janvier.revenus).toBe(E('3 500,00')); // jamais un revenu
    sain(f, b, r);
  });

  it('S-41 : 40,00 € de courses vers le reste libre → reste libre 362,32 €, courses 460,00 €', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-15', E('40,00'), bud('courses'), RESTE_LIBRE)]);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('362,32'));
    expect(ligneDe(r, JANVIER, 'courses').restant).toBe(E('460,00'));
    expect(bilanDu(r, JANVIER).budgets.deplacements.liste[0]?.couvert).toBe(E('40,00'));
    expect(bilanDu(r, JANVIER).incoherences).toEqual([]);
    sain(f, b, r);
  });

  it('S-42 : 30,00 € de courses vers vêtements → reste libre inchangé 322,32 €, courses 470,00 €, vêtements 180,00 €', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-15', E('30,00'), bud('courses'), bud('vetements'))]);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('322,32'));
    expect([ligneDe(r, JANVIER, 'courses').restant, ligneDe(r, JANVIER, 'vetements').restant]).toEqual([E('470,00'), E('180,00')]);
    sain(f, b, r);
  });

  it('S-43 : 100,00 € du reste libre vers l\'épargne (non prévu) → reste libre 222,32 €, épargne + 100,00 € ; aucune dépense', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-12', E('100,00'), RESTE_LIBRE, EPARGNE)]);
    const janvier = bilanDu(r, JANVIER);
    expect(janvier.resteLibre).toBe(E('222,32'));
    expect(janvier.epargnePrevue).toBe(E('300,00')); // 200,00 prévus + 100,00 non prévus : un versement d'épargne du temps 2A
    expect(janvier.budgets.deplacements.versementsEpargneDepuisResteLibre).toBe(E('100,00'));
    expect(janvier.budgets.depensesHorsBudget).toBe(0);
    expect(r.rapprochementsDeplacements).toEqual([]); // trop différent du prévu (200,00 €) : rien à proposer
    expect(janvier.lignes.some((l) => l.origine === 'non-prevue' && l.nature === 'epargne' && l.montantCompte === E('100,00'))).toBe(true);
    sain(f, b, r);
  });

  it('S-44 : 100,00 € de l\'épargne vers le reste libre → reste libre 422,32 €, revenus inchangés (un apport d\'épargne n\'est pas un revenu)', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-12', E('100,00'), EPARGNE, RESTE_LIBRE)]);
    const janvier = bilanDu(r, JANVIER);
    expect(janvier.resteLibre).toBe(E('422,32'));
    expect(janvier.revenus).toBe(E('3 500,00'));
    expect(janvier.budgets.deplacements.apportsEpargne).toBe(E('100,00'));
    expect(janvier.budgets.equation).toEqual({ gauche: E('3 600,00'), droite: E('3 600,00'), juste: true });
    sain(f, b, r);
  });

  it('S-45 : 100,00 € d\'imprévus vers l\'épargne → reste libre inchangé 322,32 €, imprévus 0,00 €, le versement ne touche pas le reste libre', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-12', E('100,00'), bud('imprevus'), EPARGNE)]);
    const janvier = bilanDu(r, JANVIER);
    expect(janvier.resteLibre).toBe(E('322,32'));
    expect(ligneDe(r, JANVIER, 'imprevus').restant).toBe(0);
    expect(janvier.epargnePrevue).toBe(E('200,00')); // le versement vient d'un budget : il n'est pas un versement du reste libre
    expect(janvier.budgets.deplacements.versementsEpargneDepuisBudgets).toBe(E('100,00'));
    expect(janvier.budgets.equation).toEqual({ gauche: E('3 500,00'), droite: E('3 500,00'), juste: true });
    sain(f, b, r);
  });

  it('S-46 : 80,00 € de l\'épargne vers courses → reste libre inchangé 322,32 €, courses 580,00 €', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-12', E('80,00'), EPARGNE, bud('courses'))]);
    const janvier = bilanDu(r, JANVIER);
    expect(janvier.resteLibre).toBe(E('322,32'));
    expect(ligneDe(r, JANVIER, 'courses').restant).toBe(E('580,00'));
    expect(janvier.revenus).toBe(E('3 500,00'));
    expect(janvier.budgets.equation).toEqual({ gauche: E('3 580,00'), droite: E('3 580,00'), juste: true });
    sain(f, b, r);
  });

  it('S-47 : retrait d\'espèces de 100,00 € → reste libre 322,32 €, aucune dépense créée, aucun effet : les périodes sont exactement celles d\'avant', () => {
    const f = faitsJeuDeDepart();
    const sans: FaitsBudgets = { budgets: budgetsJeuDeDepart() };
    const avec: FaitsBudgets = { ...sans, especesRetirees: [{ id: 'e', date: '2027-01-14', montant: E('100,00'), libelle: 'Distributeur' }] };
    const rSans = calculerB(f, sans);
    const rAvec = calculerB(f, avec);
    expect(bilanDu(rAvec, JANVIER).resteLibre).toBe(E('322,32'));
    expect(JSON.stringify(rAvec.periodes)).toBe(JSON.stringify(rSans.periodes));
    expect(rAvec.especesRetirees).toEqual({ liste: [{ id: 'e', date: '2027-01-14', montant: E('100,00'), libelle: 'Distributeur' }], total: E('100,00') });
    expect(rAvec.totalDepensesHorsPeriodes).toBe(0);
    expect(bilanDu(rAvec, JANVIER).budgets.depenses).toEqual([]);
    sain(f, avec, rAvec);
  });
});

describe('2B-2 — S-48, S-49 et S-219 : un virement d\'épargne qui réalise le versement prévu (K15)', () => {
  const echeance = cleEcheance('epargne', '2027-03-28');
  const mars = '2027-03-01';

  it('S-48 : 200,00 € déjà prévus, rattachés → reste libre 322,32 € (le calcul faux donnerait 122,32 €)', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-03-28', E('200,00'), RESTE_LIBRE, EPARGNE, { echeanceCle: echeance })]);
    expect(bilanDu(r, mars).resteLibre).toBe(E('322,32'));
    expect(bilanDu(r, mars).epargnePrevue).toBe(E('200,00')); // une seule ligne : prévu puis réalisé
    expect(r.rapprochementsDeplacements).toEqual([]);
    sain(f, b, r);
  });

  it('S-49 : 250,00 € pour un prévu de 200,00 € → reste libre 272,32 € (excédent de 50,00 € non prévu)', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-03-28', E('250,00'), RESTE_LIBRE, EPARGNE, { echeanceCle: echeance })]);
    expect(bilanDu(r, mars).resteLibre).toBe(E('272,32'));
    expect(bilanDu(r, mars).epargnePrevue).toBe(E('250,00'));
    sain(f, b, r);
  });

  it('S-219 sans réponse : 200,00 € non rattachés le jour du prévu → proposé avec suggestion (K15), période « à vérifier », aucun reste libre', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-03-28', E('200,00'), RESTE_LIBRE, EPARGNE)]);
    const bilan = bilanDu(r, mars);
    expect(bilan.resteLibre).toBeNull();
    expect(bilan.aVerifier).toBe(true);
    const k15 = bilan.incoherences.filter((k) => k.code === 'K15');
    expect(k15).toHaveLength(1);
    expect(k15[0]?.donnees['deplacementId']).toBe('d');
    expect(bilan.incoherences.some((k) => k.code === 'K13')).toBe(false); // vu depuis le déplacement : K15, jamais K13
    expect(r.rapprochementsDeplacements).toEqual([{ deplacementId: 'd', candidats: expect.any(Array), suggestion: echeance }]);
    expect(r.rapprochements).toEqual([]); // jamais mêlé aux versements saisis à la main
    // Jamais rattaché tout seul : les faits reçus n'ont pas bougé.
    expect(b.deplacements?.[0]?.echeanceCle).toBeUndefined();
    sain(f, b, r);
  });

  it('S-219 (a) tu rattaches : reste libre 322,32 € ; (b) « c\'est distinct » : il compte en plus, 322,32 − 200,00 = 122,32 € ; (c) 250,00 € rattachés : 272,32 €', () => {
    const base = jeu([deplacement('d', '2027-03-28', E('200,00'), RESTE_LIBRE, EPARGNE)]);
    const rattache = appliquerChoixDeplacements(base.f, base.b, [{ genre: 'rattacher', deplacementId: 'd', echeanceCle: echeance }]);
    const a = calculerB(rattache.faits, rattache.budgets);
    expect(bilanDu(a, mars).resteLibre).toBe(E('322,32'));
    expect(a.rapprochementsDeplacements).toEqual([]);
    sain(rattache.faits, rattache.budgets, a);

    const distinct = appliquerChoixDeplacements(base.f, base.b, [{ genre: 'rattacher', deplacementId: 'd', echeanceCle: null }]);
    const bDistinct = calculerB(distinct.faits, distinct.budgets);
    expect(bilanDu(bDistinct, mars).resteLibre).toBe(E('122,32'));
    expect(bDistinct.rapprochementsDeplacements).toEqual([]);
    expect(distinct.budgets.deplacementsDistincts).toEqual(['d']);
    sain(distinct.faits, distinct.budgets, bDistinct);

    const gros = jeu([deplacement('d', '2027-03-28', E('250,00'), RESTE_LIBRE, EPARGNE)]);
    const grosRattache = appliquerChoixDeplacements(gros.f, gros.b, [{ genre: 'rattacher', deplacementId: 'd', echeanceCle: echeance }]);
    const c = calculerB(grosRattache.faits, grosRattache.budgets);
    expect(bilanDu(c, mars).resteLibre).toBe(E('272,32'));
    // Revenir sur « c'est distinct » en rattachant : l'ancien choix est effacé.
    const revient = appliquerChoixDeplacements(distinct.faits, distinct.budgets, [{ genre: 'rattacher', deplacementId: 'd', echeanceCle: echeance }]);
    expect(revient.budgets.deplacementsDistincts).toEqual([]);
    expect(bilanDu(calculerB(revient.faits, revient.budgets), mars).resteLibre).toBe(E('322,32'));
  });

  it('un déplacement qui ne ressemble pas au prévu (trop de différence en montant) n\'est jamais proposé : même seuils provisoires que K13', () => {
    const { r } = jeu([deplacement('d', '2027-03-28', E('100,00'), RESTE_LIBRE, EPARGNE)]);
    expect(r.rapprochementsDeplacements).toEqual([]);
    expect(bilanDu(r, mars).resteLibre).toBe(E('222,32'));
  });
});

describe('2B-2 — S-53 : réaffectation libre d\'un cumulé', () => {
  it('100,00 € du cumulé de vêtements vers courses : vêtements 350,00 €, courses + 100,00 €, reste libre inchangé', () => {
    const f = faitsJeuDeDepart();
    // Vêtements : 150,00 € par période, rien dépensé : 300,00 € de cumulé et 150,00 € de dotation en mars = 450,00 € disponibles.
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), deplacements: [deplacement('d', '2027-03-10', E('100,00'), bud('vetements'), bud('courses'))] };
    const r = calculerB(f, b);
    const vetements = ligneDe(r, '2027-03-01', 'vetements');
    expect([vetements.cumuleEntrant, vetements.disponible, vetements.restant, vetements.disponibleApresDeplacements]).toEqual([E('300,00'), E('450,00'), E('350,00'), E('350,00')]);
    const courses = ligneDe(r, '2027-03-01', 'courses');
    expect([courses.deplacementsEntrants, courses.restant]).toEqual([E('100,00'), E('1 600,00')]); // 500,00 + 1 000,00 de cumulé + 100,00
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('322,32'));
    sain(f, b, r);
  });
});

describe('2B-2 — S-216 : déplacer de l\'argent d\'un budget qui contient du non confirmé (R4.14, point 6 de ta validation M6)', () => {
  // Le budget courses de S-209 au 1er juillet 2027 : 300,00 € de dotation + 1 020,00 € de cumulé (120,00 € confirmés, 900,00 € non confirmés).
  // Un budget « autres » ramène le reste libre de juillet à 322,32 € (point de départ des chiffres du document).
  const regles = [mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28)];
  const f = faits({ regles });
  const budgets = [
    budget('courses', E('300,00'), ['courses']),
    budget('loisirs', E('80,00'), ['loisirs']),
    budget('provision', E('40,00'), ['provision']),
    budget('autres', E('2 757,68'), ['autres']),
  ];
  const trimestre = [
    depense('c-jan', '2027-01-15', E('180,00'), 'courses', { modifieeLe: t('2027-01-15') }),
    depense('c-fev', '2027-02-15', E('300,00'), 'courses', { modifieeLe: t('2027-02-15') }),
    depense('c-mar', '2027-03-15', E('300,00'), 'courses', { modifieeLe: t('2027-03-15') }),
    depense('l-jan', '2027-01-20', E('80,00'), 'loisirs', { modifieeLe: t('2027-01-20') }),
    depense('l-fev', '2027-02-20', E('80,00'), 'loisirs', { modifieeLe: t('2027-02-20') }),
    depense('l-mar', '2027-03-20', E('80,00'), 'loisirs', { modifieeLe: t('2027-03-20') }),
  ];
  const confirmees = [
    confirmation('c1', '2027-01-01', '2027-01-31', t('2027-04-01')),
    confirmation('c2', '2027-02-01', '2027-02-28', t('2027-04-01')),
    confirmation('c3', '2027-03-01', '2027-03-31', t('2027-04-01')),
  ];
  const JUILLET = { jusquau: '2027-07-31', aujourdhui: '2027-07-01' };
  const J = '2027-07-01';
  const avec = (deplacements: Deplacement[], depensesEnPlus: FaitsBudgets['depenses'] = []): { b: FaitsBudgets; r: ReturnType<typeof calculerB> } => {
    const b: FaitsBudgets = { budgets, depenses: [...trimestre, ...(depensesEnPlus ?? [])], confirmations: confirmees, deplacements };
    return { b, r: calculerB(f, b, JUILLET) };
  };

  it('point de départ : courses 1 320,00 € dont 900,00 € non confirmés, réellement disponible 420,00 € ; reste libre 322,32 €', () => {
    const { b, r } = avec([]);
    const courses = ligneDe(r, J, 'courses');
    expect([courses.disponible, courses.cumuleEntrantNonConfirme, courses.reellementDisponible]).toEqual([E('1 320,00'), E('900,00'), E('420,00')]);
    expect(bilanDu(r, J).resteLibre).toBe(E('322,32'));
    sain(f, b, r);
  });

  it('(a) 300,00 € vers loisirs : prélevés sur le sûr ; courses 1 020,00 € dont 900,00 € non confirmés, réellement disponible 120,00 € ; loisirs + 300,00 € tout réellement disponible ; reste libre inchangé', () => {
    const avant = ligneDe(avec([]).r, J, 'loisirs');
    const { b, r } = avec([deplacement('d', '2027-07-10', E('300,00'), bud('courses'), bud('loisirs'))]);
    const courses = ligneDe(r, J, 'courses');
    expect([courses.restant, courses.restantNonConfirme, courses.reellementDisponible]).toEqual([E('1 020,00'), E('900,00'), E('120,00')]);
    const loisirs = ligneDe(r, J, 'loisirs');
    expect(loisirs.reellementDisponible - avant.reellementDisponible).toBe(E('300,00'));
    expect(loisirs.deplacementsEntrantsNonConfirmes).toBe(0);
    expect(loisirs.restantNonConfirme).toBe(avant.restantNonConfirme); // rien de non confirmé en plus
    expect(bilanDu(r, J).resteLibre).toBe(E('322,32'));
    sain(f, b, r);
  });

  it('(b) 1 000,00 € vers loisirs : 420,00 € sûrs puis 580,00 € non confirmés ; courses 320,00 € tous non confirmés, réellement disponible 0,00 € ; loisirs + 1 000,00 € dont 580,00 € non confirmés (réellement disponible + 420,00 €)', () => {
    const avant = ligneDe(avec([]).r, J, 'loisirs');
    const { b, r } = avec([deplacement('d', '2027-07-10', E('1 000,00'), bud('courses'), bud('loisirs'))]);
    const courses = ligneDe(r, J, 'courses');
    expect([courses.restant, courses.restantNonConfirme, courses.reellementDisponible]).toEqual([E('320,00'), E('320,00'), 0]);
    const loisirs = ligneDe(r, J, 'loisirs');
    expect(loisirs.deplacementsEntrants).toBe(E('1 000,00'));
    expect(loisirs.deplacementsEntrantsNonConfirmes).toBe(E('580,00'));
    expect(loisirs.reellementDisponible - avant.reellementDisponible).toBe(E('420,00'));
    // Le total non confirmé ne baisse jamais : 320,00 + 580,00 = 900,00 € (plus les 240,00 € de loisirs).
    expect(courses.restantNonConfirme + loisirs.deplacementsEntrantsNonConfirmes).toBe(E('900,00'));
    const origines = bilanDu(r, J).budgets.deplacements.liste[0]?.origines ?? [];
    expect(origines.filter((o) => o.statut === 'non-confirme').reduce((s, o) => s + o.montant, 0)).toBe(E('580,00'));
    sain(f, b, r);
  });

  it('(c) 500,00 € vers le reste libre : 420,00 € sûrs, 80,00 € non confirmés ; courses 820,00 € tous non confirmés ; reste libre + 500,00 € dont 80,00 € non confirmés, réellement disponible + 420,00 €', () => {
    const { b, r } = avec([deplacement('d', '2027-07-10', E('500,00'), bud('courses'), RESTE_LIBRE)]);
    const courses = ligneDe(r, J, 'courses');
    expect([courses.restant, courses.restantNonConfirme, courses.reellementDisponible]).toEqual([E('820,00'), E('820,00'), 0]);
    const bilan = bilanDu(r, J);
    expect(bilan.resteLibre).toBe(E('822,32'));
    expect(bilan.budgets.deplacements.resteLibreNonConfirme).toBe(E('80,00'));
    expect(bilan.budgets.deplacements.resteLibreReellementDisponible).toBe(E('742,32')); // 322,32 + 420,00
    expect(bilan.fiabilite).toBe('probable'); // jamais plus que « probable » : une part non confirmée est portée par le reste libre
    sain(f, b, r);
  });

  it('(d) dépenser 300,00 € de courses : la dépense réelle baisse bien le réellement disponible (120,00 €) ; (e) dépenser 600,00 € : 420,00 € sûrs puis 180,00 € non confirmés, courses 720,00 € non confirmés, réellement disponible 0,00 €', () => {
    const d = avec([], [depense('x', '2027-07-10', E('300,00'), 'courses')]);
    const courseD = ligneDe(d.r, J, 'courses');
    expect([courseD.restant, courseD.restantNonConfirme, courseD.reellementDisponible]).toEqual([E('1 020,00'), E('900,00'), E('120,00')]);
    const e = avec([], [depense('x', '2027-07-10', E('600,00'), 'courses')]);
    const courseE = ligneDe(e.r, J, 'courses');
    expect([courseE.restant, courseE.restantNonConfirme, courseE.reellementDisponible]).toEqual([E('720,00'), E('720,00'), 0]);
  });

  it('(f) après (c) : une dépense hors budget de 450,00 € laisse 372,32 € dont 80,00 € non confirmés (réellement disponible 292,32 €) ; de 800,00 € : 22,32 €, part non confirmée plafonnée à 22,32 €, réellement disponible 0,00 €', () => {
    const deplace = deplacement('d', '2027-07-10', E('500,00'), bud('courses'), RESTE_LIBRE);
    const petit = avec([deplace], [depense('h', '2027-07-12', E('450,00'), 'sorties')]);
    const unPeu = bilanDu(petit.r, J);
    expect(unPeu.resteLibre).toBe(E('372,32'));
    expect(unPeu.budgets.deplacements.resteLibreNonConfirme).toBe(E('80,00'));
    expect(unPeu.budgets.deplacements.resteLibreReellementDisponible).toBe(E('292,32'));
    sain(f, petit.b, petit.r);
    const gros = avec([deplace], [depense('h', '2027-07-12', E('800,00'), 'sorties')]);
    const beaucoup = bilanDu(gros.r, J);
    expect(beaucoup.resteLibre).toBe(E('22,32'));
    expect(beaucoup.budgets.deplacements.resteLibreNonConfirme).toBe(E('22,32'));
    expect(beaucoup.budgets.deplacements.resteLibreReellementDisponible).toBe(0);
    sain(f, gros.b, gros.r);
  });

  it('seule une confirmation de dépenses rend une somme sûre : confirmer avril rend sûrs les 300,00 € d\'avril, déplacés ou non', () => {
    const b: FaitsBudgets = {
      budgets,
      depenses: trimestre,
      confirmations: [...confirmees, confirmation('c4', '2027-04-01', '2027-04-30', t('2027-07-02'))],
      deplacements: [deplacement('d', '2027-07-10', E('1 000,00'), bud('courses'), bud('loisirs'))],
    };
    const r = calculerB(f, b, JUILLET);
    // Sûr : dotation 300 + mars 120 + avril 300 = 720 ; le reste (580,00 € - 300,00 € d'avril déjà sûrs) : seuls 280,00 € restent non confirmés.
    expect(ligneDe(r, J, 'loisirs').deplacementsEntrantsNonConfirmes).toBe(E('280,00'));
    sain(f, b, r);
  });
});

describe('2B-2 — S-223 (variante) : tu déplaces les 25,00 € restants du budget « courses » archivé vers « Quotidien »', () => {
  const regles = reglesJeuDeDepart();
  const f = faits({ regles });
  const depenses = [
    depense('j1', '2027-01-06', E('438,20'), 'courses'),
    depense('j2', '2027-01-09', E('91,50'), 'carburant'),
    depense('j3', '2027-01-15', E('120,00'), 'restaurants'),
    depense('j4', '2027-01-22', E('189,90'), 'manteau'),
    depense('f1', '2027-02-06', E('425,00'), 'courses'),
    depense('f2', '2027-02-09', E('91,50'), 'carburant'),
    depense('f3', '2027-02-15', E('120,00'), 'restaurants'),
    depense('m1', '2027-03-06', E('430,00'), 'courses'),
    depense('m2', '2027-03-09', E('90,00'), 'carburant'),
    depense('m3', '2027-03-15', E('125,00'), 'restaurants'),
    depense('a1', '2027-04-06', E('300,00'), 'courses'),
    depense('a2', '2027-04-09', E('80,00'), 'carburant'),
    depense('a3', '2027-04-15', E('150,00'), 'restaurants'),
  ];
  const budgets = [
    budget('courses', E('440,00'), ['courses'], { debut: '2027-02-01', archiveLe: '2027-04-01' }),
    budget('carburant', E('90,00'), ['carburant'], { debut: '2027-03-01', archiveLe: '2027-04-01' }),
    budget('restaurants', E('120,00'), ['restaurants'], { debut: '2027-03-01', archiveLe: '2027-04-01' }),
    budget('quotidien', E('650,00'), ['courses', 'carburant', 'restaurants'], { debut: '2027-04-01' }),
  ];
  const OPTIONS = { jusquau: '2027-04-30', aujourdhui: '2027-04-30' };

  it('« Quotidien » : restant 145,00 € (650,00 + 25,00 − 530,00), reste libre 582,32 €, le budget archivé n\'a plus rien ; les périodes 1 à 3 ne bougent pas, au centime', () => {
    const b: FaitsBudgets = { budgets, depenses, deplacements: [deplacement('d', '2027-04-02', E('25,00'), bud('courses'), bud('quotidien'))] };
    const r = calculerB(f, b, OPTIONS);
    const quotidien = ligneDe(r, '2027-04-01', 'quotidien');
    expect([quotidien.restant, quotidien.deplacementsEntrants]).toEqual([E('145,00'), E('25,00')]);
    const archive = ligneDe(r, '2027-04-01', 'courses');
    expect([archive.archive, archive.restant, archive.deplacementsSortants]).toEqual([true, 0, E('25,00')]);
    expect(bilanDu(r, '2027-04-01').resteLibre).toBe(E('582,32'));
    // Équation de la période 4 : 3 500,00 + 25,00 de cumulé entrant = 2 067,68 + 200,00 + 530,00 + 145,00 + 582,32 = 3 525,00 €.
    expect(bilanDu(r, '2027-04-01').budgets.equation).toEqual({ gauche: E('3 525,00'), droite: E('3 525,00'), juste: true });
    const sans = calculerB(f, { budgets, depenses }, OPTIONS);
    expect(JSON.stringify(r.periodes.slice(0, 3))).toBe(JSON.stringify(sans.periodes.slice(0, 3)));
    expect(r.periodes.map((p) => p.resteLibre)).toEqual([E('392,72'), E('580,82'), E('577,32'), E('582,32')]);
    sain(f, b, r);
  });
});

describe('2B-2 — S-224 (g) : un déplacement qui n\'est plus couvert après une correction de date (K17, M5)', () => {
  // Courses 300,00 € par période, créé en avril 2027 ; avril 250,00 € ; mai : 420,00 € ; juin 100,00 € ; ressources 1 232,32 € : reste libre propre 932,32 €.
  const f = faitsJeuDeDepart();
  const courses = [budget('courses', E('300,00'), ['courses'], { debut: '2027-04-01' })];
  const OPT = { jusquau: '2027-07-31', aujourdhui: '2027-07-31' };
  const dep = (jourMai: string) => [depense('avr', '2027-04-10', E('250,00'), 'courses'), depense('mai', jourMai, E('420,00'), 'courses'), depense('juin', '2027-06-10', E('100,00'), 'courses')];
  const quinze = deplacement('d', '2027-05-15', E('40,00'), bud('courses'), RESTE_LIBRE);
  const mai = '2027-05-01';

  it('avant la correction (dépense le 25 mai) : le 15 mai le budget a encore 350,00 €, le déplacement est couvert ; reste libre de mai 862,32 €', () => {
    const b: FaitsBudgets = { budgets: courses, depenses: dep('2027-05-25'), deplacements: [quinze] };
    const r = calculerB(f, b, OPT);
    const bilan = bilanDu(r, mai);
    expect(bilan.incoherences.filter((k) => k.code === 'K17')).toEqual([]);
    expect(bilan.resteLibre).toBe(E('862,32')); // 932,32 − 110,00 de dépassement + 40,00 déplacés
    expect(bilan.budgets.deplacements.liste[0]).toMatchObject({ couvert: E('40,00'), nonCouvert: 0 });
    sain(f, b, r);
  });

  it('(g) tu ramènes la dépense au 10 mai : le 15, le budget est épuisé ; le déplacement n\'est pas modifié (R12.3), mai est « à vérifier » (K17), aucun reste libre, avec l\'explication', () => {
    const b: FaitsBudgets = { budgets: courses, depenses: dep('2027-05-10'), deplacements: [quinze] };
    const r = calculerB(f, b, OPT);
    const bilan = bilanDu(r, mai);
    const k17 = bilan.incoherences.filter((k) => k.code === 'K17');
    expect(k17).toHaveLength(1);
    expect(k17[0]?.message).toContain('Le déplacement de 40,00 € du');
    expect(k17[0]?.message).toContain('n\'est plus couvert à hauteur de 40,00 €');
    expect(k17[0]?.donnees).toMatchObject({ deplacementId: 'd', couvert: 0, nonCouvert: E('40,00') });
    expect(bilan.resteLibre).toBeNull();
    expect(bilan.aVerifier).toBe(true);
    expect(bilanDu(r, '2027-04-01').resteLibre).toBe(E('932,32')); // avril ne bouge pas
    expect(bilan.budgets.deplacements.liste[0]).toMatchObject({ montant: E('40,00'), couvert: 0, nonCouvert: E('40,00'), garde: false });
    expect(b.deplacements?.[0]).toEqual(quinze); // le déplacement n'a pas été modifié
    sain(f, b, r);
  });

  it('M5 — « je garde » : l\'alerte tombe pour ce déplacement seul, rien ne change dans les chiffres : reste libre de mai 862,32 € (932,32 − 110,00 + 40,00)', () => {
    const base: FaitsBudgets = { budgets: courses, depenses: dep('2027-05-10'), deplacements: [quinze] };
    const garde = appliquerChoixDeplacements(f, base, [{ genre: 'garder', deplacementId: 'd', couvertA: 0 }]);
    const r = calculerB(garde.faits, garde.budgets, OPT);
    const bilan = bilanDu(r, mai);
    expect(bilan.incoherences.filter((k) => k.code === 'K17')).toEqual([]);
    expect(bilan.resteLibre).toBe(E('862,32'));
    expect(bilan.budgets.deplacements.liste[0]).toMatchObject({ couvert: 0, nonCouvert: E('40,00'), garde: true });
    expect(ligneDe(r, mai, 'courses')).toMatchObject({ depassement: E('110,00'), restant: 0, deplacementsNonCouverts: E('40,00') });
    sain(garde.faits, garde.budgets, r);
    // Le geste est consigné avec le déplacement : les faits d'origine, eux, ne sont pas touchés.
    expect(base.deplacements?.[0]?.gardeCouvertA).toBeUndefined();
  });

  it('M5 — le geste valait pour la situation que tu avais sous les yeux : si la couverture change encore (30,00 € au lieu de 0,00 €), l\'alerte revient', () => {
    const garde = appliquerChoixDeplacements(f, { budgets: courses, depenses: dep('2027-05-10'), deplacements: [quinze] }, [{ genre: 'garder', deplacementId: 'd', couvertA: 0 }]);
    // La dépense de 420,00 € passe à 320,00 € : le 15 mai le budget a encore 30,00 € : le déplacement de 40,00 € n'est couvert qu'à hauteur de 30,00 €.
    const change: FaitsBudgets = { ...garde.budgets, depenses: [depense('avr', '2027-04-10', E('250,00'), 'courses'), depense('mai', '2027-05-10', E('320,00'), 'courses'), depense('juin', '2027-06-10', E('100,00'), 'courses')] };
    const r = calculerB(garde.faits, change, OPT);
    const k17 = bilanDu(r, mai).incoherences.filter((k) => k.code === 'K17');
    expect(k17).toHaveLength(1);
    expect(k17[0]?.donnees).toMatchObject({ couvert: E('30,00'), nonCouvert: E('10,00') });
    expect(bilanDu(r, mai).resteLibre).toBeNull();
    // Et si l'utilisateur garde CETTE situation-là (couverture 30,00 €), l'alerte retombe.
    const regarde = appliquerChoixDeplacements(garde.faits, change, [{ genre: 'garder', deplacementId: 'd', couvertA: E('30,00') }]);
    expect(bilanDu(calculerB(regarde.faits, regarde.budgets, OPT), mai).incoherences.filter((k) => k.code === 'K17')).toEqual([]);
  });

  it('corriger la date à la place (dépense remise au 25 mai) : 862,32 € aussi, et plus aucune alerte', () => {
    const b: FaitsBudgets = { budgets: courses, depenses: dep('2027-05-25'), deplacements: [quinze] };
    const r = calculerB(f, b, OPT);
    expect(bilanDu(r, mai).resteLibre).toBe(E('862,32'));
    expect(bilanDu(r, mai).incoherences).toEqual([]);
  });

  it('annuler le déplacement : tout redevient exactement comme avant lui (ce que le budget n\'avait pas se compense : 862,32 € dans les deux cas, mais les périodes sont celles d\'avant, au caractère près)', () => {
    const b: FaitsBudgets = { budgets: courses, depenses: dep('2027-05-10'), deplacements: [{ ...quinze, annule: true }] };
    const r = calculerB(f, b, OPT);
    const sans = calculerB(f, { budgets: courses, depenses: dep('2027-05-10') }, OPT);
    expect(JSON.stringify(r.periodes)).toBe(JSON.stringify(sans.periodes));
    expect(bilanDu(r, mai).resteLibre).toBe(E('862,32'));
    expect(bilanDu(r, mai).incoherences).toEqual([]);
    expect(r.deplacementsAnnules).toEqual([{ id: 'd', date: '2027-05-15', montant: E('40,00') }]);
    sain(f, b, r);
  });
});

describe('2B-2 — M4 : un déplacement et une dépense le même jour (les dépenses du jour passent d\'abord)', () => {
  it('courses 420,00 € et 100,00 € de courses vers vêtements le 10 : couvert à 80,00 €, alerte K17 ; avec « je garde » : courses 0,00 € (dépassement 20,00 €), vêtements 250,00 €, reste libre 302,32 €', () => {
    const f = faitsJeuDeDepart();
    const base: FaitsBudgets = {
      budgets: budgetsJeuDeDepart(),
      depenses: [depense('x', '2027-01-10', E('420,00'), 'courses')],
      deplacements: [deplacement('d', '2027-01-10', E('100,00'), bud('courses'), bud('vetements'))],
    };
    const r = calculerB(f, base);
    const bilan = bilanDu(r, JANVIER);
    const k17 = bilan.incoherences.filter((k) => k.code === 'K17');
    expect(k17).toHaveLength(1);
    expect(k17[0]?.message).toContain('n\'est couvert qu\'à hauteur de 80,00 €');
    expect(bilan.resteLibre).toBeNull();
    sain(f, base, r);

    const garde = appliquerChoixDeplacements(f, base, [{ genre: 'garder', deplacementId: 'd', couvertA: E('80,00') }]);
    const g = calculerB(garde.faits, garde.budgets);
    expect(bilanDu(g, JANVIER).resteLibre).toBe(E('302,32'));
    expect(ligneDe(g, JANVIER, 'courses')).toMatchObject({ restant: 0, depassement: E('20,00') });
    expect(ligneDe(g, JANVIER, 'vetements').restant).toBe(E('250,00'));
    sain(garde.faits, garde.budgets, g);
  });

  it('les CHIFFRES ne changent pas avec l\'ordre : le déplacement la veille de la dépense donne le même reste libre (302,32 €) et vêtements 250,00 €, mais aucune alerte', () => {
    const f = faitsJeuDeDepart();
    const b: FaitsBudgets = {
      budgets: budgetsJeuDeDepart(),
      depenses: [depense('x', '2027-01-10', E('420,00'), 'courses')],
      deplacements: [deplacement('d', '2027-01-09', E('100,00'), bud('courses'), bud('vetements'))],
    };
    const r = calculerB(f, b);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(E('302,32'));
    expect(ligneDe(r, JANVIER, 'vetements').restant).toBe(E('250,00'));
    expect(bilanDu(r, JANVIER).incoherences).toEqual([]);
    sain(f, b, r);
  });
});

describe('2B-2 — M7 : un déplacement hors du reste libre au-delà de son montant', () => {
  it('400,00 € du reste libre (322,32 €) vers l\'épargne : reste libre − 77,68 € exact, avertissement, pas de K17, période NON « à vérifier »', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-12', E('400,00'), RESTE_LIBRE, EPARGNE)]);
    const bilan = bilanDu(r, JANVIER);
    expect(bilan.resteLibre).toBe(-E('77,68'));
    expect(bilan.incoherences).toEqual([]);
    expect(bilan.aVerifier).toBe(false);
    expect(bilan.budgets.deplacements.avertissementResteLibre).toEqual({ deplacementIds: ['d'], depassement: E('77,68') });
    expect(bilan.budgets.deplacements.resteLibreReellementDisponible).toBe(-E('77,68')); // un reste libre négatif ne porte rien
    sain(f, b, r);
  });

  it('vers un budget aussi : 400,00 € du reste libre vers courses → − 77,68 €, courses 900,00 € ; un reste libre suffisant ne donne aucun avertissement', () => {
    const { f, b, r } = jeu([deplacement('d', '2027-01-12', E('400,00'), RESTE_LIBRE, bud('courses'))]);
    expect(bilanDu(r, JANVIER).resteLibre).toBe(-E('77,68'));
    expect(ligneDe(r, JANVIER, 'courses').restant).toBe(E('900,00'));
    expect(bilanDu(r, JANVIER).budgets.deplacements.avertissementResteLibre?.depassement).toBe(E('77,68'));
    sain(f, b, r);
    const ok = jeu([deplacement('d', '2027-01-12', E('300,00'), RESTE_LIBRE, bud('courses'))]);
    expect(bilanDu(ok.r, JANVIER).resteLibre).toBe(E('22,32'));
    expect(bilanDu(ok.r, JANVIER).budgets.deplacements.avertissementResteLibre).toBeNull();
  });
});

describe('2B-2 — M6 : une somme déplacée garde sa période d\'origine', () => {
  // « Anciennes courses » (archivé en mai) garde 500,00 € : 300,00 € de mars (non confirmé) et 200,00 € d'avril (confirmé).
  const f = faitsJeuDeDepart();
  const anciennes = budget('anciennes', E('300,00'), ['anciennes'], {
    debut: '2027-03-01',
    archiveLe: '2027-05-01',
    dotations: [
      { dateEffet: '2027-03-01', montant: E('300,00') },
      { dateEffet: '2027-04-01', montant: E('200,00') },
    ],
  });
  const quotidien = budget('quotidien', E('650,00'), ['quotidien'], { debut: '2027-05-01' });
  const avril = confirmation('c-avril', '2027-04-01', '2027-04-30', t('2027-05-02'));
  const OPT = { jusquau: '2027-06-30', aujourdhui: '2027-06-30' };
  const base = (confirmations: FaitsBudgets['confirmations'] = [avril]): FaitsBudgets => ({
    budgets: [anciennes, quotidien],
    confirmations,
    deplacements: [deplacement('d', '2027-05-10', E('350,00'), bud('anciennes'), bud('quotidien'))],
  });
  const M = '2027-05-01';

  it('350,00 € vers « Quotidien » : le sûr d\'abord (200,00 € d\'avril), puis 150,00 € de mars non confirmés ; « Quotidien » reçoit 350,00 € dont 150,00 € non confirmés ; « Anciennes » garde 150,00 € non confirmés ; total non confirmé 300,00 € avant et après', () => {
    const b = base();
    const r = calculerB(f, b, OPT);
    const arch = ligneDe(r, M, 'anciennes');
    const quot = ligneDe(r, M, 'quotidien');
    expect([arch.cumuleEntrantSur, arch.cumuleEntrantNonConfirme]).toEqual([E('200,00'), E('300,00')]);
    expect([arch.restant, arch.restantNonConfirme, arch.restantSur]).toEqual([E('150,00'), E('150,00'), 0]);
    expect([quot.deplacementsEntrants, quot.deplacementsEntrantsNonConfirmes]).toEqual([E('350,00'), E('150,00')]);
    expect(arch.restantNonConfirme + quot.restantNonConfirme).toBe(E('300,00'));
    expect(arch.cumuleEntrantNonConfirme).toBe(E('300,00'));
    const origines = bilanDu(r, M).budgets.deplacements.liste[0]?.origines;
    expect(origines).toEqual([
      { periodeDebut: '2027-03-01', montant: E('150,00'), statut: 'non-confirme' },
      { periodeDebut: '2027-04-01', montant: E('200,00'), statut: 'sur' },
    ]);
    sain(f, b, r);
  });

  it('le 3 juin tu confirmes mars : les 150,00 € de « Quotidien » et les 150,00 € restants deviennent sûrs (réellement disponible + 150,00 € dans « Quotidien »)', () => {
    const avant = calculerB(f, base(), OPT);
    const b = base([avril, confirmation('c-mars', '2027-03-01', '2027-03-31', t('2027-06-03'))]);
    const apres = calculerB(f, b, OPT);
    const q0 = ligneDe(avant, M, 'quotidien');
    const q1 = ligneDe(apres, M, 'quotidien');
    expect(q1.reellementDisponible - q0.reellementDisponible).toBe(E('150,00'));
    expect([q1.restantNonConfirme, ligneDe(apres, M, 'anciennes').restantNonConfirme]).toEqual([0, 0]);
    expect(ligneDe(apres, M, 'anciennes').reellementDisponible).toBe(E('150,00'));
    sain(f, b, apres);
  });

  it('une somme venue du reste libre se comporte comme une dotation de la période du déplacement : sûre dans sa période, puis elle suit le statut de cette période (non confirmée en juin si mai ne l\'est pas)', () => {
    const b: FaitsBudgets = {
      budgets: [quotidien],
      deplacements: [deplacement('d', '2027-05-10', E('100,00'), RESTE_LIBRE, bud('quotidien'))],
    };
    const r = calculerB(f, b, OPT);
    expect(ligneDe(r, M, 'quotidien').reellementDisponible).toBe(E('750,00')); // sûr dans sa période
    expect(bilanDu(r, '2027-06-01').budgets.lignes.find((l) => l.budgetId === 'quotidien')).toMatchObject({ cumuleEntrantNonConfirme: E('750,00') });
    const confirme: FaitsBudgets = { ...b, confirmations: [confirmation('cm', M, '2027-05-31', t('2027-06-01'))] };
    const rc = calculerB(f, confirme, OPT);
    expect(ligneDe(rc, '2027-06-01', 'quotidien')).toMatchObject({ cumuleEntrantSur: E('750,00'), cumuleEntrantNonConfirme: 0 });
  });
});
