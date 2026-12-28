import { describe, expect, it } from 'vitest';
import { calculerObservation } from '../../../src/engine/index';
import type { Depense, FaitsBudgets, FaitsMoteur, OptionsCalcul } from '../../../src/engine/index';
import { avecRecus, faits, mensuelle, recu, jourChoisi, regle } from './aides';
import { budget, confirmation, depense, ventilee } from './aides-budgets';

// Attendus lus dans R13/R-C13, S-130..132, CP-14/S-248, calculés en centimes
// indépendamment de la nouvelle fonction. Données fictives exclusivement.
const fin = '2027-05-01';
const debut = '2027-04-01';
const date = '2027-04-15';
const moisComplet = confirmation('tout-avril', debut, '2027-04-30', '2027-05-01T10:00:00Z');
const achat = (id: string, montant: number, categorie: string | null, d = date) => depense(id, d, montant, categorie);
const achats: Depense[] = [achat('alimentation',43820,'courses'),achat('transport',9150,'carburant'),achat('repas',12000,'restaurants'),achat('manteau',18990,'vetements')];
const choixManteau = { depenseId:'manteau', date, parts:[{reference:'manteau',categorie:'vetements',montant:18990}] };
function base(ressources = 123232, extra: Partial<FaitsMoteur> = {}): FaitsMoteur {
  return avecRecus(faits({debutSuivi:debut,regles:[mensuelle('salaire','revenu','Salaire',ressources,1)],...extra}), [
    recu('salaire',debut,debut,ressources),
  ]);
}
function lire(b: Partial<FaitsBudgets> = {}, aujourdhui = fin, ressources = 123232, f = base(ressources), cycles: 1|3|6|12=1, periodeDebut=debut, exceptions=[choixManteau], jusquau='2027-04-30') {
  const options: OptionsCalcul={jusquau,aujourdhui};
  return calculerObservation(f,{budgets:[],depenses:achats,confirmations:[moisComplet],...b},{},{},options,{periodeDebut,cycles,exceptions});
}
const montants = (o: ReturnType<typeof lire>) => o.etat==='calcule' ? o.periode.suggestions?.categories.map(c=>[c.categorie,c.montant]) : undefined;
const calcule = (o: ReturnType<typeof lire>) => { if(o.etat!=='calcule')throw new Error('Résultat attendu : calculé'); return o; };

describe('2C-5 — R13, CP-14 et S-130 à S-132',()=>{
  it('S-130 : hors exception confirmée, 438,20 / 91,50 / 120 -> 440 / 90 / 120, total 650 ; toutes les dépenses restent visibles',()=>{
    const r=calcule(lire());
    expect(r.periode.cycleComplet).toBe(true);
    expect(r.periode.depensesSaisies).toBe(83960);
    expect(r.periode.resteEstime).toBe(39272);
    expect(montants(r)).toEqual([['carburant',9000],['courses',44000],['restaurants',12000]]);
    expect(r.periode.suggestions).toMatchObject({total:65000,marge:58232,manque:0});
    expect(r.periode.exceptionsConfirmees).toEqual(['manteau']);
  });
  it('S-131 et S-132 : ressources connues, marge ou manque ; jamais de budgets factices',()=>{
    expect(calcule(lire()).periode.suggestions).toMatchObject({total:65000,marge:58232,manque:0});
    const insuffisant=calcule(lire({},fin,60000));
    expect(insuffisant.periode.suggestions).toMatchObject({total:65000,marge:-5000,manque:5000});
    expect(montants(insuffisant)).toEqual([['carburant',9000],['courses',44000],['restaurants',12000]]);
  });
  it('CP-14/S-248 : jour 20 sur 30, 300 saisis, aucune suggestion et aucune extrapolation',()=>{
    const p=calcule(lire({depenses:[achat('aliment',30000,'courses')],confirmations:[]},'2027-04-20')).periode;
    expect(p).toMatchObject({cycleComplet:false,joursObserves:20,depensesSaisies:30000,suggestions:null});
    expect(p.categories).toEqual([{categorie:'courses',saisi:30000,habituel:30000,exceptionnel:0}]);
    expect(calcule(lire()).periode.suggestions?.total).toBe(65000);
  });
  it('dernier jour, confirmation absente, couverture partielle, ou confirmation postérieure au calcul : jamais de suggestion',()=>{
    expect(calcule(lire({},'2027-04-30')).periode.suggestions).toBeNull();
    expect(calcule(lire({confirmations:[]})).periode.suggestions).toBeNull();
    expect(calcule(lire({confirmations:[confirmation('court',debut,'2027-04-20','2027-04-20T10:00:00Z')]})).periode.suggestions).toBeNull();
    expect(calcule(lire({confirmations:[confirmation('futur',debut,'2027-04-30','2027-05-02T10:00:00Z')]})).periode.suggestions).toBeNull();
  });
  it('confirmation tombée après correction rétroactive : pas de suggestion',()=>{
    expect(calcule(lire({depenses:[...achats,depense('oubli',date,1000,'courses',{modifieeLe:'2027-05-02T09:00:00Z'})]},'2027-05-03')).periode.suggestions).toBeNull();
  });
  it('début de suivi partiel : pas de suggestion même si dépenses confirmées',()=>{
    const f=base(123232,{debutSuivi:'2027-04-12'});
    expect(calcule(lire({},fin,123232,f)).periode.suggestions).toBeNull();
  });
  it('les propositions d’exception ne retirent JAMAIS une dépense automatiquement',()=>{
    const r=calcule(lire({},fin,123232,base(),1,debut,[]));
    expect(r.periode.propositionsExceptionnelles.map(x=>x.depenseId)).toEqual(['manteau','repas','alimentation'].sort());
    expect(r.periode.depensesSaisies).toBe(83960);
    expect(r.periode.suggestions?.total).toBe(84000);
    expect(r.periode.exceptionsConfirmees).toEqual([]);
  });
  it('100 € inclus ; 99,99 € non ; deux dépenses de même catégorie ne déclenchent pas de proposition',()=>{
    const r=calcule(lire({depenses:[achat('a',10000,'a'),achat('b',9999,'b'),achat('c1',15000,'c'),achat('c2',100,'c','2027-04-16')]},fin,123232,base(),1,debut,[]));
    expect(r.periode.propositionsExceptionnelles.map(x=>x.depenseId)).toEqual(['a']);
  });
  it('choix périmé après modification : ne retire plus la dépense',()=>{
    const r=calcule(lire({depenses:achats.map(d=>d.id==='manteau'?achat('manteau',20000,'vetements'):d)}));
    expect(r.periode.exceptionsConfirmees).toEqual([]);
    expect(r.periode.exceptionsAVerifier).toEqual(['manteau']);
    expect(r.periode.suggestions?.total).toBe(85000);
  });
  it('dépense ventilée : une seule dépense, confirmation explicite de toute sa ventilation',()=>{
    const parts=[{id:'p1',categorie:'courses',montant:10000},{id:'p2',categorie:'vetements',montant:3000}];
    const d=ventilee('ticket',date,parts);
    const r=calcule(lire({depenses:[d]},fin,123232,base(),1,debut,[]));
    expect(r.periode.depensesSaisies).toBe(13000);
    expect(r.periode.propositionsExceptionnelles.map(p=>p.depenseId)).toEqual(['ticket']);
    expect(r.periode.suggestions?.total).toBe(13000);
  });
  it('dépense future et corbeille : pas de dépense réalisée ; pas d’exception proposée',()=>{
    const r=calcule(lire({depenses:[achat('faite',30000,'courses'),achat('future',12000,'vetements','2027-04-25'),depense('suppr',date,20000,'divers',{supprimee:true})],confirmations:[]},'2027-04-20',123232,base(),1,debut,[]));
    expect(r.periode.depensesSaisies).toBe(30000);
    expect(r.periode.propositionsExceptionnelles).toEqual([]);
    expect(r.periode.suggestions).toBeNull();
  });
  it('un montant sans catégorie reste une dépense, aucune proposition de budget complet',()=>{
    const r=calcule(lire({depenses:[achat('sans',4000,null)]},fin,123232,base(),1,debut,[]));
    expect(r.periode.depensesSaisies).toBe(4000);
    expect(r.periode.suggestions).toBeNull();
  });
  it('arrondi au multiple de 5 € le plus proche : frontière au centime et reste non changé',()=>{
    const r=calcule(lire({depenses:[achat('a',249,'a'),achat('b',250,'b'),achat('c',749,'c'),achat('d',750,'d')]},fin,123232,base(),1,debut,[]));
    expect(montants(r)).toEqual([['a',0],['b',500],['c',500],['d',1000]]);
    expect(r.periode.depensesSaisies).toBe(1998);
  });
  it('ressources inconnues : aucun chiffre de marge ou de reste estimé inventé',()=>{
    const f=faits({debutSuivi:debut,regles:[mensuelle('salaire','revenu','Salaire',123232,1,{montantInconnu:true})]});
    const r=calcule(lire({},fin,123232,f));
    expect(r.periode.ressources).toBeNull();
    expect(r.periode.resteEstime).toBeNull();
    expect(r.periode.suggestions).toBeNull();
  });
});

describe('2C-5 — médiane sur cycles complets, durées et indépendance',()=>{
  it('3 cycles demandés, février non complet : janvier 10 €, mars 30 € -> médiane 20 €, 2 cycles utilisés',()=>{
    const dates=['2027-01-01','2027-02-01','2027-03-01'];
    const f=avecRecus(faits({regles:[mensuelle('salaire','revenu','Salaire',100000,1)]}),dates.map(d=>recu('salaire',d,d,100000)));
    const b={depenses:[achat('jan',1000,'courses','2027-01-05'),achat('fev',99000,'courses','2027-02-05'),achat('mars',3000,'courses','2027-03-05')],confirmations:[confirmation('jan',dates[0]!,'2027-01-31','2027-02-01T10:00:00Z'),confirmation('mars',dates[2]!,'2027-03-31','2027-04-01T10:00:00Z')]};
    const r=calcule(lire(b,'2027-04-01',100000,f,3,dates[2]!,[],'2027-03-31'));
    expect(r.historique).toMatchObject({cyclesDemandes:3,cyclesUtilises:2,categories:[{categorie:'courses',montant:2000}]});
  });
  it('la durée est celle du cycle réel, pas une annualisation sur 30 jours',()=>{
    const f=avecRecus(faits({debutSuivi:'2027-02-01',reglagesPeriode:[jourChoisi(1)],regles:[mensuelle('salaire','revenu','Salaire',100000,1)]}),[recu('salaire','2027-02-01','2027-02-01',100000)]);
    const r=calcule(lire({depenses:[achat('a',43820,'courses','2027-02-10')],confirmations:[confirmation('fev','2027-02-01','2027-02-28','2027-03-01T10:00:00Z')]},'2027-03-01',100000,f,1,'2027-02-01',[],'2027-02-28')).periode;
    expect(r).toMatchObject({joursObserves:28,joursCycle:28,cycleComplet:true});
    expect(r.suggestions?.total).toBe(44000);
  });
  it('les faits d’entrée restent identiques après calcul',()=>{
    const b={budgets:[],depenses:achats,confirmations:[moisComplet]};
    const f=base();
    const avant=JSON.stringify({f,b,choixManteau});
    lire(b,fin,123232,f);
    expect(JSON.stringify({f,b,choixManteau})).toBe(avant);
  });
});

describe('Relecture complémentaire de la première tranche',()=>{
  it('une confirmation faite AVANT le dernier jour couvert ne devient pas valide par le passage de la date',()=>{
    const r=calcule(lire({confirmations:[confirmation('trop-tot',debut,'2027-04-30','2027-04-20T10:00:00Z')]}));
    expect(r.periode.suggestions).toBeNull();
    expect(r.periode.cycleComplet).toBe(false);
  });
  it('un paiement anticipé non confirmé ne devient pas réalisé après le jour déclaré',()=>{
    const r=calcule(lire({depenses:[depense('avance',date,12000,'courses',{paiementAnticipe:{confirmation:null}})]},fin,123232,base(),1,debut,[]));
    expect(r.periode.depensesSaisies).toBe(0);
    expect(r.periode.suggestions).toBeNull();
    expect(r.periode.propositionsExceptionnelles).toEqual([]);
  });
  it('remboursement distinct : la dépense de 80 € demeure saisie, le remboursement de 30 € est affiché séparément',()=>{
    const r=calcule(lire({depenses:[achat('achat',8000,'courses')],remboursements:[{id:'r',date:'2027-04-25',montant:3000,depenseIds:['achat']}]},fin,123232,base(),1,debut,[]));
    expect(r.periode).toMatchObject({depensesSaisies:8000,remboursementsRecus:3000,resteEstime:115232});
    expect(r.periode.suggestions?.total).toBe(8000);
  });
  it('un bon de 20 € sur un achat de 60 € : 40 € réellement payés, jamais 60 € ni 20 € en revenu',()=>{
    const d=depense('avec-bon',date,4000,'courses',{montant:6000,paiementsParBon:[{bonId:'cadeau',montant:2000}]});
    const r=calcule(lire({depenses:[d],bons:[{id:'cadeau',libelle:'Bon fictif',date:'2027-04-02',origine:'cadeau',montant:2000}]},fin,123232,base(),1,debut,[]));
    expect(r.periode).toMatchObject({depensesSaisies:4000,ressources:123232});
    expect(r.periode.suggestions?.total).toBe(4000);
  });
  it('choix manuel d’une dépense sous le seuil : le seuil ne limite JAMAIS les décisions de l’utilisateur',()=>{
    const r=calcule(lire({depenses:[achat('occasion',2000,'divers')]},fin,123232,base(),1,debut,
      [{depenseId:'occasion',date,parts:[{reference:'occasion',categorie:'divers',montant:2000}]}]));
    expect(r.periode.exceptionsConfirmees).toEqual(['occasion']);
    expect(r.periode.depensesSaisies).toBe(2000);
    expect(r.periode.suggestions?.total).toBe(0);
  });
});

describe('Recette complémentaire — cycles et conservation',()=>{
  it('provision annuelle : la dotation de 50 € est réservée une fois ; aucune facture future retranchée deux fois',()=>{
    const f=base();
    f.regles.push({...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});
    const b={budgets:[budget('provision',5000,[],{debut})],liensProvisions:[{id:'p',echeanceCle:'taxe@2027-12-15',mode:'provisionnee' as const,budgetId:'provision'}]};
    const r=calcule(lire(b,fin,123232,f,1,debut,[choixManteau],'2027-12-31'));
    expect(r.periode).toMatchObject({dotationsProvisions:5000,ressources:118232,depensesSaisies:83960,resteEstime:34272});
    expect(r.periode.suggestions).toMatchObject({total:65000,marge:53232});
  });
  it('paie à paie : cycle de 28 jours et cycle de 35 jours, même montant saisi -> même suggestion',()=>{
    const regles=[mensuelle('salaire','revenu','Salaire',100000,1)];
    const f=avecRecus(faits({debutSuivi:debut,regles,reglagesPeriode:[{type:'paie-a-paie',dateEffet:debut,regleRevenuPrincipalId:'salaire'}]}),[
      recu('salaire','2027-04-01','2027-04-01',100000),
      recu('salaire','2027-05-01','2027-04-29',100000),
      recu('salaire','2027-06-01','2027-06-03',100000),
    ]);
    const b={depenses:[achat('a',43820,'courses','2027-04-10'),achat('b',43820,'courses','2027-05-10')],confirmations:[
      confirmation('c1','2027-04-01','2027-04-28','2027-04-29T10:00:00Z'),
      confirmation('c2','2027-04-29','2027-06-02','2027-06-03T10:00:00Z'),
    ]};
    const a=calcule(lire(b,'2027-06-03',100000,f,1,'2027-04-01',[],'2027-06-03')).periode;
    const c=calcule(lire(b,'2027-06-03',100000,f,1,'2027-04-29',[],'2027-06-03')).periode;
    expect(a).toMatchObject({joursCycle:28,cycleComplet:true});
    expect(c).toMatchObject({joursCycle:35,cycleComplet:true});
    expect(a.suggestions?.total).toBe(44000);
    expect(c.suggestions?.total).toBe(44000);
  });
  it('paie suivante jamais reçue : période ouverte, pas de suggestion même après sa fin habituelle',()=>{
    const f=avecRecus(faits({debutSuivi:debut,regles:[mensuelle('salaire','revenu','Salaire',100000,1)],reglagesPeriode:[{type:'paie-a-paie',dateEffet:debut,regleRevenuPrincipalId:'salaire'}]}),[recu('salaire',debut,debut,100000)]);
    const r=calcule(lire({depenses:[achat('a',43820,'courses')],confirmations:[]},'2027-06-03',100000,f,1,debut,[],'2027-06-03'));
    expect(r.periode.cycleComplet).toBe(false);
    expect(r.periode.suggestions).toBeNull();
  });
  it('250 mondes déterministes : conservation des dépenses, arrondi indépendant et marge',()=>{
    let graine=392712;
    const tirage=(max:number)=>{graine=(Math.imul(graine,1664525)+1013904223)>>>0;return graine%max;};
    for(let i=0;i<250;i++){
      const a=1+tirage(100000),b=1+tirage(100000),ressources=1+tirage(200000);
      const exceptional = [{depenseId:'b',date:'2027-04-16',parts:[{reference:'b',categorie:'b',montant:b}]}];
      const p=calcule(lire({depenses:[achat('a',a,'a'),achat('b',b,'b','2027-04-16')]},fin,ressources,base(ressources),1,debut,exceptional)).periode;
      const attendu=Math.floor(a/500+0.5)*500;
      expect(p.depensesSaisies).toBe(a+b);
      expect(p.categories.reduce((n,c)=>n+c.habituel+c.exceptionnel,0)).toBe(a+b);
      expect(p.resteEstime).toBe(ressources-a-b);
      expect(p.suggestions).toMatchObject({total:attendu,marge:ressources-attendu,manque:Math.max(0,attendu-ressources)});
    }
  });
});

describe("R13.5 — dépenses complètes et ressources inconnues",()=>{
  it('médiane des dépenses complètes même si les ressources d’un cycle ne sont pas connues : aucune marge inventée',()=>{
    const f=avecRecus(faits({regles:[mensuelle('salaire','revenu','Salaire',100000,1)]}),[recu('salaire','2027-01-01','2027-01-01',100000)]);
    f.statuts=[...(f.statuts??[]),{cle:'salaire@2027-02-01',montant:null}];
    const b={depenses:[achat('jan',1000,'courses','2027-01-05'),achat('fev',3000,'courses','2027-02-05')],confirmations:[
      confirmation('jan','2027-01-01','2027-01-31','2027-02-01T10:00:00Z'),
      confirmation('fev','2027-02-01','2027-02-28','2027-03-01T10:00:00Z')
    ]};
    const r=calcule(lire(b,'2027-03-01',100000,f,3,'2027-02-01',[],'2027-02-28'));
    expect(r.periode.suggestions).toBeNull();
    expect(r.periode.ressources).toBeNull();
    expect(r.historique).toMatchObject({cyclesDemandes:3,cyclesUtilises:2,categories:[{categorie:'courses',montant:2000}]});
  });
});

it('le dernier jour réellement couvert reste incomplet tant que la borne de fin exclusive n’est pas atteinte',()=>{
  const r=calcule(lire({confirmations:[confirmation('jour-final',debut,'2027-04-30','2027-04-30T10:00:00Z')]},'2027-04-30')).periode;
  expect(r.cycleComplet).toBe(false);
  expect(r.motifs).toContain('cycle-incomplet');
  expect(r.suggestions).toBeNull();
  expect(calcule(lire()).periode.suggestions?.total).toBe(65000);
});
