// Aides communes aux tests du temps 2C, lot 2C-2 (niveau « certain », bornes « au plus / au moins », calcul partiel, trois montants, contrôles).
// Ce fichier n'est pas un test. TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).
//
// MÉTHODE « TESTS AVANT PROGRAMMATION » : les chiffres attendus viennent des documents validés (`docs/regles-financieres-v2-1.md` R18 et R19,
// `docs/scenarios-etape-2.md`, `docs/temps-2c-scenarios.md`) ou d'un calcul à la main, JAMAIS de la sortie du moteur de ce lot.

import {
  calculerBilansAvecFiabilite,
  cleEcheance,
  type BilanPeriodeFiabilite,
  type Centimes,
  type ConfirmationDepenses,
  type DateCivile,
  type FaitsBudgets,
  type FaitsMoteur,
  type FaitsReport,
  type OptionsFiabilite,
  type OptionsReport,
  type RegleRecurrente,
  type ResultatFiabilite,
  type StatutEcheance,
  type Versement,
} from '../../../src/engine/index';
import { avecRecus, E, mensuelle, recu } from './aides';
import { budget, budgetsJeuDeDepart, depense, faitsJeuDeDepart, reglesJeuDeDepart } from './aides-budgets';
import { FIN, MOIS } from './aides-report';

export { E, FIN, MOIS, budget, budgetsJeuDeDepart, depense, faitsJeuDeDepart, reglesJeuDeDepart, cleEcheance, mensuelle, recu, avecRecus };

/** Le niveau « certain » est une OPTION désactivée par défaut (D-C25 = A, 13 décembre 2026). */
export const AVEC_CERTAIN: OptionsFiabilite = { niveauCertain: true };

const deuxChiffres = (n: number): string => String(n).padStart(2, '0');

/** Les échéances du jeu de départ commun (jour du mois et montant). Revenus 3 500,00 − charges 2 067,68 − budgets 910,00 − épargne 200,00 = 322,32 €. */
export const ECHEANCES_JEU: readonly { id: string; jour: number; montant: Centimes }[] = [
  { id: 'salaire', jour: 28, montant: E('3 500,00') },
  { id: 'loyer', jour: 5, montant: E('1 100,00') },
  { id: 'credit-voiture', jour: 5, montant: E('250,00') },
  { id: 'edf', jour: 12, montant: E('90,00') },
  { id: 'mutuelle', jour: 10, montant: E('82,70') },
  { id: 'assurance-auto', jour: 15, montant: E('95,00') },
  { id: 'internet', jour: 20, montant: E('39,99') },
  { id: 'telephone', jour: 20, montant: E('19,99') },
  { id: 'cantine', jour: 3, montant: E('390,00') },
  { id: 'epargne', jour: 28, montant: E('200,00') },
];

/** La date nominale de l'échéance d'une règle du jeu de départ au mois `n` de 2027. */
export const dateNominale = (regleId: string, n: number): DateCivile => {
  const jour = ECHEANCES_JEU.find((e) => e.id === regleId)?.jour;
  if (jour === undefined) {
    throw new Error(`Règle inconnue : ${regleId}`);
  }
  return `2027-${deuxChiffres(n)}-${deuxChiffres(jour)}`;
};

/** TOUT est reçu ou payé le jour de l'échéance, pour les mois donnés (sauf les règles citées) : aucune ligne « attendue », « estimée » ou « inconnue ». */
export function toutRecu(base: FaitsMoteur, mois: readonly number[], sauf: readonly string[] = []): FaitsMoteur {
  const liste: { versement: Versement; statut: StatutEcheance }[] = [];
  for (const n of mois) {
    for (const e of ECHEANCES_JEU) {
      if (!sauf.includes(e.id)) {
        const date = dateNominale(e.id, n);
        liste.push(recu(e.id, date, date, e.montant));
      }
    }
  }
  return avecRecus(base, liste);
}

/** « J'ai noté toutes mes dépenses » jusqu'au dernier jour de la période (ou jusqu'à `jusquau`), faite le jour de sa fin (ou `faiteLe`). */
export function confirmer(n: number, jusquau: DateCivile = FIN(n), faiteLe: string = `${jusquau}T22:00:00Z`, id = `conf-${n}-${jusquau}`): ConfirmationDepenses {
  return { id, periodeDebut: MOIS(n), jusquau, faiteLe };
}

/** Le jeu de départ complet : tout reçu ou payé pour `mois`, les dépenses confirmées pour `confirmes` (jusqu'au dernier jour de chacun). */
export function jeuConfirme(
  mois: readonly number[],
  confirmes: readonly number[] = mois,
  supplementBudgets: Partial<FaitsBudgets> = {},
): { f: FaitsMoteur; b: FaitsBudgets; r: FaitsReport } {
  return {
    f: toutRecu(faitsJeuDeDepart(), mois),
    b: { budgets: budgetsJeuDeDepart(), confirmations: confirmes.map((n) => confirmer(n)), ...supplementBudgets },
    r: {},
  };
}

export interface ExtraCalcul {
  /** La date du calcul : `undefined` = le dernier jour du mois demandé ; `null` = AUCUNE date (le moteur n'a pas d'horloge). */
  aujourdhui?: DateCivile | null;
  niveauCertain?: boolean;
  optionsReport?: OptionsReport;
  budgetsReserves?: never;
}

/** Le calcul complet (temps 2A, 2B, report, fiabilité) jusqu'au mois `mois` de 2027. */
export function calculerF(f: FaitsMoteur, b: FaitsBudgets, r: FaitsReport, mois: number, extra: ExtraCalcul = {}): ResultatFiabilite {
  const aujourdhui = extra.aujourdhui === undefined ? FIN(mois) : extra.aujourdhui;
  const options = aujourdhui === null ? { jusquau: FIN(mois) } : { jusquau: FIN(mois), aujourdhui };
  const optionsFiabilite: OptionsFiabilite = extra.niveauCertain === true ? AVEC_CERTAIN : {};
  return extra.optionsReport === undefined
    ? calculerBilansAvecFiabilite(f, b, r, options, undefined, optionsFiabilite)
    : calculerBilansAvecFiabilite(f, b, r, options, extra.optionsReport, optionsFiabilite);
}

/** Le bilan (avec son champ `fiabiliteDetaillee`) du mois `n` de 2027. */
export function mois(resultat: ResultatFiabilite, n: number): BilanPeriodeFiabilite {
  const bilan = resultat.periodes.find((p) => p.periode.debut === MOIS(n));
  if (bilan === undefined) {
    throw new Error(`Aucune période ne commence le ${MOIS(n)} (périodes : ${resultat.periodes.map((p) => p.periode.debut).join(', ')})`);
  }
  return bilan;
}

/** Remplace des règles du jeu de départ (par identifiant) ou en ajoute. */
export function reglesAvec(remplacements: readonly RegleRecurrente[], retirer: readonly string[] = []): RegleRecurrente[] {
  const ids = new Set(remplacements.map((r) => r.id));
  return [...reglesJeuDeDepart().filter((r) => !ids.has(r.id) && !retirer.includes(r.id)), ...remplacements];
}

/** « Ce mois uniquement » : le montant de l'échéance est INCONNU (jamais compté pour zéro). */
export const inconnu = (regleId: string, n: number): StatutEcheance => ({ cle: cleEcheance(regleId, dateNominale(regleId, n)), montant: null });

/** Le montant d'une échéance d'une règle quelconque est INCONNU à cette date nominale. */
export const inconnuLe = (regleId: string, dateNominaleDeLEcheance: DateCivile): StatutEcheance => ({ cle: cleEcheance(regleId, dateNominaleDeLEcheance), montant: null });

/** « Ce mois uniquement » : un montant propre à une échéance. */
export const montantDuMois = (regleId: string, n: number, montant: Centimes): StatutEcheance => ({
  cle: cleEcheance(regleId, dateNominale(regleId, n)),
  montant,
  precision: 'exact',
});

/** Les 4 conditions de R19.5 sont lues dans le résultat : une borne n'existe jamais sans sa justification (voir fiabilite-proprietes.test.ts). */
export const valeur = (resultat: ResultatFiabilite, n: number): Centimes | null => mois(resultat, n).fiabiliteDetaillee.propre.valeur;

/** Un calcul sans fait de report ni de budget (tous les mois du jeu de départ, rien reçu, rien confirmé). */
export function jeuSimple(supplementF: Partial<FaitsMoteur> = {}, supplementB: Partial<FaitsBudgets> = {}): { f: FaitsMoteur; b: FaitsBudgets; r: FaitsReport } {
  return { f: faitsJeuDeDepart(supplementF), b: { budgets: budgetsJeuDeDepart(), ...supplementB }, r: {} };
}
