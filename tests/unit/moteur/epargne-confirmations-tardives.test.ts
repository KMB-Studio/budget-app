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

it('une déclaration de février connue avant les mouvements confirme le bloc encore dans le reste libre',()=>{
  const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-03-01T10:00:00Z'});
  const r=calcul([d2]);
  expect(mouvements(r)).toEqual(['v','r'].map(id=>({id,origines:[{periodeDebut:MOIS(2),montant:30000,statut:'sur'}]})));
  expect(r.periodes[2]?.report.total).toBe(66696);
});
it('si la déclaration a lieu entre deux versements, seuls les morceaux encore au reste libre entrent dans le bloc confirmé',()=>{
  const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-03-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-03-20',10000,RESTE_LIBRE,B),
    deplacement('r1','2027-04-10',30000,A,bud('courses')),
    deplacement('r2','2027-04-11',10000,B,bud('courses')),
  ]});
  const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-03-15T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  const m=r.periodes.flatMap(p=>p.budgets.deplacements.liste);
  for(const id of ['v1','r1'])expect(m.find(x=>x.id===id)?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  for(const id of ['v2','r2'])expect(m.find(x=>x.id===id)?.origines).toEqual([{periodeDebut:MOIS(2),montant:10000,statut:'sur'}]);
  expect(r.periodes[3]?.report.total).toBe(88928);
});
it('les morceaux encore au reste libre traversent une période avant la déclaration et ne sont pas redistribués par avance',()=>{
  const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-03-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-04-10',20000,RESTE_LIBRE,B),
  ],deplacementsDistincts:['v1','v2']});
  const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-04-15T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  const m=r.periodes.flatMap(p=>p.budgets.deplacements.liste);
  expect(m.find(x=>x.id==='v1')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(m.find(x=>x.id==='v2')?.origines).toEqual([
    {periodeDebut:MOIS(1),montant:2232,statut:'non-confirme'},
    {periodeDebut:MOIS(2),montant:17768,statut:'sur'},
  ]);
  expect(r.periodes[3]?.report.total).toBe(78928);
});

it('une déclaration tardive ajustée de février ne confirme pas rétroactivement les 300 € de janvier déjà déplacés',()=>{
  const d2=declaration('d2',MOIS(2),60000,-4464,{faiteLe:'2027-03-31T10:00:00Z'});
  const r=calcul([d2]);
  expect(mouvements(r)).toEqual(attendus('non-confirme'));
  // Le montant de la correction reste figé : 3 × 322,32 − 300 − 44,64.
  expect(r.periodes[2]?.report.total).toBe(62232);
});

it('l’ajustement négatif tardif réduit le bloc encore libre, sans réattribuer le premier versement',()=>{
  const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-03-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-03-20',32000,RESTE_LIBRE,B),
  ],deplacementsDistincts:['v1','v2']});
  const d2=declaration('d2',MOIS(2),60000,-4464,{faiteLe:'2027-03-15T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2]}, {},options);
  const m=r.periodes[2]?.budgets.deplacements.liste;
  expect(m?.find(x=>x.id==='v1')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(m?.find(x=>x.id==='v2')?.origines).toEqual([
    {periodeDebut:MOIS(2),montant:30000,statut:'sur'},
    {periodeDebut:MOIS(3),montant:2000,statut:'sur'},
  ]);
  expect(r.periodes[2]?.report.total).toBe(30232);
});

it('l’ajustement positif tardif n’est pas utilisé pour les mouvements antérieurs à sa déclaration',()=>{
  const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-03-10',65000,RESTE_LIBRE,A),
    deplacement('v2','2027-03-20',5000,RESTE_LIBRE,B),
  ],deplacementsDistincts:['v1','v2']});
  const d2=declaration('d2',MOIS(2),70000,5536,{faiteLe:'2027-03-15T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2]}, {},options);
  const m=r.periodes[2]?.budgets.deplacements.liste;
  expect(m?.find(x=>x.id==='v1')?.origines).toEqual([
    {periodeDebut:MOIS(1),montant:32232,statut:'non-confirme'},
    {periodeDebut:MOIS(2),montant:32232,statut:'sur'},
    {periodeDebut:MOIS(3),montant:536,statut:'sur'},
  ]);
  expect(m?.find(x=>x.id==='v2')?.origines).toEqual([{periodeDebut:MOIS(2),montant:5000,statut:'sur'}]);
  expect(r.periodes[2]?.report.total).toBe(32232);
});

it('un ajustement négatif tardif traverse la frontière d’une période sans changer l’origine historique',()=>{
  const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-03-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-04-10',20000,RESTE_LIBRE,B),
  ],deplacementsDistincts:['v1','v2']});
  const d2=declaration('d2',MOIS(2),60000,-4464,{faiteLe:'2027-04-15T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  const m=r.periodes.flatMap(p=>p.budgets.deplacements.liste);
  expect(m.find(x=>x.id==='v1')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(m.find(x=>x.id==='v2')?.origines).toEqual([
    {periodeDebut:MOIS(1),montant:2232,statut:'non-confirme'},
    {periodeDebut:MOIS(2),montant:17768,statut:'sur'},
  ]);
  expect(r.periodes[3]?.report.total).toBe(74464);
});

it('deux déclarations tardives successives ne réattribuent pas un versement effectué avant elles',()=>{
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v','2027-04-10',30000,RESTE_LIBRE,A),
  ]});
  const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-04-15T10:00:00Z'});
  const d3=declaration('d3',MOIS(3),96696,0,{faiteLe:'2027-04-20T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2,d3]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  expect(r.periodes[3]?.budgets.deplacements.liste.find(x=>x.id==='v')?.origines).toEqual([
    {periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'},
  ]);
  expect(r.periodes[3]?.report.total).toBe(98928);
});

it('deux blocs imbriqués s’actualisent à leurs dates respectives, avant, entre et après les déclarations',()=>{
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-04-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-04-17',20000,RESTE_LIBRE,A),
    deplacement('v3','2027-04-25',10000,RESTE_LIBRE,A),
  ],deplacementsDistincts:['v1','v2','v3']});
  const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-04-15T10:00:00Z'});
  const d3=declaration('d3',MOIS(3),96696,0,{faiteLe:'2027-04-20T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2,d3]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  const m=r.periodes[3]?.budgets.deplacements.liste;
  expect(m?.find(x=>x.id==='v1')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(m?.find(x=>x.id==='v2')?.origines).toEqual([{periodeDebut:MOIS(3),montant:20000,statut:'sur'}]);
  expect(m?.find(x=>x.id==='v3')?.origines).toEqual([{periodeDebut:MOIS(3),montant:10000,statut:'sur'}]);
  expect(r.periodes[3]?.report.total).toBe(68928);
});

it('une déclaration imbriquée échue sans mouvement ce jour s’applique à la frontière suivante',()=>{
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-04-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-05-10',20000,RESTE_LIBRE,A),
    deplacement('v3','2027-05-25',40000,RESTE_LIBRE,A),
  ],deplacementsDistincts:['v1','v2','v3']});
  const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-04-15T10:00:00Z'});
  const d3=declaration('d3',MOIS(3),96696,0,{faiteLe:'2027-05-20T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2,d3]}, {},{jusquau:FIN(5),aujourdhui:FIN(5)});
  const m=r.periodes.flatMap(p=>p.budgets.deplacements.liste);
  expect(m.find(x=>x.id==='v1')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(m.find(x=>x.id==='v2')?.origines).toEqual([{periodeDebut:MOIS(3),montant:20000,statut:'sur'}]);
  expect(m.find(x=>x.id==='v3')?.origines).toEqual([
    {periodeDebut:MOIS(3),montant:7768,statut:'sur'},
    {periodeDebut:MOIS(4),montant:32232,statut:'non-confirme'},
  ]);
  expect(r.periodes[4]?.report.total).toBe(71160);
});

it('les ajustements signés de deux déclarations imbriquées restent distincts et ne sont utilisés qu’à leur date',()=>{
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-04-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-04-17',40000,RESTE_LIBRE,A),
    deplacement('v3','2027-04-25',10000,RESTE_LIBRE,A),
  ],deplacementsDistincts:['v1','v2','v3']});
  const d2=declaration('d2',MOIS(2),60000,-4464,{faiteLe:'2027-04-15T10:00:00Z'});
  const d3=declaration('d3',MOIS(3),100000,7768,{faiteLe:'2027-04-20T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2,d3]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  const m=r.periodes[3]?.budgets.deplacements.liste;
  expect(m?.find(x=>x.id==='v1')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(m?.find(x=>x.id==='v2')?.origines).toEqual([
    {periodeDebut:MOIS(2),montant:7768,statut:'sur'},
    {periodeDebut:MOIS(3),montant:32232,statut:'sur'},
  ]);
  expect(m?.find(x=>x.id==='v3')?.origines).toEqual([{periodeDebut:MOIS(3),montant:10000,statut:'sur'}]);
  expect(r.periodes[3]?.report.total).toBe(52232);
});

it('trois déclarations imbriquées ne changent pas le versement effectué avant leurs trois dates',()=>{
  const jeu=jeuDeDepart({deplacements:[deplacement('v','2027-05-10',30000,RESTE_LIBRE,A)]});
  const ds=[
    declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-05-12T10:00:00Z'}),
    declaration('d3',MOIS(3),96696,0,{faiteLe:'2027-05-15T10:00:00Z'}),
    declaration('d4',MOIS(4),128928,0,{faiteLe:'2027-05-20T10:00:00Z'}),
  ];
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:ds}, {},{jusquau:FIN(5),aujourdhui:FIN(5)});
  expect(r.periodes[4]?.budgets.deplacements.liste.find(x=>x.id==='v')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(r.periodes[4]?.report.total).toBe(131160);
});

it('deux déclarations exactes faites hors ordre ne réattribuent pas les mouvements antérieurs',()=>{
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-04-10',30000,RESTE_LIBRE,A),
    deplacement('v2','2027-04-17',20000,RESTE_LIBRE,A),
    deplacement('v3','2027-04-25',10000,RESTE_LIBRE,A),
  ],deplacementsDistincts:['v1','v2','v3']});
  const d2=declaration('d2',MOIS(2),64464,0,{faiteLe:'2027-04-20T10:00:00Z'});
  const d3=declaration('d3',MOIS(3),96696,0,{faiteLe:'2027-04-15T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2,d3]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  const m=r.periodes[3]?.budgets.deplacements.liste;
  expect(m?.find(x=>x.id==='v1')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  expect(m?.find(x=>x.id==='v2')?.origines).toEqual([{periodeDebut:MOIS(3),montant:20000,statut:'sur'}]);
  expect(m?.find(x=>x.id==='v3')?.origines).toEqual([{periodeDebut:MOIS(3),montant:10000,statut:'sur'}]);
  expect(r.periodes[3]?.report.total).toBe(68928);
});

it('un bloc public à zéro avant une déclaration négative garde les morceaux encore présents à cette date',()=>{
  const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
  const jeu=jeuDeDepart({deplacements:[
    deplacement('v1','2027-03-10',60000,RESTE_LIBRE,A),
    deplacement('v2','2027-04-10',2000,RESTE_LIBRE,B),
  ],deplacementsDistincts:['v1','v2']});
  const d2=declaration('d2',MOIS(2),60000,-4464,{faiteLe:'2027-04-15T10:00:00Z'});
  const r=calculerBilansAvecEpargne(jeu.f,jeu.b,{declarations:[d2]}, {},{jusquau:FIN(4),aujourdhui:FIN(4)});
  const m=r.periodes.flatMap(p=>p.budgets.deplacements.liste);
  expect(m.find(x=>x.id==='v1')?.origines).toEqual([
    {periodeDebut:MOIS(1),montant:32232,statut:'non-confirme'},
    {periodeDebut:MOIS(2),montant:27768,statut:'sur'},
  ]);
  expect(m.find(x=>x.id==='v2')?.origines).toEqual([{periodeDebut:MOIS(2),montant:2000,statut:'sur'}]);
  expect(r.periodes[3]?.report.total).toBe(62464);
});
