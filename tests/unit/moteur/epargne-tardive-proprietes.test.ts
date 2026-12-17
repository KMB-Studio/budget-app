import { describe,expect,it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { Deplacement,ExtremiteDeplacement } from '../../../src/engine/index';
import { bud,deplacement,RESTE_LIBRE } from './aides-deplacements';
import { declaration,FIN,jeuDeDepart,MOIS } from './aides-report';

const A:ExtremiteDeplacement={genre:'epargne',compteId:'A'};
const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
interface Part { mois:number; montant:number }
const somme=(p:Part[])=>p.reduce((s,x)=>s+x.montant,0);

/** Oracle indépendant, volontairement limité aux déclarations exactes, mouvements
 * entièrement couverts, sans déficit ni autre déclaration, dates distinctes. */
describe('R-C9 : déclaration exacte tardive, modèle chronologique indépendant',()=>{
  it('1000 chaînes à quatre mois avec mouvements avant et après la déclaration',()=>{
    let seed=0x5a84723;
    const hasard=(n:number)=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;};
    for(let i=0;i<1000;i++){
      const moisDeclaration=3+hasard(2);
      const libre:Part[]=[{mois:1,montant:32232},{mois:2,montant:32232}];
      const a:Part[]=[],b:Part[]=[],courses:Part[]=[];
      const ds:Deplacement[]=[];
      const attendus=new Map<string,(string|number)[][]>();
      const totaux=[32232,64464];let dejaDeclare=false;
      const mouvement=(source:Part[],dest:Part[],de:ExtremiteDeplacement,vers:ExtremiteDeplacement,mois:number,jour:number)=>{
        if(somme(source)===0)return;
        const montant=1+hasard(somme(source)),id='m-'+mois+'-'+jour;
        ds.push(deplacement(id,MOIS(mois).slice(0,7)+'-'+jour,montant,de,vers));
        source.sort((x,y)=>Number(dejaDeclare&&x.mois===2)-Number(dejaDeclare&&y.mois===2)||x.mois-y.mois);
        let aPrendre=montant;const parOrigine=new Map<number,number>();
        for(const p of source){
          const pris=Math.min(aPrendre,p.montant);
          if(pris<=0)continue;
          p.montant-=pris;aPrendre-=pris;dest.push({mois:p.mois,montant:pris});
          parOrigine.set(p.mois,(parOrigine.get(p.mois)??0)+pris);
        }
        if(aPrendre!==0)throw Error('Oracle : mouvement non couvert');
        attendus.set(id,[...parOrigine].sort((x,y)=>x[0]-y[0]).map(([m,n])=>[MOIS(m),n,m===2?'sur':'non-confirme']));
      };
      for(let mois=3;mois<=4;mois++){
        mouvement(libre,a,RESTE_LIBRE,A,mois,10);
        if(mois===moisDeclaration){
          dejaDeclare=true;
          // La déclaration confirme le bloc encore libre des périodes 1 et 2,
          // les sommes déjà sorties gardent leur origine.
          for(const p of libre)if(p.mois<=2)p.mois=2;
        }
        mouvement(libre,b,RESTE_LIBRE,B,mois,20);
        mouvement(a,courses,A,bud('courses'),mois,25);
        libre.push({mois,montant:32232});
        totaux.push(somme(libre));
      }
      const j=jeuDeDepart({deplacements:ds,deplacementsDistincts:ds.map(d=>d.id)});
      const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:MOIS(moisDeclaration).slice(0,7)+'-15T10:00:00Z'});
      const r=calculerBilansAvecEpargne(j.f,j.b,{declarations:[d2]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
      for(const d of r.periodes.flatMap(p=>p.budgets.deplacements.liste)){
        const o=d.origines.map(x=>[x.periodeDebut,x.montant,x.statut]);
        if(JSON.stringify(o)!==JSON.stringify(attendus.get(d.id)))throw Error('Chaîne '+i+' '+d.id+' : origine différente '+JSON.stringify(o)+' != '+JSON.stringify(attendus.get(d.id)));
      }
      if(JSON.stringify(r.periodes.map(p=>p.report.total))!==JSON.stringify(totaux))throw Error('Chaîne '+i+' : total différent');
      const nc=[...a,...b].filter(x=>x.mois!==2).reduce((s,p)=>s+p.montant,0);
      if(r.periodes[3]?.budgets.deplacements.epargneNonConfirmee!==nc)throw Error('Chaîne '+i+' : stock non confirmé différent');
    }
  },300000);
});

it('1000 chaînes à ajustement signé, avant et après une déclaration tardive soutenue',()=>{
  let seed=0x9f214cc;
  const hasard=(n:number)=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;};
  for(let i=0;i<1000;i++){
    const ajustement=hasard(20001)-10000;
    const d=64464+ajustement;
    const moisDeclaration=3+hasard(2);
    // Garder un bloc positif jusqu'à la déclaration ; les déficits et les
    // déclarations recouvrantes relèvent d'une autre propriété.
    const montantAvant=1+hasard(Math.min(d,64464)-1);
    const montantApres=1+hasard(d-montantAvant);
    const ds:Deplacement[]=[
      deplacement('v1','2027-03-10',montantAvant,RESTE_LIBRE,A),
      deplacement('v2',MOIS(moisDeclaration).slice(0,7)+'-20',montantApres,RESTE_LIBRE,B),
    ];
    const j=jeuDeDepart({deplacements:ds,deplacementsDistincts:ds.map(x=>x.id)});
    const d2=declaration('d2',MOIS(2),d,ajustement,{faiteLe:MOIS(moisDeclaration).slice(0,7)+'-15T10:00:00Z'});
    const r=calculerBilansAvecEpargne(j.f,j.b,{declarations:[d2]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
    const m=r.periodes.flatMap(p=>p.budgets.deplacements.liste);
    const premier=Math.min(32232,montantAvant);
    const originesAvant=[{periodeDebut:MOIS(1),montant:premier,statut:'non-confirme'}];
    if(montantAvant>premier)originesAvant.push({periodeDebut:MOIS(2),montant:montantAvant-premier,statut:'sur'});
    // En avril le stock non confirmé de mars est consommé avant le
    // bloc déclaré, même si ce dernier est plus ancien (R4.14.2).
    const deMars=moisDeclaration===4?Math.min(montantApres,32232):0;
    const originesApres=[];
    if(montantApres>deMars)originesApres.push({periodeDebut:MOIS(2),montant:montantApres-deMars,statut:'sur'});
    if(deMars>0)originesApres.push({periodeDebut:MOIS(3),montant:deMars,statut:'non-confirme'});
    const verifie=(id:string,attendu:unknown)=>{
      const obtenu=m.find(x=>x.id===id)?.origines;
      expect(obtenu,'Chaîne '+i+' '+id).toEqual(attendu);
    };
    verifie('v1',originesAvant);verifie('v2',originesApres);
    if(r.periodes[3]?.report.total!==4*32232+ajustement-montantAvant-montantApres)throw Error('Chaîne '+i+' : total différent');
    if(r.periodes[3]?.budgets.deplacements.epargneNonConfirmee!==premier+deMars)throw Error('Chaîne '+i+' : stock non confirmé différent');
  }
},300000);

it('1000 chaînes à deux déclarations imbriquées dans l’ordre réel, ajustements signés et dates distinctes',()=>{
  let seed=0x49207ef;
  const hasard=(n:number)=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n;};
  for(let i=0;i<1000;i++){
    const a2=hasard(10001)-5000,a3=hasard(10001)-5000;
    const moisD3=4+hasard(2);
    const stock:Part[]=[1,2,3].map(mois=>({mois,montant:32232}));
    const actifs=new Set<number>();
    const ds:Deplacement[]=[];
    const originesAttendues=new Map<string,(string|number)[][]>();
    let sorti=0,nonConfirme=0;
    const verser=(mois:number,jour:number)=>{
      const montant=1+hasard(10000),id='v-'+mois+'-'+jour;
      ds.push(deplacement(id,MOIS(mois).slice(0,7)+'-'+jour,montant,RESTE_LIBRE,A));
      sorti+=montant;
      stock.sort((x,y)=>Number(actifs.has(x.mois))-Number(actifs.has(y.mois))||x.mois-y.mois);
      let reste=montant;const pris=new Map<number,number>();
      for(const p of stock){
        const part=Math.min(reste,p.montant);
        if(part===0)continue;
        reste-=part;p.montant-=part;pris.set(p.mois,(pris.get(p.mois)??0)+part);
        if(p.mois!==2&&p.mois!==3)nonConfirme+=part;
      }
      if(reste!==0)throw Error('Mouvement non couvert dans le modèle indépendant');
      originesAttendues.set(id,[...pris].sort((a,b)=>a[0]-b[0]).map(([m,n])=>[MOIS(m),n,m===2||m===3?'sur':'non-confirme']));
    };
    const declarer=(periode:number,ajustement:number)=>{
      // Calcul indépendant : ni groupe, ni clé du moteur ; seulement les
      // parts libres de la période déclarée et des mois qui la précèdent.
      let montant=ajustement;
      for(const p of stock)if(p.mois<=periode){montant+=p.montant;p.montant=0;}
      if(montant<=0)throw Error('Bloc non positif dans ce modèle');
      stock.push({mois:periode,montant});actifs.add(periode);
    };
    const totaux=[32232,64464+a2,96696+a2+a3];
    for(let mois=4;mois<=5;mois++){
      verser(mois,10);
      if(mois===4)declarer(2,a2);
      verser(mois,17);
      if(mois===moisD3)declarer(3,a3);
      verser(mois,25);
      stock.push({mois,montant:32232});
      totaux.push(mois*32232+a2+a3-sorti);
      // Le stock chronologique n'inclut pas encore l'ajustement à venir.
      if(somme(stock)+(mois<moisD3?a3:0)!==totaux[mois-1])throw Error('Écart du modèle indépendant');
    }
    const j=jeuDeDepart({deplacements:ds,deplacementsDistincts:ds.map(x=>x.id)});
    const d2=declaration('d2',MOIS(2),64464+a2,a2,{faiteLe:'2027-04-15T10:00:00Z'});
    const d3=declaration('d3',MOIS(3),96696+a2+a3,a3,{faiteLe:MOIS(moisD3).slice(0,7)+'-20T10:00:00Z'});
    const r=calculerBilansAvecEpargne(j.f,j.b,{declarations:[d2,d3]}, {},{jusquau:FIN(5),aujourdhui:FIN(5)});
    for(const d of r.periodes.flatMap(p=>p.budgets.deplacements.liste)){
      expect(d.origines.map(x=>[x.periodeDebut,x.montant,x.statut]),'Chaîne '+i+' '+d.id).toEqual(originesAttendues.get(d.id));
    }
    expect(r.periodes.map(p=>p.report.total),'Chaîne '+i+' : total').toEqual(totaux);
    expect(r.periodes[4]?.budgets.deplacements.epargneNonConfirmee,'Chaîne '+i+' : stock non confirmé').toBe(nonConfirme);
  }
},300000);
