import { describe, expect, it } from 'vitest';
import { cleEcheance, type Depense, type FaitsBudgets, type PaiementAnticipe } from '../../../src/engine/index';
import { rembourse } from './aides-remboursements';
import { bud, deplacement, EPARGNE, RESTE_LIBRE } from './aides-deplacements';
import { ventilee } from './aides-budgets';
import { E, recu } from './aides';
import { calculerF, FIN, jeuConfirme, MOIS } from './aides-fiabilite';
import {
  calculerAu,
  confirmation,
  DEPENSES_A_JOUR_AU_22,
  depense,
  LE_20,
  LE_21,
  LE_22,
  LE_23,
  LE_24,
  monde,
  type OptionsMonde,
  PAYES_AU_22,
  SANS_CONFIRMATION,
  sansFiabilite,
  troisAu,
  dateDe,
  JEU_CP13,
  mois,
} from './aides-anticipes';

// CORRECTION D-C29 — « UNE OPÉRATION DÉCLARÉE PAYÉE PAR ANTICIPATION DOIT ÊTRE CONFIRMÉE EFFECTIVEMENT AVANT D'ÊTRE CONSIDÉRÉE COMME RÉALISÉE ; LE PASSAGE
// DE SA DATE NE SUFFIT PAS » (propriétaire, 15 décembre 2026, précisée le 16 décembre 2026). Tests écrits AVANT le code (méthode obligatoire), chiffres
// calculés à la main sur CP-13 (`docs/temps-2c-scenarios.md`) : un mois de janvier 2027, salaire 3 500,00 €, charges 2 067,68 €, épargne prévue 200,00 €,
// budgets 910,00 €, dépenses de janvier 50,00 € (courses) et 25,00 € (hors budget).
//
// Règles de la correction (précisions validées) :
//  - un fait marqué « payé par anticipation » dont la date est arrivée reste « À CONFIRMER » tant qu'aucune confirmation EFFECTIVE n'existe : il n'est pas compté
//    dans l'argent restant à ce jour (jamais un paiement futur considéré comme déjà réalisé) ;
//  - une confirmation le jour du paiement est autorisée, JAMAIS avant ; une confirmation datée après la date du calcul n'est pas encore effective ;
//  - toute modification qui touche la validité d'une confirmation (montant, date) la fait RÉEXAMINER : elle tombe ;
//  - l'argent restant devient une BORNE (jamais un montant ni « disponible ») : « au plus » pour une sortie, « au moins » pour une entrée ; sens opposés → calcul partiel ;
//  - rien d'autre ne change : reste libre, reste prévisionnel, report, déficit ; la chaîne des trois montants se referme toujours au centime ;
//  - SANS marqueur : résultat strictement identique à celui d'avant la correction (anciennes données conservées).
// Ordre de calcul des trois montants : argent restant + revenus à venir − charges à venir − épargne à venir + déjà saisi daté plus tard + déjà saisi à confirmer = reste prévisionnel.

const LE_18 = '2027-01-18';
const LE_19 = '2027-01-19';
const ID_ASSURANCE = cleEcheance('assurance', dateDe('assurance'));
const SANS_ASSURANCE = PAYES_AU_22.filter((id) => id !== 'assurance');
const MARQUE_ASSURANCE = (m: PaiementAnticipe) => ({ assurance: m });

const AVEC_DEPENSES_A_JOUR: Partial<FaitsBudgets> = DEPENSES_A_JOUR_AU_22;

describe('D-C29 — le témoin : SANS marqueur, rien ne change (CP-13 au 22 janvier, tout payé le jour dit)', () => {
  it('argent restant 1 770,02 € → reste prévisionnel 1 157,32 € → reste libre 297,32 € ; aucun terme ni champ nouveau', () => {
    const t = troisAu(LE_22);
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02'), niveau: 'probable', sens: 'aucun' });
    expect(t.restePrevisionnel.valeur).toBe(E('1 157,32'));
    expect(t.resteLibre.valeur).toBe(E('297,32'));
    expect(t.termes).toEqual({
      revenusAVenir: 0,
      chargesAVenir: E('412,70'),
      epargneAVenir: E('200,00'),
      dejaSaisiDatePlusTard: 0,
      budgetsRestants: E('860,00'),
      juste: true,
    });
    expect(JSON.stringify(t)).not.toMatch(/aConfirmer|AConfirmer|A9|anticip/);
  });

  it('aucune clé « faitsAConfirmer », aucun terme « dejaSaisiAConfirmer », aucun avertissement A9', () => {
    const p = mois(calculerAu(LE_22), 1);
    expect('faitsAConfirmer' in p.fiabiliteDetaillee.trois).toBe(false);
    expect('dejaSaisiAConfirmer' in p.fiabiliteDetaillee.trois.termes).toBe(false);
    expect(p.fiabiliteDetaillee.avertissements.filter((a) => a.code === ('A9' as string))).toEqual([]);
  });
});

describe('D-C29 — une charge déclarée payée par anticipation, sans confirmation : « à confirmer », jamais « déjà payée »', () => {
  const t = () => troisAu(LE_22, { marques: MARQUE_ASSURANCE(SANS_CONFIRMATION) });

  it('l\'argent restant devient une BORNE « au plus » 1 865,02 € : les 95,00 € ne sont pas comptés tant que le paiement n\'est pas confirmé', () => {
    expect(t().argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02'), niveau: 'insuffisant', sens: 'bas', deficitCertain: false, raisons: [] });
  });

  it('le fait est LISTÉ à part (« à confirmer », avec sa raison), jamais parmi les faits datés plus tard', () => {
    expect(t().faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00'), raison: 'non-confirme' }]);
    expect(t().faitsDatesPlusTard).toEqual([]);
  });

  it('la chaîne se referme au centime : 1 865,02 − 412,70 − 200,00 − 95,00 = 1 157,32 (terme « déjà saisi à confirmer » −95,00 €)', () => {
    const { termes, argentRestant, restePrevisionnel } = t();
    expect(termes).toEqual({
      revenusAVenir: 0,
      chargesAVenir: E('412,70'),
      epargneAVenir: E('200,00'),
      dejaSaisiDatePlusTard: 0,
      dejaSaisiAConfirmer: -E('95,00'),
      budgetsRestants: E('860,00'),
      juste: true,
    });
    expect(argentRestant!.valeur! - termes.chargesAVenir - termes.epargneAVenir + termes.dejaSaisiDatePlusTard + termes.dejaSaisiAConfirmer!).toBe(E('1 157,32'));
    expect(restePrevisionnel.valeur).toBe(E('1 157,32'));
  });

  it('le reste libre, le reste prévisionnel et le report ne changent pas d\'un centime (comportement du temps 2A conservé)', () => {
    const avec = calculerAu(LE_22, { marques: MARQUE_ASSURANCE(SANS_CONFIRMATION) });
    const sans = calculerAu(LE_22);
    expect(sansFiabilite(avec)).toEqual(sansFiabilite(sans));
    const p = mois(avec, 1);
    expect(p.fiabiliteDetaillee.trois.resteLibre.valeur).toBe(E('297,32'));
    expect(p.fiabiliteDetaillee.propre).toEqual(mois(sans, 1).fiabiliteDetaillee.propre);
    expect(p.fiabiliteDetaillee.total).toEqual(mois(sans, 1).fiabiliteDetaillee.total);
  });

  it('une condition de « certain » tombe : « tous les montants confirmés » (vraie quand tout est payé, ici le 31 janvier) devient fausse', () => {
    const tous = JEU_CP13.map((e) => e.id);
    expect(mois(calculerAu('2027-01-31', { payes: tous }), 1).fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(true);
    expect(mois(calculerAu('2027-01-31', { payes: tous, marques: MARQUE_ASSURANCE(SANS_CONFIRMATION) }), 1).fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
  });

  it('UN avertissement A9 par fait à confirmer : une question, jamais un refus ; aucun mot interdit (« disponible », « en banque »)', () => {
    const a9 = mois(calculerAu(LE_22, { marques: MARQUE_ASSURANCE(SANS_CONFIRMATION) }), 1).fiabiliteDetaillee.avertissements.filter((a) => a.code === ('A9' as string));
    expect(a9).toHaveLength(1);
    expect(a9[0]).toMatchObject({
      periode: MOIS(1),
      donnees: { reference: ID_ASSURANCE, dateReelle: LE_22, nature: 'charge', raison: 'non-confirme' },
    });
    expect(a9[0]!.message).toMatch(/confirm/i);
    expect(a9[0]!.message).not.toMatch(/disponible|en banque|solde/i);
  });

  it('« J\'ai noté toutes mes dépenses » (dépenses à jour) ne confirme JAMAIS un paiement anticipé : le résultat est le même', () => {
    const avec = troisAu(LE_22, { marques: MARQUE_ASSURANCE(SANS_CONFIRMATION), supplementB: AVEC_DEPENSES_A_JOUR });
    expect(avec.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02'), niveau: 'insuffisant' });
    expect(avec.faitsAConfirmer).toHaveLength(1);
  });

  it('même avec l\'option « certain » et des dépenses à jour, l\'argent restant n\'est jamais « certain » tant que le paiement n\'est pas confirmé', () => {
    const t2 = troisAu(LE_22, { marques: MARQUE_ASSURANCE(SANS_CONFIRMATION), supplementB: AVEC_DEPENSES_A_JOUR }, { niveauCertain: true });
    expect(t2.argentRestant?.niveau).toBe('insuffisant');
  });
});

describe('D-C29 — la confirmation : le jour du paiement oui, JAMAIS avant ; pas avant la date du calcul de son effet', () => {
  const temoin = (a: string) => mois(calculerAu(a), 1).fiabiliteDetaillee;

  it('confirmée LE JOUR du paiement (22 janvier) : le fait est réalisé, le résultat est EXACTEMENT celui du témoin (argent restant 1 770,02 €)', () => {
    const avec = mois(calculerAu(LE_22, { marques: MARQUE_ASSURANCE(confirmation(LE_22, E('95,00'), LE_22)) }), 1).fiabiliteDetaillee;
    expect(avec).toEqual(temoin(LE_22));
    expect(avec.trois.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
  });

  it('confirmée le lendemain (23 janvier), calcul le 24 janvier : réalisé, identique au témoin', () => {
    const avec = mois(calculerAu(LE_24, { marques: MARQUE_ASSURANCE(confirmation(LE_23, E('95,00'), LE_22)) }), 1).fiabiliteDetaillee;
    expect(avec).toEqual(temoin(LE_24));
  });

  it.each([LE_22, LE_23, LE_24])('confirmée AVANT la date (21 janvier pour un paiement du 22) : la confirmation n\'est pas effective, le fait reste « à confirmer » (calcul le %s)', (aujourdhui) => {
    const t = troisAu(aujourdhui, { marques: MARQUE_ASSURANCE(confirmation(LE_21, E('95,00'), LE_22)) });
    expect(t.faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00'), raison: 'confirmation-avant-la-date' }]);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
  });

  it('confirmation datée du 23 janvier, calcul le 22 : PAS ENCORE effective (« confirmation après le calcul ») ; au calcul du 23, elle l\'est', () => {
    const marque = MARQUE_ASSURANCE(confirmation(LE_23, E('95,00'), LE_22));
    const avant = troisAu(LE_22, { marques: marque });
    expect(avant.faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00'), raison: 'confirmation-apres-le-calcul' }]);
    expect(avant.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
    const apres = troisAu(LE_23, { marques: marque });
    expect('faitsAConfirmer' in apres).toBe(false);
    expect(apres.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
  });

  it('avant sa date, un fait marqué est « PRÉVU » (daté plus tard), jamais « à confirmer » ; la date arrivée, il devient « à confirmer » ; la confirmation le rend réalisé', () => {
    const marques = MARQUE_ASSURANCE(SANS_CONFIRMATION);
    // Le 20 janvier : prévu (D-C29 = A) ; argent restant exact (1 925,00 − 39,99 − 19,99 = 1 865,02 €), terme « déjà saisi plus tard » −95,00 €.
    const le20 = troisAu(LE_20, { marques });
    expect(le20.faitsDatesPlusTard).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00') }]);
    expect('faitsAConfirmer' in le20).toBe(false);
    expect(le20.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 865,02') });
    expect(le20.termes.dejaSaisiDatePlusTard).toBe(-E('95,00'));
    expect(le20.argentRestant!.valeur! - le20.termes.chargesAVenir - le20.termes.epargneAVenir + le20.termes.dejaSaisiDatePlusTard).toBe(le20.restePrevisionnel.valeur);
    // Le 22, le 23, le 24 : à confirmer (le passage de la date ne suffit pas).
    for (const jour of [LE_22, LE_23, LE_24]) {
      const t = troisAu(jour, { marques });
      expect(t.faitsAConfirmer?.map((x) => x.raison)).toEqual(['non-confirme']);
      expect(t.faitsDatesPlusTard).toEqual([]);
      expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
    }
  });

  it('un marqueur sans effet avant la date : le 15, le 20 et le 21 janvier, le résultat est EXACTEMENT celui du témoin, quel que soit l\'état de la confirmation', () => {
    for (const jour of ['2027-01-15', LE_20, LE_21]) {
      for (const marque of [SANS_CONFIRMATION, confirmation(LE_19, E('95,00'), LE_22), confirmation(LE_23, E('95,00'), LE_22)]) {
        expect(mois(calculerAu(jour, { marques: MARQUE_ASSURANCE(marque) }), 1).fiabiliteDetaillee).toEqual(temoin(jour));
      }
    }
  });

  it('plusieurs mois plus tard, le passage du temps ne confirme toujours rien : le fait de janvier reste « à confirmer » au 15 février', () => {
    const { f, b } = monde({ marques: MARQUE_ASSURANCE(SANS_CONFIRMATION) });
    const p = mois(calculerF(f, b, {}, 2, { aujourdhui: '2027-02-15' }), 1);
    expect(p.fiabiliteDetaillee.trois.faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00'), raison: 'non-confirme' }]);
    expect(p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
  });
});

describe('D-C29 — toute modification qui touche la validité d\'une confirmation la fait RÉEXAMINER (elle tombe)', () => {
  it('la DATE du paiement est corrigée (22 → 23 janvier) après la confirmation : « modifié depuis la confirmation », le fait redevient à confirmer', () => {
    const t = troisAu(LE_24, {
      marques: MARQUE_ASSURANCE(confirmation(LE_22, E('95,00'), LE_22)),
      reels: { assurance: { date: LE_23 } },
    });
    expect(t.faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_23, montant: E('95,00'), raison: 'modifie-depuis-la-confirmation' }]);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
  });

  it('la confirmation redevient effective si l\'utilisateur confirme de nouveau (nouvel instantané : date 23, faite le 23)', () => {
    const t = troisAu(LE_24, {
      marques: MARQUE_ASSURANCE(confirmation(LE_23, E('95,00'), LE_23)),
      reels: { assurance: { date: LE_23 } },
    });
    expect('faitsAConfirmer' in t).toBe(false);
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
  });

  it('le MONTANT d\'une dépense est corrigé (30,00 → 32,00 €) après la confirmation : « modifié depuis la confirmation » ; chaîne et reste libre exacts', () => {
    const resto = depense('resto', LE_20, E('32,00'), 'cadeaux', { paiementAnticipe: confirmation(LE_20, E('30,00'), LE_20) });
    const t = troisAu(LE_22, { depenses: [...monde().b.depenses!, resto] });
    expect(t.faitsAConfirmer).toEqual([{ id: 'resto', nature: 'depense', date: LE_20, montant: E('32,00'), raison: 'modifie-depuis-la-confirmation' }]);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 770,02') });
    // Hors budget : le reste libre baisse de 32,00 € (297,32 − 32,00) ; le reste prévisionnel de même (1 157,32 − 32,00).
    expect(t.resteLibre.valeur).toBe(E('265,32'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 125,32'));
    expect(t.termes.dejaSaisiAConfirmer).toBe(-E('32,00'));
    expect(t.argentRestant!.valeur! - t.termes.chargesAVenir - t.termes.epargneAVenir + t.termes.dejaSaisiAConfirmer!).toBe(E('1 125,32'));
  });

  it('la modification est examinée AVANT les dates : une date corrigée à une date postérieure à la confirmation dit « modifié », pas « confirmation avant la date »', () => {
    const t = troisAu(LE_24, {
      marques: MARQUE_ASSURANCE(confirmation(LE_22, E('95,00'), LE_22)),
      reels: { assurance: { date: LE_23 } },
    });
    expect(t.faitsAConfirmer![0]!.raison).toBe('modifie-depuis-la-confirmation');
  });
});

describe('D-C29 — une dépense déclarée payée par anticipation (resto de 30,00 € le 20 janvier, hors budget)', () => {
  const resto = (paiementAnticipe: PaiementAnticipe, supplement: Partial<Depense> = {}): Depense =>
    depense('resto', LE_20, E('30,00'), 'cadeaux', { paiementAnticipe, ...supplement });
  const avec = (marque: PaiementAnticipe, jour = LE_22, supplement: Partial<Depense> = {}, extra: Partial<FaitsBudgets> = {}) =>
    troisAu(jour, { depenses: [...monde().b.depenses!, resto(marque, supplement)], supplementB: extra });

  it('sans confirmation : « au plus » 1 770,02 € ; reste libre 267,32 € ; reste prévisionnel 1 127,32 € ; chaîne 1 770,02 − 412,70 − 200,00 − 30,00 = 1 127,32 €', () => {
    const t = avec(SANS_CONFIRMATION);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 770,02'), niveau: 'insuffisant', sens: 'bas' });
    expect(t.faitsAConfirmer).toEqual([{ id: 'resto', nature: 'depense', date: LE_20, montant: E('30,00'), raison: 'non-confirme' }]);
    expect(t.termes.dejaSaisiAConfirmer).toBe(-E('30,00'));
    expect(t.resteLibre.valeur).toBe(E('267,32'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 127,32'));
    expect(t.termes.juste).toBe(true);
    expect(t.argentRestant!.valeur! - t.termes.chargesAVenir - t.termes.epargneAVenir + t.termes.dejaSaisiAConfirmer!).toBe(E('1 127,32'));
  });

  it('confirmée le jour de la dépense (20 janvier) : réalisée, argent restant EXACT 1 740,02 € ; chaîne 1 740,02 − 412,70 − 200,00 = 1 127,32 €', () => {
    const t = avec(confirmation(LE_20, E('30,00'), LE_20));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 740,02') });
    expect('faitsAConfirmer' in t).toBe(false);
    expect(t.argentRestant!.valeur! - t.termes.chargesAVenir - t.termes.epargneAVenir).toBe(E('1 127,32'));
  });

  it('confirmée le 19 janvier, avant la dépense du 20 : pas effective', () => {
    expect(avec(confirmation(LE_19, E('30,00'), LE_20)).faitsAConfirmer?.[0]?.raison).toBe('confirmation-avant-la-date');
  });

  it('la DATE de la dépense est corrigée (20 → 21 janvier) après la confirmation : « modifié depuis la confirmation »', () => {
    const t = troisAu(LE_22, { depenses: [...monde().b.depenses!, depense('resto', LE_21, E('30,00'), 'cadeaux', { paiementAnticipe: confirmation(LE_20, E('30,00'), LE_20) })] });
    expect(t.faitsAConfirmer).toEqual([{ id: 'resto', nature: 'depense', date: LE_21, montant: E('30,00'), raison: 'modifie-depuis-la-confirmation' }]);
  });

  it('datée APRÈS le calcul (24 janvier, calcul le 22) : « prévue », jamais « à confirmer » (l\'avertissement A5 du temps 2A reste)', () => {
    const t = troisAu(LE_22, { depenses: [...monde().b.depenses!, depense('resto', LE_24, E('30,00'), 'cadeaux', { paiementAnticipe: SANS_CONFIRMATION })] });
    expect('faitsAConfirmer' in t).toBe(false);
    expect(t.faitsDatesPlusTard).toEqual([{ id: 'resto', nature: 'depense', date: LE_24, montant: E('30,00') }]);
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
  });

  it('une dépense VENTILÉE en deux parts (20,00 + 10,00 €) : chaque part est « à confirmer » ; la confirmation porte sur le TOTAL (30,00 €)', () => {
    const parts = [
      { categorie: 'cadeaux', montant: E('20,00') },
      { categorie: 'divers', montant: E('10,00') },
    ];
    const non = troisAu(LE_22, { depenses: [...monde().b.depenses!, ventilee('resto', LE_20, parts, { paiementAnticipe: SANS_CONFIRMATION })] });
    expect(non.faitsAConfirmer).toEqual([
      { id: 'resto#1', nature: 'depense', date: LE_20, montant: E('20,00'), raison: 'non-confirme' },
      { id: 'resto#2', nature: 'depense', date: LE_20, montant: E('10,00'), raison: 'non-confirme' },
    ]);
    expect(non.termes.dejaSaisiAConfirmer).toBe(-E('30,00'));
    const oui = troisAu(LE_22, { depenses: [...monde().b.depenses!, ventilee('resto', LE_20, parts, { paiementAnticipe: confirmation(LE_20, E('30,00'), LE_20) })] });
    expect('faitsAConfirmer' in oui).toBe(false);
    expect(oui.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 740,02') });
    const partielle = troisAu(LE_22, { depenses: [...monde().b.depenses!, ventilee('resto', LE_20, parts, { paiementAnticipe: confirmation(LE_20, E('20,00'), LE_20) })] });
    expect(partielle.faitsAConfirmer?.map((x) => x.raison)).toEqual(['modifie-depuis-la-confirmation', 'modifie-depuis-la-confirmation']);
  });

  it('une dépense SUPPRIMÉE (corbeille) n\'est jamais comptée : son marqueur n\'a aucun effet', () => {
    const t = avec(SANS_CONFIRMATION, LE_22, { supprimee: true });
    expect('faitsAConfirmer' in t).toBe(false);
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
  });

  it('une dépense qui PAIE une charge (l\'assurance du 22) et qui est déclarée payée par anticipation : le paiement de la charge est « à confirmer » comme un versement', () => {
    const paie = depense('paie-assurance', LE_22, E('95,00'), 'assurance', {
      parts: [{ categorie: 'assurance', montant: E('95,00'), echeanceCle: ID_ASSURANCE }],
      paiementAnticipe: SANS_CONFIRMATION,
    });
    const t = troisAu(LE_22, { payes: SANS_ASSURANCE, depenses: [...monde().b.depenses!, paie] });
    expect(t.faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00'), raison: 'non-confirme' }]);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
    expect(t.restePrevisionnel.valeur).toBe(E('1 157,32'));
    const confirmee = troisAu(LE_22, { payes: SANS_ASSURANCE, depenses: [...monde().b.depenses!, { ...paie, paiementAnticipe: confirmation(LE_22, E('95,00'), LE_22) }] });
    expect('faitsAConfirmer' in confirmee).toBe(false);
    expect(confirmee.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
  });

  it('une GROSSE dépense non confirmée ne masque JAMAIS le déficit : le reste libre (−4 702,68 €) est celui d\'une dépense réalisée ; le report garde le déficit', () => {
    const gros = (paiementAnticipe?: PaiementAnticipe) => depense('gros', LE_20, E('5 000,00'), 'cadeaux', paiementAnticipe === undefined ? {} : { paiementAnticipe });
    const marquee = calculerAu(LE_22, { depenses: [...monde().b.depenses!, gros(SANS_CONFIRMATION)] });
    const nue = calculerAu(LE_22, { depenses: [...monde().b.depenses!, gros()] });
    expect(sansFiabilite(marquee)).toEqual(sansFiabilite(nue));
    const p = mois(marquee, 1);
    expect(p.fiabiliteDetaillee.trois.resteLibre.valeur).toBe(-E('4 702,68'));
    expect(p.report.sortant).toEqual([{ origine: MOIS(1), montant: -E('4 702,68'), statut: 'deficit' }]);
  });
});

describe('D-C29 — une rentrée (prime de 100,00 € le 18 janvier) déclarée reçue par anticipation : « au moins », jamais « disponible »', () => {
  const prime = (paiementAnticipe: PaiementAnticipe) => ({
    rentreesOccasionnelles: [{ id: 'prime', dateReelle: LE_18, montant: E('100,00'), libelle: 'Prime', paiementAnticipe }],
  });

  it('sans confirmation, dépenses à jour : « au moins » 1 770,02 € ; reste libre 397,32 € ; reste prévisionnel 1 257,32 € ; chaîne 1 770,02 − 412,70 − 200,00 + 100,00', () => {
    const t = troisAu(LE_22, { supplementF: prime(SANS_CONFIRMATION), supplementB: AVEC_DEPENSES_A_JOUR });
    expect(t.argentRestant).toMatchObject({ etat: 'au-moins', valeur: E('1 770,02'), niveau: 'insuffisant', sens: 'haut' });
    expect(t.faitsAConfirmer).toEqual([{ id: 'rentree:prime', nature: 'rentree', date: LE_18, montant: E('100,00'), raison: 'non-confirme' }]);
    expect(t.termes.dejaSaisiAConfirmer).toBe(E('100,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 257,32'));
    expect(t.resteLibre.valeur).toBe(E('397,32'));
    expect(t.argentRestant!.valeur! - t.termes.chargesAVenir - t.termes.epargneAVenir + t.termes.dejaSaisiAConfirmer!).toBe(E('1 257,32'));
  });

  it('une borne « au moins » EXIGE des dépenses à jour (R19.4) : sans elles, calcul PARTIEL, aucune valeur (jamais zéro)', () => {
    const t = troisAu(LE_22, { supplementF: prime(SANS_CONFIRMATION) });
    expect(t.argentRestant).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant', raisons: ['depenses-non-a-jour'] });
  });

  it('SENS OPPOSÉS : la prime (plus) et l\'assurance (moins) toutes deux non confirmées → calcul PARTIEL, aucune valeur', () => {
    const t = troisAu(LE_22, { supplementF: prime(SANS_CONFIRMATION), marques: MARQUE_ASSURANCE(SANS_CONFIRMATION), supplementB: AVEC_DEPENSES_A_JOUR });
    expect(t.argentRestant).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant', sens: 'mixte' });
    expect(t.argentRestant!.raisons).toContain('sens-opposes');
    expect(t.faitsAConfirmer).toHaveLength(2);
    // Le reste libre et le reste prévisionnel restent donnés : 1 157,32 + 100,00 ; 297,32 + 100,00.
    expect(t.restePrevisionnel.valeur).toBe(E('1 257,32'));
    expect(t.resteLibre.valeur).toBe(E('397,32'));
  });

  it('confirmée le jour de sa réception (18 janvier) : réalisée, argent restant EXACT 1 870,02 € ; chaîne 1 870,02 − 412,70 − 200,00 = 1 257,32 €', () => {
    const t = troisAu(LE_22, { supplementF: prime(confirmation(LE_18, E('100,00'), LE_18)) });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 870,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });
});

describe('D-C29 — un remboursement déclaré reçu par anticipation (50,00 € le 20 janvier, d\'une dépense de 80,00 € le 10)', () => {
  const faits = (paiementAnticipe: PaiementAnticipe | undefined, montant = E('50,00')): OptionsMonde => ({
    depenses: [...monde().b.depenses!, depense('optique', '2027-01-10', E('80,00'), 'cadeaux')],
    supplementB: {
      ...AVEC_DEPENSES_A_JOUR,
      remboursements: [rembourse('rb1', LE_20, montant, 'optique', paiementAnticipe === undefined ? {} : { paiementAnticipe })],
    },
  });

  it('sans confirmation : « au moins » 1 690,02 € (1 770,02 − 80,00) ; chaîne 1 690,02 − 412,70 − 200,00 + 50,00 = 1 127,32 €', () => {
    const t = troisAu(LE_22, faits(SANS_CONFIRMATION));
    expect(t.argentRestant).toMatchObject({ etat: 'au-moins', valeur: E('1 690,02'), niveau: 'insuffisant', sens: 'haut' });
    expect(t.faitsAConfirmer).toEqual([{ id: 'rb1', nature: 'remboursement', date: LE_20, montant: E('50,00'), raison: 'non-confirme' }]);
    expect(t.termes.dejaSaisiAConfirmer).toBe(E('50,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 127,32'));
    expect(t.resteLibre.valeur).toBe(E('267,32'));
  });

  it('confirmée le jour de sa réception : réalisé, argent restant EXACT 1 740,02 €', () => {
    const t = troisAu(LE_22, faits(confirmation(LE_20, E('50,00'), LE_20)));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 740,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('le montant du remboursement est corrigé (50,00 → 55,00 €) après la confirmation : réexaminé', () => {
    const t = troisAu(LE_22, faits(confirmation(LE_20, E('50,00'), LE_20), E('55,00')));
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ id: 'rb1', montant: E('55,00'), raison: 'modifie-depuis-la-confirmation' });
  });
});

describe('D-C29 — un déplacement d\'argent déclaré fait par anticipation', () => {
  it('budget « courses » → épargne, 40,00 € le 20 janvier, sans confirmation : « au plus » 1 770,02 € ; budgets restants 820,00 € ; chaîne 1 770,02 − 412,70 − 200,00 − 40,00 = 1 117,32 €', () => {
    const t = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv1', LE_20, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: SANS_CONFIRMATION })] } });
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 770,02'), sens: 'bas' });
    expect(t.faitsAConfirmer).toEqual([{ id: 'mv1', nature: 'deplacement', date: LE_20, montant: E('40,00'), raison: 'non-confirme' }]);
    expect(t.termes.budgetsRestants).toBe(E('820,00'));
    expect(t.termes.dejaSaisiAConfirmer).toBe(-E('40,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 117,32'));
    expect(t.resteLibre.valeur).toBe(E('297,32'));
  });

  it('confirmé le jour du déplacement : réalisé, argent restant EXACT 1 730,02 €', () => {
    const t = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv1', LE_20, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: confirmation(LE_20, E('40,00'), LE_20) })] } });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 730,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('la date du déplacement est corrigée (20 → 21 janvier) après la confirmation : réexaminé', () => {
    const t = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv1', LE_21, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: confirmation(LE_20, E('40,00'), LE_20) })] } });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ id: 'mv1', date: LE_21, raison: 'modifie-depuis-la-confirmation' });
  });

  it('reste libre → épargne, 30,00 € le 18 janvier (un versement d\'épargne non prévu), sans confirmation : « au plus » 1 770,02 € ; reste libre 267,32 €', () => {
    const t = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv2', LE_18, E('30,00'), RESTE_LIBRE, EPARGNE, { paiementAnticipe: SANS_CONFIRMATION })] } });
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 770,02') });
    expect(t.faitsAConfirmer).toHaveLength(1);
    expect(t.faitsAConfirmer![0]).toMatchObject({ nature: 'epargne', date: LE_18, montant: E('30,00'), raison: 'non-confirme' });
    expect(t.restePrevisionnel.valeur).toBe(E('1 127,32'));
    expect(t.resteLibre.valeur).toBe(E('267,32'));
  });

  it('reste libre → épargne confirmé le jour même : réalisé, argent restant EXACT 1 740,02 €', () => {
    const t = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv2', LE_18, E('30,00'), RESTE_LIBRE, EPARGNE, { paiementAnticipe: confirmation(LE_18, E('30,00'), LE_18) })] } });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 740,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });
});

describe('D-C29 — un paiement en PLUSIEURS versements dont un seul est déclaré payé par anticipation (cantine 390,00 € = 200,00 € + 190,00 €)', () => {
  const cantine = (dateA: string, dateB: string) => ({
    payes: PAYES_AU_22,
    versementsEnPlus: [
      recu('cantine', dateDe('cantine'), dateA, E('200,00'), { id: 'v-cantine-a', complete: false }),
      (() => {
        const r = recu('cantine', dateDe('cantine'), dateB, E('190,00'), { id: 'v-cantine-b', complete: true });
        return { ...r, versement: { ...r.versement, paiementAnticipe: SANS_CONFIRMATION } };
      })(),
    ],
  });

  it('dates différentes (20 et 22 janvier) : seuls les 190,00 € marqués sont « à confirmer » ; argent restant « au plus » 1 570,02 € ; chaîne 1 570,02 − 22,70 − 200,00 − 190,00 = 1 157,32 €', () => {
    const t = troisAu(LE_22, cantine(LE_20, LE_22));
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 570,02') });
    expect(t.faitsAConfirmer).toHaveLength(1);
    expect(t.faitsAConfirmer![0]).toMatchObject({ date: LE_22, montant: E('190,00'), raison: 'non-confirme' });
    expect(t.termes.chargesAVenir).toBe(E('22,70'));
    expect(t.termes.dejaSaisiAConfirmer).toBe(-E('190,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 157,32'));
  });

  it('MÊME date (22 janvier) pour les deux versements : on ne devine pas, on sépare par versement — seuls les 190,00 € marqués sont « à confirmer »', () => {
    const t = troisAu(LE_22, cantine(LE_22, LE_22));
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 570,02') });
    expect(t.faitsAConfirmer).toHaveLength(1);
    expect(t.faitsAConfirmer![0]).toMatchObject({ date: LE_22, montant: E('190,00') });
    expect(t.termes.juste).toBe(true);
  });
});

describe('D-C29 — le niveau « certain » (option désactivée par défaut) : un paiement anticipé non confirmé empêche « certain », sa confirmation le permet', () => {
  /** Le jeu complet de janvier (tout payé, dépenses à jour jusqu'au 31) ; le versement de l'assurance auto (95,00 €, 15 janvier) est déclaré payé par anticipation. */
  function janvier(marque: PaiementAnticipe | undefined) {
    const { f, b, r } = jeuConfirme([1]);
    const versements = (f.versements ?? []).map((v) => (v.id.startsWith('v-assurance-auto') && marque !== undefined ? { ...v, paiementAnticipe: marque } : v));
    return { f: { ...f, versements }, b, r };
  }
  const calc = (marque: PaiementAnticipe | undefined, extra: { niveauCertain?: boolean; aujourdhui?: string | null } = { niveauCertain: true }) => {
    const { f, b, r } = janvier(marque);
    return mois(calculerF(f, b, r, 1, extra), 1);
  };

  it('sans marqueur : « certain » 322,32 €, part SÛRE (point de départ)', () => {
    const p = calc(undefined);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32'), niveau: 'certain' });
    expect(p.report.sortant).toEqual([{ origine: MOIS(1), montant: E('322,32'), statut: 'sur' }]);
  });

  it('paiement anticipé NON confirmé : plus « certain » (probable), part NON confirmée ; argent restant « au plus » 1 327,32 € (1 232,32 + 95,00) ; chaîne exacte', () => {
    const p = calc(SANS_CONFIRMATION);
    expect(p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
    expect(p.fiabiliteDetaillee.propre).toMatchObject({ etat: 'exact', valeur: E('322,32'), niveau: 'probable' });
    expect(p.fiabiliteDetaillee.total.niveau).not.toBe('certain');
    expect(p.report.sortant).toEqual([{ origine: MOIS(1), montant: E('322,32'), statut: 'non-confirme' }]);
    const t = p.fiabiliteDetaillee.trois;
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 327,32'), niveau: 'insuffisant' });
    expect(t.termes.dejaSaisiAConfirmer).toBe(-E('95,00'));
    expect(t.restePrevisionnel.valeur).toBe(E('1 232,32'));
    expect(t.argentRestant!.valeur! + t.termes.dejaSaisiAConfirmer!).toBe(t.restePrevisionnel.valeur);
  });

  it('paiement anticipé CONFIRMÉ le jour du paiement (15 janvier) : « certain » 322,32 €, part SÛRE, identique au point de départ', () => {
    const p = calc(confirmation('2027-01-15', E('95,00'), '2027-01-15'));
    expect(p.fiabiliteDetaillee).toEqual(calc(undefined).fiabiliteDetaillee);
    expect(p.report.sortant).toEqual([{ origine: MOIS(1), montant: E('322,32'), statut: 'sur' }]);
  });

  it('confirmation faite APRÈS le calcul (1er février, calcul le 31 janvier) : pas effective, plus « certain »', () => {
    const p = calc(confirmation('2027-02-01', E('95,00'), '2027-01-15'));
    expect(p.fiabiliteDetaillee.propre.niveau).toBe('probable');
    expect(p.fiabiliteDetaillee.trois.faitsAConfirmer?.[0]?.raison).toBe('confirmation-apres-le-calcul');
  });

  it('SANS l\'option, le marqueur ne change que les champs nouveaux : « probable » dans les deux cas, report identique', () => {
    const non = calc(SANS_CONFIRMATION, {});
    const oui = calc(confirmation('2027-01-15', E('95,00'), '2027-01-15'), {});
    expect(non.fiabiliteDetaillee.propre).toEqual(oui.fiabiliteDetaillee.propre);
    expect(non.report).toEqual(oui.report);
    expect(non.fiabiliteDetaillee.trois.faitsAConfirmer).toHaveLength(1);
  });

  it('SANS date de calcul (le moteur n\'a pas d\'horloge) : un paiement anticipé non confirmé empêche « certain » ; confirmé, il le permet ; aucun argent restant, aucun « à confirmer » listé', () => {
    const non = calc(SANS_CONFIRMATION, { niveauCertain: true, aujourdhui: null });
    expect(non.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
    expect(non.fiabiliteDetaillee.propre.niveau).toBe('probable');
    expect(non.fiabiliteDetaillee.trois.argentRestant).toBeNull();
    expect('faitsAConfirmer' in non.fiabiliteDetaillee.trois).toBe(false);
    const oui = calc(confirmation('2027-01-15', E('95,00'), '2027-01-15'), { niveauCertain: true, aujourdhui: null });
    expect(oui.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(true);
    expect(oui.fiabiliteDetaillee.propre).toMatchObject({ valeur: E('322,32'), niveau: 'certain' });
    const modifiee = calc(confirmation('2027-01-15', E('99,00'), '2027-01-15'), { niveauCertain: true, aujourdhui: null });
    expect(modifiee.fiabiliteDetaillee.conditionsCertain.montantsConfirmes).toBe(false);
  });
});

describe('D-C29 — les marqueurs mal formés sont REFUSÉS (jamais devinés) ; les données sans marqueur ne sont jamais touchées', () => {
  const MAUVAIS: [string, unknown][] = [
    ['une chaîne au lieu d\'un objet', 'oui'],
    ['un objet sans « confirmation »', {}],
    ['« confirmation » indéfinie', { confirmation: undefined }],
    ['« confirmation » qui n\'est ni nulle ni un objet', { confirmation: 42 }],
    ['une date de confirmation invalide', { confirmation: { faiteLe: 'hier', montant: 9_500, dateDuFait: LE_22 } }],
    ['une date du fait invalide (30 février)', { confirmation: { faiteLe: LE_22, montant: 9_500, dateDuFait: '2027-02-30' } }],
    ['un montant négatif', { confirmation: { faiteLe: LE_22, montant: -1, dateDuFait: LE_22 } }],
    ['un montant qui n\'est pas en centimes entiers', { confirmation: { faiteLe: LE_22, montant: 95.5, dateDuFait: LE_22 } }],
    ['un montant absent', { confirmation: { faiteLe: LE_22, dateDuFait: LE_22 } }],
  ];

  it.each(MAUVAIS)('sur un versement : %s', (_nom, marque) => {
    expect(() => calculerAu(LE_22, { marques: MARQUE_ASSURANCE(marque as PaiementAnticipe) })).toThrow(/paiement anticipé/);
  });

  it.each(MAUVAIS)('sur une dépense : %s', (_nom, marque) => {
    expect(() => calculerAu(LE_22, { depenses: [depense('resto', LE_20, E('30,00'), 'cadeaux', { paiementAnticipe: marque as PaiementAnticipe })] })).toThrow(/paiement anticipé/);
  });

  it('sur une rentrée, un remboursement et un déplacement : un marqueur mal formé est refusé aussi', () => {
    const mauvais = 'oui' as unknown as PaiementAnticipe;
    expect(() => calculerAu(LE_22, { supplementF: { rentreesOccasionnelles: [{ id: 'prime', dateReelle: LE_18, montant: E('100,00'), libelle: 'Prime', paiementAnticipe: mauvais }] } })).toThrow(/paiement anticipé/);
    expect(() =>
      calculerAu(LE_22, {
        depenses: [...monde().b.depenses!, depense('optique', '2027-01-10', E('80,00'), 'cadeaux')],
        supplementB: { remboursements: [rembourse('rb1', LE_20, E('50,00'), 'optique', { paiementAnticipe: mauvais })] },
      }),
    ).toThrow(/paiement anticipé/);
    expect(() => calculerAu(LE_22, { supplementB: { deplacements: [deplacement('mv1', LE_20, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: mauvais })] } })).toThrow(/paiement anticipé/);
  });

  it('un marqueur mal formé est refusé AUSSI sans date de calcul', () => {
    expect(() => calculerAu(null, { marques: MARQUE_ASSURANCE('oui' as unknown as PaiementAnticipe) })).toThrow(/paiement anticipé/);
  });

  it('une confirmation à la date limite valide (montant zéro, mêmes dates) est acceptée', () => {
    expect(() => calculerAu(LE_22, { marques: MARQUE_ASSURANCE(confirmation(LE_22, 0, LE_22)) })).not.toThrow();
  });

  it('les faits (marqueurs compris) ne sont jamais modifiés par le calcul', () => {
    const { f, b } = monde({ marques: MARQUE_ASSURANCE(SANS_CONFIRMATION) });
    const avant = JSON.stringify({ f, b });
    calculerF(f, b, {}, 1, { aujourdhui: LE_22 });
    expect(JSON.stringify({ f, b })).toBe(avant);
  });
});

describe('D-C29 — toutes les natures de faits, aucune oubliée', () => {
  it.each([
    ['salaire', 'revenu', 'haut'],
    ['loyer', 'charge', 'bas'],
    ['credit', 'charge', 'bas'],
    ['edf', 'charge', 'bas'],
  ] as const)('un versement marqué de la règle « %s » (nature %s) est « à confirmer » ; l\'argent restant est une borne dans le sens « %s »', (id, nature, sens) => {
    const t = troisAu(LE_22, { marques: { [id]: SANS_CONFIRMATION }, supplementB: AVEC_DEPENSES_A_JOUR });
    expect(t.faitsAConfirmer?.map((x) => x.nature)).toEqual([nature]);
    expect(t.argentRestant?.sens).toBe(sens);
    expect(t.termes.juste).toBe(true);
  });

  it('l\'épargne prévue (28 janvier) versée le 21 par anticipation : « à confirmer » au 22 janvier, borne « au plus »', () => {
    const t = troisAu(LE_22, { payes: [...PAYES_AU_22, 'epargne'], reels: { epargne: { date: LE_21 } }, marques: { epargne: SANS_CONFIRMATION } });
    expect(t.faitsAConfirmer?.map((x) => x.nature)).toEqual(['epargne']);
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', sens: 'bas' });
    expect(t.termes.juste).toBe(true);
  });
});

describe('D-C29 — les périodes : un fait « à confirmer » d\'un mois ancien ne ment pas sur les mois suivants', () => {
  it('le mois de janvier garde son « à confirmer » ; le reste libre, le report et le déficit de février sont ceux du calcul sans marqueur', () => {
    const { f, b } = monde({ marques: MARQUE_ASSURANCE(SANS_CONFIRMATION) });
    const { f: f0, b: b0 } = monde();
    const avec = calculerF(f, b, {}, 2, { aujourdhui: FIN(2) });
    const sans = calculerF(f0, b0, {}, 2, { aujourdhui: FIN(2) });
    expect(sansFiabilite(avec)).toEqual(sansFiabilite(sans));
    expect(mois(avec, 1).fiabiliteDetaillee.trois.faitsAConfirmer).toHaveLength(1);
    expect('faitsAConfirmer' in mois(avec, 2).fiabiliteDetaillee.trois).toBe(false);
    const total = (r: typeof avec) => mois(r, 2).fiabiliteDetaillee.total;
    expect(total(avec).valeur).toBe(total(sans).valeur);
  });
});
