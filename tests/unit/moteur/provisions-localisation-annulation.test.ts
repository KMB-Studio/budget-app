// R8.6 et L13 V1.79 : annuler ne libère rien. Les deux gestes réels restent distincts.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecLocalisationsProvisions,calculerBilansAvecEpargne,type CompteEpargne,type FaitsBudgets,type LienLocalisationProvision,type AnnulationProvisionLocalisee} from '../../../src/engine/index';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart} from './aides-budgets';
import {regle} from './aides';
const cle='taxe@2027-12-15',dateAnnulation='2027-03-01';
const fact=()=>{const f=faitsJeuDeDepart();f.regles.push({...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});return f;};
const b=(archive=true):FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('prov',14000,[],archive?{archiveLe:dateAnnulation}:{})],liensProvisions:[archive?{id:'p',echeanceCle:cle,mode:'non-provisionnee'}:{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'prov'}],confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]});
const compte:CompteEpargne={id:'A',libelle:'Livret fictif',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]};
const o={jusquau:'2027-12-31',aujourdhui:'2027-03-28'} as const;
type D=NonNullable<FaitsBudgets['deplacements']>[number];
const v=(montant=28000,date='2027-02-12'):D=>({id:'v',date,montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
const retour=(montant=28000,date='2027-03-05'):D=>({id:'r',date,montant,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}});
const liberation=(montant=28000,date='2027-03-06'):D=>({id:'lib',date,montant,de:{genre:'budget',budgetId:'prov'},vers:{genre:'reste-libre'}});
const lien=(d:D,sens:LienLocalisationProvision['sens']='localiser'):LienLocalisationProvision=>({mouvementId:d.id,budgetId:'prov',sens,dateEffet:d.date});
type Annulation=AnnulationProvisionLocalisee;
const historique:Annulation={budgetId:'prov',lienId:'p',echeanceCle:cle,dateEffet:dateAnnulation};
const calcul=(bb:FaitsBudgets,ls:LienLocalisationProvision[],hist:Annulation[]=[historique],ff=fact(),options:import('../../../src/engine/index').OptionsCalcul=o)=>calculerBilansAvecLocalisationsProvisions(ff,bb,{}, {comptes:[compte]},options,ls,{}, {},hist);
const ligne=(r:ReturnType<typeof calculerBilansAvecEpargne>,i:number)=>r.periodes[i]?.budgets.lignes.find(x=>x.budgetId==='prov');
function ok(r:ReturnType<typeof calcul>){expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('Localisation à vérifier');return r;}
const sansFlux=(bb:FaitsBudgets,ff=fact())=>calculerBilansAvecEpargne(ff,bb,{}, {comptes:[compte]},o);
const verif=(r:ReturnType<typeof calculerBilansAvecEpargne>)=>expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
describe('E1 : historique daté de la provision archivale, sans réactiver une facture',()=>{
  it('annulation : plus de dotation, mais les 280 € réservés restent affectés sur le livret',()=>{
    const bb=b(),temoin=sansFlux(bb),d=v(30000);bb.deplacements=[d];const avant=structuredClone(bb);
    const r=ok(calcul(bb,[lien(d)]));expect(r.resultat.periodes[1]?.resteLibre).toBe(16232);
    expect(r.resultat.periodes[2]?.resteLibre).toBe(temoin.periodes[2]?.resteLibre);
    expect(ligne(r.resultat,2)).toMatchObject({archive:true,dotation:0,restant:28000});
    expect(r.localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:28000}]);
    expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:30000,reserve:28000,libre:2000});
    expect(r.resultat.periodes[11]?.lignes.find(x=>x.id===cle)?.provisionBudgetId).toBeUndefined();
    expect(bb).toEqual(avant);verif(r.resultat);
  });
  it('retour physique seul : la réserve archivée n’est toujours pas libérée',()=>{
    const bb=b(),temoin=sansFlux(bb),d=v(),ret=retour();bb.deplacements=[d,ret];
    const r=ok(calcul(bb,[lien(d),lien(ret,'retirer')]));
    expect(r.resultat.periodes.map(p=>p.resteLibre)).toEqual(temoin.periodes.map(p=>p.resteLibre));expect(ligne(r.resultat,2)).toMatchObject({archive:true,restant:28000});
    expect(r.localisations).toEqual([]);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:0,reserve:0,libre:0});verif(r.resultat);
  });
  it('retour puis libération explicite : +280 € une seule fois, mois précédents intacts',()=>{
    const bb=b(),temoin=sansFlux(bb),d=v(),ret=retour();bb.deplacements=[d,ret,liberation()];
    const r=ok(calcul(bb,[lien(d),lien(ret,'retirer')]));
    expect(r.resultat.periodes.slice(0,2).map(p=>p.resteLibre)).toEqual(temoin.periodes.slice(0,2).map(p=>p.resteLibre));
    expect(r.resultat.periodes[2]?.resteLibre).toBe(temoin.periodes[2]!.resteLibre!+28000);expect(ligne(r.resultat,2)).toMatchObject({archive:true,restant:0});
    expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:0,reserve:0,libre:0});expect(r.localisations).toEqual([]);verif(r.resultat);
  });
  it('retour partiel et libération de la même part : les 180 € restants sont encore réservés',()=>{
    const bb=b(),temoin=sansFlux(bb),d=v(),ret=retour(10000);bb.deplacements=[d,ret,liberation(10000)];
    const r=ok(calcul(bb,[lien(d),lien(ret,'retirer')]));
    expect(r.resultat.periodes[2]?.resteLibre).toBe(temoin.periodes[2]!.resteLibre!+10000);
    expect(ligne(r.resultat,2)).toMatchObject({restant:18000});
    expect(r.localisations).toMatchObject([{montant:18000}]);
    expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:18000,reserve:18000,libre:0});verif(r.resultat);
  });
  it('pas de libération fictive alors que les 280 € sont toujours localisés',()=>{
    const bb=b(),d=v();bb.deplacements=[d,liberation()];
    expect(calcul(bb,[lien(d)])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it.each(['aucun','date','cycle','identifiant','double','actif','futur'] as const)('garde de preuve : %s',(cas)=>{
    const bb=b(cas!=='actif'),d=v();bb.deplacements=[d];
    const hs:Annulation[]=cas==='aucun'?[]:cas==='double'?[historique,historique]:[{...historique,...(cas==='date'?{dateEffet:'2027-03-02'}:cas==='cycle'?{echeanceCle:'taxe@2027-11-15'}:cas==='identifiant'?{lienId:'autre'}:{})}];
    const options=cas==='futur'?{...o,aujourdhui:'2027-02-28'}:o;
    expect(calcul(bb,[lien(d)],hs,fact(),options)).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('annulation après acompte : ne pas recomposer le passé avec un lien perdu',()=>{
    const bb=b(),d=v(),ff=fact();bb.deplacements=[d];
    ff.versements=[{id:'acompte',echeanceCle:cle,dateReelle:'2027-02-20',montant:10000}];
    expect(calcul(bb,[lien(d)],[historique],ff)).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('nouveau dépôt après archivage : pas de nouvelle localisation par le seul ancien lien',()=>{
    const bb=b(),d=v(10000,'2027-03-12');bb.deplacements=[d];
    expect(calcul(bb,[lien(d)])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('sans historique ni demande E1, la lecture S-66 historique est inchangée',()=>{
    const bb=b(),temoin=sansFlux(bb);
    expect(calcul(bb,[],[])).toMatchObject({etat:'calcule',resultat:temoin});
  });
});

describe('E1 : frontières supplémentaires de la trace d’annulation',()=>{
  it('facture payée après annulation : charge ordinaire, aucune consommation fictive du budget archivé',()=>{
    const bb=b(),ff=fact(),d=v(),options={...o,aujourdhui:'2027-12-28'};
    ff.versements=[{id:'paye',echeanceCle:cle,dateReelle:'2027-12-15',montant:60000}];
    ff.statuts=[{cle,complete:true}];
    const temoin=calculerBilansAvecEpargne(ff,bb,{}, {comptes:[compte]},options);
    bb.deplacements=[d];
    const r=ok(calcul(bb,[lien(d)],[historique],ff,options));
    expect(r.resultat.periodes.map(p=>p.resteLibre)).toEqual(temoin.periodes.map(p=>p.resteLibre));
    expect(ligne(r.resultat,11)).toMatchObject({archive:true,dotation:0,restant:28000,depense:0});
    expect(r.resultat.periodes[11]?.lignes.find(x=>x.id===cle)).toMatchObject({montantCompte:60000,montantRecu:60000});
    expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:28000,reserve:28000,libre:0});verif(r.resultat);
  });
  it('un retour non confirmé ne permet pas de libérer l’argent encore sur le livret',()=>{
    const bb=b(),d=v(),ret={...retour(),paiementAnticipe:{confirmation:null}};
    bb.deplacements=[d,ret,liberation()];
    expect(calcul(bb,[lien(d),lien(ret,'retirer')])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('un ticket payé avant annulation ne peut être ignoré lors de la reconstitution de l’historique',()=>{
    const bb=b(),d=v();bb.deplacements=[d];bb.depenses=[{id:'ticket',date:'2027-02-20',libelle:'Ticket fictif',parts:[{categorie:'taxe',montant:10000,echeanceCle:cle}]}];
    expect(calcul(bb,[lien(d)])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('un changement de date de facture vers une période antérieure reste à ventiler',()=>{
    const bb=b(),d=v(),ff=fact();bb.deplacements=[d];ff.statuts=[{cle,dateNominale:'2027-02-15'}];
    expect(calcul(bb,[lien(d)],[historique],ff)).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('la trace d’annulation ne peut transformer un budget normal ayant les mêmes montants en provision',()=>{
    const bb=b(),d=v();bb.deplacements=[d];
    bb.budgets.at(-1)!.categories=[{categorie:'taxe'}];
    expect(calcul(bb,[lien(d)])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('l’ancienne association ne peut servir pour un cycle qui n’a jamais existé',()=>{
    const bb=b(),d=v();bb.deplacements=[d];
    bb.liensProvisions![0]!.echeanceCle='taxe@2027-11-15';
    expect(calcul(bb,[lien(d)],[{...historique,echeanceCle:'taxe@2027-11-15'}])).toMatchObject({etat:'a-verifier',resultat:null});
  });
});
