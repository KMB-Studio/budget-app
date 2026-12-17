// 2C-3 : le report et le calcul des budgets utilisent les mêmes morceaux.
// Les clés internes distinguent une somme issue d'un budget et une somme propre.
// Une déclaration de solde d'épargne n'intervient jamais ici.
import { etapesReport } from './report.ts';
import { ErreurMoteur } from './erreurs.ts';
import type { DateCivile } from './dates.ts';
import type { Morceau } from './deplacements.ts';
import type { Centimes } from './types.ts';
import type { OrigineSomme } from './budgets-types.ts';
import type { ResultatFiabilite } from './fiabilite-types.ts';
import type { FaitsReport, OptionsReport, PartReport } from './report-types.ts';

// Les rangs sont ordonnés d'abord par période, puis par nature.
// Ces clés ne sont jamais exposées dans le résultat ni stockées dans les faits.
const BUDGET = 0;
const REPORTE_NON_CONFIRME = 1;
const REPORTE_SUR = 2;
const PROPRE = 3;
const NATURES = 4;
const cle = (rang: number, nature: number): number => rang * NATURES + nature;
const rangDe = (m: Morceau): number => Math.floor(m.origine / NATURES);
const natureDe = (m: Morceau): number => m.origine % NATURES;

export class PontOriginesReport {
  private readonly debuts: DateCivile[];
  private readonly index: Map<DateCivile, number>;
  private readonly datesDeclarations: readonly (DateCivile | undefined)[];
  private readonly certainesParRang: readonly boolean[];
  private readonly etapes: ReturnType<typeof etapesReport>;
  private etape: ReturnType<ReturnType<typeof etapesReport>['next']>;
  private indexEntrant = new Map<number, Centimes>();

  readonly partitions = new Map<DateCivile, readonly PartReport[]>();

  constructor(base: ResultatFiabilite, faits: FaitsReport, options: OptionsReport) {
    this.debuts = base.periodes.map(p => p.periode.debut);
    this.index = new Map(this.debuts.map((d,i) => [d,i]));
    // Les morceaux portent déjà un rang numérique : les recherches de statut
    // les plus fréquentes ne nécessitent plus de retrouver leur date dans une Map.
    this.datesDeclarations = base.periodes.map(p=>p.report.declaration?.faiteLe.slice(0,10));
    this.certainesParRang = base.periodes.map(p=>p.fiabiliteDetaillee.propre.niveau==='certain');
    this.etapes = etapesReport(base, faits, { ...options, periodesCertaines: this.debuts.filter((_d,i)=>this.certainesParRang[i]) });
    this.etape = this.etapes.next();
  }

  cleBudget(rang: number): number { return cle(rang, BUDGET); }
  clePropre(rang: number): number { return cle(rang, PROPRE); }
  debut(m: Morceau): DateCivile {
    const d = this.debuts[rangDe(m)];
    if (d === undefined) throw new ErreurMoteur('Origine du report inconnue.');
    return d;
  }

  /** Au changement de période, un montant propre suit R-C2 et une somme d'un budget suit M6. */
  sureAuReport(m: Morceau, suresBudgets: readonly boolean[]): boolean {
    const rang = rangDe(m);
    if (this.debuts[rang] === undefined) throw new ErreurMoteur('Origine du report inconnue.');
    switch (natureDe(m)) {
      case REPORTE_NON_CONFIRME: return false;
      case REPORTE_SUR: return true;
      case PROPRE: return this.datesDeclarations[rang] !== undefined || this.certainesParRang[rang] === true;
      default: return this.datesDeclarations[rang] !== undefined || suresBudgets[rang] === true;
    }
  }

  sureDansPeriode(m: Morceau, actuel: number, suresBudgets: readonly boolean[]): boolean {
    return rangDe(m) === actuel || this.sureAuReport(m, suresBudgets);
  }

  /** R-C9 : une confirmation faite après un déplacement change son statut,
   * pas le choix des parts qui étaient non confirmées lorsque le mouvement a eu lieu.
   * Les mouvements n'ont pas d'heure : on ne distingue ici que les jours différents.
   */
  surePourOrdre(m: Morceau, actuel: number, suresBudgets: readonly boolean[], jour: DateCivile): boolean {
    const rang = rangDe(m);
    if (rang === actuel) return true;
    if (!this.sureAuReport(m,suresBudgets)) return false;
    const dateDeclaration = this.datesDeclarations[rang];
    if (dateDeclaration === undefined || dateDeclaration <= jour) return true;
    return natureDe(m) === BUDGET && suresBudgets[rang] === true;
  }

  commencer(debut: DateCivile): Morceau[] {
    if (this.etape.done || this.etape.value.debut !== debut) {
      throw new ErreurMoteur('Le calendrier des origines et celui du report diffèrent.');
    }
    const entrants = this.etape.value.entrant
      .filter(p => p.montant > 0 && (p.statut === 'sur' || p.statut === 'non-confirme'))
      .map(p => {
        const rang = this.index.get(p.origine);
        if (rang === undefined) throw new ErreurMoteur('Une part du report a une période inconnue.');
        return { origine: cle(rang, p.statut === 'sur' ? REPORTE_SUR : REPORTE_NON_CONFIRME), montant: p.montant };
      });
    this.indexEntrant = new Map(entrants.map(m => [m.origine,m.montant]));
    return entrants;
  }

  /** Le champ historique du budget porte les sommes entrées pendant la période,
   * pas le stock hérité déjà présenté séparément dans le report.
   */
  nonConfirmeNouveau(morceaux: readonly Morceau[], estSure: (m: Morceau) => boolean): Centimes {
    return morceaux.filter(m => !estSure(m)).reduce((n,m) => n + Math.max(0, m.montant - (this.indexEntrant.get(m.origine) ?? 0)), 0);
  }

  terminer(debut: DateCivile, morceaux: readonly Morceau[], suresBudgets: readonly boolean[]): void {
    if (this.etape.done || this.etape.value.debut !== debut) throw new ErreurMoteur('Origines du report : période inattendue.');
    const { entrant, entrantInconnu } = this.etape.value;
    const partition = entrantInconnu ? undefined : [
      // Une somme à vérifier ou un déficit demeure dans le report et n'est jamais prêté à un mouvement.
      ...entrant.filter(p => p.statut === 'a-verifier' || p.statut === 'deficit'),
      ...morceaux.map((m): PartReport => ({ origine: this.debut(m), montant: m.montant, statut: this.sureAuReport(m, suresBudgets) ? 'sur' : 'non-confirme' })),
    ];
    if (partition !== undefined) this.partitions.set(debut,partition);
    this.etape = this.etapes.next(partition);
  }

  lireOrigines(morceaux: readonly Morceau[], estSure: (m: Morceau) => boolean): OrigineSomme[] {
    const origines = new Map<string, OrigineSomme>();
    for (const m of morceaux) {
      const periodeDebut = this.debut(m);
      const statut = estSure(m) ? 'sur' : 'non-confirme';
      const k = `${periodeDebut}|${statut}`;
      const ancien = origines.get(k);
      origines.set(k, { periodeDebut, statut, montant: (ancien?.montant ?? 0) + m.montant });
    }
    return [...origines.values()].sort((a,b) => a.periodeDebut.localeCompare(b.periodeDebut) || Number(a.statut !== 'sur') - Number(b.statut !== 'sur'));
  }
}
