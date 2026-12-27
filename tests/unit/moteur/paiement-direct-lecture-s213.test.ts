// Lot 2C-4, retour indépendant du 27 décembre : deux défauts de la LECTURE « mis de côté » (S-213) après un paiement direct.
// Écrit AVANT le correctif. Les attendus viennent des règles (une facture = un seul paiement ; rien d'incertain n'est présenté comme chiffré ;
// jamais de somme comptée deux fois) et des cas décrits par la relecture indépendante, jamais d'une sortie du moteur. Données fictives, centimes.
//
// Défaut 1 : deux faits « payé depuis l'épargne » qui désignent le MÊME versement, cités tous les deux dans un lien : la facture de 600,00 € était lue
//   deux fois (utilisé 1 200,00 €). Le paiement normalisé ne doit compter qu'UNE fois, quel que soit le nombre de références.
// Défaut 2 : le lien ne cite pas le paiement direct de SA facture alors que le livret contient aussi de l'argent ordinaire : le stock suffit, mais la
//   somme réellement consommée n'est pas prouvée, et la lecture annonçait un « surplus » de 550,00 € certain. Garde explicite `paiement-non-cite`.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargneEtMisesDeCote,
  type FaitsBudgets,type FaitsEpargne,type FaitsMoteur,type LienMiseDeCoteProvision,type MiseDeCoteProvision} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget} from './aides-budgets';
import {regle} from './aides';

const CLE_P='taxe@2027-12-15',CLE_Q='taxe2@2027-10-15';
const O={aujourdhui:'2027-12-20',jusquau:'2027-12-31'};
type Fait={id:string;versementId:string;compteId:string};
interface Param{
  depart?:number;                 // argent ordinaire déjà sur le livret A au 1er janvier
  premierMois?:number;            // premier mois (1..11) des 11 virements de 50,00 € de la provision p (le 12)
  q?:boolean;                     // deuxième provision q sur le même livret : facture de 300,00 € le 15 octobre, 6 virements de 50,00 € (le 14, de mars à août)
  datePayP?:string;datePayQ?:string;
  anticipeNonConfirme?:boolean;   // le paiement de p est déclaré par anticipation, non confirmé
  faits?:Fait[];
  comptesB?:boolean;              // un second livret B (ordinaire seulement)
  echeancePJour?:string;          // 'MM-JJ' de la facture de p (défaut 12-15)
}
function monde(p:Param={}){
  const jourP=p.echeancePJour??'12-15',cleP=`taxe@2027-${jourP}`;
  const ff:FaitsMoteur=faitsJeuDeDepart();
  ff.regles.push({...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-'+jourP}),categorie:'taxe'});
  ff.versements=[{id:'pay',echeanceCle:cleP,montant:60000,dateReelle:p.datePayP??`2027-${jourP}`,...(p.anticipeNonConfirme===true?{paiementAnticipe:{confirmation:null}}:{})}];
  ff.statuts=[{cle:cleP,complete:true}];
  const liensProv:NonNullable<FaitsBudgets['liensProvisions']>=[{id:'l',echeanceCle:cleP,mode:'provisionnee',budgetId:'p'}];
  const budgets=[...budgetsJeuDeDepart(),budget('p',5000,[])];
  const mois=(m:number,j:number)=>`2027-${String(m).padStart(2,'0')}-${String(j).padStart(2,'0')}`;
  const deplacements:NonNullable<FaitsBudgets['deplacements']>=[];
  for(let m=p.premierMois??1;m<=11;m++)deplacements.push({id:'v'+(m-1),date:mois(m,12),montant:5000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
  if(p.q===true){
    ff.regles.push({...regle('taxe2','charge','Autre taxe fictive',30000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe2'});
    ff.versements!.push({id:'pay2',echeanceCle:CLE_Q,montant:30000,dateReelle:p.datePayQ??'2027-10-15'});
    ff.statuts!.push({cle:CLE_Q,complete:true});
    liensProv.push({id:'l2',echeanceCle:CLE_Q,mode:'provisionnee',budgetId:'q'});budgets.push(budget('q',2500,[]));
    for(let m=3;m<=8;m++)deplacements.push({id:'w'+(m-3),date:mois(m,14),montant:5000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
  }
  const bb:FaitsBudgets={budgets,liensProvisions:liensProv,deplacements};
  const comptes:FaitsEpargne['comptes']=[{id:'A',libelle:'Livret fictif A',mode:'virements',soldes:[{id:'sA',date:'2027-01-01',rang:1,montant:p.depart??100000}],reserves:[]}];
  if(p.comptesB===true)comptes.push({id:'B',libelle:'Livret fictif B',mode:'virements',soldes:[{id:'sB',date:'2027-01-01',rang:1,montant:100000}],reserves:[]});
  const ee:FaitsEpargne={comptes,paiementsDepuisEpargne:p.faits??[{id:'pd',versementId:'pay',compteId:'A'}]};
  const idsP=deplacements.filter(d=>d.id.startsWith('v')).map(d=>d.id),idsQ=deplacements.filter(d=>d.id.startsWith('w')).map(d=>d.id);
  return {ff,bb,ee,idsP,idsQ};
}
type Monde=ReturnType<typeof monde>;
const lire=(m:Monde,liens:LienMiseDeCoteProvision[],o=O)=>
  calculerBilansAvecEpargneEtMisesDeCote(structuredClone(m.ff),structuredClone(m.bb),{},structuredClone(m.ee),o,structuredClone(liens));
const lienP=(m:Monde,paiementIds?:string[]):LienMiseDeCoteProvision=>({budgetId:'p',compteId:'A',mouvementIds:m.idsP,...(paiementIds===undefined?{}:{paiementIds})});
const lienQ=(m:Monde,paiementIds?:string[]):LienMiseDeCoteProvision=>({budgetId:'q',compteId:'A',mouvementIds:m.idsQ,...(paiementIds===undefined?{}:{paiementIds})});
const prov=(r:{provisions:MiseDeCoteProvision[]},id='p')=>r.provisions.find(x=>x.budgetId===id)!;
const motifs=(x:MiseDeCoteProvision)=>x.motifs as string[];
const soldeA=(r:ReturnType<typeof lire>)=>r.resultat.situationEpargne!.comptes.find(c=>c.id==='A')!.solde;
const doublon=():Fait[]=>[{id:'pd',versementId:'pay',compteId:'A'},{id:'pd2',versementId:'pay',compteId:'A'}];

describe('Défaut 1 : un même paiement désigné par plusieurs faits ne compte qu’une fois dans la lecture « mis de côté »',()=>{
  const attendu={misDeCote:55000,utilise:60000,misDeCoteApresPaiements:0,excedentPaye:5000,reserve:0,manque:0,surplus:0,etat:'chiffre',motifs:[]};
  it('deux références vers le même versement de 600,00 € dans un seul lien : utilisé 600,00 € (jamais 1 200,00 €), un seul paiement lu',()=>{
    const m=monde({faits:doublon()}),r=lire(m,[lienP(m,['pd','pd2'])]);
    expect(prov(r)).toMatchObject(attendu);
    expect(prov(r).paiementsRealises).toHaveLength(1);expect(prov(r).paiementsRealises![0]).toMatchObject({date:'2027-12-15',montant:60000});
    expect(soldeA(r)).toBe(95000);                                                                   // 1 000,00 + 550,00 − 600,00 : le livret n'est débité qu'une fois
    expect(r.resultat.situationEpargne!.avertissements.map(a=>a.code)).toContain('paiement-direct-duplique');   // le doublon reste signalé
  });
  it('ordre inverse des références : même lecture',()=>{
    const m=monde({faits:doublon()});
    expect(prov(lire(m,[lienP(m,['pd2','pd'])]))).toMatchObject(attendu);
  });
  it('une seule référence vers l’un des deux faits : même lecture (le paiement est le même)',()=>{
    const m=monde({faits:doublon()});
    expect(prov(lire(m,[lienP(m,['pd'])]))).toMatchObject(attendu);
    expect(prov(lire(m,[lienP(m,['pd2'])]))).toMatchObject(attendu);
  });
  it('trois faits, références répétées et mélangées : toujours un seul paiement',()=>{
    const m=monde({faits:[...doublon(),{id:'pd3',versementId:'pay',compteId:'A'}]});
    const p=prov(lire(m,[lienP(m,['pd3','pd','pd2','pd'])]));
    expect(p).toMatchObject(attendu);expect(p.paiementsRealises).toHaveLength(1);
  });
  it('même paiement cité par deux liens (références différentes) : réutilisé, les deux lectures à vérifier, jamais 1 200,00 €',()=>{
    const m=monde({faits:doublon(),q:true});
    const r=lire(m,[lienP(m,['pd']),lienQ(m,['pd2'])]);
    for(const id of ['p','q']){
      const x=prov(r,id);
      expect(x.etat).toBe('a-verifier');expect(motifs(x)).toContain('paiement-reutilise');
      expect(x.utilise).toBeNull();expect(x.surplus).toBeNull();
    }
  });
  it('doublon déclaré pour deux comptes différents : le compte du paiement n’est pas deviné, lecture à vérifier',()=>{
    const m=monde({faits:[{id:'pd',versementId:'pay',compteId:'A'},{id:'pd2',versementId:'pay',compteId:'B'}],comptesB:true});
    const p=prov(lire(m,[lienP(m,['pd','pd2'])]));
    expect(p.etat).toBe('a-verifier');expect(motifs(p)).toContain('paiement-incompatible');expect(p.utilise).toBeNull();
  });
  it('sans doublon : la lecture est celle du premier envoi (caractérisation)',()=>{
    const m=monde(),p=prov(lire(m,[lienP(m,['pd'])]));
    expect(p).toMatchObject({...attendu,paiementsRealises:[{id:'paiement-direct:pd',date:'2027-12-15',montant:60000}]});
  });
});

describe('Défaut 2 : un paiement direct réalisé que le lien ne cite pas rend la lecture « à vérifier », même si le livret contient assez',()=>{
  it('1 000,00 € ordinaires, 550,00 € mis de côté, 600,00 € payés depuis le livret, lien sans citation : stock 950,00 €, mais aucun chiffre',()=>{
    const m=monde({depart:100000}),r=lire(m,[lienP(m)]),p=prov(r);
    expect(soldeA(r)).toBe(95000);                                                                   // le stock, lui, est bien démontré
    expect(p.etat).toBe('a-verifier');expect(motifs(p)).toContain('paiement-non-cite');
    expect(p).toMatchObject({misDeCote:null,manque:null,surplus:null});
  });
  it('lien avec une liste de citations VIDE : même garde (une liste vide ne cite rien)',()=>{
    const m=monde({depart:100000}),p=prov(lire(m,[lienP(m,[])]));
    expect(p.etat).toBe('a-verifier');expect(motifs(p)).toContain('paiement-non-cite');
    expect(p.utilise).toBeNull();expect(p.surplus).toBeNull();
  });
  it('le même monde avec la citation : lecture chiffrée et fiable (550,00 € mis de côté, 600,00 € utilisés, 50,00 € payés au-delà)',()=>{
    const m=monde({depart:100000}),p=prov(lire(m,[lienP(m,['pd'])]));
    expect(p).toMatchObject({etat:'chiffre',misDeCote:55000,utilise:60000,misDeCoteApresPaiements:0,excedentPaye:5000,surplus:0,manque:0,motifs:[]});
  });
  it('acompte cité, solde payé du même livret non cité : à vérifier',()=>{
    const m=monde({depart:100000});m.ff.versements=[{id:'ac',echeanceCle:CLE_P,montant:20000,dateReelle:'2027-11-20'},{id:'pay',echeanceCle:CLE_P,montant:40000,dateReelle:'2027-12-15'}];
    m.ee.paiementsDepuisEpargne=[{id:'pdac',versementId:'ac',compteId:'A'},{id:'pd',versementId:'pay',compteId:'A'}];
    const cite=prov(lire(m,[lienP(m,['pdac','pd'])])),partiel=prov(lire(m,[lienP(m,['pdac'])]));
    expect(cite).toMatchObject({etat:'chiffre',utilise:60000});expect(motifs(cite)).not.toContain('paiement-non-cite');
    expect(partiel.etat).toBe('a-verifier');expect(motifs(partiel)).toContain('paiement-non-cite');
  });
  it('deux provisions sur le même livret : la garde ne touche que la provision dont la facture n’est pas citée, l’autre lecture reste valable et inchangée',()=>{
    const m=monde({depart:300000,q:true});
    m.ee.paiementsDepuisEpargne=[{id:'pd',versementId:'pay',compteId:'A'},{id:'pd2',versementId:'pay2',compteId:'A'}];
    const r=lire(m,[lienP(m),lienQ(m,['pd2'])]);
    expect(prov(r,'p').etat).toBe('a-verifier');expect(motifs(prov(r,'p'))).toContain('paiement-non-cite');
    expect(prov(r,'q')).toMatchObject({etat:'chiffre',misDeCote:30000,utilise:30000,misDeCoteApresPaiements:0,excedentPaye:0,motifs:[]});
    // l'inverse : p cité, q non cité
    const s=lire(m,[lienP(m,['pd']),lienQ(m)]);
    expect(prov(s,'q').etat).toBe('a-verifier');expect(motifs(prov(s,'q'))).toContain('paiement-non-cite');
    expect(prov(s,'p')).toMatchObject({etat:'chiffre',utilise:60000,motifs:[]});
    // la lecture valable de q est la même que si le paiement de p n'avait jamais été déclaré
    const sans=monde({depart:300000,q:true});sans.ee.paiementsDepuisEpargne=[{id:'pd2',versementId:'pay2',compteId:'A'}];
    expect(prov(r,'q')).toEqual(prov(lire(sans,[lienP(sans),lienQ(sans,['pd2'])]),'q'));
  });
  it('paiement d’une autre provision non cité alors que la facture de CETTE provision n’est pas payée du livret : lecture inchangée',()=>{
    const m=monde({depart:300000,q:true});m.ee.paiementsDepuisEpargne=[{id:'pd2',versementId:'pay2',compteId:'A'}];
    const r=lire(m,[lienP(m),lienQ(m)]);
    expect(prov(r,'q').etat).toBe('a-verifier');expect(motifs(prov(r,'q'))).toContain('paiement-non-cite');
    const sans=monde({depart:300000,q:true});delete sans.ee.paiementsDepuisEpargne;
    expect(prov(r,'p')).toEqual(prov(lire(sans,[lienP(sans),lienQ(sans)]),'p'));
  });
  it('paiement AVANT le premier virement rattaché : il n’a pas pu consommer ces virements, la lecture n’est pas annulée',()=>{
    const m=monde({depart:100000,premierMois:4,echeancePJour:'03-15'});         // facture de mars payée le 15/03, premiers virements le 12/04
    const r=lire(m,[lienP(m)]),p=prov(r);
    expect(p.etat).toBe('chiffre');expect(motifs(p)).not.toContain('paiement-non-cite');
    const sans=monde({depart:100000,premierMois:4,echeancePJour:'03-15'});delete sans.ee.paiementsDepuisEpargne;
    expect({...p}).toEqual(prov(lire(sans,[lienP(sans)])));
  });
  it('paiement le jour du premier virement ou après : garde',()=>{
    const m=monde({depart:100000,premierMois:4,echeancePJour:'04-12'});         // facture et premier virement le 12/04 : l'ordre du jour est inconnu → garde
    const p=prov(lire(m,[lienP(m)]));
    expect(p.etat).toBe('a-verifier');expect(motifs(p)).toContain('paiement-non-cite');
  });
  it('paiement daté après le calcul (prévu) ou déclaré par anticipation non confirmé : rien n’est consommé, lecture inchangée',()=>{
    for(const cas of ['futur','anticipe'] as const){
      const m=cas==='futur'?monde({depart:100000,datePayP:'2027-12-28'}):monde({depart:100000,anticipeNonConfirme:true});
      const avec=prov(lire(m,[lienP(m)])),sans=monde(cas==='futur'?{depart:100000,datePayP:'2027-12-28'}:{depart:100000,anticipeNonConfirme:true});delete sans.ee.paiementsDepuisEpargne;
      expect(avec.etat,cas).toBe('chiffre');expect(motifs(avec),cas).not.toContain('paiement-non-cite');
      expect(avec,cas).toEqual(prov(lire(sans,[lienP(sans)])));
    }
  });
  it('paiement depuis un AUTRE livret que celui du lien : la lecture du livret du lien n’est pas annulée',()=>{
    const m=monde({depart:100000,comptesB:true,faits:[{id:'pd',versementId:'pay',compteId:'B'}]});
    const p=prov(lire(m,[lienP(m)]));
    expect(p.etat).toBe('chiffre');expect(motifs(p)).not.toContain('paiement-non-cite');expect(p.misDeCote).toBe(55000);
  });
  it('doublon déclaré sur deux livrets, lien sans citation : le livret débité n’est pas connu, donc garde (jamais un chiffre)',()=>{
    const m=monde({depart:100000,comptesB:true,faits:[{id:'pd',versementId:'pay',compteId:'A'},{id:'pd2',versementId:'pay',compteId:'B'}]});
    const p=prov(lire(m,[lienP(m)]));
    expect(p.etat).toBe('a-verifier');expect(motifs(p)).toContain('paiement-non-cite');
  });
  it('anciens motifs conservés : stock insuffisant ET paiement non cité gardent `stock-a-verifier`',()=>{
    const m=monde({depart:5000}),p=prov(lire(m,[lienP(m)]));
    expect(p.etat).toBe('a-verifier');expect(motifs(p)).toContain('stock-a-verifier');
  });
  it('sans aucun fait de paiement direct : lecture d’avant, champ pour champ (aucun motif nouveau)',()=>{
    const m=monde({depart:100000});delete m.ee.paiementsDepuisEpargne;
    const p=prov(lire(m,[lienP(m)]));
    expect(p).toMatchObject({etat:'chiffre',misDeCote:55000,reserve:0,manque:0,surplus:55000,motifs:[]});
    for(const cle of ['utilise','misDeCoteApresPaiements','excedentPaye','paiementsRealises','paiementsNonRealises'])expect(Object.keys(p)).not.toContain(cle);
  });
});
