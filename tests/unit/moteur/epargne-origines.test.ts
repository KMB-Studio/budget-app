import { describe, expect, it } from 'vitest';
import type { Deplacement, ExtremiteDeplacement } from '../../../src/engine/index';
import { calculerB, budgetsJeuDeDepart, faitsJeuDeDepart } from './aides-budgets';
import { bud, deplacement, EPARGNE, RESTE_LIBRE } from './aides-deplacements';
const A:ExtremiteDeplacement={genre:'epargne',compteId:'A'};
const B:ExtremiteDeplacement={genre:'epargne',compteId:'B'};
const jeu=(ds:Deplacement[])=>calculerB(faitsJeuDeDepart(),{budgets:budgetsJeuDeDepart(),deplacements:ds});
const mouvement=(r:ReturnType<typeof jeu>,id:string)=>r.periodes.flatMap(p=>p.budgets.deplacements.liste).find(d=>d.id===id)!;
describe('2C-3 — transferts nommés, provenance de la couche budgets, M1',()=>{
 it('S-243 : A→B de stock préexistant ne crée ni origine ni apport/versement',()=>{
  const r=jeu([deplacement('i','2027-01-15',20000,A,B)]);const d=mouvement(r,'i');
  expect(d.de).toEqual(A);expect(d.vers).toEqual(B);expect(d.origines).toEqual([]);expect(d.montantEpargneNonSuivi).toBe(20000);
  expect(r.periodes[0]?.resteLibre).toBe(32232);expect(r.periodes[0]?.budgets.deplacements).toMatchObject({apportsEpargne:0,versementsEpargneDepuisResteLibre:0,versementsEpargneDepuisBudgets:0,epargneNonConfirmeeEntree:0});
 });
 it('une part de budget qui traverse deux comptes conserve son origine, le surplus du transfert reste non suivi',()=>{
  const r=jeu([deplacement('v','2027-01-10',10000,bud('imprevus'),A),deplacement('i','2027-02-10',20000,A,B),deplacement('r','2027-03-10',10000,B,bud('courses'))]);
  expect(mouvement(r,'i').origines).toEqual([{periodeDebut:'2027-01-01',montant:10000,statut:'non-confirme'}]);expect(mouvement(r,'i').montantEpargneNonSuivi).toBe(10000);
  expect(mouvement(r,'r').origines).toEqual([{periodeDebut:'2027-01-01',montant:10000,statut:'non-confirme'}]);expect(r.periodes[1]?.budgets.deplacements.epargneNonConfirmee).toBe(10000);
 });
 it('un retrait depuis A ne prélève pas la provenance identifiée dans B',()=>{
  const r=jeu([deplacement('v','2027-01-10',10000,RESTE_LIBRE,B),deplacement('r','2027-02-10',5000,A,RESTE_LIBRE)]);
  expect(mouvement(r,'r').origines).toEqual([{periodeDebut:'2027-02-01',montant:5000,statut:'sur'}]);expect(r.periodes[1]?.budgets.deplacements.epargneNonConfirmee).toBe(10000);
 });
 it('apport non identifié puis transfert interne : localisation incertaine, provenance globale conservée',()=>{
  const r=jeu([deplacement('v1','2027-01-10',10000,RESTE_LIBRE,A),deplacement('v2','2027-02-10',10000,RESTE_LIBRE,B),deplacement('r','2027-03-05',10000,EPARGNE,RESTE_LIBRE),deplacement('i','2027-03-10',5000,A,B)]);
  expect(mouvement(r,'r').origines).toEqual([{periodeDebut:'2027-01-01',montant:10000,statut:'non-confirme'}]);expect(mouvement(r,'r').localisationEpargneIncertaine).toBe(true);
  expect(mouvement(r,'i').localisationEpargneIncertaine).toBe(true);expect(mouvement(r,'i').montantEpargneNonSuivi).toBeNull();expect(r.periodes[2]?.budgets.deplacements.epargneNonConfirmee).toBe(10000);
 });
 it('annuler un virement interne restaure ses origines sans rien créer',()=>{
  const v=deplacement('v','2027-01-10',10000,RESTE_LIBRE,A), i={...deplacement('i','2027-02-10',20000,A,B),annule:true};
  expect(jeu([v,i]).periodes.map(p=>p.budgets.deplacements)).toEqual(jeu([v]).periodes.map(p=>p.budgets.deplacements));
 });
});
