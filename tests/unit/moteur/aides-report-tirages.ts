import {
  calculerBilansAvecBudgets,
  type Centimes,
  type Deplacement,
  type Depense,
  type FaitsBudgets,
  type FaitsMoteur,
  type FaitsReport,
  type MotifDeclaration,
  type MotifDeficitNonReporte,
  type OptionsCalcul,
  type ResultatBudgets,
} from '../../../src/engine/index';
import { budgetsJeuDeDepart, depense, faitsJeuDeDepart } from './aides-budgets';
import { deplacement, EPARGNE, RESTE_LIBRE } from './aides-deplacements';
import { declaration, jusquaMois, MOIS, nonReporte } from './aides-report';

// Les tirages au hasard du lot 2C-1 : des « mondes » (faits des temps 2A et 2B) et des chaînes de faits de report. Ce fichier n'est pas un test.
// TOUTES les données sont inventées.

const INSTANTS = ['2027-12-01T10:00:00Z', '2027-12-01T10:00:00Z', '2027-12-02T09:00:00Z', '2027-12-03T18:30:00Z'];
const MOTIFS_DECLARATION: MotifDeclaration[] = ['depenses-non-saisies', 'revenu-non-saisi', 'erreur-de-saisie', 'autre'];
const MOTIFS_NON_REPORTE: MotifDeficitNonReporte[] = ['couvert-autrement-hors-kombien', 'montant-saisi-par-erreur', 'autre'];

export const entier = (h: () => number, min: number, max: number): number => min + Math.floor(h() * (max - min + 1));
export const choisir = <T,>(h: () => number, liste: readonly T[]): T => liste[Math.floor(h() * liste.length)]!;
export const jour = (n: number): string => String(n).padStart(2, '0');

export interface Monde {
  f: FaitsMoteur;
  b: FaitsBudgets;
  options: OptionsCalcul;
  budgets: ResultatBudgets;
  debuts: string[];
}

export function tirerMonde(h: () => number, numero: number): Monde {
  const mois = entier(h, 3, 8);
  const depenses: Depense[] = [];
  const deplacements: Deplacement[] = [];
  for (let m = 1; m <= mois; m++) {
    const mm = jour(m);
    if (h() < 0.5) depenses.push(depense(`h${numero}-${m}`, `2027-${mm}-${jour(entier(h, 2, 27))}`, entier(h, 1_000, 70_000), 'divers'));
    if (h() < 0.15) depenses.push(depense(`c${numero}-${m}`, `2027-${mm}-${jour(entier(h, 2, 27))}`, entier(h, 2_000, 60_000), 'courses'));
    if (h() < 0.25) deplacements.push(deplacement(`v${numero}-${m}`, `2027-${mm}-${jour(entier(h, 2, 27))}`, entier(h, 5_000, 50_000), RESTE_LIBRE, EPARGNE));
    if (h() < 0.15) deplacements.push(deplacement(`a${numero}-${m}`, `2027-${mm}-${jour(entier(h, 2, 27))}`, entier(h, 2_000, 30_000), EPARGNE, RESTE_LIBRE));
  }
  const base = faitsJeuDeDepart();
  const f: FaitsMoteur =
    h() < 0.25
      ? {
          ...base,
          completude: {
            revenus: 'complete',
            charges: [
              { etat: 'complete', depuis: '2020-01-01' },
              { etat: 'a-completer', depuis: MOIS(entier(h, 2, mois)) },
              { etat: 'complete', depuis: MOIS(Math.min(mois + 1, 12)) },
            ],
            epargne: 'complete',
            budgets: 'complete',
          },
        }
      : base;
  const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses, deplacements };
  const options = jusquaMois(mois);
  const budgets = calculerBilansAvecBudgets(f, b, options);
  return { f, b, options, budgets, debuts: budgets.periodes.map((p) => p.periode.debut) };
}

export function tirerFaitsReport(h: () => number, debuts: readonly string[], prefixe: string): FaitsReport {
  let compteur = 0;
  const declarations = [];
  const traitementsDeficit = [];
  const confirmationsEcart = [];
  for (const debut of debuts) {
    if (h() < 0.25) {
      const nombre = 1 + (h() < 0.3 ? 1 : 0) + (h() < 0.1 ? 1 : 0);
      for (let i = 0; i < nombre; i++) {
        const montant: Centimes = entier(h, -50_000, 120_000);
        const tirage = h();
        const ajustement: Centimes | null = tirage < 0.4 ? null : tirage < 0.55 ? 0 : entier(h, -15_000, 15_000) || 1;
        declarations.push(
          declaration(`${prefixe}d${compteur++}`, debut, montant, ajustement, {
            motif: ajustement === null || ajustement === 0 ? null : choisir(h, MOTIFS_DECLARATION),
            faiteLe: choisir(h, INSTANTS),
            ...(h() < 0.2 ? { annulee: true } : {}),
          }),
        );
      }
    }
    if (h() < 0.2) {
      const nombre = 1 + (h() < 0.2 ? 1 : 0);
      for (let i = 0; i < nombre; i++) {
        traitementsDeficit.push(nonReporte(`${prefixe}n${compteur++}`, debut, entier(h, 1, 40_000), choisir(h, MOTIFS_NON_REPORTE), h() < 0.15 ? true : undefined));
      }
    }
    if (h() < 0.2) {
      confirmationsEcart.push({ id: `${prefixe}c${compteur++}`, periodeDebut: debut, ...(h() < 0.15 ? { annulee: true } : {}) });
    }
  }
  if (h() < 0.04) {
    declarations.push(declaration(`${prefixe}hors`, choisir(h, ['2026-05-01', MOIS(12)]), entier(h, 0, 50_000), null));
  }
  return { declarations, traitementsDeficit, confirmationsEcart };
}

export const melanger = <T,>(h: () => number, liste: readonly T[]): T[] => {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(h() * (i + 1));
    [copie[i], copie[j]] = [copie[j]!, copie[i]!];
  }
  return copie;
};

