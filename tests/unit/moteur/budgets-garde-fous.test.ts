import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleEcheance, ErreurMoteur, NATURES_DES_MONTANTS, type Budget, type FaitsBudgets } from '../../../src/engine/index';
import { E, faits, mensuelle } from './aides';
import { bilanDu, budget, budgetsJeuDeDepart, calculerB, depense, faitsJeuDeDepart, ligneDe } from './aides-budgets';

// Temps 2B-1 : garde-fous. (1) « Un budget n'est pas un compte » : aucun solde bancaire, aucun montant calculé présenté comme de
// l'argent présent sur un compte. (2) Des faits invalides sont REFUSÉS avec un message clair, jamais corrigés en silence.
// (3) Le moteur reste pur et non branché (les contrôles du temps 2A, dans garde-fous.test.ts, s'appliquent à tous ses fichiers).

const racine = new URL('../../../', import.meta.url).pathname;
const sources = readdirSync(join(racine, 'src', 'engine'))
  .filter((nom) => nom.endsWith('.ts'))
  .map((nom) => ({ nom, texte: readFileSync(join(racine, 'src', 'engine', nom), 'utf-8') }));

function sansCommentaires(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
}

describe('2B-1 — un budget n\'est pas un compte (R4.14, point 6)', () => {
  it('aucune formule du moteur ne présente un montant calculé comme de l\'argent « en banque », « sur ton compte » ou « présent sur un compte »', () => {
    for (const { nom, texte } of sources) {
      const code = sansCommentaires(texte);
      expect(/en banque|sur (votre|ton|le) compte|argent présent|solde bancaire/i.test(code), nom).toBe(false);
    }
  });

  it('chaque montant du résultat porte sa nature : réservation, réservation confirmée, calculé d\'après les saisies, saisi', () => {
    expect(NATURES_DES_MONTANTS).toEqual({
      dotation: 'reservation',
      cumule: 'reservation',
      disponible: 'reservation',
      reellementDisponible: 'reservation-confirmee',
      restant: 'reservation',
      resteLibre: 'calcule-d-apres-les-saisies',
      depenses: 'saisi',
    });
    const f = faitsJeuDeDepart();
    const r = calculerB(f, { budgets: budgetsJeuDeDepart() });
    for (const p of r.periodes) {
      expect(p.budgets.natures).toEqual(NATURES_DES_MONTANTS);
    }
  });

  it('le moteur ne reçoit aucun solde bancaire : tout champ inconnu (solde, méthode, profil…) est refusé, jamais ignoré', () => {
    const f = faitsJeuDeDepart();
    for (const champ of ['solde', 'soldeBancaire', 'soldeDuCompte', 'compte', 'methode', 'profil', 'age']) {
      expect(() => calculerB(f, { budgets: [], [champ]: 100 } as unknown as FaitsBudgets), champ).toThrow(ErreurMoteur);
    }
  });

  it('un budget « disponible » de 1 000,00 € ne dit rien de l\'argent d\'un compte : les mêmes faits donnent les mêmes montants, quel que soit le compte', () => {
    const f = faitsJeuDeDepart();
    const r = calculerB(f, { budgets: [budget('courses', E('500,00'), ['courses'])] });
    expect(ligneDe(r, '2027-02-01', 'courses').disponible).toBe(E('1 000,00')); // 500 de dotation + 500 de cumulé : une comptabilité
    expect(ligneDe(r, '2027-02-01', 'courses').reellementDisponible).toBe(E('500,00')); // confirmé par les dépenses saisies, pas par une banque
  });
});

describe('2B-1 — des faits invalides sont refusés avec un message clair', () => {
  const f = faitsJeuDeDepart();
  const refuse = (b: FaitsBudgets, message: RegExp): void => {
    expect(() => calculerB(f, b)).toThrow(ErreurMoteur);
    expect(() => calculerB(f, b)).toThrow(message);
  };
  const courses = (supplement: Partial<Budget> = {}): Budget => ({ ...budget('courses', E('500,00'), ['courses']), ...supplement });

  it('budgets : identifiant en double, dotation négative ou non entière, aucune dotation, début sans dotation, archivage avant le début', () => {
    refuse({ budgets: [courses(), courses()] }, /présent deux fois/);
    refuse({ budgets: [courses({ dotations: [{ dateEffet: '2027-01-01', montant: -1 }] })] }, /négative/);
    refuse({ budgets: [courses({ dotations: [{ dateEffet: '2027-01-01', montant: 10.5 }] })] }, /entier|centimes/i);
    refuse({ budgets: [courses({ dotations: [] })] }, /aucune dotation/);
    refuse({ budgets: [courses({ dotations: [{ dateEffet: '2027-02-01', montant: E('500,00') }] })] }, /doit avoir une dotation/);
    refuse({ budgets: [courses({ archiveLe: '2027-01-01' })] }, /archivé avant/);
    refuse({ budgets: [courses({ categories: [{ categorie: 'courses', depuis: '2027-03-01', jusqua: '2027-02-01' }] })] }, /se termine avant de commencer/);
    refuse({ budgets: [courses({ debut: '2027-13-01' })] }, /date invalide/);
  });

  it('dépenses : montant nul, négatif ou non entier, aucune part, date invalide, instant invalide, identifiant en double, part en double', () => {
    const base = (d: ReturnType<typeof depense>): FaitsBudgets => ({ budgets: budgetsJeuDeDepart(), depenses: [d] });
    refuse(base(depense('d', '2027-01-10', 0, 'courses')), /positive/);
    refuse(base(depense('d', '2027-01-10', -500, 'courses')), /positive/);
    refuse(base(depense('d', '2027-01-10', 12.5, 'courses')), /entier|centimes/i);
    refuse(base({ id: 'd', date: '2027-01-10', libelle: 'd', parts: [] }), /aucune part/);
    refuse(base(depense('d', '2027-02-30', 100, 'courses')), /date invalide/);
    refuse(base(depense('d', '2027-01-10', 100, 'courses', { modifieeLe: '2027-01-10 10:00' })), /heure universelle/);
    refuse({ budgets: [], depenses: [depense('d', '2027-01-10', 100, 'courses'), depense('d', '2027-01-11', 100, 'courses')] }, /présente deux fois/);
    refuse({ budgets: [], depenses: [{ id: 'd', date: '2027-01-10', libelle: 'd', parts: [{ id: 'p', categorie: null, montant: 100 }, { id: 'p', categorie: null, montant: 200 }] }] }, /présente deux fois/);
  });

  it('une part ne paie que l\'échéance d\'une charge ou d\'un crédit : jamais un revenu, jamais une clé inconnue', () => {
    const pour = (cle: string): FaitsBudgets => ({ budgets: [], depenses: [{ id: 'd', date: '2027-01-10', libelle: 'd', parts: [{ categorie: null, montant: 100, echeanceCle: cle }] }] });
    refuse(pour(cleEcheance('salaire', '2027-01-28')), /charge ou d'un crédit/);
    refuse(pour('nimporte quoi'), /charge ou d'un crédit/);
    refuse(pour(cleEcheance('inconnue', '2027-01-28')), /charge ou d'un crédit/);
  });

  it('confirmations : période inconnue, couverture hors de la période, instant invalide', () => {
    const avec = (c: { periodeDebut: string; jusquau: string; faiteLe: string }): FaitsBudgets => ({ budgets: [], confirmations: [{ id: 'c', ...c }] });
    refuse(avec({ periodeDebut: '2027-01-15', jusquau: '2027-01-31', faiteLe: '2027-02-01T08:00:00Z' }), /début d'une période/);
    refuse(avec({ periodeDebut: '2027-01-01', jusquau: '2027-02-15', faiteLe: '2027-02-01T08:00:00Z' }), /après la fin de sa période/);
    refuse(avec({ periodeDebut: '2027-01-01', jusquau: '2026-12-31', faiteLe: '2027-02-01T08:00:00Z' }), /avant le début/);
    refuse(avec({ periodeDebut: '2027-01-01', jusquau: '2027-01-31', faiteLe: 'demain' }), /heure universelle/);
  });

  it('un rattachement refusé ne modifie rien : les faits reçus ne sont jamais modifiés par les choix de l\'utilisateur', () => {
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('d', '2027-03-14', E('94,10'), 'energie')] };
    const avant = JSON.stringify([f, b]);
    const calculs = calculerB(f, b);
    expect(calculs.rapprochementsDepenses).toHaveLength(1);
    expect(JSON.stringify([f, b])).toBe(avant);
  });

  it('une règle sans catégorie ne fait plus passer un double comptage en silence : la période est « à vérifier » (K18), plus aucun reste libre trompeur (vérification du 9 décembre 2026)', () => {
    const sansCategorie = faits({ regles: [mensuelle('edf', 'charge', 'EDF', E('90,00'), 12), mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28)] });
    const b: FaitsBudgets = { budgets: [], depenses: [depense('d', '2027-03-14', E('94,10'), 'energie')] };
    const r = calculerB(sansCategorie, b);
    expect(bilanDu(r, '2027-03-01').incoherences.map((k) => k.code)).toContain('K18');
    expect(bilanDu(r, '2027-03-01').resteLibre).toBeNull();
  });
});
