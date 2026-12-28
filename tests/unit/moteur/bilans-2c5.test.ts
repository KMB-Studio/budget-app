import {describe,it,expect} from 'vitest';
import {calculerBilansR14,type FaitsBudgets,type FaitsMoteur} from '../../../src/engine/index';
import {faits,jourChoisi,avecRecus,mensuelle,recu,regle} from './aides';
import {depense,confirmation,ventilee,budget,budgetsJeuDeDepart,faitsJeuDeDepart} from './aides-budgets';
const base=faits({regles:[],debutSuivi:'2027-01-01'});
function lire(f:FaitsMoteur,b:Partial<FaitsBudgets>,date='2028-02-01') {
  const r=calculerBilansR14(f,{budgets:[],...b},{},{},{aujourdhui:date,jusquau:date});
  if(r.etat!=='calcule')throw new Error(r.motif);
  return r;
}
const an=(r:ReturnType<typeof lire>,a:number)=>r.annees.find(x=>x.annee===a)!;
const p=(r:ReturnType<typeof lire>,d:string)=>r.periodes.find(x=>x.debut===d)!;
describe('R14 / CP-07 / S-247',()=>{
  it('CP-07 : achat décembre 80, remboursement janvier 80 ; deux lectures exactes et jamais de revenu',()=>{
    const r=lire(base,{depenses:[depense('achat','2027-12-20',8000,'vetements')],remboursements:[{id:'r',date:'2028-01-10',montant:8000,depenseIds:['achat']}]});
    expect(an(r,2027).flux).toMatchObject({revenus:0,depenses:8000,remboursements:0,solde: -8000});
    expect(an(r,2028).flux).toMatchObject({revenus:0,depenses:0,remboursements:8000,solde:8000});
    expect(an(r,2027).coutNet).toMatchObject({remboursements:8000,cout:0});
    expect(an(r,2028).coutNet).toMatchObject({remboursements:0,cout:0});
    expect(p(r,'2027-12-01').coutNet.cout).toBe(0);
  });
  it('S-247 : période à cheval sur deux années, date réelle et non la date du début de période',()=>{
    const f=avecRecus(faits({debutSuivi:'2026-12-20',reglagesPeriode:[jourChoisi(20)],regles:[mensuelle('s','revenu','Salaire',180000,20,{debut:'2026-12-20'})]}),[recu('s','2026-12-20','2027-01-02',180000)]);
    const r=lire(f,{depenses:[depense('a','2026-12-28',9000,'courses'),depense('b','2027-01-05',6000,'courses')]},'2027-01-20');
    expect(an(r,2026).flux.solde).toBe(-9000);
    expect(an(r,2027).flux.solde).toBe(174000);
    expect(p(r,'2026-12-20').flux.solde).toBe(165000);
  });
  it('un salaire reçu en deux fois, les dates de chaque acompte sont conservées',()=>{
    const f=avecRecus(faits({debutSuivi:'2027-12-01',regles:[mensuelle('s','revenu','Salaire',200000,1)]}),[ recu('s','2027-12-01','2027-12-29',80000), recu('s','2027-12-01','2028-01-02',120000)]);
    const r=lire(f,{},'2028-01-05');
    expect(an(r,2027).flux.revenus).toBe(80000);expect(an(r,2028).flux.revenus).toBe(120000);
  });
  it('S-104 et S-105 : revenu attendu sans date à part, aucun zéro de dépense confirmé',()=>{
    const f=faits({regles:[mensuelle('s','revenu','Salaire',90000,1,{jourInconnu:true})]});
    const r=lire(f,{},'2027-02-01');
    expect(an(r,2027).flux.revenus).toBe(0);expect(an(r,2027).attendus.some(x=>x.nature==='revenu'&&x.dateInconnue)).toBe(true);
    expect(p(r,'2027-01-01').incomplet).toBe(true);expect(p(r,'2027-01-01').motifs).toContain('depenses-non-confirmees');
  });
  it('sans origine : remboursement à la réception, signalé, sans revenu',()=>{
    const r=lire(base,{remboursements:[{id:'r',date:'2027-03-10',montant:1300}]},'2027-04-01');
    expect(an(r,2027).flux).toMatchObject({revenus:0,remboursements:1300});
    expect(an(r,2027).coutNet).toMatchObject({remboursements:1300,cout:-1300});
    expect(r.remboursementsSansOrigine).toContain('r');
  });
  it('remboursement futur, anticipé non confirmé et corbeille : aucun flux réalisé',()=>{
    const r=lire(base,{depenses:[depense('a','2027-01-02',10000,'sante')],remboursements:[{id:'f',date:'2027-06-10',montant:5000,depenseIds:['a']},{id:'nc',date:'2027-01-03',montant:3000,depenseIds:['a'],paiementAnticipe:{confirmation:null}},{id:'sup',date:'2027-01-04',montant:2000,supprime:true,depenseIds:['a']}]},'2027-02-01');
    expect(an(r,2027).flux.remboursements).toBe(0);expect(an(r,2027).coutNet.cout).toBe(10000);
  });
  it('charge payée par une part de ticket : une seule sortie, le remboursement de charge déduit une seule fois',()=>{
    const charge={...mensuelle('edf','charge','Electricite',8000,10),categorie:'energie'};
    const f=faits({regles:[charge]});
    const r=lire(f,{depenses:[ventilee('ticket','2027-01-10',[{id:'ch',categorie:'energie',montant:8000,echeanceCle:'edf@2027-01-10'},{id:'autre',categorie:'courses',montant:2000}])],remboursements:[{id:'r',date:'2027-02-05',montant:2000,echeanceCle:'edf@2027-01-10'}]},'2027-03-01');
    expect(an(r,2027).flux).toMatchObject({charges:8000,depenses:2000,remboursements:2000,solde:-8000});
    expect(p(r,'2027-01-01').coutNet.cout).toBe(8000);
  });
  it('un remboursement de charge sur plusieurs dates ambiguës reste à ventiler, pas d’allocation annuelle inventée',()=>{
    const f=avecRecus(faits({debutSuivi:'2027-12-01',regles:[{...mensuelle('c','charge','Facture',10000,1),categorie:'energie'}]}),[recu('c','2027-12-01','2027-12-10',5000),recu('c','2027-12-01','2028-01-02',5000)]);
    const r=lire(f,{remboursements:[{id:'r',date:'2028-01-05',montant:2000,echeanceCle:'c@2027-12-01'}]},'2028-02-01');
    expect(an(r,2028).flux.remboursements).toBe(2000);expect(r.coutsNetsAVentiler).toEqual([{id:'r',montant:2000,dateReception:'2028-01-05',motif:'origines-multiples'}]);
    expect(an(r,2027).coutNet.remboursements).toBe(0);expect(an(r,2028).coutNet.remboursements).toBe(0);
  });
  it('épargne physique et retour d’épargne à part, transfert interne jamais revenu/dépense',()=>{
    const r=lire(base,{deplacements:[{id:'v',date:'2027-01-02',montant:10000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'a'}},{id:'a',date:'2027-01-03',montant:3000,de:{genre:'epargne',compteId:'a'},vers:{genre:'reste-libre'}},{id:'i',date:'2027-01-04',montant:2000,de:{genre:'epargne',compteId:'a'},vers:{genre:'epargne',compteId:'b'}}]},'2027-02-01');
    expect(an(r,2027).flux).toMatchObject({revenus:0,depenses:0,versementsEpargne:10000,apportsEpargne:3000,solde:0});
    expect(p(r,'2027-01-01').economies).toBe(7000);
  });
  it('comparaison par jour uniquement entre cycles intégralement suivis ; aucune annualisation',()=>{
    const r=lire(base,{depenses:[depense('a','2027-01-02',31000,'courses'),depense('b','2027-02-02',28000,'courses')],confirmations:[confirmation('jan','2027-01-01','2027-01-31','2027-02-01T10:00:00Z'),confirmation('fev','2027-02-01','2027-02-28','2027-03-01T10:00:00Z')]},'2027-03-01');
    expect(p(r,'2027-02-01').comparaisonPrecedente).toMatchObject({ecartDepenses:-3000,ecartParJour:0});
    expect(p(r,'2027-03-01').comparaisonPrecedente).toBeNull();
  });
  it('correction rétroactive : confirmation tombée et les deux lectures recalculées',()=>{
    const b={depenses:[depense('a','2027-01-02',3000,'courses',{modifieeLe:'2027-02-02T10:00:00Z'})],confirmations:[confirmation('jan','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]};
    const r=lire(base,b,'2027-02-03');expect(p(r,'2027-01-01').incomplet).toBe(true);expect(an(r,2027).flux.depenses).toBe(3000);
  });
});

describe('R14 — cas complémentaires et conservation',()=>{
  it('bons : seule la part payée en argent compte, avec ventilation et remboursement reçu',()=>{
    const r=lire(base,{depenses:[depense('a','2027-12-20',6000,'courses',{montant:8000,paiementsParBon:[{bonId:'cadeau',montant:2000}]})],bons:[{id:'cadeau',libelle:'Bon fictif',date:'2027-12-01',origine:'cadeau',montant:2000}],remboursements:[{id:'r',date:'2028-01-05',montant:1000,depenseIds:['a']}]});
    expect(an(r,2027).flux.depenses).toBe(6000);expect(an(r,2027).coutNet.cout).toBe(5000);
    expect(an(r,2028).flux.remboursements).toBe(1000);
  });
  it('une dépense supprimée ou non retrouvée : aucune sortie et remboursement sans origine à réception',()=>{
    const r=lire(base,{depenses:[depense('a','2027-12-20',8000,'courses',{supprimee:true})],remboursements:[{id:'r',date:'2028-01-05',montant:1000,depenseIds:['a']}]});
    expect(an(r,2027).flux.depenses).toBe(0);expect(an(r,2028).coutNet.cout).toBe(-1000);expect(r.remboursementsSansOrigine).toContain('r');
  });
  it('une opération datée après aujourd’hui ou payée par anticipation sans preuve ne devient pas réalisée',()=>{
    const f=avecRecus(faits({regles:[mensuelle('s','revenu','Salaire',100000,1)]}),[recu('s','2027-01-01','2027-02-05',100000)]);
    const r=lire(f,{depenses:[depense('f','2027-02-15',20000,'courses'),depense('a','2027-01-15',30000,'courses',{paiementAnticipe:{confirmation:null}})]},'2027-02-01');
    expect(an(r,2027).flux).toMatchObject({revenus:0,depenses:0,remboursements:0});
  });
  it('confirmation effective à la date du calcul : un remboursement apparaît une seule fois après confirmation',()=>{
    const r=lire(base,{depenses:[depense('a','2027-01-05',8000,'sante')],remboursements:[{id:'r',date:'2027-02-05',montant:3000,depenseIds:['a'],paiementAnticipe:{confirmation:{faiteLe:'2027-02-05',dateDuFait:'2027-02-05',montant:3000}}}]},'2027-03-01');
    expect(an(r,2027).flux.remboursements).toBe(3000);expect(an(r,2027).coutNet.cout).toBe(5000);
  });
  it('les faits d’entrée restent identiques après les deux lectures',()=>{
    const b={depenses:[depense('a','2027-12-20',8000,'courses')],remboursements:[{id:'r',date:'2028-01-05',montant:1000,depenseIds:['a']}]};
    const avant=JSON.stringify([base,b]);lire(base,b);expect(JSON.stringify([base,b])).toBe(avant);
  });
  // 2 000 mondes déterministes. Les attendus sont construits directement à partir
  // des faits fictifs, sans moteur de référence ni regroupement via la date de période.
  for(let bloc=0;bloc<20;bloc++)it(`P-8 — égalité par dates et périodes, bloc ${bloc+1}/20`,()=>{
    let x=(0x1234abcd+bloc)>>>0;const hasard=(n:number)=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x%n;};
    for(let i=0;i<100;i++){
      const a=1+hasard(50000),b=1+hasard(40000),r1=hasard(a+1),r2=hasard(b+1),s=1+hasard(400000);
      const jour=18+hasard(10),dd='2027-12-'+String(jour),debut='2027-12-01';
      const f=faits({regles:[],debutSuivi:debut,reglagesPeriode:[jourChoisi(20)],rentreesOccasionnelles:[{id:'rentre',libelle:'fictive',dateReelle:'2028-01-03',montant:s}]});
      const r=lire(f,{depenses:[depense('a',dd,a,'courses'),depense('b','2028-01-05',b,'divers')],remboursements:[{id:'r1',date:'2028-01-10',montant:r1||1,depenseIds:['a']},{id:'r2',date:'2028-01-11',montant:r2||1,depenseIds:['b']}]},'2028-01-20');
      const rem1=r1||1,rem2=r2||1;
      expect(an(r,2027).flux.solde).toBe(-a);expect(an(r,2028).flux.solde).toBe(s-b+rem1+rem2);
      expect(an(r,2027).coutNet.cout).toBe(a-rem1);expect(an(r,2028).coutNet.cout).toBe(b-rem2);
      expect(r.periodes.reduce((t,p)=>t+p.flux.solde,0)).toBe(s-a-b+rem1+rem2);
      expect(r.periodes.reduce((t,p)=>t+p.coutNet.cout,0)).toBe(a+b-rem1-rem2);
      expect(r.coutsNetsAVentiler).toEqual([]);
    }
  });
});

describe('R14 — relecture des bords temporels',()=>{
  it('un salaire reçu le 29 décembre mais rattaché à janvier futur reste une entrée de décembre',()=>{
    const f=avecRecus(faits({debutSuivi:'2027-12-01',regles:[mensuelle('s','revenu','Salaire',100000,29)]}),[recu('s','2027-12-29','2027-12-29',100000)]);
    f.statuts=[{cle:'s@2027-12-29',complete:true,rattachement:'periode-suivante'}];
    const r=calculerBilansR14(f,{budgets:[]},{},{},{aujourdhui:'2027-12-31',jusquau:'2028-01-31'});
    if(r.etat!=='calcule')throw new Error(r.motif);
    expect(an(r,2027).flux.revenus).toBe(100000);expect(p(r,'2028-01-01').flux.revenus).toBe(100000);expect(p(r,'2028-01-01').incomplet).toBe(true);
  });
  it('un horizon demandé antérieur à la date de retour ne fait pas perdre les faits survenus entre les deux',()=>{
    const r=calculerBilansR14(base,{budgets:[],depenses:[depense('a','2027-03-05',1000,'courses')]},{},{},{aujourdhui:'2027-04-01',jusquau:'2027-01-31'});
    if(r.etat!=='calcule')throw new Error(r.motif);expect(an(r,2027).flux.depenses).toBe(1000);
  });
  it('confirmation mal formée : aucune complétude déduite par filtrage',()=>{
    const r=calculerBilansR14(base,{budgets:[],depenses:[depense('a','2027-01-05',1000,'courses')],confirmations:[confirmation('x','2027-01-01','2027-01-31','2027-02-01T10:00:00Z'),confirmation('x','2027-02-01','2027-02-28','2027-05-01T10:00:00Z')]},{},{},{aujourdhui:'2027-03-01',jusquau:'2027-03-01'});
    expect(r.etat).toBe('a-verifier');
  });
});

describe('R14 — détail, sécurité et épargne',()=>{
  it('un paiement direct depuis le livret est une charge, jamais un apport ni une seconde dépense',()=>{
    const f=avecRecus(faits({regles:[{...mensuelle('c','charge','Facture',8000,10),categorie:'energie'}]}),[recu('c','2027-01-10','2027-01-10',8000)]);
    const v=f.versements![0]!;
    const r=calculerBilansR14(f,{budgets:[]},{},{comptes:[{id:'a',libelle:'Livret',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:20000}],reserves:[]}],paiementsDepuisEpargne:[{id:'p',versementId:v.id,compteId:'a'}]},{aujourdhui:'2027-02-01',jusquau:'2027-02-01'});
    if(r.etat!=='calcule')throw new Error(r.motif);expect(an(r,2027).flux).toMatchObject({charges:8000,depenses:0,apportsEpargne:0,revenus:0});expect(p(r,'2027-01-01').economies).toBeNull();
  });
  it('deux soldes déclarés : évolution datée distincte, jamais une économie calculée',()=>{
    const r=calculerBilansR14(base,{budgets:[]},{},{comptes:[{id:'a',libelle:'Livret',mode:'soldes',soldes:[{id:'s1',date:'2027-01-02',rang:1,montant:10000},{id:'s2',date:'2027-01-30',rang:2,montant:12000}],reserves:[]}]},{aujourdhui:'2027-02-01',jusquau:'2027-02-01'});
    if(r.etat!=='calcule')throw new Error(r.motif);expect(p(r,'2027-01-01').economies).toBeNull();expect(p(r,'2027-01-01').evolutionsSoldes).toEqual([{compteId:'a',debut:'2027-01-02',fin:'2027-01-30',variation:2000}]);
  });
  it('une exception confirmée reste dans les dépenses du bilan ; un choix périmé n’est plus confirmé',()=>{
    const b={budgets:[],depenses:[depense('a','2027-01-05',12000,'courses'),depense('b','2027-01-06',15000,'vetements')]};
    const choix=[{depenseId:'a',date:'2027-01-05',parts:[{reference:'a',categorie:'courses',montant:12000}]},{depenseId:'b',date:'2027-01-06',parts:[{reference:'b',categorie:'vetements',montant:14999}]}];
    const r=calculerBilansR14(base,b,{},{},{aujourdhui:'2027-02-01',jusquau:'2027-02-01'},[],{},{},[],choix);
    if(r.etat!=='calcule')throw new Error(r.motif);expect(p(r,'2027-01-01').flux.depenses).toBe(27000);expect(p(r,'2027-01-01').exceptionsConfirmees).toEqual(['a']);expect(p(r,'2027-01-01').exceptionsAVerifier).toEqual(['b']);
  });
  it('un remboursement relié à deux dépenses reste un encaissement unique mais le coût net est à vérifier',()=>{
    const r=lire(base,{depenses:[depense('a','2027-01-02',10000,'sante'),depense('b','2027-01-03',10000,'sante')],remboursements:[{id:'r',date:'2027-02-05',montant:3000,depenseIds:['a','b']}]},'2027-03-01');
    expect(an(r,2027).flux.remboursements).toBe(3000);expect(r.coutsNetsAVentiler).toEqual([{id:'r',montant:3000,dateReception:'2027-02-05',motif:'origines-multiples'}]);expect(an(r,2027).coutNetIncomplet).toBe(true);
  });
});

describe('R14 — recette finale du 28 décembre',()=>{
  it('localisation E1 : les 300 € physiques sont comptés, même si seuls 20 € modifient le reste libre',()=>{
    const f=faitsJeuDeDepart();f.regles.push({...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});
    const b:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget('prov',14000,[])],liensProvisions:[{id:'p',echeanceCle:'taxe@2027-12-15',mode:'provisionnee',budgetId:'prov'}],confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')],deplacements:[{id:'v',date:'2027-02-12',montant:30000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}]};
    const r=calculerBilansR14(f,b,{},{comptes:[{id:'A',libelle:'Livret fictif',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]}]},{aujourdhui:'2027-02-28',jusquau:'2027-12-31'},[{mouvementId:'v',budgetId:'prov',sens:'localiser',dateEffet:'2027-02-12'}]);
    if(r.etat!=='calcule')throw new Error(r.motif);expect(p(r,'2027-02-01').flux.versementsEpargne).toBe(30000);expect(p(r,'2027-02-01').economies).toBe(30000);expect(an(r,2027).flux.versementsEpargne).toBe(30000);expect(p(r,'2027-02-01').flux.revenus).toBe(0);
  });
  it('deux acomptes dans le même mois et la même année : coût du mois déterminé sans choisir le jour du remboursement imputé',()=>{
    const f=avecRecus(faits({regles:[{...mensuelle('c','charge','Facture',10000,1),categorie:'energie'}]}),[recu('c','2027-01-01','2027-01-10',5000),recu('c','2027-01-01','2027-01-20',5000)]);
    const r=lire(f,{remboursements:[{id:'r',date:'2027-02-05',montant:2000,echeanceCle:'c@2027-01-01'}]},'2027-03-01');
    expect(p(r,'2027-01-01').coutNet.cout).toBe(8000);expect(an(r,2027).coutNet.cout).toBe(8000);expect(r.coutsNetsAVentiler).toEqual([]);
  });
  it('une dépense à confirmer reste identifiable dans le détail, sans sortir d’argent réalisé',()=>{
    const r=lire(base,{depenses:[depense('a','2027-01-05',5000,'courses',{paiementAnticipe:{confirmation:null}})]},'2027-02-01');
    expect(p(r,'2027-01-01').flux.depenses).toBe(0);
    expect(p(r,'2027-01-01').faitsAConfirmer).toMatchObject([{id:'a',montant:5000,date:'2027-01-05'}]);
    expect(an(r,2027).faitsAConfirmer).toMatchObject([{id:'a',montant:5000,date:'2027-01-05'}]);
  });
});
