import {describe,it,expect} from 'vitest';
import {calculerBilansAvecEpargne,calculerBilansAvecEpargneEtMisesDeCote,type FaitsBudgets,type FaitsEpargne} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,confirmation} from './aides-budgets';
import {regle} from './aides';
const cle='taxe@2027-12-15', id='p';
const options={aujourdhui:'2027-02-20',jusquau:'2027-12-31'} as const;
function cas(cumul=30000,dotation=10000,virement=10000){
  const ff=faitsJeuDeDepart();ff.regles.push({...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});
  const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget(id,dotation,[])],liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:id,sourceInitiale:'i'}],cumulsInitiauxProvisions:[{id:'i',montant:cumul,distinction:'distincte-des-sommes-suivies'}],deplacements:virement===0?[]:[{id:'v',date:'2027-02-12',montant:virement,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}],confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]};
  const ee:FaitsEpargne={comptes:[{id:'A',libelle:'Livret fictif',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:50000}],reserves:[]}]};
  return {ff,bb,ee,liens:[{budgetId:id,compteId:'A',mouvementIds:virement===0?[]:['v']}]};
}
function lire(s:ReturnType<typeof cas>){
  const avant=JSON.stringify(s);const r=calculerBilansAvecEpargneEtMisesDeCote(s.ff,s.bb,{},s.ee,options,s.liens);
  expect(r.resultat).toEqual(calculerBilansAvecEpargne(s.ff,s.bb,{},s.ee,options));expect(JSON.stringify(s)).toBe(avant);
  return r.provisions[0]!;
}
describe('M5 — cumul initial distinct, preuve de mise de côté limitée aux virements saisis (L11)',()=>{
  it('300 EUR initiaux + 200 EUR dotés, 100 virés : 400 non justifiés, pas 400 certainement absents du livret',()=>{
    expect(lire(cas())).toMatchObject({reserve:50000,misDeCote:10000,manque:null,surplus:null,nonJustifieParVirements:40000,etat:'partiel',motifs:['historique-incomplet']});
  });
  it('300 EUR initiaux seuls, zéro virement : 300 non justifiés plutôt que manque physique certain',()=>{
    expect(lire(cas(30000,0,0))).toMatchObject({reserve:30000,misDeCote:0,manque:null,nonJustifieParVirements:30000,etat:'partiel',motifs:['historique-incomplet']});
  });
  it('cumul initial connu de zéro : aucune nouvelle incertitude sur le manque',()=>{
    const r=lire(cas(0,10000,10000));expect(r).toMatchObject({reserve:20000,misDeCote:10000,manque:10000,etat:'chiffre',motifs:[]});expect(r).not.toHaveProperty('nonJustifieParVirements');
  });
  it('virements observés couvrant toute la réserve : zéro manque, même avec cumul initial',()=>{
    expect(lire(cas(30000,10000,50000))).toMatchObject({reserve:50000,misDeCote:50000,manque:0,surplus:0,etat:'chiffre'});
  });
  it('aucun lien : ni zéro ni écart certain, solde du compte non attribué',()=>{
    const s=cas();s.liens=[];expect(lire(s)).toMatchObject({reserve:50000,misDeCote:null,manque:null,etat:'non-renseigne'});
  });
  it('stock contradictoire : garde conservée, aucun montant certain',()=>{
    const s=cas();s.ee.comptes![0]!.mode='soldes';s.ee.comptes![0]!.soldes.push({id:'s2',date:'2027-02-15',rang:2,montant:5000});
    const r=lire(s);expect(r).toMatchObject({reserve:50000,misDeCote:null,manque:null,etat:'a-verifier',motifs:['stock-a-verifier']});expect(r).not.toHaveProperty('nonJustifieParVirements');
  });
});
