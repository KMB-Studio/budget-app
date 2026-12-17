import { describe,expect,it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { ExtremiteDeplacement } from '../../../src/engine/index';
import { bud,deplacement,RESTE_LIBRE } from './aides-deplacements';
import { declaration,FIN,jeuDeDepart,MOIS } from './aides-report';

const A:ExtremiteDeplacement={genre:'epargne',compteId:'A'};
const j=jeuDeDepart({deplacements:[
  deplacement('v','2027-03-10',30000,RESTE_LIBRE,A),
  deplacement('r','2027-03-12',30000,A,bud('courses')),
]});
const options={jusquau:FIN(3),aujourdhui:FIN(3)};
const calcul=(declarations:Parameters<typeof calculerBilansAvecEpargne>[2]['declarations']=[])=>calculerBilansAvecEpargne(j.f,j.b,{declarations},{},options);
const mouvements=(r:ReturnType<typeof calcul>)=>r.periodes[2]?.budgets.deplacements.liste.map(d=>({id:d.id,origines:d.origines}));
const attendus=(statut:'sur'|'non-confirme')=>['v','r'].map(id=>({id,origines:[{periodeDebut:MOIS(1),montant:30000,statut}]}));
describe('R-C9 : confirmation tardive d’une période intermédiaire comportant plusieurs origines',()=>{
  it('ne confirme ni ne réattribue l’origine janvier déjà déplacée lorsque seule la période février est déclarée après les virements',()=>{
    expect(mouvements(calcul())).toEqual(attendus('non-confirme'));
    const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-03-31T10:00:00Z'});
    const r=calcul([d2]);
    expect(mouvements(r)).toEqual(attendus('non-confirme'));
    expect(r.periodes[2]?.report.total).toBe(66696);
  });
  it('annuler la déclaration tardive restitue strictement les résultats antérieurs',()=>{
    const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-03-31T10:00:00Z',annulee:true});
    const r=calcul([d2]),avant=calcul();
    expect(mouvements(r)).toEqual(mouvements(avant));
    expect(r.periodes[2]?.report.total).toBe(avant.periodes[2]?.report.total);
  });
});
