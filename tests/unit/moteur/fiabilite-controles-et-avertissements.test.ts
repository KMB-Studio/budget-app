import { describe, expect, it } from 'vitest';
import type { FaitsBudgets, FaitsMoteur } from '../../../src/engine/index';
import { E, mensuelle, recu } from './aides';
import { remboursement } from './aides-remboursements';
import { avecRecus, calculerF, confirmer, depense, faitsJeuDeDepart, jeuSimple, mois, reglesAvec } from './aides-fiabilite';

// LOT 2C-2 — L'INVENTAIRE DES CONTRÔLES DE R19.8 (R-C16) ET LES AVERTISSEMENTS (groupe G8). Tests écrits AVANT le code.
// Inventaire de R-C16 pour ce lot (K3, K5, K6 : déjà couverts autrement ; A8 : à programmer ici ; K7 et A7 → lot 2C-4 ; K9 et A2 → lot 2C-3) :
//   K3  deux lignes pour la même échéance : un statut en double est REFUSÉ, un versement en double est IGNORÉ avec une anomalie (jamais compté deux fois) ;
//   K5  un montant « reçu » ou « payé » daté dans le futur : reste l'AVERTISSEMENT A5 (décision D-C27 = A, R19.8 annotée), jamais « à vérifier » ;
//   K6  un montant négatif : REFUSÉ à la saisie par le moteur (voir fiabilite-bornes.test.ts, condition d) ;
//   A5  étendu à une DÉPENSE datée après la date du calcul (nouvel avertissement, champ `fiabiliteDetaillee.avertissements`, aucun résultat existant ne change) ;
//   A8  « à jour » déclaré alors qu'aucune dépense n'est saisie dans la couverture : une seule fois, la confirmation est CONSERVÉE.
// Une période « à vérifier » est « insuffisante » : elle n'est jamais présentée comme fiable (R19.8).

const mi = '2027-01-15';

describe('G8 — un contrôle qui rend la période « à vérifier » la rend « insuffisante » dans la fiabilité (R19.8)', () => {
  const sansCategorie = faitsJeuDeDepart({ regles: reglesAvec([mensuelle('divers', 'charge', 'Charge sans catégorie', E('10,00'), 9)]) });
  const cas: { nom: string; code: string; f: FaitsMoteur; b: FaitsBudgets }[] = [
    {
      nom: 'K2 : les parts d\'une dépense ne font pas son total',
      code: 'K2',
      f: jeuSimple().f,
      b: { budgets: jeuSimple().b.budgets, depenses: [depense('ticket', '2027-01-10', E('10,00'), 'courses', { montant: E('12,00') })] },
    },
    {
      nom: 'K8 : un remboursement lié à deux dépenses',
      code: 'K8',
      f: jeuSimple().f,
      b: {
        budgets: jeuSimple().b.budgets,
        depenses: [depense('d1', '2027-01-05', E('30,00'), 'courses'), depense('d2', '2027-01-06', E('20,00'), 'courses')],
        remboursements: [remboursement('r1', '2027-01-20', E('10,00'), { depenseIds: ['d1', 'd2'] })],
      },
    },
    {
      nom: 'K14 : une dépense qui ressemble à une échéance libre (EDF 94,10 € le 14, échéance de 90,00 € le 12 sans versement)',
      code: 'K14',
      f: jeuSimple().f,
      b: { budgets: jeuSimple().b.budgets, depenses: [depense('edf-janv', '2027-01-14', E('94,10'), 'energie')] },
    },
    {
      nom: 'K18 : une charge sans catégorie alors qu\'une dépense avec catégorie est comptée',
      code: 'K18',
      f: sansCategorie,
      b: { budgets: jeuSimple().b.budgets, depenses: [depense('courses-1', '2027-01-08', E('50,00'), 'courses')] },
    },
  ];

  it.each(cas)('$nom → période « à vérifier », fiabilité « insuffisante », aucun montant ni borne', ({ code, f, b }) => {
    const p = mois(calculerF(f, b, {}, 1, { aujourdhui: mi, niveauCertain: true }), 1);
    expect(p.incoherences.map((k) => k.code)).toContain(code);
    expect(p.aVerifier).toBe(true);
    expect(p.fiabiliteDetaillee.conditionsCertain.aucuneIncoherence).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant' });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('a-verifier');
    expect(p.fiabiliteDetaillee.trois.termes.juste).toBeTypeOf('boolean');
    expect(p.fiabiliteDetaillee.trois.resteLibre.niveau).toBe('insuffisant');
  });

  it('une période « à vérifier » ne donne JAMAIS d\'argent restant « certain » ni de reste libre : null, pas zéro', () => {
    const { f, b } = cas[0]!;
    const p = mois(calculerF(f, { ...b, confirmations: [confirmer(1, mi, '2027-01-15T22:00:00Z')] }, {}, 1, { aujourdhui: mi, niveauCertain: true }), 1);
    expect(p.fiabiliteDetaillee.trois.argentRestant?.niveau).not.toBe('certain');
    expect(p.fiabiliteDetaillee.trois.resteLibre.valeur).toBeNull();
    expect(p.resteLibre).toBeNull();
  });
});

describe('G8 — K3, K5 et K6 : déjà couverts autrement, inventaire figé (R-C16, D-C27 = A)', () => {
  it('K3 : un versement présent DEUX FOIS n\'est compté qu\'une fois, avec une anomalie (jamais deux fois le même euro)', () => {
    const { f, b } = jeuSimple();
    const unVersement = recu('edf', '2027-01-12', '2027-01-12', E('90,00'));
    const avecUn = avecRecus(f, [unVersement]);
    const f2: FaitsMoteur = { ...avecUn, versements: [...(avecUn.versements ?? []), unVersement.versement] };
    const res = calculerF(f2, b, {}, 1, { aujourdhui: mi });
    expect(res.anomalies.map((a) => a.code)).toContain('versement-en-double');
    expect(mois(res, 1).lignes.find((l) => l.id === 'edf@2027-01-12')?.montantRecu).toBe(E('90,00'));
  });

  it('K3 : deux statuts pour la MÊME échéance sont refusés (le moteur ne devine pas lequel garder)', () => {
    const { f, b } = jeuSimple({ statuts: [{ cle: 'edf@2027-01-12', complete: true }, { cle: 'edf@2027-01-12', montant: E('91,00') }] });
    expect(() => calculerF(f, b, {}, 1, { aujourdhui: mi })).toThrow(/même échéance/);
  });

  it('K5 : un versement « reçu » daté du 20 janvier alors que le calcul est du 15 reste un AVERTISSEMENT (A5), jamais « à vérifier » ; le montant est conservé', () => {
    const { f, b } = jeuSimple();
    const f2 = avecRecus(f, [recu('edf', '2027-01-12', '2027-01-20', E('90,00'))]);
    const p = mois(calculerF(f2, b, {}, 1, { aujourdhui: mi }), 1);
    expect(p.avertissements.map((a) => a.code)).toContain('A5');
    expect(p.aVerifier).toBe(false);
    expect(p.lignes.find((l) => l.id === 'edf@2027-01-12')?.montantRecu).toBe(E('90,00'));
  });

  it('K6 : un montant négatif est refusé à la saisie (jamais un manque négatif, jamais « à vérifier »)', () => {
    const { b } = jeuSimple();
    const negatif = mensuelle('edf', 'charge', 'EDF', -E('90,00'), 12);
    expect(() => calculerF(faitsJeuDeDepart({ regles: reglesAvec([negatif]) }), b, {}, 1, { aujourdhui: mi })).toThrow(/négatif/);
  });
});

describe('G8 — A5 étendu à une DÉPENSE datée après la date du calcul (nouveau, ne change aucun résultat existant)', () => {
  const avecDepenseFuture = (date: string) => {
    const { f, b } = jeuSimple();
    return { f, b: { ...b, depenses: [depense('plein', date, E('30,00'), 'courses')] } };
  };

  it.each([false, true])('une dépense du 20 janvier, calcul du 15 (option niveauCertain = %s) → un avertissement A5 pour cette dépense, période jamais « à vérifier »', (niveauCertain) => {
    const { f, b } = avecDepenseFuture('2027-01-20');
    const p = mois(calculerF(f, b, {}, 1, { aujourdhui: mi, niveauCertain }), 1);
    const a5 = p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A5');
    expect(a5).toHaveLength(1);
    expect(a5[0]?.donnees).toMatchObject({ reference: 'plein', dateReelle: '2027-01-20', nature: 'depense' });
    expect(p.aVerifier).toBe(false);
  });

  it('une dépense du jour même (le 15) n\'est PAS future : aucun avertissement', () => {
    const { f, b } = avecDepenseFuture('2027-01-15');
    const p = mois(calculerF(f, b, {}, 1, { aujourdhui: mi }), 1);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A5')).toEqual([]);
  });

  it('SANS date de calcul, aucun avertissement de ce genre (rien à comparer, jamais inventé)', () => {
    const { f, b } = avecDepenseFuture('2027-01-20');
    const p = mois(calculerF(f, b, {}, 1, { aujourdhui: null }), 1);
    expect(p.fiabiliteDetaillee.avertissements).toEqual([]);
  });

  it('le reste libre ne dépend pas de la date du calcul (comportement du temps 2A conservé) : l\'avertissement ne change aucun montant', () => {
    const { f, b } = avecDepenseFuture('2027-01-20');
    const avec = mois(calculerF(f, b, {}, 1, { aujourdhui: mi }), 1);
    const sans = mois(calculerF(f, b, {}, 1, { aujourdhui: '2027-01-31' }), 1);
    expect(avec.resteLibre).toBe(sans.resteLibre);
    expect(sans.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A5')).toEqual([]);
  });

  it('chaque dépense future a SON avertissement (jamais un seul pour deux)', () => {
    const { f, b } = jeuSimple();
    const deux = { ...b, depenses: [depense('d20', '2027-01-20', E('10,00'), 'courses'), depense('d22', '2027-01-22', E('10,00'), 'courses')] };
    const p = mois(calculerF(f, deux, {}, 1, { aujourdhui: mi }), 1);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A5').map((a) => a.donnees['reference']).sort()).toEqual(['d20', 'd22']);
  });
});

describe('G8 — A8 : « à jour » déclaré alors qu\'aucune dépense n\'est saisie dans la couverture (S-211 d)', () => {
  it('aucune dépense dans la couverture → UN avertissement A8 (« est-ce bien le cas ? ») ; la confirmation est CONSERVÉE et reste « à jour »', () => {
    const { f, b } = jeuSimple();
    const p = mois(calculerF(f, { ...b, confirmations: [confirmer(1)] }, {}, 1, { aujourdhui: '2027-01-31' }), 1);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A8')).toHaveLength(1);
    expect(p.budgets.confirmeJusquau).toBe('2027-01-31');
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(true);
  });

  it('au moins une dépense dans la couverture → aucun A8', () => {
    const { f, b } = jeuSimple();
    const d = depense('courses-1', '2027-01-08', E('50,00'), 'courses', { modifieeLe: '2027-01-08T10:00:00Z' });
    const p = mois(calculerF(f, { ...b, depenses: [d], confirmations: [confirmer(1)] }, {}, 1, { aujourdhui: '2027-01-31' }), 1);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A8')).toEqual([]);
  });

  it('une dépense datée APRÈS la couverture ne compte pas : « jusqu\'au 10 » sans dépense avant le 10 → A8', () => {
    const { f, b } = jeuSimple();
    const apres = depense('plus-tard', '2027-01-12', E('20,00'), 'courses', { modifieeLe: '2027-01-12T10:00:00Z' });
    const p = mois(calculerF(f, { ...b, depenses: [apres], confirmations: [confirmer(1, '2027-01-10', '2027-01-10T22:00:00Z')] }, {}, 1, { aujourdhui: '2027-01-10' }), 1);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A8')).toHaveLength(1);
  });

  it('UNE SEULE FOIS par période, même avec deux confirmations successives sans dépense', () => {
    const { f, b } = jeuSimple();
    const deux = [confirmer(1, '2027-01-10', '2027-01-10T22:00:00Z', 'c1'), confirmer(1, '2027-01-31', '2027-01-31T22:00:00Z', 'c2')];
    const p = mois(calculerF(f, { ...b, confirmations: deux }, {}, 1, { aujourdhui: '2027-01-31' }), 1);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A8')).toHaveLength(1);
  });

  it('sans aucune confirmation : pas d\'A8 (le moteur n\'invente pas une déclaration que l\'utilisateur n\'a pas faite)', () => {
    const { f, b } = jeuSimple();
    const p = mois(calculerF(f, b, {}, 1, { aujourdhui: '2027-01-31' }), 1);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === 'A8')).toEqual([]);
  });

  it('A8 ne change aucun niveau ni aucun montant : c\'est une question posée, jamais un refus (l\'utilisateur reste libre)', () => {
    const { f, b } = jeuSimple();
    const avecA8 = mois(calculerF(f, { ...b, confirmations: [confirmer(1)] }, {}, 1, { aujourdhui: '2027-01-31', niveauCertain: true }), 1);
    expect(avecA8.resteLibre).toBe(E('322,32'));
    expect(avecA8.fiabiliteDetaillee.depensesAJour).toBe(true);
  });
});

describe('G8 — méta-test : aucun code de contrôle inattendu dans les résultats', () => {
  it('les seuls codes de R19.8 rencontrés dans les situations ci-dessus sont ceux de l\'inventaire (K7, K9, A2, A7 arrivent aux lots 2C-3 et 2C-4)', () => {
    const connus = new Set(['K1', 'K2', 'K4', 'K8', 'K10', 'K11', 'K12', 'K13', 'K14', 'K15', 'K16', 'K17', 'K18', 'A1', 'A3', 'A4', 'A5', 'A6', 'A8']);
    const vus = new Set<string>();
    const { f, b } = jeuSimple();
    const situations = [
      calculerF(f, { ...b, depenses: [depense('t', '2027-01-10', E('10,00'), 'courses', { montant: E('12,00') })] }, {}, 1, { aujourdhui: mi }),
      calculerF(f, { ...b, depenses: [depense('plein', '2027-01-20', E('30,00'), 'courses')], confirmations: [confirmer(1)] }, {}, 1, { aujourdhui: mi }),
      calculerF(f, { ...b, confirmations: [confirmer(1)] }, {}, 2, { aujourdhui: '2027-02-15' }),
    ];
    for (const resultat of situations) {
      for (const p of resultat.periodes) {
        p.incoherences.forEach((k) => vus.add(k.code));
        [...p.avertissements, ...p.fiabiliteDetaillee.avertissements].forEach((a) => vus.add(a.code));
      }
    }
    expect([...vus].filter((c) => !connus.has(c))).toEqual([]);
    expect(['K7', 'K9', 'A2', 'A7'].filter((c) => vus.has(c))).toEqual([]);
  });
});
