// Aides communes aux tests de la CORRECTION D-C29 : « une opération déclarée payée par anticipation doit être CONFIRMÉE effectivement avant d'être
// considérée comme réalisée ; le passage de sa date ne suffit pas » (décision du propriétaire, 15 décembre 2026, précisée le 16 décembre 2026).
// Ce fichier n'est pas un test. TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).
//
// MÉTHODE « TESTS AVANT PROGRAMMATION » : les chiffres attendus viennent d'un calcul à la main sur CP-13 (`docs/temps-2c-scenarios.md`), JAMAIS de la
// sortie du moteur. CP-13 : un mois de janvier 2027, salaire 3 500,00 € le 1er, charges 2 067,68 €, épargne prévue 200,00 €, budgets 910,00 €.

import type {
  Centimes,
  ConfirmationPaiement,
  DateCivile,
  Depense,
  FaitsBudgets,
  FaitsMoteur,
  PaiementAnticipe,
  RegleRecurrente,
  ResultatFiabilite,
  Versement,
} from '../../../src/engine/index';
import { avecRecus, E, faits, mensuelle, recu } from './aides';
import { budgetsJeuDeDepart, depense } from './aides-budgets';
import { calculerF, confirmer, mois, type ExtraCalcul } from './aides-fiabilite';

export { E, budgetsJeuDeDepart, confirmer, depense, mois };

/** Les échéances du jeu de CP-13 : (id, nature, libellé, montant, jour du mois, catégorie). Charges 2 067,68 € ; épargne prévue 200,00 €. */
export const JEU_CP13: readonly { id: string; nature: 'revenu' | 'charge' | 'credit' | 'epargne'; libelle: string; montant: string; jour: number; categorie?: string }[] = [
  { id: 'salaire', nature: 'revenu', libelle: 'Salaire', montant: '3 500,00', jour: 1 },
  { id: 'loyer', nature: 'charge', libelle: 'Loyer', montant: '1 100,00', jour: 5, categorie: 'logement' },
  { id: 'credit', nature: 'credit', libelle: 'Crédit', montant: '250,00', jour: 5, categorie: 'credit' },
  { id: 'abonnement', nature: 'charge', libelle: 'Abonnement', montant: '60,00', jour: 10, categorie: 'abonnements' },
  { id: 'edf', nature: 'charge', libelle: 'EDF', montant: '90,00', jour: 12, categorie: 'energie' },
  { id: 'internet', nature: 'charge', libelle: 'Internet', montant: '39,99', jour: 20, categorie: 'internet' },
  { id: 'telephone', nature: 'charge', libelle: 'Téléphone', montant: '19,99', jour: 20, categorie: 'telephone' },
  { id: 'assurance', nature: 'charge', libelle: 'Assurance', montant: '95,00', jour: 22, categorie: 'assurance' },
  { id: 'cantine', nature: 'charge', libelle: 'Cantine', montant: '390,00', jour: 25, categorie: 'cantine' },
  { id: 'mutuelle', nature: 'charge', libelle: 'Mutuelle', montant: '22,70', jour: 28, categorie: 'sante' },
  { id: 'epargne', nature: 'epargne', libelle: 'Épargne prévue', montant: '200,00', jour: 28 },
];

/** Tout ce qui est dû au plus tard le 22 janvier : reçu ou payé LE JOUR de l'échéance (dans le monde de référence). */
export const PAYES_AU_22 = ['salaire', 'loyer', 'credit', 'abonnement', 'edf', 'internet', 'telephone', 'assurance'] as const;

export const reglesCp13 = (): RegleRecurrente[] =>
  JEU_CP13.map((e) => {
    const r = mensuelle(e.id, e.nature, e.libelle, E(e.montant), e.jour);
    return e.categorie === undefined ? r : { ...r, categorie: e.categorie };
  });

export const dateDe = (id: string, n = 1): DateCivile => `2027-${String(n).padStart(2, '0')}-${String(JEU_CP13.find((e) => e.id === id)!.jour).padStart(2, '0')}`;

/** Les dates utiles : le calcul est fait « à ce jour ». */
export const LE_20 = '2027-01-20';
export const LE_21 = '2027-01-21';
export const LE_22 = '2027-01-22';
export const LE_23 = '2027-01-23';
export const LE_24 = '2027-01-24';

// ───────────────────────────── Les marqueurs « payé par anticipation » ─────────────────────────────

/** « Payé par anticipation », aucune confirmation effective n'a encore été faite. */
export const SANS_CONFIRMATION: PaiementAnticipe = { confirmation: null };

/** Une confirmation effective du paiement : faite le `faiteLe` (jour local), pour ce montant et cette date du fait (instantané servant au réexamen). */
export const confirmation = (faiteLe: DateCivile, montant: Centimes, dateDuFait: DateCivile): PaiementAnticipe => ({
  confirmation: { faiteLe, montant, dateDuFait } satisfies ConfirmationPaiement,
});

/** CP-13 : tout ce qui est dû au plus tard le 22 janvier est payé le jour dit ; les dépenses de janvier : 50,00 € de courses et 25,00 € hors budget. */
export interface OptionsMonde {
  /** Les règles payées le jour de leur échéance (par défaut : tout ce qui est dû au plus tard le 22 janvier). */
  payes?: readonly string[];
  /** Un marqueur « payé par anticipation » sur le versement d'une règle (identifiant du versement : `v-<règle>`). */
  marques?: Readonly<Record<string, PaiementAnticipe>>;
  /** La date ou le montant RÉELS d'un versement, quand ils diffèrent de l'échéance (par règle). */
  reels?: Readonly<Record<string, { date?: DateCivile; montant?: Centimes }>>;
  /** Des versements en plus (par exemple un paiement en deux fois). */
  versementsEnPlus?: { versement: Versement; statut: { cle: string; complete: boolean } }[];
  /** Les dépenses (par défaut : les deux de CP-13). */
  depenses?: readonly Depense[];
  /** Les règles à remplacer ou à ajouter. */
  regles?: RegleRecurrente[];
  supplementF?: Partial<FaitsMoteur>;
  supplementB?: Partial<FaitsBudgets>;
}

export const DEPENSES_CP13 = (): Depense[] => [depense('courses-1', '2027-01-08', E('50,00'), 'courses'), depense('cadeau', '2027-01-09', E('25,00'), 'cadeaux')];

export function monde(options: OptionsMonde = {}): { f: FaitsMoteur; b: FaitsBudgets } {
  const payes = options.payes ?? PAYES_AU_22;
  const liste = payes.map((id) => {
    const reel = options.reels?.[id];
    const r = recu(id, dateDe(id), reel?.date ?? dateDe(id), reel?.montant ?? E(JEU_CP13.find((e) => e.id === id)!.montant), { id: `v-${id}` });
    const marque = options.marques?.[id];
    return marque === undefined ? r : { ...r, versement: { ...r.versement, paiementAnticipe: marque } };
  });
  const f = avecRecus(faits({ regles: options.regles ?? reglesCp13(), ...options.supplementF }), [...liste, ...(options.versementsEnPlus ?? [])]);
  const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [...(options.depenses ?? DEPENSES_CP13())], ...options.supplementB };
  return { f, b };
}

/** Le calcul de janvier 2027 « à ce jour ». */
export function calculerAu(
  aujourdhui: DateCivile | null,
  options: OptionsMonde = {},
  extra: Omit<ExtraCalcul, 'aujourdhui'> = {},
): ResultatFiabilite {
  const { f, b } = monde(options);
  return calculerF(f, b, {}, 1, { ...extra, aujourdhui });
}

export const troisAu = (aujourdhui: DateCivile | null, options: OptionsMonde = {}, extra: Omit<ExtraCalcul, 'aujourdhui'> = {}) =>
  mois(calculerAu(aujourdhui, options, extra), 1).fiabiliteDetaillee.trois;

/** « J'ai noté toutes mes dépenses » jusqu'au jour du calcul : la liste des dépenses est à jour (elle ne confirme JAMAIS un paiement anticipé). */
export const DEPENSES_A_JOUR_AU_22: Partial<FaitsBudgets> = { confirmations: [confirmer(1, LE_22, '2027-01-22T22:00:00Z')] };

export const sansFiabilite = (valeur: unknown): unknown => JSON.parse(JSON.stringify(valeur, (cle, v: unknown) => (cle === 'fiabiliteDetaillee' ? undefined : v))) as unknown;
