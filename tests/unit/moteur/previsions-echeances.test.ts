import {describe,it,expect} from 'vitest';
import {calculerListeEcheancesAVenir,calculerBilansAvecBudgets,calculerCoutsAnnuels,
  type FaitsMoteur,type FaitsBudgets,type RegleRecurrente,type DateCivile,type OptionsCalcul} from '../../../src/engine/index';
import {faits,regle,mensuelle,jourChoisi,avecRecus,recu} from './aides';
import {budget} from './aides-budgets';

const v=():FaitsBudgets=>({budgets:[]});
const f=(regles:RegleRecurrente[]):FaitsMoteur=>faits({debutSuivi:'2026-12-01',regles});
const opt={aujourdhui:'2026-12-23',jusquau:'2027-01-31'} as const;
const calc=(ff:FaitsMoteur,bb=v(),options:OptionsCalcul & {aujourdhui:DateCivile}=opt)=>calculerListeEcheancesAVenir(ff,bb,options);
const facture=(id='taxe',date:DateCivile='2027-01-15',montant=60000)=>({...regle(id,'charge','Facture fictive',montant,{type:'irreguliere',dates:[{date}]}),categorie:'taxe'});
const cle='taxe@2027-01-15';
const paiement=(montant=60000,dateReelle:DateCivile='2026-12-20')=>({id:'p',echeanceCle:cle,montant,dateReelle});
const toutes=(r:ReturnType<typeof calc>)=>[...(r.courante?.lignes??[]),...(r.suivante?.lignes??[]),...r.longTerme,...r.passeesNonConfirmees,...r.datesAVerifier];
const chercher=(r:ReturnType<typeof calc>,cle:string)=>toutes(r).find(l=>l.cle===cle);

describe('R21(a) — échéances datées sans créer de faits',()=>{
  it('fin de période civile et suivante, jour actuel inclus, ordre des dates, pas de troisième mois ordinaire',()=>{
    const r=calc(f([mensuelle('m','charge','Facture fictive',100,23),mensuelle('e','epargne','Épargne fictive',100,28),mensuelle('s','revenu','Revenu fictif',2000,22)]));
    expect(r.courante?.periode).toMatchObject({debut:'2026-12-01',fin:'2027-01-01'});
    expect(r.suivante?.periode).toMatchObject({debut:'2027-01-01',fin:'2027-02-01'});
    expect(r.courante?.lignes.map(l=>l.cle)).toEqual(['m@2026-12-23','e@2026-12-28']);
    expect(r.suivante?.lignes.map(l=>l.cle)).toEqual(['s@2027-01-22','m@2027-01-23','e@2027-01-28']);
    expect(r.passeesNonConfirmees.map(l=>l.cle)).toEqual(['s@2026-12-22']);
    expect(r.longTerme).toEqual([]);
  });
  it('deux salaires individuels, charge, crédit et épargne, pas de cadeau ni de règle informative',()=>{
    const ff=f([mensuelle('a','revenu','Salaire fictif A',120000,25,{personne:'A'}),mensuelle('b','revenu','Salaire fictif B',150000,26,{personne:'B'}),
      mensuelle('c','credit','Crédit fictif',10000,27),mensuelle('d','charge','Facture fictive',2000,28),mensuelle('e','epargne','Épargne fictive',3000,29),
      mensuelle('i','charge','Information fictive',1000,30,{informative:true})]);
    ff.rentreesOccasionnelles=[{id:'cadeau',dateReelle:'2027-01-21',montant:1000,libelle:'Cadeau fictif'}];
    const r=calc(ff);
    expect(r.courante?.lignes.map(l=>[l.cle,l.nature,l.personne])).toEqual([['a@2026-12-25','revenu','A'],['b@2026-12-26','revenu','B'],['c@2026-12-27','credit',null],['d@2026-12-28','charge',null],['e@2026-12-29','epargne',null]]);
    expect(toutes(r).some(l=>l.cle.includes('cadeau')||l.cle.startsWith('i@'))).toBe(false);
  });
  it('annuelle et trimestrielle à 12 mois, une seule clé, date anniversaire exclue, personnalisé 3/12 mois inclus',()=>{
    const ff=f([regle('a','charge','Assurance fictive',12000,{type:'annuelle',ancrage:'2020-01-15'}),
      regle('t','charge','Facture fictive',9000,{type:'trimestrielle',ancrage:'2020-01-23'}),
      regle('p','charge','Facture fictive',10000,{type:'personnalisee',chaque:3,unite:'mois',ancrage:'2020-03-15'}),
      regle('y','credit','Crédit fictif',10000,{type:'personnalisee',chaque:12,unite:'mois',ancrage:'2020-10-15'}),
      regle('hors','charge','Facture fictive',5000,{type:'annuelle',ancrage:'2020-12-23'}),
      regle('b','charge','Facture fictive',5000,{type:'bimestrielle',ancrage:'2020-02-01'})]);
    const r=calc(ff);
    expect(r.suivante?.lignes.map(l=>l.cle)).toEqual(['a@2027-01-15','t@2027-01-23']);
    expect(r.longTerme.map(l=>l.cle)).toEqual(['p@2027-03-15','t@2027-04-23','p@2027-06-15','t@2027-07-23','p@2027-09-15','y@2027-10-15','t@2027-10-23','p@2027-12-15']);
    expect(r.courante?.lignes.some(l=>l.cle==='hors@2026-12-23')).toBe(true);
    expect(new Set(toutes(r).map(l=>l.cle)).size).toBe(toutes(r).length);
  });
  it('facture 600 € payée intégralement : disparaît des échéances à venir ; acompte et remboursement : restant 300 €',()=>{
    const ff=f([facture()]);
    expect(chercher(calc({...ff,versements:[paiement()]}),cle)).toBeUndefined();
    const r=calc({...ff,versements:[paiement(30000)]},{budgets:[],remboursements:[{id:'r',date:'2026-12-21',montant:10000,echeanceCle:cle}]});
    expect(chercher(r,cle)).toMatchObject({montantPrevu:60000,montantConfirme:30000,montantRestant:30000,etat:'partiel',datesSaisies:['2026-12-20']});
  });
  it('un paiement futur marqué complet reste futur ; un prépaiement non confirmé reste à confirmer',()=>{
    const ff=f([facture()]);
    const futur=calc({...ff,versements:[paiement(60000,'2027-01-20')],statuts:[{cle,complete:true}]});
    expect(chercher(futur,cle)).toMatchObject({date:'2027-01-15',datesSaisies:['2027-01-20'],montantConfirme:0,montantRestant:60000,montantSaisiNonRealise:60000,etat:'saisi-prevu'});
    const attente=calc({...ff,versements:[{...paiement(),paiementAnticipe:{confirmation:null}}],statuts:[{cle,complete:true}]});
    expect(chercher(attente,cle)).toMatchObject({montantRestant:60000,etat:'a-confirmer'});
  });
  it('revenu partiellement reçu et épargne déclarée par anticipation suivent les confirmations réelles',()=>{
    const ff=f([mensuelle('s','revenu','Salaire fictif',150000,27),mensuelle('e','epargne','Épargne fictive',10000,28)]);
    ff.versements=[{id:'v',echeanceCle:'s@2026-12-27',dateReelle:'2026-12-20',montant:50000},
      {id:'e',echeanceCle:'e@2026-12-28',dateReelle:'2026-12-21',montant:10000,paiementAnticipe:{confirmation:null}}];
    let r=calc(ff);
    expect(chercher(r,'s@2026-12-27')).toMatchObject({montantConfirme:50000,montantRestant:100000,etat:'partiel'});
    expect(chercher(r,'e@2026-12-28')).toMatchObject({montantConfirme:0,montantRestant:10000,etat:'a-confirmer'});
    ff.versements[1]!.paiementAnticipe={confirmation:{faiteLe:'2026-12-23',dateDuFait:'2026-12-21',montant:10000}};
    r=calc(ff);expect(chercher(r,'e@2026-12-28')).toBeUndefined();
  });
  it('un montant inconnu reste null, une estimation marquée et un zéro explicite distinct',()=>{
    const ff=f([facture(),mensuelle('e','revenu','Revenu fictif',100,26,{precision:'approximatif'}),mensuelle('z','epargne','Épargne fictive',0,27)]);
    ff.regles[0]!.versions[0]!.montant=null;
    const r=calc(ff);
    expect(chercher(r,cle)).toMatchObject({montantPrevu:null,montantRestant:null,etat:'inconnu'});
    expect(chercher(r,'e@2026-12-26')).toMatchObject({montantRestant:100,estime:true});
    expect(chercher(r,'z@2026-12-27')).toMatchObject({montantRestant:0,etat:'zero-connu'});
    expect(r.etat).toBe('insuffisant');
  });
  it('correction de date à clé stable ; rattachement volontaire à période suivante ne déplace pas sa date civile',()=>{
    const ff=f([facture('taxe','2026-12-25')]);
    ff.statuts=[{cle:'taxe@2026-12-25',dateNominale:'2026-12-29',rattachement:'periode-suivante'}];
    const r=calc(ff);
    expect(r.courante?.lignes[0]).toMatchObject({cle:'taxe@2026-12-25',date:'2026-12-29',periodeComptable:'2027-01-01',rattachement:'periode-suivante'});
    expect(r.suivante?.lignes).toEqual([]);
  });
  it('jour approximatif chevauchant aujourd’hui : à dater, jamais en retard certain',()=>{
    const ff=f([mensuelle('a','charge','Facture fictive',100,15,{jourInconnu:true})]);
    const r=calc(ff);
    expect(r.datesAVerifier).toEqual([expect.objectContaining({cle:'a@2026-12-01',jourApproximatif:true,montantPrevu:100,motif:'date-incertaine'})]);
    expect(r.passeesNonConfirmees).toEqual([]);
    expect(r.suivante?.lignes[0]).toMatchObject({jourApproximatif:true,montantPrevu:100});
  });
  it('K13 : paiement semblable non lié, pas de déduction ; choix distinct explicite lève le rapprochement',()=>{
    const ff=f([facture()]);ff.versements=[{...paiement(),echeanceCle:null,nature:'charge'}];
    expect(chercher(calc(ff),cle)).toMatchObject({etat:'a-verifier',montantRestant:null,motif:'paiement-a-verifier'});
    ff.elementsDistincts=['p'];expect(chercher(calc(ff),cle)).toMatchObject({montantRestant:60000});
  });
  it('K18 : charge non catégorisée et dépense catégorisée dans sa période, montant restant non certain',()=>{
    const ff=f([facture()]);delete ff.regles[0]!.categorie;
    const bb={budgets:[],depenses:[{id:'d',date:'2027-01-15',libelle:'Dépense fictive',parts:[{categorie:'autre',montant:17000}]}]};
    const r=calc(ff,bb);
    expect(chercher(r,cle)).toMatchObject({etat:'a-verifier',motif:'paiement-a-verifier',montantRestant:null});
    expect(r.etat).toBe('insuffisant');
  });
  it('paie à paie : pas de prochaine période inventée ; prévision explicite signalée',()=>{
    const ff=avecRecus({...f([mensuelle('s','revenu','Salaire fictif',200000,28),facture()]),debutSuivi:'2026-11-28',
      reglagesPeriode:[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'s'}]},[
      recu('s','2026-11-28','2026-11-28',200000)]);
    const r=calc(ff,v(),{aujourdhui:'2026-12-23',jusquau:'2027-02-28'});
    expect(r.suivante).toBeNull();expect(r.etat).toBe('insuffisant');
    const prev=calc(ff,v(),{aujourdhui:'2026-12-23',jusquau:'2027-02-28',avecPrevisions:true});
    expect(prev.suivante?.periode.previsionnelle).toBe(true);
    expect(prev.suivante?.lignes.some(l=>l.nature==='revenu')).toBe(true);
  });
  it('jour choisi : date civile et période comptable séparées, bornes réelles',()=>{
    const ff=f([facture('a','2027-01-19'),facture('b','2027-01-20')]);ff.reglagesPeriode=[jourChoisi(20)];
    const r=calc(ff);
    expect(r.courante?.periode).toMatchObject({debut:'2026-12-20',fin:'2027-01-20'});
    expect(r.courante?.lignes.map(l=>l.cle)).toEqual(['a@2027-01-19']);
    expect(r.suivante?.lignes.map(l=>l.cle)).toEqual(['b@2027-01-20']);
  });
  it('incomplétude : faits visibles sans prétendre au calendrier exhaustif ni produire un total disponible',()=>{
    const ff={...f([facture()]),completude:{}};
    const r=calc(ff);
    expect(r.etat).toBe('insuffisant');
    expect(chercher(r,cle)?.montantPrevu).toBe(60000);
    expect(r.suivante?.incomplet).toBe(true);
    expect(r).not.toHaveProperty('total');expect(r).not.toHaveProperty('resteLibre');
  });
  it('facture provisionnée : unique ligne, identité du budget ; aucun effet sur faits, bilan ou coût annuel',()=>{
    const ff=f([facture()]),bb:FaitsBudgets={budgets:[budget('p',30000,[],{debut:'2026-12-01'})],liensProvisions:[{id:'l',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]};
    const initial=JSON.stringify([ff,bb]),bilan=calculerBilansAvecBudgets(ff,bb,opt),cout=calculerCoutsAnnuels(ff,bb,opt.aujourdhui);
    const r=calc(ff,bb);
    expect(chercher(r,cle)).toMatchObject({provisionBudgetId:'p',montantRestant:60000});
    expect(toutes(r).filter(l=>l.cle===cle)).toHaveLength(1);
    expect(calc(ff,bb)).toEqual(r);expect(JSON.stringify([ff,bb])).toBe(initial);
    expect(calculerBilansAvecBudgets(ff,bb,opt)).toEqual(bilan);
    expect(calculerCoutsAnnuels(ff,bb,opt.aujourdhui)).toEqual(cout);
  });
  it('ancienne dette reste à part sans double apparition, même avec paiement futur déjà déclaré',()=>{
    const ff=f([facture('a','2026-12-01')]);
    ff.versements=[{id:'p',echeanceCle:'a@2026-12-01',montant:30000,dateReelle:'2027-01-10'}];
    const r=calc(ff);
    expect(r.passeesNonConfirmees).toEqual([expect.objectContaining({cle:'a@2026-12-01',date:'2026-12-01'})]);
    expect(r.courante?.lignes).toEqual([]);expect(r.suivante?.lignes).toEqual([]);
  });
});
describe('R21(a) — preuves éloignées et calendriers incomplets',()=>{
  it('date et état d’un paiement futur déjà saisi pour une facture annuelle hors des périodes calculées',()=>{
    const ff=f([regle('a','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-10-15'})]);
    ff.versements=[{id:'p',echeanceCle:'a@2027-10-15',dateReelle:'2027-10-13',montant:60000}];
    const l=chercher(calc(ff),'a@2027-10-15');
    expect(l).toMatchObject({periodeComptable:null,date:'2027-10-15',datesSaisies:['2027-10-13'],montantConfirme:0,montantSaisiNonRealise:60000,montantRestant:60000,etat:'saisi-prevu'});
  });
  it('prépaiement annuel non confirmé avant la date courante et clôture explicite : encore dû et à confirmer',()=>{
    const ff=f([regle('a','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-10-15'})]);
    ff.versements=[{id:'p',echeanceCle:'a@2027-10-15',dateReelle:'2026-12-20',montant:60000,paiementAnticipe:{confirmation:null}}];
    ff.statuts=[{cle:'a@2027-10-15',complete:true}];
    expect(chercher(calc(ff),'a@2027-10-15')).toMatchObject({etat:'a-confirmer',montantRestant:60000,datesSaisies:['2026-12-20']});
  });
  it('épargne nommée : confirmation valable avec réalité du compte, révision modifiée invalide',()=>{
    const ff=f([mensuelle('e','epargne','Épargne fictive',10000,28)]);ff.regles[0]!.compteEpargneId='A';
    ff.versements=[{id:'v',echeanceCle:'e@2026-12-28',dateReelle:'2026-12-20',montant:10000,compteEpargneId:'A',
      paiementAnticipe:{confirmation:{dateDuFait:'2026-12-20',faiteLe:'2026-12-23',montant:10000,realite:{nature:'epargne',sens:'sortie',compteId:'A'}}}}];
    expect(chercher(calc(ff),'e@2026-12-28')).toBeUndefined();
    ff.versements[0]!.paiementAnticipe!.revisionFinanciere=1;
    expect(chercher(calc(ff),'e@2026-12-28')).toMatchObject({etat:'a-confirmer',montantRestant:10000});
  });
  it('jour inconnu à cheval sur deux périodes de jour choisi : une seule ligne à dater',()=>{
    const ff=f([mensuelle('a','charge','Facture fictive',100,15,{jourInconnu:true})]);ff.reglagesPeriode=[jourChoisi(20)];
    const r=calc(ff);
    expect(r.datesAVerifier.map(l=>l.cle)).toEqual(['a@2026-12-01','a@2027-01-01','a@2027-02-01']);
    expect(r.courante?.lignes).toEqual([]);expect(r.suivante?.lignes).toEqual([]);
  });
  it('une facture passée soldée par part de ticket choisie ne réapparaît pas comme dette',()=>{
    const ff=f([facture('a','2026-12-10',20000)]);
    const bb={budgets:[],depenses:[{id:'d',date:'2026-12-10',libelle:'Dépense fictive',ticketId:'t',parts:[{categorie:'taxe',montant:10000,echeanceCle:'a@2026-12-10'}]}],
      tickets:[{id:'t',date:'2026-12-10',parts:[{categorie:'taxe',montant:20000,echeanceCle:'a@2026-12-10'}],choix:'prendre-le-ticket' as const}]};
    expect(calculerCoutsAnnuels(ff,bb,opt.aujourdhui).echeancesPasseesNonConfirmees).toEqual([]);
    expect(chercher(calc(ff,bb),'a@2026-12-10')).toBeUndefined();
  });
  it('horizon explicite sans période suivante : annuel daté visible à part, pas de cycle mensuel inventé',()=>{
    const ff=f([mensuelle('m','charge','Facture fictive',100,25),regle('a','charge','Assurance fictive',200,{type:'annuelle',ancrage:'2020-03-15'})]);
    const r=calc(ff,v(),{aujourdhui:'2026-12-23',jusquau:'2026-12-31'});
    expect(r.suivante).toBeNull();expect(r.etat).toBe('insuffisant');
    expect(r.longTerme.map(l=>l.cle)).toEqual(['a@2027-03-15']);
    expect(chercher(r,'m@2027-01-25')).toBeUndefined();
  });
});
describe('R21(a) — causes de prudence et liens déclarés',()=>{
  it('catégories manquantes et ambiguïté K18 restent explicables dans la section',()=>{
    const ff={...f([facture()]),completude:{}};delete ff.regles[0]!.categorie;
    const r=calc(ff,{budgets:[],depenses:[{id:'d',date:'2027-01-15',libelle:'Dépense fictive',parts:[{categorie:'autre',montant:17000}]}]});
    expect(r.suivante?.categoriesACompleter).toContain('revenus');
    expect(r.suivante?.incoherences.some(k=>k.code==='K18')).toBe(true);
    expect(r.suivante?.incomplet).toBe(true);
  });
  it('un lien de provision déclaré hors période calculée n’est pas assimilé à un rattachement démontré',()=>{
    const ff=f([regle('a','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-10-15'})]);
    const bb:FaitsBudgets={budgets:[budget('p',5000,[],{debut:'2026-12-01'})],liensProvisions:[{id:'l',echeanceCle:'a@2027-10-15',mode:'provisionnee',budgetId:'p'}]};
    expect(chercher(calc(ff,bb),'a@2027-10-15')).toMatchObject({provisionBudgetId:null,provisionEtat:'declaree-a-verifier'});
    expect(chercher(calc(ff,bb,{aujourdhui:'2026-12-23',jusquau:'2027-10-31'}),'a@2027-10-15')).toMatchObject({provisionBudgetId:'p',provisionEtat:'rattachee'});
  });
  it('un statut non versé contredit par un règlement réel ne prétend pas que la facture future est à zéro non versé',()=>{
    const ff=f([regle('a','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-10-15'})]);
    ff.versements=[{id:'p',echeanceCle:'a@2027-10-15',dateReelle:'2026-12-20',montant:60000}];
    ff.statuts=[{cle:'a@2027-10-15',nonVerse:true}];
    expect(chercher(calc(ff),'a@2027-10-15')).toBeUndefined();
  });
  it('K12 et K14 : règlement orphelin et part de dépense ressemblante ne sont pas déduits',()=>{
    const ff=f([facture()]);
    ff.versements=[{...paiement(),echeanceCle:'taxe@2027-01-14'}];
    expect(chercher(calc(ff),cle)).toMatchObject({montantRestant:null,motif:'paiement-a-verifier'});
    ff.versements=[];
    const depense={id:'d',date:'2027-01-14',libelle:'Dépense fictive',parts:[{categorie:'taxe',montant:60000}]};
    expect(chercher(calc(ff,{budgets:[],depenses:[depense]}),cle)).toMatchObject({montantRestant:null,motif:'paiement-a-verifier'});
    ff.elementsDistincts=['d'];expect(chercher(calc(ff,{budgets:[],depenses:[depense]}),cle)?.montantRestant).toBe(60000);
  });
});
it('96 combinaisons par oracle indépendant : occurrence, statut de paiement, montant au centime, ordre et aucune mutation',()=>{
  for(let n=1;n<=96;n++){
    const montant=10000+37*n,part=Math.floor(montant/3);
    const ff=faits({regles:[
      {...regle('t','charge','Facture fictive',montant,{type:'trimestrielle',ancrage:'2020-01-15'}),categorie:'taxe'},
      {...regle('a','charge','Assurance fictive',30000,{type:'annuelle',ancrage:'2020-09-20'}),categorie:'assurance'},
      mensuelle('s','revenu','Salaire fictif',200000,27),mensuelle('e','epargne','Épargne fictive',10000,28)]});
    const cle='t@2027-01-15',mode=n%4;
    if(mode!==0)ff.versements=[{id:'p',echeanceCle:cle,dateReelle:mode===3?'2027-01-17':'2027-01-09',montant:mode===2?part:montant}];
    const bb=v(),avant=JSON.stringify([ff,bb]);
    const r=calc(ff,bb,{aujourdhui:'2027-01-10',jusquau:'2027-02-28'});
    const attendus=mode===1?['s@2027-01-27','e@2027-01-28']:[cle,'s@2027-01-27','e@2027-01-28'];
    expect(r.courante?.lignes.map(l=>l.cle),String(n)).toEqual(attendus);
    expect(r.suivante?.lignes.map(l=>l.cle)).toEqual(['s@2027-02-27','e@2027-02-28']);
    expect(r.longTerme.map(l=>[l.cle,l.montantRestant])).toEqual([['t@2027-04-15',montant],['t@2027-07-15',montant],['a@2027-09-20',30000],['t@2027-10-15',montant]]);
    if(mode!==1)expect(chercher(r,cle)).toMatchObject({montantConfirme:mode===2?part:0,montantRestant:mode===2?montant-part:montant,etat:mode===2?'partiel':mode===3?'saisi-prevu':'attendu'});
    expect(new Set(toutes(r).map(l=>l.cle)).size).toBe(toutes(r).length);
    expect(JSON.stringify([ff,bb])).toBe(avant);
  }
});
it('les douze mois civils restent bornés même si le moteur couvre dix-huit mois',()=>{
  const ff=f([regle('a','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-12-23'})]);
  const r=calc(ff,v(),{aujourdhui:'2026-12-23',jusquau:'2028-06-30'});
  expect(r.courante?.lignes.map(l=>l.cle)).toEqual(['a@2026-12-23']);
  expect(r.longTerme).toEqual([]);
});
it('revenu en doublon potentiel K13 et puis choix distinct ; aucun versement supposé',()=>{
  const ff=f([mensuelle('s','revenu','Salaire fictif',200000,27)]);
  ff.versements=[{id:'p',echeanceCle:null,nature:'revenu',dateReelle:'2026-12-26',montant:200000}];
  const cle='s@2026-12-27';
  expect(chercher(calc(ff),cle)).toMatchObject({montantRestant:null,motif:'paiement-a-verifier'});
  ff.elementsDistincts=['p'];expect(chercher(calc(ff),cle)).toMatchObject({montantRestant:200000,montantConfirme:0});
});
it('statut complet de revenu futur seul ne prouve pas une clôture d’une somme inconnue',()=>{
  const ff=f([mensuelle('s','revenu','Salaire fictif',1000,27,{montantInconnu:true})]);
  ff.versements=[{id:'p',echeanceCle:'s@2026-12-27',dateReelle:'2026-12-27',montant:500}];
  ff.statuts=[{cle:'s@2026-12-27',complete:true}];
  expect(chercher(calc(ff),'s@2026-12-27')).toMatchObject({montantConfirme:0,montantRestant:null,montantPrevu:null,montantSaisiNonRealise:500,etat:'inconnu'});
});
