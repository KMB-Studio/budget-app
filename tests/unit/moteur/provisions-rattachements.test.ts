import { describe, expect, it } from 'vitest';
import { calculerBilansAvecBudgets, calculerBilansAvecFiabilite, type FaitsBudgets, type FaitsMoteur } from '../../../src/engine/index';
import { faitsJeuDeDepart, budgetsJeuDeDepart, budget, bilanDu } from './aides-budgets';
import { regle } from './aides';
import type { LienProvision } from '../../../src/engine/provisions';
const cle='taxe@2027-10-15';
const lien:LienProvision={id:'taxe-2027',echeanceCle:cle,mode:'provisionnee',budgetId:'reserve-taxe'};
const charge={...regle('taxe','charge','Taxe',60000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'};
const f=():FaitsMoteur=>{const b=faitsJeuDeDepart();return {...b,regles:[...b.regles,charge]};};
const b=():FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('reserve-taxe',5000,[],{debut:'2027-07-01'})],liensProvisions:[lien]});
const o={jusquau:'2027-12-31',aujourdhui:'2027-09-01'} as const;
const reserve=(p:ReturnType<typeof bilanDu>)=>p.budgets.lignes.find(x=>x.budgetId==='reserve-taxe')!;

describe('provisions intégrées : échéance, rattachement, suggestion et confirmations',()=>{
  it('S-208 exact : A7 en septembre, impact octobre une fois, les trois termes de suggestion au centime',()=>{
    const r=calculerBilansAvecBudgets(f(),b(),o);const s=bilanDu(r,'2027-09-01'), oct=bilanDu(r,'2027-10-01');
    expect(s.resteLibre).toBe(27232);expect(oct.resteLibre).toBe(-12768);
    expect(s.avertissements.find(a=>a.code==='A7')?.donnees).toMatchObject({echeanceCle:cle,ecart:40000,date:'2027-10-15'});
    expect(s.projectionsProvisions?.[0]).toMatchObject({echeanceCle:cle,projection:{cumulProjete:20000,ecart:40000,suggestion:[{periodeDebut:'2027-09-01',actuelle:5000,supplement:20000,proposee:25000},{periodeDebut:'2027-10-01',actuelle:5000,supplement:20000,proposee:25000}]}});
  });
  it('la correction décidée des deux dotations supprime le manque sans réécrire juillet-août',()=>{
    const bb=b();bb.budgets.at(-1)!.dotations.push({dateEffet:'2027-09-01',montant:25000});
    const r=calculerBilansAvecBudgets(f(),bb,o);
    expect(reserve(bilanDu(r,'2027-08-01')).dotation).toBe(5000);expect(bilanDu(r,'2027-09-01').resteLibre).toBe(7232);expect(bilanDu(r,'2027-10-01').resteLibre).toBe(7232);
    expect(bilanDu(r,'2027-09-01').avertissements.some(a=>a.code==='A7')).toBe(false);
  });
  it('rattachement explicite à la période précédente : impact septembre, date de facture octobre conservée',()=>{
    const ff=f();ff.statuts=[{cle,rattachement:'periode-precedente'}];
    const r=calculerBilansAvecBudgets(ff,b(),o);const s=bilanDu(r,'2027-09-01');
    expect(s.lignes.find(l=>l.id===cle)?.dateNominale).toBe('2027-10-15');
    expect(s.resteLibre).toBe(-17768);expect(bilanDu(r,'2027-10-01').resteLibre).toBe(27232);
    expect(s.projectionsProvisions?.[0]?.projection.depassementPrevu).toMatchObject({periodeDebut:'2027-09-01',montant:45000});
    expect(s.avertissements.find(a=>a.code==='A7')?.donnees.date).toBe('2027-10-15');
  });
  it('annulation : décision explicite et archivage laissent le reliquat réservé, charge entière dans la période',()=>{
    const bb=b();bb.budgets.at(-1)!.archiveLe='2027-09-01';bb.liensProvisions=[{id:'non',echeanceCle:cle,mode:'non-provisionnee'}];
    const r=calculerBilansAvecBudgets(f(),bb,o);
    expect(reserve(bilanDu(r,'2027-09-01'))).toMatchObject({dotation:0,restant:10000});
    expect(bilanDu(r,'2027-10-01').resteLibre).toBe(-27768);expect(r.periodes.flatMap(p=>p.budgets.deplacements.liste)).toEqual([]);
  });
  it('anticipe non confirmé puis confirmation effective : arrêt seulement après confirmation',()=>{
    const ff=f();ff.versements=[{id:'v',echeanceCle:cle,montant:60000,dateReelle:'2027-09-15',paiementAnticipe:{confirmation:{montant:60000,dateDuFait:'2027-09-15',faiteLe:'2027-09-20'}}}];ff.statuts=[{cle,complete:true,rattachement:'date-reelle'}];
    const avant=calculerBilansAvecBudgets(ff,b(),{...o,aujourdhui:'2027-09-19'});
    const apres=calculerBilansAvecBudgets(ff,b(),{...o,aujourdhui:'2027-09-20'});
    expect(reserve(bilanDu(avant,'2027-10-01')).dotation).toBe(5000);expect(reserve(bilanDu(apres,'2027-10-01')).dotation).toBe(0);
  });
  it('les deux occurrences du même fournisseur restent distinctes, y compris les reliquats',()=>{
    const ff=f();ff.regles=ff.regles.filter(r=>r.id!=='taxe').concat({...charge,versions:[{...charge.versions[0]!,frequence:{type:'irreguliere',dates:[{date:'2027-09-15',montant:12000},{date:'2027-10-15',montant:60000}]}}]});
    const nouvelle='taxe@2027-09-15';ff.versements=[{id:'v1',echeanceCle:nouvelle,dateReelle:'2027-09-15',montant:12000},{id:'v2',echeanceCle:cle,dateReelle:'2027-10-15',montant:60000}];
    const bb=b();bb.budgets.push(budget('cycle-sept',5000,[],{debut:'2027-07-01'}));bb.liensProvisions!.push({id:'sept',echeanceCle:nouvelle,mode:'provisionnee',budgetId:'cycle-sept'});
    const r=calculerBilansAvecBudgets(ff,bb,{...o,aujourdhui:'2027-12-31'});
    const p=bilanDu(r,'2027-10-01');expect(p.budgets.lignes.find(x=>x.budgetId==='cycle-sept')).toMatchObject({dotation:0,restant:3000});expect(reserve(p).depassement).toBe(40000);
    expect(p.budgets.equation?.juste).toBe(true);
  });
  it('projection future R18 : facture attendue, sans flux réalisé fictif',()=>{
    const r=calculerBilansAvecFiabilite(f(),b(),{},o);const oct=r.periodes.find(p=>p.periode.debut==='2027-10-01')!;
    expect(oct.fiabiliteDetaillee.trois.termes.juste).toBe(true);expect(oct.budgets.depenses).toHaveLength(0);
  });
});
