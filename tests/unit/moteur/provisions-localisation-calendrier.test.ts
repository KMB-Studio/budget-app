// E1/L14, calendriers indépendants : 26 et 27 paies, puis échéance du 29 février.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecLocalisationsProvisions,calculerBilansAvecEpargne,type FaitsBudgets,type FaitsEpargne,type FaitsMoteur} from '../../../src/engine/index';
import {ajouterJours} from '../../../src/engine/dates';
import {budget,confirmation} from './aides-budgets';
import {faits,mensuelle,regle} from './aides';
const compte=(date:string):FaitsEpargne=>({comptes:[{id:'A',libelle:'Livret fictif',mode:'virements',soldes:[{id:'s',date,rang:1,montant:0}],reserves:[]}]});
function transferts(bb:FaitsBudgets,date:string,retour:string,montant:number,localise:number){bb.deplacements=[{id:'v',date,montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}},{id:'r',date:retour,montant:localise,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}}];}
const liens=(dep:string,retour:string)=>[{mouvementId:'v',budgetId:'p',sens:'localiser',dateEffet:dep},{mouvementId:'r',budgetId:'p',sens:'retirer',dateEffet:retour}] as const;
function comparer(ff:FaitsMoteur,bb:FaitsBudgets,ee:FaitsEpargne,aujourdhui:string,dep:string,retour:string,montant:number,localise:number){
  const options={aujourdhui,jusquau:aujourdhui},sans=calculerBilansAvecEpargne(ff,bb,{},ee,options);
  transferts(bb,dep,retour,montant,localise);
  const r=calculerBilansAvecLocalisationsProvisions(ff,bb,{},ee,options,liens(dep,retour));expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('Localisation à vérifier');
  expect(r.ventilations).toMatchObject([{localise,ordinaire:montant-localise},{localise,ordinaire:0}]);
  expect(r.resultat.periodes.map(p=>p.resteLibre)).toEqual(sans.periodes.map(p=>p.periode.debut<=dep&&dep<p.periode.fin?p.resteLibre!-(montant-localise):p.resteLibre));
  expect(r.resultat.periodes.map(p=>p.budgets.lignes)).toEqual(sans.periodes.map(p=>p.budgets.lignes));
  expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:montant-localise,reserve:0,libre:montant-localise});
  expect(r.resultat.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  return r.resultat;
}
describe('E1 L14 — limites de calendrier',()=>{
  it.each([['2027-01-02','2027-12-31',26],['2028-01-01','2028-12-31',27]] as const)('paie à paie de %s à %s, %i périodes', (debut,fin,nb)=>{
    const s=regle('sal','revenu','Salaire fictif',100000,{type:'personnalisee',chaque:14,unite:'jours',ancrage:debut});
    const charge={...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-12-31'}),categorie:'taxe'};
    const dates:string[]=[];for(let d=debut as string;d<=fin;d=ajouterJours(d,14))dates.push(d);expect(dates.length).toBe(nb);
    const ff=faits({debutSuivi:debut,regles:[s,charge],reglagesPeriode:[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'sal'}],versements:[...dates.map((d,i)=>({id:'s'+i,echeanceCle:'sal@'+d,dateReelle:d,montant:100000})),{id:'pay',echeanceCle:'taxe@'+fin,dateReelle:fin,montant:60000}],statuts:[{cle:'taxe@'+fin,complete:true}]});
    const bb:FaitsBudgets={budgets:[budget('p',1000,[],{debut})],liensProvisions:[{id:'p',mode:'provisionnee',echeanceCle:'taxe@'+fin,budgetId:'p'}],confirmations:dates.slice(0,-1).map((d,i)=>confirmation('c'+i,d,ajouterJours(dates[i+1]!,-1),dates[i+1]!+'T10:00:00Z'))};
    const r=comparer(ff,bb,compte(ajouterJours(debut,-1)),fin,ajouterJours(debut,2),ajouterJours(fin,-2),1500,1000);
    expect(r.periodes.length).toBe(nb);
  });
  it('facture du 29 février bissextile : le retrait précédent ne change ni jour ni facture',()=>{
    const ff=faits({debutSuivi:'2028-01-01',regles:[mensuelle('sal','revenu','Salaire fictif',200000,1),{...regle('taxe','charge','Facture fictive bissextile',60000,{type:'annuelle',ancrage:'2028-02-29'}),categorie:'taxe'}],versements:[{id:'s1',echeanceCle:'sal@2028-01-01',dateReelle:'2028-01-01',montant:200000},{id:'s2',echeanceCle:'sal@2028-02-01',dateReelle:'2028-02-01',montant:200000},{id:'pay',echeanceCle:'taxe@2028-02-29',dateReelle:'2028-02-29',montant:60000}],statuts:[{cle:'taxe@2028-02-29',complete:true}]});
    const bb:FaitsBudgets={budgets:[budget('p',15000,[],{debut:'2028-01-01'})],liensProvisions:[{id:'p',mode:'provisionnee',echeanceCle:'taxe@2028-02-29',budgetId:'p'}],confirmations:[confirmation('c','2028-01-01','2028-01-31','2028-02-01T10:00:00Z')]};
    const r=comparer(ff,bb,compte('2027-12-31'),'2028-02-29','2028-01-12','2028-02-20',10000,10000);
    expect(r.periodes.at(-1)?.lignes.find(x=>x.id==='taxe@2028-02-29')).toMatchObject({montantRecu:60000,etat:'recu-paye'});
  });
});
