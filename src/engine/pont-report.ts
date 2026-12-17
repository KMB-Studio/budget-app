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
  private ombres = new Map<number, {
    morceaux: Morceau[];
    ajustement: Centimes;
    parent: number | null;
    reliquatNegatif: Centimes;
  }>();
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

  /** Un bloc déclaré plus tard peut contenir un bloc antérieur encore
   * en attente. Chaque morceau reste rattaché à sa PROCHAINE déclaration ;
   * la racine est le bloc représenté dans le report historique. */
  private racine(groupe: number): number {
    let n=groupe;
    for(;;){
      const parent=this.ombres.get(n)?.parent;
      if(parent===null||parent===undefined)return n;
      n=parent;
    }
  }

  private appartient(groupe: number,cible: number): boolean {
    let n=groupe;
    for(;;){
      if(n===cible)return true;
      const parent=this.ombres.get(n)?.parent;
      if(parent===null||parent===undefined)return false;
      n=parent;
    }
  }

  private totauxRacines(): Map<number,Centimes> {
    const totaux=new Map<number,Centimes>();
    for(const [groupe,ombre] of this.ombres){
      const racine=this.racine(groupe);
      const montant=sommeMorceaux(ombre.morceaux)+ombre.ajustement+ombre.reliquatNegatif;
      totaux.set(racine,(totaux.get(racine)??0)+montant);
    }
    return totaux;
  }

  commencer(debut: DateCivile): Morceau[] {
    if (this.etape.done || this.etape.value.debut !== debut) {
      throw new ErreurMoteur('Le calendrier des origines et celui du report diffèrent.');
    }
    const detail=this.etape.value.declarationPrecedente;
    if (detail!==undefined) {
      const groupe=this.index.get(detail.debut);
      if (groupe!==undefined && (this.datesDeclarations[groupe]??debut)>debut) {
        const date=this.datesDeclarations[groupe]!;
        const totaux=this.totauxRacines();
        const enfants:number[]=[];
        const ombre:Morceau[]=[];
        let possible=true;
        for(const p of detail.avant){
          const rang=this.index.get(p.origine);
          if(rang===undefined)throw new ErreurMoteur('Origine du report inconnue.');
          if(this.ombres.has(rang)){
            // Un enfant doit correspondre intégralement à la part publique et
            // une déclaration postérieure du sous-arbre peut être absorbée
            // par le parent plus tôt uniquement sans ajustement encore futur.
            // Les écarts, l'absorption et l'ordre inverse avec ajustement
            // futur restent hors de ce modèle provisoire.
            const ajustementFutur=[...this.ombres].some(([n,o])=>this.appartient(n,rang)&&
              (this.datesDeclarations[n]??date)>date&&(o.ajustement!==0||o.reliquatNegatif!==0));
            if(this.racine(rang)!==rang || p.statut!=='sur' || totaux.get(rang)!==p.montant ||
              ajustementFutur){possible=false;break;}
            enfants.push(rang);
          }else{
            const nature=p.statut==='sur'?REPORTE_SUR:
              this.datesDeclarations[rang]!==undefined?PROPRE:REPORTE_NON_CONFIRME;
            ombre.push({origine:this.cle(rang,nature,groupe),montant:p.montant});
          }
        }
        if(possible){
          this.ombres.set(groupe,{morceaux:ombre,ajustement:detail.ajustement,parent:null,reliquatNegatif:0});
          for(const enfant of enfants)this.ombres.get(enfant)!.parent=groupe;
        }
      }
    }
    // Ne dérouler qu'un bloc public dont la décomposition est entièrement
    // réconciliée. Un enfant peut avoir échu sans fait le jour même : sa
    // propre déclaration sera appliquée ci-dessous, sans perdre son parent.
    const totaux=this.totauxRacines();
    const abandonnes=new Set<number>();
    for(const [groupe,montant] of totaux){
      const partsPubliques=this.etape.value.entrant.filter(p=>p.origine===this.debuts[groupe]);
      // Un bloc public nul peut encore avoir des morceaux historiques avant
      // l'ajustement à venir. L'absence de part publique n'est alors pas
      // l'absence de provenance. Un déficit entrant reste un cas distinct.
      const concorde=!this.etape.value.entrantInconnu&&(montant===0?partsPubliques.length===0:
        montant>0&&partsPubliques.some(p=>p.statut==='sur'&&p.montant===montant));
      if(!concorde)abandonnes.add(groupe);
    }
    const parRacine=new Map<number,Morceau[]>();
    const aSupprimer:number[]=[];
    for(const [groupe,ombre] of this.ombres){
      const racine=this.racine(groupe);
      if(abandonnes.has(racine))aSupprimer.push(groupe);
      else{
        const parts=parRacine.get(racine);
        if(parts===undefined)parRacine.set(racine,[...ombre.morceaux]);
        else for(const m of ombre.morceaux)parts.push(m);
      }
    }
    for(const groupe of aSupprimer)this.ombres.delete(groupe);
    const entrants = this.etape.value.entrant
      .filter(p => p.montant > 0 && (p.statut === 'sur' || p.statut === 'non-confirme'))
      .flatMap(p => {
        const rang = this.index.get(p.origine);
        if (rang === undefined) throw new ErreurMoteur('Une part du report a une période inconnue.');
        const ombre=parRacine.get(rang);
        if(p.statut==='sur' && ombre!==undefined) return ombre;
        return [{ origine: this.cle(rang, p.statut === 'sur' ? REPORTE_SUR : REPORTE_NON_CONFIRME), montant: p.montant }];
      });
    for(const [groupe,montant] of totaux){
      if(montant===0&&!abandonnes.has(groupe)){
        for(const m of parRacine.get(groupe)??[])entrants.push(m);
      }
    }
    const resultat=this.actualiserLibre(fusionnerMorceaux(entrants),debut);
    this.indexEntrant = new Map(resultat.map(m => [m.origine,m.montant]));
    return resultat;
  }

  /** Une déclaration faite avant le mouvement confirme uniquement le bloc
   * encore au reste libre. Les enfants échus sont actualisés avant leurs
   * parents, sans appliquer par avance l'ajustement du parent. À date
   * égale le rang des périodes départage, pas une heure réelle. */
  actualiserLibre(morceaux: Morceau[],jour: DateCivile): Morceau[] {
    if(this.ombres.size===0)return morceaux;
    const echues=[...this.ombres].filter(([groupe])=>(this.datesDeclarations[groupe]??jour)<=jour)
      .sort(([a],[b])=>(this.datesDeclarations[a]??jour).localeCompare(this.datesDeclarations[b]??jour)||a-b);
    if(echues.length===0)return morceaux;
    let restent=morceaux;
    for(const [groupe,ombre] of echues){
      if(!this.ombres.has(groupe))continue; // déjà absorbé par un parent déclaré plus tôt
      const sousArbre=new Set<number>();
      let montant=0;
      for(const [n,o] of this.ombres){
        if(this.appartient(n,groupe)){
          sousArbre.add(n);
          montant+=o.ajustement+o.reliquatNegatif;
        }
      }
      const autres:Morceau[]=[];
      for(const m of restent){
        if(sousArbre.has(this.groupeDe(m)))montant+=m.montant;
        else autres.push(m);
      }
      // Un reliquat négatif n'est pas un morceau utilisable. Si un parent
      // reste en attente, il le porte séparément jusqu'à sa déclaration ;
      // le report historique garde toujours l'ajustement original.
      const parent=ombre.parent===null?undefined:this.ombres.get(ombre.parent);
      if(montant>0)autres.push({origine:this.cle(groupe,REPORTE_SUR,ombre.parent??-1),montant});
      else if(montant<0&&parent!==undefined)parent.reliquatNegatif+=montant;
      for(const n of sousArbre)this.ombres.delete(n);
      restent=autres;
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
    for(const [groupe,montant] of this.totauxRacines()){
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
