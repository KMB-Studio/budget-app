import {describe,it,expect} from 'vitest';
import {calculerBilansAvecBudgets,type FaitsBudgets} from '../../../src/engine/index';
import {budget} from './aides-budgets';
import {regle,faits,mensuelle} from './aides';

// L16 V1.79 : 600 EUR de taxe, 100 EUR de dotation x 2 périodes
// = 200 EUR réservés ; le manque est 400 EUR. Une fin de période
// seulement prévue rend la prévision approximative, pas le montant plus grand.
const cle='taxe@2027-02-15';
const taxe=()=>({...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-02-15'}),categorie:'taxe'});
const bb=(debut:string):FaitsBudgets=>({budgets:[budget('p',10000,[],{debut})],liensProvisions:[{id:'l',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]});

describe('A7 — précision du calendrier de provision active (L16)',()=>{
  it('paie à paie : fin prévue de période ouverte, écart et alerte approximatifs',()=>{
    const ff=faits({debutSuivi:'2026-12-28',regles:[mensuelle('s','revenu','Salaire fictif',200000,28),taxe()],reglagesPeriode:[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'s'}],versements:[{id:'v0',echeanceCle:'s@2026-12-28',dateReelle:'2026-12-28',montant:200000},{id:'v1',echeanceCle:'s@2027-01-28',dateReelle:'2027-01-27',montant:200000}]});
    const r=calculerBilansAvecBudgets(ff,bb('2026-12-28'),{aujourdhui:'2027-01-30',jusquau:'2027-02-15'});
    const p=r.periodes.find(x=>x.periode.debut==='2027-01-27')!;
    expect(p.periode).toMatchObject({finPrevue:true,previsionnelle:false});
    expect(p.projectionsProvisions?.[0]?.projection).toMatchObject({precision:'approximatif',ecart:40000,calendrierPrevisionnel:true,cumulProjete:20000,avertissement:{code:'A7',ecart:40000,precision:'approximatif'},depassementPrevu:{montant:40000,precision:'approximatif'},suggestion:[{actuelle:10000,supplement:40000,proposee:50000}]});
    expect(p.avertissements.find(a=>a.code==='A7')).toMatchObject({donnees:{ecart:40000,precision:'approximatif'}});
  });
  it('calendrier mensuel connu : même écart de 400 EUR, précision exacte conservée',()=>{
    const ff=faits({debutSuivi:'2027-01-01',regles:[mensuelle('s','revenu','Salaire fictif',200000,1),taxe()]});
    const r=calculerBilansAvecBudgets(ff,bb('2027-01-01'),{aujourdhui:'2027-02-02',jusquau:'2027-02-28'});
    const p=r.periodes.find(x=>x.periode.debut==='2027-02-01')!;
    expect(p.periode).toMatchObject({previsionnelle:false,finPrevue:false});
    expect(p.projectionsProvisions?.[0]?.projection).toMatchObject({precision:'exact',ecart:40000,calendrierPrevisionnel:false,cumulProjete:20000,avertissement:{code:'A7',ecart:40000,precision:'exact'}});
    expect(p.avertissements.find(a=>a.code==='A7')).toMatchObject({donnees:{ecart:40000,precision:'exact'}});
  });
});
