import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleEcheance, ErreurMoteur, NATURES_DES_DEPLACEMENTS, NATURES_DES_MONTANTS, type FaitsBudgets } from '../../../src/engine/index';
import { E } from './aides';
import { bilanDu, budget, budgetsJeuDeDepart, calculerB, depense, faitsJeuDeDepart, ligneDe } from './aides-budgets';
import { bud, deplacement, EPARGNE, RESTE_LIBRE, verifierInvariantsDeplacements } from './aides-deplacements';

// Temps 2B-2 : garde-fous. Des faits invalides sont REFUSÉS avec un message clair (jamais corrigés en silence) ; les déplacements qu'aucune
// période ne contient sont listés à part ; l'ordre des faits, la durée demandée et le même jour ne changent rien d'arbitraire ;
// « un budget n'est pas un compte » reste vrai pour les nouveaux montants.

const f = faitsJeuDeDepart();
const avec = (deplacements: FaitsBudgets['deplacements'], supplement: Partial<FaitsBudgets> = {}): FaitsBudgets => ({ budgets: budgetsJeuDeDepart(), deplacements, ...supplement });
const refuse = (b: FaitsBudgets, message: RegExp): void => {
  expect(() => calculerB(f, b)).toThrow(ErreurMoteur);
  expect(() => calculerB(f, b)).toThrow(message);
};
const d = (id = 'd', supplement: Record<string, unknown> = {}): ReturnType<typeof deplacement> =>
  ({ ...deplacement(id, '2027-01-15', E('50,00'), RESTE_LIBRE, bud('courses')), ...supplement }) as ReturnType<typeof deplacement>;

describe('2B-2 — des faits invalides sont refusés avec un message clair', () => {
  it('montant nul, négatif ou non entier ; identifiant vide ou en double ; date invalide', () => {
    refuse(avec([d('d', { montant: 0 })]), /pas positif/);
    refuse(avec([d('d', { montant: -500 })]), /pas positif/);
    refuse(avec([d('d', { montant: 12.5 })]), /entier|centimes/i);
    refuse(avec([d('')]), /texte non vide/);
    refuse(avec([d('d'), d('d')]), /présent deux fois/);
    refuse(avec([d('d', { date: '2027-02-30' })]), /date invalide/);
  });

  it('une extrémité qui n\'est ni le reste libre, ni un budget, ni l\'épargne ; un budget inconnu ; la même extrémité des deux côtés', () => {
    refuse(avec([d('d', { vers: { genre: 'compte' } })]), /reste libre, un budget ou l'épargne/);
    refuse(avec([d('d', { vers: { genre: 'budget', budgetId: 'inconnu' } })]), /budget inconnu n'existe pas|n'existe pas/);
    refuse(avec([d('d', { de: { genre: 'budget', budgetId: 'inconnu' }, vers: RESTE_LIBRE })]), /n'existe pas/);
    refuse(avec([deplacement('d', '2027-01-15', 100, RESTE_LIBRE, RESTE_LIBRE)]), /même endroit/);
    refuse(avec([deplacement('d', '2027-01-15', 100, bud('courses'), bud('courses'))]), /même endroit/);
    refuse(avec([deplacement('d', '2027-01-15', 100, EPARGNE, EPARGNE)]), /temps 2C/);
  });

  it('vers un budget qui n\'existe pas encore à cette date, ou archivé : refusé avec un message ; DEPUIS un budget archivé : permis', () => {
    const futur = { budgets: [...budgetsJeuDeDepart(), budget('tard', E('10,00'), ['tard'], { debut: '2027-03-01' })] };
    refuse({ ...futur, deplacements: [deplacement('d', '2027-01-15', 100, RESTE_LIBRE, bud('tard'))] }, /n'existe pas encore à cette date.*commence le 1er mars 2027/);
    refuse({ ...futur, deplacements: [deplacement('d', '2027-01-15', 100, bud('tard'), RESTE_LIBRE)] }, /n'existe pas encore à cette date/);
    const archive = { budgets: [...budgetsJeuDeDepart(), budget('vieux', E('10,00'), ['vieux'], { debut: '2027-01-01', archiveLe: '2027-02-01' })] };
    refuse({ ...archive, deplacements: [deplacement('d', '2027-02-15', 100, RESTE_LIBRE, bud('vieux'))] }, /archivé/);
    const permis: FaitsBudgets = { ...archive, deplacements: [deplacement('d', '2027-02-15', E('5,00'), bud('vieux'), RESTE_LIBRE)] };
    const r = calculerB(f, permis);
    expect(ligneDe(r, '2027-02-01', 'vieux')).toMatchObject({ archive: true, deplacementsSortants: E('5,00'), restant: E('5,00') });
    expect(verifierInvariantsDeplacements(f, permis, r)).toEqual([]);
  });

  it('« réaliser un versement prévu » : seulement du reste libre vers l\'épargne, et seulement une échéance d\'épargne', () => {
    const cle = cleEcheance('epargne', '2027-01-28');
    refuse(avec([d('d', { echeanceCle: cle })]), /que du reste libre vers l'épargne/);
    refuse(avec([deplacement('d', '2027-01-28', 100, RESTE_LIBRE, EPARGNE, { echeanceCle: cleEcheance('loyer', '2027-01-05') })]), /épargne prévue/);
    refuse(avec([deplacement('d', '2027-01-28', 100, RESTE_LIBRE, EPARGNE, { echeanceCle: 'nimporte quoi' })]), /épargne prévue/);
    refuse(avec([deplacement('d', '2027-01-28', 100, RESTE_LIBRE, EPARGNE, { echeanceCle: cleEcheance('inconnue', '2027-01-28') })]), /épargne prévue/);
  });

  it('« je garde » : une couverture négative ou non entière est refusée', () => {
    refuse(avec([d('d', { gardeCouvertA: -1 })]), /négative/);
    refuse(avec([d('d', { gardeCouvertA: 1.5 })]), /entier|centimes/i);
  });

  it('espèces : montant positif, identifiant unique, date valide', () => {
    refuse(avec([], { especesRetirees: [{ id: 'e', date: '2027-01-10', montant: 0 }] }), /pas positif/);
    refuse(avec([], { especesRetirees: [{ id: 'e', date: '2027-01-10', montant: 100 }, { id: 'e', date: '2027-01-11', montant: 100 }] }), /présentes deux fois/);
    refuse(avec([], { especesRetirees: [{ id: 'e', date: '2027-13-10', montant: 100 }] }), /date invalide/);
  });

  it('le moteur refuse toujours tout champ inconnu (solde, méthode, profil…) et accepte les trois nouveaux faits', () => {
    for (const champ of ['solde', 'soldeBancaire', 'compte', 'soldeEpargne', 'methode', 'profil']) {
      refuse({ budgets: [], [champ]: 100 } as unknown as FaitsBudgets, /n'est pas un fait du moteur des budgets/);
    }
    expect(() => calculerB(f, { budgets: [], deplacements: [], especesRetirees: [], deplacementsDistincts: [] })).not.toThrow();
  });

  it('un versement existant qui porterait déjà l\'identifiant du versement d\'un déplacement est refusé (rien n\'est compté deux fois)', () => {
    const avecVersement = { ...f, versements: [{ id: 'deplacement:d', echeanceCle: null, dateReelle: '2027-01-20', montant: 100, nature: 'epargne' as const }] };
    expect(() => calculerB(avecVersement, avec([deplacement('d', '2027-01-20', 100, RESTE_LIBRE, EPARGNE)]))).toThrow(/existe déjà/);
  });

  it('les faits reçus ne sont jamais modifiés par un calcul', () => {
    const b = avec([deplacement('d', '2027-03-28', E('200,00'), RESTE_LIBRE, EPARGNE), deplacement('e', '2027-01-15', E('50,00'), bud('courses'), bud('vetements'))]);
    const avant = JSON.stringify([f, b]);
    calculerB(f, b);
    expect(JSON.stringify([f, b])).toBe(avant);
  });
});

describe('2B-2 — un déplacement qu\'aucune période ne contient est listé à part, jamais compté, jamais perdu', () => {
  const horsPeriodes = [
    deplacement('avant', '2026-12-15', E('30,00'), RESTE_LIBRE, bud('courses')),
    deplacement('apres', '2027-05-10', E('40,00'), bud('courses'), RESTE_LIBRE),
    deplacement('epargne-avant', '2026-12-20', E('60,00'), RESTE_LIBRE, EPARGNE),
    deplacement('epargne-apres', '2027-06-20', E('70,00'), RESTE_LIBRE, EPARGNE),
  ];

  it('avant le début du suivi et après les périodes calculées : listés avec leur motif ; les périodes sont EXACTEMENT celles d\'avant ; aucun versement d\'épargne fantôme', () => {
    const b = avec(horsPeriodes);
    const r = calculerB(f, b, { jusquau: '2027-03-31', aujourdhui: '2027-06-30' });
    const sans = calculerB(f, avec([]), { jusquau: '2027-03-31', aujourdhui: '2027-06-30' });
    expect(JSON.stringify(r.periodes)).toBe(JSON.stringify(sans.periodes));
    expect(r.deplacementsHorsPeriodes.map((x) => [x.id, x.motif])).toEqual([
      ['apres', 'apres-les-periodes-calculees'],
      ['avant', 'avant-le-debut-du-suivi'],
      ['epargne-apres', 'apres-les-periodes-calculees'],
      ['epargne-avant', 'avant-le-debut-du-suivi'],
    ]);
    expect(r.versementsHorsPeriodes).toEqual([]); // un déplacement n'est jamais présenté comme un versement perdu
    expect(r.anomalies.some((a) => (a.versementId ?? '').startsWith('deplacement:'))).toBe(false);
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('un déplacement daté APRÈS la date du jour est signalé dans les termes d\'un déplacement (jamais d\'un versement interne) ; il ne change aucun montant', () => {
    const r = calculerB(f, avec([deplacement('futur', '2027-03-20', E('70,00'), RESTE_LIBRE, EPARGNE)]), { jusquau: '2027-03-31', aujourdhui: '2027-03-10' });
    const a5 = bilanDu(r, '2027-03-01').avertissements.filter((a) => a.code === 'A5');
    expect(a5).toHaveLength(1);
    expect(a5[0]?.message).toContain('la date d\'un déplacement déjà saisi');
    expect(a5[0]?.donnees['reference']).toBe('futur');
    expect(JSON.stringify(a5)).not.toContain('deplacement:');
  });

  it('plus tard, quand la période est calculée, le déplacement y est compté (une seule fois)', () => {
    const b = avec(horsPeriodes);
    const r = calculerB(f, b, { jusquau: '2027-06-30', aujourdhui: '2027-06-30' });
    expect(r.deplacementsHorsPeriodes.map((x) => x.id)).toEqual(['avant', 'epargne-avant']);
    expect(bilanDu(r, '2027-05-01').budgets.deplacements.liste.map((x) => x.id)).toEqual(['apres']);
    expect(bilanDu(r, '2027-06-01').budgets.deplacements.versementsEpargneDepuisResteLibre).toBe(E('70,00'));
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('de paie à paie avant la première paie (aucune période) : tous les déplacements sont listés à part', () => {
    const paieAPaie = { ...f, reglagesPeriode: [{ type: 'paie-a-paie' as const, dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }], debutSuivi: '2027-01-01' };
    const b = avec([deplacement('x', '2027-01-15', 100, RESTE_LIBRE, EPARGNE), deplacement('y', '2027-01-16', 100, bud('courses'), bud('vetements'))]);
    const r = calculerB(paieAPaie, b, { jusquau: '2027-01-20', aujourdhui: '2027-01-20' });
    const comptes = r.periodes.flatMap((p) => p.budgets.deplacements.liste.map((x) => x.id));
    expect([...comptes, ...r.deplacementsHorsPeriodes.map((x) => x.id)].sort()).toEqual(['x', 'y']);
    expect(r.versementsHorsPeriodes.some((v) => v.id.startsWith('deplacement:'))).toBe(false);
  });
});

describe('2B-2 — le même résultat quel que soit l\'ordre de saisie, la durée demandée et le recalcul', () => {
  const faitsDeplacements = [
    deplacement('a', '2027-01-15', E('50,00'), RESTE_LIBRE, bud('courses')),
    deplacement('b', '2027-01-15', E('40,00'), bud('courses'), bud('vetements')),
    deplacement('c', '2027-02-10', E('100,00'), EPARGNE, RESTE_LIBRE),
    deplacement('e', '2027-02-10', E('30,00'), RESTE_LIBRE, EPARGNE),
    deplacement('g', '2027-03-05', E('25,00'), bud('imprevus'), EPARGNE),
  ];
  const depenses = [depense('x', '2027-01-15', E('480,00'), 'courses'), depense('y', '2027-02-20', E('600,00'), 'vetements')];

  it('l\'ordre des déplacements (et des dépenses) ne change rien : résultats identiques au caractère près', () => {
    const lire = (liste: typeof faitsDeplacements, deps: typeof depenses): string => JSON.stringify(calculerB(f, { budgets: budgetsJeuDeDepart(), deplacements: liste, depenses: deps }));
    const reference = lire(faitsDeplacements, depenses);
    expect(lire([...faitsDeplacements].reverse(), [...depenses].reverse())).toBe(reference);
    expect(lire([faitsDeplacements[2]!, faitsDeplacements[4]!, faitsDeplacements[0]!, faitsDeplacements[3]!, faitsDeplacements[1]!], depenses)).toBe(reference);
  });

  it('un recalcul donne exactement le même résultat ; une période ne dépend jamais de la durée demandée', () => {
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), deplacements: faitsDeplacements, depenses };
    expect(JSON.stringify(calculerB(f, b))).toBe(JSON.stringify(calculerB(f, b)));
    const court = calculerB(f, b, { jusquau: '2027-03-31', aujourdhui: '2027-03-31' });
    const long = calculerB(f, b, { jusquau: '2027-08-31', aujourdhui: '2027-03-31' });
    expect(JSON.stringify(long.periodes.slice(0, 3))).toBe(JSON.stringify(court.periodes));
  });
});

describe('2B-2 — le même jour : les dépenses d\'abord, puis les déplacements dans l\'ordre qui les couvre le mieux (M4)', () => {
  it('« A → B » et « B → C » le même jour sont couverts quel que soit l\'ordre des identifiants : l\'heure est inconnue, K17 ne signale que ce qu\'aucun ordre ne couvrirait', () => {
    // « tard » est vide : il n'a que ce que « A → B » lui apporte le même jour.
    const budgets = [budget('a', E('100,00'), ['a']), budget('b', 0, ['b']), budget('c', 0, ['c'])];
    const ids = (premier: string, second: string): FaitsBudgets => ({
      budgets,
      deplacements: [deplacement(premier, '2027-01-15', E('80,00'), bud('a'), bud('b')), deplacement(second, '2027-01-15', E('80,00'), bud('b'), bud('c'))],
    });
    // Que « A → B » porte l'identifiant le plus petit ou le plus grand : jamais d'alerte, mêmes chiffres.
    const un = calculerB(f, { ...ids('d1', 'd2'), deplacements: [deplacement('d1', '2027-01-15', E('80,00'), bud('a'), bud('b')), deplacement('d2', '2027-01-15', E('80,00'), bud('b'), bud('c'))] });
    const deux = calculerB(f, { ...ids('d2', 'd1'), deplacements: [deplacement('d2', '2027-01-15', E('80,00'), bud('a'), bud('b')), deplacement('d1', '2027-01-15', E('80,00'), bud('b'), bud('c'))] });
    for (const r of [un, deux]) {
      expect(bilanDu(r, '2027-01-01').incoherences.filter((k) => k.code === 'K17')).toEqual([]);
      expect(ligneDe(r, '2027-01-01', 'a').restant).toBe(E('20,00'));
      expect(ligneDe(r, '2027-01-01', 'b').restant).toBe(0);
      expect(ligneDe(r, '2027-01-01', 'c').restant).toBe(E('80,00'));
    }
  });

  it('M4 est un ordre FIXE entre dépenses et déplacements (jamais « le plus favorable ») ; seul l\'ordre des déplacements entre eux, quand l\'heure est inconnue, est un choix du moteur', () => {
    // Courses : 500,00 € ; vêtements : 150,00 €. Le 10, une dépense de 450,00 € (courses) et deux déplacements.
    const f2 = faitsJeuDeDepart();
    const depenseDuJour = depense('x', '2027-01-10', E('450,00'), 'courses');
    // (1) Dépense du jour + déplacement hors de courses (100,00 €) : la dépense passe D'ABORD, il ne reste que 50,00 € → non couvert, K17,
    //     alors que le déplacement, passé en premier, aurait été couvert : M4 ne cherche jamais l'ordre favorable entre une dépense et un déplacement.
    const seul: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depenseDuJour], deplacements: [deplacement('d1', '2027-01-10', E('100,00'), bud('courses'), bud('vetements'))] };
    const r1 = calculerB(f2, seul);
    const k17 = bilanDu(r1, '2027-01-01').incoherences.filter((k) => k.code === 'K17');
    expect(k17).toHaveLength(1);
    expect(k17[0]?.donnees).toMatchObject({ deplacementId: 'd1', couvert: E('50,00'), nonCouvert: E('50,00') });
    // (2) Deux déplacements du même jour (heure inconnue) : le moteur les passe dans l'ordre qui couvre le mieux. « vêtements → courses »
    //     (d2) d'abord, puis « courses → vêtements » (d1) : couverts tous les deux, aucune alerte. Dans l'ordre des identifiants, d1 serait
    //     non couvert. Les dépenses, elles, sont passées avant dans les deux cas : courses reste à 500,00 − 450,00 + 100,00 − 100,00 = 50,00 €.
    const deux: FaitsBudgets = {
      budgets: budgetsJeuDeDepart(),
      depenses: [depenseDuJour],
      deplacements: [deplacement('d1', '2027-01-10', E('100,00'), bud('courses'), bud('vetements')), deplacement('d2', '2027-01-10', E('100,00'), bud('vetements'), bud('courses'))],
    };
    const r2 = calculerB(f2, deux);
    expect(bilanDu(r2, '2027-01-01').incoherences.filter((k) => k.code === 'K17')).toEqual([]);
    expect(ligneDe(r2, '2027-01-01', 'courses')).toMatchObject({ depense: E('450,00'), restant: E('50,00'), depassement: 0 });
    expect(ligneDe(r2, '2027-01-01', 'vetements').restant).toBe(E('150,00'));
    expect(bilanDu(r2, '2027-01-01').resteLibre).toBe(E('322,32'));
    expect(verifierInvariantsDeplacements(f2, deux, r2)).toEqual([]);
  });

  it('deux déplacements du même jour hors du même budget qui, ensemble, dépassent son restant : un seul est signalé (celui qui n\'est pas couvert), les chiffres sont ceux de la période entière', () => {
    const budgets = [budget('a', E('100,00'), ['a']), budget('b', 0, ['b'])];
    const b: FaitsBudgets = { budgets, deplacements: [deplacement('d1', '2027-01-15', E('70,00'), bud('a'), bud('b')), deplacement('d2', '2027-01-15', E('70,00'), bud('a'), bud('b'))] };
    const r = calculerB(f, b);
    const k17 = bilanDu(r, '2027-01-01').incoherences.filter((k) => k.code === 'K17');
    expect(k17).toHaveLength(1);
    expect(k17[0]?.donnees).toMatchObject({ deplacementId: 'd2', couvert: E('30,00'), nonCouvert: E('40,00') });
    expect(ligneDe(r, '2027-01-01', 'a')).toMatchObject({ restant: 0, depassement: E('40,00') });
    expect(ligneDe(r, '2027-01-01', 'b').restant).toBe(E('140,00'));
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('un déplacement qui revient couvrir un dépassement : le dépassement payé par le reste libre disparaît (R6 : « vous pouvez déplacer une somme vers ce budget pour le couvrir »)', () => {
    const b: FaitsBudgets = {
      budgets: budgetsJeuDeDepart(),
      depenses: [depense('x', '2027-01-10', E('560,00'), 'courses')], // dépasse courses de 60,00 €
      deplacements: [deplacement('d', '2027-01-20', E('60,00'), bud('vetements'), bud('courses'))],
    };
    const r = calculerB(f, b);
    expect(ligneDe(r, '2027-01-01', 'courses')).toMatchObject({ depassement: 0, restant: 0, deplacementsEntrants: E('60,00') });
    expect(bilanDu(r, '2027-01-01').resteLibre).toBe(E('322,32')); // plus de dépassement payé par le reste libre
    expect(bilanDu(r, '2027-01-01').incoherences).toEqual([]);
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });
});

describe('2B-2 — un budget n\'est pas un compte : les nouveaux montants portent leur nature', () => {
  it('chaque montant des déplacements dit ce qu\'il est ; la nature des montants des budgets est inchangée', () => {
    expect(NATURES_DES_DEPLACEMENTS).toEqual({
      deplacement: 'saisi',
      apportEpargne: 'saisi',
      versementEpargne: 'saisi',
      resteLibreNonConfirme: 'calcule-d-apres-les-saisies',
      resteLibreReellementDisponible: 'calcule-d-apres-les-saisies',
      epargneNonConfirmee: 'calcule-d-apres-les-saisies',
    });
    expect(NATURES_DES_MONTANTS.reellementDisponible).toBe('reservation-confirmee');
    const r = calculerB(f, avec([deplacement('d', '2027-01-15', E('50,00'), EPARGNE, RESTE_LIBRE)]));
    expect(bilanDu(r, '2027-01-01').budgets.deplacements.natures).toEqual(NATURES_DES_DEPLACEMENTS);
  });

  it('l\'épargne n\'est que des mouvements : aucun solde, aucun compte dans le résultat ; aucun portefeuille d\'espèces', () => {
    const b = avec([deplacement('d', '2027-01-15', E('50,00'), RESTE_LIBRE, EPARGNE)], { especesRetirees: [{ id: 'e', date: '2027-01-16', montant: E('20,00') }] });
    const texte = JSON.stringify(calculerB(f, b));
    for (const motif of [/solde/i, /portefeuille/i, /compte d'épargne/i]) {
      expect(motif.test(texte), String(motif)).toBe(false);
    }
  });
});

describe('2B-2 — le code du moteur respecte les mêmes interdits (aucun solde, aucune horloge, aucune décimale)', () => {
  const racine = new URL('../../../', import.meta.url).pathname;
  const source = readFileSync(join(racine, 'src', 'engine', 'deplacements.ts'), 'utf-8');

  it('le nouveau fichier existe, n\'importe que du moteur et ne divise jamais un montant', () => {
    expect(readdirSync(join(racine, 'src', 'engine'))).toContain('deplacements.ts');
    for (const [, chemin] of source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g).map((m) => m)) {
      expect(chemin?.startsWith('./')).toBe(true);
    }
    expect(/\/\s*100\b|toFixed|parseFloat|Date\.now|new Date|Math\.random/.test(source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''))).toBe(false);
  });
});
