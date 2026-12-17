import { describe, expect, it } from 'vitest';
import { calculerSituationEpargne, type CompteEpargne, type MouvementEpargne } from '../../../src/engine/index';
// 2C-3, V1–V6 et M2/M3 : valeurs attendues calculées indépendamment.
// Aucun solde ni aucune réserve ne représente un revenu ou du reste libre.
const date = '2027-01-31';
const compte = (id: string, montant: number|null, mode: CompteEpargne['mode']='virements'): CompteEpargne => ({id, libelle:id, mode, soldes: montant===null?[]:[{id:`solde-${id}`, date:'2027-01-01', rang:1, montant}], reserves:[]});
const entree = (id: string, montant: number, compteId?: string, jour='2027-01-10', realise=true): MouvementEpargne => ({id, montant,date:jour,realise, type:'versement', ...(compteId===undefined?{}:{compteId})});
const sortie = (id: string, montant: number, compteId?: string, jour='2027-01-10', realise=true): MouvementEpargne => ({id, montant,date:jour,realise,type:'apport', ...(compteId===undefined?{}:{compteId})});
const interne = (id: string, montant: number, deCompteId:string, versCompteId:string, jour='2027-01-10', realise=true): MouvementEpargne => ({id,montant,date:jour,realise,type:'interne',deCompteId,versCompteId});
const calc = (comptes: CompteEpargne[], mouvements: MouvementEpargne[]=[], rentrees: {id:string;date:string;montant:number;realise:boolean}[]=[], options: {ecartNonResolu?:boolean;periodesRestantes?:string[]}={}) => calculerSituationEpargne({comptes},mouvements,rentrees,{dateDuCalcul:date,debutSuivi:'2027-01-01',periodeDebut:'2027-01-01',periodeFin:'2027-02-01',...options});
const c = (r:ReturnType<typeof calc>,id:string) => r.comptes.find(x=>x.id===id)!;
describe('2C-3 — comptes, observations, réserves, vrais mouvements',()=>{
 it('S-80 : 3 200 €, réserves 1 200 €, libre 2 000 €, jamais 4 400 €',()=>{
   const a=compte('A',320000);a.reserves=[{id:'vacances',libelle:'Vacances',montant:70000},{id:'voiture',libelle:'Voiture',montant:50000}];
   const r=calc([a]);expect(r.totalEpargne).toBe(320000);expect(c(r,'A').reserve).toBe(120000);expect(c(r,'A').libre).toBe(200000);
 });
 it('S-81 et S-82 : 400 € expliqués, jamais 50 € de plus en économie',()=>{
   const a=compte('A',100000,'soldes');a.soldes.push({id:'s2',date:'2027-01-31',rang:2,montant:140000});
   const mouvements=[entree('m1',20000,'A'),entree('m2',20000,'A','2027-01-20')];const r=calc([a],mouvements);
   expect(c(r,'A').variation).toEqual({montant:40000,expliquee:40000,nonExpliquee:0});
   const r2=calc([{...a,soldes:[a.soldes[0]!,{...a.soldes[1]!,montant:145000}]}],mouvements);
   expect(c(r2,'A').variation).toEqual({montant:45000,expliquee:40000,nonExpliquee:5000});expect(r2.economiesPeriode).toBe(40000);
 });
 it('S-84 : observation manquante, variation inconnue ; un seul inconnu interdit le total complet',()=>{
   const r=calc([compte('A',100000),compte('B',null)]);expect(r.totalEpargne).toBeNull();expect(c(r,'A').variation.montant).toBeNull();expect(c(r,'B').libre).toBeNull();
 });
 it('S-241 : A2 avertit de 300 €, apport réel entier de 1 300 €',()=>{
   const r=calc([compte('A',100000)],[sortie('d',130000,'A')]);expect(r.apportsPeriode).toBe(130000);expect(r.economiesPeriode).toBe(-130000);expect(r.avertissements).toContainEqual(expect.objectContaining({code:'A2',mouvementId:'d',montant:30000}));expect(c(r,'A').solde).toBe(-30000);expect(c(r,'A').libre).toBeNull();
 });
 it('S-242 : réserve non couverte 200 €, pas de libre affiché',()=>{
   const a=compte('A',100000);a.reserves=[{id:'x',libelle:'X',montant:70000},{id:'y',libelle:'Y',montant:50000}];const r=calc([a]);expect(c(r,'A').libre).toBeNull();expect(r.avertissements).toContainEqual(expect.objectContaining({code:'K9',compteId:'A',montant:20000}));
 });
 it('S-243 : transfert interne, total inchangé et zéro économie ou apport',()=>{
   const r=calc([compte('A',100000),compte('B',50000)],[interne('d',20000,'A','B')]);expect([c(r,'A').solde,c(r,'B').solde,r.totalEpargne]).toEqual([80000,70000,150000]);expect([r.economiesPeriode,r.apportsPeriode,r.misDeCotePeriode]).toEqual([0,0,0]);
 });
 it('S-243 mode soldes : observations non réécrites',()=>{
   const r=calc([compte('A',100000,'soldes'),compte('B',50000,'soldes')],[interne('d',20000,'A','B')]);expect([c(r,'A').solde,c(r,'B').solde,r.totalEpargne]).toEqual([100000,50000,150000]);
 });
 it('solde nouvellement déclaré : jamais additionné aux anciens mouvements',()=>{
   const a=compte('A',100000);a.soldes.push({id:'s2',date:'2027-01-20',rang:2,montant:120000});const r=calc([a],[entree('d1',20000,'A'),entree('d2',5000,'A','2027-01-25')]);expect(c(r,'A').solde).toBe(125000);expect(r.misDeCotePeriode).toBe(25000);
 });
 it('ordre explicite, même jour signalé ; ordre du tableau indifférent, futur ignoré',()=>{
   const a=compte('A',100000);a.soldes.push({id:'s2',date:'2027-01-01',rang:2,montant:150000},{id:'s3',date:'2027-02-01',rang:1,montant:200000});const r=calc([a]);expect(c(r,'A').solde).toBe(150000);expect(r.avertissements.some(x=>x.code==='soldes-meme-jour')).toBe(true);expect(calc([{...a,soldes:[...a.soldes].reverse()}])).toEqual(r);
 });
 it('même rang contradictoire : indéterminé',()=>{const a=compte('A',100000);a.soldes.push({id:'s2',date:'2027-01-01',rang:1,montant:150000});expect(c(calc([a]),'A').solde).toBeNull();});
 it('mouvement le jour du dernier solde : détail dérivé inconnu',()=>{const a=compte('A',100000);const r=calc([a],[entree('m',20000,'A','2027-01-01')]);expect(c(r,'A').solde).toBeNull();expect(c(r,'A').dernierSoldeDeclare?.montant).toBe(100000);});
 it('mouvement anonyme rend les détails de stock calculés ambigus, pas la somme réelle mise de côté',()=>{const r=calc([compte('A',100000),compte('B',50000)],[entree('m',20000)]);expect(r.totalEpargne).toBeNull();expect(r.misDeCotePeriode).toBe(20000);});
 it('mouvements futurs ou non réalisés ignorés',()=>{const r=calc([compte('A',100000)],[entree('m1',20000,'A','2027-02-01'),entree('m2',30000,'A','2027-01-12',false)]);expect(c(r,'A').solde).toBe(100000);expect(r.misDeCotePeriode).toBe(0);expect(r.economiesPeriode).toBeNull();});
 it('deux retraits de 900 € et 200 € : deuxième A2 vaut 100 €',()=>{const r=calc([compte('A',100000)],[sortie('d1',90000,'A'),sortie('d2',20000,'A','2027-01-15')]);expect(r.avertissements).toContainEqual(expect.objectContaining({code:'A2',mouvementId:'d2',montant:10000}));});
 it('M2 : écart antérieur −100 €, nouveau retrait 200 €, nouvel A2 200 € et stock −300 €',()=>{const r=calc([compte('A',-10000)],[sortie('d',20000,'A')]);expect(r.avertissements).toContainEqual(expect.objectContaining({code:'A2',mouvementId:'d',montant:20000}));expect(c(r,'A').solde).toBe(-30000);expect(r.avertissements.some(x=>x.code==='stock-negatif')).toBe(true);expect(r.avertissements.some(x=>x.code==='K9')).toBe(false);});
 it('M2 : réserve de 300 € sur stock −100 € → K9 300 € et non 400 €',()=>{const a=compte('A',-10000);a.reserves=[{id:'x',libelle:'X',montant:30000}];expect(calc([a]).avertissements).toContainEqual(expect.objectContaining({code:'K9',montant:30000}));});
 it('aucun stock déclaré : pas d’A2 chiffré ni de solde 0 inventé',()=>{const r=calc([compte('A',null)],[sortie('d',20000,'A')]);expect(c(r,'A').solde).toBeNull();expect(r.avertissements.some(x=>x.code==='A2')).toBe(false);expect(r.apportsPeriode).toBe(20000);});
 it('soldes seuls, pas d’économies déduites d’une hausse',()=>{const a=compte('A',100000,'soldes');a.soldes.push({id:'s2',date:'2027-01-31',rang:2,montant:150000});const r=calc([a]);expect(c(r,'A').variation.nonExpliquee).toBe(50000);expect(r.economiesPeriode).toBeNull();});
});
describe('2C-3 — cible simple, pas de capacité inventée',()=>{
 const a=compte('A',150000);a.reserves=[{id:'vacances',libelle:'Vacances',montant:70000,cible:{montant:120000,dateCible:'2027-08-31'}}];
 const periodesRestantes=Array.from({length:8},(_,i)=>`2027-0${i+1}-01`);
 it('CP-12 : 500 € manquants, 62,50 € × 8',()=>{const r=calc([a],[],[],{periodesRestantes});expect(c(r,'A').cibles[0]).toMatchObject({manque:50000,versements:periodesRestantes.map(periodeDebut=>({periodeDebut,montant:6250}))});});
 it('écart non résolu : cible visible mais rythme suspendu',()=>{expect(c(calc([a],[],[],{periodesRestantes,ecartNonResolu:true}),'A').cibles[0]).toMatchObject({manque:50000,versements:[]});});
 it('réserve non couverte : aucune suggestion',()=>{const b={...a,soldes:[{...a.soldes[0]!,montant:10000}]};expect(c(calc([b],[],[],{periodesRestantes}),'A').cibles[0]?.versements).toEqual([]);});
});
describe('2C-3 — D-C8 et M3 : simples candidats, jamais correction',()=>{
 const rentree={id:'r',date:'2027-01-10',montant:30000,realise:true};
 it('baisse non expliquée et rentrée unique',()=>{const a=compte('A',100000,'soldes');a.soldes.push({id:'s2',date:'2027-01-31',rang:2,montant:70000});expect(calc([a],[],[rentree]).rapprochements).toContainEqual(expect.objectContaining({rentreeId:'r',type:'variation',ambigu:false}));});
 it('M3 : apport réel déjà saisi + revenu reçu de même montant le même jour, même sans solde',()=>{expect(calc([compte('A',null)],[sortie('d',30000,'A')],[rentree]).rapprochements).toContainEqual(expect.objectContaining({type:'apport',mouvementId:'d',rentreeId:'r',ambigu:false}));});
 it('ambiguïté mutuelle : aucun candidat privilégié',()=>{const r=calc([compte('A',null)],[sortie('d',30000,'A')],[rentree,{...rentree,id:'r2'}]);expect(r.rapprochements).toHaveLength(2);expect(r.rapprochements.every(x=>x.ambigu)).toBe(true);});
 it('revenu prévu, date différente et transfert interne exclus',()=>{expect(calc([compte('A',null),compte('B',null)],[sortie('d',30000,'A'),interne('i',30000,'A','B')],[{...rentree,realise:false},{...rentree,id:'r2',date:'2027-01-11'}]).rapprochements).toEqual([]);});
});

describe('R-C9 : l’observation ne réécrit pas les parts suivies', () => {
  const nouveauSolde = (id: string, montant: number, jour = '2027-01-25') => ({
    id, montant, date: jour, rang: 2,
  });
  const incoherences = (r: ReturnType<typeof calc>) => r.avertissements.filter(a => a.code === 'stock-provenance');
  it('un solde déclaré de 100 € après 300 € versés révèle un écart de 200 €', () => {
    const a=compte('A',null,'soldes');a.soldes=[nouveauSolde('s',10000)];
    const r=calc([a],[entree('v',30000,'A')]);
    expect(incoherences(r)).toEqual([{code:'stock-provenance',compteId:'A',date:'2027-01-25',soldeId:'s',montant:20000,montantSuiviMinimum:30000}]);
    expect(c(r,'A').solde).toBe(10000);expect(r.misDeCotePeriode).toBe(30000);
  });
  it('les parts identifiées suivent le transfert interne, pas le solde de référence', () => {
    const a=compte('A',0,'virements'),b=compte('B',null,'soldes');b.soldes=[nouveauSolde('b',10000)];
    const r=calc([a,b],[entree('v',30000,'A'),interne('i',20000,'A','B','2027-01-15')]);
    expect(incoherences(r)).toEqual([{code:'stock-provenance',compteId:'B',date:'2027-01-25',soldeId:'b',montant:10000,montantSuiviMinimum:20000}]);
    expect(r.misDeCotePeriode).toBe(30000);expect(r.apportsPeriode).toBe(0);
  });
  it('une observation ne supprime pas l’origine : deux soldes invalides restent signalés', () => {
    const a=compte('A',null,'soldes');a.soldes=[nouveauSolde('s1',10000,'2027-01-20'),{...nouveauSolde('s2',15000),rang:3}];
    const r=calc([a],[entree('v',30000,'A')]);
    expect(incoherences(r).map(x=>[x.soldeId,x.montant])).toEqual([['s1',20000],['s2',15000]]);
  });
  it('une opération future ou non confirmée ne crée pas de minimum suivi', () => {
    const a=compte('A',null,'soldes');a.soldes=[nouveauSolde('s',0)];
    expect(incoherences(calc([a],[entree('f',30000,'A','2027-02-01'),entree('n',30000,'A','2027-01-10',false)]))).toEqual([]);
  });
  it('une somme anonyme ne prouve aucun montant localisé dans A ni B', () => {
    const a=compte('A',null,'soldes'),b=compte('B',null,'soldes');
    a.soldes=[nouveauSolde('a',0)];b.soldes=[nouveauSolde('b',0)];
    expect(incoherences(calc([a,b],[entree('v',30000),interne('i',20000,'A','B','2027-01-15')]))).toEqual([]);
  });
  it('un versement au même jour que le solde reste ambigu, sans écart inventé', () => {
    const a=compte('A',null,'soldes');a.soldes=[nouveauSolde('s',10000,'2027-01-10')];
    const r=calc([a],[entree('v',30000,'A')]);
    expect(incoherences(r)).toEqual([]);
    expect(r.avertissements).toContainEqual({code:'ordre-mouvement-solde',compteId:'A',date:'2027-01-10',soldeId:'s'});
    expect(c(r,'A').solde).toBe(10000);
  });
  it('deux opérations du même jour ne prouvent pas un ordre qui n’a pas été saisi', () => {
    const a=compte('A',null,'soldes');a.soldes=[nouveauSolde('s',10000)];
    const r=calc([a],[entree('v',30000,'A'),sortie('r',25000,'A')]);
    expect(incoherences(r)).toEqual([]);
  });
});
