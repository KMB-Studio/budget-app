import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, DeclarationReste, Deplacement, ExtremiteDeplacement } from '../../../src/engine/index';
import { deplacement, RESTE_LIBRE } from './aides-deplacements';
import { declaration, FIN, jeuDeDepart, MOIS } from './aides-report';

const A: ExtremiteDeplacement = {genre:'epargne',compteId:'A'};
const B: ExtremiteDeplacement = {genre:'epargne',compteId:'B'};
const compte=(id:string):CompteEpargne=>({id,libelle:id,mode:'virements',
  soldes:[{id:'s-'+id,date:MOIS(1),montant:0,rang:1}],reserves:[]});
const fev={...declaration('fev',MOIS(2),60000,-4464,{faiteLe:'2027-03-20T10:00:00Z'}),rang:1};
const jan={...declaration('jan',MOIS(1),34464,2232,{faiteLe:'2027-03-25T10:00:00Z'}),rang:2};
const calcul=(declarations:DeclarationReste[],deplacements:Deplacement[],mois=3)=>{
  const {f,b}=jeuDeDepart({deplacements,deplacementsDistincts:deplacements.map(d=>d.id)});
  return calculerBilansAvecEpargne(f,b,{declarations},{comptes:[compte('A'),compte('B')]},
    {jusquau:FIN(mois),aujourdhui:FIN(mois)});
};
const origine=(mois:number,montant:number,statut:'sur'|'non-confirme'='sur')=>({periodeDebut:MOIS(mois),montant,statut});
const mvt=(r:ReturnType<typeof calcul>,id:string)=>r.periodes.flatMap(p=>p.budgets.deplacements.liste).find(d=>d.id===id);
const verifierEcart=(r:ReturnType<typeof calcul>)=>{
  const p=r.periodes[1]!.report;
  expect(p.ecart).toEqual({periodeDebut:MOIS(2),confirme:60000,soutenu:62232,ecart:-2232,sens:'faits-plus-haut'});
  expect(p.principal).toBe(60000);
  expect(p.aVerifier).toBe(2232);
  expect(p.total).toBe(62232);
  expect(p.ajustements.map(a=>a.montant)).toEqual([-4464]);
};

describe('F-6/R-C9 : l’ajustement positif futur et à vérifier ne finance jamais un mouvement',()=>{
  it('conserve janvier avant les deux déclarations ; le surplus de 22,32 € reste à vérifier',()=>{
    const r=calcul([fev,jan],[deplacement('avant','2027-03-10',30000,RESTE_LIBRE,A)]);
    verifierEcart(r);
    expect(mvt(r,'avant')?.origines).toEqual([origine(1,30000)]);
    expect(r.periodes[2]!.report.total).toBe(64464);
    expect(r.periodes[2]!.report.aVerifier).toBe(2232);
  });
  it('avant, entre et après les déclarations, ne consomme jamais le surplus non confirmé',()=>{
    const r=calcul([fev,jan],[
      deplacement('avant','2027-03-10',30000,RESTE_LIBRE,A),
      deplacement('entre','2027-03-22',20000,RESTE_LIBRE,B),
      deplacement('apres','2027-03-29',12000,RESTE_LIBRE,A),
    ]);
    verifierEcart(r);
    expect(mvt(r,'avant')?.origines).toEqual([origine(1,30000)]);
    expect(mvt(r,'entre')?.origines).toEqual([origine(2,20000)]);
    // 600 − 300 − 200 = 100. Les 22,32 € à vérifier ne s'y ajoutent pas.
    expect(mvt(r,'apres')?.origines).toEqual([origine(2,10000),origine(3,2000)]);
    expect(r.periodes[2]!.report.total).toBe(32464);
    expect(r.periodes[2]!.report.aVerifier).toBe(2232);
    expect(r.situationEpargne?.comptes.map(c=>c.solde)).toEqual([42000,20000]);
  });
  it('la part à vérifier traverse la frontière d’avril sans entrer dans le stock du mouvement',()=>{
    const r=calcul([fev,{...jan,faiteLe:'2027-04-15T10:00:00Z'}],[
      deplacement('avant','2027-03-10',30000,RESTE_LIBRE,A),
      deplacement('entre','2027-03-22',20000,RESTE_LIBRE,B),
      deplacement('apres','2027-04-20',44000,RESTE_LIBRE,A),
    ],4);
    verifierEcart(r);
    expect(mvt(r,'avant')?.origines).toEqual([origine(1,30000)]);
    expect(mvt(r,'entre')?.origines).toEqual([origine(2,20000)]);
    expect(mvt(r,'apres')?.origines).toEqual([origine(2,10000),origine(3,32232,'non-confirme'),origine(4,1768)]);
    expect(r.periodes[2]!.report.total).toBe(44464);
    expect(r.periodes[3]!.report.total).toBe(32696);
    expect(r.periodes[3]!.report.aVerifier).toBe(2232);
  });
  it('la déclaration du parent à la frontière reste plafonnée à 600 €, même après l’ajustement positif',()=>{
    const r=calcul([{...fev,faiteLe:'2027-02-28T10:00:00Z'},jan],[
      deplacement('entre','2027-03-10',60000,RESTE_LIBRE,A),
      deplacement('apres','2027-03-29',1000,RESTE_LIBRE,B),
    ]);
    verifierEcart(r);
    expect(mvt(r,'entre')?.origines).toEqual([origine(2,60000)]);
    expect(mvt(r,'apres')?.origines).toEqual([origine(3,1000)]);
    expect(r.periodes[2]!.report.total).toBe(33464);
    expect(r.periodes[2]!.report.aVerifier).toBe(2232);
  });
});

it('1 000 chaînes à excédent positif exactement isolable, oracle arithmétique indépendant',()=>{
  let etat=181227;
  const entier=(min:number,max:number)=>{etat=(Math.imul(etat,1664525)+1013904223)>>>0;return min+etat%(max-min+1);};
  for(let n=0;n<1000;n++){
    const hausse=entier(100,5000),baisse=entier(100,5000);
    const avant=entier(1000,31000);
    // Le parent est confirmé avant la hausse : sa part libre est bornée
    // par le montant réellement confirmé. Le surplus ne devient pas libre.
    const bloc20=64464-avant-baisse;
    const entre=entier(1000,bloc20-1);
    const bloc=bloc20-entre;
    const apres=entier(1000,Math.min(bloc+32232,40000));
    const duBloc=Math.min(bloc,apres);
    const d2={...fev,montant:64464-baisse,ajustement:-baisse};
    const d1={...jan,montant:32232+hausse,ajustement:hausse};
    const r=calcul([d2,d1],[
      deplacement('av','2027-03-10',avant,RESTE_LIBRE,A),
      deplacement('en','2027-03-22',entre,RESTE_LIBRE,B),
      deplacement('ap','2027-03-29',apres,RESTE_LIBRE,A),
    ]);
    const contexte=`chaîne ${n} : ${hausse}, ${baisse}, ${avant}, ${entre}, ${apres}`;
    expect(mvt(r,'av')?.origines,contexte).toEqual([origine(1,avant)]);
    expect(mvt(r,'en')?.origines,contexte).toEqual([origine(2,entre)]);
    expect(mvt(r,'ap')?.origines,contexte).toEqual([origine(2,duBloc),...(apres>duBloc?[origine(3,apres-duBloc)]:[])]);
    expect(r.periodes[1]!.report.principal,contexte).toBe(64464-baisse);
    expect(r.periodes[1]!.report.aVerifier,contexte).toBe(hausse);
    expect(r.periodes[1]!.report.total,contexte).toBe(64464-baisse+hausse);
    expect(r.periodes[2]!.report.aVerifier,contexte).toBe(hausse);
    expect(r.periodes[2]!.report.total,contexte).toBe(96696-baisse+hausse-avant-entre-apres);
    expect(r.situationEpargne?.comptes.map(c=>c.solde),contexte).toEqual([avant+apres,entre]);
  }
},60000);
