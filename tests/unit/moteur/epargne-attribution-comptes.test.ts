import { describe, expect, it } from 'vitest';
import * as moteur from '../../../src/engine/index';
import type { CompteEpargne, Deplacement, ExtremiteDeplacement, FaitsBudgets, FaitsEpargne, PartReport } from '../../../src/engine/index';
import { tirerFaitsReportNR, tirerMondeComplet } from './aides-non-regression';
import { depense } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { FIN, jeuDeDepart, MOIS, nonReporte, rapportDe } from './aides-report';

const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
const B: ExtremiteDeplacement = { genre: 'epargne', compteId: 'B' };
const comptes: CompteEpargne[] = ['A','B'].map(id => ({ id, libelle:id, mode:'virements', soldes:[], reserves:[] }));
const part = (mois:number,montant:number,statut:PartReport['statut']):PartReport => ({ origine:MOIS(mois), montant, statut });

// Monde 460 du générateur de référence. Les attendus sont des calculs au centime
// issus de la trace des mouvements et du traitement de déficit, non des sorties du moteur.
const monde = tirerMondeComplet(460,moteur);
const faitsReport = tirerFaitsReportNR(460,moteur.calculerBilansAvecBudgets(monde.f,monde.b,monde.options).periodes.map(p=>p.periode.debut));
const nommer = (distinct:boolean):FaitsBudgets => ({...monde.b,deplacements:monde.b.deplacements?.map(d=>{
  if(d.id==='m0') return {...d,vers:A};
  if(d.id==='m3') return {...d,de:distinct?B:A};
  if(d.id==='m4') return {...d,de:A};
  return d;
}) ?? []});
const calc = (b:FaitsBudgets=monde.b,e:FaitsEpargne={}) => moteur.calculerBilansAvecEpargne(monde.f,b,faitsReport,e,monde.options);
const rapports = (r:ReturnType<typeof calc>) => r.periodes.map(p=>p.report);
const mouvement = (r:ReturnType<typeof calc>,id:string) => r.periodes.flatMap(p=>p.budgets.deplacements.liste).find(d=>d.id===id);

describe('E3 / R-C8 R-C9 M1 : attribuer un mouvement et renommer un compte sont distincts',()=>{
  it('ajouter les comptes sans les attribuer, ou mettre les trois mouvements sur A, conserve les rapports du monde anonyme',()=>{
    const base=rapports(calc());
    expect(rapports(calc(monde.b,{comptes}))).toEqual(base);
    expect(rapports(calc(nommer(false),{comptes}))).toEqual(base);
  });
  it('renommer les comptes ou observer des soldes différents ne change aucun rapport et aucune provenance de mouvement',()=>{
    const b=nommer(true), base=calc(b,{comptes});
    const e:FaitsEpargne={comptes:comptes.map((c,i)=>({...c,libelle:'Nom '+c.id,soldes:[{id:'s'+i,date:MOIS(1),rang:1,montant:i===0?0:100000}]}))};
    const retrouve=calc(b,e);
    expect(rapports(retrouve)).toEqual(rapports(base));
    expect(retrouve.periodes.map(p=>p.budgets.deplacements)).toEqual(base.periodes.map(p=>p.budgets.deplacements));
  });
  it('monde 460 : le retrait de B ne consomme pas les 5,44 € de A; le retour de mai reste ancien et non confirmé',()=>{
    const anonyme=calc(), distinct=calc(nommer(true),{comptes});
    expect(mouvement(anonyme,'m4')?.origines).toEqual([{periodeDebut:MOIS(5),montant:9189,statut:'sur'}]);
    expect(mouvement(distinct,'m3')?.origines).toEqual([{periodeDebut:MOIS(2),montant:13578,statut:'sur'}]);
    expect(mouvement(distinct,'m4')?.origines).toEqual([{periodeDebut:MOIS(1),montant:544,statut:'non-confirme'},{periodeDebut:MOIS(5),montant:8645,statut:'sur'}]);
    expect(distinct.situationEpargne?.avertissements.some(a=>a.code==='stock-inconnu')).toBe(true);
    for(const [v,ancien] of [[anonyme,0],[distinct,544]] as const){
      // 241,05 € demandés en non-report; déficit propre = 97,05 € + ancien protégé.
      const aVerifier=24105-(9705+ancien);
      const mai=rapportDe(v,MOIS(5)).report;
      expect(mai).toMatchObject({principal:-34743,nonConfirme:ancien,aVerifier,total:-20343,ecartNonResolu:true,
        sortant:[...(ancien?[part(1,ancien,'non-confirme')]:[]),part(4,-34743,'deficit'),part(5,aVerifier,'a-verifier')]});
      const juin=rapportDe(v,MOIS(6)).report;
      expect(juin).toMatchObject({principal:-34505,nonConfirme:ancien,aVerifier,total:-20105,ecartNonResolu:true,
        sortant:[...mai.sortant,part(6,238,'non-confirme')]});
    }
  });
  it('sans le geste de non-report, la part ancienne est protégée et le déficit propre augmente exactement de 5,44 €',()=>{
    const sans={...faitsReport,traitementsDeficit:faitsReport.traitementsDeficit?.filter(d=>d.periodeDebut!==MOIS(5))??[]};
    for(const [distinct,ancien] of [[false,0],[true,544]] as const){
      const r=moteur.calculerBilansAvecEpargne(monde.f,nommer(distinct),sans,{comptes},monde.options);
      expect(rapportDe(r,MOIS(5)).report).toMatchObject({principal:-44448-ancien,nonConfirme:ancien,aVerifier:0,total:-44448,
        sortant:[...(ancien?[part(1,ancien,'non-confirme')]:[]),part(4,-34743,'deficit'),part(5,-9705-ancien,'deficit')]});
    }
  });
});

// Un cas construit indépendamment du générateur : trois mouvements de même montant.
// Versement explicitement confirmé distinct du prévu (K15) dans les chaînes connues.
// Janvier 322,32 € propres moins versement; février 322,32 € propres; mars
// 322,32 € + apport - dépenses. Le retour ancien ne couvre jamais le déficit.
const simple=(montant:number,depenseHors:number,geste:number,distinct:boolean,versementDistinct=true)=>{
  const ds:Deplacement[]=[deplacement('v','2027-01-10',montant,RESTE_LIBRE,A),deplacement('b','2027-02-10',montant,distinct?B:A,bud('courses')),deplacement('r','2027-03-10',montant,A,RESTE_LIBRE)];
  const j=jeuDeDepart({deplacements:ds,deplacementsDistincts:versementDistinct?['v']:[],depenses:[depense('achat','2027-03-20',depenseHors,'autre')]});
  return moteur.calculerBilansAvecEpargne(j.f,j.b,{traitementsDeficit:geste?[nonReporte('n',MOIS(3),geste)]:[]},{comptes},{jusquau:FIN(4),aujourdhui:FIN(4)});
};
it('un versement non rattaché et ambigu reste à vérifier (K15), indépendamment des comptes',()=>{
  for(const distinct of [false,true]){
    const r=simple(17180,65347,1893,distinct,false);
    expect(r.periodes[0]?.incoherences.some(k=>k.code==='K15')).toBe(true);
    expect(rapportDe(r,MOIS(3)).report).toMatchObject({connu:false,raisonInconnu:'report-precedent-inconnu',total:null});
  }
});
it('Calcul arithmétique E3 : retour courant ou ancien, 1 000 chaînes à quatre mois',()=>{
  let graine=191226;
  const tirer=()=>graine=(Math.imul(graine,1664525)+1013904223)>>>0;
  for(let i=0;i<1000;i++){
    const montant=1+tirer()%20000, depenseHors=32233+montant+tirer()%30000, geste=tirer()%60000;
    for(const distinct of [false,true]){
      const r=simple(montant,depenseHors,geste,distinct);
      const ancien=distinct?montant:0;
      const deficit=depenseHors-32232-montant+ancien;
      const restant=Math.min(0,geste-deficit), av=Math.max(0,geste-deficit);
      const nc=64464-montant+ancien;
      expect(rapportDe(r,MOIS(3)).report,`mars chaîne ${i}, distinct ${distinct}`).toMatchObject({principal:restant,nonConfirme:nc,aVerifier:av,total:restant+nc+av,
        sortant:[part(1,32232-montant+ancien,'non-confirme'),part(2,32232,'non-confirme'),...(av?[part(3,av,'a-verifier')]:[]),...(restant?[part(3,restant,'deficit')]:[])]});
      expect(rapportDe(r,MOIS(4)).report,`avril chaîne ${i}, distinct ${distinct}`).toMatchObject({principal:32232+restant,nonConfirme:nc,aVerifier:av,total:32232+restant+nc+av});
    }
  }
},60000);
