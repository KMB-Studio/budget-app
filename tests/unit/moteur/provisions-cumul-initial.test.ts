// M2 / CP-17 : montants fictifs, attendus arithmétiques indépendants du moteur.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecBudgets,calculerBilansAvecFiabilite,calculerBilansAvecEpargne,type FaitsBudgets,type FaitsMoteur} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,bilanDu} from './aides-budgets';
import {regle,faits} from './aides';
const debut='2026-12-01',cle='taxe@2027-10-15';
const charge={...regle('taxe','charge','Taxe annuelle',60000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'};
const o={jusquau:'2027-10-31',aujourdhui:debut} as const;
function f():FaitsMoteur{const base=faitsJeuDeDepart({debutSuivi:debut});return {...base,regles:[...base.regles,charge]};}
function b(montant:number|null=30000):FaitsBudgets{return {budgets:[...budgetsJeuDeDepart(debut),budget('p',0,[],{debut})],liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p',sourceInitiale:'reserve-declaree'}],cumulsInitiauxProvisions:[{id:'reserve-declaree',montant,distinction:'distincte-des-sommes-suivies'}]};}
const p=(x:ReturnType<typeof bilanDu>)=>x.budgets.lignes.find(l=>l.budgetId==='p')!;
const verifierGarde=(bb:FaitsBudgets,raison:string,ff=f())=>{const r=calculerBilansAvecBudgets(ff,bb,o);expect(r.periodes[0]?.resteLibre).toBeNull();expect(r.periodes[0]?.incoherences.some(k=>k.code==='K7'&&k.donnees.raison===raison)).toBe(true);expect(p(r.periodes[0]!).cumuleEntrant).toBe(0);};

describe('cumul initial déclaré, distinct et non confirmé (M2 / CP-17)',()=>{
  it('CP-17 : 300 euros déjà réservés sur 600, suggestion de 3 × 27,28 + 8 × 27,27, aucune dotation imposée',()=>{
    const r=calculerBilansAvecBudgets(f(),b(),o);const premier=r.periodes[0]!;
    expect(premier.resteLibre).toBe(32232);expect(premier.revenus).toBe(350000);
    expect(p(premier)).toMatchObject({dotation:0,cumuleEntrant:30000,cumuleEntrantSur:0,cumuleEntrantNonConfirme:30000,restant:30000,restantSur:0,restantNonConfirme:30000,cumulInitialDeclare:{sourceId:'reserve-declaree',ajoute:30000,entrantNonConfirme:30000,restantNonConfirme:30000}});
    const pj=premier.projectionsProvisions?.[0]?.projection;
    expect(pj).toMatchObject({cumulProjete:30000,ecart:30000});expect(pj?.suggestion.map(d=>d.proposee)).toEqual([...Array(3).fill(2728),...Array(8).fill(2727)]);
    expect(p(bilanDu(r,'2027-10-01'))).toMatchObject({cumuleEntrant:30000,depassement:30000,restant:0});
    expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);expect(r.periodes.flatMap(x=>x.budgets.depenses)).toEqual([]);
  });
  it('acceptation explicite des dotations : seule la moitié encore manquante est réservée, facture imputée une fois',()=>{
    const bb=b();bb.budgets.at(-1)!.dotations=[{dateEffet:debut,montant:2728},{dateEffet:'2027-03-01',montant:2727}];
    const ff=f();ff.versements=[{id:'paye',echeanceCle:cle,montant:60000,dateReelle:'2027-10-15'}];ff.statuts=[{cle,complete:true}];
    const r=calculerBilansAvecBudgets(ff,bb,{...o,aujourdhui:'2027-10-31'});
    expect(r.periodes.reduce((s,x)=>s+p(x).dotation,0)).toBe(30000);
    expect(r.periodes.reduce((s,x)=>s+(p(x).cumulInitialDeclare?.ajoute??0),0)).toBe(30000);
    expect(p(r.periodes.at(-1)!)).toMatchObject({depense:60000,depassement:0,restant:0});expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
    expect(r.periodes.reduce((s,x)=>s+(x.resteLibre??0),0)).toBe(11*32232-30000);
  });
  it('horizon court et recalcul : stock présent immédiatement, une seule injection et aucun fait muté',()=>{
    const ff=f(),bb=b(),avant=JSON.stringify([ff,bb]);const opt={jusquau:'2027-01-31',aujourdhui:debut} as const;
    const a=calculerBilansAvecBudgets(ff,bb,opt),c=calculerBilansAvecBudgets(ff,bb,opt);
    expect(a).toEqual(c);expect(JSON.stringify([ff,bb])).toBe(avant);
    expect(a.periodes.map(x=>p(x).cumulInitialDeclare?.ajoute)).toEqual([30000,0]);expect(a.periodes.map(x=>p(x).cumuleEntrant)).toEqual([30000,30000]);
    expect(a.periodes.flatMap(x=>x.lignes).some(l=>l.id===cle)).toBe(false);
  });
  it('dépenses à jour : la déclaration initiale n’est pas transformée en argent certain',()=>{
    const ff=faits({debutSuivi:debut,regles:[charge]});const bb=b();bb.budgets=[bb.budgets.at(-1)!];
    bb.confirmations=[{id:'c',periodeDebut:debut,jusquau:'2026-12-31',faiteLe:'2027-01-01T10:00:00Z'},{id:'c2',periodeDebut:'2027-01-01',jusquau:'2027-01-15',faiteLe:'2027-01-15T10:00:00Z'}];
    const r=calculerBilansAvecFiabilite(ff,bb,{}, {jusquau:'2027-01-31',aujourdhui:'2027-01-15'},{},{niveauCertain:true});
    expect(r.periodes.every(x=>p(x).restantNonConfirme===30000&&p(x).restantSur===0)).toBe(true);
    expect(r.periodes.every(x=>x.fiabiliteDetaillee.trois.argentRestant?.niveau!=='certain')).toBe(true);expect(r.periodes.every(x=>x.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('un cumul connu de zéro est une valeur, pas une source manquante',()=>{
    const r=calculerBilansAvecBudgets(f(),b(0),o);expect(r.periodes[0]?.resteLibre).toBe(32232);expect(p(r.periodes[0]!).cumulInitialDeclare?.ajoute).toBe(0);expect(r.periodes[0]?.projectionsProvisions?.[0]?.projection.ecart).toBe(60000);
  });
  it('montant inconnu ne devient jamais zéro',()=>verifierGarde(b(null),'cumul-initial-a-verifier'));
  it('recoupement non résolu avec un stock déjà suivi : aucune nouvelle réserve',()=>{const bb=b();bb.cumulsInitiauxProvisions![0]!.distinction='a-verifier';verifierGarde(bb,'cumul-initial-a-verifier');});
  it('une même source référencée par deux cycles est inutilisable pour les deux',()=>{const bb=b();bb.budgets.push(budget('p2',0,[],{debut}));bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe@2028-10-15',mode:'provisionnee',budgetId:'p2',sourceInitiale:'reserve-declaree'});verifierGarde(bb,'source-initiale-reutilisee');});
  it('deux déclarations avec le même id ne sont pas additionnées ni choisies automatiquement',()=>{const bb=b();bb.cumulsInitiauxProvisions!.push({id:'reserve-declaree',montant:20000,distinction:'distincte-des-sommes-suivies'});verifierGarde(bb,'source-initiale-dupliquee');});
  it('déclaration orpheline : aucune réserve inventée en fonction du libellé',()=>{const bb=b();bb.liensProvisions=[];verifierGarde(bb,'source-initiale-sans-lien');});
  it('un mouvement touchant ce stock initial non confirmé exige une ventilation avant de déclarer les origines',()=>{const bb=b();bb.deplacements=[{id:'d',date:'2026-12-12',montant:1000,de:{genre:'budget',budgetId:'p'},vers:{genre:'reste-libre'}}];verifierGarde(bb,'provenance-cumul-initial-a-ventiler');});
  it('une observation d’épargne ne se transforme pas en deuxième réserve ni en virement lié',()=>{
    const bb=b();const ff=f();const r=calculerBilansAvecEpargne(ff,bb,{}, {comptes:[{id:"A",libelle:"A",mode:"soldes",soldes:[{id:"s",date:debut,rang:1,montant:30000}],reserves:[]}]},o);
    expect(p(r.periodes[0]!).cumuleEntrant).toBe(30000);expect(r.periodes.flatMap(x=>x.budgets.deplacements.liste)).toEqual([]);expect(r.periodes[0]?.resteLibre).toBe(32232);
  });
  it('refuse un montant négatif, fractionnaire ou hors entier sûr',()=>{
    for(const n of [-1,0.5,Number.MAX_SAFE_INTEGER+1])expect(()=>calculerBilansAvecBudgets(f(),b(n),o)).toThrow();
  });
  it('des sources distinctes de même montant ne sont pas dédupliquées par le montant',()=>{
    const bb=b();bb.budgets.push(budget('p2',0,[],{debut}));
    bb.cumulsInitiauxProvisions!.push({id:'autre-reserve',montant:30000,distinction:'distincte-des-sommes-suivies'});
    bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe@2028-10-15',mode:'provisionnee',budgetId:'p2',sourceInitiale:'autre-reserve'});
    const r=calculerBilansAvecBudgets(f(),bb,o);expect(r.periodes[0]?.resteLibre).toBe(32232);
    expect(r.periodes[0]!.budgets.lignes.filter(l=>l.cumulInitialDeclare!==undefined).map(l=>l.cumuleEntrant)).toEqual([30000,30000]);
    const inverse=structuredClone(bb);inverse.cumulsInitiauxProvisions!.reverse();inverse.liensProvisions!.reverse();
    expect(calculerBilansAvecBudgets(f(),inverse,o)).toEqual(r);
  });
  it('un mouvement sans rapport avec la provision conserve sa provenance et celle du cumul initial',()=>{
    const bb=b();bb.deplacements=[{id:'d',date:'2027-01-12',montant:1000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}];
    const r=calculerBilansAvecEpargne(f(),bb,{}, {comptes:[{id:'A',libelle:'A',mode:'virements',soldes:[{id:'s',date:debut,rang:1,montant:0}],reserves:[]}]},{...o,aujourdhui:'2027-01-31'});
    expect(r.periodes[0]!.resteLibre).toBe(32232);expect(r.periodes[1]!.resteLibre).toBe(31232);
    expect(p(r.periodes[1]!).restantNonConfirme).toBe(30000);expect(p(r.periodes[1]!).restantSur).toBe(0);
    expect(r.periodes[1]!.budgets.deplacements.liste.find(x=>x.id==='d')?.origines.reduce((s,x)=>s+x.montant,0)).toBe(1000);
  });
  it('oracle arithmétique : 120 combinaisons de stocks, dotations et factures',()=>{
    for(const initial of [0,1,100,30000,60000,80000])
      for(const dotation of [0,1,2727,5000,10000])
        for(const facture of [1,30000,60000,90000]){
          const bb=b(initial);bb.budgets.at(-1)!.dotations=[{dateEffet:debut,montant:dotation}];
          const ff=f();ff.versements=[{id:'paye',echeanceCle:cle,montant:facture,dateReelle:'2027-10-15'}];ff.statuts=[{cle,complete:true}];
          const r=calculerBilansAvecBudgets(ff,bb,{...o,aujourdhui:'2027-10-31'});
          expect(r.periodes.reduce((s,x)=>s+(p(x).cumulInitialDeclare?.ajoute??0),0)).toBe(initial);
          expect(r.periodes.reduce((s,x)=>s+p(x).dotation,0)).toBe(11*dotation);
          expect(p(r.periodes.at(-1)!)).toMatchObject({depense:facture,depassement:Math.max(0,facture-initial-11*dotation),restant:Math.max(0,initial+11*dotation-facture)});
          expect(r.periodes.every(x=>x.budgets.equation?.juste)).toBe(true);
        }
  });
});
