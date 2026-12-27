// E1, tranche préparatoire : lecture de la réserve au jour réel du mouvement.
// Aucun virement n'est encore neutralisé ; les références S-213 restent inchangées.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargne,type CompteEpargne,type FaitsBudgets} from '../../../src/engine/index';
import {observerReservesAvantVirements} from '../../../src/engine/epargne-integration';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart} from './aides-budgets';
import {regle} from './aides';
const fact=()=>{const f=faitsJeuDeDepart();f.regles.push({...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});return f;};
const b=():FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('prov',14000,[])],liensProvisions:[{id:'p',echeanceCle:'taxe@2027-12-15',mode:'provisionnee',budgetId:'prov'}],confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]});
const compte:CompteEpargne={id:'A',libelle:'Livret fictif',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]};
const o={jusquau:'2027-12-31',aujourdhui:'2027-02-28'} as const;
const v=(id:string,date:string,montant=10000):NonNullable<FaitsBudgets['deplacements']>[number]=>({id,date,montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
const lire=(bb:FaitsBudgets,ids:string[])=>observerReservesAvantVirements(fact(),bb,{}, {comptes:[compte]},o,new Map(ids.map(id=>[id,'prov'])));
describe('E1 — observations chronologiques sur le moteur réel, avant toute neutralisation',()=>{
  it('140 € en janvier, 280 € en février : ni stock bancaire ni réserve de fin d’horizon',()=>{
    const bb=b();bb.deplacements=[v('v2','2027-02-12',30000),v('v1','2027-01-12')];
    const r=lire(bb,['v1','v2']);
    expect(r.observations.get('v1')).toMatchObject({budgetId:'prov',date:'2027-01-12',periodeDebut:'2027-01-01',reserve:14000,archive:false,autreFaitBudgetMemeJour:false});
    expect(r.observations.get('v2')).toMatchObject({budgetId:'prov',date:'2027-02-12',periodeDebut:'2027-02-01',reserve:28000,nonConfirmee:0,archive:false,autreFaitBudgetMemeJour:false});
    expect(r.mouvements).toEqual(expect.arrayContaining([expect.objectContaining({id:'v2',realise:true,montant:30000})]));
    expect(r.resultat).toEqual(calculerBilansAvecEpargne(fact(),bb,{}, {comptes:[compte]},o));
    expect(r.resultat.periodes[1]?.resteLibre).toBe(-11768); // comportement ancien, volontairement intact
  });
  it('sans confirmation la part non confirmée est visible et la réserve totale reste identique',()=>{
    const bb=b();bb.confirmations=[];bb.deplacements=[v('v','2027-02-12')];
    expect(lire(bb,['v']).observations.get('v')).toMatchObject({reserve:28000,nonConfirmee:14000});
  });
  it('aucune observation si mouvement annulé, absent ou hors suivi ; le futur reste non réalisé',()=>{
    const bb=b();bb.deplacements=[{...v('annule','2027-02-12'),annule:true},v('futur','2027-03-12'),v('hors','2028-01-12')];
    const r=lire(bb,['annule','inconnu','futur','hors']);
    expect([...r.observations.keys()]).toEqual(['futur']);
    expect(r.mouvements).toEqual(expect.arrayContaining([expect.objectContaining({id:'futur',realise:false})]));
  });
  it('un autre déplacement touchant la réserve le même jour est signalé, pas interprété comme une heure connue',()=>{
    const bb=b();bb.deplacements=[v('v','2027-02-12'),{id:'retour',date:'2027-02-12',montant:1000,de:{genre:'budget',budgetId:'prov'},vers:{genre:'reste-libre'}}];
    const r=lire(bb,['v']);
    expect(r.observations.get('v')).toMatchObject({autreFaitBudgetMemeJour:true});
    expect(r.resultat).toEqual(calculerBilansAvecEpargne(fact(),bb,{}, {comptes:[compte]},o));
  });
  it('un budget ordinaire ou un mouvement de sens inverse ne sont pas candidats à cette localisation',()=>{
    const bb=b();bb.budgets.push(budget('ordinaire',4000,[]));bb.deplacements=[v('v','2027-02-12'),{id:'retour',date:'2027-02-12',montant:1000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}}];
    const r=observerReservesAvantVirements(fact(),bb,{}, {comptes:[compte]},o,new Map([['v','ordinaire'],['retour','prov']]));
    expect(r.observations.size).toBe(0);
  });
  it('pas de lecture automatique d’un compte ni de virement sans demande explicite ; faits inchangés',()=>{
    const bb=b();bb.deplacements=[v('v','2027-02-12')];const avant=structuredClone(bb);
    expect(lire(bb,[]).observations.size).toBe(0);
    const r=lire(bb,['v']);expect(r.observations.get('v')?.reserve).toBe(28000);
    expect(bb).toEqual(avant);
  });
});
