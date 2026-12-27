import {describe,expect,it} from 'vitest';
import {calculerBilansAvecBudgets,calculerBilansAvecFiabilite,type FaitsBudgets,type FaitsMoteur,type DateCivile} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,bilanDu} from './aides-budgets';
import {regle} from './aides';
const cle='facture@2027-12-15';
const b=():FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('p',5000,[])],liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]});
function f(date:DateCivile='2027-10-15',montant=60000):FaitsMoteur {const base=faitsJeuDeDepart();return {...base,regles:[...base.regles,{...regle('facture','charge','Facture annuelle',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'}],versements:[{id:'v',echeanceCle:cle,dateReelle:date,montant}],statuts:[{cle,complete:true}]};}
const opts={jusquau:'2027-12-31',aujourdhui:'2027-12-31'} as const;
const prov=(p:ReturnType<typeof bilanDu>)=>p.budgets.lignes.find(x=>x.budgetId==='p')!;
const dot=(r:ReturnType<typeof calculerBilansAvecBudgets>)=>r.periodes.map(p=>prov(p).dotation);

describe('arrêt réel confirmé — décision explicite de Sylvain, 22 décembre',()=>{
  it('facture payée en octobre, toujours rattachée à décembre : arrêt après octobre, une imputation de 600 euros',()=>{
    const r=calculerBilansAvecBudgets(f(),b(),opts);
    expect(dot(r)).toEqual([...Array(10).fill(5000),0,0]);
    const oct=bilanDu(r,'2027-10-01'),nov=bilanDu(r,'2027-11-01'),dec=bilanDu(r,'2027-12-01');
    expect(oct.resteLibre).toBe(27232);expect(nov.resteLibre).toBe(32232);expect(dec.resteLibre).toBe(22232);
    expect(dec.lignes.find(l=>l.id===cle)).toMatchObject({montantCompte:60000,datesReelles:['2027-10-15'],provisionBudgetId:'p'});
    expect(prov(dec)).toMatchObject({cumuleEntrant:50000,dotation:0,depense:60000,depassement:10000,restant:0});
    expect(r.periodes.reduce((s,p)=>s+prov(p).depense,0)).toBe(60000);
    expect(r.periodes.reduce((s,p)=>s+(p.resteLibre??0),0)).toBe(326784);
    expect(r.periodes.every(p=>p.budgets.equation?.juste)).toBe(true);
  });
  it('l’arrêt est identique avec horizon court, la facture reste hors périodes et n’est pas injectée artificiellement',()=>{
    const r=calculerBilansAvecBudgets(f(),b(),{jusquau:'2027-11-30',aujourdhui:'2027-11-01'});
    expect(dot(r)).toEqual([...Array(10).fill(5000),0]);
    expect(r.periodes.flatMap(p=>p.lignes).some(l=>l.id===cle)).toBe(false);
    expect(r.versementsHorsPeriodes.some(v=>v.id==='v')).toBe(true);
    expect(bilanDu(r,'2027-11-01').resteLibre).toBe(32232);
  });
  it('sans confirmation effective, les dotations restent en place, puis s’arrêtent sur la date réelle',()=>{
    const ff=f();ff.versements![0]!.paiementAnticipe={confirmation:{montant:60000,dateDuFait:'2027-10-15',faiteLe:'2027-11-05'}};
    const avant=calculerBilansAvecBudgets(ff,b(),{...opts,aujourdhui:'2027-11-04'});
    const apres=calculerBilansAvecBudgets(ff,b(),{...opts,aujourdhui:'2027-11-05'});
    expect(dot(avant)).toEqual(Array(12).fill(5000));expect(dot(apres)).toEqual([...Array(10).fill(5000),0,0]);
  });
  it('deux acomptes réels : le dernier règlement complet décide de l’arrêt',()=>{
    const ff=f('2027-10-15',30000);ff.versements!.push({id:'v2',echeanceCle:cle,dateReelle:'2027-11-03',montant:30000});
    const r=calculerBilansAvecBudgets(ff,b(),opts);expect(dot(r)).toEqual([...Array(11).fill(5000),0]);
    expect(prov(bilanDu(r,'2027-12-01'))).toMatchObject({depense:60000,cumuleEntrant:55000,depassement:5000,restant:0});
  });
  it('le reliquat reste réservé, pas ajouté deux fois au reste libre',()=>{
    const r=calculerBilansAvecBudgets(f('2027-10-15',48000),b(),opts);
    expect(prov(bilanDu(r,'2027-12-01'))).toMatchObject({depassement:0,restant:2000});
    expect(r.periodes.reduce((s,p)=>s+(p.resteLibre??0),0)).toBe(336784);
  });
  it('la chaîne R18 continue de lire le flux brut, une fois, même si les dates diffèrent',()=>{
    const r=calculerBilansAvecFiabilite(f(),b(),{},opts);
    expect(r.periodes.every(p=>p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
    expect(r.periodes.flatMap(p=>p.budgets.depenses)).toEqual([]);
  });
  it('un mouvement dans le budget consommé avant sa période comptable reste à vérifier',()=>{
    const bb=b();bb.deplacements=[{id:'d',date:'2027-11-01',montant:1000,de:{genre:'budget',budgetId:'p'},vers:{genre:'reste-libre'}}];
    const r=calculerBilansAvecBudgets(f(),bb,opts);
    const p=bilanDu(r,'2027-11-01');expect(p.resteLibre).toBeNull();expect(p.incoherences.some(k=>k.code==='K7'&&k.donnees.raison==='provenance-a-ventiler')).toBe(true);
  });
  it('règlement après la période choisie : ne pas inventer une ventilation des dotations tardives',()=>{
    const ff=f('2027-12-20');ff.statuts=[{cle,complete:true,rattachement:'periode-precedente'}];
    const r=calculerBilansAvecBudgets(ff,b(),opts);
    expect(bilanDu(r,'2027-12-01').resteLibre).toBeNull();expect(r.periodes.some(p=>p.incoherences.some(k=>k.code==='K7'&&k.donnees.raison==='paiement-apres-rattachement-a-ventiler'))).toBe(true);
  });
  it('horizon très court, échéance nominale au-delà du calendrier connu : arrêt observable sans inventer décembre',()=>{
    const r=calculerBilansAvecBudgets(f('2027-05-15'),b(),{jusquau:'2027-06-30',aujourdhui:'2027-06-01'});
    expect(dot(r)).toEqual([5000,5000,5000,5000,5000,0]);
    expect(r.periodes.flatMap(p=>p.lignes).some(l=>l.id===cle)).toBe(false);
    expect(r.versementsHorsPeriodes.some(v=>v.id==='v')).toBe(true);
    expect(r.periodes.every(p=>p.budgets.equation?.juste)).toBe(true);
  });
  it('un paiement daté plus tard n’arrête pas les dotations même si la ligne est marquée complète',()=>{
    const r=calculerBilansAvecBudgets(f('2027-10-15'),b(),{...opts,aujourdhui:'2027-10-14'});
    expect(dot(r)).toEqual(Array(12).fill(5000));
  });
  it('oracle indépendant : 120 combinaisons mois réel, montant, dotation ; somme des dotations + dépassement − reliquat = facture',()=>{
    const valeurs=[1,4999,5000,12000,33001,48000,59999,60000,60001,90000];
    for(let mois=1;mois<=12;mois++)for(const montant of valeurs){
      const date=`2027-${String(mois).padStart(2,'0')}-15` as DateCivile;
      const bb=b();const d=5000+(montant%17);bb.budgets.at(-1)!.dotations[0]!.montant=d;
      const r=calculerBilansAvecBudgets(f(date,montant),bb,opts);
      const acquis=mois*d,depassement=Math.max(0,montant-acquis),reliquat=Math.max(0,acquis-montant);
      expect(dot(r)).toEqual([...Array(mois).fill(d),...Array(12-mois).fill(0)]);
      const dec=prov(bilanDu(r,'2027-12-01'));
      expect(dec).toMatchObject({depense:montant,depassement,restant:reliquat});
      expect(acquis+depassement-reliquat).toBe(montant);
      expect(r.periodes.reduce((s,p)=>s+(p.resteLibre??0),0)).toBe(12*32232-acquis-depassement);
      expect(r.periodes.every(p=>p.budgets.equation?.juste)).toBe(true);
    }
  });

});
