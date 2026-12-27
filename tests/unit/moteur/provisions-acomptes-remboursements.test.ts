// Décisions explicites du 23 décembre 2026 : acompte, remboursement réel,
// dette restante et règlement final sont des faits distincts.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecBudgets,calculerBilansAvecFiabilite,calculerBilansAvecEpargne,type FaitsBudgets,type FaitsMoteur,type DateCivile} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,bilanDu} from './aides-budgets';
import {regle} from './aides';
import {calculerBilansAvecExtension} from '../../../src/engine/calcul';
import {planifierProvisions} from '../../../src/engine/provisions-integration';
const cle='charge@2027-10-15';
const o={jusquau:'2027-12-31',aujourdhui:'2027-10-31'} as const;
const charge={...regle('charge','charge','Facture annuelle',60000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'};
function f(montant=30000,date:DateCivile='2027-10-10'):FaitsMoteur{return {...faitsJeuDeDepart(),regles:[...faitsJeuDeDepart().regles,charge],versements:[{id:'acompte',echeanceCle:cle,montant,dateReelle:date}],statuts:[{cle,complete:false}]};}
const b=(dotation=6000):FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('p',dotation,[])],liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]});
const p=(x:ReturnType<typeof bilanDu>)=>x.budgets.lignes.find(l=>l.budgetId==='p')!;
const oct=(r:ReturnType<typeof calculerBilansAvecBudgets>)=>bilanDu(r,'2027-10-01');
const garde=(r:ReturnType<typeof calculerBilansAvecBudgets>)=>r.periodes.every(x=>x.incoherences.some(k=>k.code==='K7'&&k.donnees.raison==='remboursement-a-ventiler'));
describe('acompte réellement payé, remboursement distinct',()=>{
  it.each(['2027-10-12','2027-10-15','2027-10-25','2027-10-31'] as const)('600 € dont 300 € payés et 100 € remboursés le %s : 300 € dus, réserve 100 € après projection',date=>{
    const ff=f(),bb=b(),base=calculerBilansAvecFiabilite(ff,bb,{},o);
    bb.remboursements=[{id:'r',date,montant:10000,echeanceCle:cle}];
    const avant=JSON.stringify([ff,bb]);
    const r=calculerBilansAvecFiabilite(ff,bb,{},o),m=oct(r);
    expect(m.lignes.find(l=>l.id===cle)).toMatchObject({etat:'partiel',montantPrevu:60000,montantRecu:30000,montantCompte:60000,provisionBudgetId:'p'});
    expect(p(m)).toMatchObject({depense:60000,remboursements:10000,restant:10000,depassement:0,coutNet:50000});
    expect(m.resteLibre).toBe(26232);expect(p(bilanDu(r,'2027-11-01')).dotation).toBe(6000);
    expect(r.coutsNetsCharges.find(c=>c.echeanceCle===cle)).toMatchObject({montantCompte:60000,totalRembourse:10000,coutNet:50000});
    expect(r.periodes[9]?.fiabiliteDetaillee.trois.termes.chargesAVenir).toBe(base.periodes[9]?.fiabiliteDetaillee.trois.termes.chargesAVenir);
    expect(r.periodes.every(x=>x.budgets.equation?.juste&&x.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
    expect(JSON.stringify([ff,bb])).toBe(avant);
  });
  it('si le règlement final est ensuite saisi, le remboursement garde sa date et la dotation cesse',()=>{
    const ff=f(),bb=b();bb.remboursements=[{id:'r',date:'2027-10-12',montant:10000,echeanceCle:cle}];
    const partiel=calculerBilansAvecBudgets(ff,bb,o);
    ff.versements!.push({id:'solde',echeanceCle:cle,montant:30000,dateReelle:'2027-10-15'});ff.statuts=[{cle,complete:true}];
    const complet=calculerBilansAvecBudgets(ff,bb,o);
    expect(oct(complet).lignes.find(l=>l.id===cle)).toMatchObject({etat:'recu-paye',montantRecu:60000});
    expect(p(oct(complet)).restant).toBe(p(oct(partiel)).restant);expect(p(oct(complet)).restant).toBe(10000);
    expect(p(bilanDu(complet,'2027-11-01')).dotation).toBe(0);
    expect(oct(complet).budgets.remboursements.liste).toMatchObject([{id:'r',date:'2027-10-12',montant:10000}]);
    expect(complet.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
  });
  it('réception ultérieure : reste libre du mois de réception, sans modifier la projection de la facture partielle',()=>{
    const ff=f(),bb=b();const sans=calculerBilansAvecBudgets(ff,bb,{...o,aujourdhui:'2027-11-30'});
    bb.remboursements=[{id:'r',date:'2027-11-05',montant:10000,echeanceCle:cle}];
    const avec=calculerBilansAvecBudgets(ff,bb,{...o,aujourdhui:'2027-11-30'});
    expect(oct(avec)).toEqual(oct(sans));
    expect(bilanDu(avec,'2027-11-01').resteLibre).toBe(bilanDu(sans,'2027-11-01').resteLibre!+10000);
    expect(bilanDu(avec,'2027-11-01').budgets.remboursements).toMatchObject({depensesNegativesHorsBudget:10000,rendusAuxBudgets:0});
  });
  it('pas de remboursement imputé avant le premier paiement ou au-delà du total effectivement payé à cette date',()=>{
    for(const [date,montant] of [['2027-10-09',100],['2027-10-12',30001]] as const){
      const bb=b();bb.remboursements=[{id:'r',date,montant,echeanceCle:cle}];expect(garde(calculerBilansAvecBudgets(f(),bb,o))).toBe(true);
    }
    const bb=b();bb.remboursements=[{id:'r1',date:'2027-10-12',montant:20000,echeanceCle:cle},{id:'r2',date:'2027-10-13',montant:10001,echeanceCle:cle}];
    expect(garde(calculerBilansAvecBudgets(f(),bb,o))).toBe(true);
  });
  it('après le paiement futur de la facture, une réception antérieure excessive à la date de l’acompte reste à vérifier',()=>{
    const ff=f(),bb=b();ff.versements!.push({id:'solde',echeanceCle:cle,montant:30000,dateReelle:'2027-10-15'});ff.statuts=[{cle,complete:true}];
    bb.remboursements=[{id:'r',date:'2027-10-12',montant:30001,echeanceCle:cle}];
    expect(garde(calculerBilansAvecBudgets(ff,bb,o))).toBe(true);
  });
  it('un acompte anticipé non confirmé ou une réception future ne sont pas une preuve de réserve',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-12',montant:10000,echeanceCle:cle}];
    const ff=f();ff.versements![0]!.paiementAnticipe={confirmation:null};expect(garde(calculerBilansAvecBudgets(ff,bb,o))).toBe(true);
    expect(garde(calculerBilansAvecBudgets(f(),bb,{...o,aujourdhui:'2027-10-11'}))).toBe(true);
  });
  it('un paiement partiel dans un rang différent ou une dette initiale inconnue reste à ventiler',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-12',montant:10000,echeanceCle:cle}];
    expect(garde(calculerBilansAvecBudgets(f(30000,'2027-09-10'),bb,o))).toBe(true);
    const ff=f();ff.regles=ff.regles.map(r=>r.id==='charge'?{...regle('charge','charge','Facture annuelle',60000,{type:'annuelle',ancrage:'2020-10-15'},{montantInconnu:true}),categorie:'taxe'}:r);
    expect(garde(calculerBilansAvecBudgets(ff,bb,o))).toBe(true);
  });
  it('une réserve non confirmée n’est jamais confirmée grâce à la réception, même avec deuxième passage',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-31',montant:30000,echeanceCle:cle}];
    bb.deplacements=[{id:'v',date:'2027-10-20',montant:1000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}];
    const r=calculerBilansAvecEpargne(f(),bb,{}, {comptes:[{id:'A',libelle:'A',mode:'virements',soldes:[],reserves:[]}]},o);
    expect(p(oct(r))).toMatchObject({restant:30000,restantSur:0,restantNonConfirme:30000});
    expect(r.periodes.every(x=>x.budgets.equation?.juste&&x.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('le solde à payer est une projection différée, pas un paiement à restituer',()=>{
    const ff=f(),bb=b();bb.remboursements=[{id:'r',date:'2027-10-25',montant:10000,echeanceCle:cle}];
    calculerBilansAvecExtension(ff,o,{clesProvisions:[cle],controler(c){
      const plan=planifierProvisions(c,ff,bb,o)!;
      expect(plan.consommations[9]).toEqual([
        {budgetId:'p',date:'2027-10-10',montant:30000},
        {budgetId:'p',date:'2027-10-15',montant:30000,previsionDifferee:true},
      ]);
      expect(plan.remboursementsAuBudget.get('r')).toBe('p');
      expect(plan.arrets.has('p')).toBe(false);
      return {surResteLibre:c.periodes.map(()=>0)};
    }});
  });
  it('plusieurs acomptes et remboursements dans un ordre de saisie différent : même résultat',()=>{
    const ff=f(10000),bb=b();ff.versements!.push({id:'a2',echeanceCle:cle,montant:20000,dateReelle:'2027-10-15'});
    bb.remboursements=[{id:'r2',date:'2027-10-15',montant:15000,echeanceCle:cle},{id:'r1',date:'2027-10-12',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(ff,bb,o);
    expect(p(oct(r))).toMatchObject({restant:25000,remboursements:25000});
    ff.versements!.reverse();bb.remboursements!.reverse();
    expect(calculerBilansAvecBudgets(ff,bb,o)).toEqual(r);
    bb.remboursements!.find(x=>x.id==='r1')!.montant=10001;
    expect(garde(calculerBilansAvecBudgets(ff,bb,o))).toBe(true);
  });
  it('un montant prévu seulement approximatif garde sa prudence',()=>{
    const ff=f(),bb=b();ff.regles=ff.regles.map(r=>r.id==='charge'?{...regle('charge','charge','Facture annuelle',60000,{type:'annuelle',ancrage:'2020-10-15'},{precision:'approximatif'}),categorie:'taxe'}:r);
    bb.remboursements=[{id:'r',date:'2027-10-25',montant:10000,echeanceCle:cle}];
    expect(garde(calculerBilansAvecBudgets(ff,bb,o))).toBe(true);
  });
  it('oracle indépendant : 64 combinaisons de versements partiels, dates et dotations',()=>{
    for(const dot of [0,3000,6000,8000])for(const verse of [100,10000,30000,59999])for(const date of ['2027-10-12','2027-10-31'] as const)for(const rendu of [1,verse]){
      const bb=b(dot);bb.remboursements=[{id:'r',date,montant:rendu,echeanceCle:cle}];
      const r=calculerBilansAvecBudgets(f(verse),bb,o),m=oct(r),depassement=Math.max(0,60000-10*dot-rendu);
      expect(p(m)).toMatchObject({depense:60000,depassement,restant:Math.max(0,10*dot-60000+rendu),remboursements:rendu});
      expect(m.resteLibre).toBe(32232-dot-depassement);
      expect(m.lignes.find(l=>l.id===cle)?.montantRecu).toBe(verse);
      expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
    }
  });
});
