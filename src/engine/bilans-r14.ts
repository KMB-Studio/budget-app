// R14 / R-C14 : les deux lectures du même registre réalisé. Aucune nouvelle opération,
// aucun solde bancaire, aucune déduction d'après les montants attendus.
import {lireDate, estDateValide, differenceEnJours, ajouterJours, ecrireDate} from './dates.ts';
import type {DateCivile} from './dates.ts';
import {verifierCentimes} from './erreurs.ts';
import {lireDepensesPourCoutsAnnuels} from './budgets.ts';
import {verifierFaits} from './calcul.ts';
import {faitEpargneEstRealise} from './fiabilite.ts';
import {calculerBilansAvecLocalisationsProvisions} from './provisions-localisation.ts';
import {preparerLectureExceptionsObservation,type ChoixExceptionObservation} from './observation.ts';
import type {LienLocalisationProvision,AnnulationProvisionLocalisee} from './provisions-localisation.ts';
import type {FaitsMoteur,OptionsCalcul,Centimes,NatureRegle,RealiteDuFait} from './types.ts';
import type {FaitsBudgets,Depense} from './budgets-types.ts';
import type {FaitsEpargne} from './epargne-types.ts';
import type {FaitsReport,OptionsReport,AjustementReport,EcartReport} from './report-types.ts';
import type {BilanPeriodeFiabilite,MontantFiable,OptionsFiabilite,FaitAConfirmer,FaitDatePlusTard} from './fiabilite-types.ts';

type NatureFlux='revenu'|'charge'|'depense'|'remboursement'|'versement-epargne'|'apport-epargne';
export interface FluxBilanR14 {
  revenus:Centimes; charges:Centimes; depenses:Centimes; remboursements:Centimes;
  versementsEpargne:Centimes; apportsEpargne:Centimes;
  /** Net des entrées/sorties EXTERNES saisies : revenu - charge - dépense + remboursement.
   * Les transferts internes sont séparés. Ce n'est ni le reste libre, ni un solde bancaire. */
  solde:Centimes;
}
export interface CoutBilanR14 {charges:Centimes;depenses:Centimes;remboursements:Centimes;cout:Centimes}
interface Operation {id:string;nature:NatureFlux;date:DateCivile;periode:DateCivile;montant:Centimes;categorie:string|null;depenseId?:string;ligneId?:string}
export interface AttenduBilanR14 {ligneId:string;periode:DateCivile;nature:NatureRegle;montant:Centimes|null;dateNominale:DateCivile|null;dateInconnue:boolean}
export interface CoutNetAVentilerR14 {id:string;montant:Centimes;dateReception:DateCivile;motif:'origines-multiples'|'origine-non-realisee'}
export interface BilanR14 {
  debut:DateCivile;fin:DateCivile;flux:FluxBilanR14;coutNet:CoutBilanR14;
  /** Les nombres de flux sont des faits saisis, jamais une affirmation de complétude. */
  incomplet:boolean;motifs:string[];coutNetIncomplet:boolean;
  attendus:AttenduBilanR14[];
  faitsAConfirmer:FaitAConfirmer[];faitsDatesPlusTard:FaitDatePlusTard[];
  categories:{categorie:string|null;charges:Centimes;depenses:Centimes}[];
  economies:Centimes|null;
  /** Écart entre deux déclarations datées, par compte ; ne prouve aucune économie. */
  evolutionsSoldes:{compteId:string;debut:DateCivile;fin:DateCivile;variation:Centimes}[];
}
export interface BilanPeriodeR14 extends BilanR14 {
  joursObserves:number;resteLibre:MontantFiable;
  ajustements:AjustementReport[];ecart:EcartReport|null;
  exceptionsConfirmees:string[];exceptionsAVerifier:string[];
  comparaisonPrecedente:{debut:DateCivile;ecartDepenses:Centimes;ecartParJour:Centimes}|null;
}
export interface BilanAnnuelR14 extends BilanR14 {annee:number}
export type ResultatBilansR14=
  |{etat:'a-verifier';motif:string}
  |{etat:'calcule';periodes:BilanPeriodeR14[];annees:BilanAnnuelR14[];
    remboursementsSansOrigine:string[];coutsNetsAVentiler:CoutNetAVentilerR14[];
    /** Ajustements de report d'une période : aucune date réelle bancaire inventée pour les ventiler entre années. */
    ajustementsParPeriode:{debut:DateCivile;ajustements:AjustementReport[];ecart:EcartReport|null}[];
    /** Faits non attribués à une période du calcul, conservés séparément. */
    horsPeriodes:{id:string;date:DateCivile;montant:Centimes;nature:NatureFlux|'deplacement'|'versement'}[];
    anomalies:string[]};
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const total=(xs:Iterable<number>)=>{let n=0;for(const x of xs){verifierCentimes(x,'Bilan R14');n+=x;verifierCentimes(n,'Bilan R14');}return n;};
const vide=():FluxBilanR14=>({revenus:0,charges:0,depenses:0,remboursements:0,versementsEpargne:0,apportsEpargne:0,solde:0});
function fluxDes(ops:readonly Operation[]):FluxBilanR14 {
  const r=vide();for(const o of ops){
    const k=({revenu:'revenus',charge:'charges',depense:'depenses',remboursement:'remboursements','versement-epargne':'versementsEpargne','apport-epargne':'apportsEpargne'} as const)[o.nature];
    r[k]=total([r[k],o.montant]);
  }
  r.solde=total([r.revenus,-r.charges,-r.depenses,r.remboursements]);return r;
}
function categoriesDes(ops:readonly Operation[]):BilanR14['categories'] {
  const m=new Map<string|null,BilanR14['categories'][number]>();for(const o of ops){if(o.nature!=='charge'&&o.nature!=='depense')continue;const c=m.get(o.categorie)??{categorie:o.categorie,charges:0,depenses:0};const k=o.nature==='charge'?'charges':'depenses';c[k]=total([c[k],o.montant]);m.set(o.categorie,c);}
  return [...m.values()].sort((a,b)=>a.categorie===null?(b.categorie===null?0:1):b.categorie===null?-1:cmp(a.categorie,b.categorie));
}
const attendu=(p:BilanPeriodeFiabilite):AttenduBilanR14[]=>p.lignes.flatMap(l=>{
  if(l.informative||l.etat==='recu-paye'||l.etat==='non-verse')return [];
  return [{ligneId:l.id,periode:p.periode.debut,nature:l.nature,montant:l.montantPrevu===null?null:Math.max(0,l.montantPrevu-l.montantRecu),dateNominale:l.dateNominale,dateInconnue:true}];
});
function motifsPeriode(p:BilanPeriodeFiabilite,date:DateCivile):string[]{
  const m:string[]=[];if(p.periode.fin>date||p.periode.ouverte||p.periode.finPrevue||p.periode.previsionnelle||p.periodeProvisoire)m.push('periode-non-terminee');
  if(p.periode.suiviCommenceLe!==null)m.push('debut-partiel');
  if(!p.fiabiliteDetaillee.depensesAJour||p.budgets.depenses.length===0)m.push('depenses-non-confirmees');
  if(p.calculPartiel)m.push('donnees-manquantes');if(p.aVerifier)m.push('incoherence');
  if(!p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes)m.push('montants-non-confirmes');
  if(p.fiabiliteDetaillee.trois.faitsDatesPlusTard.length||(p.fiabiliteDetaillee.trois.faitsAConfirmer??[]).length)m.push('faits-non-realises');
  return m;
}
const genreLigne=(n:NatureRegle):NatureFlux=>n==='revenu'?'revenu':n==='epargne'?'versement-epargne':'charge';
const realiteLigne=(nature:NatureRegle):RealiteDuFait=>({nature,sens:nature==='revenu'?'entree':'sortie'});

export function calculerBilansR14(faits:FaitsMoteur,faitsBudgets:FaitsBudgets,faitsReport:FaitsReport,faitsEpargne:FaitsEpargne,
  options:OptionsCalcul,liens:readonly LienLocalisationProvision[]=[],optionsReport:OptionsReport={},optionsFiabilite:OptionsFiabilite={},annulations:readonly AnnulationProvisionLocalisee[]=[],exceptions:readonly ChoixExceptionObservation[]=[]):ResultatBilansR14 {
  const dateOption=options.aujourdhui;if(dateOption===undefined)return {etat:'a-verifier',motif:'date-calcul-manquante'};
  const date:DateCivile=dateOption;
  if(lireDate(date,'Date de calcul R14').annee===9999)return {etat:'a-verifier',motif:'annee-hors-plage'};
  // La même règle chronologique que pour l'observation. Une déclaration future ou faite trop tôt ne couvre pas le cycle.
  const confirmations=faitsBudgets.confirmations;
  if(confirmations!==undefined){
    const ids=new Set<string>();if(!Array.isArray(confirmations))return {etat:'a-verifier',motif:'confirmation-invalide'};
    for(const c of confirmations){if(!c||typeof c.id!=='string'||!c.id.trim()||ids.has(c.id)||!estDateValide(c.periodeDebut)||!estDateValide(c.jusquau)||c.jusquau<c.periodeDebut||typeof c.faiteLe!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/.test(c.faiteLe)||!estDateValide(c.faiteLe.slice(0,10)))return {etat:'a-verifier',motif:'confirmation-invalide'};ids.add(c.id);}
  }
  const fb: FaitsBudgets=confirmations===undefined?faitsBudgets:{...faitsBudgets,confirmations:confirmations.filter(c=>c.faiteLe.slice(0,10)<=date&&c.faiteLe.slice(0,10)>=c.jusquau)};
  lireDate(options.jusquau,'Horizon R14');
  // Au retour dans l'application, calculer au moins toutes les périodes échues (R14.7).
  const opt={...options,jusquau:options.jusquau<date?date:options.jusquau};
  const calc=calculerBilansAvecLocalisationsProvisions(faits,fb,faitsReport,faitsEpargne,opt,liens,optionsReport,optionsFiabilite,annulations);
  if(calc.etat==='a-verifier')return {etat:'a-verifier',motif:calc.motif};
  // Une ligne rattachée volontairement à une période suivante peut déjà porter
  // une réception réelle. Ne pas supprimer ce fait sous prétexte que le cycle n'a pas commencé.
  const res=calc.resultat;const periodes=res.periodes.filter(p=>!p.periode.previsionnelle);
  const anomalies=new Set<string>();const incertaines=new Set<DateCivile>();
  const lireExceptions=preparerLectureExceptionsObservation(exceptions,date,new Set((fb.liensProvisions??[]).flatMap(l=>l.mode==='provisionnee'?[l.budgetId]:[])));
  const ops:Operation[]=[];const vus=new Set<string>();
  const ajouter=(o:Operation)=>{if(vus.has(o.id)){anomalies.add('fait-duplique:'+o.id);incertaines.add(o.periode);return;}vus.add(o.id);ops.push(o);};
  const normal=lireDepensesPourCoutsAnnuels(fb).depenses;
  const depBrutes=new Map((fb.depenses??[]).map(d=>[d.id,d]));
  const depNormal=new Map(normal.map(d=>[d.id,d]));
  const parties=new Map<string,{d:typeof normal[number];part:typeof normal[number]['parts'][number]}>(normal.filter(d=>!d.supprimee).flatMap(d=>d.parts.map(part=>[`depense:${part.reference}`,{d,part}] as const)));
  const regles=new Map(faits.regles.map(r=>[r.id,r]));
  const vf=verifierFaits(faits);
  if(vf.anomalies.some(a=>a.code==='versement-en-double'))return {etat:'a-verifier',motif:'versement-en-double'};
  const versements=new Map(vf.versements.map(v=>[v.id,v]));
  const rentrees=new Map(vf.rentrees.map(r=>['rentree:'+r.id,r]));
  function depenseReelle(b:Depense,d:typeof normal[number],nature:RealiteDuFait):boolean {
    const montant=total(b.parts.map(p=>p.montant));
    // Une correction de ticket incompatible avec l'empreinte ne prouve pas une réalisation.
    if(b.paiementAnticipe!==undefined&&(d.dateComptee!==b.date||d.totalParts!==montant))return false;
    return faitEpargneEstRealise(d.dateComptee,montant,b.paiementAnticipe,date,nature);
  }
  for(const p of periodes){
    const debut=p.periode.debut;
    for(const l of p.lignes){
      if(l.informative)continue;
      if(l.origine==='occasionnelle'){
        const r=rentrees.get(l.id);if(r&&faitEpargneEstRealise(r.dateReelle,r.montant,r.paiementAnticipe,date,{nature:'rentree',sens:'entree'}))ajouter({id:l.id,nature:'revenu',date:r.dateReelle,periode:debut,montant:r.montant,categorie:null});
        continue;
      }
      let saisi=0;
      for(const id of l.versementIds){
        // Les mouvements physiques d'épargne sont lus à part, même lorsque la localisation a neutralisé la ligne financière.
        if(l.nature==='epargne'&&id.startsWith('deplacement:')&&!versements.has(id))continue;
        const v=versements.get(id);const part=parties.get(id);
        if(v){
          saisi=total([saisi,v.montant]);const reel={...realiteLigne(l.nature),...(l.nature==='epargne'&&v.compteEpargneId!==undefined?{compteId:v.compteEpargneId}:{})};
          if(faitEpargneEstRealise(v.dateReelle,v.montant,v.paiementAnticipe,date,reel))ajouter({id:'versement:'+id,nature:genreLigne(l.nature),date:v.dateReelle,periode:debut,montant:v.montant,categorie:regles.get(l.regleId??'')?.categorie??null,ligneId:l.id});
        }else if(part){
          const {d,part:pt}=part;saisi=total([saisi,pt.montant]);
          const b=depBrutes.get(d.id);if(b&&depenseReelle(b,d,realiteLigne(l.nature)))ajouter({id,nature:genreLigne(l.nature),date:d.dateComptee,periode:debut,montant:pt.montant,categorie:pt.categorie,depenseId:d.id,ligneId:l.id});
        }else {anomalies.add('versement-non-retrouve:'+id);incertaines.add(debut);}
      }
      if(l.nature!=='epargne'&&saisi!==l.montantRecu){anomalies.add('montant-ligne-non-reconstitue:'+l.id);incertaines.add(debut);}
    }
    for(const d of p.budgets.depenses){
      const brute=depBrutes.get(d.depenseId),n=depNormal.get(d.depenseId);
      if(!brute||!n){anomalies.add('depense-non-retrouvee:'+d.reference);incertaines.add(debut);continue;}
      if(depenseReelle(brute,n,{nature:'depense',sens:'sortie'}))ajouter({id:'depense:'+d.reference,nature:'depense',date:n.dateComptee,periode:debut,montant:d.montant,categorie:d.categorie,depenseId:d.depenseId});
    }
  }
  // Les remboursements sont des faits physiques (y compris les remboursements crédités à un livret), jamais des revenus.
  const rBruts=new Map((fb.remboursements??[]).map(r=>[r.id,r]));
  const remboursements=new Map<string,{o:Operation;depenseId:string|null;echeanceCle:string|null}>();
  for(const p of periodes)for(const r of p.budgets.remboursements.liste){
    const b=rBruts.get(r.id);if(!b||b.supprime){anomalies.add('remboursement-non-retrouve:'+r.id);incertaines.add(p.periode.debut);continue;}
    if(!faitEpargneEstRealise(b.date,b.montant,b.paiementAnticipe,date,{nature:'remboursement',sens:'entree'}))continue;
    if(b.montant!==r.montant){anomalies.add('remboursement-montant-divergent:'+r.id);incertaines.add(p.periode.debut);continue;}
    const o:Operation={id:'remboursement:'+r.id,nature:'remboursement',date:b.date,periode:p.periode.debut,montant:b.montant,categorie:null};
    ajouter(o);remboursements.set(r.id,{o,depenseId:r.depenseId,echeanceCle:r.echeanceCle});
  }
  // Virements physiques d'épargne, sans les couvertures techniques du moteur.
  const periodeDate=(d:DateCivile)=>periodes.find(p=>p.periode.debut<=d&&d<p.periode.fin)?.periode.debut;
  for(const d of fb.deplacements??[]){
    if(d.annule||d.date<faits.debutSuivi||(d.de.genre!=='epargne'&&d.vers.genre!=='epargne')||(d.de.genre==='epargne'&&d.vers.genre==='epargne'))continue;
    const debut=periodeDate(d.date);if(debut===undefined)continue;
    const apport=d.de.genre==='epargne';const r:RealiteDuFait=d.de.genre==='reste-libre'&&d.vers.genre==='epargne'&&d.vers.compteId===undefined?{nature:'epargne',sens:'sortie'}:{nature:'deplacement',sens:apport?'entree':'sortie',de:d.de,vers:d.vers};
    if(faitEpargneEstRealise(d.date,d.montant,d.paiementAnticipe,date,r))ajouter({id:'deplacement:'+d.id,nature:apport?'apport-epargne':'versement-epargne',date:d.date,periode:debut,montant:d.montant,categorie:null});
  }
  // Une seule affectation de chaque remboursement pour le coût net. Si aucune origine n'est retrouvée, date de réception signalée.
  const couts:Operation[]=[];const remboursementsSansOrigine:string[]=[];const coutsNetsAVentiler:CoutNetAVentilerR14[]=[];const coutsIncertaines=new Set<DateCivile>();const anneesCoutsIncertaines=new Set<string>();
  const parDepense=new Map<string,Operation[]>(),parLigne=new Map<string,Operation[]>();
  for(const o of ops){if(o.nature!=='charge'&&o.nature!=='depense')continue;for(const [id,m] of [[o.depenseId,parDepense],[o.ligneId,parLigne]] as const){if(id===undefined)continue;const l=m.get(id)??[];l.push(o);m.set(id,l);}}
  for(const [id,r] of remboursements){
    const brut=rBruts.get(id)!;
    if((brut.depenseIds?.length??0)>1){
      coutsNetsAVentiler.push({id,montant:r.o.montant,dateReception:r.o.date,motif:'origines-multiples'});
      for(const o of [r.o,...(brut.depenseIds??[]).flatMap(id=>parDepense.get(id)??[])]){coutsIncertaines.add(o.periode);anneesCoutsIncertaines.add(o.date.slice(0,4));}
      continue;
    }
    let origines=r.depenseId!==null?parDepense.get(r.depenseId):r.echeanceCle!==null?parLigne.get(r.echeanceCle):undefined;
    if(brut.partReference!=null&&origines!==undefined)origines=origines.filter(o=>o.id==='depense:'+brut.partReference);
    if(!origines?.length){
      const connue=r.depenseId!==null&&depNormal.get(r.depenseId)?.supprimee===false||r.echeanceCle!==null&&periodes.some(p=>p.lignes.some(l=>l.id===r.echeanceCle));
      if(connue){coutsNetsAVentiler.push({id,montant:r.o.montant,dateReception:r.o.date,motif:'origine-non-realisee'});coutsIncertaines.add(r.o.periode);anneesCoutsIncertaines.add(r.o.date.slice(0,4));}
      else {remboursementsSansOrigine.push(id);couts.push(r.o);}
      continue;
    }
    // Le jour exact de l’imputation peut rester inconnu si les DEUX regroupements (année et période) sont certains.
    const unique=origines.every(o=>o.date.slice(0,4)===origines[0]!.date.slice(0,4)&&o.periode===origines[0]!.periode);
    if(!unique){coutsNetsAVentiler.push({id,montant:r.o.montant,dateReception:r.o.date,motif:'origines-multiples'});for(const o of [...origines,r.o]){coutsIncertaines.add(o.periode);anneesCoutsIncertaines.add(o.date.slice(0,4));}continue;}
    const origine=origines[0]!;couts.push({...r.o,date:origine.date,periode:origine.periode});
  }
  const perAvecFaits=new Set(ops.map(o=>o.periode));
  const periodesSorties=periodes.filter(p=>p.periode.debut<=date||perAvecFaits.has(p.periode.debut));
  const attendus=periodesSorties.flatMap(attendu);
  function evolutions(debut:DateCivile,fin:DateCivile):BilanR14['evolutionsSoldes']{
    const result:BilanR14['evolutionsSoldes']=[];
    for(const c of faitsEpargne.comptes??[]){
      const ss=c.soldes.filter(s=>s.date>=debut&&s.date<fin&&s.date<=date).sort((a,b)=>cmp(a.date,b.date));
      if(ss.length<2||new Set(ss.map(s=>s.date)).size!==ss.length)continue;
      const a=ss[0]!,b=ss.at(-1)!;lireDate(a.date);lireDate(b.date);verifierCentimes(a.montant,'Solde déclaré');verifierCentimes(b.montant,'Solde déclaré');
      result.push({compteId:c.id,debut:a.date,fin:b.date,variation:total([b.montant,-a.montant])});
    }
    return result.sort((a,b)=>cmp(a.compteId,b.compteId));
  }
  function faire(debut:DateCivile,fin:DateCivile,os:Operation[],cs:Operation[],at:AttenduBilanR14[],motifs:string[],coutIncomplet:boolean):BilanR14{
    const flux=fluxDes(os);const remboursements=total(cs.map(c=>c.montant));
    return {debut,fin,flux,coutNet:{charges:flux.charges,depenses:flux.depenses,remboursements,cout:total([flux.charges,flux.depenses,-remboursements])},
      incomplet:motifs.length>0,motifs:[...new Set(motifs)],coutNetIncomplet:coutIncomplet||motifs.length>0,attendus:at,faitsAConfirmer:[],faitsDatesPlusTard:[],categories:categoriesDes(os),
      economies:os.some(o=>o.nature==='versement-epargne'||o.nature==='apport-epargne')?total([flux.versementsEpargne,-flux.apportsEpargne]):null,evolutionsSoldes:evolutions(debut,fin)};
  }
  // Indexation par période et année : les deux lectures utilisent strictement les mêmes opérations.
  function indexer<T>(xs:readonly T[],cle:(x:T)=>string):Map<string,T[]>{const m=new Map<string,T[]>();for(const x of xs){const k=cle(x),l=m.get(k)??[];l.push(x);m.set(k,l);}return m;}
  const opsP=indexer(ops,x=>x.periode),opsA=indexer(ops,x=>x.date.slice(0,4)),coutsP=indexer(couts,x=>x.periode),coutsA=indexer(couts,x=>x.date.slice(0,4)),attendusP=indexer(attendus,x=>x.periode),attendusA=indexer(attendus,x=>(x.dateNominale??x.periode).slice(0,4));
  const sorties:BilanPeriodeR14[]=[];
  for(const p of periodesSorties){const {debut,fin}=p.periode;const m=motifsPeriode(p,date);if(incertaines.has(debut))m.push('faits-a-verifier');
    const b=faire(debut,fin,opsP.get(debut)??[],coutsP.get(debut)??[],attendusP.get(debut)??[],m,coutsIncertaines.has(debut));
    const joursObserves=Math.max(0,differenceEnJours(p.periode.suiviCommenceLe??debut,fin<=date?fin:ajouterJours(date,1)));
    const prec=sorties.at(-1);const comparaisonPrecedente=prec&&!prec.incomplet&&!b.incomplet&&joursObserves>0&&prec.joursObserves>0?{debut:prec.debut,ecartDepenses:total([b.flux.depenses,-prec.flux.depenses]),ecartParJour:Math.round(b.flux.depenses/joursObserves-prec.flux.depenses/prec.joursObserves)}:null;
    sorties.push({...b,faitsAConfirmer:p.fiabiliteDetaillee.trois.faitsAConfirmer??[],faitsDatesPlusTard:p.fiabiliteDetaillee.trois.faitsDatesPlusTard,joursObserves,resteLibre:p.fiabiliteDetaillee.total,ajustements:p.report.ajustements,ecart:p.report.ecart,...lireExceptions(p),comparaisonPrecedente});
  }
  const annees:BilanAnnuelR14[]=[];
  const anneesCles=new Set([...opsA.keys(),...coutsA.keys(),...attendusA.keys()]);
  if(periodes.length)for(let a=lireDate(periodes[0]!.periode.debut).annee;a<=lireDate(date).annee;a++)anneesCles.add(String(a).padStart(4,'0'));
  for(const a of [...anneesCles].sort(cmp)){
    if(a>date.slice(0,4))continue;
    const annee=Number(a);if(annee>=9999)continue;const debut=ecrireDate(annee,1,1),fin=ecrireDate(annee+1,1,1);
    const touches=sorties.filter(p=>p.debut<fin&&p.fin>debut);const periodesDates=new Set((opsA.get(a)??[]).map(o=>o.periode));const motifs=sorties.filter(p=>touches.includes(p)||periodesDates.has(p.debut)).flatMap(p=>p.motifs);
    if(faits.debutSuivi>debut||date<fin||touches.length===0||touches[0]!.debut>debut||touches.at(-1)!.fin<fin)motifs.push('annee-partielle');
    annees.push({annee,...faire(debut,fin,opsA.get(a)??[],coutsA.get(a)??[],attendusA.get(a)??[],motifs,anneesCoutsIncertaines.has(a)),
      faitsAConfirmer:sorties.flatMap(p=>p.faitsAConfirmer).filter(f=>f.date>=debut&&f.date<fin),faitsDatesPlusTard:sorties.flatMap(p=>p.faitsDatesPlusTard).filter(f=>f.date>=debut&&f.date<fin)});
  }
  // R-C14 : les deux regroupements doivent conserver chaque colonne au centime.
  for(const k of Object.keys(vide()) as (keyof FluxBilanR14)[]){
    if(total(sorties.map(p=>p.flux[k]))!==total(annees.map(a=>a.flux[k])))return {etat:'a-verifier',motif:'conservation-flux'};
  }
  if(total(sorties.map(p=>p.coutNet.cout))!==total(annees.map(a=>a.coutNet.cout))||
    total(ops.filter(o=>o.nature==='remboursement').map(o=>o.montant))!==total([...couts.map(o=>o.montant),...coutsNetsAVentiler.map(o=>o.montant)]))return {etat:'a-verifier',motif:'conservation-cout-net'};
  return {etat:'calcule',periodes:sorties,annees,remboursementsSansOrigine:remboursementsSansOrigine.sort(cmp),coutsNetsAVentiler,ajustementsParPeriode:sorties.filter(p=>p.ajustements.length||p.ecart!==null).map(p=>({debut:p.debut,ajustements:p.ajustements,ecart:p.ecart})),
    horsPeriodes:[...res.versementsHorsPeriodes.map(v=>({id:v.id,date:v.dateReelle,montant:v.montant,nature:'versement' as const})),...res.rentreesHorsPeriodes.map(v=>({id:v.id,date:v.dateReelle,montant:v.montant,nature:'revenu' as const})),...res.depensesHorsPeriodes.map(d=>({id:d.depenseId,date:d.date,montant:d.montant,nature:'depense' as const})),...res.remboursementsHorsPeriodes.map(r=>({id:r.id,date:r.date,montant:r.montant,nature:'remboursement' as const})),...res.deplacementsHorsPeriodes.map(d=>({id:d.id,date:d.date,montant:d.montant,nature:'deplacement' as const}))],anomalies:[...anomalies].sort(cmp)};
}
