import { describe, expect, it } from 'vitest';
import { E, mensuelle } from './aides';
import { budgetsJeuDeDepart, calculerF, confirmer, depense, faitsJeuDeDepart, jeuConfirme, mois, reglesAvec } from './aides-fiabilite';

// LOT 2C-2 — « DÉPENSES À JOUR » À LA DATE DU CALCUL (groupe G6, règle R11.10 et précision T4, scénario S-211 j, k, l). Tests écrits AVANT le code.
// Une confirmation « j'ai noté toutes mes dépenses jusqu'au [date] » vaut POUR CETTE DATE, jamais pour les dépenses futures. À la date du calcul :
//   « à jour »  = la confirmation couvre toute la période terminée, OU toutes les dépenses jusqu'au jour du calcul pour la période en cours, et aucune
//                 dépense datée dans la couverture n'a été ajoutée, modifiée ou supprimée depuis ;
//   « à jour jusqu'au [date] » et « non confirmées » comptent TOUS DEUX comme non à jour pour « certain » et pour « au moins » ;
//   une période qui n'a pas commencé : condition SANS OBJET (considérée remplie) ; le moteur ne confirme JAMAIS à la place de l'utilisateur.
// Le calcul est fait avec un revenu inconnu (un « au moins » possible) pour que la condition (e) de R19.5 se voie dans le résultat.

const secondRevenu = mensuelle('second', 'revenu', 'Second revenu', E('350,00'), 15, { montantInconnu: true });
const faitsAvecSecond = () => faitsJeuDeDepart({ regles: reglesAvec([secondRevenu]) });
const budgets = () => budgetsJeuDeDepart();

describe('G6 — S-211 (j) : la période de mars est EN COURS, confirmation « jusqu\'au 20 mars »', () => {
  const confirmation = confirmer(3, '2027-03-20', '2027-03-20T20:00:00Z');

  it('le 20 mars : « à jour » → une borne « au moins 322,32 € » est justifiée', () => {
    const p = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), confirmations: [confirmation] }, {}, 3, { aujourdhui: '2027-03-20' }), 3);
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(true);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: E('322,32') });
  });

  it('le 22 mars : « dépenses confirmées jusqu\'au 20 mars » (le 21 et le 22 ne sont pas couverts) → plus « à jour », donc calcul partiel et jamais « certain »', () => {
    const p = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), confirmations: [confirmation] }, {}, 3, { aujourdhui: '2027-03-22' }), 3);
    expect(p.budgets.confirmeJusquau).toBe('2027-03-20');
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'partiel', valeur: null });
    expect(p.fiabiliteDetaillee.propre.raisons).toContain('depenses-non-a-jour');
  });

  it('une dépense DATÉE du 25 mars et saisie le 25 n\'enlève rien et ne prolonge rien : la confirmation reste « jusqu\'au 20 mars », le 25 n\'est pas « à jour »', () => {
    const d = depense('plein', '2027-03-25', E('40,00'), 'carburant', { modifieeLe: '2027-03-25T09:00:00Z' });
    const p = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), depenses: [d], confirmations: [confirmation] }, {}, 3, { aujourdhui: '2027-03-25' }), 3);
    expect(p.budgets.confirmeJusquau).toBe('2027-03-20');
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(false);
  });

  it('une dépense DATÉE du 18 mars et saisie le 26 RETIRE la confirmation : « non confirmées »', () => {
    const d = depense('oubli', '2027-03-18', E('12,00'), 'courses', { modifieeLe: '2027-03-26T09:00:00Z' });
    const p = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), depenses: [d], confirmations: [confirmation] }, {}, 3, { aujourdhui: '2027-03-26' }), 3);
    expect(p.budgets.confirmeJusquau).toBeNull();
    expect(p.budgets.etatDepenses).toBe('non-confirmees');
    expect(p.fiabiliteDetaillee.depensesAJour).toBe(false);
  });

  it('sans date de calcul (le moteur n\'a pas d\'horloge) : une couverture PARTIELLE n\'est jamais « à jour » ; la couverture COMPLÈTE de la période l\'est toujours', () => {
    const partielle = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), confirmations: [confirmation] }, {}, 3, { aujourdhui: null }), 3);
    expect(partielle.fiabiliteDetaillee.depensesAJour).toBe(false);
    const complete = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), confirmations: [confirmer(3)] }, {}, 3, { aujourdhui: null }), 3);
    expect(complete.fiabiliteDetaillee.depensesAJour).toBe(true);
  });
});

describe('G6 — S-211 (k) : période TERMINÉE, confirmée le 5 avril « jusqu\'au 31 mars »', () => {
  const marsConfirme = confirmer(3, '2027-03-31', '2027-04-05T08:00:00Z');

  it('mars est « à jour » (couverture complète) ; les dépenses d\'AVRIL ne le changent pas', () => {
    const avril = depense('avril', '2027-04-08', E('30,00'), 'courses', { modifieeLe: '2027-04-08T09:00:00Z' });
    const res = calculerF(faitsAvecSecond(), { budgets: budgets(), depenses: [avril], confirmations: [marsConfirme] }, {}, 4, { aujourdhui: '2027-04-10' });
    expect(mois(res, 3).fiabiliteDetaillee.depensesAJour).toBe(true);
    expect(mois(res, 4).fiabiliteDetaillee.depensesAJour).toBe(false);
  });

  it('une dépense de mars saisie APRÈS le geste fait tomber la confirmation de mars (R11.10), pas celle d\'une autre période', () => {
    const marsTardive = depense('tardive', '2027-03-12', E('9,00'), 'courses', { modifieeLe: '2027-04-09T09:00:00Z' });
    const res = calculerF(faitsAvecSecond(), { budgets: budgets(), depenses: [marsTardive], confirmations: [marsConfirme, confirmer(2)] }, {}, 4, { aujourdhui: '2027-04-10' });
    expect(mois(res, 3).fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(mois(res, 2).fiabiliteDetaillee.depensesAJour).toBe(true);
  });
});

describe('G6 — S-211 (l) : confirmation du 25 mars (couverture jusqu\'au 25), la période se termine', () => {
  const du25 = confirmer(3, '2027-03-25', '2027-03-25T21:00:00Z');

  it('au 1er avril, mars n\'est PAS « à jour » (du 26 au 31 non couverts) tant qu\'un nouveau geste « jusqu\'au 31 mars » n\'est pas fait', () => {
    const avant = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), confirmations: [du25] }, {}, 4, { aujourdhui: '2027-04-01' }), 3);
    expect(avant.fiabiliteDetaillee.depensesAJour).toBe(false);
    const apres = mois(calculerF(faitsAvecSecond(), { budgets: budgets(), confirmations: [du25, confirmer(3, '2027-03-31', '2027-04-01T09:00:00Z', 'conf-3-31')] }, {}, 4, { aujourdhui: '2027-04-01' }), 3);
    expect(apres.fiabiliteDetaillee.depensesAJour).toBe(true);
  });

  it('« à jour jusqu\'au 25 » et « non confirmées » comptent PAREIL : ni l\'une ni l\'autre ne donne « certain » (option activée)', () => {
    const { f, b } = jeuConfirme([3], []);
    const jusquauDu25 = mois(calculerF(f, { ...b, confirmations: [du25] }, {}, 3, { aujourdhui: '2027-03-31', niveauCertain: true }), 3);
    const aucune = mois(calculerF(f, b, {}, 3, { aujourdhui: '2027-03-31', niveauCertain: true }), 3);
    expect(jusquauDu25.fiabiliteDetaillee.propre.niveau).toBe('probable');
    expect(aucune.fiabiliteDetaillee.propre.niveau).toBe('probable');
  });
});

describe('G6 — période qui n\'a pas commencé, absence de confirmation, chaîne de périodes', () => {
  it('une période qui n\'a pas commencé : la condition « à jour » est SANS OBJET (remplie), sans aucune confirmation', () => {
    const res = calculerF(faitsAvecSecond(), { budgets: budgets() }, {}, 3, { aujourdhui: '2027-02-10' });
    expect(mois(res, 3).fiabiliteDetaillee.depensesAJour).toBe(true);
    expect(mois(res, 3).fiabiliteDetaillee.propre).toMatchObject({ etat: 'au-moins', valeur: E('322,32') });
  });

  it('la période EN COURS sans confirmation n\'est pas « à jour » : le moteur ne confirme jamais à la place de l\'utilisateur, même sans aucune dépense saisie', () => {
    const res = calculerF(faitsAvecSecond(), { budgets: budgets() }, {}, 2, { aujourdhui: '2027-02-10' });
    expect(res.periodes.some((p) => (p.budgets.depenses ?? []).length > 0)).toBe(false);
    expect(mois(res, 2).fiabiliteDetaillee.depensesAJour).toBe(false);
  });

  it('une période TERMINÉE sans confirmation n\'est pas « à jour » non plus (absence de saisie ≠ absence de dépense)', () => {
    const res = calculerF(faitsAvecSecond(), { budgets: budgets() }, {}, 2, { aujourdhui: '2027-03-05' });
    expect(mois(res, 1).fiabiliteDetaillee.depensesAJour).toBe(false);
    expect(mois(res, 2).fiabiliteDetaillee.depensesAJour).toBe(false);
  });

  it('chaque période a SON état : janvier confirmé jusqu\'au 31, février non', () => {
    const res = calculerF(faitsAvecSecond(), { budgets: budgets(), confirmations: [confirmer(1)] }, {}, 2, { aujourdhui: '2027-02-28' });
    expect([1, 2].map((n) => mois(res, n).fiabiliteDetaillee.depensesAJour)).toEqual([true, false]);
  });

  it('l\'état est lu À LA DATE DU CALCUL : le même fichier de faits donne « à jour » le 20 mars et « pas à jour » le 22 (jamais stocké)', () => {
    const b = { budgets: budgets(), confirmations: [confirmer(3, '2027-03-20', '2027-03-20T20:00:00Z')] };
    const le20 = mois(calculerF(faitsAvecSecond(), b, {}, 3, { aujourdhui: '2027-03-20' }), 3).fiabiliteDetaillee.depensesAJour;
    const le22 = mois(calculerF(faitsAvecSecond(), b, {}, 3, { aujourdhui: '2027-03-22' }), 3).fiabiliteDetaillee.depensesAJour;
    expect([le20, le22]).toEqual([true, false]);
  });
});
