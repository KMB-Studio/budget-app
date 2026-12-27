// Mission V1.95, correctif D : « Plusieurs livrets, attribution non démontrée ». Écrit AVANT le code.
// Décision validée : quand une facture est financée par des parts ORDINAIRES de livrets DISTINCTS et qu'un remboursement doit rendre une partie seulement de ces parts, le moteur ne choisit jamais
// « le dernier paiement d'abord » entre livrets : « à vérifier », précision demandée, rien d'inventé, aucune autre réserve touchée. Une preuve EXPLICITE (fait `attributionsRemboursement`, par livret, distincte du compte
// crédité) lève le doute : seule la part effectivement financée est rendue. Quand il n'y a rien à choisir (rien à rendre aux livrets, ou tout), ou qu'un seul livret est concerné (aucun impact physique, aucune
// nouvelle convention), le calcul d'avant est conservé tel quel. Oracles : arithmétique à la main en centimes ; les chiffres du monde sans fait (sonde du moteur V1.93 : février 182,32 €) ; conservation par livret.
// Monde : p1 140 € (A, localisé), p2 170 € (B : 140 € localisés + 30 € ordinaires), p3 50 € (A, 50 € ordinaires) ; provision 280 €, épargne ordinaire 80 € (B 30 €, A 50 €). Remboursement du 25 février : au-delà
// de 280 €, l'excédent x = R − 280 € défait l'épargne ordinaire, de 0 à 80 €.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecLocalisationsProvisions} from '../../../src/engine/index';
import {AU10MARS,O,attribuer,calcul,deuxLivretsCouverts,destination,fev,figer,libres,mars,memeCompteCouvert,rb,type Calcul,type Mon} from './aides-paiement-v195';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif});
const J=(x:unknown)=>JSON.stringify(x);
const PRECISER='paiement-mixte-attribution-a-preciser',INCOHERENTE='paiement-mixte-attribution-incoherente',INVALIDE='paiement-mixte-attribution-invalide';
const lignes=(r:ReturnType<typeof ok>)=>r.resultat.periodes.flatMap(p=>p.budgets.deplacements.couverturesParEpargne??[]).map(c=>[c.compteId,c.date,c.montant,c.rendu]);
const stock=(r:ReturnType<typeof ok>,id:string)=>r.resultat.situationEpargne!.comptes.find(c=>c.id===id)!.solde;
/** Le monde avec un remboursement du 25 février (montant en centimes) et, si demandé, la preuve par livret. */
const avec=(f:()=>Mon,montant:number,preuve?:Record<string,number>)=>{const m=f();rb(m,'rmb1',fev(25),montant);if(preuve!==undefined)attribuer(m,'att1','rmb1',preuve);return m;};
/** Le financement ordinaire déclaré : A 50,00 € (p3), B 30,00 € (p2). */
const DECLARE:Record<string,number>={A:5000,B:3000};
const SANS=[['B','2027-02-20',3000,0],['A','2027-02-22',5000,0]];

describe('V1.95 D : rien à choisir entre les livrets → le calcul d’avant est conservé',()=>{
  it('D-1 : remboursement de 100 € (dans la part de la provision, rien rendu à l’épargne ordinaire) : calculé sans fait, couvertures intactes, février 42,32 €',()=>{
    const r=ok(calcul(avec(deuxLivretsCouverts,10000),O));
    expect(lignes(r)).toEqual(SANS);expect(libres(r.resultat).slice(0,3)).toEqual([18232,4232,18232]);
    expect(r.resultat.periodes.every(p=>p.budgets.equation==null||p.budgets.equation.juste)).toBe(true);
  });
  it('D-2 : remboursement de 360 € = tout (280 € de provision + 80 € d’épargne ordinaire) : les deux livrets sont rendus en entier, l’ordre ne change rien : calculé sans fait',()=>{
    const r=ok(calcul(avec(deuxLivretsCouverts,36000),O));
    expect(lignes(r)).toEqual([['B','2027-02-20',0,3000],['A','2027-02-22',0,5000]]);expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,18232]);
  });
  it('D-3 : UN SEUL livret (A) porte deux couvertures de 20 € et 50 € : remboursement de 300 € (20 € à rendre) : aucun impact physique, aucune nouvelle convention : la couverture la plus récente d’abord, comme avant, sans garde',()=>{
    const r=ok(calcul(avec(memeCompteCouvert,30000),O));
    expect(lignes(r)).toEqual([['A','2027-02-20',2000,0],['A','2027-02-22',3000,2000]]);expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,18232]);
  });
  it('D-4 : remboursement reçu un AUTRE mois (5 mars) : rien n’est rendu aux livrets (règle du mois), aucune attribution à demander : calculé, couvertures intactes, mars +300 €',()=>{
    const m=deuxLivretsCouverts();rb(m,'rmb1',mars(5),30000);const r=ok(calcul(m,AU10MARS));
    const sans=ok(calcul(deuxLivretsCouverts(),AU10MARS));
    expect(lignes(r)).toEqual(SANS);expect(libres(r.resultat)[2]).toBe(libres(sans.resultat)[2]!+30000);expect(libres(r.resultat)[1]).toBe(libres(sans.resultat)[1]);
  });
  it('D-5 : l’ordre inconnu d’un même jour entre deux livrets (p2 depuis B et p3 depuis A le 20 février) garde sa garde d’avant, avec ou sans remboursement ni preuve',()=>{
    for(const f of [()=>deuxLivretsCouverts({p3Jour:20}),()=>avec(()=>deuxLivretsCouverts({p3Jour:20}),30000),()=>avec(()=>deuxLivretsCouverts({p3Jour:20}),30000,{A:2000})])
      garde(calcul(f(),O),'ordre-paiement-meme-jour');
  });
});

describe('V1.95 D : attribution non démontrée entre livrets distincts → « à vérifier », précision demandée',()=>{
  it('D-6 : remboursement de 300 € (20 € à rendre à l’épargne ordinaire de A ou de B) : AUCUNE répartition « dernier paiement d’abord » : à vérifier ; idem 330 €, 280,01 € et 359,99 €',()=>{
    for(const montant of [28001,30000,33000,35999]) garde(calcul(avec(deuxLivretsCouverts,montant),O),PRECISER);
  });
  it('D-7 : le compte réellement crédité ne lève jamais le doute : remboursement de 300 € perçu sur A (ou B, ou le courant) : toujours « à vérifier » tant que l’attribution n’est pas démontrée',()=>{
    for(const compte of ['A','B',null]){const m=avec(deuxLivretsCouverts,30000);destination(m,'d1','rmb1',compte);garde(calcul(m,O),PRECISER);}
  });
});

describe('V1.95 D : une preuve explicite lève le doute : seule la part effectivement financée est rendue',()=>{
  it('D-9 : remboursement de 300 € : preuve « 20 € de A » ; « 20 € de B » ; « 10 € de A et 10 € de B » : chaque livret rend exactement sa part, le reste libre ne dépend pas de l’attribution (février 182,32 €)',()=>{
    const cas:[Record<string,number>,unknown[][]][]=[
      [{A:2000},[['B','2027-02-20',3000,0],['A','2027-02-22',3000,2000]]],
      [{B:2000},[['B','2027-02-20',1000,2000],['A','2027-02-22',5000,0]]],
      [{A:1000,B:1000},[['B','2027-02-20',2000,1000],['A','2027-02-22',4000,1000]]],
    ];
    for(const [preuve,attendu] of cas){
      const r=ok(calcul(avec(deuxLivretsCouverts,30000,preuve),O));
      expect(lignes(r),J(preuve)).toEqual(attendu);expect(libres(r.resultat).slice(0,3),J(preuve)).toEqual([18232,18232,18232]);
      expect(r.resultat.periodes.every(p=>p.budgets.equation==null||p.budgets.equation.juste)).toBe(true);
    }
  });
  it('D-10 : remboursement de 330 € (50 € à rendre) : « 50 € de A » ou « 30 € de B + 20 € de A » ; conservation par livret : montant + rendu = part ordinaire déclarée (A 50 €, B 30 €), la somme rendue est exactement l’excédent',()=>{
    const cas:[Record<string,number>,unknown[][]][]=[
      [{A:5000},[['B','2027-02-20',3000,0],['A','2027-02-22',0,5000]]],
      [{B:3000,A:2000},[['B','2027-02-20',0,3000],['A','2027-02-22',3000,2000]]],
    ];
    for(const [preuve,attendu] of cas){
      const r=ok(calcul(avec(deuxLivretsCouverts,33000,preuve),O));expect(lignes(r),J(preuve)).toEqual(attendu);
      const parLivret:Record<string,number>={};for(const [c,,montant,rendu] of lignes(r) as [string,string,number,number][])parLivret[c]=(parLivret[c]??0)+montant+rendu;
      expect(parLivret).toEqual(DECLARE);expect((lignes(r) as number[][]).reduce((s,l)=>s+l[3]!,0)).toBe(33000-28000);
    }
  });
  it('D-11 : le compte crédité et l’attribution sont deux faits distincts : 300 € perçus sur A, attribués à B : stock A 150 + 300 €, B inchangé 170 €, couverture de B rendue ; et inversement ; stocks identiques avec ou sans preuve',()=>{
    const m=avec(deuxLivretsCouverts,30000,{B:2000});destination(m,'d1','rmb1','A');const r=ok(calcul(m,O));
    expect([stock(r,'A'),stock(r,'B')]).toEqual([45000,17000]);expect(lignes(r)).toEqual([['B','2027-02-20',1000,2000],['A','2027-02-22',5000,0]]);
    const n=avec(deuxLivretsCouverts,30000,{A:2000});destination(n,'d1','rmb1','B');const q=ok(calcul(n,O));
    expect([stock(q,'A'),stock(q,'B')]).toEqual([15000,47000]);expect(lignes(q)).toEqual([['B','2027-02-20',3000,0],['A','2027-02-22',3000,2000]]);
    const c=avec(deuxLivretsCouverts,30000,{A:2000});destination(c,'d1','rmb1',null);const k=ok(calcul(c,O));expect([stock(k,'A'),stock(k,'B')]).toEqual([15000,17000]);   // reçu sur le compte courant
    expect(libres(r.resultat)).toEqual(libres(q.resultat));expect(libres(q.resultat)).toEqual(libres(k.resultat));
  });
  it('D-12 : deux remboursements le même jour : la preuve doit couvrir TOUS ceux du jour ; 100 € (rien à rendre : preuve vide) + 200 € (20 € de A) → calculé ; la preuve d’un seul des deux → incohérente',()=>{
    const m=deuxLivretsCouverts();rb(m,'rmb1',fev(25),10000);rb(m,'rmb2',fev(25),20000);
    attribuer(m,'a1','rmb1',{});attribuer(m,'a2','rmb2',{A:2000});
    const r=ok(calcul(m,O));expect(lignes(r)).toEqual([['B','2027-02-20',3000,0],['A','2027-02-22',3000,2000]]);
    const n=deuxLivretsCouverts();rb(n,'rmb1',fev(25),10000);rb(n,'rmb2',fev(25),20000);attribuer(n,'a2','rmb2',{A:2000});garde(calcul(n,O),INCOHERENTE);
  });
});

describe('V1.95 D : preuve incohérente ou périmée → à vérifier, jamais appliquée',()=>{
  it('D-13 : somme ≠ excédent (30 € au lieu de 20 €, 10 € au lieu de 20 €) ; part au-delà de la couverture du livret (B 50 € pour 30 €) ; preuve d’un remboursement qui n’a rien à rendre : incohérente',()=>{
    garde(calcul(avec(deuxLivretsCouverts,30000,{A:3000}),O),INCOHERENTE);
    garde(calcul(avec(deuxLivretsCouverts,30000,{A:1000}),O),INCOHERENTE);
    garde(calcul(avec(deuxLivretsCouverts,33000,{B:5000}),O),INCOHERENTE);
    garde(calcul(avec(deuxLivretsCouverts,10000,{A:1000}),O),INCOHERENTE);
    garde(calcul(avec(deuxLivretsCouverts,36000,{A:2000,B:2000}),O),INCOHERENTE);
  });
  it('D-14 : la preuve ne sert à rien pour un remboursement reçu un autre mois (rien n’est rendu aux livrets) : incohérente ; sans la preuve, calculé',()=>{
    const m=deuxLivretsCouverts();rb(m,'rmb1',mars(5),30000);attribuer(m,'att1','rmb1',{A:2000});garde(calcul(m,AU10MARS),INCOHERENTE);
  });
  it('D-15 : le remboursement change après la preuve (montant, date, facture liée, corbeille) ; livret inconnu ; preuve datée du futur ou d’avant le remboursement ; deux preuves différentes ; preuve d’un remboursement introuvable : invalide',()=>{
    const cas:[string,(m:Mon)=>void][]=[
      ['montant',m=>{m.bb.remboursements![0]!.montant=31000;}],['date',m=>{m.bb.remboursements![0]!.date=fev(26);}],
      ['facture retirée',m=>{delete m.bb.remboursements![0]!.echeanceCle;}],['corbeille',m=>{m.bb.remboursements![0]!.supprime=true;}],
      ['livret inconnu',m=>{m.ee.attributionsRemboursement![0]!.parts=[{compteId:'Z',montant:2000}];}],
      ['faite dans le futur',m=>{m.ee.attributionsRemboursement![0]!.faiteLe='2027-03-01';}],
      ['faite avant le remboursement',m=>{m.ee.attributionsRemboursement![0]!.faiteLe=fev(24);}],
      ['somme > remboursement',m=>{m.ee.attributionsRemboursement![0]!.parts=[{compteId:'A',montant:99999}];}],
      ['deux preuves différentes',m=>{attribuer(m,'att2','rmb1',{B:2000});}],
      ['remboursement introuvable',m=>{m.ee.attributionsRemboursement![0]!.remboursementId='inconnu';}],
    ];
    for(const [nom,corriger] of cas){const m=avec(deuxLivretsCouverts,30000,{A:2000});corriger(m);expect(calcul(m,O),nom).toMatchObject({etat:'a-verifier',motif:INVALIDE});}
    const identiques=avec(deuxLivretsCouverts,30000,{A:2000});attribuer(identiques,'att2','rmb1',{A:2000});
    expect(lignes(ok(calcul(identiques,O)))).toEqual([['B','2027-02-20',3000,0],['A','2027-02-22',3000,2000]]);   // deux preuves identiques : comptées une fois
  });
  it('D-16 : forme des faits : identifiants répétés ou vides, parts qui ne sont pas une liste, montant nul ou négatif, livret vide ou répété → erreur franche',()=>{
    const faux=(f:(m:Mon)=>void)=>{const m=avec(deuxLivretsCouverts,30000,{A:2000});f(m);expect(()=>calcul(m,O)).toThrow();};
    faux(m=>{attribuer(m,'att1','rmb1',{A:2000});});faux(m=>{m.ee.attributionsRemboursement![0]!.id='';});
    faux(m=>{(m.ee.attributionsRemboursement![0]! as unknown as {parts:unknown}).parts='A';});faux(m=>{m.ee.attributionsRemboursement![0]!.parts=[{compteId:'A',montant:0}];});
    faux(m=>{m.ee.attributionsRemboursement![0]!.parts=[{compteId:'A',montant:-5}];});faux(m=>{m.ee.attributionsRemboursement![0]!.parts=[{compteId:'',montant:5}];});
    faux(m=>{m.ee.attributionsRemboursement![0]!.parts=[{compteId:'A',montant:1000},{compteId:'A',montant:1000}];});
    faux(m=>{(m.ee as unknown as {attributionsRemboursement:unknown}).attributionsRemboursement={};});
  });
});

describe('V1.95 D : conservation, entrées intactes, aucun effet rétroactif',()=>{
  it('D-17 : la preuve ne change que la répartition des couvertures : mêmes localisations, mêmes paiements directs, mêmes stocks, mêmes lignes de budget, même reste libre dans toutes les périodes, qu’on choisisse A, B ou un mélange',()=>{
    const bases=([{A:2000},{B:2000},{A:1000,B:1000}] as Record<string,number>[]).map(p=>ok(calcul(avec(deuxLivretsCouverts,30000,p),O)));
    for(const r of bases.slice(1)){
      expect(J(r.localisations)).toBe(J(bases[0]!.localisations));expect(J(r.paiementsDirects)).toBe(J(bases[0]!.paiementsDirects));expect(J(r.ventilations)).toBe(J(bases[0]!.ventilations));
      expect(J(r.resultat.periodes.map(p=>p.budgets.lignes))).toBe(J(bases[0]!.resultat.periodes.map(p=>p.budgets.lignes)));
      expect(J(r.resultat.situationEpargne)).toBe(J(bases[0]!.resultat.situationEpargne));expect(libres(r.resultat)).toEqual(libres(bases[0]!.resultat));
    }
  });
  it('D-18 : les entrées ne sont jamais modifiées (objets figés en profondeur) et deux calculs successifs sont identiques, avec la preuve',()=>{
    const m=avec(deuxLivretsCouverts,30000,{B:2000});destination(m,'d1','rmb1','A');const avant=J({ff:m.ff,bb:m.bb,ee:m.ee,liens:m.liens});
    const f={ff:figer(structuredClone(m.ff)),bb:figer(structuredClone(m.bb)),ee:figer(structuredClone(m.ee)),liens:figer(structuredClone(m.liens))};
    const un=calculerBilansAvecLocalisationsProvisions(f.ff,f.bb,{},f.ee,O,f.liens,{},{},[]),deux=calculerBilansAvecLocalisationsProvisions(f.ff,f.bb,{},f.ee,O,f.liens,{},{},[]);
    expect(un.etat).toBe('calcule');expect(J(un)).toBe(J(deux));expect(J({ff:f.ff,bb:f.bb,ee:f.ee,liens:f.liens})).toBe(avant);
  });
  it('D-19 : propriété (40 mondes tirés avec graine fixe) : remboursement R de 0,01 à 360 € : x = R − 280 € (de 0 à 80 €) est rendu à l’épargne ordinaire ; x = 0 ou 80 € : calculé sans fait ; sinon « à préciser » sans fait ; une preuve exacte donne un calcul où chaque livret rend sa part (montant + rendu = part déclarée) ; une preuve fausse est refusée ; le reste libre de février vaut −57,68 € + min(R ; 240 €)',()=>{
    let graine=1195;const alea=(n:number)=>{graine=(graine*1664525+1013904223)>>>0;return graine%n;};
    const bords=[28000,36000,28001,35999,1];const compte={garde:0,calcule:0,prouve:0,faux:0};
    const fevrier=(r:ReturnType<typeof ok>,montant:number)=>expect(libres(r.resultat)[1]).toBe(-5768+Math.min(montant,24000));   // 182,32 € − 240 € restant à payer + la part du remboursement qui le couvre
    const parLivret=(r:ReturnType<typeof ok>,id:string,k:2|3)=>(lignes(r) as [string,string,number,number][]).filter(l=>l[0]===id).reduce((s,l)=>s+l[k],0);
    for(let i=0;i<40;i++){
      const tirage=alea(20),montant=tirage<3?bords[alea(bords.length)]!:tirage<5?1+alea(36000):27000+alea(9001),x=Math.max(0,Math.min(8000,montant-28000));
      const sans=calcul(avec(deuxLivretsCouverts,montant),O);
      if(x===0||x===8000){const r=ok(sans);compte.calcule++;expect(parLivret(r,'A',3)+parLivret(r,'B',3),'rendu graine '+i).toBe(x);fevrier(r,montant);}
      else{
        garde(sans,PRECISER);compte.garde++;
        const a=Math.max(0,x-3000)+alea(Math.min(x,5000)-Math.max(0,x-3000)+1),b=x-a;                 // a ≤ 50 €, b ≤ 30 €, a + b = x
        const preuve:Record<string,number>={};if(a>0)preuve['A']=a;if(b>0)preuve['B']=b;
        const r=ok(calcul(avec(deuxLivretsCouverts,montant,preuve),O));compte.prouve++;
        expect([parLivret(r,'A',3),parLivret(r,'B',3)],'parts graine '+i).toEqual([a,b]);
        expect([parLivret(r,'A',2)+parLivret(r,'A',3),parLivret(r,'B',2)+parLivret(r,'B',3)],'conservation graine '+i).toEqual([5000,3000]);
        fevrier(r,montant);
        garde(calcul(avec(deuxLivretsCouverts,montant,{...preuve,A:a+1}),O),INCOHERENTE);compte.faux++;   // une unité de trop : refusée
      }
    }
    expect(compte.garde).toBeGreaterThan(12);expect(compte.prouve).toBe(compte.garde);expect(compte.faux).toBe(compte.garde);expect(compte.calcule).toBeGreaterThan(3);
  });
});
