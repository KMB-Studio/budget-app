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
const INDETERMINE = 4;
const NATURES = 5;
const natureDe = (m: Morceau): number => m.origine % NATURES;

// Un bloc peut avoir été déclaré avant une déclaration plus ancienne en
// période. Une fois le bloc confirmé, ses ajustements négatifs encore futurs
// restent des événements distincts, sans changer l'origine déjà confirmée.
interface EvenementDeclaration {
  date: DateCivile;
  rang: number;
  montant: Centimes;
}
const ordreEvenements = (a: EvenementDeclaration,b: EvenementDeclaration): number =>
  a.date.localeCompare(b.date)||a.rang-b.rang;

export class PontOriginesReport {
  private readonly debuts: DateCivile[];
  // Un morceau en attente d'une déclaration soutenue conserve son origine
  // propre et, séparément, le rang du bloc public auquel il appartient.
  private readonly pas: number;
  private ombres = new Map<number, {
    morceaux: Morceau[];
    evenements: EvenementDeclaration[];
    parent: number | null;
    reliquatNegatif: Centimes;
  }>();
  private readonly index: Map<DateCivile, number>;
  private readonly datesDeclarations: readonly (DateCivile | undefined)[];
  // Les déclarations sans décomposition démontrée ne prouvent pas
  // l'origine d'un mouvement antérieur ou du même jour (y compris un bloc public nul).
  private readonly declarationsCandidates:number[] = [];
  private readonly declarationsSansPrincipal = new Set<number>();
  readonly mouvementsIndetermines = new Map<string,{date:DateCivile;mouvementId:string;montant:Centimes}>();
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
    for(const [rang,p] of base.periodes.entries()){
      const date=this.datesDeclarations[rang];
      if(date===undefined || (p.report.calculeAvantDeclaration!==null && p.report.calculeAvantDeclaration<=0))continue;
      this.declarationsCandidates.push(rang);
      if(p.report.declaration?.montant===0)this.declarationsSansPrincipal.add(rang);
    }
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
  /** La référence sert au classement du morceau, pas à affirmer sa provenance. */
  cleProprePourMouvement(rang:number,jour:DateCivile):number {
    for(let i=this.declarationsCandidates.length-1;i>=0;i--){
      const n=this.declarationsCandidates[i]!;
      if(n<rang&&!this.ombres.has(n)&&(this.datesDeclarations[n]===jour||(this.declarationsSansPrincipal.has(n)&&this.datesDeclarations[n]!>jour)))return this.cle(n,INDETERMINE);
    }
    return this.clePropre(rang);
  }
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
      case INDETERMINE:
      case REPORTE_NON_CONFIRME: return false;
      case REPORTE_SUR: return true;
      case PROPRE: return this.datesDeclarations[rang] !== undefined || this.certainesParRang[rang] === true;
      // Une dotation de budget reste régie par M6/R4.10 : seul le fait
      // de confirmation des dépenses valide son cumulé, pas la présence
      // du pont ni une déclaration du reste libre prise isolément.
      default: return suresBudgets[rang] === true;
    }
  }

  sureDansPeriode(m: Morceau, actuel: number, suresBudgets: readonly boolean[]): boolean {
    return natureDe(m)!==INDETERMINE && (this.rangDe(m) === actuel || this.sureAuReport(m, suresBudgets));
  }

  /** R-C9 : une confirmation faite après un déplacement change son statut,
   * pas le choix des parts qui étaient non confirmées lorsque le mouvement a eu lieu.
   * Les mouvements n'ont pas d'heure : on ne distingue ici que les jours différents.
   */
  surePourOrdre(m: Morceau, actuel: number, suresBudgets: readonly boolean[], jour: DateCivile): boolean {
    const rang = this.rangDe(m);
    if (natureDe(m)===INDETERMINE) return false;
    if (rang === actuel) return true;
    if (!this.sureAuReport(this.groupeDe(m)>=0 ? this.sansGroupe(m) : m,suresBudgets)) return false;
    const dateDeclaration = this.datesDeclarations[rang];
    // Le jour commun n'établit pas l'ordre des événements.
    if (dateDeclaration === undefined || dateDeclaration < jour) return true;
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
      const montant=sommeMorceaux(ombre.morceaux)+ombre.evenements.reduce((n,e)=>n+e.montant,0)+ombre.reliquatNegatif;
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
      const date=groupe===undefined?undefined:this.datesDeclarations[groupe];
      // Même à la frontière, un parent déjà déclaré peut contenir un
      // ajustement descendant non encore échu. Le bloc ne doit pas être
      // réconcilié en appliquant cet ajustement par avance.
      if (groupe!==undefined && date!==undefined && (date>=debut ||
        detail.avant.some(p=>this.ombres.has(this.index.get(p.origine)??-1)))) {
        const totaux=this.totauxRacines();
        const enfants:number[]=[];
        const ombre:Morceau[]=[];
        // Somme positive future, à isoler seulement si elle explique
        // intégralement le surplus à vérifier représenté publiquement.
        const hausses=new Map<number,EvenementDeclaration[]>();
        let sommeHausses=0;
        let baisseFuture=false;
        let possible=true;
        for(const p of detail.avant){
          const rang=this.index.get(p.origine);
          if(rang===undefined)throw new ErreurMoteur('Origine du report inconnue.');
          if(this.ombres.has(rang)){
            // Un enfant doit correspondre intégralement à sa part publique.
            if(this.racine(rang)!==rang || p.statut!=='sur' || totaux.get(rang)!==p.montant){
              possible=false;break;
            }
            for(const [n,o] of this.ombres){
              if(!this.appartient(n,rang))continue;
              for(const e of o.evenements){
                if(e.date<=date)continue;
                if(e.montant>0){
                  const es=hausses.get(n)??[];
                  es.push(e);hausses.set(n,es);
                  sommeHausses+=e.montant;
                }else if(e.montant<0)baisseFuture=true;
              }
              if(detail.aVerifier>0&&o.reliquatNegatif!==0)possible=false;
            }
            enfants.push(rang);
          }else{
            const nature=p.origineIndeterminee?INDETERMINE:p.statut==='sur'?REPORTE_SUR:
              this.datesDeclarations[rang]!==undefined?PROPRE:REPORTE_NON_CONFIRME;
            ombre.push({origine:this.cle(rang,nature,groupe),montant:p.montant});
          }
        }
        // F-6 : lorsque tout l'excédent est exactement expliqué par les
        // hausses descendantes encore futures, sans baisse future mêlée,
        // le parent confirmé avait ce principal et pas cet excédent. On
        // garde ce dernier UNIQUEMENT dans la part publique à vérifier.
        // Si un geste de confirmation d'écart a déjà supprimé cette part,
        // ou si les montants ne concordent pas, conserver le repli.
        const surplusPublic=this.etape.value.entrant
          .filter(p=>p.origine===detail.debut&&p.statut==='a-verifier')
          .reduce((n,p)=>n+p.montant,0);
        const surplusReconcilie=detail.aVerifier===0?sommeHausses===0:
          !baisseFuture&&sommeHausses===detail.aVerifier&&surplusPublic===detail.aVerifier;
        if(possible&&surplusReconcilie){
          for(const [n,es] of hausses){
            const o=this.ombres.get(n)!;
            // Une hausse isolée est déjà représentée dans le report public.
            // Son événement reste daté mais ne fournit aucun morceau.
            o.evenements=o.evenements.map(e=>es.includes(e)?{...e,montant:0}:e);
          }
          this.ombres.set(groupe,{morceaux:ombre,evenements:[{date,rang:groupe,montant:detail.ajustement}],parent:null,reliquatNegatif:0});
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
        if(p.origineIndeterminee)return [{origine:this.cle(rang,INDETERMINE),montant:p.montant}];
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
   * encore au reste libre. Seuls les événements des jours strictement précédents sont appliqués.
   * Si le parent est déclaré d'abord, ses descendants encore futurs ne
   * reclassent pas l'origine déjà confirmée : seuls leurs ajustements
   * restants (négatifs dans ce cas) seront appliqués à leur propre date.
   * Entre déclarations de même date, le rang des périodes départage ; aucune
   * déclaration du jour ne précède un mouvement du jour faute d’heure connue. */
  actualiserLibre(morceaux: Morceau[],jour: DateCivile): Morceau[] {
    if(this.ombres.size===0)return morceaux;
    let restent=morceaux;
    let change=false;
    for(;;){
      const echeance=[...this.ombres].filter(([,o])=>o.evenements[0]!.date<jour)
        .sort(([,a],[,b])=>ordreEvenements(a.evenements[0]!,b.evenements[0]!))[0];
      if(echeance===undefined)break;
      change=true;
      const [groupe,ombre]=echeance;
      const date=ombre.evenements[0]!.date;
      const sousArbre=new Set<number>();
      const futurs:EvenementDeclaration[]=[];
      let montant=0;
      for(const [n,o] of this.ombres){
        if(this.appartient(n,groupe)){
          sousArbre.add(n);
          montant+=o.reliquatNegatif;
          for(const e of o.evenements){
            if(e.date<=date)montant+=e.montant;
            else if(e.montant!==0)futurs.push(e);
          }
        }
      }
      const autres:Morceau[]=[];
      for(const m of restent){
        if(sousArbre.has(this.groupeDe(m)))montant+=m.montant;
        else autres.push(m);
      }
      const parent=ombre.parent===null?undefined:this.ombres.get(ombre.parent);
      for(const n of sousArbre)this.ombres.delete(n);
      // Le bloc confirmé porte désormais l'origine du parent. Si une
      // correction antérieure en période reste à venir, garder ce bloc
      // jusqu'à la dernière échéance, sans rendre l'ajustement disponible.
      if(futurs.length>0){
        this.ombres.set(groupe,{morceaux:[],evenements:futurs.sort(ordreEvenements),parent:ombre.parent,
          reliquatNegatif:Math.min(0,montant)});
        if(montant>0)autres.push({origine:this.cle(groupe,REPORTE_SUR,groupe),montant});
      }else{
        if(montant>0)autres.push({origine:this.cle(groupe,REPORTE_SUR,ombre.parent??-1),montant});
        else if(montant<0&&parent!==undefined)parent.reliquatNegatif+=montant;
      }
      restent=autres;
    }
    return change?fusionnerMorceaux(restent):morceaux;
  }

  /** Quand un morceau quitte le reste libre avant la déclaration, il ne
   * pourra plus être confirmé par ce bloc : seule son origine est conservée. */
  detacherLibre(morceaux: Morceau[],jour:DateCivile): Morceau[] {
    let change=false;
    const sortie=morceaux.map(m=>{
      // Un bloc réconcilié conserve ses morceaux réels ; en l'absence de
      // décomposition, le rang du bloc pas encore déclaré n'est PAS une origine.
      if(this.groupeDe(m)>=0){change=true;return this.sansGroupe(m);}
      if(natureDe(m)===REPORTE_SUR&&(this.datesDeclarations[this.rangDe(m)]??'')>=jour){
        change=true;
        return {origine:this.cle(this.rangDe(m),INDETERMINE),montant:m.montant};
      }
      return m;
    });
    return change?fusionnerMorceaux(sortie):morceaux;
  }

  signalerIncertitude(mouvementId:string,date:DateCivile,morceaux:readonly Morceau[]):void {
    const montant=sommeMorceaux(morceaux.filter(m=>natureDe(m)===INDETERMINE));
    if(montant>0)this.mouvementsIndetermines.set(mouvementId,{mouvementId,date,montant});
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
      ...sansOmbre.map((m): PartReport => ({ origine: this.debut(m), montant: m.montant, statut: this.sureAuReport(m, suresBudgets) ? 'sur' : 'non-confirme', ...(natureDe(m)===INDETERMINE?{origineIndeterminee:true as const}:{}) })),
    ];
    if (partition !== undefined) this.partitions.set(debut,partition);
    this.etape = this.etapes.next(partition);
  }

  lireOrigines(morceaux: readonly Morceau[], estSure: (m: Morceau) => boolean): OrigineSomme[] {
    const origines = new Map<string, OrigineSomme>();
    for (const m of morceaux) {
      const periodeDebut = this.debut(m);
      const statut = estSure(m) ? 'sur' : 'non-confirme';
      const indeterminee=natureDe(m)===INDETERMINE;
      const k = `${periodeDebut}|${statut}${indeterminee?"|?":""}`;
      const ancien = origines.get(k);
      origines.set(k, { periodeDebut, statut, montant: (ancien?.montant ?? 0) + m.montant, ...(indeterminee?{origineIndeterminee:true}: {}) });
    }
    return [...origines.values()].sort((a,b) => a.periodeDebut.localeCompare(b.periodeDebut) || Number(a.statut !== 'sur') - Number(b.statut !== 'sur') || Number(!!a.origineIndeterminee)-Number(!!b.origineIndeterminee));
  }
}
