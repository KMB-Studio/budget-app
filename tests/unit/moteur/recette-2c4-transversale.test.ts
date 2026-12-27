// Recette des scénarios historiques du lot 2C-4 : chiffres de la spécification,
// données fictives, aucune fonction du moteur utilisée comme oracle de ses totaux.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecBudgets,calculerBilansAvecFiabilite,calculerBilansAvecEpargne,
  calculerCoutsAnnuels,calculerListeEcheancesAVenir,calculerSuggestionsProvisions,calculerFinsCredits,
  construireApercuPeriodeSuivante,type FaitsBudgets,type FaitsMoteur,type DateCivile,type OptionsCalcul} from '../../../src/engine/index';
import {faits,mensuelle,regle,avecRecus,recu,jourChoisi} from './aides';
import {budget,bilanDu,faitsJeuDeDepart,budgetsJeuDeDepart} from './aides-budgets';

const recetteOptions={aujourdhui:'2027-11-30',jusquau:'2027-11-30'} as const;
const taxe='taxe@2027-10-15';
const lier=(echeanceCle:string,budgetId:string)=>({id:budgetId,echeanceCle,mode:'provisionnee' as const,budgetId});
const ligneReserve=(p:ReturnType<typeof bilanDu>,id:string)=>p.budgets.lignes.find(x=>x.budgetId===id)!;
const total=(r:ReturnType<typeof calculerBilansAvecBudgets>)=>r.periodes.reduce((s,p)=>{expect(p.resteLibre).not.toBeNull();return s+p.resteLibre!;},0);
const toutesLignes=(r:ReturnType<typeof calculerListeEcheancesAVenir>)=>[...(r.courante?.lignes??[]),...(r.suivante?.lignes??[]),...r.longTerme,...r.passeesNonConfirmees,...r.datesAVerifier];
function retraite(montant=60000,provision=true){
  const debut='2026-11-01';
  const ff=avecRecus(faits({debutSuivi:debut,regles:[
    mensuelle('r','revenu','Retraite fictive',145000,28),
    regle('c','revenu','Complément fictif',30000,{type:'trimestrielle',ancrage:'2020-01-15'}),
    {...mensuelle('l','charge','Charges fictives',90000,5),categorie:'logement'},
    {...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'},
  ]}),[recu('taxe','2027-10-15','2027-10-15',montant)]);
  const bb:FaitsBudgets={budgets:[budget('quotidien',40000,['courses'],{debut}),...(provision?[budget('cycle-2027',5000,[],{debut,archiveLe:'2027-11-01'}),budget('cycle-2028',5000,[],{debut:'2027-11-01'})]:[])],
    ...(provision?{liensProvisions:[lier(taxe,'cycle-2027'),lier('taxe@2028-10-15','cycle-2028')]}:{})};
  return {ff,bb};
}
describe('S-203 — recette d’intégration exacte et variantes',()=>{
  it('mars 100 €, avril et octobre 400 €, novembre nouveau cycle 100 €, année 2 400 €',()=>{
    const {ff,bb}=retraite();
    const r=calculerBilansAvecFiabilite(ff,bb,{},recetteOptions);
    for(const [date,revenus,libre] of [['2027-03-01',145000,10000],['2027-04-01',175000,40000],['2027-10-01',175000,40000],['2027-11-01',145000,10000]] as const){
      const p=bilanDu(r,date);expect(p).toMatchObject({revenus,charges:90000,resteLibre:libre});
      expect(p.budgets.lignes.reduce((s,b)=>s+b.dotation,0)).toBe(45000);
    }
    const oct=bilanDu(r,'2027-10-01');
    expect(ligneReserve(oct,'cycle-2027')).toMatchObject({dotation:5000,cumuleEntrant:55000,depense:60000,restant:0,depassement:0});
    expect(ligneReserve(bilanDu(r,'2027-11-01'),'cycle-2028').dotation).toBe(5000);
    expect(total({...r,periodes:r.periodes.slice(0,12)})).toBe(240000);
    expect(r.periodes.slice(0,12).reduce((s,p)=>s+(p.revenus??0),0)).toBe(1860000);
    expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
    expect(oct.lignes.filter(l=>l.id===taxe)).toEqual([expect.objectContaining({montantCompte:60000,montantRecu:60000,provisionBudgetId:'cycle-2027'})]);
  });
  it('variante b : 630 € payés, 30 € de dépassement, octobre 370 €',()=>{
    const {ff,bb}=retraite(63000),r=calculerBilansAvecBudgets(ff,bb,recetteOptions),oct=bilanDu(r,'2027-10-01');
    expect(oct.resteLibre).toBe(37000);expect(ligneReserve(oct,'cycle-2027')).toMatchObject({depense:63000,depassement:3000,restant:0});
    expect(total({...r,periodes:r.periodes.slice(0,12)})).toBe(237000);
  });
  it('variante c : sans provision, octobre −150 €, autres mois +50 €, même année 2 400 €',()=>{
    const a=retraite(),b=retraite(60000,false);
    const r=calculerBilansAvecBudgets(b.ff,b.bb,recetteOptions),avec=calculerBilansAvecBudgets(a.ff,a.bb,recetteOptions);
    expect(bilanDu(r,'2027-10-01').resteLibre).toBe(-15000);
    for(const p of r.periodes.filter(p=>p.periode.debut!=='2027-10-01'))expect(p.resteLibre).toBe(bilanDu(avec,p.periode.debut).resteLibre!+5000);
    expect(total({...r,periodes:r.periodes.slice(0,12)})).toBe(240000);
  });
});
describe('S-245 et S-66 — cumul et annulation sans report inventé',()=>{
  it('S-245 : 12 × 272,32 € propres, total 3 267,84 € ; 600 € réservés et consommés une fois, aucun report déclaré',()=>{
    const ff=faitsJeuDeDepart();
    const cle='assurance@2027-12-15';
    ff.regles.push({...regle('assurance','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'assurance'});
    const bb={budgets:[...budgetsJeuDeDepart(),budget('p',5000,[])],liensProvisions:[lier(cle,'p')]};
    const r=calculerBilansAvecFiabilite(ff,bb,{}, {aujourdhui:'2027-01-01',jusquau:'2027-12-31'});
    expect(r.periodes.map(p=>p.resteLibre)).toEqual(Array(12).fill(27232));
    expect(total(r)).toBe(326784);
    expect(r.periodes.reduce((s,p)=>s+ligneReserve(p,'p').dotation,0)).toBe(60000);
    expect(r.periodes.reduce((s,p)=>s+ligneReserve(p,'p').depense,0)).toBe(60000);
    expect(r.periodes.every(p=>p.report.declaration===null&&p.report.sortant.every(s=>s.statut!=='sur'))).toBe(true);
    expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('S-66 : 300 € cumulés lorsque la provision est annulée, restent réservés après l’annulation',()=>{
    const ff=faitsJeuDeDepart();const cle='assurance@2027-12-15';
    ff.regles.push({...regle('assurance','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'assurance'});
    const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget('p',5000,[],{archiveLe:'2027-07-01'})],liensProvisions:[{id:'p',echeanceCle:cle,mode:'non-provisionnee'}]};
    const r=calculerBilansAvecBudgets(ff,bb,{aujourdhui:'2027-07-01',jusquau:'2027-12-31'});
    expect(ligneReserve(bilanDu(r,'2027-07-01'),'p')).toMatchObject({dotation:0,restant:30000});
    expect(ligneReserve(bilanDu(r,'2027-12-01'),'p')).toMatchObject({dotation:0,depense:0,restant:30000});
    expect(bilanDu(r,'2027-12-01').resteLibre).toBe(-27768);
    expect(r.periodes.flatMap(p=>p.budgets.deplacements.liste)).toEqual([]);
  });
});

const cle='taxe@2027-04-15',credit='c@2027-04-10';
const scenario=()=>{
  const ff=faits({regles:[
    mensuelle('s','revenu','Salaire fictif',200000,28),
    {...mensuelle('l','charge','Loyer fictif',70000,5),categorie:'logement'},
    {...mensuelle('c','credit','Crédit fictif',22000,10,{derniereEcheance:'2027-04-10'}),categorie:'credit'},
    {...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-04-15'}),categorie:'taxe'},
    {...regle('a','charge','Assurance fictive',12000,{type:'annuelle',ancrage:'2020-08-15'}),categorie:'assurance'},
  ],versements:[
    {id:'p1',echeanceCle:'c@2027-01-10',montant:22000,dateReelle:'2027-01-10'},
    {id:'p2',echeanceCle:'c@2027-02-10',montant:22000,dateReelle:'2027-02-10'},
    {id:'p3',echeanceCle:'c@2027-03-10',montant:22000,dateReelle:'2027-03-10'},
    {id:'p4',echeanceCle:credit,montant:22000,dateReelle:'2027-04-10'},
    {id:'acompte',echeanceCle:cle,montant:30000,dateReelle:'2027-04-14'},
  ],statuts:[{cle,dateNominale:'2027-04-18',complete:false}]});
  const bb:FaitsBudgets={budgets:[budget('courses',30000,['courses']),budget('p',15000,[])],liensProvisions:[lier(cle,'p')],remboursements:[{id:'r',date:'2027-04-16',montant:10000,echeanceCle:cle}]};
  return {ff,bb};
};
const o={aujourdhui:'2027-04-20',jusquau:'2027-12-31'} as const;
function lectures(ff:FaitsMoteur,bb:FaitsBudgets,options:OptionsCalcul & {aujourdhui:DateCivile}=o){
  const faits=JSON.stringify([ff,bb]);
  const b=calculerBilansAvecFiabilite(ff,bb,{},options);
  const x={b,a:construireApercuPeriodeSuivante(b),c:calculerCoutsAnnuels(ff,bb,options.aujourdhui),e:calculerListeEcheancesAVenir(ff,bb,options),s:calculerSuggestionsProvisions(ff,bb,options),f:calculerFinsCredits(ff,bb,options)};
  const e=calculerBilansAvecEpargne(ff,bb,{}, {comptes:[{id:'A',libelle:'Livret fictif',mode:'virements',soldes:[],reserves:[]}]},options);
  expect(e.periodes).toEqual(b.periodes);
  expect(JSON.stringify([ff,bb])).toBe(faits);
  expect(calculerBilansAvecFiabilite(ff,bb,{},options)).toEqual(b);
  expect(new Set(toutesLignes(x.e).map(l=>l.cle)).size).toBe(toutesLignes(x.e).length);
  expect(b.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  return x;
}
describe('Recette transversale — même monde, lectures distinctes',()=>{
  it('acompte 300 €, remboursement 100 €, dette 300 € ; charge suivante 120 €, crédit terminé 220 €',()=>{
    const {ff,bb}=scenario(),r=lectures(ff,bb),avril=bilanDu(r.b,'2027-04-01');
    expect(avril.resteLibre).toBe(63000); // 2 000 − 700 − 220 − 300 − 150
    expect(ligneReserve(avril,'p')).toMatchObject({dotation:15000,depense:60000,remboursements:10000,restant:10000,restantSur:0});
    expect(r.c.echeancesPasseesNonConfirmees.find(x=>x.cle===cle)).toMatchObject({date:'2027-04-18',payeConfirme:30000,restant:30000});
    expect(toutesLignes(r.e).find(x=>x.cle===cle)).toMatchObject({date:'2027-04-18',montantConfirme:30000,montantRestant:30000,provisionBudgetId:'p'});
    expect(r.s.suggestions.some(s=>s.echeanceCle===cle)).toBe(false);
    expect(r.f.credits[0]).toMatchObject({creditId:'c',montantLibereParEcheance:22000,premiereEvitee:{date:'2027-05-10'}});
    expect(r.a).toMatchObject({etat:'apercu-non-confirme',resteLibrePrevisionnelPropre:85000}); // dotation encore active
    expect(r.a).not.toHaveProperty('total');
    expect(r.s.suggestions.find(s=>s.echeanceCle==='a@2027-08-15')?.projection.suggestion.map(s=>s.proposee)).toEqual([2400,2400,2400,2400,2400]);
    expect(r.c.lignes.find(x=>x.cle==='a@2027-08-15')?.restant).toBe(12000);
  });
  it('règlement final tardif confirmé dans le même mois, remboursement conservé ; après paiement, mai 1 000 € propres',()=>{
    const {ff,bb}=scenario();ff.versements!.push({id:'solde',echeanceCle:cle,montant:30000,dateReelle:'2027-04-19'});
    ff.statuts![0]!.complete=true;
    const r=lectures(ff,bb);
    expect(ligneReserve(bilanDu(r.b,'2027-04-01'),'p')).toMatchObject({restant:10000,depense:60000,remboursements:10000});
    expect(ligneReserve(bilanDu(r.b,'2027-05-01'),'p').dotation).toBe(0);
    expect(r.c.echeancesPasseesNonConfirmees.some(x=>x.cle===cle)).toBe(false);
    expect(toutesLignes(r.e).some(x=>x.cle===cle)).toBe(false);
    expect(r.a).toMatchObject({resteLibrePrevisionnelPropre:100000});
    expect(r.f.credits[0]?.montantLibereParEcheance).toBe(22000);
  });
  it('ancienne mensualité non réglée : rien n’est inventé, fin calendaire mais montant non libéré',()=>{
    const {ff,bb}=scenario();ff.versements=ff.versements!.filter(v=>v.id!=='p2');
    const r=lectures(ff,bb);
    expect(r.f.credits[0]).toMatchObject({montantLibereParEcheance:null,anciennesEcheancesNonConfirmees:[{cle:'c@2027-02-10',montantRestant:22000}]});
    expect(r.c.echeancesPasseesNonConfirmees.find(x=>x.cle==='c@2027-02-10')?.restant).toBe(22000);
    expect(toutesLignes(r.e).find(x=>x.cle==='c@2027-02-10')?.montantRestant).toBe(22000);
  });
  it('remboursement en mai : +100 € en mai, pas dans la réserve ni une baisse de dette',()=>{
    const {ff,bb}=scenario();bb.remboursements![0]!.date='2027-05-05';
    const r=lectures(ff,bb,{...o,aujourdhui:'2027-05-10'});
    expect(ligneReserve(bilanDu(r.b,'2027-04-01'),'p').restant).toBe(0);
    expect(bilanDu(r.b,'2027-05-01').resteLibre).toBe(95000);
    expect(r.c.echeancesPasseesNonConfirmees.find(x=>x.cle===cle)?.restant).toBe(30000);
  });
  it('acompte anticipé non confirmé, sans remboursement : le solde de la facture reste 600 €',()=>{
    const {ff,bb}=scenario();ff.versements!.find(v=>v.id==='acompte')!.paiementAnticipe={confirmation:null};bb.remboursements=[];
    const r=lectures(ff,bb);
    expect(r.c.echeancesPasseesNonConfirmees.find(x=>x.cle===cle)).toMatchObject({payeConfirme:0,restant:60000});
    expect(toutesLignes(r.e).find(x=>x.cle===cle)).toMatchObject({montantConfirme:0,montantRestant:60000,montantSaisiNonRealise:30000});
    expect(ligneReserve(bilanDu(r.b,'2027-05-01'),'p').dotation).toBe(15000);
  });
  it('jour choisi : date civile et période comptable de la charge déplacée restent distinctes et uniques',()=>{
    const {ff,bb}=scenario();ff.reglagesPeriode=[jourChoisi(12)];ff.debutSuivi='2027-01-12';
    bb.budgets.forEach(b=>{b.debut='2027-01-12';b.dotations[0]!.dateEffet='2027-01-12';}); // calendrier cohérent
    ff.versements=ff.versements!.filter(v=>v.id!=='p1');
    const r=lectures(ff,bb);
    expect(toutesLignes(r.e).find(x=>x.cle===cle)).toMatchObject({date:'2027-04-18',periodeComptable:'2027-04-12'});
    expect(r.f.credits[0]?.premiereEvitee?.periode).toMatchObject({debut:'2027-04-12',fin:'2027-05-12'});
  });
  it('paie à paie : périodes prévisionnelles explicites, jamais de report supposé disponible',()=>{
    const {ff,bb}=scenario();ff.reglagesPeriode=[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'s'}];
    ff.debutSuivi='2027-01-28';
    ff.versements=ff.versements!.filter(v=>v.id!=='p1').concat([recu('s','2027-01-28','2027-01-28',200000).versement,recu('s','2027-02-28','2027-02-27',200000).versement,recu('s','2027-03-28','2027-03-28',200000).versement]);
    bb.budgets.forEach(b=>{b.debut='2027-01-28';b.dotations[0]!.dateEffet='2027-01-28';});
    // Pas de remboursement à ventiler à cheval sur des périodes non réalisées.
    bb.remboursements=[];
    const r=lectures(ff,bb,{...o,avecPrevisions:true});
    expect(r.a).toMatchObject({etat:'apercu-non-confirme',periode:{previsionnelle:true}});
    expect(r.a).not.toHaveProperty('total');
    expect(r.b.periodes.filter(p=>p.periode.previsionnelle).every(p=>p.report.total===null)).toBe(true);
  });
});
describe('Autres variantes exactes du catalogue',()=>{
  it('S-63 : neuf dotations effectivement activées en avril, au centime, sans dépassement',()=>{
    const ff=faitsJeuDeDepart();const c='assurance@2027-12-15';
    ff.regles.push({...regle('assurance','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'assurance'});
    ff.versements=[{id:'paye',echeanceCle:c,dateReelle:'2027-12-15',montant:60000}];
    const bb={budgets:[...budgetsJeuDeDepart(),budget('p',6667,[],{debut:'2027-04-01',dotations:[{dateEffet:'2027-04-01',montant:6667},{dateEffet:'2027-10-01',montant:6666}]})],liensProvisions:[lier(c,'p')]};
    const r=calculerBilansAvecBudgets(ff,bb,{aujourdhui:'2027-12-31',jusquau:'2027-12-31'});
    expect(r.periodes.slice(3).map(p=>ligneReserve(p,'p').dotation)).toEqual([...Array(6).fill(6667),...Array(3).fill(6666)]);
    expect(ligneReserve(bilanDu(r,'2027-12-01'),'p')).toMatchObject({depense:60000,depassement:0,restant:0});
    expect(total(r)).toBe(326784);
  });
  it('S-208 c/d/g : estimé signalé, inconnu jamais zéro, centime excédentaire exactement réparti',()=>{
    const ff=faitsJeuDeDepart();const c='taxe@2027-10-15';
    const taxe={...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'};
    ff.regles.push(taxe);
    const bb={budgets:[...budgetsJeuDeDepart(),budget('p',5000,[],{debut:'2027-07-01'})],liensProvisions:[lier(c,'p')]};
    const opts={aujourdhui:'2027-09-01',jusquau:'2027-12-31'} as const;
    taxe.versions[0]!.precision='approximatif';
    let r=calculerBilansAvecFiabilite(ff,bb,{},opts);
    expect(bilanDu(r,'2027-10-01').resteLibre).toBe(-12768);
    expect(bilanDu(r,'2027-10-01').estimes).toContain(c);
    expect(bilanDu(r,'2027-09-01').projectionsProvisions?.[0]?.projection.precision).toBe('approximatif');
    taxe.versions[0]!.precision='exact';taxe.versions[0]!.montant=null;
    r=calculerBilansAvecFiabilite(ff,bb,{},opts);
    const oct=r.periodes[9]!;
    expect(oct.resteLibre).toBeNull();
    expect(oct.manques).toContainEqual({ligneId:c,motif:'montant-inconnu',libelle:'Taxe fictive',nature:'charge'});
    expect(bilanDu(r,'2027-09-01').projectionsProvisions?.[0]?.projection).toMatchObject({ecart:null,suggestion:[]});
    // Le plafond propre (hors report) ne peut excéder 272,32 €.
    expect(oct.fiabiliteDetaillee.trois.resteLibre).toMatchObject({etat:'au-plus',valeur:27232});
    taxe.versions[0]!.montant=60001;
    r=calculerBilansAvecFiabilite(ff,bb,{},opts);
    expect(bilanDu(r,'2027-09-01').projectionsProvisions?.[0]?.projection).toMatchObject({ecart:40001,suggestion:[{periodeDebut:'2027-09-01',actuelle:5000,supplement:20001,proposee:25001},{periodeDebut:'2027-10-01',actuelle:5000,supplement:20000,proposee:25000}]});
    expect(ligneReserve(bilanDu(r,'2027-08-01'),'p').dotation).toBe(5000);
    expect(r.periodes.flatMap(p=>p.budgets.deplacements.liste)).toEqual([]);
  });
  it('ticket choisi : le montant normalisé, et non la saisie brute, est lu par la provision, le coût et l’échéancier',()=>{
    const {ff,bb}=scenario();
    ff.versements=ff.versements!.filter(v=>v.id!=='acompte');bb.remboursements=[];
    bb.depenses=[{id:'d',date:'2027-04-16',libelle:'Dépense fictive',ticketId:'t',parts:[{categorie:'taxe',montant:10000,echeanceCle:cle}]}];
    bb.tickets=[{id:'t',date:'2027-04-16',parts:[{categorie:'taxe',montant:30000,echeanceCle:cle}],choix:'prendre-le-ticket'}];
    const r=lectures(ff,bb);
    expect(r.c.echeancesPasseesNonConfirmees.find(x=>x.cle===cle)).toMatchObject({payeConfirme:30000,restant:30000});
    expect(toutesLignes(r.e).find(x=>x.cle===cle)).toMatchObject({montantConfirme:30000,montantRestant:30000,provisionBudgetId:'p'});
    expect(ligneReserve(bilanDu(r.b,'2027-04-01'),'p')).toMatchObject({depense:60000,restant:0});
    expect(bilanDu(r.b,'2027-04-01').resteLibre).toBe(63000);
  });
});
