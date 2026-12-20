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

describe('R-C9/F-6 : même repli non démontré AVANT la déclaration',()=>{
  it('un mouvement la veille conserve les 44,64 € à vérifier et ne devine pas février',()=>{
    const r=calcul([vers('v','2027-03-19')]);
    expect(r.periodes[2]?.report.total).toBe(66696);
    expect(r.periodes[2]?.report.aVerifier).toBe(4464);
    expect(mouvement(r,'v')?.origines).toEqual([inconnue(30000)]);
    expect(r.situationEpargne?.avertissements).toContainEqual({code:'origine-indeterminee',mouvementId:'v',date:'2027-03-19',montant:30000});
  });
  it('un bloc nul ne permet pas de déduire une origine courante avant sa date',()=>{
    const r=calcul([vers('v','2027-03-19')],3,0,-64464);
    expect(r.periodes[2]?.report.total).toBe(2232);
    expect(mouvement(r,'v')?.origines).toEqual([inconnue(30000)]);
    expect(r.periodes[2]?.budgets.deplacements.epargneNonConfirmee).toBe(30000);
  });
  it('le bloc encore présent est utilisable après la date, sans confirmer la somme sortie',()=>{
    const r=calcul([vers('v','2027-03-19'),vers('v2','2027-03-21',10000),deplacement('r','2027-04-04',30000,A,bud('courses'))],4);
    expect(mouvement(r,'v')?.origines).toEqual([inconnue(30000)]);
    expect(mouvement(r,'v2')?.origines).toEqual([{periodeDebut:MOIS(2),montant:10000,statut:'sur'}]);
    expect(mouvement(r,'r')?.origines).toEqual([inconnue(30000)]);
    expect(r.periodes[3]?.report.total).toBe(88928);
  });
});
