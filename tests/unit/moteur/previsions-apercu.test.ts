// R-C11 / S-246 : un aperçu informatif, jamais un deuxième calcul du report.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecFiabilite,construireApercuPeriodeSuivante,type FaitsMoteur,type FaitsBudgets,type DateCivile,type OptionsCalcul} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget} from './aides-budgets';
import {regle,avecRecus,recu} from './aides';
import {declaration} from './aides-report';
const b=():FaitsBudgets=>({budgets:budgetsJeuDeDepart()});
const options:OptionsCalcul={jusquau:'2027-03-31',aujourdhui:'2027-01-20'};
const calc=(f=faitsJeuDeDepart(),bb=b(),o=options)=>calculerBilansAvecFiabilite(f,bb,{},o);
function ajouter(f:FaitsMoteur,date:DateCivile,montant:number|null,estime=false):FaitsMoteur{
  return {...f,regles:[...f.regles,{...regle('autre','charge','Facture fictive',montant??0,{type:'irreguliere',dates:[{date}]},{montantInconnu:montant===null,precision:estime?'approximatif':'exact'}),categorie:'taxe'}]};
}
function obtenir(r:ReturnType<typeof calc>){const apercu=construireApercuPeriodeSuivante(r);expect(apercu.etat).toBe('apercu-non-confirme');if(apercu.etat!=='apercu-non-confirme')throw Error('Aperçu absent');return apercu;}
describe('R-C11 : aperçu propre de la période suivante',()=>{
  it('S-246 : période courante partielle, prochaine période 322,32 € propres, report inconnu et aucun total',()=>{
    const r=calc(ajouter(faitsJeuDeDepart(),'2027-01-15',null)),a=obtenir(r);
    expect(r.periodes[0]?.resteLibre).toBeNull();
    expect(a).toMatchObject({periode:{debut:'2027-02-01',fin:'2027-03-01'},resteLibrePrevisionnelPropre:32232,reportSepare:{etat:'inconnu',montant:null}});
    expect(a).not.toHaveProperty('total');expect(a).not.toHaveProperty('resteLibreAvecReport');
  });
  it('les flux propres sont ceux de la prochaine période, sans ajouter le report connu',()=>{
    const r=calc(),avant=JSON.stringify(r),a=obtenir(r);
    expect(a).toMatchObject({resteLibrePrevisionnelPropre:32232,reportSepare:{etat:'a-confirmer',montant:32232},fluxConnus:{revenus:350000,chargesHorsProvisions:206768,epargnePrevue:20000,budgetsEtProvisions:91000,autresSurResteLibre:0},fiabilite:'non-confirme'});
    expect(JSON.stringify(r)).toBe(avant);
    expect(a).not.toHaveProperty('total');
  });
  it('report cumulatif connu : le report séparé comprend ce qui est déjà reporté, jamais ajouté au reste propre',()=>{
    const r=calc(faitsJeuDeDepart(),b(),{...options,aujourdhui:'2027-02-20'}),a=obtenir(r);
    expect(a.periode.debut).toBe('2027-03-01');
    expect(a.resteLibrePrevisionnelPropre).toBe(32232);
    expect(a.reportSepare).toEqual({etat:'a-confirmer',montant:64464});
  });
  it('un déficit connu est montré signé à part, non effacé ou requalifié en argent disponible',()=>{
    const a=obtenir(calc(ajouter(faitsJeuDeDepart(),'2027-01-15',40000)));
    expect(a.reportSepare).toEqual({etat:'a-confirmer',montant:-7768});
    expect(a.resteLibrePrevisionnelPropre).toBe(32232);
  });
  it('un montant manquant dans la prochaine période ne donne jamais un reste propre numérique',()=>{
    const a=obtenir(calc(ajouter(faitsJeuDeDepart(),'2027-02-15',null)));
    expect(a).toMatchObject({resteLibrePrevisionnelPropre:null,fiabilite:'insuffisant',fluxIncomplets:true,manques:[{ligneId:'autre@2027-02-15',motif:'montant-inconnu'}]});
    expect(a.reportSepare).toEqual({etat:'a-confirmer',montant:32232});
  });
  it('un montant estimé est signalé, sans supprimer une projection autrement connue',()=>{
    const a=obtenir(calc(ajouter(faitsJeuDeDepart(),'2027-02-15',6000,true)));
    expect(a).toMatchObject({resteLibrePrevisionnelPropre:26232,fiabilite:'estime',estimes:['autre@2027-02-15']});
  });
  it('un report précédent inconnu ne devient pas un report connu à partir du seul reste propre courant',()=>{
    const r=calc(ajouter(faitsJeuDeDepart(),'2027-01-15',null),b(),{...options,aujourdhui:'2027-02-20'}),a=obtenir(r);
    expect(r.periodes[1]?.resteLibre).toBe(32232);
    expect(a.reportSepare).toEqual({etat:'inconnu',montant:null});
    expect(a.resteLibrePrevisionnelPropre).toBe(32232);
  });
  it('S-208 : la charge provisionnée et le dépassement apparaissent une fois, pas une seconde charge',()=>{
    const ff=ajouter(faitsJeuDeDepart(),'2027-02-15',60000),bb=b();
    bb.budgets.push(budget('p',10000,[]));bb.liensProvisions=[{id:'p',echeanceCle:'autre@2027-02-15',mode:'provisionnee',budgetId:'p'}];
    const a=obtenir(calc(ff,bb));
    expect(a.fluxConnus).toMatchObject({chargesHorsProvisions:206768,budgetsEtProvisions:101000,autresSurResteLibre:40000});
    expect(a.resteLibrePrevisionnelPropre).toBe(-17768);
    expect(a.reportSepare).toEqual({etat:'a-confirmer',montant:22232});
  });
  it('paie à paie : les bornes prévisionnelles et flux déclarés restent des prévisions, sans inventer une paie',()=>{
    const ff=avecRecus({...faitsJeuDeDepart(),debutSuivi:'2027-01-28',reglagesPeriode:[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'salaire'}]},[
      recu('salaire','2027-01-28','2027-01-28',350000),recu('salaire','2027-02-28','2027-02-27',350000),
    ]);
    const bb={budgets:budgetsJeuDeDepart('2027-01-28')};
    const r=calculerBilansAvecFiabilite(ff,bb,{}, {jusquau:'2027-05-31',aujourdhui:'2027-03-10',avecPrevisions:true});
    const a=obtenir(r);
    expect(a.periode).toMatchObject({previsionnelle:true,debut:'2027-03-29'});
    expect(r.periodes.find(x=>x.periode.debut===a.periode.debut)?.report.total).toBeNull();
    expect(a.fluxConnus.revenus).toBe(350000);
    expect(a.etat).toBe('apercu-non-confirme');
  });
  it('un reste courant dont le calcul contient une estimation ne devient pas un report connu',()=>{
    const a=obtenir(calc(ajouter(faitsJeuDeDepart(),'2027-01-15',6000,true)));
    expect(a.reportSepare).toEqual({etat:'inconnu',montant:null});
    expect(a.resteLibrePrevisionnelPropre).toBe(32232);
  });
  it('un report porteur d’une estimation ancienne n’est pas un report connu, même si le mois courant est exact',()=>{
    const r=calc(ajouter(faitsJeuDeDepart(),'2027-01-15',6000,true),b(),{...options,aujourdhui:'2027-02-20'});
    const a=obtenir(r);
    expect(a.reportSepare).toEqual({etat:'inconnu',montant:null});
    expect(a.resteLibrePrevisionnelPropre).toBe(32232);
  });
  it('une déclaration explicite à la date du calcul peut renseigner le report d’une période partielle, pas une déclaration future',()=>{
    const ff=ajouter(faitsJeuDeDepart(),'2027-01-15',null);
    const d=declaration('d','2027-01-01',10000,null,{faiteLe:'2027-01-20T08:00:00Z'});
    const r=calculerBilansAvecFiabilite(ff,b(),{declarations:[d]},options);
    expect(r.periodes[0]?.resteLibre).toBeNull();
    expect(obtenir(r).reportSepare).toEqual({etat:'a-confirmer',montant:10000});
    const futur=calculerBilansAvecFiabilite(ff,b(),{declarations:[{...d,faiteLe:'2027-01-21T08:00:00Z'}]},options);
    expect(obtenir(futur).reportSepare).toEqual({etat:'inconnu',montant:null});
  });
  it('une déclaration réelle qui remplace l’estimation ancienne permet de connaître le report séparé',()=>{
    const ff=ajouter(faitsJeuDeDepart(),'2027-01-15',6000,true);
    const r=calculerBilansAvecFiabilite(ff,b(),{declarations:[declaration('d','2027-01-01',26232,0,{faiteLe:'2027-01-31T10:00:00Z'})]}, {...options,aujourdhui:'2027-02-20'});
    const a=obtenir(r);
    expect(a.reportSepare).toEqual({etat:'a-confirmer',montant:58464});
    expect(a.resteLibrePrevisionnelPropre).toBe(32232);
  });
  it('un solde propre connu de zéro n’est pas assimilé à un manque',()=>{
    const a=obtenir(calc(ajouter(faitsJeuDeDepart(),'2027-02-15',32232)));
    expect(a.resteLibrePrevisionnelPropre).toBe(0);
    expect(a.fluxIncomplets).toBe(false);
  });
  it('une incohérence sur la période suivante laisse les causes visibles et ne produit pas de chiffre unique',()=>{
    const bb=b();bb.budgets.push(budget('p',10000,[]));
    const ff=ajouter(faitsJeuDeDepart(),'2027-02-15',60000);
    bb.liensProvisions=[{id:'p',echeanceCle:'autre@2027-02-15',mode:'provisionnee',budgetId:'p'},{id:'q',echeanceCle:'autre@2027-02-15',mode:'non-provisionnee'}];
    const a=obtenir(calc(ff,bb));
    expect(a).toMatchObject({resteLibrePrevisionnelPropre:null,fiabilite:'insuffisant',fluxIncomplets:true});
    expect(a.incoherences.some(k=>k.code==='K7')).toBe(true);
    expect(a.reportSepare).toEqual({etat:'inconnu',montant:null});
  });
  it('un résultat calculé avant le début du suivi ou un calendrier discontinu ne produit pas d’aperçu',()=>{
    const r=calc();
    const modifie=structuredClone(r);modifie.periodes[1]!.periode.debut='2027-02-02';
    expect(construireApercuPeriodeSuivante(modifie)).toEqual({etat:'indisponible',raison:'calendrier-non-contigu'});
    const s=calculerBilansAvecFiabilite({...faitsJeuDeDepart(),debutSuivi:'2027-01-25'}, {budgets:budgetsJeuDeDepart()}, {},options);
    expect(construireApercuPeriodeSuivante(s)).toEqual({etat:'indisponible',raison:'periode-courante-non-calculee'});
  });
  it('hors horizon ou sans date de calcul, ne fabrique pas une prochaine période',()=>{
    const r=calculerBilansAvecFiabilite(faitsJeuDeDepart(),b(),{}, {jusquau:'2027-01-31',aujourdhui:'2027-01-20'});
    expect(construireApercuPeriodeSuivante(r)).toEqual({etat:'indisponible',raison:'periode-suivante-non-calculee'});
    const s=calculerBilansAvecFiabilite(faitsJeuDeDepart(),b(),{}, {jusquau:'2027-03-31'});
    expect(construireApercuPeriodeSuivante(s)).toEqual({etat:'indisponible',raison:'date-calcul-inconnue'});
  });
});
