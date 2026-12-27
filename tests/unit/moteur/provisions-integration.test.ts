// Cas de recette fictifs : passage par les véritables bilans, pas par un oracle du nouveau composant.
import { describe, expect, it } from 'vitest';
import { calculerBilansAvecBudgets, calculerBilansAvecFiabilite, type FaitsBudgets, type FaitsMoteur, type DateCivile } from '../../../src/engine/index';
import { faitsJeuDeDepart, budgetsJeuDeDepart, budget, bilanDu } from './aides-budgets';
import { regle } from './aides';
import type { LienProvision } from '../../../src/engine/provisions';

const cle='facture@2027-12-15';
const lien:LienProvision={id:'cycle-2027',echeanceCle:cle,mode:'provisionnee',budgetId:'provision-facture'};
const charge=(supplement: Partial<Parameters<typeof regle>[5]>={}) => ({...regle('facture','charge','Facture annuelle',60000,{type:'annuelle',ancrage:'2020-12-15'},supplement),categorie:'taxe'});
function base(supplement:Partial<FaitsMoteur>={}):FaitsMoteur {
  const b=faitsJeuDeDepart();return {...b,regles:[...b.regles,charge()],...supplement};
}
function budgets(dot=5000,debut:DateCivile='2027-01-01',liens:LienProvision[]=[lien]):FaitsBudgets {
  return {...{budgets:[...budgetsJeuDeDepart(),budget('provision-facture',dot,[],{debut})]},liensProvisions:liens};
}
const options={jusquau:'2027-12-31',aujourdhui:'2027-12-31'} as const;
function payer(montant:number,date:DateCivile,complete=true,anticipe=false):FaitsMoteur {
  return base({versements:[{id:'paiement-facture',echeanceCle:cle,montant,dateReelle:date,...(anticipe?{paiementAnticipe:{confirmation:null}}:{})}],statuts:[{cle,complete,rattachement:'date-reelle'}]});
}
const provision=(p:ReturnType<typeof bilanDu>)=>p.budgets.lignes.find(x=>x.budgetId==='provision-facture')!;

describe('provisions intégrées — cycle explicite sans cumul initial déclaré',()=>{
  it('S-60/S-61 : la facture payée est conservée à son montant, mais imputée une seule fois',()=>{
    const r=calculerBilansAvecBudgets(payer(60000,'2027-12-15'),budgets(),options);
    expect(r.periodes).toHaveLength(12);
    expect(r.periodes.map(p=>p.resteLibre)).toEqual(Array(12).fill(27232));
    const dec=bilanDu(r,'2027-12-01');const p=provision(dec);
    expect(dec.lignes.find(l=>l.id===cle)).toMatchObject({montantCompte:60000,montantRecu:60000,provisionBudgetId:'provision-facture'});
    expect(dec.charges).toBe(bilanDu(r,'2027-11-01').charges);
    expect(p).toMatchObject({dotation:5000,cumuleEntrant:55000,depense:60000,depassement:0,restant:0});
    expect(r.periodes.every(p=>p.budgets.equation?.juste)).toBe(true);
    expect(r.periodes.reduce((s,p)=>s+provision(p).dotation,0)).toBe(60000);
  });
  it('S-62 : dépassement de trente euros, pas de seconde charge',()=>{
    const d=bilanDu(calculerBilansAvecBudgets(payer(63000,'2027-12-15'),budgets(),options),'2027-12-01');
    expect(d.resteLibre).toBe(24232);expect(provision(d)).toMatchObject({depense:63000,depassement:3000,restant:0});expect(d.budgets.equation?.juste).toBe(true);
  });
  it('S-64 : paiement anticipé réellement réalisé en octobre, arrêt des dotations suivantes',()=>{
    const b=budgets(6667,'2027-04-01');
    b.budgets.at(-1)!.dotations.push({dateEffet:'2027-10-01',montant:6666});
    const r=calculerBilansAvecBudgets(payer(60000,'2027-10-15'),b,options);
    const oct=bilanDu(r,'2027-10-01');
    expect(provision(oct)).toMatchObject({dotation:6666,disponible:46668,depense:60000,depassement:13332,restant:0});
    expect(provision(bilanDu(r,'2027-11-01')).dotation).toBe(0);
    expect(provision(bilanDu(r,'2027-12-01')).dotation).toBe(0);
    expect(oct.lignes.find(l=>l.id===cle)?.datesReelles).toEqual(['2027-10-15']);
    expect(r.periodes.every(p=>p.budgets.equation?.juste)).toBe(true);
  });
  it('S-65 : reliquat protégé après règlement inférieur',()=>{
    const r=calculerBilansAvecBudgets(payer(58000,'2027-12-15'),budgets(),options);
    expect(provision(bilanDu(r,'2027-12-01'))).toMatchObject({depense:58000,restant:2000,depassement:0});
  });
  it('S-208 : une facture attendue ne consomme le reste libre en plus que dans sa période',()=>{
    const r=calculerBilansAvecBudgets(base(),budgets(5000,'2027-09-01'),{...options,aujourdhui:'2027-11-01'});
    expect(bilanDu(r,'2027-11-01').resteLibre).toBe(27232);
    const dec=bilanDu(r,'2027-12-01');expect(dec.resteLibre).toBe(-12768);
    expect(provision(dec)).toMatchObject({depense:60000,depassement:40000,restant:0});
    expect(dec.budgets.equation?.juste).toBe(true);
  });
  it('R18 : flux réel de la facture intégrale et chaîne des trois montants, sans faux fait',()=>{
    const r=calculerBilansAvecFiabilite(payer(60000,'2027-12-15'),budgets(),{},options);
    const p=r.periodes.at(-1)!;
    expect(p.resteLibre).toBe(27232);expect(p.fiabiliteDetaillee.trois.termes.juste).toBe(true);
    expect(p.budgets.depenses).toHaveLength(0);
  });
  it('K7 : choix contradictoires explicites, aucun montant unique fiable',()=>{
    const r=calculerBilansAvecBudgets(base(),budgets(5000,'2027-01-01',[lien,{id:'contradictoire',echeanceCle:cle,mode:'non-provisionnee'}]),options);
    const p=bilanDu(r,'2027-12-01');expect(p.incoherences.some(k=>k.code==='K7')).toBe(true);expect(p.resteLibre).toBeNull();
  });
  it('une déclaration anticipée sans confirmation ne termine pas le cycle',()=>{
    const r=calculerBilansAvecBudgets(payer(60000,'2027-10-15',true,true),budgets(),{...options,aujourdhui:'2027-10-20'});
    expect(provision(bilanDu(r,'2027-11-01')).dotation).toBe(5000);
  });
  it('une charge inconnue demeure inconnue et ne consomme pas zéro comme fait certain',()=>{
    const b=base();b.regles=b.regles.map(r=>r.id!=='facture'?r:charge({montantInconnu:true}));
    const p=bilanDu(calculerBilansAvecBudgets(b,budgets(),options),'2027-12-01');
    expect(p.resteLibre).toBeNull();expect(p.manques.some(m=>m.ligneId===cle)).toBe(true);
    expect(provision(p).restant).toBe(60000);
  });
});
