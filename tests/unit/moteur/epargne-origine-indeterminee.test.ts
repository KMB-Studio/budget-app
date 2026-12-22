import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, Deplacement, ExtremiteDeplacement } from '../../../src/engine/index';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { declaration, FIN, jeuDeDepart, MOIS } from './aides-report';

const A: ExtremiteDeplacement = {genre:'epargne',compteId:'A'};
const compte: CompteEpargne = {id:'A',libelle:'A',mode:'virements',soldes:[{id:'s',date:MOIS(1),montant:0,rang:1}],reserves:[]};
const JOUR='2027-03-20';
const vers=(id:string,date:string,montant=30000)=>deplacement(id,date,montant,RESTE_LIBRE,A);
function calcul(mouvements:Deplacement[], mois=3, montant=60000, ajustement:number|null=0, jour=JOUR) {
  const {f,b}=jeuDeDepart({deplacements:mouvements,deplacementsDistincts:mouvements.map(m=>m.id)});
  return calculerBilansAvecEpargne(f,b,{declarations:[declaration('d2',MOIS(2),montant,ajustement,{faiteLe:jour+'T23:59:00Z'})]},
    {comptes:[compte]},{jusquau:FIN(mois),aujourdhui:FIN(mois)});
}
const mouvement=(r:ReturnType<typeof calcul>,id:string)=>r.periodes.flatMap(p=>p.budgets.deplacements.liste).find(d=>d.id===id);
const inconnue=(montant:number)=>({periodeDebut:MOIS(2),montant,statut:'non-confirme',origineIndeterminee:true});
describe('R-C9/F-6 : bloc déclaré non réconciliable, origine non démontrée',()=>{
  it.each([JOUR,'2027-03-01'])('protège 44,64 € à vérifier, conserve le total et signale les 300 € indéterminés (%s)',jour=>{
    const r=calcul([vers('v',jour)],3,60000,0,jour),p=r.periodes[2]!;
    expect(p.report.total).toBe(66696);
    expect(p.report.entrant.filter(x=>x.statut==='a-verifier')).toEqual([{origine:MOIS(2),montant:4464,statut:'a-verifier'}]);
    expect(mouvement(r,'v')?.origines).toEqual([inconnue(30000)]);
    expect(mouvement(r,'v')?.dontNonConfirme).toBe(30000);
    expect(p.budgets.deplacements.epargneNonConfirmee).toBe(30000);
    expect(r.situationEpargne?.avertissements).toContainEqual({code:'origine-indeterminee',mouvementId:'v',date:jour,montant:30000});
  });
  it('ne requalifie pas la somme déjà déplacée le lendemain ni au retour budget',()=>{
    const r=calcul([vers('v',JOUR),vers('v2','2027-03-21',10000),deplacement('r','2027-04-04',30000,A,bud('courses'))],4);
    expect(mouvement(r,'v')?.origines).toEqual([inconnue(30000)]);
    expect(mouvement(r,'v2')?.origines).toEqual([{periodeDebut:MOIS(2),montant:10000,statut:'sur'}]);
    expect(mouvement(r,'r')?.origines).toEqual([inconnue(30000)]);
    expect(r.periodes[3]?.budgets.lignes.find(l=>l.budgetId==='courses')?.deplacementsEntrantsNonConfirmes).toBe(30000);
    expect(r.periodes[2]?.report.total).toBe(56696);
    expect(r.periodes[3]?.report.total).toBe(88928);
  });
  it('conserve l’incertitude après retour au reste libre, franchissement et nouveau versement',()=>{
    const r=calcul([vers('v',JOUR),deplacement('r','2027-04-04',30000,A,RESTE_LIBRE),vers('v2','2027-05-04')],5);
    expect(mouvement(r,'r')?.origines).toEqual([inconnue(30000)]);
    expect(r.periodes[4]?.report.entrant).toContainEqual({origine:MOIS(2),montant:30000,statut:'non-confirme',origineIndeterminee:true});
    expect(mouvement(r,'v2')?.origines).toEqual([inconnue(30000)]);
    expect(r.periodes[4]?.report.total).toBe(131160);
  });
  it('la déclaration à zéro ne prouve pas une origine de mars',()=>{
    const r=calcul([vers('v',JOUR)],3,0,-64464);
    expect(r.periodes[2]?.report.total).toBe(2232);
    expect(mouvement(r,'v')?.origines).toEqual([inconnue(30000)]);
    expect(r.periodes[2]?.budgets.deplacements.epargneNonConfirmee).toBe(30000);
  });
  it('après déclaration avec écart, seul le principal confirmé encore présent peut être sûr',()=>{
    const r=calcul([vers('v','2027-03-21')]);
    expect(mouvement(r,'v')?.origines).toEqual([{periodeDebut:MOIS(2),montant:30000,statut:'sur'}]);
    expect(r.periodes[2]?.report.total).toBe(66696);
  });
});
