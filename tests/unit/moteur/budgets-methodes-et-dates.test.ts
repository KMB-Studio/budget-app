import { describe, expect, it } from 'vitest';
import { appliquerChoixDepenses, comparerBudgets, ErreurMoteur, type FaitsBudgets, type FaitsMoteur } from '../../../src/engine/index';
import { E, faits, mensuelle } from './aides';
import {
  bilanDu,
  budget,
  budgetsJeuDeDepart,
  calculerB,
  confirmation,
  depense,
  faitsJeuDeDepart,
  ligneDe,
  reglesJeuDeDepart,
  verifierInvariantsBudgets,
} from './aides-budgets';

// Temps 2B-1 : S-223 (les quatre méthodes à la suite), S-224 (correction de date), points de modèle 1 (tranches), 2 (date d'effet)
// et 3 (dépense avant le début du suivi). Les chiffres attendus sont ceux des documents validés.

function sain(f: FaitsMoteur, b: FaitsBudgets, resultat: ReturnType<typeof calculerB>): void {
  expect(verifierInvariantsBudgets(f, b, resultat)).toEqual([]);
}
const t = (jour: string, heure = '09:00:00'): string => `${jour}T${heure}Z`;

describe('2B-1 — S-223 : les quatre méthodes à la suite, sans rien perdre (R4.15)', () => {
  // Jeu de départ SANS budgets : revenus 3 500,00 − charges 2 067,68 − épargne 200,00 = 1 232,32 € de ressources.
  const regles = reglesJeuDeDepart();
  const depenses = [
    // Période 1 (observation) : tout hors budget.
    depense('j1', '2027-01-06', E('438,20'), 'courses'),
    depense('j2', '2027-01-09', E('91,50'), 'carburant'),
    depense('j3', '2027-01-15', E('120,00'), 'restaurants'),
    depense('j4', '2027-01-22', E('189,90'), 'manteau'),
    // Période 2 (mixte).
    depense('f1', '2027-02-06', E('425,00'), 'courses'),
    depense('f2', '2027-02-09', E('91,50'), 'carburant'),
    depense('f3', '2027-02-15', E('120,00'), 'restaurants'),
    // Période 3 (budgets personnalisés).
    depense('m1', '2027-03-06', E('430,00'), 'courses'),
    depense('m2', '2027-03-09', E('90,00'), 'carburant'),
    depense('m3', '2027-03-15', E('125,00'), 'restaurants'),
    // Période 4 (budget global).
    depense('a1', '2027-04-06', E('300,00'), 'courses'),
    depense('a2', '2027-04-09', E('80,00'), 'carburant'),
    depense('a3', '2027-04-15', E('150,00'), 'restaurants'),
  ];
  const budgetsQuatreMethodes = [
    budget('courses', E('440,00'), ['courses'], { debut: '2027-02-01', archiveLe: '2027-04-01' }),
    budget('carburant', E('90,00'), ['carburant'], { debut: '2027-03-01', archiveLe: '2027-04-01' }),
    budget('restaurants', E('120,00'), ['restaurants'], { debut: '2027-03-01', archiveLe: '2027-04-01' }),
    budget('quotidien', E('650,00'), ['courses', 'carburant', 'restaurants'], { debut: '2027-04-01' }),
  ];
  const f = faits({ regles });
  const b: FaitsBudgets = { budgets: budgetsQuatreMethodes, depenses };
  const OPTIONS = { jusquau: '2027-04-30', aujourdhui: '2027-04-30' };

  it('les quatre périodes : 392,72 € (observation), 580,82 € (mixte), 577,32 € (personnalisés), 582,32 € (global)', () => {
    const r = calculerB(f, b, OPTIONS);
    expect(r.periodes.map((p) => p.resteLibre)).toEqual([E('392,72'), E('580,82'), E('577,32'), E('582,32')]);
    expect(bilanDu(r, '2027-01-01').budgets.depensesHorsBudget).toBe(E('839,60')); // tout hors budget
    expect(ligneDe(r, '2027-02-01', 'courses').restant).toBe(E('15,00'));
    const mars = ligneDe(r, '2027-03-01', 'courses');
    expect([mars.disponible, mars.restant]).toEqual([E('455,00'), E('25,00')]);
    expect(ligneDe(r, '2027-03-01', 'restaurants').depassement).toBe(E('5,00'));
    sain(f, b, r);
  });

  it('période 4 sans déplacement : « Quotidien » restant 120,00 € ; les 25,00 € restent affectés au budget « courses » archivé ; aucun mouvement automatique ; équation 3 525,00 €', () => {
    const r = calculerB(f, b, OPTIONS);
    expect(ligneDe(r, '2027-04-01', 'quotidien').restant).toBe(E('120,00'));
    const archive = ligneDe(r, '2027-04-01', 'courses');
    expect([archive.archive, archive.restant, archive.dotation]).toEqual([true, E('25,00'), 0]);
    expect(bilanDu(r, '2027-04-01').budgets.equation).toEqual({ gauche: E('3 525,00'), droite: E('3 525,00'), juste: true });
    // Période 2 : 2 067,68 + 200,00 + 425,00 + 211,50 + 15,00 + 580,82 = 3 500,00 €.
    expect(bilanDu(r, '2027-02-01').budgets.equation?.droite).toBe(E('3 500,00'));
    expect(2_067_68 + 200_00 + 425_00 + 211_50 + 15_00 + 580_82).toBe(E('3 500,00'));
  });

  it('l\'historique ne bouge pas : les périodes 1, 2 et 3 donnent exactement les mêmes résultats avant et après le passage au budget global, au centime', () => {
    const avantLeChangement: FaitsBudgets = {
      budgets: budgetsQuatreMethodes.filter((x) => x.id !== 'quotidien').map(({ archiveLe: _a, ...reste }) => reste),
      depenses: depenses.filter((d) => d.date < '2027-04-01'),
    };
    const avant = calculerB(f, avantLeChangement, { jusquau: '2027-03-31', aujourdhui: '2027-03-31' });
    const apres = calculerB(f, b, OPTIONS);
    expect(JSON.stringify(apres.periodes.slice(0, 3))).toBe(JSON.stringify(avant.periodes));
    const changement = comparerBudgets(f, avantLeChangement, b, OPTIONS, '2027-04-01');
    expect(changement.periodesAnterieuresInchangees).toBe(true);
    expect(changement.changements.map((c) => c.debut)).toEqual(['2027-04-01']);
  });

  it('(b) retour à l\'observation en période 5 : budgets archivés ; sans la déclaration datée « aucun budget pour le moment », aucun reste libre', () => {
    const toutArchive = budgetsQuatreMethodes.map((x) => (x.id === 'quotidien' ? { ...x, archiveLe: '2027-05-01' } : x));
    const mai = [depense('o1', '2027-05-10', E('300,00'), 'courses')];
    const declare = (etat: 'complete' | 'a-completer'): FaitsMoteur => ({
      ...f,
      completude: {
        revenus: 'complete',
        charges: 'complete',
        epargne: 'complete',
        budgets: [
          { etat: 'complete', depuis: '2027-01-01' },
          { etat, depuis: '2027-05-01' },
        ],
      },
    });
    const faitsB: FaitsBudgets = { budgets: toutArchive, depenses: [...depenses, ...mai] };
    const OPT5 = { jusquau: '2027-05-31', aujourdhui: '2027-05-31' };
    const sans = calculerB(declare('a-completer'), faitsB, OPT5);
    expect(bilanDu(sans, '2027-05-01').resteLibre).toBeNull();
    expect(bilanDu(sans, '2027-05-01').categoriesACompleter).toEqual(['budgets']);
    const avec = calculerB(declare('complete'), faitsB, OPT5);
    // Les anciens bilans gardent leur fiabilité : la déclaration datée de mai ne change rien avant.
    expect(bilanDu(avec, '2027-04-01').resteLibre).toBe(E('582,32'));
    // Mai : plus aucune dotation, dépense hors budget de 300,00 € : 1 232,32 − 300,00 = 932,32 € ; les 120,00 € restent dans « Quotidien » archivé.
    expect(bilanDu(avec, '2027-05-01').resteLibre).toBe(E('932,32'));
    expect(ligneDe(avec, '2027-05-01', 'quotidien').restant).toBe(E('120,00'));
    expect(ligneDe(avec, '2027-05-01', 'courses').restant).toBe(E('25,00')); // le budget « courses » archivé garde ses 25,00 €
    sain(declare('complete'), faitsB, avec);
  });

  it('(c) un changement demandé au milieu d\'une période est REFUSÉ, jamais décalé ; le message dit les débuts de période possibles', () => {
    const milieu: FaitsBudgets = { budgets: [budget('courses', E('440,00'), ['courses'], { debut: '2027-02-20' })] };
    expect(() => calculerB(f, milieu, OPTIONS)).toThrow(ErreurMoteur);
    expect(() => calculerB(f, milieu, OPTIONS)).toThrow(/début d'une période/);
    expect(() => calculerB(f, milieu, OPTIONS)).toThrow(/février.*mars|mars.*février/i);
    const archivageEnCours: FaitsBudgets = { budgets: [budget('courses', E('440,00'), ['courses'], { debut: '2027-02-01', archiveLe: '2027-03-15' })] };
    expect(() => calculerB(f, archivageEnCours, OPTIONS)).toThrow(/début d'une période/);
    const dotationEnCours: FaitsBudgets = {
      budgets: [budget('courses', E('440,00'), ['courses'], { debut: '2027-02-01', dotations: [{ dateEffet: '2027-02-01', montant: E('440,00') }, { dateEffet: '2027-03-10', montant: E('500,00') }] })],
    };
    expect(() => calculerB(f, dotationEnCours, OPTIONS)).toThrow(/début d'une période/);
    expect(() => comparerBudgets(f, { budgets: [] }, { budgets: [] }, OPTIONS, '2027-03-10')).toThrow(/début d'une période/);
  });

  it('(d) le nom de la méthode ne change aucun calcul : mêmes budgets, mêmes dépenses, mêmes déclarations = mêmes résultats ; le moteur refuse un champ « méthode » ou « solde »', () => {
    const renomme: FaitsBudgets = { ...b, budgets: b.budgets.map((x) => ({ ...x, libelle: `Budget ${x.id} (autre nom)` })) };
    const lire = (x: FaitsBudgets): string => JSON.stringify(calculerB(f, x, OPTIONS).periodes.map((p) => [p.resteLibre, p.budgets.lignes.map(({ libelle: _l, ...autres }) => autres)]));
    expect(lire(renomme)).toBe(lire(b));
    for (const champ of ['methode', 'solde', 'soldeBancaire', 'profil']) {
      expect(() => calculerB(f, { ...b, [champ]: 'x' } as unknown as FaitsBudgets, OPTIONS), champ).toThrow(ErreurMoteur);
    }
  });
});

describe('2B-1 — S-224 : une correction déplace une dépense d\'une période à l\'autre (R12.8)', () => {
  const f = faits({ regles: [mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28)], debutSuivi: '2027-04-01' });
  const JUILLET = { jusquau: '2027-07-31', aujourdhui: '2027-07-01' };
  const courses = budget('courses', E('300,00'), ['courses'], { debut: '2027-04-01' });
  const confirmations = [
    confirmation('avr', '2027-04-01', '2027-04-30', t('2027-07-01', '08:00:00')),
    confirmation('mai', '2027-05-01', '2027-05-31', t('2027-07-01', '08:00:00')),
    confirmation('juin', '2027-06-01', '2027-06-30', t('2027-07-01', '08:00:00')),
  ];
  const avant: FaitsBudgets = { budgets: [courses], depenses: [depense('c40', '2027-05-12', E('40,00'), 'courses', { modifieeLe: t('2027-05-12', '10:00:00') })], confirmations };
  const corrigee = (date: string, supplement: Partial<FaitsBudgets> = {}, confirmationsPerso = confirmations): FaitsBudgets => ({
    budgets: [courses],
    depenses: [depense('c40', date, E('40,00'), 'courses', { datePrecedente: '2027-05-12', modifieeLe: t('2027-07-02', '09:00:00') })],
    confirmations: confirmationsPerso,
    ...supplement,
  });

  it('avant la correction : au 1er juillet, cumulé 860,00 € entièrement confirmé ; 1 160,00 € disponibles, 0,00 € non confirmé ; réellement disponible 1 160,00 €', () => {
    const r = calculerB(f, avant, JUILLET);
    const juillet = ligneDe(r, '2027-07-01', 'courses');
    expect([juillet.cumuleEntrant, juillet.cumuleEntrantNonConfirme, juillet.disponible, juillet.reellementDisponible]).toEqual([E('860,00'), 0, E('1 160,00'), E('1 160,00')]);
    expect(r.periodes.slice(0, 3).map((p) => p.budgets.etatDepenses)).toEqual(['a-jour', 'a-jour', 'a-jour']);
    sain(f, avant, r);
  });

  it('le 12 mai devient le 3 juin : les confirmations de mai et de juin tombent, celle d\'avril reste ; 860,00 € = 260,00 € sûrs + 600,00 € non confirmés ; réellement disponible 560,00 € ; le total ne change pas', () => {
    const apres = corrigee('2027-06-03');
    const r = calculerB(f, apres, JUILLET);
    expect(r.periodes.slice(0, 3).map((p) => p.budgets.etatDepenses)).toEqual(['a-jour', 'non-confirmees', 'non-confirmees']);
    const juillet = ligneDe(r, '2027-07-01', 'courses');
    expect([juillet.cumuleEntrantSur, juillet.cumuleEntrantNonConfirme, juillet.cumuleEntrant]).toEqual([E('260,00'), E('600,00'), E('860,00')]);
    expect([juillet.disponible, juillet.reellementDisponible]).toEqual([E('1 160,00'), E('560,00')]);
    // Le reste libre et l'équation de conservation ne dépendent que des dépenses, pas des confirmations : inchangés.
    const avantResultat = calculerB(f, avant, JUILLET);
    expect(r.periodes.map((p) => p.resteLibre)).toEqual(avantResultat.periodes.map((p) => p.resteLibre));
    // L'historique : la vraie date est la nouvelle ; l'ancienne et la date de la correction restent dans les faits.
    expect(bilanDu(r, '2027-06-01').budgets.depenses[0]?.dateReelle).toBe('2027-06-03');
    expect(apres.depenses?.[0]?.datePrecedente).toBe('2027-05-12');
    expect(apres.depenses?.[0]?.modifieeLe).toBe(t('2027-07-02', '09:00:00'));
    sain(f, apres, r);
  });

  it('(a) nouvelle date le 14 mai (même période) : la confirmation de mai tombe quand même ; juin reste confirmé', () => {
    const r = calculerB(f, corrigee('2027-05-14'), JUILLET);
    expect(r.periodes.slice(0, 3).map((p) => p.budgets.etatDepenses)).toEqual(['a-jour', 'non-confirmees', 'a-jour']);
  });

  it('(b) juin confirmé seulement « jusqu\'au 20 juin », nouvelle date le 25 juin : cette confirmation partielle reste (dépense datée après la couverture) ; mai tombe', () => {
    const partielle = [confirmations[0]!, confirmations[1]!, confirmation('juin', '2027-06-01', '2027-06-20', t('2027-07-01', '08:00:00'))];
    const r = calculerB(f, corrigee('2027-06-25', {}, partielle), JUILLET);
    const juin = bilanDu(r, '2027-06-01').budgets;
    expect([juin.etatDepenses, juin.confirmeJusquau]).toEqual(['a-jour-jusquau', '2027-06-20']);
    expect(bilanDu(r, '2027-05-01').budgets.etatDepenses).toBe('non-confirmees');
    // Une confirmation partielle ne rend pas sûre la période : la part de juin reste non confirmée.
    expect(ligneDe(r, '2027-07-01', 'courses').cumuleEntrantNonConfirme).toBe(E('600,00'));
  });

  it('(c) tu reconfirmes mai et juin (deux gestes) : cumulé 860,00 € entièrement confirmé, réellement disponible 1 160,00 €, comme avant ; (d) la correction elle-même ne crée ni ne rétablit aucune confirmation', () => {
    const sansGeste = calculerB(f, corrigee('2027-06-03'), JUILLET);
    expect(sansGeste.periodes.slice(0, 3).map((p) => p.budgets.etatDepenses)).toEqual(['a-jour', 'non-confirmees', 'non-confirmees']);
    const reconfirmees = [...confirmations, confirmation('mai-2', '2027-05-01', '2027-05-31', t('2027-07-03', '08:00:00')), confirmation('juin-2', '2027-06-01', '2027-06-30', t('2027-07-03', '08:00:00'))];
    const r = calculerB(f, corrigee('2027-06-03', {}, reconfirmees), JUILLET);
    const juillet = ligneDe(r, '2027-07-01', 'courses');
    expect([juillet.cumuleEntrantNonConfirme, juillet.reellementDisponible]).toEqual([0, E('1 160,00')]);
  });

  describe('(e) et (f) : un dépassement qui disparaît d\'une période et apparaît ailleurs', () => {
    // Autre jeu : budget courses 300,00 € par période, seul budget ; ressources 1 232,32 € ; reste libre propre 932,32 € sans dépassement.
    const f2 = faits({ regles: reglesJeuDeDepart() });
    const f2Suivi = { ...f2, debutSuivi: '2027-04-01' };
    const unSeul = [budget('courses', E('300,00'), ['courses'], { debut: '2027-04-01' })];
    const jeuDeDepenses = (dateDuGrosAchat: string): FaitsBudgets => ({
      budgets: unSeul,
      depenses: [depense('avr', '2027-04-10', E('250,00'), 'courses'), depense('gros', dateDuGrosAchat, E('420,00'), 'courses'), depense('juin', '2027-06-10', E('100,00'), 'courses')],
    });
    const lire = (r: ReturnType<typeof calculerB>, debut: string): { disponible: number; depense: number; depassement: number; restant: number; resteLibre: number | null } => {
      const l = ligneDe(r, debut, 'courses');
      return { disponible: l.disponible, depense: l.depense, depassement: l.depassement, restant: l.restant, resteLibre: bilanDu(r, debut).resteLibre };
    };

    it('avant : avril restant 50,00 € ; mai disponible 350,00 €, dépensé 420,00 €, dépassement 70,00 €, reste libre 862,32 € ; juin restant 200,00 € ; juillet cumulé 200,00 €', () => {
      const b = jeuDeDepenses('2027-05-25');
      const r = calculerB(f2Suivi, b, JUILLET);
      expect(lire(r, '2027-04-01')).toEqual({ disponible: E('300,00'), depense: E('250,00'), depassement: 0, restant: E('50,00'), resteLibre: E('932,32') });
      expect(lire(r, '2027-05-01')).toEqual({ disponible: E('350,00'), depense: E('420,00'), depassement: E('70,00'), restant: 0, resteLibre: E('862,32') });
      expect(lire(r, '2027-06-01')).toEqual({ disponible: E('300,00'), depense: E('100,00'), depassement: 0, restant: E('200,00'), resteLibre: E('932,32') });
      expect(ligneDe(r, '2027-07-01', 'courses').cumuleEntrant).toBe(E('200,00'));
      sain(f2Suivi, b, r);
    });

    it('après (la dépense de 420,00 € passe du 25 mai au 2 juin) : trois périodes changent ; mai +70,00 € de reste libre ; juin restant 130,00 € ; juillet 130,00 € ; équation de juin 3 850,00 € ; total des dépenses 770,00 € inchangé', () => {
      const b = jeuDeDepenses('2027-06-02');
      const r = calculerB(f2Suivi, b, JUILLET);
      expect(lire(r, '2027-04-01').resteLibre).toBe(E('932,32')); // avril inchangé
      expect(lire(r, '2027-05-01')).toEqual({ disponible: E('350,00'), depense: 0, depassement: 0, restant: E('350,00'), resteLibre: E('932,32') });
      expect(lire(r, '2027-06-01')).toEqual({ disponible: E('650,00'), depense: E('520,00'), depassement: 0, restant: E('130,00'), resteLibre: E('932,32') });
      expect(ligneDe(r, '2027-07-01', 'courses').cumuleEntrant).toBe(E('130,00'));
      expect(bilanDu(r, '2027-06-01').budgets.equation).toEqual({ gauche: E('3 850,00'), droite: E('3 850,00'), juste: true });
      const total = r.periodes.slice(0, 3).reduce((s, p) => s + p.budgets.depensesDansLesBudgets + p.budgets.depensesHorsBudget, 0);
      expect(total).toBe(E('770,00'));
      sain(f2Suivi, b, r);
    });

    it('(f) retour en arrière : tous les chiffres d\'« avant » reviennent, au centime (résultat identique)', () => {
      const original = calculerB(f2Suivi, jeuDeDepenses('2027-05-25'), JUILLET);
      const deplace = calculerB(f2Suivi, jeuDeDepenses('2027-06-02'), JUILLET);
      expect(JSON.stringify(deplace)).not.toBe(JSON.stringify(original));
      const retour = calculerB(f2Suivi, jeuDeDepenses('2027-05-25'), JUILLET);
      expect(JSON.stringify(retour)).toBe(JSON.stringify(original));
    });
  });
});

describe('2B-1 — point de modèle 1 : la part non confirmée se répartit période par période', () => {
  const f = faits({ regles: [mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28)], debutSuivi: '2027-04-01' });
  const courses = budget('courses', E('300,00'), ['courses'], { debut: '2027-04-01' });

  it('exemple 2 : avril non confirmé avec une dépense de 100,00 €, mai confirmé sans dépense : au 1er juin, 500,00 € = 300,00 € sûrs (mai) + 200,00 € non confirmés (avril)', () => {
    const b: FaitsBudgets = {
      budgets: [courses],
      depenses: [depense('d', '2027-04-10', E('100,00'), 'courses', { modifieeLe: t('2027-04-10') })],
      confirmations: [confirmation('mai', '2027-05-01', '2027-05-31', t('2027-06-01'))],
    };
    const r = calculerB(f, b, { jusquau: '2027-06-30', aujourdhui: '2027-06-01' });
    const juin = ligneDe(r, '2027-06-01', 'courses');
    expect([juin.cumuleEntrant, juin.cumuleEntrantSur, juin.cumuleEntrantNonConfirme]).toEqual([E('500,00'), E('300,00'), E('200,00')]);
  });

  it('exemple 1 : une dépense prend d\'abord dans le sûr, le plus ancien d\'abord ; ni le temps, ni un déplacement ne rendent une somme sûre', () => {
    const b: FaitsBudgets = {
      budgets: [courses],
      depenses: [depense('d', '2027-06-03', E('40,00'), 'courses')],
      confirmations: [confirmation('avr', '2027-04-01', '2027-04-30', t('2027-07-01'))],
    };
    const r = calculerB(f, b, { jusquau: '2027-07-31', aujourdhui: '2027-07-01' });
    const juillet = ligneDe(r, '2027-07-01', 'courses');
    expect([juillet.cumuleEntrantSur, juillet.cumuleEntrantNonConfirme, juillet.reellementDisponible]).toEqual([E('260,00'), E('600,00'), E('560,00')]);
    // Plus tard dans le temps, sans aucune confirmation de plus : rien ne devient sûr.
    const plusTard = calculerB(f, b, { jusquau: '2027-07-31', aujourdhui: '2027-12-31' });
    expect(ligneDe(plusTard, '2027-07-01', 'courses').cumuleEntrantNonConfirme).toBe(E('600,00'));
  });

  it('une dépense qui dépasse le sûr entame le non confirmé (le plus ancien d\'abord), jamais plus que ce qu\'il y a ; le reste est un dépassement payé par le reste libre', () => {
    const b: FaitsBudgets = { budgets: [courses], depenses: [depense('gros', '2027-06-20', E('1 000,00'), 'courses')] };
    const r = calculerB(f, b, { jusquau: '2027-06-30', aujourdhui: '2027-06-30' });
    const juin = ligneDe(r, '2027-06-01', 'courses');
    // Avril et mai non confirmés (600,00 €), juin sûr (300,00 €) : 1 000,00 € = 300,00 € de sûr + 600,00 € de non confirmé + 100,00 € de dépassement.
    expect([juin.cumuleEntrantSur, juin.cumuleEntrantNonConfirme, juin.disponible]).toEqual([0, E('600,00'), E('900,00')]);
    expect([juin.depassement, juin.restant, juin.restantSur, juin.restantNonConfirme, juin.reellementDisponible]).toEqual([E('100,00'), 0, 0, 0, 0]);
    expect(bilanDu(r, '2027-06-01').resteLibre).toBe(E('3 500,00') - E('300,00') - E('100,00'));
  });
});

describe('2B-1 — point de modèle 2 : la date d\'effet d\'un changement de méthode est le début d\'une période', () => {
  const f = faits({ regles: reglesJeuDeDepart(), debutSuivi: '2027-03-01' });
  const OPTIONS = { jusquau: '2027-06-30', aujourdhui: '2027-05-20' };
  const globalSeul: FaitsBudgets = {
    budgets: [budget('global', E('800,00'), ['courses', 'restaurants'], { debut: '2027-03-01' })],
    depenses: [depense('c', '2027-05-08', E('280,00'), 'courses'), depense('r', '2027-05-12', E('60,00'), 'restaurants')],
  };

  it('« la courante » (1er mai) : seule la période ouverte est recalculée, les périodes closes ne bougent pas au centime ; mai passe de 432,32 € à 522,32 € (+ 90,00 €), expliqué', () => {
    const courante: FaitsBudgets = {
      budgets: [
        budget('global', E('800,00'), ['courses', 'restaurants'], { debut: '2027-03-01', archiveLe: '2027-05-01' }),
        budget('courses', E('500,00'), ['courses'], { debut: '2027-05-01' }),
        budget('loisirs', E('150,00'), ['loisirs'], { debut: '2027-05-01' }),
      ],
      depenses: globalSeul.depenses ?? [],
    };
    const avant = calculerB(f, globalSeul, OPTIONS);
    const apres = calculerB(f, courante, OPTIONS);
    expect(bilanDu(avant, '2027-05-01').resteLibre).toBe(E('432,32'));
    expect(bilanDu(apres, '2027-05-01').resteLibre).toBe(E('522,32'));
    expect(bilanDu(apres, '2027-05-01').budgets.depensesHorsBudget).toBe(E('60,00')); // restaurants : hors budget
    expect(ligneDe(apres, '2027-05-01', 'courses').restant).toBe(E('220,00'));
    const explication = comparerBudgets(f, globalSeul, courante, OPTIONS, '2027-05-01');
    expect(explication.periodesAnterieuresInchangees).toBe(true);
    expect(JSON.stringify(apres.periodes.slice(0, 2))).toBe(JSON.stringify(avant.periodes.slice(0, 2)));
    expect(explication.changements[0]).toEqual({ debut: '2027-05-01', ancienResteLibre: E('432,32'), nouveauResteLibre: E('522,32'), difference: E('90,00') });
    sain(f, courante, apres);
  });

  it('« la suivante » (1er juin) : mai reste à 432,32 € ; juin commence avec courses 500,00 € et loisirs 150,00 € : 582,32 €', () => {
    const suivante: FaitsBudgets = {
      budgets: [
        budget('global', E('800,00'), ['courses', 'restaurants'], { debut: '2027-03-01', archiveLe: '2027-06-01' }),
        budget('courses', E('500,00'), ['courses'], { debut: '2027-06-01' }),
        budget('loisirs', E('150,00'), ['loisirs'], { debut: '2027-06-01' }),
      ],
      depenses: globalSeul.depenses ?? [],
    };
    const apres = calculerB(f, suivante, OPTIONS);
    expect(bilanDu(apres, '2027-05-01').resteLibre).toBe(E('432,32'));
    expect(bilanDu(apres, '2027-06-01').resteLibre).toBe(E('582,32'));
    const explication = comparerBudgets(f, globalSeul, suivante, OPTIONS, '2027-06-01');
    expect(explication.periodesAnterieuresInchangees).toBe(true);
    expect(explication.changements.map((c) => c.debut)).toEqual(['2027-06-01']);
    sain(f, suivante, apres);
  });

  it('la date d\'effet du 20 mai est REFUSÉE : jamais décalée au 1er mai ni au 1er juin', () => {
    const milieu: FaitsBudgets = {
      budgets: [budget('global', E('800,00'), ['courses'], { debut: '2027-03-01', archiveLe: '2027-05-20' })],
    };
    expect(() => calculerB(f, milieu, OPTIONS)).toThrow(/20 mai/);
    expect(() => comparerBudgets(f, globalSeul, milieu, OPTIONS, '2027-05-20')).toThrow(ErreurMoteur);
  });

  it('première mise en place : l\'effet est le début de la période en cours ; un budget qui commencerait avant le début du suivi est refusé', () => {
    const premiere: FaitsBudgets = { budgets: [budget('courses', E('500,00'), ['courses'], { debut: '2027-03-01' })] };
    expect(calculerB(f, premiere, OPTIONS).periodes.length).toBeGreaterThan(0);
    const trop: FaitsBudgets = { budgets: [budget('courses', E('500,00'), ['courses'], { debut: '2027-02-01' })] };
    expect(() => calculerB(f, trop, OPTIONS)).toThrow(/avant le début du suivi/);
  });

  it('les budgets fournis refusent « budgetsReserves » (une seule source pour les dotations)', () => {
    expect(() => calculerB(f, globalSeul, { ...OPTIONS, budgetsReserves: E('910,00') })).toThrow(ErreurMoteur);
  });
});

describe('2B-1 — point de modèle 3 : une dépense saisie avant le début du suivi', () => {
  describe('de paie à paie : la première période commence à la paie reçue, les dépenses d\'avant sont à part', () => {
    const regles = [mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 26)];
    const base: FaitsMoteur = { ...faits({ regles, debutSuivi: '2026-12-08' }), reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }] };
    const OPT = { jusquau: '2026-12-20', aujourdhui: '2026-12-20' };
    const deux = [depense('courses', '2026-12-12', E('45,00'), 'courses'), depense('carburant', '2026-12-15', E('60,00'), 'carburant')];
    const budgets = [budget('courses', E('300,00'), ['courses'], { debut: '2026-12-26' }), budget('carburant', E('100,00'), ['carburant'], { debut: '2026-12-26' })];

    it('avant la réception de la première paie, le calcul des périodes ouvre déjà une période (dès le début du suivi) : les dépenses y sont comptées comme des faits ; aucune période n\'est inventée par les budgets', () => {
      const r = calculerB(base, { budgets: [], depenses: deux }, OPT);
      expect(r.periodes.map((p) => p.periode.debut)).toEqual(['2026-12-08']);
      expect(r.depensesHorsPeriodes).toEqual([]);
      expect(r.periodes[0]?.budgets.depensesHorsBudget).toBe(E('105,00'));
      sain(base, { budgets: [], depenses: deux }, r);
    });

    const apresLaPaie: FaitsMoteur = {
      ...base,
      versements: [{ id: 'paie', echeanceCle: 'salaire@2026-12-26', dateReelle: '2026-12-26', montant: E('2 000,00') }],
      statuts: [{ cle: 'salaire@2026-12-26', complete: true }],
    };
    const OPT2 = { jusquau: '2027-01-10', aujourdhui: '2027-01-10' };

    it('la paie du 26 est reçue : la période s\'ouvre avec ses budgets intacts ; les 105,00 € sont listés « avant le début du suivi » (jamais rattachés d\'office : l\'argent d\'avant la paie n\'est pas celui du cycle)', () => {
      const b: FaitsBudgets = { budgets, depenses: deux };
      const r = calculerB(apresLaPaie, b, OPT2);
      expect(r.periodes[0]?.periode.debut).toBe('2026-12-26');
      expect(r.totalDepensesHorsPeriodes).toBe(E('105,00'));
      expect(r.depensesHorsPeriodes.map((d) => [d.depenseId, d.montant, d.motif, d.rattachable])).toEqual([
        ['carburant', E('60,00'), 'avant-le-debut-du-suivi', true],
        ['courses', E('45,00'), 'avant-le-debut-du-suivi', true],
      ]);
      expect(ligneDe(r, '2026-12-26', 'courses').restant).toBe(E('300,00'));
      expect(ligneDe(r, '2026-12-26', 'carburant').restant).toBe(E('100,00'));
      expect(r.periodes[0]?.budgets.depenses).toEqual([]);
      sain(apresLaPaie, b, r);
    });

    it('sur ton choix : « compter dans la première période » : courses 45,00 € et carburant 60,00 € entrent dans la période, avec leur VRAIE date ; le total est le même ; l\'équation reste vraie ; défaire le choix restitue le résultat à l\'identique', () => {
      const b: FaitsBudgets = { budgets, depenses: deux };
      const sans = calculerB(apresLaPaie, b, OPT2);
      const choisi = appliquerChoixDepenses(apresLaPaie, b, [
        { genre: 'premiere-periode', depenseId: 'courses', compter: true },
        { genre: 'premiere-periode', depenseId: 'carburant', compter: true },
      ]);
      const avec = calculerB(choisi.faits, choisi.budgets, OPT2);
      const premiere = avec.periodes[0]!;
      expect(avec.depensesHorsPeriodes).toEqual([]);
      expect(premiere.budgets.depenses.map((d) => [d.depenseId, d.montant, d.dateReelle, d.rattacheeALaPremierePeriode])).toEqual([
        ['carburant', E('60,00'), '2026-12-15', true],
        ['courses', E('45,00'), '2026-12-12', true],
      ]);
      expect(ligneDe(avec, '2026-12-26', 'courses').restant).toBe(E('255,00'));
      expect(ligneDe(avec, '2026-12-26', 'carburant').restant).toBe(E('40,00'));
      const totalAvant = sans.totalDepensesHorsPeriodes + sans.periodes.reduce((s, p) => s + p.budgets.depensesDansLesBudgets + p.budgets.depensesHorsBudget, 0);
      const totalApres = avec.totalDepensesHorsPeriodes + avec.periodes.reduce((s, p) => s + p.budgets.depensesDansLesBudgets + p.budgets.depensesHorsBudget, 0);
      expect([totalAvant, totalApres]).toEqual([E('105,00'), E('105,00')]);
      expect(premiere.budgets.equation?.juste).toBe(true);
      sain(choisi.faits, choisi.budgets, avec);
      const defait = appliquerChoixDepenses(choisi.faits, choisi.budgets, [
        { genre: 'premiere-periode', depenseId: 'courses', compter: false },
        { genre: 'premiere-periode', depenseId: 'carburant', compter: false },
      ]);
      expect(JSON.stringify(calculerB(defait.faits, defait.budgets, OPT2))).toBe(JSON.stringify(sans));
    });
  });

  it('en mois civil : une dépense du 10 janvier, avant le début du suivi du 20 janvier mais dans la première période, est comptée comme un fait', () => {
    const f = faitsJeuDeDepart({ debutSuivi: '2027-01-20' });
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d', '2027-01-10', E('45,00'), 'courses')] };
    const r = calculerB(f, b, { jusquau: '2027-01-31', aujourdhui: '2027-01-31' });
    expect(r.periodes[0]?.periode.suiviCommenceLe).toBe('2027-01-20');
    expect(r.depensesHorsPeriodes).toEqual([]);
    expect(ligneDe(r, '2027-01-01', 'courses').restant).toBe(E('455,00'));
    sain(f, b, r);
  });

  it('une dépense après la dernière période calculée est aussi conservée à part (jamais perdue), mais n\'est pas rattachable', () => {
    const f = faitsJeuDeDepart();
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('futur', '2028-05-05', E('10,00'), 'courses')] };
    const r = calculerB(f, b, { jusquau: '2027-02-28', aujourdhui: '2027-02-28' });
    expect(r.depensesHorsPeriodes.map((d) => [d.depenseId, d.motif, d.rattachable])).toEqual([['futur', 'apres-les-periodes-calculees', false]]);
  });
});
