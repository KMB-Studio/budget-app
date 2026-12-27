// Mission V1.95, correctif C : « Compte réellement crédité par le remboursement ». Écrit AVANT le code.
// Décision validée : un fait EXPLICITE (`destinationsRemboursement`, distinct d'un virement) dit où UN remboursement réel a été perçu : le compte courant ou un livret. Jamais déduit de la facture, du compte
// débité, du libellé ou d'un solde. Livret A à 80,00 € après le paiement + 100,00 € perçus sur A : 180,00 €, une fois, sur A seulement. Compte courant : aucun livret ne bouge. Destination inconnue : aucun
// faux mouvement, la localisation est « à vérifier » (avertissement structuré) ; le résultat BUDGÉTAIRE, déjà démontré (règle du mois, reste libre), ne change jamais selon le compte crédité.
// Oracles : arithmétique à la main en centimes (stock = solde de départ + dépôts − paiements + remboursements perçus), égalité du résultat budgétaire avec le même monde SANS le fait, entrées figées.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecLocalisationsProvisions} from '../../../src/engine/index';
import {AU10MARS,O,calcul,destination,fev,figer,general,libres,mars,mixte,mixteAcompte,mixteAutreReserve,mixteDeuxLivrets,monde,payer,prov,rb,type Calcul,type Mon} from './aides-paiement-v195';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif});
const J=(x:unknown)=>JSON.stringify(x);
const sit=(r:ReturnType<typeof ok>)=>r.resultat.situationEpargne!;
const CODES=['remboursement-destination-introuvable','remboursement-destination-incompatible','remboursement-destination-ambigue'];
/** Les remboursements d'une facture payée depuis un livret SANS aucun fait de destination : localisation « à vérifier » (signal de la lecture E1, jamais dans la situation d'épargne). */
const inconnus=(r:ReturnType<typeof ok>)=>r.remboursementsADestinationInconnue??[];
const avertDestination=(r:ReturnType<typeof ok>)=>sit(r).avertissements.filter(a=>CODES.includes(a.code));
const stock=(r:ReturnType<typeof ok>,id='A')=>sit(r).comptes.find(c=>c.id===id)!.solde;
/** Le monde, plus des remboursements (date, montant) liés à la facture. */
const avec=(f:()=>Mon,...r:[string,number][])=>{const m=f();r.forEach(([date,montant],i)=>rb(m,'rmb'+(i+1),date,montant));return m;};
/** Le monde avec UN remboursement, la destination donnée (`undefined` = aucun fait, `null` = compte courant, sinon l'identifiant du livret). */
const monde1=(f:()=>Mon,date:string,montant:number,dest:string|null|undefined)=>{const m=avec(f,[date,montant]);if(dest!==undefined)destination(m,'dst1','rmb1',dest);return m;};
/** Tout ce que le budget produit : jamais modifié par le compte crédité. */
const budget=(r:ReturnType<typeof ok>)=>J({periodes:r.resultat.periodes});

describe('V1.95 C : le remboursement de 100 € perçu en MARS sur le livret A (80,00 € après le paiement mixte de février)',()=>{
  it('C-1 : fait « perçu sur A » : stock A 80,00 € → 180,00 €, UNE fois, sur A seulement ; reste libre de mars (422,32 €) et tout le budget identiques au monde sans fait ; aucun virement, apport ni revenu créé',()=>{
    const sans=ok(calcul(monde1(mixte,mars(5),10000,undefined),AU10MARS)),r=ok(calcul(monde1(mixte,mars(5),10000,'A'),AU10MARS));
    expect(stock(sans)).toBe(8000);expect(stock(r)).toBe(18000);                                           // 100 − 300 + 280 + 100 = 180 €
    expect(sit(r).totalEpargne).toBe(18000);expect(sit(r).comptes[0]).toMatchObject({solde:18000,natureSolde:'calcule',reserve:0,libre:18000});
    expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,42232]);expect(budget(r)).toBe(budget(sans));  // le compte crédité ne change AUCUN résultat budgétaire
    expect(r.resultat.periodes.every(p=>p.budgets.deplacements.apportsEpargne===0)).toBe(true);
    expect(r.resultat.periodes.flatMap(p=>p.budgets.deplacements.liste)).toEqual(sans.resultat.periodes.flatMap(p=>p.budgets.deplacements.liste));   // pas de faux virement
    expect(sit(r).misDeCotePeriode).toBe(sit(sans).misDeCotePeriode);expect(sit(r).apportsPeriode).toBe(sit(sans).apportsPeriode);expect(sit(r).economiesPeriode).toBe(sit(sans).economiesPeriode);
    expect(sit(r).transfertsInternesAConfirmer).toBeUndefined();expect(avertDestination(r)).toEqual([]);expect(inconnus(r)).toEqual([]);
    expect(r.localisations).toEqual(sans.localisations);expect(r.paiementsDirects).toEqual(sans.paiementsDirects);   // aucune réservation créée par le seul stock
  });
  it('C-2 : fait « perçu sur le compte COURANT » : le stock du livret reste 80,00 €, aucun avertissement, budget identique',()=>{
    const sans=ok(calcul(monde1(mixte,mars(5),10000,undefined),AU10MARS)),r=ok(calcul(monde1(mixte,mars(5),10000,null),AU10MARS));
    expect(stock(r)).toBe(8000);expect(sit(r).totalEpargne).toBe(8000);expect(avertDestination(r)).toEqual([]);expect(inconnus(r)).toEqual([]);
    expect(budget(r)).toBe(budget(sans));expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,42232]);
  });
  it('C-3 : AUCUN fait : aucun mouvement inventé (la situation d’épargne est celle du monde SANS remboursement, stock 80,00 €), la localisation est « à vérifier » par un signal structuré (sans compte supposé) ; le résultat budgétaire reste démontré (422,32 €)',()=>{
    const r=ok(calcul(monde1(mixte,mars(5),10000,undefined),AU10MARS)),sansRemboursement=ok(calcul(mixte(),AU10MARS));
    expect(stock(r)).toBe(8000);expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,42232]);
    expect(inconnus(r)).toEqual([{remboursementId:'rmb1',date:mars(5),montant:10000}]);expect(inconnus(r)[0]).not.toHaveProperty('compteId');   // jamais déduit du compte du paiement
    expect(J(sit(r))).toBe(J(sit(sansRemboursement)));expect(avertDestination(r)).toEqual([]);                                                     // aucun faux mouvement, aucun solde supposé
    expect(inconnus(sansRemboursement)).toEqual([]);
  });
  it('C-4 : un remboursement d’une facture NON payée depuis un livret, ou sans facture, garde le chemin d’avant : aucun avertissement même sans fait ; avec le fait, le stock du livret suit (le fait vaut pour tout remboursement réel)',()=>{
    const m=monde({facture:30000,depart:10000});payer(m,'pay',30000,fev(20));rb(m,'rmb1',mars(5),10000);
    const sans=general(m,AU10MARS);expect(sans.situationEpargne!.comptes[0]!.solde).toBe(10000);expect(sans.situationEpargne!.avertissements.filter(a=>CODES.includes(a.code))).toEqual([]);expect(inconnus(ok(calcul(m,AU10MARS)))).toEqual([]);
    const m2=monde({facture:30000,depart:10000});payer(m2,'pay',30000,fev(20));rb(m2,'rmb1',mars(5),10000);destination(m2,'dst1','rmb1','A');
    const g=general(m2,AU10MARS);expect(g.situationEpargne!.comptes[0]!.solde).toBe(20000);expect(g.periodes.map(p=>p.resteLibre)).toEqual(sans.periodes.map(p=>p.resteLibre));
    const m3=monde({depart:10000});(m3.bb.remboursements??=[]).push({id:'rmb9',date:mars(5),montant:4000});const libre=general(m3,AU10MARS);
    expect(libre.situationEpargne!.comptes[0]!.solde).toBe(10000);expect(libre.situationEpargne!.avertissements.filter(a=>CODES.includes(a.code))).toEqual([]);
  });
});

describe('V1.95 C : le remboursement est perçu sur un AUTRE livret ou sur un livret qui garde une autre réserve',()=>{
  it('C-5 : perçu sur le livret B : B 100,00 € → 200,00 €, A reste 80,00 € ; budget identique ; la réservation de A n’est pas touchée',()=>{
    const sans=ok(calcul(monde1(mixteDeuxLivrets,mars(5),10000,undefined),AU10MARS)),r=ok(calcul(monde1(mixteDeuxLivrets,mars(5),10000,'B'),AU10MARS));
    expect(stock(r,'A')).toBe(8000);expect(stock(r,'B')).toBe(20000);expect(sit(r).totalEpargne).toBe(28000);
    expect(sit(r).comptes.find(c=>c.id==='A')).toEqual(sit(sans).comptes.find(c=>c.id==='A'));expect(budget(r)).toBe(budget(sans));
    expect(r.localisations).toEqual(sans.localisations);expect(avertDestination(r)).toEqual([]);
    const a=ok(calcul(monde1(mixteDeuxLivrets,mars(5),10000,'A'),AU10MARS));expect(stock(a,'A')).toBe(18000);expect(stock(a,'B')).toBe(10000);   // et inversement
  });
  it('C-6 : A garde 150,00 € réservés (autre provision) : un remboursement perçu sur A augmente son stock (230,00 € → 330,00 €) SANS créer ni déplacer de réservation (150,00 € de prov2 intacts, libre 180,00 €) ; perçu sur le courant : A inchangé',()=>{
    const sans=ok(calcul(monde1(mixteAutreReserve,mars(5),10000,undefined),AU10MARS)),r=ok(calcul(monde1(mixteAutreReserve,mars(5),10000,'A'),AU10MARS)),c=ok(calcul(monde1(mixteAutreReserve,mars(5),10000,null),AU10MARS));
    expect(sit(sans).comptes[0]).toMatchObject({solde:23000,reserve:15000,libre:8000});
    expect(sit(r).comptes[0]).toMatchObject({solde:33000,reserve:15000,libre:18000});
    expect(r.localisations).toEqual(sans.localisations);expect(r.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:15000}]);
    expect(sit(c).comptes[0]).toEqual(sit(sans).comptes[0]);expect(budget(r)).toBe(budget(sans));expect(budget(c)).toBe(budget(sans));
  });
  it('C-7 : le stock ne localise jamais une provision : après un remboursement perçu sur A, la provision restituée du budget n’est rattachée à aucun livret (aucune localisation, aucune réserve de A)',()=>{
    const r=ok(calcul(monde1(mixte,mars(5),10000,'A'),AU10MARS));
    expect(r.localisations).toEqual([]);expect(sit(r).comptes[0]!.reserve).toBe(0);expect(sit(r).comptes[0]!.libre).toBe(18000);
    expect(r.ventilations.every(v=>v.etat!=='ventile'||v.localise>=0)).toBe(true);
  });
});

describe('V1.95 C : même période, cumul, remboursement anticipé ou non réalisé',()=>{
  it('C-8 : remboursement du MÊME mois que le paiement (25 février) perçu sur A : stock 80 → 180 €, même résultat budgétaire que sans le fait (provision d’abord, ordinaire ensuite), aucun garde du stock physique',()=>{
    const sans=ok(calcul(monde1(mixte,fev(25),10000,undefined),O)),r=ok(calcul(monde1(mixte,fev(25),10000,'A'),O));
    expect(stock(sans)).toBe(8000);expect(stock(r)).toBe(18000);expect(budget(r)).toBe(budget(sans));
    expect(libres(r.resultat).slice(0,2)).toEqual(libres(sans.resultat).slice(0,2));
    const c=ok(calcul(monde1(mixte,fev(25),10000,null),O));expect(stock(c)).toBe(8000);expect(budget(c)).toBe(budget(sans));
  });
  it('C-9 : cumul 290 € (100 € sur A le 5 mars + 190 € sur le courant le 8 mars) : mars +290,00 € au budget, A +100,00 € seulement ; deux fois 100 € sur A : A 280,00 €, mars +200,00 €',()=>{
    const base=ok(calcul(avec(mixte),AU10MARS));
    const m=avec(mixte,[mars(5),10000],[mars(8),19000]);destination(m,'d1','rmb1','A');destination(m,'d2','rmb2',null);
    const r=ok(calcul(m,AU10MARS));expect(stock(r)).toBe(18000);expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+29000);expect(avertDestination(r)).toEqual([]);
    const m2=avec(mixte,[mars(5),10000],[mars(8),10000]);destination(m2,'d1','rmb1','A');destination(m2,'d2','rmb2','A');
    const r2=ok(calcul(m2,AU10MARS));expect(stock(r2)).toBe(28000);expect(libres(r2.resultat)[2]).toBe(libres(base.resultat)[2]!+20000);
    const m3=avec(mixte,[mars(5),10000],[mars(8),5000]);destination(m3,'d1','rmb1','A');   // le second remboursement n'a pas de fait : seul le premier compte, le second est « inconnu »
    const r3=ok(calcul(m3,AU10MARS));expect(stock(r3)).toBe(18000);expect(inconnus(r3)).toEqual([{remboursementId:'rmb2',date:mars(8),montant:5000}]);
  });
  it('C-10 : un remboursement qui dépasse les paiements (300,01 €) garde sa garde budgétaire : le fait de destination ne la lève jamais',()=>{
    garde(calcul(monde1(mixte,mars(5),30001,'A'),AU10MARS),'paiement-mixte-remboursement-a-ventiler');
  });
  it('C-11 : remboursement PRÉVU (20 mars, calcul le 10 mars) ou anticipé non confirmé : aucun effet sur le stock même avec le fait ; aucun avertissement de destination inconnue',()=>{
    const futur=monde1(mixte,mars(20),10000,'A');const g=general(futur,AU10MARS);
    expect(g.situationEpargne!.comptes[0]!.solde).toBe(8000);expect(g.situationEpargne!.avertissements.filter(a=>CODES.includes(a.code))).toEqual([]);
    const anticipe=monde1(mixte,mars(5),10000,'A');anticipe.bb.remboursements![0]!.paiementAnticipe={confirmation:null};
    const ga=general(anticipe,AU10MARS);expect(ga.situationEpargne!.comptes[0]!.solde).toBe(8000);expect(ga.situationEpargne!.avertissements.filter(a=>CODES.includes(a.code))).toEqual([]);
    const sans=monde1(mixte,mars(20),10000,undefined);expect(general(sans,AU10MARS).situationEpargne!.avertissements.filter(a=>CODES.includes(a.code))).toEqual([]);
  });
  it('C-12 : le même remboursement, le jour où il devient réel (calcul le 20 mars) : le stock de A passe alors à 180,00 € (le fait du 10 mars était déjà là), jamais avant',()=>{
    const m=()=>monde1(mixte,mars(20),10000,'A');
    expect(general(m(),AU10MARS).situationEpargne!.comptes[0]!.solde).toBe(8000);
    expect(general(m(),{jusquau:'2027-12-31',aujourdhui:mars(20)}).situationEpargne!.comptes[0]!.solde).toBe(18000);
  });
  it('C-13 : paiement PARTIEL (acompte 300 € sur 600 €) : 100 € perçus sur A le 5 mars : A 80 → 180 €, budget identique, le montant restant à payer ne change pas',()=>{
    const sans=ok(calcul(monde1(mixteAcompte,mars(5),10000,undefined),AU10MARS)),r=ok(calcul(monde1(mixteAcompte,mars(5),10000,'A'),AU10MARS));
    expect(stock(sans)).toBe(8000);expect(stock(r)).toBe(18000);expect(budget(r)).toBe(budget(sans));expect(prov(r.resultat,1)).toEqual(prov(sans.resultat,1));
  });
});

describe('V1.95 C : correction d’identité, de montant, de date ou de destination ; faits invalides',()=>{
  it('C-14 : le remboursement est corrigé après le fait (date, montant, facture liée, révision) : l’ancienne destination n’est JAMAIS réappliquée (stock 80,00 €), avertissement « incompatible » sur le fait',()=>{
    const cas:[string,(m:Mon)=>void][]=[
      ['date',m=>{m.bb.remboursements![0]!.date=mars(6);}],['montant',m=>{m.bb.remboursements![0]!.montant=9000;}],
      ['facture',m=>{m.bb.remboursements![0]!.echeanceCle='autre@2027-02-20';}],['facture retirée',m=>{delete m.bb.remboursements![0]!.echeanceCle;}],
      ['révision',m=>{m.bb.remboursements![0]!.paiementAnticipe={confirmation:{faiteLe:mars(5),montant:10000,dateDuFait:mars(5),revisionFinanciere:2},revisionFinanciere:2};}],
    ];
    for(const [nom,corriger] of cas){
      const m=monde1(mixte,mars(5),10000,'A');corriger(m);const g=general(m,AU10MARS);
      expect(g.situationEpargne!.comptes[0]!.solde,nom).toBe(8000);
      expect(g.situationEpargne!.avertissements.filter(a=>CODES.includes(a.code)),nom).toMatchObject([{code:'remboursement-destination-incompatible',mouvementId:'dst1'}]);
    }
  });
  it('C-15 : le fait est refait après la correction (nouvel instantané) : il s’applique à nouveau, une fois ; corriger la DESTINATION (A → courant → B) déplace l’effet sans trace de l’ancienne',()=>{
    const m=monde1(mixteDeuxLivrets,mars(5),10000,'A');
    expect(stock(ok(calcul(m,AU10MARS)),'A')).toBe(18000);
    m.ee.destinationsRemboursement![0]!.destination={genre:'courant'};let r=ok(calcul(m,AU10MARS));expect([stock(r,'A'),stock(r,'B')]).toEqual([8000,10000]);expect(avertDestination(r)).toEqual([]);
    m.ee.destinationsRemboursement![0]!.destination={genre:'epargne',compteId:'B'};r=ok(calcul(m,AU10MARS));expect([stock(r,'A'),stock(r,'B')]).toEqual([8000,20000]);
    const n=monde1(mixte,mars(5),10000,undefined);n.bb.remboursements![0]!.date=mars(6);destination(n,'dst2','rmb1','A');   // fait pris APRÈS la correction
    expect(stock(ok(calcul(n,AU10MARS)))).toBe(18000);
  });
  it('C-16 : remboursement supprimé (corbeille) ou introuvable : le fait est « introuvable », aucun mouvement ; un fait qui désigne un livret inconnu est « incompatible », sans effet sur les livrets connus',()=>{
    const m=monde1(mixte,mars(5),10000,'A');m.bb.remboursements![0]!.supprime=true;
    const g=general(m,AU10MARS);expect(g.situationEpargne!.comptes[0]!.solde).toBe(8000);expect(g.situationEpargne!.avertissements.filter(a=>CODES.includes(a.code))).toMatchObject([{code:'remboursement-destination-introuvable',mouvementId:'dst1'}]);
    const n=monde1(mixte,mars(5),10000,'A');n.ee.destinationsRemboursement![0]!.remboursementId='inconnu';
    expect(general(n,AU10MARS).situationEpargne!.avertissements.filter(a=>CODES.includes(a.code))).toMatchObject([{code:'remboursement-destination-introuvable',mouvementId:'dst1'}]);
    expect(inconnus(ok(calcul(n,AU10MARS)))).toEqual([{remboursementId:'rmb1',date:mars(5),montant:10000}]);   // le fait orphelin n'attribue rien : le vrai remboursement reste sans destination
    const z=monde1(mixte,mars(5),10000,'Z');const gz=general(z,AU10MARS);expect(gz.situationEpargne!.comptes[0]!.solde).toBe(8000);
    expect(gz.situationEpargne!.avertissements.filter(a=>CODES.includes(a.code)).map(a=>a.code)).toEqual(['remboursement-destination-incompatible']);
    const t=monde1(mixte,mars(5),10000,'A');t.ee.destinationsRemboursement![0]!.faiteLe=mars(11);   // « fait le 11 mars » alors qu'on est le 10 : jamais confirmé dans le futur
    expect(general(t,AU10MARS).situationEpargne!.avertissements.filter(a=>CODES.includes(a.code)).map(a=>a.code)).toEqual(['remboursement-destination-incompatible']);
    const u=monde1(mixte,mars(5),10000,'A');u.ee.destinationsRemboursement![0]!.faiteLe=fev(28);   // « fait le 28 février » avant la date du remboursement
    expect(general(u,AU10MARS).situationEpargne!.avertissements.filter(a=>CODES.includes(a.code)).map(a=>a.code)).toEqual(['remboursement-destination-incompatible']);
  });
  it('C-17 : deux faits pour un même remboursement : identiques = compté UNE fois (180,00 €, pas 280,00 €) ; destinations différentes = aucune destination retenue, avertissement « ambigu » ; un fait valide et un fait périmé = le valide + « incompatible » sur l’autre',()=>{
    const m=monde1(mixte,mars(5),10000,'A');destination(m,'dst2','rmb1','A');
    const r=ok(calcul(m,AU10MARS));expect(stock(r)).toBe(18000);expect(avertDestination(r)).toEqual([]);
    const n=monde1(mixteDeuxLivrets,mars(5),10000,'A');destination(n,'dst2','rmb1','B');
    const q=ok(calcul(n,AU10MARS));expect([stock(q,'A'),stock(q,'B')]).toEqual([8000,10000]);expect(avertDestination(q)).toMatchObject([{code:'remboursement-destination-ambigue',mouvementId:'rmb1'}]);
    const p=monde1(mixte,mars(5),10000,'A');destination(p,'dst2','rmb1','A',{montant:9000});
    const s=ok(calcul(p,AU10MARS));expect(stock(s)).toBe(18000);expect(avertDestination(s)).toMatchObject([{code:'remboursement-destination-incompatible',mouvementId:'dst2'}]);
  });
  it('C-18 : forme des faits : identifiants vides ou répétés, destination absurde, compte vide, liste qui n’en est pas une → erreur franche, jamais ignoré en silence',()=>{
    const faux=(f:(m:Mon)=>void)=>{const m=monde1(mixte,mars(5),10000,'A');f(m);expect(()=>calcul(m,AU10MARS)).toThrow();};
    faux(m=>{destination(m,'dst1','rmb1','A');});                                              // identifiant répété
    faux(m=>{m.ee.destinationsRemboursement![0]!.id='';});
    faux(m=>{(m.ee.destinationsRemboursement![0]! as unknown as {destination:unknown}).destination={genre:'banque'};});
    faux(m=>{m.ee.destinationsRemboursement![0]!.destination={genre:'epargne',compteId:''};});
    faux(m=>{(m.ee as unknown as {destinationsRemboursement:unknown}).destinationsRemboursement={};});
    faux(m=>{m.ee.destinationsRemboursement![0]!.remboursementId='';});
  });
});

describe('V1.95 C : conservation, entrées intactes, absence de fait',()=>{
  it('C-19 : les entrées ne sont jamais modifiées (objets figés en profondeur) ; deux calculs successifs donnent des résultats identiques',()=>{
    const m=monde1(mixteDeuxLivrets,mars(5),10000,'B');const avant=J({ff:m.ff,bb:m.bb,ee:m.ee,liens:m.liens});
    const f={ff:figer(structuredClone(m.ff)),bb:figer(structuredClone(m.bb)),ee:figer(structuredClone(m.ee)),liens:figer(structuredClone(m.liens))};
    const un=calculerBilansAvecLocalisationsProvisions(f.ff,f.bb,{},f.ee,AU10MARS,f.liens,{},{},[]),deux=calculerBilansAvecLocalisationsProvisions(f.ff,f.bb,{},f.ee,AU10MARS,f.liens,{},{},[]);
    expect(un.etat).toBe('calcule');expect(J(un)).toBe(J(deux));expect(J({ff:f.ff,bb:f.bb,ee:f.ee,liens:f.liens})).toBe(avant);
  });
  it('C-20 : sans aucun fait de destination, rien ne change hors avertissement : mondes sans remboursement ou sans paiement direct → résultat identique octet pour octet au calcul sans la clé',()=>{
    const m=mixte();const sans=ok(calcul(m,AU10MARS));
    const vide=mixte();vide.ee.destinationsRemboursement=[];expect(J(ok(calcul(vide,AU10MARS)))).toBe(J(sans));                   // liste vide = absente
    expect(avertDestination(sans)).toEqual([]);expect(stock(sans)).toBe(8000);
  });
  it('C-21 : propriété (60 mondes tirés avec graine fixe) : le budget ne dépend jamais des destinations ; chaque livret gagne exactement la somme des remboursements réels perçus sur lui ; un avertissement « inconnu » par remboursement sans fait',()=>{
    let graine=195;const alea=(n:number)=>{graine=(graine*1664525+1013904223)>>>0;return graine%n;};
    let essais=0;
    for(let i=0;i<60;i++){
      const nb=1+alea(3),dates:string[]=[],montants:number[]=[];let total=0;
      for(let k=0;k<nb;k++){const jour=1+alea(9),montant=100+alea(8000);if(total+montant>30000)break;dates.push(mars(jour));montants.push(montant);total+=montant;}
      const choix=dates.map(()=>[undefined,null,'A','B'][alea(4)] as string|null|undefined);
      const bati=(avecFaits:boolean)=>{const m=mixteDeuxLivrets();dates.forEach((d,k)=>rb(m,'rmb'+(k+1),d,montants[k]!));if(avecFaits)choix.forEach((c,k)=>{if(c!==undefined)destination(m,'d'+(k+1),'rmb'+(k+1),c);});return m;};
      const sans=calcul(bati(false),AU10MARS),avecF=calcul(bati(true),AU10MARS);
      expect(avecF.etat,'graine '+i).toBe(sans.etat);if(sans.etat!=='calcule'||avecF.etat!=='calcule')continue;
      essais++;
      expect(J({periodes:avecF.resultat.periodes}),'budget graine '+i).toBe(J({periodes:sans.resultat.periodes}));
      const gagne=(id:string|null)=>montants.reduce((s,mt,k)=>s+(choix[k]===id?mt:0),0);
      expect(stock(avecF,'A'),'A graine '+i).toBe(8000+gagne('A'));expect(stock(avecF,'B'),'B graine '+i).toBe(10000+gagne('B'));
      expect(inconnus(avecF).map(a=>a.remboursementId).sort(),'inconnus graine '+i).toEqual(choix.flatMap((c,k)=>c===undefined?['rmb'+(k+1)]:[]).sort());
    }
    expect(essais).toBeGreaterThan(40);
  });
});
