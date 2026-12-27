import {describe,it,expect} from 'vitest';
import {calculerCoutsAnnuels, type FaitsMoteur, type FaitsBudgets, type RegleRecurrente, type DateCivile} from '../../../src/engine/index';
import {regle,mensuelle} from './aides';

const date='2026-12-23';
const vide=():FaitsBudgets=>({budgets:[]});
const f=(regles:RegleRecurrente[]):FaitsMoteur=>({debutSuivi:'2026-01-01',reglagesPeriode:[],regles,completude:{charges:'complete'}});
const facture=(id='taxe',jour:DateCivile='2027-01-15',montant=60000)=>regle(id,'charge','Facture fictive',montant,{type:'irreguliere',dates:[{date:jour}]});
const cle='taxe@2027-01-15';
const paiement=(montant=60000,dateReelle:DateCivile='2026-12-20')=>({id:'p',echeanceCle:cle,montant,dateReelle});
const annuel=(ff:FaitsMoteur,bb=vide(),d:DateCivile=date)=>calculerCoutsAnnuels(ff,bb,d);
describe('R-C12 — coûts déclarés restant à payer sur douze mois civils',()=>{
  it('S-244 : taxe, deux assurances et quatre eaux, 1440 €/12 = 120 €',()=>{
    const ff=f([facture(),regle('assurance','charge','Assurance fictive',24000,{type:'semestrielle',ancrage:'2020-02-01'}),regle('eau','charge','Eau fictive',9000,{type:'trimestrielle',ancrage:'2020-01-01'})]);
    expect(annuel(ff)).toMatchObject({debut:date,finExclue:'2027-12-23',etat:'complet',coutAnnuel:144000,equivalentMensuel:12000});
  });
  it('A — intégralement payée avant sa date : reste 0, historique et faits intacts',()=>{
    const ff={...f([facture()]),versements:[paiement()]},bb=vide(),avant=JSON.stringify([ff,bb]);
    expect(annuel(ff,bb)).toMatchObject({coutAnnuel:0,equivalentMensuel:0,lignes:[{cle,montantPrevu:60000,payeConfirme:60000,restant:0}]});
    expect(JSON.stringify([ff,bb])).toBe(avant);
  });
  it('acompte 300 €, remboursement 100 € : restent 300 € et non 400 €, 200 € ou 600 €',()=>{
    const ff={...f([facture()]),versements:[paiement(30000)]};
    expect(annuel(ff,{budgets:[],remboursements:[{id:'r',date:'2026-12-21',montant:10000,echeanceCle:cle}]})).toMatchObject({coutAnnuel:30000,equivalentMensuel:2500});
  });
  it('paiement futur ou anticipé non confirmé ne suffit pas, même avec statut complet',()=>{
    for(const v of [{...paiement(),dateReelle:'2027-01-15'},{...paiement(),paiementAnticipe:{confirmation:null}}]){
      expect(annuel({...f([facture()]),versements:[v],statuts:[{cle,complete:true}]}).coutAnnuel).toBe(60000);
    }
    expect(annuel({...f([facture()]),statuts:[{cle,complete:true}]}).coutAnnuel).toBe(60000);
  });
  it('confirmation effectivement reçue à la date du calcul et signature exacte',()=>{
    const v=paiement();
    const confirmation={faiteLe:'2026-12-23',dateDuFait:v.dateReelle,montant:v.montant};
    expect(annuel({...f([facture()]),versements:[{...v,paiementAnticipe:{confirmation}}]}).coutAnnuel).toBe(0);
    expect(annuel({...f([facture()]),versements:[{...v,paiementAnticipe:{confirmation:{...confirmation,faiteLe:'2026-12-24'}}}]}).coutAnnuel).toBe(60000);
  });
  it('clôture explicite avec paiement réellement inférieur au prévu',()=>{
    expect(annuel({...f([facture()]),versements:[paiement(35000)],statuts:[{cle,complete:true}]}).coutAnnuel).toBe(0);
  });
  it('montant inconnu et liste inconnue : sous-total et borne uniquement si exact',()=>{
    const ff=f([facture(),facture('autre')]);ff.regles[1]!.versions[0]!.montant=null;
    expect(annuel(ff)).toMatchObject({etat:'partiel',coutAnnuel:null,equivalentMensuel:null,sousTotalConnu:60000,borneInferieure:60000});
    ff.regles[0]!.versions[0]!.precision='approximatif';
    expect(annuel(ff)).toMatchObject({etat:'partiel-estime',coutAnnuel:null,borneInferieure:null,sousTotalConnu:60000});
    expect(annuel({...f([facture()]),completude:{}})).toMatchObject({etat:'partiel',borneInferieure:60000});
  });
  it('montant estimé seul et arrondi au centime, demi-centime vers le haut',()=>{
    const ff=f([facture('a','2027-01-15',126)]);ff.regles[0]!.versions[0]!.precision='approximatif';
    expect(annuel(ff)).toMatchObject({etat:'estime',coutAnnuel:126,equivalentMensuel:11,borneInferieure:null});
    expect(annuel(f([facture('a','2027-01-15',125)])).equivalentMensuel).toBe(10);
  });
  it('jour inclus et anniversaire exclu, 29 février borné au 28 février',()=>{
    const ff=f([facture('a','2028-02-29',100),facture('b','2029-02-27',200),facture('c','2029-02-28',400)]);
    expect(annuel(ff,vide(),'2028-02-29')).toMatchObject({coutAnnuel:300,finExclue:'2029-02-28'});
  });
  it('date déplacée dans la fenêtre depuis avant/après, clés conservées ; déplacée hors fenêtre exclue',()=>{
    const ff={...f([facture('a','2026-12-20',100),facture('b','2028-02-15',200),facture('c','2027-02-15',400)]),statuts:[{cle:'a@2026-12-20',dateNominale:'2027-01-15'},{cle:'b@2028-02-15',dateNominale:'2027-03-15'},{cle:'c@2027-02-15',dateNominale:'2028-01-15'}]};
    expect(annuel(ff)).toMatchObject({coutAnnuel:300,lignes:[{cle:'a@2026-12-20',date:'2027-01-15'},{cle:'b@2028-02-15',date:'2027-03-15'}]});
  });
  it('versions et crédits terminés, aucune épargne, aucun revenu ou information seule',()=>{
    const credit=mensuelle('c','credit','Crédit fictif',500,15,{derniereEcheance:'2027-02-15'});
    const charge=mensuelle('r','charge','Facture fictive',100,15);
    charge.versions.push({...charge.versions[0]!,dateEffet:'2027-07-01',montant:200});
    expect(annuel(f([credit,charge,mensuelle('e','epargne','Epargne fictive',900,15),mensuelle('x','revenu','Revenu fictif',900,15),mensuelle('i','charge','Charge informative',900,15,{informative:true})])).coutAnnuel).toBe(2800);
  });
  it('part de dépense rattachée payée avant la date : un seul paiement ; corbeille ignorée',()=>{
    const depense={id:'d',date:'2026-12-20',libelle:'Dépense fictive',parts:[{categorie:'charge',montant:60000,echeanceCle:cle}]};
    expect(annuel(f([facture()]),{budgets:[],depenses:[depense]}).coutAnnuel).toBe(0);
    expect(annuel(f([facture()]),{budgets:[],depenses:[{...depense,supprimee:true}]}).coutAnnuel).toBe(60000);
    expect(annuel(f([facture()]),{budgets:[],depenses:[{...depense,paiementAnticipe:{confirmation:null}}]}).coutAnnuel).toBe(60000);
  });
  it('facture provisionnée : la réserve, la dotation et le remboursement ne doublent pas le coût',()=>{
    expect(annuel(f([facture()]),{budgets:[],liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]}).coutAnnuel).toBe(60000);
  });
  it('date approximative à la frontière : inclusion incertaine, pas un total certain',()=>{
    const ff=f([mensuelle('a','charge','Facture fictive',100,15,{jourInconnu:true})]);
    expect(annuel(ff)).toMatchObject({etat:'partiel',coutAnnuel:null,sousTotalConnu:1100,borneInferieure:1100});
  });
  it('déclaration de complétude future ne complète pas rétroactivement la liste',()=>{
    expect(annuel({...f([facture()]),completude:{charges:[{depuis:'2027-01-01',etat:'complete'}]}}).etat).toBe('partiel');
  });
  it('refuse montant négatif et dépassement des entiers sûrs',()=>{
    const ff=f([facture()]);const frequence=ff.regles[0]!.versions[0]!.frequence;if(frequence.type!=='irreguliere')throw Error('fixture');
    frequence.dates[0]!.montant=-1;expect(()=>annuel(ff)).toThrow();
    expect(()=>annuel(f([facture('a','2027-01-15',Number.MAX_SAFE_INTEGER),facture('b','2027-01-16',1)]))).toThrow();
  });
});
describe('R-C12 — frontières et preuves supplémentaires',()=>{
  it('un futur règlement connu est encore dû ; s’il est daté après la fenêtre, la date doit être clarifiée',()=>{
    expect(annuel({...f([facture()]),versements:[paiement(30000,'2027-02-01')]}).coutAnnuel).toBe(60000);
    expect(annuel({...f([facture()]),versements:[paiement(30000,'2028-01-01')]})).toMatchObject({etat:'partiel',coutAnnuel:null,manques:[{cle,motif:'date-incertaine'}]});
  });
  it('dette ancienne sans date future ne reçoit pas de date inventée ; si un paiement futur est déclaré, demander de clarifier',()=>{
    const ff=f([facture('a','2026-12-01',500)]);
    expect(annuel(ff).coutAnnuel).toBe(0);
    expect(annuel({...ff,versements:[{id:'p',echeanceCle:'a@2026-12-01',dateReelle:'2027-01-01',montant:500}]})).toMatchObject({etat:'partiel',coutAnnuel:null});
  });
  it('date et montant du ticket discordants sans choix : pas de facture prétendument réglée',()=>{
    const depense={id:'d',date:'2026-12-20',libelle:'Dépense fictive',ticketId:'t',parts:[{categorie:'charge',montant:60000,echeanceCle:cle}]};
    const ticket={id:'t',date:'2026-12-21',parts:[{categorie:'charge',montant:20000,echeanceCle:cle}]};
    expect(annuel(f([facture()]),{budgets:[],depenses:[depense],tickets:[ticket]})).toMatchObject({etat:'partiel',coutAnnuel:null,manques:[{cle,motif:'paiement-a-verifier'}]});
    expect(annuel(f([facture()]),{budgets:[],depenses:[depense],tickets:[{...ticket,choix:'prendre-le-ticket'}]}).coutAnnuel).toBe(40000);
    expect(annuel(f([facture()]),{budgets:[],depenses:[depense],tickets:[{...ticket,choix:'garder-ma-saisie'}]}).coutAnnuel).toBe(0);
  });
  it('une confirmation de dépense ventilée concerne son total, pas le seul paiement rattaché',()=>{
    const depense={id:'d',date:'2026-12-20',libelle:'Dépense fictive',parts:[{categorie:'charge',montant:60000,echeanceCle:cle},{categorie:'autre',montant:2000}],paiementAnticipe:{confirmation:{dateDuFait:'2026-12-20',faiteLe:'2026-12-21',montant:62000}}};
    expect(annuel(f([facture()]),{budgets:[],depenses:[depense]}).coutAnnuel).toBe(0);
    expect(annuel(f([facture()]),{budgets:[],depenses:[{...depense,paiementAnticipe:{confirmation:{...depense.paiementAnticipe.confirmation,montant:60000}}}]}).coutAnnuel).toBe(60000);
  });
  it('la part déjà transformée en versement ne doit pas compter deux fois',()=>{
    const depense={id:'d',date:'2026-12-20',libelle:'Dépense fictive',parts:[{categorie:'charge',montant:30000,echeanceCle:cle}]};
    const ff={...f([facture()]),versements:[{...paiement(30000),id:'depense:d'}]};
    expect(()=>annuel(ff,{budgets:[],depenses:[depense]})).toThrow(/déjà comptée/);
  });
  it('une estimation à zéro après acompte reste une estimation sans clôture explicite',()=>{
    const ff=f([facture()]);ff.regles[0]!.versions[0]!.precision='approximatif';ff.versements=[paiement()];
    expect(annuel(ff)).toMatchObject({etat:'estime',coutAnnuel:0,equivalentMensuel:0});
    ff.statuts=[{cle,complete:true}];expect(annuel(ff)).toMatchObject({etat:'complet',coutAnnuel:0});
  });
  it('les échéances irrégulières et les cycles de 18 mois, jours et semaines utilisent leurs dates réelles',()=>{
    const ff=f([regle('long','charge','Tous les 18 mois',100,{type:'personnalisee',chaque:18,unite:'mois',ancrage:'2027-01-15'}),
      regle('jours','charge','Tous les 10 jours',10,{type:'personnalisee',chaque:10,unite:'jours',ancrage:'2026-12-23'}),
      regle('semaines','charge','Toutes les 2 semaines',20,{type:'personnalisee',chaque:2,unite:'semaines',ancrage:'2026-12-23'}),
      regle('irreg','charge','Dates individuelles',100,{type:'irreguliere',dates:[{date:'2027-01-02',montant:30},{date:'2027-10-10',montant:70}]})]);
    expect(annuel(ff).coutAnnuel).toBe(100+37*10+27*20+100);
  });
  it('deux charges de même libellé et montant restent distinctes, ou une seule si l’autre est non versée',()=>{
    const ff=f([facture('a'),facture('b')]);
    expect(annuel(ff).coutAnnuel).toBe(120000);
    expect(annuel({...ff,statuts:[{cle:'a@2027-01-15',nonVerse:true}]}).coutAnnuel).toBe(60000);
  });
  it('un remboursement et une clôture d’une facture au montant inconnu ne recréent pas de dette',()=>{
    const ff=f([facture()]);ff.regles[0]!.versions[0]!.montant=null;ff.versements=[paiement(30000)];
    expect(annuel(ff)).toMatchObject({etat:'partiel',coutAnnuel:null});
    expect(annuel({...ff,statuts:[{cle,complete:true}]},{budgets:[],remboursements:[{id:'r',date:'2026-12-21',montant:10000,echeanceCle:cle}]}).coutAnnuel).toBe(0);
  });
});
