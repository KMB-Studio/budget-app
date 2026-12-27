// Générateur de mondes fictifs du lot 2C-4 (paiement direct depuis un livret). Ce fichier n'est pas un test.
// Tirage reproductible, données inventées, aucune donnée financière réelle.
import type {FaitsBudgets,FaitsEpargne,FaitsMoteur,LienMiseDeCoteProvision,Versement} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget} from './aides-budgets';
import {regle} from './aides';

export const GRAINES=1200;
export function alea(graine:number){let s=(graine*7919+13)>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const entre=(r:()=>number,a:number,b:number)=>a+Math.floor(r()*(b-a+1));
const centaines=(r:()=>number,a:number,b:number)=>100*entre(r,a/100,b/100);
const jour=(mois:number,j:number)=>`2027-${String(mois).padStart(2,'0')}-${String(j).padStart(2,'0')}`;

export interface Paiement{id:string;versementId:string;compteId:string;taxe:1|2;date:string;montant:number;anticipeNonConfirme:boolean}
export interface MiseDeCote{id:string;compteId:string;taxe:1|2;date:string;montant:number}
export interface Monde{ff:FaitsMoteur;bb:FaitsBudgets;ee:FaitsEpargne;liens:LienMiseDeCoteProvision[];o:{aujourdhui:string;jusquau:string};
  paiements:Paiement[];mises:MiseDeCote[];depart:Record<string,number>;compteDe:Record<1|2,string>}
const ECHEANCE={1:'t1@2027-10-15',2:'t2@2027-12-15'} as const;
const BUDGET={1:'p1',2:'p2'} as const;

export function monde(graine:number):Monde{
  const r=alea(graine);
  const montants={1:centaines(r,20000,60000),2:centaines(r,20000,60000)};
  const ff=faitsJeuDeDepart();
  ff.regles.push({...regle('t1','charge','Taxe 1',montants[1],{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'});
  ff.regles.push({...regle('t2','charge','Taxe 2',montants[2],{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});
  const o={aujourdhui:['2027-10-20','2027-11-25','2027-12-20'][entre(r,0,2)]!,jusquau:'2027-12-31'};
  const compteDe={1:r()<.5?'A':'B',2:r()<.5?'A':'B'} as Record<1|2,string>;
  const depart={A:centaines(r,0,80000),B:centaines(r,0,80000)};
  const mises:MiseDeCote[]=[];
  for(const taxe of [1,2] as const)for(let i=0,n=entre(r,0,3);i<n;i++)
    mises.push({id:`m${taxe}${i}`,compteId:compteDe[taxe],taxe,date:jour(entre(r,2,9),entre(r,5,25)),montant:centaines(r,500,30000)});
  const paiements:Paiement[]=[];const versements:Versement[]=[];const statuts:{cle:string;complete:boolean}[]=[];
  for(const taxe of [1,2] as const){
    const total=montants[taxe],morceaux=r()<.5?1:2,complet=r()<.8;
    const cible=complet?total:centaines(r,100,total-100);
    const parts=morceaux===1?[cible]:[centaines(r,100,cible-100<100?100:cible-100),0];
    if(morceaux===2)parts[1]=cible-parts[0]!;
    if(morceaux===2&&parts[1]!<=0){parts.splice(1,1);}
    parts.forEach((montant,i)=>{
      const date=taxe===1?(r()<.5?jour(10,entre(r,1,14)):jour(9,entre(r,15,30))):(r()<.5?jour(12,entre(r,1,14)):jour(11,entre(r,10,30)));
      const id=`pay${taxe}${i}`,anticipeNonConfirme=r()<.08;
      versements.push({id,echeanceCle:ECHEANCE[taxe],montant,dateReelle:date,...(anticipeNonConfirme?{paiementAnticipe:{confirmation:null}}:{})});
      if(r()<.6)paiements.push({id:'pd-'+id,versementId:id,compteId:r()<.75?compteDe[taxe]:(compteDe[taxe]==='A'?'B':'A'),taxe,date,montant,anticipeNonConfirme});
    });
    if(complet)statuts.push({cle:ECHEANCE[taxe],complete:true});
  }
  ff.versements=versements;ff.statuts=statuts;
  const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget('p1',centaines(r,2000,6000),[]),budget('p2',centaines(r,2000,6000),[])],
    liensProvisions:[{id:'l1',echeanceCle:ECHEANCE[1],mode:'provisionnee',budgetId:'p1'},{id:'l2',echeanceCle:ECHEANCE[2],mode:'provisionnee',budgetId:'p2'}],
    deplacements:mises.map(m=>({id:m.id,date:m.date,montant:m.montant,de:{genre:'reste-libre' as const},vers:{genre:'epargne' as const,compteId:m.compteId}}))};
  const ee:FaitsEpargne={comptes:(['A','B'] as const).map(id=>({id,libelle:'Livret '+id,mode:'virements' as const,
    soldes:[{id:'s'+id,date:'2027-01-01',rang:1,montant:depart[id]!}],reserves:[]})),
    paiementsDepuisEpargne:paiements.map(p=>({id:p.id,versementId:p.versementId,compteId:p.compteId}))};
  const liens:LienMiseDeCoteProvision[]=([1,2] as const).map(taxe=>({budgetId:BUDGET[taxe],compteId:compteDe[taxe],
    mouvementIds:mises.filter(m=>m.taxe===taxe).map(m=>m.id),
    ...(r()<.85?{paiementIds:paiements.filter(p=>p.taxe===taxe&&p.compteId===compteDe[taxe]).map(p=>p.id)}:{})}));
  return {ff,bb,ee,liens,o,paiements,mises,depart,compteDe};
}
