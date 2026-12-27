import { describe, expect, it } from 'vitest';
import { calculerBilansAvecBudgets, type FaitsBudgets, type FaitsMoteur } from '../../../src/engine/index';
import { faitsJeuDeDepart, budgetsJeuDeDepart, budget, bilanDu } from './aides-budgets';
import { regle } from './aides';
const cle='charge@2027-10-15';
const charge={...regle('charge','charge','Charge',60000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'};
const f=():FaitsMoteur=>{const b=faitsJeuDeDepart();return {...b,regles:[...b.regles,charge]};};
const b=():FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('p',5000,[],{debut:'2027-07-01'})],liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]});
const o={jusquau:'2027-12-31',aujourdhui:'2027-09-20'} as const;
function verifierBlocage(ff:FaitsMoteur,bb:FaitsBudgets,raison:string){
  const r=calculerBilansAvecBudgets(ff,bb,o);const oct=bilanDu(r,'2027-10-01');
  expect(oct.resteLibre).toBeNull();expect(oct.incoherences.some(k=>k.code==='K7'&&k.donnees.raison===raison)).toBe(true);
  expect(oct.lignes.find(l=>l.id===cle)?.provisionBudgetId).toBeUndefined();
}

describe('garde-fous temporaires avant intégration complète des provenances de provisions',()=>{
  it('un budget couvrant deux cycles non ventilés ne peut pas être utilisé deux fois',()=>{
    const bb=b();bb.liensProvisions!.push({id:'autre',mode:'provisionnee',budgetId:'p',echeanceCle:'charge@2028-10-15'});
    verifierBlocage(f(),bb,'cycles-a-ventiler');
  });
  it('une réserve initiale non encore intégrée ne doit pas devenir un second stock',()=>{
    const bb=b();bb.liensProvisions=[{id:'p',mode:'provisionnee',budgetId:'p',echeanceCle:cle,sourceInitiale:'origine-a-ventiler'}];
    verifierBlocage(f(),bb,'budget-ou-source-a-verifier');
  });
  it('un remboursement de facture provisionnée dont la restitution reste à ventiler ne devient pas un surplus libre',()=>{
    const bb=b();bb.remboursements=[{id:'r',date:'2027-10-20',montant:1000,echeanceCle:cle}];
    verifierBlocage(f(),bb,'remboursement-a-ventiler');
  });
  it('aucun paiement encore à confirmer ne peut faire disparaître la provenance d’un déplacement réel du même budget',()=>{
    const ff=f();ff.versements=[{id:'v',echeanceCle:cle,montant:60000,dateReelle:'2027-09-15',paiementAnticipe:{confirmation:null}}];ff.statuts=[{cle,complete:true,rattachement:'date-reelle'}];
    const bb=b();bb.deplacements=[{id:'d',date:'2027-09-16',montant:1000,de:{genre:'budget',budgetId:'p'},vers:{genre:'reste-libre'}}];
    verifierBlocage(ff,bb,'provenance-a-ventiler');
    const p=bilanDu(calculerBilansAvecBudgets(ff,bb,o),'2027-09-01');
    expect(p.resteLibre).toBeNull();expect(p.budgets.deplacements.liste[0]?.montant).toBe(1000);
  });
  it('décision validée : le paiement réellement confirmé en septembre arrête la dotation d’octobre sans déplacer la facture',()=>{
    const ff=f();ff.versements=[{id:'v',echeanceCle:cle,montant:60000,dateReelle:'2027-09-15'}];ff.statuts=[{cle,complete:true}];
    const r=calculerBilansAvecBudgets(ff,b(),o);const oct=bilanDu(r,'2027-10-01');
    expect(oct.lignes.find(l=>l.id===cle)?.provisionBudgetId).toBe('p');
    expect(oct.budgets.lignes.find(l=>l.budgetId==='p')?.dotation).toBe(0);
    expect(oct.resteLibre).toBe(-12768);
  });

});
