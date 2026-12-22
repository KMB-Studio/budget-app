import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, DeclarationReste, ExtremiteDeplacement } from '../../../src/engine/index';
import { depense } from './aides-budgets';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { rembourse } from './aides-remboursements';
import { declaration, FIN, jeuDeDepart, MOIS } from './aides-report';

const A: ExtremiteDeplacement = {genre:'epargne',compteId:'A'};
const B: ExtremiteDeplacement = {genre:'epargne',compteId:'B'};
const compte=(id:string):CompteEpargne=>({id,libelle:id,mode:'virements',
  soldes:[{id:'s-'+id,date:MOIS(1),montant:0,rang:1}],reserves:[]});

const calcul=(declarationJanvier?:DeclarationReste, dateRemboursement='2027-03-22', montant=20000)=>{
  const deplacements=[
    deplacement('entree','2027-02-10',30000,RESTE_LIBRE,A),
    deplacement('reprise','2027-03-05',30000,A,bud('vetements')),
    deplacement('retour','2027-03-29',montant,bud('vetements'),B),
  ];
  const {f,b}=jeuDeDepart({
    deplacements,deplacementsDistincts:deplacements.map(d=>d.id),
    depenses:[
      depense('jan','2027-01-10',15000,'vetements'),
      depense('fev','2027-02-05',15000,'vetements'),
      depense('achat','2027-03-10',45000,'vetements'),
    ],
    remboursements:[rembourse('r',''+dateRemboursement,montant,'achat')],
  });
  return calculerBilansAvecEpargne(f,b,{declarations:declarationJanvier?[declarationJanvier]:[]},
    {comptes:[compte('A'),compte('B')]},{jusquau:FIN(3),aujourdhui:FIN(3)});
};
const origine=(mois:number,montant:number,statut:'sur'|'non-confirme')=>({periodeDebut:MOIS(mois),montant,statut});
const mvt=(r:ReturnType<typeof calcul>,id:string)=>r.periodes.flatMap(p=>p.budgets.deplacements.liste).find(d=>d.id===id);
const d=(date:string)=>declaration('d1',MOIS(1),32232,0,{faiteLe:date+'T10:00:00Z'});

describe('R-C9/M10 : remboursement après passage par épargne et confirmation tardive',()=>{
  it('sans déclaration, le remboursement rend d’abord les 200 € non confirmés de janvier réellement consommés en dernier',()=>{
    const r=calcul();
    expect(mvt(r,'entree')?.origines).toEqual([origine(1,30000,'non-confirme')]);
    expect(mvt(r,'reprise')?.origines).toEqual([origine(1,30000,'non-confirme')]);
    expect(mvt(r,'retour')?.origines).toEqual([origine(1,20000,'non-confirme')]);
    expect(r.periodes[2]!.budgets.deplacements.epargneNonConfirmee).toBe(20000);
  });
  it('une confirmation de janvier entre achat et remboursement ne change pas la somme effectivement consommée en dernier',()=>{
    // Achat : 150 € courants sûrs, puis 300 € de janvier non confirmés.
    // Le 20 mars, janvier devient sûr, y compris les sommes déplacées.
    // Le remboursement du 22 doit restituer 200 € de janvier, désormais sûrs.
    const r=calcul(d('2027-03-20'));
    expect(mvt(r,'entree')?.origines).toEqual([origine(1,30000,'sur')]);
    expect(mvt(r,'reprise')?.origines).toEqual([origine(1,30000,'sur')]);
    expect(mvt(r,'retour')?.origines).toEqual([origine(1,20000,'sur')]);
    expect(r.periodes[2]!.report.total).toBe(66696);
    expect(r.situationEpargne?.comptes.map(c=>c.solde)).toEqual([0,20000]);
  });
  it('une confirmation après remboursement change le statut sans réattribuer le remboursement',()=>{
    const r=calcul(d('2027-03-25'));
    expect(mvt(r,'retour')?.origines).toEqual([origine(1,20000,'sur')]);
  });
  it('si janvier était déjà confirmé avant la consommation, le sûr le plus ancien a été consommé en premier',()=>{
    // 300 € de janvier puis 150 € de mars ; ordre inverse : mars 150 €, janvier 50 €.
    const r=calcul(d('2027-03-09'));
    expect(mvt(r,'retour')?.origines).toEqual([origine(1,5000,'sur'),origine(3,15000,'sur')]);
  });
});

it('deux consommations du même morceau de janvier, avant/après confirmation, puis deux remboursements partiels',()=>{
  const deplacements=[
    deplacement('entree','2027-02-10',30000,RESTE_LIBRE,A),
    deplacement('reprise','2027-03-05',30000,A,bud('vetements')),
    deplacement('retour1','2027-03-24',25000,bud('vetements'),B),
    deplacement('retour2','2027-03-29',20000,bud('vetements'),B),
  ];
  const {f,b}=jeuDeDepart({
    deplacements,deplacementsDistincts:deplacements.map(x=>x.id),
    depenses:[
      depense('jan','2027-01-10',15000,'vetements'),
      depense('fev','2027-02-05',15000,'vetements'),
      depense('achat1','2027-03-10',35000,'vetements'),
      depense('achat2','2027-03-21',10000,'vetements'),
    ],
    remboursements:[
      rembourse('r1','2027-03-22',25000,'achat1'),
      rembourse('r2','2027-03-28',10000,'achat1'),
      rembourse('r3','2027-03-28',10000,'achat2'),
    ],
  });
  const r=calculerBilansAvecEpargne(f,b,{declarations:[d('2027-03-20')]},
    {comptes:[compte('A'),compte('B')]},{jusquau:FIN(3),aujourdhui:FIN(3)});
  // Avant confirmation : mars 150 € sûrs puis janvier 200 € non confirmés.
  // Après confirmation : janvier 100 € sûrs. Le M10 rend d'abord
  // janvier non confirmé à la consommation, puis les sûrs en ordre inverse.
  expect(mvt(r,'retour1')?.origines).toEqual([origine(1,20000,'sur'),origine(3,5000,'sur')]);
  expect(mvt(r,'retour2')?.origines).toEqual([origine(1,10000,'sur'),origine(3,10000,'sur')]);
  expect(r.situationEpargne?.comptes.map(c=>c.solde)).toEqual([0,45000]);
  expect(r.periodes[2]!.report.total).toBe(66696);
  expect(r.periodes[2]!.budgets.lignes.find(l=>l.budgetId==='vetements')?.restant).toBe(0);
});

it('1 000 remboursements fictifs indépendants au centime, avant ou après la confirmation',()=>{
  let etat=181228;
  for(let n=0;n<1000;n++){
    etat=(Math.imul(etat,1664525)+1013904223)>>>0;
    const montant=1+etat%45000;
    const tardive=n%2===0;
    const r=calcul(d(tardive?'2027-03-20':'2027-03-09'),'2027-03-22',montant);
    // Ordre de consommation connu : sans confirmation lors de l'achat,
    // mars 150 puis janvier 300 ; déjà confirmé : janvier 300 puis mars 150.
    const jan=tardive?Math.min(montant,30000):Math.max(0,montant-15000);
    const mar=montant-jan;
    const attendu=[...(jan?[origine(1,jan,'sur')]:[]),...(mar?[origine(3,mar,'sur')]:[])];
    expect(mvt(r,'retour')?.origines,'tirage '+n).toEqual(attendu);
    expect(r.periodes[2]!.report.total).toBe(66696);
    expect(r.situationEpargne?.comptes.map(c=>c.solde)).toEqual([0,montant]);
  }
},60000);
