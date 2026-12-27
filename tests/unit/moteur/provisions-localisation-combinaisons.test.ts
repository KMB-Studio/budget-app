// E1 — combinaisons supplémentaires de L10 et L13, attendus de V1.79.
// Aucun solde ni mouvement réel. Tous les montants sont des centimes.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecLocalisationsProvisions,calculerBilansAvecEpargne,type CompteEpargne,type FaitsBudgets,type LienLocalisationProvision} from '../../../src/engine/index';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart} from './aides-budgets';
import {regle} from './aides';
const fact=()=>{const f=faitsJeuDeDepart();f.regles.push({...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});return f;};
const b=(dotation=14000):FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('prov',dotation,[])],liensProvisions:[{id:'p',echeanceCle:'taxe@2027-12-15',mode:'provisionnee',budgetId:'prov'}],confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]});
const compte=(id='A'):CompteEpargne=>({id,libelle:'Livret fictif',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]});
const o={jusquau:'2027-12-31',aujourdhui:'2027-02-28'} as const;
const v=(id:string,date:string,montant:number,compteId='A'):NonNullable<FaitsBudgets['deplacements']>[number]=>({id,date,montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId}});
const retrait=(id:string,date:string,montant:number,compteId='A'):NonNullable<FaitsBudgets['deplacements']>[number]=>({id,date,montant,de:{genre:'epargne',compteId},vers:{genre:'reste-libre'}});
type LienTest=Omit<LienLocalisationProvision,'dateEffet'>&{dateEffet?:string};
const lien=(mouvementId:string,budgetId='prov',sens:LienLocalisationProvision['sens']='localiser'):LienTest=>({mouvementId,budgetId,sens});
const calcul=(bb:FaitsBudgets,liens:LienTest[],ff=fact(),comptes=[compte()],options:import("../../../src/engine/index").OptionsCalcul=o)=>calculerBilansAvecLocalisationsProvisions(ff,bb,{}, {comptes},options,liens.map(l=>({...l,dateEffet:l.dateEffet??bb.deplacements?.find(d=>d.id===l.mouvementId)?.date??""})));
const normal=(bb:FaitsBudgets,ff=fact(),comptes=[compte()],options:import("../../../src/engine/index").OptionsCalcul=o)=>calculerBilansAvecEpargne(ff,bb,{}, {comptes},options);
function reussite(r:ReturnType<typeof calcul>){expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('Localisation à vérifier');return r;}
const equations=(r:ReturnType<typeof normal>)=>expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);

describe('E1 — facture soldée, autre mois et coexistence de deux réserves',()=>{
  it('L13 : facture de 600 € payée en octobre, remboursement de 100 € en novembre : aucun deuxième revenu, aucun retour fictif',()=>{
    const ff=fact();
    ff.regles[ff.regles.length-1]!.versions[0]!.frequence={type:'annuelle',ancrage:'2020-10-15'};
    const cle='taxe@2027-10-15';
    ff.versements=[{id:'paye',echeanceCle:cle,montant:60000,dateReelle:'2027-10-15'}];
    ff.statuts=[{cle,complete:true}];
    const bb=b(6000);bb.liensProvisions![0]!.echeanceCle=cle;
    const options={jusquau:'2027-12-31',aujourdhui:'2027-12-28'} as const;
    const sans=normal(bb,ff,[compte()],options);
    bb.remboursements=[{id:'remb',date:'2027-11-05',montant:10000,echeanceCle:cle}];
    const avec=normal(bb,ff,[compte()],options);
    bb.deplacements=[v('v','2027-02-12',12000),retrait('r','2027-10-10',12000)];
    const rr=reussite(calcul(bb,[lien('v'),lien('r','prov','retirer')],ff,[compte()],options));
    expect(rr.resultat.periodes.map(p=>p.resteLibre)).toEqual(avec.periodes.map(p=>p.resteLibre));
    expect(rr.resultat.periodes[9]?.resteLibre).toBe(sans.periodes[9]?.resteLibre);
    expect(rr.resultat.periodes[10]?.resteLibre).toBe(sans.periodes[10]!.resteLibre!+10000);
    expect(rr.resultat.periodes[10]?.revenus).toBe(sans.periodes[10]?.revenus);
    expect(rr.resultat.coutsNetsCharges.find(c=>c.echeanceCle===cle)).toMatchObject({montantCompte:60000,totalRembourse:10000,coutNet:50000});
    expect(rr.localisations).toEqual([]);
    expect(rr.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:0,reserve:0,libre:0});
    equations(rr.resultat);
  });
  it('L10/L13 : une facture réglée ne libère pas les 80 € de l’autre provision sur le même livret',()=>{
    const ff=fact(),bb=b(6000);ff.regles.push({...regle('autre','charge','Autre facture fictive',60000,{type:'annuelle',ancrage:'2020-11-15'}),categorie:'autre'});
    bb.budgets.push(budget('prov2',4000,[]));
    bb.liensProvisions!.push({id:'p2',echeanceCle:'autre@2027-11-15',mode:'provisionnee',budgetId:'prov2'});
    ff.versements=[{id:'paye',echeanceCle:'taxe@2027-12-15',montant:60000,dateReelle:'2027-02-22'}];
    ff.statuts=[{cle:'taxe@2027-12-15',complete:true}];
    const sans=normal(bb,ff);
    bb.deplacements=[v('a','2027-02-12',12000),v('b','2027-02-14',8000),retrait('r','2027-02-20',12000)];
    const rr=reussite(calcul(bb,[lien('a'),lien('b','prov2'),lien('r','prov','retirer')],ff));
    expect(rr.resultat.periodes.map(p=>p.resteLibre)).toEqual(sans.periodes.map(p=>p.resteLibre));
    expect(rr.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:8000}]);
    expect(rr.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:8000,reserve:8000,libre:0});
    equations(rr.resultat);
  });
  it('L10 : réserve sur deux livrets, un retour n’utilise jamais la part réservée sur l’autre',()=>{
    const bb=b();bb.deplacements=[v('a','2027-02-12',10000),v('b','2027-02-14',9000,'B'),retrait('r','2027-02-18',5000,'B')];
    const rr=reussite(calcul(bb,[lien('a'),lien('b'),lien('r','prov','retirer')],fact(),[compte(),compte('B')]));
    expect(rr.resultat.periodes[1]?.resteLibre).toBe(18232);
    expect(rr.localisations).toMatchObject([{compteId:'A',montant:10000},{compteId:'B',montant:4000}]);
    expect(rr.resultat.situationEpargne?.comptes).toMatchObject([{id:'A',solde:10000,reserve:10000,libre:0},{id:'B',solde:4000,reserve:4000,libre:0}]);
    bb.deplacements[2]!.montant=9001;
    expect(calcul(bb,[lien('a'),lien('b'),lien('r','prov','retirer')],fact(),[compte(),compte('B')])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('Témoin : facture anticipée avec remboursement non ventilable, K7 historique maintenu',()=>{
    const ff=fact(),bb=b(30000);
    ff.versements=[{id:'paye',echeanceCle:'taxe@2027-12-15',montant:60000,dateReelle:'2027-02-18'}];
    ff.statuts=[{cle:'taxe@2027-12-15',complete:true}];
    bb.remboursements=[{id:'rmb',date:'2027-02-22',montant:10000,echeanceCle:'taxe@2027-12-15'}];
    const sans=normal(bb,ff);
    expect(sans.periodes[1]?.incoherences).toContainEqual(expect.objectContaining({code:'K7',donnees:expect.objectContaining({raison:'remboursement-a-ventiler'})}));
    bb.deplacements=[v('v','2027-02-12',10000),retrait('r','2027-02-16',10000),v('v2','2027-02-24',10000)];
    expect(calcul(bb,[lien('v'),lien('r','prov','retirer'),lien('v2')],ff)).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('L13 : la restitution de 100 € le même mois puis un virement explicite protège cette somme sans seconde déduction',()=>{
    const ff=fact(),bb=b(30000);
    ff.regles[ff.regles.length-1]!.versions[0]!.frequence={type:'annuelle',ancrage:'2020-02-18'};
    bb.liensProvisions![0]!.echeanceCle='taxe@2027-02-18';
    ff.versements=[{id:'paye',echeanceCle:'taxe@2027-02-18',montant:60000,dateReelle:'2027-02-18'}];
    ff.statuts=[{cle:'taxe@2027-02-18',complete:true}];
    bb.remboursements=[{id:'rmb',date:'2027-02-22',montant:10000,echeanceCle:'taxe@2027-02-18'}];
    const sans=normal(bb,ff);
    bb.deplacements=[v('v','2027-02-12',10000),retrait('r','2027-02-16',10000),v('v2','2027-02-24',10000)];
    const rr=reussite(calcul(bb,[lien('v'),lien('r','prov','retirer'),lien('v2')],ff));
    expect(rr.resultat.periodes.map(p=>p.resteLibre)).toEqual(sans.periodes.map(p=>p.resteLibre));
    expect(rr.localisations).toMatchObject([{budgetId:'prov',montant:10000}]);
    expect(rr.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:10000,reserve:10000,libre:0});
    equations(rr.resultat);
  });
});
