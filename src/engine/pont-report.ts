// 2C-3 : le report et le calcul des budgets utilisent les mêmes morceaux.
// Les clés internes distinguent une somme issue d'un budget et une somme propre.
// Une déclaration de solde d'épargne n'intervient jamais ici.
import { etapesReport } from './report.ts';
import { ErreurMoteur } from './erreurs.ts';
import type { DateCivile } from './dates.ts';
import { fusionnerMorceaux, sommeMorceaux, type Morceau } from './deplacements.ts';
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
const natureDe = (m: Morceau): number => m.origine % NATURES;

export class PontOriginesReport {
  private readonly debuts: DateCivile[];
  // Un morceau en attente d'une déclaration soutenue conserve son origine
  // propre et, séparément, le rang du bloc public auquel il appartient.
  private readonly pas: number;
  private ombres = new Map<number, { morceaux: Morceau[]; ajustement: Centimes }>();
  private readonly index: Map<DateCivile, number>;
  private readonly datesDeclarations: readonly (DateCivile | undefined)[];
  private readonly certainesParRang: readonly boolean[];
  private readonly etapes: ReturnType<typeof etapesReport>;
  private etape: ReturnType<ReturnType<typeof etapesReport>['next']>;
  private indexEntrant = new Map<number, Centimes>();

  readonly partitions = new Map<DateCivile, readonly PartReport[]>();

  constructor(base: ResultatFiabilite, faits: FaitsReport, options: OptionsReport) {
    this.debuts = base.periodes.map(p => p.periode.debut);
    this.pas = (this.debuts.length+1)*NATURES;
    this.index = new Map(this.debuts.map((d,i) => [d,i]));
    // Les morceaux portent déjà un rang numérique : les recherches de statut
    // les plus fréquentes ne nécessitent plus de retrouver leur date dans une Map.
    this.datesDeclarations = base.periodes.map(p=>p.report.declaration?.faiteLe.slice(0,10));
    this.certainesParRang = base.periodes.map(p=>p.fiabiliteDetaillee.propre.niveau==='certain');
    this.etapes = etapesReport(base, faits, { ...options, periodesCertaines: this.debuts.filter((_d,i)=>this.certainesParRang[i]) },true);
    this.etape = this.etapes.next();
  }

  private cle(rang: number,nature: number,groupe = -1): number {
    return rang*this.pas+(groupe+1)*NATURES+nature;
  }
  private rangDe(m: Morceau): number { return Math.floor(m.origine/this.pas); }
  private groupeDe(m: Morceau): number { return Math.floor((m.origine%this.pas)/NATURES)-1; }
  private sansGroupe(m: Morceau): Morceau { return {origine:this.cle(this.rangDe(m),natureDe(m)),montant:m.montant}; }
  cleBudget(rang: number): number { return this.cle(rang, BUDGET); }
  clePropre(rang: number): number { return this.cle(rang, PROPRE); }
  debut(m: Morceau): DateCivile {
    const d = this.debuts[this.rangDe(m)];
    if (d === undefined) throw new ErreurMoteur('Origine du report inconnue.');
    return d;
  }

  /** Au changement de période, un montant propre suit R-C2 et une somme d'un budget suit M6. */
  sureAuReport(m: Morceau, suresBudgets: readonly boolean[]): boolean {
    const rang = this.rangDe(m);
    if (this.debuts[rang] === undefined) throw new ErreurMoteur('Origine du report inconnue.');
    // Seuls les morceaux toujours au reste libre appartiennent au bloc
    // confirmé dans la lecture historique du report.
    if (this.groupeDe(m)>=0) return true;
    switch (natureDe(m)) {
      case REPORTE_NON_CONFIRME: return false;
      case REPORTE_SUR: return true;
      case PROPRE: return this.datesDeclarations[rang] !== undefined || this.certainesParRang[rang] === true;
      default: return this.datesDeclarations[rang] !== undefined || suresBudgets[rang] === true;
    }
  }

  sureDansPeriode(m: Morceau, actuel: number, suresBudgets: readonly boolean[]): boolean {
    return this.rangDe(m) === actuel || this.sureAuReport(m, suresBudgets);
  }

  /** R-C9 : une confirmation faite après un déplacement change son statut,
   * pas le choix des parts qui étaient non confirmées lorsque le mouvement a eu lieu.
   * Les mouvements n'ont pas d'heure : on ne distingue ici que les jours différents.
   */
  surePourOrdre(m: Morceau, actuel: number, suresBudgets: readonly boolean[], jour: DateCivile): boolean {
    const rang = this.rangDe(m);
    if (rang === actuel) return true;
    if (!this.sureAuReport(this.groupeDe(m)>=0 ? this.sansGroupe(m) : m,suresBudgets)) return false;
    const dateDeclaration = this.datesDeclarations[rang];
    if (dateDeclaration === undefined || dateDeclaration <= jour) return true;
    return natureDe(m) === BUDGET && suresBudgets[rang] === true;
  }

  commencer(debut: DateCivile): Morceau[] {
    if (this.etape.done || this.etape.value.debut !== debut) {
      throw new ErreurMoteur('Le calendrier des origines et celui du report diffèrent.');
    }
    const detail=this.etape.value.declarationPrecedente;
    if (detail!==undefined) {
      const groupe=this.index.get(detail.debut);
      if (groupe!==undefined && (this.datesDeclarations[groupe]??debut)>debut) {
        // Cas soutenu, sans écart ni déficit ; si un autre bloc en attente
        // intervient, sa propre chronologie demande un modèle plus général.
        const recouvrement=detail.avant.some(p=>this.ombres.has(this.index.get(p.origine)??-1));
        if(!recouvrement) {
          const ombre=detail.avant.map(p=>{
            const rang=this.index.get(p.origine);
            if(rang===undefined)throw new ErreurMoteur('Origine du report inconnue.');
            const nature=p.statut==='sur'?REPORTE_SUR:
              this.datesDeclarations[rang]!==undefined?PROPRE:REPORTE_NON_CONFIRME;
            return {origine:this.cle(rang,nature,groupe),montant:p.montant};
          });
          this.ombres.set(groupe,{morceaux:ombre,ajustement:detail.ajustement});
        }
      }
    }
    // Un bloc public qui ne correspond plus à son ombre (absorption,
    // écart ou recouvrement) ne peut pas être déroulé avec ce modèle.
    for(const [groupe,ombre] of this.ombres){
      const montant=sommeMorceaux(ombre.morceaux)+ombre.ajustement;
      if((this.datesDeclarations[groupe]??debut)<=debut || montant<=0 ||
        !this.etape.value.entrant.some(p=>p.origine===this.debuts[groupe]&&p.statut==='sur'&&p.montant===montant))this.ombres.delete(groupe);
    }
    const entrants = this.etape.value.entrant
      .filter(p => p.montant > 0 && (p.statut === 'sur' || p.statut === 'non-confirme'))
      .flatMap(p => {
        const rang = this.index.get(p.origine);
        if (rang === undefined) throw new ErreurMoteur('Une part du report a une période inconnue.');
        const ombre=this.ombres.get(rang);
        if(p.statut==='sur' && ombre!==undefined) return ombre.morceaux;
        return [{ origine: this.cle(rang, p.statut === 'sur' ? REPORTE_SUR : REPORTE_NON_CONFIRME), montant: p.montant }];
      });
    this.indexEntrant = new Map(entrants.map(m => [m.origine,m.montant]));
    return fusionnerMorceaux(entrants);
  }

  /** Une déclaration faite avant le mouvement confirme uniquement le bloc
   * encore au reste libre. À date égale, même convention que surePourOrdre :
   * l'heure du déplacement n'est pas connue. */
  actualiserLibre(morceaux: Morceau[],jour: DateCivile): Morceau[] {
    const echues=[...this.ombres].filter(([groupe])=>(this.datesDeclarations[groupe]??jour)<=jour);
    if(echues.length===0)return morceaux;
    const aConfirmer=new Map(echues.map(([groupe,ombre])=>[groupe,ombre.ajustement]));
    const restent:Morceau[]=[];
    for(const m of morceaux){
      const groupe=this.groupeDe(m);
      if(aConfirmer.has(groupe))aConfirmer.set(groupe,aConfirmer.get(groupe)!+m.montant);
      else restent.push(m);
    }
    for(const [groupe,montant] of aConfirmer){
      // L'ajustement n'entre dans le stock chronologique qu'à la déclaration.
      // Un reliquat négatif ne constitue jamais un morceau à dépenser ;
      // le report conservera le déficit via son équation de conservation.
      if(montant>0)restent.push({origine:this.cle(groupe,REPORTE_SUR),montant});
      this.ombres.delete(groupe);
    }
    return fusionnerMorceaux(restent);
  }

  /** Quand un morceau quitte le reste libre avant la déclaration, il ne
   * pourra plus être confirmé par ce bloc : seule son origine est conservée. */
  detacherLibre(morceaux: Morceau[]): Morceau[] {
    return morceaux.some(m=>this.groupeDe(m)>=0)
      ? fusionnerMorceaux(morceaux.map(m=>this.groupeDe(m)>=0?this.sansGroupe(m):m)):morceaux;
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
    for(const ombre of this.ombres.values())ombre.morceaux=[];
    const sansOmbre:Morceau[]=[];
    for(const m of morceaux) {
      const ombre=this.ombres.get(this.groupeDe(m));
      if(ombre===undefined)sansOmbre.push(m);else ombre.morceaux.push(m);
    }
    const blocs:PartReport[]=[];
    for(const [groupe,ombre] of this.ombres){
      const montant=sommeMorceaux(ombre.morceaux)+ombre.ajustement;
      if(montant!==0)blocs.push({origine:this.debuts[groupe]!,montant,statut:montant>0?'sur':'deficit'});
    }
    const partition = entrantInconnu ? undefined : [
      // Une somme à vérifier ou un déficit demeure dans le report et n'est jamais prêté à un mouvement.
      ...entrant.filter(p => p.statut === 'a-verifier' || p.statut === 'deficit'),
      // Le bloc public comprend déjà l'ajustement, même si les mouvements
      // antérieurs à sa date ne doivent pas en disposer.
      ...blocs,
      ...sansOmbre.map((m): PartReport => ({ origine: this.debut(m), montant: m.montant, statut: this.sureAuReport(m, suresBudgets) ? 'sur' : 'non-confirme' })),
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
