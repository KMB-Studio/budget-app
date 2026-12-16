import { describe, expect, it } from 'vitest';
import { depense } from './aides-budgets';
import { declaration, nonReporte } from './aides-report';
import { SANS_CONFIRMATION } from './aides-anticipes';
import { calculerMois, E, mois, troisDuMois } from './aides-revision';

// D-C33 = A — ANOMALIE A-2 : « `avecReport.argentRestant` (argent restant + report) n'avait AUCUNE fiabilité propre : il comptait comme déjà payé un fait « à confirmer »
// d'une période précédente, et l'étiquette « certain » de l'argent restant pouvait lui être appliquée à tort ». Le NOMBRE `avecReport.argentRestant` est conservé tel quel ;
// le champ NOUVEAU `avecReport.argentRestantFiable` (un MontantFiable) dit ce qu'il vaut, et `avecReport.aVerifier` (P-4) montre à côté la somme « à vérifier » du report entrant.
// Règle validée (16 décembre 2026, programme 9.2 et précisions) :
//  - la valeur est « argent restant + report » ; absente (`null`) si l'un des deux est inconnu (jamais zéro) ;
//  - le report compte un fait d'une PÉRIODE ANTÉRIEURE comme déjà payé ou reçu : son sens est INVERSÉ (une sortie à confirmer → « au moins » ; une entrée → « au plus ») ;
//    un fait de la période COURANTE garde son sens (sortie → « au plus », entrée → « au moins ») ; sens opposés → calcul PARTIEL, sans valeur ;
//  - la règle repose sur l'EXISTENCE d'un report issu de périodes précédentes, jamais sur un montant non nul (un report de 0,00 € ou négatif propage aussi) ;
//  - aucune propagation si une déclaration « il me reste X » retenue remplace le report, ni si un « ne pas reporter » en annule la totalité (partiel : propagation conservée) ;
//  - jamais « certain » dès qu'une période précédente existe ; une somme « à vérifier » dans le report entrant → niveau « insuffisant », raison « a-verifier », sans valeur ;
//  - une borne « au moins » exige des dépenses à jour (R19.5), sinon calcul partiel.
// Tests écrits AVANT le code ; chiffres calculés à la main sur CP-13 : deux mois (janvier, février), calcul le 1er mars 2027, dépenses à jour.
// Janvier : flux 3 500,00 − 2 067,68 − 200,00 − 75,00 = 1 157,32 € ; reste libre 297,32 €. Février : flux 1 232,32 € ; reste libre 322,32 € ; budgets non dépensés reportés 860,00 €.
// Cumul de trésorerie si tout est payé : 1 157,32 + 1 232,32 = 2 389,64 € (= argent restant de février 2 092,32 + report entrant 297,32).

const ASSURANCE_JAN_A_CONFIRMER = { 1: SANS_CONFIRMATION } as const;
const fiable = (resultat: ReturnType<typeof calculerMois>, m: number) => troisDuMois(resultat, m).avecReport!.argentRestantFiable;
const avecReport = (resultat: ReturnType<typeof calculerMois>, m: number) => troisDuMois(resultat, m).avecReport!;

describe('D-C33 — le témoin : SANS marqueur, « argent restant + report » est exact, « probable », jamais « certain »', () => {
  const resultat = calculerMois({ mois: 2 });

  it('février : exact 2 389,64 € (2 092,32 + 297,32), niveau « probable », aucune raison ; le nombre `avecReport.argentRestant` est conservé tel quel', () => {
    expect(fiable(resultat, 2)).toEqual({ etat: 'exact', valeur: E('2 389,64'), niveau: 'probable', sens: 'aucun', deficitCertain: false, raisons: [] });
    expect(avecReport(resultat, 2).argentRestant).toBe(E('2 389,64'));
    expect(avecReport(resultat, 2).entrant).toBe(E('297,32'));
  });

  it('janvier (aucune période avant lui, report entrant 0,00 €) : le même montant que son argent restant, 1 157,32 €', () => {
    expect(fiable(resultat, 1)).toMatchObject({ etat: 'exact', valeur: E('1 157,32'), niveau: 'probable' });
    expect(avecReport(resultat, 1).entrant).toBe(0);
  });

  it('aucune somme « à vérifier » dans le report : `avecReport.aVerifier` vaut 0,00 € (le champ est toujours présent)', () => {
    expect(avecReport(resultat, 1).aVerifier).toBe(0);
    expect(avecReport(resultat, 2).aVerifier).toBe(0);
  });
});

describe('D-C33 — une SORTIE à confirmer en JANVIER (assurance de 95,00 €) : le report la compte déjà payée → février « au moins »', () => {
  const resultat = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER });

  it('février : « au moins » 2 389,64 € (2 484,64 € si le paiement n\'a pas eu lieu), niveau « insuffisant », sens « haut » ; le nombre est inchangé', () => {
    expect(fiable(resultat, 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 389,64'), niveau: 'insuffisant', sens: 'haut', deficitCertain: false, raisons: [] });
    expect(avecReport(resultat, 2).argentRestant).toBe(E('2 389,64'));
  });

  it('janvier : le fait est de SA période, son sens est conservé : « au plus » 1 252,32 € (1 157,32 + 95,00)', () => {
    expect(fiable(resultat, 1)).toMatchObject({ etat: 'au-plus', valeur: E('1 252,32'), niveau: 'insuffisant', sens: 'bas' });
  });

  it('l\'argent restant PROPRE de février, lui, est exact : le fait de janvier n\'est compté nulle part deux fois (2 092,32 €)', () => {
    expect(troisDuMois(resultat, 2).argentRestant).toMatchObject({ etat: 'exact', valeur: E('2 092,32') });
  });

  it('la règle repose sur l\'existence du report, pas sur un montant non nul : un report de 0,00 € (reste libre de janvier à zéro) propage aussi → « au moins » 2 092,32 €', () => {
    const r = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER, depensesEnPlus: [depense('gros', '2027-01-20', E('297,32'), 'divers')] });
    expect(avecReport(r, 2).entrant).toBe(0);
    expect(fiable(r, 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 092,32'), niveau: 'insuffisant', sens: 'haut' });
  });

  it('un report NÉGATIF (déficit de 102,68 €) propage aussi, et le déficit reste visible : « au moins » 1 989,64 €', () => {
    const r = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER, depensesEnPlus: [depense('gros', '2027-01-20', E('400,00'), 'divers')] });
    expect(avecReport(r, 2).entrant).toBe(-E('102,68'));
    expect(fiable(r, 2)).toMatchObject({ etat: 'au-moins', valeur: E('1 989,64'), niveau: 'insuffisant', sens: 'haut' });
  });
});

describe('D-C33 — une échéance PASSÉE non saisie (mécanisme déjà présent au lot 2C-2) propage de la même façon', () => {
  it('l\'assurance de janvier n\'est saisie nulle part : février « au moins » 2 389,64 € ; janvier « au plus » 1 252,32 €', () => {
    const r = calculerMois({ mois: 2, sansAssurance: [1] });
    expect(fiable(r, 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 389,64'), niveau: 'insuffisant', sens: 'haut' });
    expect(fiable(r, 1)).toMatchObject({ etat: 'au-plus', valeur: E('1 252,32') });
    expect(troisDuMois(r, 1).echeancesPasseesNonConfirmees).toHaveLength(1);
  });
});

describe('D-C33 — les sens : un fait d\'une période ANTÉRIEURE est inversé, celui de la période COURANTE est conservé ; sens opposés → calcul PARTIEL', () => {
  it('SORTIE à confirmer en janvier ET en février : partiel, sans valeur (le nombre 2 484,64 € reste, ce n\'est pas un montant)', () => {
    const r = calculerMois({ mois: 2, assurance: { 1: SANS_CONFIRMATION, 2: SANS_CONFIRMATION } });
    expect(fiable(r, 2)).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant', sens: 'mixte' });
    expect(fiable(r, 2)!.raisons).toContain('sens-opposes');
    expect(avecReport(r, 2).argentRestant).toBe(E('2 484,64'));
  });

  it('prime (ENTRÉE) à confirmer en janvier ET en février : partiel, sans valeur (le nombre 2 489,64 €)', () => {
    const r = calculerMois({ mois: 2, primes: { 1: SANS_CONFIRMATION, 2: SANS_CONFIRMATION } });
    expect(fiable(r, 2)).toMatchObject({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(fiable(r, 2)!.raisons).toContain('sens-opposes');
    expect(avecReport(r, 2).argentRestant).toBe(E('2 489,64'));
  });

  it('sortie en janvier, prime en février (même sens après inversion) : « au moins » 2 389,64 €', () => {
    const r = calculerMois({ mois: 2, assurance: { 1: SANS_CONFIRMATION }, primes: { 2: SANS_CONFIRMATION } });
    expect(fiable(r, 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 389,64'), niveau: 'insuffisant', sens: 'haut' });
  });

  it('prime en janvier, sortie en février : « au plus » 2 584,64 €', () => {
    const r = calculerMois({ mois: 2, primes: { 1: SANS_CONFIRMATION }, assurance: { 2: SANS_CONFIRMATION } });
    expect(fiable(r, 2)).toMatchObject({ etat: 'au-plus', valeur: E('2 584,64'), niveau: 'insuffisant', sens: 'bas' });
  });

  it('une sortie à confirmer en FÉVRIER seulement (période courante, sens conservé) : « au plus » 2 484,64 €', () => {
    const r = calculerMois({ mois: 2, assurance: { 2: SANS_CONFIRMATION } });
    expect(fiable(r, 2)).toMatchObject({ etat: 'au-plus', valeur: E('2 484,64'), sens: 'bas' });
  });

  it('une prime à confirmer en FÉVRIER seulement (période courante) : « au moins » 2 389,64 € ; en JANVIER seulement (période antérieure, inversée) : « au plus » 2 489,64 €', () => {
    expect(fiable(calculerMois({ mois: 2, primes: { 2: SANS_CONFIRMATION } }), 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 389,64'), sens: 'haut' });
    expect(fiable(calculerMois({ mois: 2, primes: { 1: SANS_CONFIRMATION } }), 2)).toMatchObject({ etat: 'au-plus', valeur: E('2 489,64'), sens: 'bas' });
  });

  it('trois mois (calcul le 1er avril) : le fait de janvier traverse février et mars : mars « au moins » 3 621,96 € (3 716,96 € si non payé), février « au moins » 2 389,64 €', () => {
    const r = calculerMois({ mois: 3, assurance: { 1: SANS_CONFIRMATION } });
    expect(fiable(r, 3)).toMatchObject({ etat: 'au-moins', valeur: E('3 621,96'), niveau: 'insuffisant', sens: 'haut' });
    expect(fiable(r, 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 389,64') });
    expect(fiable(r, 1)).toMatchObject({ etat: 'au-plus', valeur: E('1 252,32') });
  });
});

describe('D-C33 — AUCUNE propagation quand le report ne contient plus le fait : déclaration, « ne pas reporter » intégral ; propagation conservée pour un « ne pas reporter » partiel', () => {
  it('une DÉCLARATION « il me reste 297,32 € » en janvier : février exact 2 389,64 € (identique au monde sans marqueur) ; janvier reste « au plus » 1 252,32 € (une déclaration ne confirme jamais un paiement)', () => {
    const faitsReport = { declarations: [declaration('d1', '2027-01-01', E('297,32'), 0, { faiteLe: '2027-01-31T20:00:00Z' })] };
    const avec = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER, faitsReport });
    const sans = calculerMois({ mois: 2, faitsReport });
    expect(fiable(avec, 2)).toMatchObject({ etat: 'exact', valeur: E('2 389,64'), niveau: 'probable', sens: 'aucun' });
    expect(fiable(avec, 2)).toEqual(fiable(sans, 2));
    expect(fiable(avec, 1)).toMatchObject({ etat: 'au-plus', valeur: E('1 252,32') });
    expect(troisDuMois(avec, 1).faitsAConfirmer).toHaveLength(1);
  });

  it('le déficit de 102,68 € ENTIÈREMENT non reporté : février exact 2 092,32 € (le report ne contient plus le fait), identique au monde sans marqueur', () => {
    const faitsReport = { traitementsDeficit: [nonReporte('t1', '2027-01-01', E('102,68'))] };
    const gros = [depense('gros', '2027-01-20', E('400,00'), 'divers')];
    const avec = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER, depensesEnPlus: gros, faitsReport });
    const sans = calculerMois({ mois: 2, depensesEnPlus: gros, faitsReport });
    expect(fiable(avec, 2)).toMatchObject({ etat: 'exact', valeur: E('2 092,32'), niveau: 'probable', sens: 'aucun' });
    expect(fiable(avec, 2)).toEqual(fiable(sans, 2));
  });

  it('« ne pas reporter » PARTIEL (50,00 € sur 102,68 €) : la propagation est conservée par prudence : « au moins » 2 039,64 € (2 134,64 € si non payé) ; le nombre est celui du monde sans marqueur', () => {
    const faitsReport = { traitementsDeficit: [nonReporte('t1', '2027-01-01', E('50,00'))] };
    const gros = [depense('gros', '2027-01-20', E('400,00'), 'divers')];
    const avec = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER, depensesEnPlus: gros, faitsReport });
    const sans = calculerMois({ mois: 2, depensesEnPlus: gros, faitsReport });
    expect(fiable(avec, 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 039,64'), niveau: 'insuffisant', sens: 'haut' });
    expect(avecReport(avec, 2).argentRestant).toBe(avecReport(sans, 2).argentRestant);
  });

  it('une déclaration en FÉVRIER coupe la propagation pour MARS ; février, lui, garde le fait de janvier (son report entrant le compte) : mars exact 3 621,96 €, février « au moins » 2 389,64 €', () => {
    const faitsReport = { declarations: [declaration('d2', '2027-02-01', E('619,64'), 0, { faiteLe: '2027-02-28T20:00:00Z' })] };
    const avec = calculerMois({ mois: 3, assurance: ASSURANCE_JAN_A_CONFIRMER, faitsReport });
    const sans = calculerMois({ mois: 3, faitsReport });
    expect(fiable(avec, 3)).toMatchObject({ etat: 'exact', valeur: E('3 621,96'), niveau: 'probable' });
    expect(fiable(avec, 3)).toEqual(fiable(sans, 3));
    expect(fiable(avec, 2)).toMatchObject({ etat: 'au-moins', valeur: E('2 389,64') });
  });
});

describe('D-C33 — le calcul partiel : jamais de valeur, jamais zéro ; une borne « au moins » EXIGE des dépenses à jour (R19.5)', () => {
  it('report INCONNU (déclarations de complétude vides) : `avecReport` reste absent (null), l\'argent restant de février est partiel : jamais zéro', () => {
    const r = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER, supplementF: { completude: {} } });
    expect(troisDuMois(r, 2).avecReport).toBeNull();
    expect(troisDuMois(r, 1).avecReport).toBeNull();
    expect(troisDuMois(r, 2).argentRestant).toMatchObject({ etat: 'partiel', valeur: null });
  });

  it('janvier SANS « dépenses à jour » : février ne peut pas donner de borne « au moins » : partiel, sans valeur, raison « depenses-non-a-jour » (le nombre 2 389,64 € reste)', () => {
    const r = calculerMois({ mois: 2, assurance: ASSURANCE_JAN_A_CONFIRMER, sansDepensesAJour: [1] });
    expect(fiable(r, 2)).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant' });
    expect(fiable(r, 2)!.raisons).toEqual(['depenses-non-a-jour']);
    expect(avecReport(r, 2).argentRestant).toBe(E('2 389,64'));
  });
});

describe('D-C33 / P-4 — une somme « à vérifier » dans le report entrant n\'est jamais absorbée dans un chiffre : calcul partiel, la somme reste visible à côté', () => {
  // La déclaration « il me reste 297,32 € » est posée AVANT que l'assurance ne soit corrigée de 95,00 à 90,00 € : les faits donnent maintenant 302,32 € ; l'écart de 5,00 € est signalé.
  const faitsReport = { declarations: [declaration('d1', '2027-01-01', E('297,32'), 0, { faiteLe: '2027-01-31T20:00:00Z' })] };
  const r = calculerMois({ mois: 2, montantAssurance: { 1: E('90,00') }, faitsReport });

  it('février : `argentRestantFiable` partiel, niveau « insuffisant », raison « a-verifier », AUCUNE valeur ; `avecReport.aVerifier` montre les 5,00 € à côté', () => {
    expect(fiable(r, 2)).toMatchObject({ etat: 'partiel', valeur: null, niveau: 'insuffisant' });
    expect(fiable(r, 2)!.raisons).toContain('a-verifier');
    expect(avecReport(r, 2).aVerifier).toBe(E('5,00'));
  });

  it('le nombre `avecReport.argentRestant` est conservé tel quel (2 092,32 + 302,32 = 2 394,64 €) : il n\'est simplement plus présentable seul', () => {
    expect(avecReport(r, 2).argentRestant).toBe(E('2 394,64'));
  });

  it('l\'argent restant PROPRE de février n\'est pas touché (exact 2 092,32 €) : l\'écart concerne le report, pas les flux du mois', () => {
    expect(troisDuMois(r, 2).argentRestant).toMatchObject({ etat: 'exact', valeur: E('2 092,32') });
  });

  it('sans somme « à vérifier », rien de tel : le même monde sans correction donne exact 2 389,64 € et `aVerifier` 0,00 €', () => {
    const net = calculerMois({ mois: 2, faitsReport });
    expect(fiable(net, 2)).toMatchObject({ etat: 'exact', valeur: E('2 389,64') });
    expect(avecReport(net, 2).aVerifier).toBe(0);
  });
});

describe('D-C33 — jamais « certain » dès qu\'une période précédente existe, même avec l\'option « certain »', () => {
  it('option « certain », aucun marqueur : janvier copie le niveau de son argent restant ; février, dont l\'argent restant seul est « certain » 2 092,32 €, est « probable » une fois le report ajouté (2 389,64 €)', () => {
    const r = calculerMois({ mois: 2, niveauCertain: true });
    expect(troisDuMois(r, 2).argentRestant).toMatchObject({ etat: 'exact', valeur: E('2 092,32'), niveau: 'certain' });
    expect(fiable(r, 2)).toMatchObject({ etat: 'exact', valeur: E('2 389,64'), niveau: 'probable' });
    expect(fiable(r, 1)!.niveau).toBe(troisDuMois(r, 1).argentRestant!.niveau);
  });

  it('sans l\'option, aucun niveau « certain » nulle part', () => {
    const r = calculerMois({ mois: 2 });
    expect(JSON.stringify(mois(r, 1).fiabiliteDetaillee.trois) + JSON.stringify(mois(r, 2).fiabiliteDetaillee.trois)).not.toMatch(/"certain"/);
  });
});

describe('D-C33 — le champ nouveau est additif : toujours présent quand `avecReport` l\'est, et le nombre ne bouge jamais', () => {
  it('pour chaque mois d\'un calcul de trois mois, `argentRestantFiable` existe et, hors calcul partiel, sa valeur est le nombre `avecReport.argentRestant`', () => {
    for (const marque of [undefined, ASSURANCE_JAN_A_CONFIRMER]) {
      const r = calculerMois({ mois: 3, ...(marque === undefined ? {} : { assurance: marque }) });
      for (const m of [1, 2, 3]) {
        const a = avecReport(r, m);
        expect(a.argentRestantFiable).not.toBeUndefined();
        if (a.argentRestantFiable!.etat !== 'partiel') {
          expect(a.argentRestantFiable!.valeur).toBe(a.argentRestant);
        }
      }
    }
  });
});
