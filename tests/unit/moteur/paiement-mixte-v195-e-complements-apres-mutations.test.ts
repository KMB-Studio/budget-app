// Mission V1.95 : tests COMPLÉMENTAIRES, écrits APRÈS le code, pour des mutations qui avaient survécu aux tests A à D (voir mutations-v195 dans le ZIP).
// Chaque test désigne la mutation qu'il tue. Aucun ancien test n'est modifié ; aucun test de ce fichier n'a été écrit avant le code.
// Oracles : arithmétique à la main en centimes, égalité avec le même monde sans le fait, entrées inchangées.
import {describe,expect,it} from 'vitest';
import {AU10MARS,O,ajouterProvision2,attribuer,calcul,confirmer,destination,deuxLivretsCouverts,fev,general,libres,localiser,mars,mixte,monde,payer,prov,rb,reliquat,type Calcul,type Mon} from './aides-paiement-v195';
import {regle} from './aides';
import {declaration} from './aides-report';
import {calculerBilansAvecEpargne} from '../../../src/engine/index';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif});
const J=(x:unknown)=>JSON.stringify(x);
const stock=(r:ReturnType<typeof ok>,id='A')=>r.resultat.situationEpargne!.comptes.find(c=>c.id===id)!.solde;
const inconnus=(r:ReturnType<typeof ok>)=>(r.remboursementsADestinationInconnue??[]).map(x=>x.remboursementId);
const lignes=(r:ReturnType<typeof ok>)=>r.resultat.periodes.flatMap(p=>p.budgets.deplacements.couverturesParEpargne??[]).map(c=>[c.compteId,c.date,c.montant,c.rendu]);
/** Une facture de 280,00 € payée EN ENTIER par la réserve localisée sur le livret A : aucun paiement mixte, aucune confirmation (le monde de V1.89). */
const toutLocalise=():Mon=>{const m=monde({facture:28000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});return m;};

describe('V1.95 E (après le code) : conditions du correctif A',()=>{
  it('E-1 [A7] : un remboursement ANTICIPÉ mais CONFIRMÉ, reçu en mars, n’est pas admis (règle de V1.93 : jamais anticipé) : « à vérifier » (K7), jamais un calcul',()=>{
    const m=mixte();m.bb.remboursements=[{id:'rmb',date:mars(5),montant:10000,echeanceCle:m.cle,paiementAnticipe:{confirmation:{faiteLe:mars(5),montant:10000,dateDuFait:mars(5),revisionFinanciere:2},revisionFinanciere:2}}];
    garde(calcul(m,AU10MARS),'provision-non-verifiable');   // une garde d'avant, K7 : jamais un calcul
  });
});

describe('V1.95 E (après le code) : conditions du correctif B',()=>{
  it('E-2 [B3] : une réserve RECONSTITUÉE le jour même du reliquat (nouveau versement localisé le 20 février) : le reliquat n’est pas « démontré épuisé » : pas de garde « à confirmer » (comportement d’avant)',()=>{
    const m=reliquat({confirme:false});localiser(m,'v2',5000,fev(20));
    const r=calcul(m,O);expect(r).not.toMatchObject({etat:'a-verifier',motif:'paiement-ordinaire-a-confirmer'});
  });
});

describe('V1.95 E (après le code) : conditions du correctif C',()=>{
  it('E-3 [C11] : le remboursement est REDATÉ plus tôt (5 mars → 3 mars) après le fait : le fait est périmé (incompatible), le stock reste 80,00 €',()=>{
    const m=mixte();rb(m,'rmb1',mars(5),10000);destination(m,'dst1','rmb1','A');m.bb.remboursements![0]!.date=mars(3);
    const r=ok(calcul(m,AU10MARS));expect(stock(r)).toBe(8000);
    expect(r.resultat.situationEpargne!.avertissements.filter(a=>a.code==='remboursement-destination-incompatible')).toHaveLength(1);
  });
  it('E-4 [C18, C19] : une SECONDE facture, payée du compte courant (jamais depuis un livret) et remboursée, n’est jamais « destination inconnue », même si une autre facture est payée depuis le livret',()=>{
    const m=mixte();m.ff.regles.push({...regle('taxe3','charge','Autre facture fictive',20000,{type:'annuelle',ancrage:'2020-02-25'}),categorie:'taxe3'});
    payer(m,'q1',20000,fev(25),{cle:'taxe3@2027-02-25'});
    rb(m,'rmb1',mars(5),10000);destination(m,'dst1','rmb1','A');
    m.bb.remboursements!.push({id:'rq',date:mars(6),montant:5000,echeanceCle:'taxe3@2027-02-25'});
    const r=ok(calcul(m,AU10MARS));expect(inconnus(r)).toEqual([]);expect(stock(r)).toBe(18000);
    // le même monde sans le fait de destination du premier remboursement : seul LUI est inconnu
    const sans=mixte();sans.ff.regles.push(...m.ff.regles.slice(-1));payer(sans,'q1',20000,fev(25),{cle:'taxe3@2027-02-25'});rb(sans,'rmb1',mars(5),10000);sans.bb.remboursements!.push({id:'rq',date:mars(6),montant:5000,echeanceCle:'taxe3@2027-02-25'});
    expect(inconnus(ok(calcul(sans,AU10MARS)))).toEqual(['rmb1']);
  });
  it('E-5 [C21] : un remboursement PRÉVU (20 mars, calcul le 10 mars) d’une facture payée depuis le livret n’est pas « destination inconnue » (rien n’a été perçu)',()=>{
    const m=toutLocalise();rb(m,'rmb1',mars(20),5000);
    const r=ok(calcul(m,AU10MARS));expect(inconnus(r)).toEqual([]);
    const reel=toutLocalise();rb(reel,'rmb1',mars(5),5000);expect(inconnus(ok(calcul(reel,AU10MARS)))).toEqual(['rmb1']);   // le même, reçu : inconnu
  });
  it('E-6 [C27] : sans aucun remboursement, ou avec un fait de destination, le champ « destination inconnue » est ABSENT du résultat (rien de nouveau dans les mondes d’avant)',()=>{
    expect('remboursementsADestinationInconnue' in ok(calcul(mixte(),AU10MARS))).toBe(false);
    const m=mixte();rb(m,'rmb1',mars(5),10000);destination(m,'dst1','rmb1','A');expect('remboursementsADestinationInconnue' in ok(calcul(m,AU10MARS))).toBe(false);
  });
  it('E-7 [C7] : un remboursement ANTÉRIEUR au début du suivi (20 décembre 2026) et son fait de destination : stock du livret inchangé (le solde déclaré le 1er janvier le contient déjà)',()=>{
    const m=mixte();m.ff.regles.push({...regle('taxe3','charge','Facture de décembre fictive',20000,{type:'annuelle',ancrage:'2020-12-10'}),categorie:'taxe3'});
    m.bb.remboursements=[{id:'rz',date:'2026-12-20',montant:5000,echeanceCle:'taxe3@2026-12-10'}];
    const sans=ok(calcul(m,AU10MARS));destination(m,'dst1','rz','A');const r=ok(calcul(m,AU10MARS));
    expect(stock(r)).toBe(stock(sans));expect(J(r.resultat.situationEpargne)).toBe(J(sans.resultat.situationEpargne));
  });
  it('E-12 [C23] : un remboursement perçu le jour même d’un solde déclaré : le stock suit la règle des autres entrées (inconnu le jour même, +100 € après la veille, absorbé le lendemain) ; jamais une « origine indéterminée » (un remboursement n’ouvre aucune origine)',()=>{
    const stocks:Record<string,number|null>={};const codes:Record<string,string[]>={};
    for(const [nom,decl] of [['sans',null],['meme-jour',mars(5)],['lendemain',mars(6)],['veille',mars(4)]] as const){
      const m=monde({facture:30000,depart:10000});payer(m,'pay',30000,fev(20));rb(m,'rmb1',mars(5),10000);destination(m,'dst1','rmb1','A');
      if(decl!==null)m.ee.comptes![0]!.soldes.push({id:'s2',date:decl,rang:2,montant:15000});
      const g=general(m,AU10MARS);stocks[nom]=g.situationEpargne!.comptes[0]!.solde;codes[nom]=g.situationEpargne!.avertissements.map(a=>a.code);
    }
    expect(stocks).toEqual({sans:20000,'meme-jour':null,lendemain:15000,veille:25000});
    expect(codes).toEqual({sans:[],'meme-jour':['stock-ambigu','ordre-mouvement-solde'],lendemain:[],veille:[]});
  });
  it('E-13 [C23] : un remboursement perçu le jour d’une déclaration « il me reste » : aucun « ordre-declaration-mouvement » pour lui (un remboursement n’est pas un déplacement) ; le stock est celui du remboursement perçu',()=>{
    const m=monde({facture:30000,depart:10000});payer(m,'pay',30000,fev(20));rb(m,'rmb1',mars(5),10000);destination(m,'dst1','rmb1','A');
    const decl={declarations:[declaration('d2','2027-02-01',18232,0,{faiteLe:mars(5)+'T23:59:00Z'})]};
    const r=calculerBilansAvecEpargne(structuredClone(m.ff),structuredClone(m.bb),decl,structuredClone(m.ee),AU10MARS);
    expect(r.situationEpargne!.avertissements.filter(a=>String(a.code)==='ordre-declaration-mouvement')).toEqual([]);expect(r.situationEpargne!.comptes[0]!.solde).toBe(20000);
  });
});

describe('V1.95 E (après le code) : conditions du correctif D',()=>{
  it('E-8 [D4] : un livret dont la couverture a DÉJÀ été entièrement rendue (preuve « 50 € de A » le 24 février) n’est pas un livret « à départager » : le second remboursement (26 février, 10 €) défait B sans rien demander',()=>{
    const m=deuxLivretsCouverts();rb(m,'rmb1',fev(24),33000);attribuer(m,'att1','rmb1',{A:5000});rb(m,'rmb2',fev(26),1000);
    const r=ok(calcul(m,O));expect(lignes(r)).toEqual([['B','2027-02-20',2000,1000],['A','2027-02-22',0,5000]]);
  });
  it('E-9 [D15] : une preuve explicite alors qu’AUCUNE localisation n’est réalisée (la seule est prévue le 20 mars) : incohérente (jamais ignorée en silence) ; sans la preuve, calculé',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,mars(20));payer(m,'pay',30000,fev(20));rb(m,'rmb1',mars(5),10000);
    ok(calcul(m,AU10MARS));attribuer(m,'att1','rmb1',{A:1000});garde(calcul(m,AU10MARS),'paiement-mixte-attribution-incoherente');
  });
  it('E-10 [D16] : une preuve explicite quand le paiement du livret B ne consomme aucune réserve localisée (la seule localisation, d’une autre provision, est sur A) : incohérente ; sans la preuve, calculé',()=>{
    const m=monde({facture:30000,depart:10000,comptes:['A','B']});ajouterProvision2(m,7500);localiser(m,'v2',15000,fev(14),'A','prov2');payer(m,'pay',30000,fev(20),{direct:'B'});rb(m,'rmb1',mars(5),5000);
    ok(calcul(m,AU10MARS));attribuer(m,'att1','rmb1',{B:1000});garde(calcul(m,AU10MARS),'paiement-mixte-attribution-incoherente');
  });
  it('E-11 [D20] : une preuve explicite d’un remboursement PRÉVU (20 mars, calcul le 10 mars) est sans effet, comme le remboursement : même résultat que sans la preuve',()=>{
    const sans=toutLocalise();rb(sans,'rmb1',mars(20),5000);const avec=toutLocalise();rb(avec,'rmb1',mars(20),5000);attribuer(avec,'att1','rmb1',{A:1000});
    expect(J(ok(calcul(avec,AU10MARS)).resultat)).toBe(J(ok(calcul(sans,AU10MARS)).resultat));
  });
});
void [confirmer,libres,prov];
