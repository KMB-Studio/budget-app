// Lot 2C-4 sur le candidat V1.86 : facture provisionnée payée DIRECTEMENT depuis un livret où la réserve est déjà localisée (E1).
// Écrit AVANT le code. Les attendus viennent de V1.79 (L12/L13), de R8.4, R9.3, M10 et de la recette de la mission du 27 décembre,
// jamais d'une sortie du moteur. Montants fictifs, en centimes.
//
// Oracle principal, indépendant du nouveau code : le paiement direct doit donner les MÊMES résultats budgétaires que « retour lié
// de la réserve vers le compte courant, puis paiement depuis le compte courant » (mécanique E1 déjà validée), sans avoir besoin
// de ce retour fictif : aucun apport, aucun revenu, aucune seconde consommation.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargne,calculerBilansAvecLocalisationsProvisions,
  type AnnulationProvisionLocalisee,type CompteEpargne,type FaitsBudgets,type FaitsEpargne,type FaitsMoteur,type LienLocalisationProvision,type OptionsCalcul} from '../../../src/engine/index';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart} from './aides-budgets';
import {regle} from './aides';

type D=NonNullable<FaitsBudgets['deplacements']>[number];
interface Mon{ff:FaitsMoteur;bb:FaitsBudgets;ee:FaitsEpargne;liens:LienLocalisationProvision[];cle:string}
const O:OptionsCalcul={jusquau:'2027-12-31',aujourdhui:'2027-02-28'};
const livret=(id:string,depart=0):CompteEpargne=>({id,libelle:'Livret fictif '+id,mode:'virements',soldes:[{id:'s'+id,date:'2027-01-01',rang:1,montant:depart}],reserves:[]});
const fev=(jour:number)=>`2027-02-${String(jour).padStart(2,'0')}`;

/** Une facture fictive, une provision « prov » qui réserve 140,00 € par période (280,00 € à la mi-février). */
function monde(p:{facture?:number;jour?:string;dotation?:number;comptes?:string[]}={}):Mon{
  const facture=p.facture??28000,jour=p.jour??'02-20',cle=`taxe@2027-${jour}`;
  const ff=faitsJeuDeDepart();ff.regles.push({...regle('taxe','charge','Facture fictive',facture,{type:'annuelle',ancrage:'2020-'+jour}),categorie:'taxe'});
  const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget('prov',p.dotation??14000,[])],
    liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'prov'}],
    confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')],deplacements:[]};
  return {ff,bb,ee:{comptes:(p.comptes??['A']).map(c=>livret(c))},liens:[],cle};
}
const dep=(m:Mon,d:D)=>{m.bb.deplacements!.push(d);return d;};
function localiser(m:Mon,id:string,montant:number,date:string,compteId='A',budgetId='prov'){
  dep(m,{id,date,montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId}});m.liens.push({mouvementId:id,budgetId,sens:'localiser',dateEffet:date});
}
function retour(m:Mon,id:string,montant:number,date:string,compteId='A',budgetId='prov'){
  dep(m,{id,date,montant,de:{genre:'epargne',compteId},vers:{genre:'reste-libre'}});m.liens.push({mouvementId:id,budgetId,sens:'retirer',dateEffet:date});
}
/** Un règlement de la facture ; `direct` = livret réellement débité (fait explicite), sinon payé depuis le compte courant. */
function payer(m:Mon,id:string,montant:number,date:string,opt:{direct?:string;solde?:boolean;cle?:string;anticipe?:boolean}={}){
  (m.ff.versements??=[]).push({id,echeanceCle:opt.cle??m.cle,montant,dateReelle:date,...(opt.anticipe===true?{paiementAnticipe:{confirmation:null}}:{})});
  if(opt.solde!==false&&!(m.ff.statuts??=[]).some(s=>s.cle===(opt.cle??m.cle)))m.ff.statuts!.push({cle:opt.cle??m.cle,complete:true});
  if(opt.direct!==undefined)(m.ee.paiementsDepuisEpargne??=[]).push({id:'pd-'+id,versementId:id,compteId:opt.direct});
}
const calcul=(m:Mon,options:OptionsCalcul=O,ann:readonly AnnulationProvisionLocalisee[]=[])=>
  calculerBilansAvecLocalisationsProvisions(structuredClone(m.ff),structuredClone(m.bb),{},structuredClone(m.ee),options,structuredClone(m.liens),{}, {},ann);
function ok(r:ReturnType<typeof calcul>){expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;}
/** Même monde sans aucun mouvement physique ni fait de paiement direct : le calcul historique de référence. */
const temoin=(m:Mon,options:OptionsCalcul=O)=>{const ee:FaitsEpargne={comptes:m.ee.comptes};return calculerBilansAvecEpargne(structuredClone(m.ff),{...structuredClone(m.bb),deplacements:[]},{},ee,options);};
const libres=(r:{periodes:{resteLibre:number|null}[]})=>r.periodes.map(p=>p.resteLibre);
const lignes=(r:{periodes:{budgets:{lignes:unknown[]}}[]})=>r.periodes.map(p=>p.budgets.lignes);
const prov=(r:{periodes:{budgets:{lignes:{budgetId:string}[]}}[]},i:number)=>r.periodes[i]?.budgets.lignes.find(x=>x.budgetId==='prov');
const juste=(r:ReturnType<typeof calculerBilansAvecEpargne>)=>expect(r.periodes.every(p=>p.budgets.equation==null||p.budgets.equation.juste)&&r.periodes.every(p=>p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
const compteA=(r:ReturnType<typeof calculerBilansAvecEpargne>,id='A')=>r.situationEpargne!.comptes.find(c=>c.id===id)!;

describe('Paiement direct depuis un livret où la réserve est localisée (E1)',()=>{
  it('R1 : 280 € localisés, facture de 280 € payée depuis le livret : une consommation, stock −280 €, localisation épuisée',()=>{
    const m=monde();localiser(m,'v',28000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});const avant=structuredClone(m);
    const r=ok(calcul(m)),t=temoin(m);
    expect(r.ventilations).toMatchObject([{mouvementId:'v',etat:'ventile',localise:28000,ordinaire:0}]);
    expect(r.paiementsDirects).toMatchObject([{versementId:'pay',budgetId:'prov',compteId:'A',date:fev(20),montant:28000,etat:'ventile',localise:28000,ordinaire:0}]);
    expect(r.localisations).toEqual([]);
    expect(libres(r.resultat)).toEqual(libres(t));expect(lignes(r.resultat)).toEqual(lignes(t));          // aucune double déduction ni rentrée
    expect(prov(r.resultat,1)).toMatchObject({restant:0});
    expect(compteA(r.resultat)).toMatchObject({solde:0,reserve:0,libre:0});
    expect(r.resultat.situationEpargne).toMatchObject({misDeCotePeriode:28000,apportsPeriode:0,paiementsDirectsPeriode:28000});
    expect(m).toEqual(avant);juste(r.resultat);
  });
  it('R2 : virement de 300 € (280 € localisés, 20 € ordinaires), paiement direct de 280 € : stock 20 €, réserve nulle, 20 € conservés',()=>{
    const m=monde();localiser(m,'v',30000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});
    const r=ok(calcul(m)),t=temoin(m);
    expect(r.ventilations).toMatchObject([{localise:28000,ordinaire:2000}]);expect(r.localisations).toEqual([]);
    expect(compteA(r.resultat)).toMatchObject({solde:2000,reserve:0,libre:2000});
    // seul l'ordinaire du virement réduit le libre de février (L03) ; le paiement ne touche à rien d'autre
    expect(libres(r.resultat)).toEqual(libres(t).map((x,i)=>i===1&&x!==null?x-2000:x));expect(lignes(r.resultat)).toEqual(lignes(t));
    // même résultat budgétaire que « retour lié puis paiement depuis le compte courant »
    const b=monde();localiser(b,'v',30000,fev(12));retour(b,'r',28000,fev(18));payer(b,'pay',28000,fev(20));
    const rb=ok(calcul(b));
    expect(libres(r.resultat)).toEqual(libres(rb.resultat));expect(lignes(r.resultat)).toEqual(lignes(rb.resultat));
    expect(compteA(r.resultat).solde).toBe(compteA(rb.resultat).solde);expect(r.localisations).toEqual(rb.localisations);
    // flux physiques DIFFÉRENTS : le retour est un apport, le paiement direct n'en est pas un (R7.7 inchangé)
    expect(rb.resultat.situationEpargne?.apportsPeriode).toBe(28000);expect(r.resultat.situationEpargne?.apportsPeriode).toBe(0);
    juste(r.resultat);
  });
  it('R3 : paiement partiel de 100 € puis solde : localisation et stock suivent à chaque date, rien n’est recréé',()=>{
    const m=monde();localiser(m,'v',28000,fev(12));payer(m,'p1',10000,fev(20),{direct:'A',solde:false});payer(m,'p2',18000,fev(25),{direct:'A'});
    const apres1=ok(calcul(m,{...O,aujourdhui:fev(22)}));
    expect(apres1.localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:18000}]);
    expect(compteA(apres1.resultat)).toMatchObject({solde:18000,reserve:18000,libre:0});
    expect(apres1.paiementsDirects).toMatchObject([{versementId:'p1',etat:'ventile',localise:10000},{versementId:'p2',etat:'non-realise',localise:0,ordinaire:null}]);
    expect(apres1.resultat.situationEpargne?.paiementsDirectsPeriode).toBe(10000);
    const fin=ok(calcul(m));
    expect(fin.localisations).toEqual([]);expect(compteA(fin.resultat)).toMatchObject({solde:0,reserve:0,libre:0});
    expect(fin.paiementsDirects).toMatchObject([{versementId:'p1',localise:10000},{versementId:'p2',localise:18000}]);
    expect(libres(fin.resultat)).toEqual(libres(temoin(m)));juste(fin.resultat);
  });
  it('R4a : deux réserves sur le même livret : payer la première ne consomme jamais l’argent de l’autre',()=>{
    const m=monde();m.ff.regles.push({...regle('taxe2','charge','Autre facture fictive',60000,{type:'annuelle',ancrage:'2020-11-15'}),categorie:'taxe2'});
    m.bb.budgets.push(budget('prov2',4000,[]));m.bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe2@2027-11-15',mode:'provisionnee',budgetId:'prov2'});
    localiser(m,'v1',28000,fev(12));localiser(m,'v2',8000,fev(14),'A','prov2');payer(m,'pay',28000,fev(20),{direct:'A'});
    const r=ok(calcul(m)),t=temoin(m);
    expect(r.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:8000}]);
    expect(compteA(r.resultat)).toMatchObject({solde:8000,reserve:8000,libre:0});
    expect(r.resultat.periodes.map(p=>p.budgets.lignes.find(x=>x.budgetId==='prov2'))).toEqual(t.periodes.map(p=>p.budgets.lignes.find(x=>x.budgetId==='prov2')));
    expect(libres(r.resultat)).toEqual(libres(t));juste(r.resultat);
  });
  it('R4b : paiement supérieur à la part localisée de CETTE provision : garde, jamais l’argent de l’autre réserve',()=>{
    const m=monde();m.ff.regles.push({...regle('taxe2','charge','Autre facture fictive',60000,{type:'annuelle',ancrage:'2020-11-15'}),categorie:'taxe2'});
    m.bb.budgets.push(budget('prov2',4000,[]));m.bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe2@2027-11-15',mode:'provisionnee',budgetId:'prov2'});
    localiser(m,'v1',20000,fev(12));localiser(m,'v2',8000,fev(14),'A','prov2');payer(m,'pay',28000,fev(20),{direct:'A'});
    // le livret contient 280 € : le stock suffit, mais 80 € de ce stock appartiennent à l'autre provision
    expect(calcul(m)).toMatchObject({etat:'a-verifier',resultat:null,motif:'paiement-depasse-localisation'});
  });
  it('R4c : même provision sur deux livrets : le compte réellement débité est explicite, jamais un autre',()=>{
    const m=monde({comptes:['A','B']});localiser(m,'va',14000,fev(12),'A');localiser(m,'vb',14000,fev(13),'B');
    payer(m,'p1',14000,fev(20),{direct:'A',solde:false});payer(m,'p2',14000,fev(25),{direct:'B'});
    const r=ok(calcul(m,{...O,aujourdhui:fev(22)}));
    expect(r.localisations).toMatchObject([{budgetId:'prov',compteId:'B',montant:14000}]);
    expect(compteA(r.resultat,'A')).toMatchObject({solde:0,reserve:0});expect(compteA(r.resultat,'B')).toMatchObject({solde:14000,reserve:14000});
    const fin=ok(calcul(m));expect(fin.localisations).toEqual([]);expect(compteA(fin.resultat,'A').solde).toBe(0);expect(compteA(fin.resultat,'B').solde).toBe(0);
    expect(libres(fin.resultat)).toEqual(libres(temoin(m)));
    // payer 280 € depuis un seul livret qui n'en localise que 140 € : dépassement non ventilable
    const n=monde({comptes:['A','B']});localiser(n,'va',14000,fev(12),'A');localiser(n,'vb',14000,fev(13),'B');payer(n,'pay',28000,fev(20),{direct:'A'});
    expect(calcul(n)).toMatchObject({etat:'a-verifier',resultat:null,motif:'paiement-depasse-localisation'});
    // le fait désigne l'autre livret que celui qui a la réserve : la réserve localisée sur A n'a pas été consommée de façon démontrée
    const e=monde({comptes:['A','B']});localiser(e,'va',28000,fev(12),'A');payer(e,'pay',28000,fev(20),{direct:'B'});
    expect(calcul(e)).toMatchObject({etat:'a-verifier',resultat:null,motif:'origine-localisee-consommee-a-ventiler'});
    // limite connue : le moteur consomme d'abord l'origine la plus ancienne (portée par A) ; payer d'abord depuis B n'est pas ventilable sans choix
    const i=monde({comptes:['A','B']});localiser(i,'va',14000,fev(12),'A');localiser(i,'vb',14000,fev(13),'B');
    payer(i,'p1',14000,fev(20),{direct:'B',solde:false});payer(i,'p2',14000,fev(25),{direct:'A'});
    expect(calcul(i,{...O,aujourdhui:fev(22)})).toMatchObject({etat:'a-verifier',resultat:null,motif:'origine-localisee-consommee-a-ventiler'});
  });
  it('R4d : double attribution, fait introuvable ou incompatible : garde explicite, jamais un chiffre fiable',()=>{
    const d=monde();localiser(d,'v',28000,fev(12));payer(d,'pay',28000,fev(20),{direct:'A'});d.ee.paiementsDepuisEpargne!.push({id:'pd-bis',versementId:'pay',compteId:'A'});
    expect(calcul(d)).toMatchObject({etat:'a-verifier',resultat:null,motif:'paiement-direct-a-verifier'});
    const i=monde();localiser(i,'v',28000,fev(12));payer(i,'pay',28000,fev(20),{direct:'A'});i.ee.paiementsDepuisEpargne![0]!.versementId='inconnu';
    expect(calcul(i)).toMatchObject({etat:'a-verifier',resultat:null,motif:'paiement-direct-a-verifier'});
    const n=monde();localiser(n,'v',28000,fev(12));payer(n,'pay',28000,fev(20),{direct:'A'});n.ee.paiementsDepuisEpargne![0]!.compteId='';
    expect(()=>calcul(n)).toThrow();
  });
  it('R4e : le même jour que la localisation ou le retour de la même réserve : ordre inconnu, garde',()=>{
    const m=monde();localiser(m,'v',28000,fev(20));payer(m,'pay',28000,fev(20),{direct:'A'});
    const memeJour=calcul(m);expect(memeJour).toMatchObject({etat:'a-verifier',resultat:null});
    expect(['ordre-budget-meme-jour','ordre-paiement-meme-jour']).toContain((memeJour as {motif:string}).motif);
    const n=monde();localiser(n,'v',28000,fev(12));retour(n,'r',10000,fev(20));payer(n,'pay',18000,fev(20),{direct:'A'});
    expect(calcul(n)).toMatchObject({etat:'a-verifier',resultat:null,motif:'ordre-paiement-meme-jour'});
  });
  it('R4f : une sortie du livret non expliquée avant le paiement : le stock n’est plus démontré, garde (jamais de solde inventé)',()=>{
    const m=monde();localiser(m,'v',28000,fev(12));dep(m,{id:'ret',date:fev(15),montant:5000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}});
    payer(m,'pay',28000,fev(20),{direct:'A'});
    expect(calcul(m)).toMatchObject({etat:'a-verifier',resultat:null,motif:'sortie-non-ventilee'});
  });
  it('R5a : facture de 600 € dont 300 € payés et 100 € remboursés le même mois : 300 € restent à payer, 100 € rendus à la réserve, rien de localisé',()=>{
    const m=monde({facture:60000,dotation:30000});localiser(m,'v',60000,fev(12));
    payer(m,'p1',30000,fev(20),{direct:'A',solde:false});m.bb.remboursements=[{id:'rmb',date:fev(22),montant:10000,echeanceCle:m.cle}];
    const r=ok(calcul(m,{...O,aujourdhui:fev(23)})),t=temoin(m,{...O,aujourdhui:fev(23)});
    expect(libres(r.resultat)).toEqual(libres(t));expect(lignes(r.resultat)).toEqual(lignes(t));
    expect(r.localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:30000}]);   // le remboursement n'est PAS localisé : destination non prouvée
    expect(compteA(r.resultat)).toMatchObject({solde:30000,reserve:30000,libre:0});
    expect(r.resultat.situationEpargne?.apportsPeriode).toBe(0);
    // le solde de 300 € n'est pas recréé par le remboursement : le dernier paiement direct reste de 300 €
    payer(m,'p2',30000,fev(25),{direct:'A'});const fin=ok(calcul(m)),tf=temoin(m);
    expect(fin.localisations).toEqual([]);expect(compteA(fin.resultat)).toMatchObject({solde:0,reserve:0});
    expect(libres(fin.resultat)).toEqual(libres(tf));expect(lignes(fin.resultat)).toEqual(lignes(tf));juste(fin.resultat);
  });
  it('R5b : remboursement d’un autre mois : le libre du mois de réception augmente (R9.3), le passé n’est pas réécrit, aucune localisation',()=>{
    const m=monde({facture:60000,dotation:30000});localiser(m,'v',60000,fev(12));payer(m,'pay',60000,fev(20),{direct:'A'});
    m.bb.remboursements=[{id:'rmb',date:'2027-03-05',montant:10000,echeanceCle:m.cle}];
    const options={...O,aujourdhui:'2027-03-10'};const r=ok(calcul(m,options)),t=temoin(m,options);
    expect(libres(r.resultat)).toEqual(libres(t));expect(lignes(r.resultat)).toEqual(lignes(t));
    expect(compteA(r.resultat)).toMatchObject({solde:0,reserve:0});expect(r.localisations).toEqual([]);juste(r.resultat);
  });
  it('R5c : facture soldée puis remboursement supérieur : l’avertissement A1 est conservé tel quel',()=>{
    const m=monde({facture:60000,dotation:30000});localiser(m,'v',60000,fev(12));payer(m,'pay',60000,fev(20),{direct:'A'});
    m.bb.remboursements=[{id:'rmb',date:fev(24),montant:70000,echeanceCle:m.cle}];
    const r=ok(calcul(m)),t=temoin(m);
    const a1=(x:{periodes:{avertissements:{code:string}[]}[]})=>x.periodes.flatMap(p=>p.avertissements.filter(a=>a.code==='A1'));
    expect(a1(t).length).toBeGreaterThan(0);expect(a1(r.resultat)).toEqual(a1(t));expect(libres(r.resultat)).toEqual(libres(t));
  });
  it('R6a : paiement futur, ou anticipé non confirmé : aucune consommation physique non prouvée',()=>{
    for(const cas of ['futur','anticipe'] as const){
      const m=monde({jour:'03-20'});localiser(m,'v',28000,fev(12));
      payer(m,'pay',28000,cas==='futur'?'2027-03-10':fev(20),{direct:'A',anticipe:cas==='anticipe'});
      const r=ok(calcul(m)),t=temoin(m);
      expect(r.localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:28000}]);
      expect(compteA(r.resultat)).toMatchObject({solde:28000,reserve:28000,libre:0});
      expect(r.paiementsDirects).toMatchObject([{versementId:'pay',etat:'non-realise',localise:0,ordinaire:null}]);
      expect(r.resultat.situationEpargne?.paiementsDirectsPeriode).toBe(0);
      expect(libres(r.resultat)).toEqual(libres(t));expect(lignes(r.resultat)).toEqual(lignes(t));
    }
  });
  it('R6b : montant, date ou compte corrigés après coup : la lecture suit le fait corrigé, jamais l’ancien',()=>{
    const m=monde({jour:'03-20'});localiser(m,'v',28000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});    // facture due en mars, réglée d'avance le 20 février
    const avant=ok(calcul(m));
    m.ff.versements![0]!.montant=30000;m.ff.versements![0]!.dateReelle=fev(20);                          // montant corrigé à 300 € : dépasse les 280 € localisés
    expect(calcul(m)).toMatchObject({etat:'a-verifier',resultat:null,motif:'paiement-depasse-localisation'});
    m.ff.versements![0]!.montant=28000;m.ff.versements![0]!.dateReelle='2027-03-15';                     // date corrigée dans le futur : plus rien de consommé
    const futur=ok(calcul(m));expect(futur.localisations).toMatchObject([{montant:28000}]);expect(compteA(futur.resultat).solde).toBe(28000);
    expect(avant.localisations).toEqual([]);
  });
  it('R7a : annulation d’une provision déjà localisée, facture ensuite payée depuis ce livret : aucune libération ni consommation automatique',()=>{
    const m=monde({jour:'12-15',facture:60000});m.bb.budgets.find(b=>b.id==='prov')!.archiveLe='2027-03-01';
    m.bb.liensProvisions=[{id:'p',echeanceCle:m.cle,mode:'non-provisionnee'}];
    const historique:AnnulationProvisionLocalisee={budgetId:'prov',lienId:'p',echeanceCle:m.cle,dateEffet:'2027-03-01'};
    localiser(m,'v',28000,fev(12));payer(m,'pay',60000,'2027-12-15',{direct:'A'});
    const options={...O,aujourdhui:'2027-12-20'};
    expect(calcul(m,options,[historique])).toMatchObject({etat:'a-verifier',resultat:null,motif:'sortie-non-ventilee'});
  });
  it('R7b : annulation d’une provision localisée sur A, facture payée depuis un AUTRE livret : réserve archivée intacte, charge ordinaire',()=>{
    const m=monde({jour:'12-15',facture:60000,comptes:['A','B']});m.bb.budgets.find(b=>b.id==='prov')!.archiveLe='2027-03-01';
    m.bb.liensProvisions=[{id:'p',echeanceCle:m.cle,mode:'non-provisionnee'}];m.ee.comptes![1]=livret('B',100000);
    const historique:AnnulationProvisionLocalisee={budgetId:'prov',lienId:'p',echeanceCle:m.cle,dateEffet:'2027-03-01'};
    localiser(m,'v',28000,fev(12));payer(m,'pay',60000,'2027-12-15',{direct:'B'});
    const options={...O,aujourdhui:'2027-12-20'};const r=ok(calcul(m,options,[historique]));
    expect(r.localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:28000}]);
    expect(compteA(r.resultat,'A')).toMatchObject({solde:28000,reserve:28000});expect(compteA(r.resultat,'B')).toMatchObject({solde:40000});
    expect(prov(r.resultat,11)).toMatchObject({archive:true,restant:28000});
  });
  it('R8 : sans le nouveau fait (absent ou liste vide) : le calcul d’E1 est inchangé, champ pour champ',()=>{
    const m=monde();localiser(m,'v',30000,fev(12));payer(m,'pay',28000,fev(20));       // facture payée depuis le compte courant, comme avant
    const sans=calcul(m);const vide=structuredClone(m);vide.ee.paiementsDepuisEpargne=[];
    expect(calcul(vide)).toEqual(sans);
    if(sans.etat==='calcule'){expect(sans.paiementsDirects).toBeUndefined();expect(Object.keys(sans.resultat.situationEpargne!)).not.toContain('paiementsDirectsPeriode');}
  });
  it('R8b : paiement direct d’une facture NON provisionnée depuis un livret sans réserve localisée : une seule charge, stock en baisse',()=>{
    const m=monde({jour:'12-15',facture:60000,comptes:['A','B']});m.bb.liensProvisions=[{id:'p',echeanceCle:m.cle,mode:'non-provisionnee'}];
    m.ee.comptes![0]=livret('A',100000);payer(m,'pay',60000,'2027-12-15',{direct:'A'});
    const options={...O,aujourdhui:'2027-12-20'};const r=ok(calcul(m,options)),t=temoin(m,options);
    expect(libres(r.resultat)).toEqual(libres(t));expect(compteA(r.resultat).solde).toBe(40000);expect(r.resultat.situationEpargne?.apportsPeriode).toBe(0);
  });
  it('R9 : économies du mois (R7.7) : un paiement direct n’est ni un apport libre ni une économie négative',()=>{
    const m=monde();localiser(m,'v',30000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});
    const s=ok(calcul(m)).resultat.situationEpargne!;
    expect(s).toMatchObject({misDeCotePeriode:30000,apportsPeriode:0,economiesPeriode:30000,paiementsDirectsPeriode:28000});
  });
  it('ordre de saisie indifférent : faits, liens et déplacements dans un ordre inversé donnent le même résultat',()=>{
    const m=monde({facture:60000,dotation:30000});localiser(m,'v1',20000,fev(12));localiser(m,'v2',40000,fev(14));
    payer(m,'p1',15000,fev(20),{direct:'A',solde:false});payer(m,'p2',45000,fev(25),{direct:'A'});
    const r=ok(calcul(m));const i=structuredClone(m);
    i.bb.deplacements!.reverse();i.liens.reverse();i.ff.versements!.reverse();i.ee.paiementsDepuisEpargne!.reverse();
    expect(ok(calcul(i))).toEqual(r);
  });
});
