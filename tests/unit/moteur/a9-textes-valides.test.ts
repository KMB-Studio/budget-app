import { describe, expect, it } from 'vitest';
import type { PaiementAnticipe, RealiteDuFait } from '../../../src/engine/index';
import { calculerAu, LE_22, LE_23, LE_24, mois, SANS_CONFIRMATION } from './aides-anticipes';
import { E, FAITS_TYPES, marqueur, REALITE, type FaitType } from './aides-revision';

// D-C32 — les TEXTES de l'avertissement A9 (« ce paiement est noté comme déjà fait, mais il n'est pas confirmé »), VALIDÉS par le propriétaire le 16 décembre 2026
// (15 h 11 UTC : les cinq textes du 9.1 du programme) ; le texte (6) (raison « revision-modifiee ») est le seul texte NOUVEAU, validé le 16 décembre 2026 (15 h 29 UTC).
// Règles de rédaction : une information et une invitation, jamais un refus ; trois phrases courtes ; aucune pression de temps ; jamais « disponible », « en banque »
// ni « solde » ; « votre argent restant à ce jour » (un montant calculé d'après les saisies). Les variantes par nature (paiement, rentrée, déplacement,
// remboursement) ne changent que le nom et l'accord : elles sont DÉRIVÉES des textes validés (à confirmer par le propriétaire pour la rentrée, le déplacement et le
// remboursement). Tests écrits AVANT le code. Dates et montants : un exemple inventé (assurance de 95,00 € du 22 janvier 2027, calcul le 22 janvier 2027).

type Raison = 'non-confirme' | 'confirmation-avant-la-date' | 'confirmation-apres-le-calcul' | 'modifie-depuis-la-confirmation' | 'realite-modifiee' | 'revision-modifiee';
const RAISONS: readonly Raison[] = ['non-confirme', 'confirmation-avant-la-date', 'confirmation-apres-le-calcul', 'modifie-depuis-la-confirmation', 'realite-modifiee', 'revision-modifiee'];

/** Les six textes VALIDÉS, mot pour mot, pour « le paiement de 95,00 € du 22 janvier 2027 » (le calcul du texte (3) est fait le 23 janvier, la confirmation le 24). */
const TEXTES_PAIEMENT: Record<Raison, string> = {
  'non-confirme':
    'Le paiement de 95,00 € du 22 janvier 2027 est noté comme déjà fait, mais il n\'est pas confirmé. Il n\'est pas compté dans votre argent restant à ce jour. Vous pourrez le confirmer quand il aura eu lieu.',
  'confirmation-avant-la-date':
    'Vous avez confirmé ce paiement de 95,00 € (22 janvier 2027) avant le jour du paiement : cela ne compte pas. Il n\'est pas compté dans votre argent restant à ce jour. Vous pourrez le confirmer de nouveau à partir du 22 janvier 2027.',
  'confirmation-apres-le-calcul':
    'Vous avez confirmé ce paiement de 95,00 € (22 janvier 2027) à une date (le 24 janvier 2027) qui vient après le jour de ce calcul : elle ne compte pas encore. Il n\'est pas compté dans votre argent restant à ce jour.',
  'modifie-depuis-la-confirmation':
    'Ce paiement du 22 janvier 2027 a changé depuis votre confirmation (montant ou date). Il faut le confirmer de nouveau. En attendant, il n\'est pas compté dans votre argent restant à ce jour.',
  'realite-modifiee':
    'Ce paiement n\'est plus le même qu\'au moment de votre confirmation (par exemple, sa nature ou son sens a changé). Il faut le confirmer de nouveau. En attendant, il n\'est pas compté dans votre argent restant à ce jour.',
  'revision-modifiee':
    'Ce paiement du 22 janvier 2027 a été modifié depuis votre confirmation. Il faut le confirmer de nouveau. En attendant, il n\'est pas compté dans votre argent restant à ce jour.',
};

interface Mots {
  /** « le paiement », « la rentrée »… */
  nom: string;
  feminin: boolean;
  /** « fait », « reçue », « reçu » */
  participe: string;
  /** « quand il aura eu lieu » ou « quand vous l'aurez reçu(e) » */
  quand: string;
  /** « du paiement », « de la rentrée », « du déplacement », « du remboursement » */
  jourDu: string;
}

const MOTS: Record<FaitType['nature'], Mots> = {
  charge: { nom: 'paiement', feminin: false, participe: 'fait', quand: 'il aura eu lieu', jourDu: 'du paiement' },
  epargne: { nom: 'paiement', feminin: false, participe: 'fait', quand: 'il aura eu lieu', jourDu: 'du paiement' },
  depense: { nom: 'paiement', feminin: false, participe: 'fait', quand: 'il aura eu lieu', jourDu: 'du paiement' },
  revenu: { nom: 'rentrée', feminin: true, participe: 'reçue', quand: 'vous l\'aurez reçue', jourDu: 'de la rentrée' },
  rentree: { nom: 'rentrée', feminin: true, participe: 'reçue', quand: 'vous l\'aurez reçue', jourDu: 'de la rentrée' },
  remboursement: { nom: 'remboursement', feminin: false, participe: 'reçu', quand: 'vous l\'aurez reçu', jourDu: 'du remboursement' },
  deplacement: { nom: 'déplacement', feminin: false, participe: 'fait', quand: 'il aura eu lieu', jourDu: 'du déplacement' },
};

/** Toutes les dates de ces tests sont en janvier 2027. */
const libelleDate = (date: string): string => `${Number(date.slice(8))} janvier 2027`;
const euros = (c: number): string => `${Math.trunc(c / 100)},${String(c % 100).padStart(2, '0')} €`;

/** Le texte attendu : les textes validés, dont seuls le nom et l'accord changent. */
function texteAttendu(fx: FaitType, raison: Raison): string {
  const m = MOTS[fx.nature];
  const le = m.feminin ? 'La' : 'Le';
  const il = m.feminin ? 'Elle' : 'Il';
  const ilMinuscule = il.toLowerCase();
  const compte = m.feminin ? 'comptée' : 'compté';
  const ce = m.feminin ? 'cette' : 'ce';
  const confirme = m.feminin ? 'confirmée' : 'confirmé';
  const laLe = m.feminin ? 'la' : 'le';
  const montant = euros(fx.montant);
  const date = libelleDate(fx.date);
  const dernier = `${il} n'est pas ${compte} dans votre argent restant à ce jour.`;
  switch (raison) {
    case 'non-confirme':
      return `${le} ${m.nom} de ${montant} du ${date} est noté${m.feminin ? 'e' : ''} comme déjà ${m.participe}, mais ${ilMinuscule} n'est pas ${confirme}. ${dernier} Vous pourrez ${laLe} confirmer quand ${m.quand}.`;
    case 'confirmation-avant-la-date':
      return `Vous avez confirmé ${ce} ${m.nom} de ${montant} (${date}) avant le jour ${m.jourDu} : cela ne compte pas. ${dernier} Vous pourrez ${laLe} confirmer de nouveau à partir du ${date}.`;
    case 'confirmation-apres-le-calcul':
      return `Vous avez confirmé ${ce} ${m.nom} de ${montant} (${date}) à une date (le ${libelleDate(LE_24)}) qui vient après le jour de ce calcul : elle ne compte pas encore. ${dernier}`;
    case 'modifie-depuis-la-confirmation':
      return `${ce === 'cette' ? 'Cette' : 'Ce'} ${m.nom} du ${date} a changé depuis votre confirmation (montant ou date). Il faut ${laLe} confirmer de nouveau. En attendant, ${ilMinuscule} n'est pas ${compte} dans votre argent restant à ce jour.`;
    case 'realite-modifiee':
      return `${ce === 'cette' ? 'Cette' : 'Ce'} ${m.nom} n'est plus ${m.feminin ? 'la même' : 'le même'} qu'au moment de votre confirmation (par exemple, sa nature ou son sens a changé). Il faut ${laLe} confirmer de nouveau. En attendant, ${ilMinuscule} n'est pas ${compte} dans votre argent restant à ce jour.`;
    case 'revision-modifiee':
      return `${ce === 'cette' ? 'Cette' : 'Ce'} ${m.nom} du ${date} a été modifié${m.feminin ? 'e' : ''} depuis votre confirmation. Il faut ${laLe} confirmer de nouveau. En attendant, ${ilMinuscule} n'est pas ${compte} dans votre argent restant à ce jour.`;
  }
}

/** Le marqueur qui produit chaque raison pour ce fait (et la date du calcul qui la rend possible). */
function marqueurPour(fx: FaitType, raison: Raison): { paiementAnticipe: PaiementAnticipe; aujourdhui: string } {
  const autre: RealiteDuFait = fx.realite.nature === 'charge' ? REALITE.revenu : REALITE.charge;
  const base = { faiteLe: fx.date, montant: fx.montant, dateDuFait: fx.date, realite: fx.realite };
  switch (raison) {
    case 'non-confirme':
      return { paiementAnticipe: SANS_CONFIRMATION, aujourdhui: LE_22 };
    case 'confirmation-avant-la-date':
      return { paiementAnticipe: marqueur({ ...base, faiteLe: fx.veille }), aujourdhui: LE_22 };
    case 'confirmation-apres-le-calcul':
      return { paiementAnticipe: marqueur({ ...base, faiteLe: LE_24 }), aujourdhui: LE_23 };
    case 'modifie-depuis-la-confirmation':
      return { paiementAnticipe: marqueur({ ...base, montant: fx.montant + E('1,00') }), aujourdhui: LE_22 };
    case 'realite-modifiee':
      return { paiementAnticipe: marqueur({ ...base, realite: autre }), aujourdhui: LE_22 };
    case 'revision-modifiee':
      return { paiementAnticipe: marqueur({ ...base, revisionFinanciere: 1 }, 2), aujourdhui: LE_22 };
  }
}

const a9 = (fx: FaitType, raison: Raison) => {
  const { paiementAnticipe, aujourdhui } = marqueurPour(fx, raison);
  return mois(calculerAu(aujourdhui, fx.options(paiementAnticipe)), 1).fiabiliteDetaillee.avertissements.filter((a) => a.code === ('A9' as string));
};

describe('D-C32 — les six textes validés, mot pour mot, pour un paiement (assurance de 95,00 € du 22 janvier 2027)', () => {
  const paiement = FAITS_TYPES.find((fx) => fx.nature === 'charge')!;

  it.each(RAISONS.map((r) => [r] as const))('raison « %s »', (raison) => {
    const avertissements = a9(paiement, raison);
    expect(avertissements).toHaveLength(1);
    expect(avertissements[0]!.message).toBe(TEXTES_PAIEMENT[raison]);
  });

  it('le gabarit des variantes redonne EXACTEMENT les six textes validés du paiement (donc les variantes ne changent que le nom et l\'accord)', () => {
    for (const raison of RAISONS) {
      expect(texteAttendu(paiement, raison)).toBe(TEXTES_PAIEMENT[raison]);
    }
  });
});

describe('D-C32 — chaque nature de fait a son nom et son accord (paiement, rentrée, déplacement, remboursement), pour chacune des six raisons', () => {
  it.each(FAITS_TYPES.map((fx) => [fx.nom, fx] as const))('%s', (_nom, fx) => {
    for (const raison of RAISONS) {
      const avertissements = a9(fx, raison);
      expect(avertissements, raison).toHaveLength(1);
      expect(avertissements[0]!.message, raison).toBe(texteAttendu(fx, raison));
    }
  });

  it('une rentrée et un revenu s\'accordent au féminin (« Elle n\'est pas comptée »), jamais « Il n\'est pas compté » ; les autres au masculin', () => {
    for (const fx of FAITS_TYPES) {
      const feminin = MOTS[fx.nature].feminin;
      for (const raison of RAISONS) {
        const message = a9(fx, raison)[0]!.message;
        expect(/Elle n'est pas comptée|elle n'est pas comptée/.test(message), `${fx.nom} ${raison}`).toBe(feminin);
        expect(/Il n'est pas compté|il n'est pas compté/.test(message), `${fx.nom} ${raison}`).toBe(!feminin);
      }
    }
  });
});

describe('D-C32 — jamais d\'incitation, de pression ni de mot interdit ; les données de l\'avertissement restent celles de la correction D-C29', () => {
  it('aucun texte ne contient « disponible », « en banque », « solde », ni urgence ou pression de temps', () => {
    for (const fx of FAITS_TYPES) {
      for (const raison of RAISONS) {
        const { message } = a9(fx, raison)[0]!;
        expect(message, `${fx.nom} ${raison}`).not.toMatch(/disponible|en banque|solde|urgent|vite|immédiat|dépêch|!|maintenant|dernier délai/i);
        expect(message, `${fx.nom} ${raison}`).toMatch(/confirm/i);
        expect(message, `${fx.nom} ${raison}`).toMatch(/argent restant à ce jour/);
      }
    }
  });

  it('chaque avertissement garde ses données : référence, date, nature et raison (le code reste A9, la période celle du fait)', () => {
    for (const fx of FAITS_TYPES) {
      for (const raison of RAISONS) {
        const [a] = a9(fx, raison);
        expect(a).toMatchObject({ code: 'A9', periode: '2027-01-01', donnees: { reference: fx.id, dateReelle: fx.date, nature: fx.nature, raison } });
      }
    }
  });

  it('le texte (6) ne dit pas « (montant ou date) » : ce serait faux (le motif est le numéro de révision, pas le montant ni la date)', () => {
    for (const fx of FAITS_TYPES) {
      expect(a9(fx, 'revision-modifiee')[0]!.message).not.toMatch(/montant ou date/);
    }
  });

  it('le texte (5) ne cite aucune date ni aucun montant (la nature ou le sens a changé, le reste est le même)', () => {
    for (const fx of FAITS_TYPES) {
      expect(a9(fx, 'realite-modifiee')[0]!.message).not.toMatch(/\d/);
    }
  });
});
