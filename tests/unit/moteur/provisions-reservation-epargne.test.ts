// S-213 : confirmation budgétaire ≠ preuve de virement ni solde bancaire.
// Toutes les données sont fictives ; le test traverse le moteur intégré.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargne,type CompteEpargne,type FaitsBudgets} from '../../../src/engine/index';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart,ligneDe} from './aides-budgets';
import {regle} from './aides';
const fact=()=>{const f=faitsJeuDeDepart();f.regles.push({...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});return f;};
const b=():FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('prov',14000,[])],liensProvisions:[{id:'p',echeanceCle:'taxe@2027-12-15',mode:'provisionnee',budgetId:'prov'}],confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]});
const compte=(solde:number|null, mode:CompteEpargne['mode']='virements'):CompteEpargne=>({id:'A',libelle:'A',mode,soldes:solde===null?[]:[{id:'s',date:'2027-02-01',rang:1,montant:solde}],reserves:[]});
const o={jusquau:'2027-12-31',aujourdhui:'2027-02-28'} as const;
const calcul=(bb:FaitsBudgets,comptes:CompteEpargne[]=[])=>calculerBilansAvecEpargne(fact(),bb,{}, {comptes},o);
const prov=(r:ReturnType<typeof calcul>)=>ligneDe(r,'2027-02-01','prov');
describe('S-213 : la réserve budgétaire et le stock d’épargne sont des faits distincts',()=>{
  it('280 € réservés et sûrs au sens budgétaire, sans aucun virement : aucun compte ni économie créé',()=>{
    const r=calcul(b());
    expect(prov(r)).toMatchObject({restant:28000,restantSur:28000,restantNonConfirme:0});
    expect(r.periodes[1]?.resteLibre).toBe(18232);
    expect(r.situationEpargne).toMatchObject({comptes:[],misDeCotePeriode:0,apportsPeriode:0,economiesPeriode:null});
    expect(r.periodes[1]?.budgets.deplacements.liste).toEqual([]);
  });
  it('sans confirmation puis avec confirmation : la réserve change de statut, pas le stock d’épargne',()=>{
    const bb=b(),avec=calcul(bb,[compte(0)]);bb.confirmations=[];
    const sans=calcul(bb,[compte(0)]);
    expect(prov(sans)).toMatchObject({restant:28000,restantSur:14000,restantNonConfirme:14000});
    expect(prov(avec)).toMatchObject({restant:28000,restantSur:28000,restantNonConfirme:0});
    expect(avec.situationEpargne).toEqual(sans.situationEpargne);
    expect(avec.periodes.map(p=>p.resteLibre)).toEqual(sans.periodes.map(p=>p.resteLibre));
  });
  it('solde d’un compte connu, inconnu ou identique à la provision : jamais un rapprochement automatique',()=>{
    const bb=b(),{situationEpargne:_,...base}=calcul(bb);
    for(const mode of ['virements','soldes'] as const)for(const solde of [null,0,10000,28000,50000]){
      const {situationEpargne:s,...r}=calcul(bb,[compte(solde,mode)]);
      expect(r).toEqual(base);
      expect(s?.comptes[0]).toMatchObject({solde,reserve:0});
      expect(s).toMatchObject({misDeCotePeriode:0,apportsPeriode:0,economiesPeriode:null});
    }
  });
  it('un virement réel indépendant de 100 € modifie seulement les flux correspondants, pas la réserve',()=>{
    const bb=b(),avant=calcul(bb,[compte(0)]);
    bb.deplacements=[{id:'v',date:'2027-02-12',montant:10000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}];
    const apres=calcul(bb,[compte(0)]);
    expect(prov(apres)).toEqual(prov(avant));
    expect(apres.periodes[1]?.resteLibre).toBe(8232);
    expect(apres.situationEpargne).toMatchObject({misDeCotePeriode:10000,apportsPeriode:0,economiesPeriode:10000,comptes:[{solde:10000,reserve:0}]});
    expect(apres.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('un virement futur ou anticipé non confirmé ne prouve pas une mise de côté',()=>{
    for(const [date,paiementAnticipe] of [['2027-03-10',undefined],['2027-02-10',{confirmation:null}]] as const){
      const bb=b();
      bb.deplacements=[{id:'v',date,montant:10000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'},...(paiementAnticipe===undefined?{}:{paiementAnticipe})}];
      const r=calcul(bb,[compte(0)]);
      expect(prov(r).restant).toBe(28000);
      expect(r.situationEpargne).toMatchObject({misDeCotePeriode:0,comptes:[{solde:0}]});
    }
  });
});
