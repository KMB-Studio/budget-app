// Mission V1.95, correctif A : « Remboursement reçu une AUTRE période qu'un paiement confirmé ». Écrit AVANT le code.
// Règle DÉJÀ validée (rappelée en V1.93 et V1.95) : un remboursement réel reçu un autre mois augmente le reste libre de la période de RÉCEPTION, sans toucher la période du paiement,
// y compris si le paiement était mixte (280 € de provision + 20 € d'épargne ordinaire) ou intégralement ordinaire (cas B). Le paiement reste compté une seule fois, le montant restant à payer d'un
// acompte ne change pas, rien n'est recrédité à février. Oracles : chiffres de la relecture indépendante (février 182,32 € inchangé ; mars 322,32 € → 422,32 € pour 100 € remboursés),
// arithmétique à la main (mars = mars sans remboursement + montant) et geste historique équivalent (retour lié + retour ordinaire + paiement courant), calculé par le moteur sans aucun nouveau fait.
import {describe,expect,it} from 'vitest';
import {AU10MARS,calcul,compte,confirmer,fev,general,gesteAcompte,gesteReliquat,libres,localiser,mars,mixte,mixteAcompte,payer,prov,rb,reliquat,totalDepense,geste,type Calcul,type Mon} from './aides-paiement-v195';
import {budget} from './aides-budgets';
import {regle} from './aides';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif});
const juste=(r:ReturnType<typeof ok>['resultat'])=>expect(r.periodes.every(p=>p.budgets.equation==null||p.budgets.equation.juste)&&r.periodes.every(p=>p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
const A_VENTILER='paiement-mixte-remboursement-a-ventiler';
const K7='provision-non-verifiable';
const couv=(r:ReturnType<typeof ok>['resultat'])=>r.periodes.flatMap(p=>p.budgets.deplacements.couverturesParEpargne??[]);
const ligne=(r:ReturnType<typeof ok>['resultat'],cle:string)=>r.periodes.flatMap(p=>p.lignes).find(l=>l.id===cle)!;
const restantDe=(r:ReturnType<typeof ok>['resultat'],id='prov')=>(prov(r,1,id) as unknown as {restant:number}).restant;
const sansRb=(f:()=>Mon)=>ok(calcul(f(),AU10MARS));
/** Le monde, plus des remboursements (date, montant). */
const avec=(f:()=>Mon,...r:[string,number][])=>{const m=f();r.forEach(([date,montant],i)=>rb(m,'rmb'+(i+1),date,montant));return m;};

describe('V1.95 A : remboursement reçu en MARS après un paiement mixte confirmé de février (280 € de provision + 20 € d’épargne ordinaire)',()=>{
  it('A-1 : 100 € le 5 mars : février 182,32 € inchangé, mars 322,32 € → 422,32 € ; reste libre égal au geste historique ; paiement compté une fois, couverture et provision de février intactes',()=>{
    const base=sansRb(mixte),r=ok(calcul(avec(mixte,[mars(5),10000]),AU10MARS)),g=ok(calcul(avec(geste,[mars(5),10000]),AU10MARS));
    expect(libres(base.resultat).slice(0,3)).toEqual([18232,18232,32232]);                         // chiffres de la relecture indépendante (E1)
    expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,42232]);
    expect(libres(r.resultat)).toEqual(libres(g.resultat));                                     // égal au geste historique équivalent
    expect(libres(r.resultat).map((x,i)=>x!-libres(base.resultat)[i]!)).toEqual(libres(r.resultat).map((_,i)=>i===2?10000:0));
    expect(couv(r.resultat)).toEqual(couv(base.resultat));expect(couv(r.resultat)).toMatchObject([{date:fev(20),montant:2000,rendu:0}]);
    expect(prov(r.resultat,1)).toEqual(prov(base.resultat,1));expect(totalDepense(r.resultat,'prov')).toBe(30000);
    expect(compte(r.resultat).solde).toBe(compte(base.resultat).solde);expect(compte(r.resultat).solde).toBe(8000);   // aucun lieu physique supposé
    expect(r.paiementsDirects).toEqual(base.paiementsDirects);
    expect(r.resultat.periodes.every(p=>p.budgets.deplacements.apportsEpargne===0)).toBe(true);
    expect(r.resultat.periodes[2]!.budgets.remboursements.liste).toMatchObject([{id:'rmb1',montant:10000,repartition:[{montant:10000,traitement:'depense-negative-hors-budget'}]}]);
    juste(r.resultat);
  });
  it('A-2 : frontières au centime (1 c ; 50 € ; 299,99 € ; 300,00 € = les paiements) : mars = mars sans remboursement + le montant, février jamais recrédité ; 300,01 € : garde conservée',()=>{
    const base=sansRb(mixte);
    for(const montant of [1,5000,29999,30000]){
      const r=ok(calcul(avec(mixte,[mars(5),montant]),AU10MARS));
      expect(libres(r.resultat)[1],String(montant)).toBe(libres(base.resultat)[1]);
      expect(libres(r.resultat)[2],String(montant)).toBe(libres(base.resultat)[2]!+montant);
      expect(couv(r.resultat),String(montant)).toEqual(couv(base.resultat));juste(r.resultat);
    }
    garde(calcul(avec(mixte,[mars(5),30001]),AU10MARS),A_VENTILER);
  });
  it('A-3 : aucune rétroactivité : seuls janvier, février et les périodes d’avant ne bougent pas ; les mois suivants non plus (le reste libre n’est pas cumulé)',()=>{
    const base=sansRb(mixte),r=ok(calcul(avec(mixte,[mars(5),10000]),AU10MARS));
    expect(libres(r.resultat).filter((_,i)=>i!==2)).toEqual(libres(base.resultat).filter((_,i)=>i!==2));
    expect(lignesProv(r)).toEqual(lignesProv(base));
  });
  it('A-4 : paiement partiel : acompte de 300 € (280 + 20) sur 600 €, 100 € remboursés en mars : 300 € restent à payer (ligne inchangée), mars +100 €, égal au geste de l’acompte',()=>{
    const base=sansRb(mixteAcompte),r=ok(calcul(avec(mixteAcompte,[mars(5),10000]),AU10MARS)),g=ok(calcul(avec(gesteAcompte,[mars(5),10000]),AU10MARS));
    expect(libres(r.resultat)).toEqual(libres(g.resultat));
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+10000);expect(libres(r.resultat)[1]).toBe(libres(base.resultat)[1]);
    const cle=mixteAcompte().cle;
    expect(ligne(r.resultat,cle)).toEqual(ligne(base.resultat,cle));expect(ligne(r.resultat,cle)).toMatchObject({montantPrevu:60000,montantRecu:30000,etat:'partiel'});   // 600 € − 300 € payés = 300 € à payer
    expect(couv(r.resultat)).toMatchObject([{montant:2000,rendu:0}]);juste(r.resultat);
  });
  it('A-5 : facture payée en deux temps (280 €, puis 50 € ordinaires confirmés, cas B) : 100 € en mars → mars +100 €, égal au geste, février inchangé, couverture de 50 € intacte',()=>{
    const base=sansRb(reliquat),r=ok(calcul(avec(reliquat,[mars(5),10000]),AU10MARS)),g=ok(calcul(avec(gesteReliquat,[mars(5),10000]),AU10MARS));
    expect(libres(r.resultat)).toEqual(libres(g.resultat));
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+10000);expect(libres(r.resultat)[1]).toBe(libres(base.resultat)[1]);
    expect(couv(r.resultat)).toMatchObject([{montant:5000,rendu:0}]);expect(couv(r.resultat)).toEqual(couv(base.resultat));
    expect(compte(r.resultat).solde).toBe(compte(base.resultat).solde);juste(r.resultat);
    garde(calcul(avec(reliquat,[mars(5),33001]),AU10MARS),A_VENTILER);                       // supérieur aux paiements (330 €) : garde conservée
  });
  it('A-6 : le remboursement de mars égal à la seule part ordinaire (50 €) du cas B : mars +50 €, stock et couverture inchangés ; égal au geste',()=>{
    const base=sansRb(reliquat),r=ok(calcul(avec(reliquat,[mars(5),5000]),AU10MARS)),g=ok(calcul(avec(gesteReliquat,[mars(5),5000]),AU10MARS));
    expect(libres(r.resultat)).toEqual(libres(g.resultat));expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+5000);
    expect(couv(r.resultat)).toEqual(couv(base.resultat));expect(compte(r.resultat).solde).toBe(compte(base.resultat).solde);juste(r.resultat);
  });
  it('A-7 : remboursements successifs répartis sur deux périodes : 100 € le 22 février (même mois : la provision d’abord) puis 50 € le 5 mars (reste libre de mars)',()=>{
    const base=sansRb(mixte),r=ok(calcul(avec(mixte,[fev(22),10000],[mars(5),5000]),{...AU10MARS}));
    const fevSeul=ok(calcul(avec(mixte,[fev(22),10000]),AU10MARS));
    // février : exactement le résultat du remboursement de février seul (aucune influence du remboursement de mars)
    expect(libres(r.resultat).slice(0,2)).toEqual(libres(fevSeul.resultat).slice(0,2));expect(prov(r.resultat,1)).toEqual(prov(fevSeul.resultat,1));
    expect(prov(r.resultat,1)).toMatchObject({remboursements:10000,restant:restantDe(base.resultat)+10000});
    expect(couv(r.resultat)).toMatchObject([{montant:2000,rendu:0}]);                            // 100 € ne touchent que la provision (règle V1.93)
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+5000);juste(r.resultat);
    // l’ordre de saisie est indifférent
    const inverse=avec(mixte,[mars(5),5000],[fev(22),10000]);inverse.bb.remboursements!.reverse();
    expect(libres(ok(calcul(inverse,AU10MARS)).resultat)).toEqual(libres(r.resultat));
  });
  it('A-8 : plusieurs périodes dont les cumuls dépassent les paiements : 290 € en février + 20 € en mars (310 € > 300 €) : garde ; 290 € + 10 € (= 300 €) : calculé, février +280 € de provision et +10 € d’ordinaire, mars +10 €',()=>{
    garde(calcul(avec(mixte,[fev(22),29000],[mars(5),2000]),AU10MARS),A_VENTILER);
    const r=ok(calcul(avec(mixte,[fev(22),29000],[mars(5),1000]),AU10MARS)),base=sansRb(mixte);
    expect(prov(r.resultat,1)).toMatchObject({remboursements:29000});
    expect(couv(r.resultat)).toMatchObject([{montant:1000,rendu:1000}]);
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+1000);juste(r.resultat);
  });
  it('A-9 : correction de date : le même remboursement daté le 5 mars ou corrigé depuis le 22 février donne le même résultat ; daté le 22 février, il suit la règle du même mois',()=>{
    const mar=ok(calcul(avec(mixte,[mars(5),10000]),AU10MARS));
    const corrige=avec(mixte,[mars(5),10000]);corrige.bb.remboursements![0]!.datePrecedente=fev(22);
    expect(ok(calcul(corrige,AU10MARS))).toEqual(mar);
    const fevrier=ok(calcul(avec(mixte,[fev(22),10000]),AU10MARS));
    expect(libres(fevrier.resultat)[2]).toBe(libres(sansRb(mixte).resultat)[2]);              // le même mois ne crédite JAMAIS mars
    expect(prov(fevrier.resultat,1)).toMatchObject({remboursements:10000});expect(libres(mar.resultat)[2]).toBe(libres(fevrier.resultat)[2]!+10000);
    // le paiement réel reste compté une fois dans les deux cas
    for(const r of [mar,fevrier])expect(totalDepense(r.resultat,'prov')).toBe(30000);
    expect(mar.paiementsDirects).toMatchObject([{montant:30000,localise:28000,ordinaire:2000}]);    // le paiement réel de février reste enregistré, une seule fois
    expect(general(avec(mixte,[mars(5),10000]),AU10MARS).periodes[1]!.budgets.lignes.find(x=>x.budgetId==='prov')).toMatchObject({depense:30000});
  });
  it('A-10 : gardes conservées : avant le paiement, futur, lié à une dépense, anticipé ; un second paiement du même mois (compte courant) avant le remboursement de mars est admis',()=>{
    garde(calcul(avec(mixte,[fev(15),10000]),AU10MARS),K7);                                     // avant le paiement du 20 février
    garde(calcul(avec(mixte,[mars(20),10000]),AU10MARS),A_VENTILER);                            // reçu après le 10 mars : futur, jamais compté
    const d=mixte();d.bb.remboursements=[{id:'rmb',date:mars(5),montant:10000,echeanceCle:d.cle,depenseIds:['d1']}];expect(()=>calcul(d,AU10MARS)).toThrow();
    const a=mixte();a.bb.remboursements=[{id:'rmb',date:mars(5),montant:10000,echeanceCle:a.cle,paiementAnticipe:{confirmation:null}}];
    expect(calcul(a,AU10MARS)).toMatchObject({etat:'a-verifier',resultat:null});
    const deux=()=>{const m=mixteAcompte();payer(m,'p2',30000,fev(25));return m;};          // 300 € + 300 € payés en février : 600 €
    const base=sansRb(deux),r=ok(calcul(avec(deux,[mars(5),10000]),AU10MARS));
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+10000);expect(libres(r.resultat)[1]).toBe(libres(base.resultat)[1]);
    garde(calcul(avec(deux,[mars(5),60001]),AU10MARS),A_VENTILER);
  });
  it('A-11 : deux factures confirmées : le remboursement de mars de l’une ne touche jamais l’autre (couverture, ligne, provision) ; chacune garde son plafond',()=>{
    const f=()=>{const m=mixte();secondeFacture(m);return m;};
    const base=sansRb(f),r=ok(calcul(avec(f,[mars(5),10000]),AU10MARS));
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+10000);expect(couv(r.resultat)).toEqual(couv(base.resultat));
    expect(prov(r.resultat,1,'prov3')).toEqual(prov(base.resultat,1,'prov3'));expect(prov(r.resultat,1)).toEqual(prov(base.resultat,1));
    // le remboursement de l’autre facture est plafonné par SES paiements (300 €)
    const seconde=f();seconde.bb.remboursements=[{id:'rb3',date:mars(5),montant:30001,echeanceCle:'taxe3@2027-02-21'}];garde(calcul(seconde,AU10MARS),A_VENTILER);
    const les2=f();rb(les2,'rb1',mars(5),10000);les2.bb.remboursements!.push({id:'rb3',date:mars(6),montant:5000,echeanceCle:'taxe3@2027-02-21'});
    expect(libres(ok(calcul(les2,AU10MARS)).resultat)[2]).toBe(libres(base.resultat)[2]!+15000);
  });
  it('A-12 : sans confirmation, le chemin historique est conservé : même remboursement de mars sur la facture payée par le geste historique : mars 322,32 € → 422,32 € (E1)',()=>{
    const r=ok(calcul(avec(geste,[mars(5),10000]),AU10MARS)),base=sansRb(geste);
    expect(libres(base.resultat).slice(0,3)).toEqual([18232,18232,32232]);expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,42232]);
  });
  it('A-13 : le même mois reste régi par la règle V1.93 : 100 € le 22 février → provision +100 €, ordinaire +0 €, mars inchangé (jamais deux règles pour le même remboursement)',()=>{
    const r=ok(calcul(avec(mixte,[fev(22),10000]),AU10MARS)),base=sansRb(mixte);
    expect(prov(r.resultat,1)).toMatchObject({remboursements:10000,restant:restantDe(base.resultat)+10000});
    expect(couv(r.resultat)).toMatchObject([{montant:2000,rendu:0}]);expect(libres(r.resultat)).toEqual(libres(base.resultat));
  });
});
function lignesProv(r:ReturnType<typeof ok>){return r.resultat.periodes.map(p=>p.budgets.lignes);}
/** Seconde facture fictive de 300 €, provision « prov3 », payée le 21 février depuis le livret A (280 € localisés + 20 € confirmés). */
function secondeFacture(m:Mon){
  m.ff.regles.push({...regle('taxe3','charge','Seconde facture fictive',30000,{type:'annuelle',ancrage:'2020-02-21'}),categorie:'taxe3'});
  m.bb.budgets.push(budget('prov3',14000,[]));m.bb.liensProvisions!.push({id:'p3',echeanceCle:'taxe3@2027-02-21',mode:'provisionnee',budgetId:'prov3'});
  localiser(m,'v3',28000,fev(13),'A','prov3');payer(m,'pay3',30000,fev(21),{direct:'A',cle:'taxe3@2027-02-21'});confirmer(m,'cm3','pay3',2000,{budgetId:'prov3'});
}
