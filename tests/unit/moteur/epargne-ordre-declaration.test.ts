import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, Deplacement, ExtremiteDeplacement } from '../../../src/engine/index';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { declaration, FIN, jeuDeDepart, MOIS } from './aides-report';

// Les 322,32 € propres de janvier et de février n'ont pas la même origine.
// La déclaration de février regroupe 644,64 €, mais ne confirme pas janvier
// déjà sorti. Le jour civil seul ne donne pas l'ordre réel : choix prudent
// de Sylvain, 19/12. Calcul attendu indépendamment du moteur.
const A: ExtremiteDeplacement = {genre:'epargne',compteId:'A'};
const compte: CompteEpargne = {id:'A',libelle:'A',mode:'virements',soldes:[{id:'s',date:MOIS(1),montant:0,rang:1}],reserves:[]};
const part = (mois:number,montant:number,statut:'sur'|'non-confirme') => ({periodeDebut:MOIS(mois),montant,statut});
function calcul(jourDeclaration:string, mouvements:Deplacement[], mois=3, annulee=false) {
  const {f,b}=jeuDeDepart({deplacements:mouvements,deplacementsDistincts:mouvements.map(m=>m.id)});
  return calculerBilansAvecEpargne(f,b,{declarations:[declaration('d2',MOIS(2),64464,0,{faiteLe:jourDeclaration+'T23:59:00Z',annulee})]},
    {comptes:[compte]},{jusquau:FIN(mois),aujourdhui:FIN(mois)});
}
const mouvement=(r:ReturnType<typeof calcul>,id:string)=>r.periodes.flatMap(p=>p.budgets.deplacements.liste).find(d=>d.id===id);
const alertes=(r:ReturnType<typeof calcul>)=>r.situationEpargne?.avertissements.filter(a=>String(a.code)==='ordre-declaration-mouvement');
const vers=(id:string,date:string,montant=30000)=>deplacement(id,date,montant,RESTE_LIBRE,A);
describe('R-C9 : déclaration et déplacement de même date civile',()=>{
  it.each(['2027-03-20','2027-03-01'])('conserve janvier non confirmé le %s (dont frontière)',date=>{
    const r=calcul(date,[vers('v',date)]);
    expect(r.periodes[2]?.report.total).toBe(66696);
    expect(mouvement(r,'v')?.origines).toEqual([part(1,30000,'non-confirme')]);
    expect(mouvement(r,'v')?.dontNonConfirme).toBe(30000);
    expect(r.periodes[2]?.budgets.deplacements.epargneNonConfirmee).toBe(30000);
  });
  it('signale explicitement l’ordre inconnu, sans montant imputé ni alerte pour le lendemain',()=>{
    const r=calcul('2027-03-20',[vers('v','2027-03-20'),vers('v2','2027-03-21',10000)]);
    expect(alertes(r)).toEqual([{code:'ordre-declaration-mouvement',mouvementId:'v',date:'2027-03-20'}]);
  });
  it('le lendemain conserve le bloc restant confirmé sans compter deux fois les 300 €',()=>{
    const r=calcul('2027-03-20',[vers('v','2027-03-20'),vers('v2','2027-03-21',10000)]);
    expect(mouvement(r,'v')?.origines).toEqual([part(1,30000,'non-confirme')]);
    expect(mouvement(r,'v2')?.origines).toEqual([part(2,10000,'sur')]);
    expect(r.periodes[2]?.report.total).toBe(56696);
  });
  it('le retour d’épargne vers un budget ne blanchit pas la part non confirmée',()=>{
    const r=calcul('2027-03-20',[vers('v','2027-03-20'),deplacement('r','2027-04-04',30000,A,bud('courses'))],4);
    expect(mouvement(r,'r')?.origines).toEqual([part(1,30000,'non-confirme')]);
    expect(r.periodes[3]?.budgets.lignes.find(l=>l.budgetId==='courses')?.deplacementsEntrantsNonConfirmes).toBe(30000);
    expect(r.periodes[3]?.report.total).toBe(98928);
  });
  it('une déclaration la veille est utilisable ; une le lendemain ne réattribue pas',()=>{
    const d='2027-03-20';
    const avant=calcul('2027-03-19',[vers('v',d)]),apres=calcul('2027-03-21',[vers('v',d)]);
    expect(mouvement(avant,'v')?.origines).toEqual([part(2,30000,'sur')]);
    expect(mouvement(apres,'v')?.origines).toEqual([part(1,30000,'non-confirme')]);
    expect(alertes(avant)).toEqual([]);expect(alertes(apres)).toEqual([]);
    expect(avant.periodes[2]?.report.total).toBe(66696);expect(apres.periodes[2]?.report.total).toBe(66696);
  });
  it('une déclaration annulée ne crée aucune ambiguïté',()=>{
    const r=calcul('2027-03-20',[vers('v','2027-03-20')],3,true);
    expect(mouvement(r,'v')?.origines).toEqual([part(1,30000,'non-confirme')]);
    expect(alertes(r)).toEqual([]);
  });
  it('la totalité de la journée reste prudente, et le versement suivant est sûr',()=>{
    const r=calcul('2027-03-20',[vers('a','2027-03-20',10000),vers('b','2027-03-20',20000),vers('c','2027-03-21',10000)]);
    expect(mouvement(r,'a')?.origines).toEqual([part(1,10000,'non-confirme')]);
    expect(mouvement(r,'b')?.origines).toEqual([part(1,20000,'non-confirme')]);
    expect(mouvement(r,'c')?.origines).toEqual([part(2,10000,'sur')]);
    expect(r.periodes[2]?.report.total).toBe(56696);
  });
});
