// Aides communes aux tests du moteur financier (temps 2A). Ce fichier n'est pas un test.
// TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).

import {
  calculerBilans,
  cleEcheance,
  toutesCompletes,
  type BilanPeriode,
  type Centimes,
  type DateCivile,
  type FaitsMoteur,
  type Frequence,
  type NatureRegle,
  type OptionsCalcul,
  type PrecisionMontant,
  type RegleRecurrente,
  type ReglagePeriode,
  type ResultatMoteur,
  type StatutEcheance,
  type Versement,
} from '../../../src/engine/index';

/** « 1 874,50 » → 187450 centimes. Évite toute décimale dans les tests. */
export function E(texte: string): Centimes {
  const propre = texte.replace(/[\s  ]/g, '').replace('€', '');
  const negatif = propre.startsWith('-') || propre.startsWith('−');
  const sansSigne = propre.replace(/^[-−]/, '');
  const [entier = '0', decimales = ''] = sansSigne.split(',');
  const centimes = Number(entier) * 100 + Number(decimales.padEnd(2, '0').slice(0, 2));
  return negatif ? -centimes : centimes;
}

const DATE_EFFET_ANCIENNE: DateCivile = '2020-01-01';

export interface OptionsRegle {
  precision?: PrecisionMontant;
  jourInconnu?: boolean;
  moisConcernes?: number[];
  derniereEcheance?: DateCivile;
  debut?: DateCivile;
  personne?: string;
  informative?: boolean;
  montantInconnu?: boolean;
}

/** Une règle mensuelle, le même jour chaque mois (29, 30 et 31 : dernier jour des mois plus courts). */
export function mensuelle(
  id: string,
  nature: NatureRegle,
  libelle: string,
  montant: Centimes,
  jour: number,
  options: OptionsRegle = {},
): RegleRecurrente {
  return regle(id, nature, libelle, montant, { type: 'mensuelle', ancrage: `2020-01-${String(jour).padStart(2, '0')}` }, options);
}

export function regle(
  id: string,
  nature: NatureRegle,
  libelle: string,
  montant: Centimes,
  frequence: Frequence,
  options: OptionsRegle = {},
): RegleRecurrente {
  return {
    id,
    nature,
    libelle,
    ...(options.personne !== undefined ? { personne: options.personne } : {}),
    ...(options.informative !== undefined ? { informative: options.informative } : {}),
    ...(options.debut !== undefined ? { debut: options.debut } : {}),
    ...(options.derniereEcheance !== undefined ? { derniereEcheance: options.derniereEcheance } : {}),
    versions: [
      {
        dateEffet: DATE_EFFET_ANCIENNE,
        montant: options.montantInconnu === true ? null : montant,
        precision: options.precision ?? 'exact',
        frequence,
        ...(options.jourInconnu !== undefined ? { jourInconnu: options.jourInconnu } : {}),
        ...(options.moisConcernes !== undefined ? { moisConcernes: options.moisConcernes } : {}),
      },
    ],
  };
}

export const MOIS_CIVIL: ReglagePeriode = { type: 'mois-civil', dateEffet: '2020-01-01' };

export function jourChoisi(jour: number, dateEffet: DateCivile = '2020-01-01'): ReglagePeriode {
  return { type: 'jour-choisi', jourChoisi: jour, dateEffet };
}

/**
 * Des faits de test : les quatre catégories sont déclarées COMPLÈTES (« c'est tout », « aucun »), sauf indication contraire.
 * Sans cette déclaration, le moteur ne donne jamais de reste libre (R19.3) : voir completude.test.ts.
 */
export function faits(partiel: Partial<FaitsMoteur> & { regles: RegleRecurrente[] }): FaitsMoteur {
  return {
    debutSuivi: '2027-01-01',
    reglagesPeriode: [MOIS_CIVIL],
    completude: toutesCompletes(),
    ...partiel,
  };
}

/** Un versement réel rattaché à une échéance + la précision « c'est complet » (reçu ou payé en une fois). */
export function recu(
  regleId: string,
  dateNominale: DateCivile,
  dateReelle: DateCivile,
  montant: Centimes,
  options: { id?: string; complete?: boolean } = {},
): { versement: Versement; statut: StatutEcheance } {
  const cle = cleEcheance(regleId, dateNominale);
  return {
    versement: { id: options.id ?? `v-${regleId}-${dateNominale}-${dateReelle}`, echeanceCle: cle, dateReelle, montant },
    statut: { cle, complete: options.complete ?? true },
  };
}

export function avecRecus(
  base: FaitsMoteur,
  liste: { versement: Versement; statut: StatutEcheance }[],
  statutsEnPlus: StatutEcheance[] = [],
): FaitsMoteur {
  const statuts = new Map<string, StatutEcheance>();
  for (const s of [...(base.statuts ?? []), ...liste.map((l) => l.statut), ...statutsEnPlus]) {
    statuts.set(s.cle, { ...statuts.get(s.cle), ...s });
  }
  return {
    ...base,
    versements: [...(base.versements ?? []), ...liste.map((l) => l.versement)],
    statuts: [...statuts.values()],
  };
}

/** Le bilan de la période qui commence à `debut`. */
export function periodeDu(resultat: ResultatMoteur, debut: DateCivile): BilanPeriode {
  const bilan = resultat.periodes.find((p) => p.periode.debut === debut);
  if (bilan === undefined) {
    throw new Error(`Aucune période ne commence le ${debut} (périodes : ${resultat.periodes.map((p) => p.periode.debut).join(', ')})`);
  }
  return bilan;
}

export function calculer(f: FaitsMoteur, options: OptionsCalcul): ResultatMoteur {
  return calculerBilans(f, options);
}

export function restesLibres(resultat: ResultatMoteur): (Centimes | null)[] {
  return resultat.periodes.map((p) => p.resteLibre);
}

/** « Jeu de départ commun » du cahier (§9) : revenus 3 500,00 ; charges 2 067,68 ; budgets 910,00 ; épargne 200,00. */
export function jeuCommun(): { regles: RegleRecurrente[]; budgets: Centimes } {
  return {
    regles: [
      mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28),
      mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5),
      mensuelle('credit-voiture', 'credit', 'Crédit voiture', E('250,00'), 5),
      mensuelle('edf', 'charge', 'EDF', E('90,00'), 12),
      mensuelle('mutuelle', 'charge', 'Mutuelle', E('82,70'), 10),
      mensuelle('assurance-auto', 'charge', 'Assurance auto', E('95,00'), 15),
      mensuelle('internet', 'charge', 'Internet', E('39,99'), 20),
      mensuelle('telephone', 'charge', 'Téléphone', E('19,99'), 20),
      mensuelle('cantine', 'charge', 'Cantine', E('390,00'), 3),
      mensuelle('epargne', 'epargne', 'Épargne prévue', E('200,00'), 28),
    ],
    budgets: E('910,00'),
  };
}

/** « Jeu de départ couple » : charges 1 950,00 le 5 ; budgets 700,00 ; épargne 150,00 ; Alice 1 900,00 le 26 ; Bob 1 500,00 en fin de mois. */
export function jeuCouple(): { regles: RegleRecurrente[]; budgets: Centimes } {
  return {
    regles: [
      mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26, { precision: 'approximatif', personne: 'Alice' }),
      mensuelle('bob', 'revenu', 'Salaire de Bob', E('1 500,00'), 31, { precision: 'approximatif', personne: 'Bob' }),
      mensuelle('loyer', 'charge', 'Loyer et charges', E('1 950,00'), 5),
      mensuelle('epargne', 'epargne', 'Épargne prévue', E('150,00'), 28),
    ],
    budgets: E('700,00'),
  };
}

/** Versements réels du jeu « couple » (2027), tous « complets ». */
export function versementsCouple(): { versement: Versement; statut: StatutEcheance }[] {
  return [
    recu('alice', '2027-01-26', '2027-01-26', E('1 874,50')),
    recu('bob', '2027-01-31', '2027-01-30', E('1 480,00')),
    recu('alice', '2027-02-26', '2027-02-26', E('2 010,10')),
    recu('bob', '2027-02-28', '2027-03-02', E('1 512,30')),
    recu('alice', '2027-03-26', '2027-03-27', E('1 905,00')),
    recu('bob', '2027-03-31', '2027-03-29', E('1 495,00')),
  ];
}
