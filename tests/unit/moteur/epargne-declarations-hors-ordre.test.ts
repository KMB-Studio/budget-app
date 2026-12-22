import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, DeclarationReste, Deplacement, ExtremiteDeplacement } from '../../../src/engine/index';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { declaration, FIN, jeuDeDepart, MOIS } from './aides-report';

const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
const B: ExtremiteDeplacement = { genre: 'epargne', compteId: 'B' };
const compte = (id: string): CompteEpargne => ({
  id, libelle: id, mode: 'virements',
  soldes: [{ id: 's-' + id, date: MOIS(1), montant: 0, rang: 1 }],
  reserves: [],
});
const fevrier = { ...declaration('fevr-ecart', MOIS(2), 60000, -4464, { faiteLe: '2027-03-20T10:00:00Z' }), rang: 1 };
const janvier = { ...declaration('janv-tard', MOIS(1), 30000, -2232, { faiteLe: '2027-03-25T10:00:00Z' }), rang: 2 };
const parcours = [
  deplacement('v', '2027-03-10', 30000, RESTE_LIBRE, A),
  deplacement('i', '2027-03-12', 30000, A, B),
  deplacement('r', '2027-03-14', 30000, B, bud('courses')),
];
const calcul = (declarations: DeclarationReste[], deplacements: Deplacement[], mois=3) => {
  const { f,b } = jeuDeDepart({deplacements,deplacementsDistincts:deplacements.map(d=>d.id)});
  return calculerBilansAvecEpargne(f,b,{declarations},{comptes:[compte('A'),compte('B')]},
    {jusquau:FIN(mois),aujourdhui:FIN(mois)});
};
const origine = (mois: number, montant: number, statut: 'sur'|'non-confirme'='sur') => ({
  periodeDebut: MOIS(mois), montant, statut,
});
const mvt = (r:ReturnType<typeof calcul>,id:string) => r.periodes.flatMap(p=>p.budgets.deplacements.liste).find(d=>d.id===id);
const verifierEcart = (r:ReturnType<typeof calcul>) => {
  const reportFevrier = r.periodes[1]!.report;
  expect(reportFevrier.ajustements.map(a => a.montant)).toEqual([-4464]);
  expect(reportFevrier.total).toBe(57768);
  expect(reportFevrier.ecart).toEqual({ periodeDebut: MOIS(2), confirme: 60000, soutenu: 57768, ecart: 2232, sens: 'faits-plus-bas' });
};

describe('S-255/R-C9 : confirmation hors ordre avec ajustement négatif encore futur',()=>{
  it('rejoue le diagnostic rouge du 17 décembre : origine de janvier préservée dans les trois mouvements précédents',()=>{
    const r=calcul([fevrier,janvier],parcours);
    verifierEcart(r);
    expect(r.periodes[2]!.report.total).toBe(60000);
    for(const id of ['v','i','r'])expect(mvt(r,id)?.origines).toEqual([origine(1,30000)]);
    expect(r.situationEpargne?.comptes.map(c=>c.solde)).toEqual([0,0]);
  });
  it('applique −44,64 € le 20 mars et −22,32 € le 25 mars, jamais par avance',()=>{
    const r=calcul([fevrier,janvier],[
      ...parcours,
      deplacement('entre','2027-03-22',20000,RESTE_LIBRE,A),
      deplacement('apres','2027-03-29',10000,RESTE_LIBRE,B),
    ]);
    // 644,64 − 300 − 44,64 = 300 ; puis 300 − 200 − 22,32 = 77,68.
    verifierEcart(r);
    expect(mvt(r,'v')?.origines).toEqual([origine(1,30000)]);
    expect(mvt(r,'entre')?.origines).toEqual([origine(2,20000)]);
    expect(mvt(r,'apres')?.origines).toEqual([origine(2,7768),origine(3,2232)]);
    expect(r.periodes[2]!.report.total).toBe(30000);
    expect(r.situationEpargne?.comptes.map(c=>c.solde)).toEqual([20000,10000]);
  });
  it('conserve le reliquat de l’ajustement à sa date réelle même au changement de mois',()=>{
    const d1={...janvier,faiteLe:'2027-04-15T10:00:00Z'};
    const r=calcul([fevrier,d1],[
      ...parcours,
      deplacement('entre','2027-03-22',20000,RESTE_LIBRE,A),
      deplacement('apres','2027-04-20',41000,RESTE_LIBRE,B),
    ],4);
    verifierEcart(r);
    expect(mvt(r,'v')?.origines).toEqual([origine(1,30000)]);
    expect(mvt(r,'entre')?.origines).toEqual([origine(2,20000)]);
    // Le reste de mars est non confirmé et passe en premier ; le bloc de
    // février a encore 77,68 € après l'ajustement de janvier.
    expect(mvt(r,'apres')?.origines).toEqual([origine(2,7768),origine(3,32232,'non-confirme'),origine(4,1000)]);
    expect(r.periodes[2]!.report.total).toBe(40000);
    expect(r.periodes[3]!.report.total).toBe(31232);
  });
  it('respecte une confirmation du parent dès la frontière, avant la déclaration tardive de son enfant',()=>{
    const d2={...fevrier,faiteLe:'2027-02-28T10:00:00Z'};
    const r=calcul([d2,janvier],[
      deplacement('entre','2027-03-10',57000,RESTE_LIBRE,A),
      deplacement('apres','2027-03-29',1000,RESTE_LIBRE,B),
    ]);
    verifierEcart(r);
    expect(mvt(r,'entre')?.origines).toEqual([origine(2,57000)]);
    // 600 − 570 − 22,32 = 7,68 ; jamais 30 € encore disponibles.
    expect(mvt(r,'apres')?.origines).toEqual([origine(2,768),origine(3,232)]);
    expect(r.periodes[2]!.report.total).toBe(32000);
  });
  it('trois déclarations réelles dans l’ordre inverse des périodes gardent chacune leur ajustement',()=>{
    const d3={...declaration('mars',MOIS(3),93000,-3696,{faiteLe:'2027-04-15T10:00:00Z'}),rang:1};
    const d2={...fevrier,faiteLe:'2027-04-20T10:00:00Z',rang:2};
    const d1={...janvier,faiteLe:'2027-04-25T10:00:00Z',rang:3};
    const r=calcul([d3,d2,d1],[
      deplacement('avant','2027-04-05',30000,RESTE_LIBRE,A),
      deplacement('entre','2027-04-17',40000,RESTE_LIBRE,A),
      deplacement('apres','2027-04-27',20000,RESTE_LIBRE,B),
    ],4);
    verifierEcart(r);
    expect(r.periodes[2]!.report.total).toBe(86304);
    expect(r.periodes[2]!.report.ecart?.ecart).toBe(6696);
    expect(mvt(r,'avant')?.origines).toEqual([origine(1,30000)]);
    expect(mvt(r,'entre')?.origines).toEqual([origine(3,40000)]);
    // 930 − 300 − 400 − 44,64 − 22,32 = 163,04.
    expect(mvt(r,'apres')?.origines).toEqual([origine(3,16304),origine(4,3696)]);
    expect(r.periodes[3]!.report.total).toBe(28536);
  });
});

it('un ajustement négatif postérieur ne modifie pas un mouvement qui avait consommé presque tout le bloc',()=>{
  const r=calcul([fevrier,janvier],[
    ...parcours,
    deplacement('entre','2027-03-22',29000,RESTE_LIBRE,A),
    deplacement('apres','2027-03-29',1000,RESTE_LIBRE,B),
  ]);
  verifierEcart(r);
  expect(mvt(r,'v')?.origines).toEqual([origine(1,30000)]);
  // Il restait 300 € à la date du versement. L'ajustement à venir de
  // 22,32 € n'est pas appliqué d'avance : les 290 € sont bien d'origine février.
  expect(mvt(r,'entre')?.origines).toEqual([origine(2,29000)]);
  expect(mvt(r,'apres')?.origines).toEqual([origine(3,1000)]);
  expect(r.periodes[2]!.report.total).toBe(30000);
  expect(r.situationEpargne?.comptes.map(c=>c.solde)).toEqual([29000,1000]);
});

it('1 000 chaînes synthétiques avec deux ajustements négatifs hors ordre, oracle arithmétique indépendant',()=>{
  let etat=181226;
  const entier=(min:number,max:number)=>{etat=(Math.imul(etat,1664525)+1013904223)>>>0;return min+etat%(max-min+1);};
  for(let n=0;n<1000;n++){
    const a1=entier(100,5000),a2=entier(100,5000);
    const avant=entier(1000,31000);
    // Ordre réel, trois étapes : d2 confirme uniquement le bloc non déplacé ;
    // puis d1, plus tard, réduit ce même bloc. Ici le bloc reste positif,
    // quantités bornées, aucun déficit ni date ambiguë.
    const bloc20=64464-avant-a2;
    const entre=entier(1000,bloc20-a1-1);
    const bloc25=bloc20-entre-a1;
    const apres=entier(1000,Math.min(bloc25+32232,40000));
    const duBloc=Math.min(bloc25,apres);
    const d2={...fevrier,montant:64464-a2,ajustement:-a2};
    const d1={...janvier,montant:32232-a1,ajustement:-a1};
    const r=calcul([d2,d1],[
      deplacement('av','2027-03-10',avant,RESTE_LIBRE,A),
      deplacement('en','2027-03-22',entre,RESTE_LIBRE,B),
      deplacement('ap','2027-03-29',apres,RESTE_LIBRE,A),
    ]);
    const contexte=`chaîne ${n} : ${a1}, ${a2}, ${avant}, ${entre}, ${apres}`;
    expect(mvt(r,'av')?.origines,contexte).toEqual([origine(1,avant)]);
    expect(mvt(r,'en')?.origines,contexte).toEqual([origine(2,entre)]);
    expect(mvt(r,'ap')?.origines,contexte).toEqual([origine(2,duBloc),...(apres>duBloc?[origine(3,apres-duBloc)]:[])]);
    expect(r.periodes[1]!.report.total,contexte).toBe(64464-a1-a2);
    expect(r.periodes[1]!.report.ecart?.ecart,contexte).toBe(a1);
    expect(r.periodes[2]!.report.total,contexte).toBe(96696-a1-a2-avant-entre-apres);
    expect(r.situationEpargne?.comptes.map(c=>c.solde),contexte).toEqual([avant+apres,entre]);
  }
},60000);
