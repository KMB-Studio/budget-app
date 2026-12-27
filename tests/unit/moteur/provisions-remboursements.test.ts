// R9.3 et R9.9 : la réception ultérieure reste une dépense négative hors budget.
// Tous les montants sont fictifs, attendus calculés indépendamment.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecBudgets,calculerBilansAvecFiabilite,calculerBilansAvecEpargne, type FaitsBudgets, type FaitsMoteur} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,bilanDu} from './aides-budgets';
import {regle} from './aides';
const cle='charge@2027-10-15', date='2027-10-15';
const charge={...regle('charge','charge','Facture annuelle',60000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'};
const o={jusquau:'2027-12-31',aujourdhui:'2027-12-31'} as const;
function f(montant=60000):FaitsMoteur {const base=faitsJeuDeDepart();return {...base,regles:[...base.regles,charge],versements:[{id:'paye',echeanceCle:cle,montant,dateReelle:date}],statuts:[{cle,complete:true}]};}
const b=(dotation=6000):FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('p',dotation,[],{debut:'2027-01-01'})],liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]});
const p=(x:ReturnType<typeof bilanDu>)=>x.budgets.lignes.find(l=>l.budgetId==='p')!;
describe('remboursements de charges provisionnées — réception dans une autre période',()=>{
  it('600 € payés en octobre, remboursement de 100 € en novembre : seul novembre reçoit +100 € de reste libre',()=>{
    const bb=b();const sans=calculerBilansAvecBudgets(f(),bb,o);
    bb.remboursements=[{id:'remb',date:'2027-11-05',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(),bb,o),oct=bilanDu(r,'2027-10-01'),nov=bilanDu(r,'2027-11-01');
    expect(oct).toEqual(bilanDu(sans,'2027-10-01'));
    expect(p(oct)).toMatchObject({depense:60000,depassement:0,restant:0,dotation:6000});
    expect(p(nov)).toMatchObject({dotation:0,restant:0,remboursements:0});
    expect(nov.resteLibre).toBe(42232);
    expect(nov.revenus).toBe(350000);
    expect(nov.budgets.remboursements).toMatchObject({total:10000,depensesNegativesHorsBudget:10000,rendusAuxBudgets:0,deduitsDesCharges:0});
    expect(r.coutsNetsCharges.find(c=>c.echeanceCle===cle)).toMatchObject({montantCompte:60000,totalRembourse:10000,coutNet:50000});
    expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
    const fi=calculerBilansAvecFiabilite(f(),bb,{},o);
    expect(fi.periodes.every(x=>x.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('annuler le remboursement rétablit le résultat sans remboursement exactement',()=>{
    const bb=b();const sans=calculerBilansAvecBudgets(f(),bb,o);
    bb.remboursements=[{id:'remb',date:'2027-11-05',montant:10000,echeanceCle:cle,supprime:true}];
    expect(calculerBilansAvecBudgets(f(),bb,o)).toEqual(sans);
  });
  it('remboursement après l’horizon : aucun mouvement artificiel ni réouverture de la facture',()=>{
    const bb=b();bb.remboursements=[{id:'remb',date:'2028-01-05',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(),bb,o);
    expect(p(bilanDu(r,'2027-10-01'))).toMatchObject({depense:60000,restant:0});
    expect(r.periodes.every(x=>x.budgets.remboursements.total===0&&x.budgets.equation?.juste)).toBe(true);
    expect(r.remboursementsHorsPeriodes).toMatchObject([{id:'remb',montant:10000,motif:'apres-les-periodes-calculees'}]);
  });
  it('pas de remboursement transformé en surplus fiable si le paiement reste non confirmé',()=>{
    const ff=f(),bb=b();ff.versements![0]!.paiementAnticipe={confirmation:null};bb.remboursements=[{id:'remb',date:'2027-11-05',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(ff,bb,o);
    expect(r.periodes.every(x=>x.resteLibre===null&&x.incoherences.some(k=>k.code==='K7'&&k.donnees.raison==='remboursement-a-ventiler'))).toBe(true);
  });
  it('un remboursement l’année suivante garde le lien de coût net et n’ouvre pas un nouveau cycle',()=>{
    const bb=b();bb.remboursements=[{id:'remb',date:'2028-01-05',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(),bb,{jusquau:'2028-01-31',aujourdhui:'2028-01-31'});
    const jan=bilanDu(r,'2028-01-01');expect(jan.resteLibre).toBe(42232);
    expect(p(jan)).toMatchObject({dotation:0,restant:0,remboursements:0});
    expect(r.coutsNetsCharges.find(c=>c.echeanceCle===cle)?.coutNet).toBe(50000);
  });
  it('un remboursement reçu par anticipation sans preuve reste à ventiler',()=>{
    const bb=b();bb.remboursements=[{id:'remb',date:'2027-11-05',montant:10000,echeanceCle:cle,paiementAnticipe:{confirmation:null}}];
    const r=calculerBilansAvecBudgets(f(),bb,o);
    expect(r.periodes.every(x=>x.incoherences.some(k=>k.code==='K7'&&k.donnees.raison==='remboursement-a-ventiler'))).toBe(true);
  });
  it('le remboursement d’un ticket avec une part liée à la facture reste à ventiler, même si le lien est indirect',()=>{
    const ff=f(),bb=b();ff.versements=[];
    bb.depenses=[{id:'ticket',date,libelle:'Ticket',parts:[{id:'charge',categorie:'taxe',montant:60000,echeanceCle:cle},{id:'courses',categorie:'courses',montant:10000}]}];
    bb.remboursements=[{id:'remb',date:'2027-10-25',montant:10000,depenseIds:['ticket']}];
    const r=calculerBilansAvecBudgets(ff,bb,o);
    expect(r.periodes.every(x=>x.incoherences.some(k=>k.code==='K7'&&k.donnees.raison==='remboursement-a-ventiler'))).toBe(true);
    // En revanche, la part non liée est explicitement sélectionnée.
    bb.remboursements[0]!.partReference='courses';
    const distinct=calculerBilansAvecBudgets(ff,bb,o);
    expect(distinct.periodes.every(x=>!x.incoherences.some(k=>k.code==='K7'))).toBe(true);
  });
  it('un cumul initial déclaré non confirmé n’est pas transformé en seconde réserve lors d’un remboursement ultérieur',()=>{
    const bb=b(3000);bb.liensProvisions=[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p',sourceInitiale:'initial'}];
    bb.cumulsInitiauxProvisions=[{id:'initial',montant:30000,distinction:'distincte-des-sommes-suivies'}];
    bb.remboursements=[{id:'remb',date:'2027-11-05',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(),bb,o),nov=bilanDu(r,'2027-11-01');
    expect(nov.resteLibre).toBe(42232);expect(p(nov)).toMatchObject({restant:0,dotation:0,cumulInitialDeclare:{ajoute:0,entrantNonConfirme:0,restantNonConfirme:0}});
  });
  it('oracle indépendant : 80 combinaisons de dotations, facture réglée et remboursements ultérieurs',()=>{
    for(const dotation of [0,3000,6000,8000])
      for(const facture of [100,30000,60000,90000,100000])
        for(const rendu of [1,100,10000,110000]){
          const bb=b(dotation),ff=f(facture);
          bb.remboursements=[{id:'r',date:'2027-11-05',montant:rendu,echeanceCle:cle}];
          const r=calculerBilansAvecBudgets(ff,bb,o),oct=bilanDu(r,'2027-10-01'),nov=bilanDu(r,'2027-11-01');
          expect(p(oct)).toMatchObject({depense:facture,depassement:Math.max(0,facture-10*dotation),restant:Math.max(0,10*dotation-facture)});
          expect(p(nov)).toMatchObject({dotation:0,restant:Math.max(0,10*dotation-facture),remboursements:0});
          expect(oct.resteLibre).toBe(32232-dotation-Math.max(0,facture-10*dotation));
          expect(nov.resteLibre).toBe(32232+rendu);
          expect(r.coutsNetsCharges.find(c=>c.echeanceCle===cle)).toMatchObject({coutNet:facture-rendu,aVerifier:rendu>facture});
          expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
        }
  });
});

describe('décision du 23 décembre : même période, restitution à la provision',()=>{
  it('600 € payés et 100 € remboursés : 100 € restent affectés, rien ne gonfle le reste libre',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-25',montant:10000,echeanceCle:cle}];
    const ff=f(),avant=JSON.stringify([ff,bb]),r=calculerBilansAvecBudgets(ff,bb,o),oct=bilanDu(r,'2027-10-01'),nov=bilanDu(r,'2027-11-01');
    expect(oct.resteLibre).toBe(26232);expect(oct.revenus).toBe(350000);
    expect(p(oct)).toMatchObject({depense:60000,depassement:0,restant:10000,restantSur:0,restantNonConfirme:10000,remboursements:10000,coutNet:50000});
    expect(p(nov)).toMatchObject({dotation:0,cumuleEntrant:10000,restant:10000});
    expect(oct.budgets.remboursements).toMatchObject({total:10000,rendusAuxBudgets:10000,deduitsDesCharges:0,depensesNegativesHorsBudget:0,liste:[{id:'r',echeanceCle:cle,repartition:[{reference:null,budgetId:'p',montant:10000,traitement:'rendu-au-budget'}]}]});
    expect(oct.lignes.find(x=>x.id===cle)).toMatchObject({montantCompte:60000,montantRecu:60000,etat:'recu-paye'});
    expect(r.coutsNetsCharges.find(c=>c.echeanceCle===cle)).toMatchObject({montantCompte:60000,totalRembourse:10000,coutNet:50000});
    expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
    expect(JSON.stringify([ff,bb])).toBe(avant);
    const fi=calculerBilansAvecFiabilite(ff,bb,{},o);
    expect(fi.periodes.every(x=>x.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('si 30 € avaient été payés hors provision, restituer d’abord les 30 €, puis 70 à la réserve (M10)',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-25',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(63000),bb,o),oct=bilanDu(r,'2027-10-01');
    expect(oct.resteLibre).toBe(26232);expect(p(oct)).toMatchObject({depense:63000,depassement:0,restant:7000,restantNonConfirme:7000});
    expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
  });
  it('remboursement intégral : restitue les 54 000 centimes non confirmés et 6 000 sûrs, sans créer de nouvelle sûreté',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-25',montant:60000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(),bb,o),oct=bilanDu(r,'2027-10-01');
    expect(p(oct)).toMatchObject({restant:60000,restantSur:6000,restantNonConfirme:54000,remboursements:60000});
    expect(oct.resteLibre).toBe(26232);expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
  });
  it('cumul initial distinct non confirmé : une restitution intégrale retrouve exactement son origine initiale',()=>{
    const bb=b(3000);bb.liensProvisions=[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p',sourceInitiale:'initial'}];
    bb.cumulsInitiauxProvisions=[{id:'initial',montant:30000,distinction:'distincte-des-sommes-suivies'}];
    bb.remboursements=[{id:'r',date:'2027-10-25',montant:60000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(),bb,o),oct=bilanDu(r,'2027-10-01');
    expect(p(oct)).toMatchObject({restant:60000,restantSur:3000,restantNonConfirme:57000,cumulInitialDeclare:{ajoute:0,entrantNonConfirme:30000,restantNonConfirme:30000}});
    expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
  });
  it('deux remboursements successifs, même période puis suivante : chaque somme est imputée une fois au bon endroit',()=>{
    const bb=b();bb.remboursements=[{id:'n',date:'2027-11-05',montant:2000,echeanceCle:cle},{id:'r2',date:'2027-10-25',montant:4000,echeanceCle:cle},{id:'r1',date:'2027-10-20',montant:6000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(f(),bb,o),oct=bilanDu(r,'2027-10-01'),nov=bilanDu(r,'2027-11-01');
    expect(p(oct).restant).toBe(10000);expect(p(nov).restant).toBe(10000);expect(nov.resteLibre).toBe(34232);
    expect(r.coutsNetsCharges.find(c=>c.echeanceCle===cle)?.coutNet).toBe(48000);
    const inverse=structuredClone(bb);inverse.remboursements!.reverse();expect(calculerBilansAvecBudgets(f(),inverse,o)).toEqual(r);
  });
  it('un remboursement du même jour ne masque pas un déplacement déjà découvert',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-15',montant:10000,echeanceCle:cle}];
    bb.deplacements=[{id:'d',date:'2027-10-15',montant:1000,de:{genre:'budget',budgetId:'p'},vers:{genre:'reste-libre'}}];
    const r=calculerBilansAvecBudgets(f(),bb,o),oct=bilanDu(r,'2027-10-01');
    expect(oct.incoherences.some(k=>k.code==='K17'&&k.donnees.deplacementId==='d')).toBe(true);
    expect(oct.budgets.deplacements.liste[0]).toMatchObject({couvert:0,nonCouvert:1000});
    expect(p(oct).restant).toBe(9000);
  });
  it('remboursement avant paiement, futur ou anticipation : blocage conservé jusqu’à confirmation et chronologie attestée',()=>{
    for(const [d,aujourdhui] of [['2027-10-14','2027-12-31'],['2027-10-25','2027-10-20']] as const){
      const bb=b();bb.remboursements=[{id:'r',date:d,montant:10000,echeanceCle:cle}];
      const r=calculerBilansAvecBudgets(f(),bb,{...o,aujourdhui});
      expect(r.periodes.every(x=>x.incoherences.some(k=>k.code==='K7'&&k.donnees.raison==='remboursement-a-ventiler'))).toBe(true);
    }
  });
  it('un remboursement supprimé sur une facture provisionnée non réglée ne déclenche pas K7',()=>{
    const ff=f();ff.versements=[];ff.statuts=[];const bb=b(),avant=calculerBilansAvecBudgets(ff,bb,o);
    bb.remboursements=[{id:'r',date:'2027-10-25',montant:10000,echeanceCle:cle,supprime:true}];
    expect(calculerBilansAvecBudgets(ff,bb,o)).toEqual(avant);
  });
  it('deux passages avec le pont de report : une restitution ne modifie pas la préparation partagée et garde les origines',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-25',montant:10000,echeanceCle:cle}];
    bb.deplacements=[{id:'autre',date:'2027-10-26',montant:1000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}];
    const ff=f(),avant=JSON.stringify([ff,bb]);
    const r=calculerBilansAvecEpargne(ff,bb,{}, {comptes:[{id:'A',libelle:'A',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]}]},o);
    const oct=bilanDu(r,'2027-10-01');expect(oct.resteLibre).toBe(25232);
    expect(p(oct)).toMatchObject({restant:10000,restantNonConfirme:10000,restantSur:0,remboursements:10000});
    expect(oct.budgets.remboursements).toMatchObject({total:10000,rendusAuxBudgets:10000,deduitsDesCharges:0});
    expect(r.periodes.every(x=>x.budgets.equation?.juste&&x.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
    expect(JSON.stringify([ff,bb])).toBe(avant);
  });
  it('réserve réaffectée depuis un budget ordinaire : le remboursement restitue les morceaux et ne réinjecte pas le stock source',()=>{
    const bb=b(3000);bb.budgets.push({...budget('reserve',30000,[],{debut:'2027-01-01'}),dotations:[{dateEffet:'2027-01-01',montant:30000},{dateEffet:'2027-02-01',montant:0}]});
    bb.liensProvisions=[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p',sourceDeplacementId:'affecter'}];
    bb.deplacements=[{id:'affecter',date:'2027-02-10',montant:30000,de:{genre:'budget',budgetId:'reserve'},vers:{genre:'budget',budgetId:'p'}}];
    bb.remboursements=[{id:'r',date:'2027-10-25',montant:60000,echeanceCle:cle}];
    const r=calculerBilansAvecEpargne(f(),bb,{}, {comptes:[]},o),oct=bilanDu(r,'2027-10-01');
    expect(oct.budgets.lignes.find(x=>x.budgetId==='reserve')?.restant).toBe(0);
    expect(p(oct)).toMatchObject({restant:60000,restantSur:3000,restantNonConfirme:57000,remboursements:60000});
    expect(r.periodes.every(x=>x.budgets.equation?.juste&&x.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('paiements fractionnés soldés dans un même rang : conserver la restitution après l’acompte',()=>{
    const ff=f();ff.versements=[{id:'acompte',echeanceCle:cle,montant:30000,dateReelle:'2027-10-10'},{id:'solde',echeanceCle:cle,montant:30000,dateReelle:'2027-10-15'}];
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-20',montant:10000,echeanceCle:cle}];
    const r=calculerBilansAvecBudgets(ff,bb,o);expect(p(bilanDu(r,'2027-10-01')).restant).toBe(10000);
    bb.remboursements[0]!.date='2027-10-12';const intermediaire=calculerBilansAvecBudgets(ff,bb,o);
    expect(p(bilanDu(intermediaire,'2027-10-01'))).toMatchObject({restant:10000,remboursements:10000});
    expect(intermediaire.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
  });
  it('oracle indépendant : 80 combinaisons de facture, dotations et remboursement du même rang, conservation et coût net',()=>{
    for(const dotation of [0,3000,6000,8000])
      for(const facture of [100,30000,60000,90000,100000])
        for(const rendu of [1,100,10000,110000]){
          const bb=b(dotation),ff=f(facture);bb.remboursements=[{id:'r',date:'2027-10-25',montant:rendu,echeanceCle:cle}];
          const r=calculerBilansAvecBudgets(ff,bb,o),oct=bilanDu(r,'2027-10-01'),nov=bilanDu(r,'2027-11-01');
          const restant=Math.max(0,10*dotation-facture+rendu),dette=Math.max(0,facture-rendu-10*dotation);
          expect(p(oct)).toMatchObject({depense:facture,depassement:dette,restant,remboursements:rendu});
          expect(p(nov)).toMatchObject({dotation:0,restant,remboursements:0});
          expect(oct.resteLibre).toBe(32232-dotation-dette);expect(nov.resteLibre).toBe(32232);
          expect(r.coutsNetsCharges.find(c=>c.echeanceCle===cle)).toMatchObject({coutNet:facture-rendu,aVerifier:rendu>facture});
          expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
        }
  });
});
