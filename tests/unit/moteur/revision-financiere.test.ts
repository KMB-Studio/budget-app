import { describe, expect, it } from 'vitest';
import { cleEcheance } from '../../../src/engine/index';
import { bud, deplacement, EPARGNE } from './aides-deplacements';
import { dateDe, depense, DEPENSES_CP13, LE_21, LE_22, LE_24, SANS_CONFIRMATION } from './aides-anticipes';
import {
  complete,
  DEPLACEMENT_BUDGET_VERS_EPARGNE,
  E,
  FAITS_TYPES,
  LE_18,
  marqueur,
  REALITE,
  troisAu,
  troisDuFait,
  troisVersement,
} from './aides-revision';

// D-C34 = A + B — ANOMALIE A-3 : « un fait modifié puis REMIS à ses valeurs initiales redevenait valide avec l'ancienne confirmation (le moteur n'a pas de mémoire) ;
// cela contredisait la consigne du propriétaire : toute modification qui touche la validité d'une confirmation la fait réexaminer ».
// Décision : un compteur `revisionFinanciere` (nom DISTINCT du `revision` du stockage, qui monte à chaque modification, libellé compris), posé par l'application
// dans le marqueur `paiementAnticipe` et RECOPIÉ dans la confirmation. Entier ≥ 1 ; ABSENT = 0 ; numéros différents → la confirmation tombe (raison
// « revision-modifiee »), y compris quand le numéro du fait a été perdu. Seules les modifications de la RÉALITÉ financière l'incrémentent (précision impérative du
// propriétaire, 16 décembre 2026) : cette règle de comptage est celle de l'APPLICATION ; le moteur ne fait que comparer et ne devine jamais.
// Tests écrits AVANT le code ; chiffres calculés à la main sur CP-13 (argent restant le 22 janvier : 1 770,02 € ; sans l'assurance : 1 865,02 €).

const ID_ASSURANCE = cleEcheance('assurance', dateDe('assurance'));

/** L'assurance (95,00 €, le 22 janvier) confirmée complètement, avec ces numéros : celui du FAIT (posé par l'application) et celui recopié dans la CONFIRMATION. */
const avecNumeros = (revisionDuFait: number | undefined, revisionDeLaConfirmation: number | undefined) =>
  marqueur(
    {
      faiteLe: LE_22,
      montant: E('95,00'),
      dateDuFait: LE_22,
      realite: REALITE.charge,
      ...(revisionDeLaConfirmation === undefined ? {} : { revisionFinanciere: revisionDeLaConfirmation }),
    },
    revisionDuFait,
  );

describe('D-C34 — la comparaison des numéros de révision (« absent = 0 ») : le tableau validé du 16 décembre 2026', () => {
  const lignes: { cas: string; fait: number | undefined; confirmation: number | undefined; valide: boolean }[] = [
    { cas: 'anciennes données (aucun numéro, ni sur le fait ni sur la confirmation)', fait: undefined, confirmation: undefined, valide: true },
    { cas: 'confirmation faite et fait jamais modifié depuis (3 et 3)', fait: 3, confirmation: 3, valide: true },
    { cas: 'fait modifié puis REMIS à l\'identique (5 et 3) : A-3 résolu', fait: 5, confirmation: 3, valide: false },
    { cas: 'ancienne confirmation, fait ensuite modifié par la nouvelle application (1 et aucun)', fait: 1, confirmation: undefined, valide: false },
    { cas: 'numéro du fait perdu (restauration partielle, fichier ancien) : aucun et 3', fait: undefined, confirmation: 3, valide: false },
    { cas: 'libellé corrigé : l\'application n\'incrémente pas (2 et 2)', fait: 2, confirmation: 2, valide: true },
  ];

  it.each(lignes)('$cas', ({ fait, confirmation, valide }) => {
    const t = troisVersement(LE_22, { marqueur: avecNumeros(fait, confirmation) });
    if (valide) {
      expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
      expect('faitsAConfirmer' in t).toBe(false);
    } else {
      expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02'), niveau: 'insuffisant' });
      expect(t.faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00'), raison: 'revision-modifiee' }]);
    }
  });

  it('un numéro seul sur la confirmation (le fait n\'en a pas) est une différence : la confirmation tombe (jamais deviné)', () => {
    const t = troisVersement(LE_22, { marqueur: avecNumeros(undefined, 1) });
    expect(t.faitsAConfirmer?.[0]?.raison).toBe('revision-modifiee');
  });
});

describe('A-3 — un fait modifié puis REMIS à ses valeurs initiales : sa confirmation ne redevient JAMAIS valide (une modification de réalité compte +1, une remise aussi)', () => {
  it.each(FAITS_TYPES.map((fx) => [fx.nom, fx] as const))('%s : confirmé au numéro 1, modifié (2) puis remis (3) : mêmes valeurs, mais la confirmation est caduque', (_nom, fx) => {
    const t = troisDuFait(fx, marqueur({ faiteLe: fx.date, montant: fx.montant, dateDuFait: fx.date, realite: fx.realite, revisionFinanciere: 1 }, 3));
    expect(t.argentRestant).toMatchObject({ etat: fx.sans.etat, valeur: fx.sans.valeur, niveau: 'insuffisant' });
    expect(t.faitsAConfirmer).toHaveLength(1);
    expect(t.faitsAConfirmer![0]).toMatchObject({ id: fx.id, nature: fx.nature, date: fx.date, montant: fx.montant, raison: 'revision-modifiee' });
  });

  it.each(FAITS_TYPES.map((fx) => [fx.nom, fx] as const))('%s : confirmé au numéro 3 et jamais modifié depuis (3 et 3) : la confirmation reste valide', (_nom, fx) => {
    const t = troisDuFait(fx, fx.confirmee(fx.date, 3));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: fx.exact });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('LIMITE ÉCRITE (D-C31 = A) : sans numéro ni sur le fait ni sur la confirmation, une modification remise à l\'identique ne se voit pas ; le moteur ne devine jamais', () => {
    const t = troisVersement(LE_22, { marqueur: avecNumeros(undefined, undefined) });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });
});

describe('D-C34 — l\'ordre des raisons (il n\'a d\'effet que sur le texte, jamais sur les chiffres)', () => {
  it('montant changé ET numéro différent : « modifié depuis la confirmation » (montant ou date d\'abord)', () => {
    const t = troisVersement(LE_22, { montant: E('90,00'), marqueur: avecNumeros(2, 1) });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ montant: E('90,00'), raison: 'modifie-depuis-la-confirmation' });
  });

  it('empreinte différente ET numéro différent : « realite-modifiee » (l\'empreinte avant le numéro)', () => {
    const t = troisVersement(LE_22, { rattacheA: 'credit', marqueur: avecNumeros(2, 1) });
    expect(t.faitsAConfirmer?.[0]?.raison).toBe('realite-modifiee');
  });

  it('numéro différent ET confirmation datée avant le jour du paiement : « revision-modifiee » (le numéro avant les contrôles de date)', () => {
    const t = troisVersement(LE_22, {
      marqueur: marqueur({ faiteLe: LE_21, montant: E('95,00'), dateDuFait: LE_22, realite: REALITE.charge, revisionFinanciere: 1 }, 2),
    });
    expect(t.faitsAConfirmer?.[0]?.raison).toBe('revision-modifiee');
  });

  it('une confirmation datée après le calcul avec le MÊME numéro garde sa raison « confirmation-apres-le-calcul »', () => {
    const t = troisVersement('2027-01-23', {
      marqueur: marqueur({ faiteLe: LE_24, montant: E('95,00'), dateDuFait: LE_22, realite: REALITE.charge, revisionFinanciere: 2 }, 2),
    });
    expect(t.faitsAConfirmer?.[0]?.raison).toBe('confirmation-apres-le-calcul');
  });

  it('sans confirmation, un numéro sur le fait ne change rien : « non-confirme »', () => {
    const t = troisVersement(LE_22, { marqueur: marqueur(null, 4) });
    expect(t.faitsAConfirmer?.[0]?.raison).toBe('non-confirme');
  });
});

describe('D-C34 — la forme du numéro et de l\'empreinte est vérifiée (jamais devinée, jamais réparée)', () => {
  const calculer = (paiementAnticipe: unknown) => () => troisVersement(LE_22, { marqueur: paiementAnticipe as never });

  it.each([0, -1, 1.5, '2', Number.NaN, null, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])('un numéro de fait %s est refusé avec une explication (« paiement anticipé »)', (valeur) => {
    expect(calculer({ revisionFinanciere: valeur, confirmation: null })).toThrow(/paiement anticipé/);
  });

  it('un numéro sur la CONFIRMATION doit être de la même forme : 0, négatif, décimal ou texte sont refusés', () => {
    for (const valeur of [0, -3, 2.5, '1', null, Number.NaN]) {
      const mauvais = { confirmation: { faiteLe: LE_22, montant: E('95,00'), dateDuFait: LE_22, revisionFinanciere: valeur } };
      expect(calculer(mauvais)).toThrow(/paiement anticipé/);
    }
  });

  it('les numéros 1, 2 et 99 sont acceptés', () => {
    for (const n of [1, 2, 99]) {
      expect(calculer(avecNumeros(n, n))).not.toThrow();
    }
  });

  it('une empreinte mal formée est refusée avec une explication (nature inconnue, sens inconnu, extrémités absentes ou mal formées, pas un objet)', () => {
    const mauvaises: unknown[] = [
      { nature: 'cadeau', sens: 'entree' },
      { nature: 'charge', sens: 'sortant' },
      { sens: 'sortie' },
      { nature: 'charge', sens: 'sortie', de: { genre: 'epargne' } },
      { nature: 'deplacement', sens: 'sortie' },
      { nature: 'deplacement', sens: 'sortie', de: { genre: 'budget' }, vers: { genre: 'epargne' } },
      { nature: 'deplacement', sens: 'sortie', de: { genre: 'banque' }, vers: { genre: 'epargne' } },
      'charge',
      null,
    ];
    for (const realite of mauvaises) {
      const mauvais = { confirmation: { faiteLe: LE_22, montant: E('95,00'), dateDuFait: LE_22, realite } };
      expect(calculer(mauvais), JSON.stringify(realite)).toThrow(/paiement anticipé/);
    }
  });

  it('toutes les formes valides d\'empreinte sont acceptées (toutes les natures, déplacement avec ses extrémités)', () => {
    for (const realite of [...Object.values(REALITE), DEPLACEMENT_BUDGET_VERS_EPARGNE('courses')]) {
      expect(calculer(complete(LE_22, E('95,00'), LE_22, realite))).not.toThrow();
    }
  });

  it('un marqueur mal formé est refusé même sur une dépense mise en corbeille (comme le reste du marqueur)', () => {
    const mauvaisNumero = { revisionFinanciere: 0, confirmation: null };
    expect(() =>
      troisAu(LE_22, { depenses: [...DEPENSES_CP13(), depense('resto', LE_22, E('40,00'), 'courses', { paiementAnticipe: mauvaisNumero as never, supprimee: true })] }),
    ).toThrow(/paiement anticipé/);
  });
});

describe('D-C34 — corbeille, annulation, restauration : le fait sort des calculs ou y revient avec son numéro et sa confirmation', () => {
  it('un déplacement annulé avec son numéro ne laisse aucune trace ; rétabli avec le MÊME numéro, sa confirmation est valide (la restauration ne compte pas)', () => {
    const confirme = marqueur(
      { faiteLe: LE_22, montant: E('40,00'), dateDuFait: LE_22, realite: DEPLACEMENT_BUDGET_VERS_EPARGNE('courses'), revisionFinanciere: 2 },
      2,
    );
    const monde = (supplement: { annule?: true }) => ({
      supplementB: { deplacements: [deplacement('mv1', LE_22, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: confirme, ...supplement })] },
    });
    const annule = troisAu(LE_22, monde({ annule: true }));
    expect(annule.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
    expect('faitsAConfirmer' in annule).toBe(false);
    const retabli = troisAu(LE_22, monde({}));
    expect(retabli.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 730,02') });
  });
});

describe('D-C32 / contrat avec l\'étape 3 — la liste `empreintesAConfirmer` donne, pour chaque fait à confirmer, ce que le geste de confirmation doit recopier', () => {
  it('SANS marqueur : aucune liste, aucun champ (anciennes données conservées)', () => {
    const t = troisVersement(LE_22, {});
    expect('empreintesAConfirmer' in t).toBe(false);
    expect(JSON.stringify(t)).not.toMatch(/empreinte|realite|revisionFinanciere/);
  });

  it('quand tout est confirmé : aucune liste', () => {
    const t = troisVersement(LE_22, { marqueur: avecNumeros(2, 2) });
    expect('empreintesAConfirmer' in t).toBe(false);
  });

  it('une assurance non confirmée, sans numéro : l\'empreinte « charge, sortie », sans numéro', () => {
    const t = troisVersement(LE_22, { marqueur: SANS_CONFIRMATION });
    expect(t.empreintesAConfirmer).toEqual([{ id: ID_ASSURANCE, realite: { nature: 'charge', sens: 'sortie' } }]);
  });

  it('un fait au numéro 4 non confirmé : l\'empreinte et le numéro 4 à recopier', () => {
    const t = troisVersement(LE_22, { marqueur: marqueur(null, 4) });
    expect(t.empreintesAConfirmer).toEqual([{ id: ID_ASSURANCE, realite: { nature: 'charge', sens: 'sortie' }, revisionFinanciere: 4 }]);
  });

  it('un déplacement : l\'empreinte porte le sens et les deux extrémités (genre ET identifiant du budget)', () => {
    const fx = FAITS_TYPES.find((x) => x.nature === 'deplacement')!;
    const t = troisDuFait(fx, SANS_CONFIRMATION);
    expect(t.empreintesAConfirmer).toEqual([{ id: 'mv1', realite: { nature: 'deplacement', sens: 'sortie', de: { genre: 'budget', budgetId: 'courses' }, vers: { genre: 'epargne' } } }]);
  });

  it('plusieurs faits : mêmes identifiants et MÊME ordre que `faitsAConfirmer` (date, puis identifiant)', () => {
    const t = troisAu(LE_22, {
      payes: ['salaire', 'loyer', 'credit', 'abonnement', 'edf', 'internet', 'telephone'],
      versementsEnPlus: [],
      supplementF: { rentreesOccasionnelles: [{ id: 'prime', dateReelle: LE_18, montant: E('100,00'), libelle: 'Prime', paiementAnticipe: marqueur(null, 2) }] },
      marques: {},
      depenses: [...DEPENSES_CP13(), depense('resto', '2027-01-20', E('40,00'), 'courses', { paiementAnticipe: SANS_CONFIRMATION })],
    });
    expect(t.faitsAConfirmer?.map((x) => x.id)).toEqual(['rentree:prime', 'resto']);
    expect(t.empreintesAConfirmer?.map((x) => x.id)).toEqual(['rentree:prime', 'resto']);
    expect(t.empreintesAConfirmer?.[0]).toEqual({ id: 'rentree:prime', realite: REALITE.rentree, revisionFinanciere: 2 });
  });

  it.each(FAITS_TYPES.map((fx) => [fx.nom, fx] as const))(
    '%s : le geste de confirmation recopie l\'empreinte et le numéro de la liste, le jour du fait : le fait est alors réalisé (contrat de l\'étape 3)',
    (_nom, fx) => {
      const avant = troisDuFait(fx, marqueur(null, 2));
      const entree = avant.faitsAConfirmer!.find((x) => x.id === fx.id)!;
      const empreinte = avant.empreintesAConfirmer!.find((x) => x.id === fx.id)!;
      expect(empreinte.revisionFinanciere).toBe(2);
      const geste = marqueur(
        { faiteLe: fx.date, montant: entree.montant, dateDuFait: entree.date, realite: empreinte.realite, ...(empreinte.revisionFinanciere === undefined ? {} : { revisionFinanciere: empreinte.revisionFinanciere }) },
        2,
      );
      const apres = troisDuFait(fx, geste);
      expect(apres.argentRestant).toMatchObject({ etat: 'exact', valeur: fx.exact });
      expect('faitsAConfirmer' in apres).toBe(false);
      expect('empreintesAConfirmer' in apres).toBe(false);
    },
  );
});
