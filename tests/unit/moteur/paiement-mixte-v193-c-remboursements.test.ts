// Mission V1.93, correctif C : « Remboursement d'une facture payée de façon mixte, même période ». Écrit AVANT le code.
// Les attendus viennent de la décision 3 du cahier V1.93 (validée par Sylvain) : pour un paiement de 300 € (280 € financés par la provision, 20 € par l'épargne ordinaire),
// un remboursement de 100 € reçu le même mois retourne d'abord à la provision, dans la limite de la part effectivement financée par celle-ci (provision +100 €, ordinaire +0 €) ;
// avec un cumul de 290 € : provision +280 €, ordinaire +10 €. Le cumul ne reconstitue jamais deux fois la même part. Le remboursement reçu un autre mois, le montant restant à payer
// en cas d'acompte, les gardes sur les remboursements supérieurs aux paiements : règles antérieures, inchangées. Aucun lieu physique supposé, aucun faux virement.
// Chaque attendu est une arithmétique en centimes écrite à la main (coût net = provision nette + part ordinaire nette), jamais une sortie du moteur.
import {describe,expect,it} from 'vitest';
import {ajouterProvision2,calcul,compte,confirmer,confirmerOrdinaire,fev,general,libres,listes,localiser,mixte,monde,O,payer,prov,reliquat,rembourser,type Calcul,type Mon} from './aides-paiement-v193';
import {budget} from './aides-budgets';
import {regle} from './aides';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif});
const juste=(r:ReturnType<typeof ok>['resultat'])=>expect(r.periodes.every(p=>p.budgets.equation==null||p.budgets.equation.juste)&&r.periodes.every(p=>p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
const A_VENTILER='paiement-mixte-remboursement-a-ventiler';
const AVANT_E1='provision-non-verifiable';        // motif de la garde du calcul des provisions (K7), conservé tel quel : un remboursement avant le paiement ou futur n'est jamais admis
const couv=(r:ReturnType<typeof ok>['resultat'])=>r.periodes.flatMap(p=>p.budgets.deplacements.couverturesParEpargne??[]);
/** Les remboursements (montant, jour de février) d'une facture : un fait « remboursement » par entrée. */
function avec(m:Mon,...r:[number,number][]):Mon{r.forEach(([jour,montant],i)=>rembourser(m,'rmb'+(i+1),fev(jour),montant));return m;}
const apres=(jour:number)=>({...O,aujourdhui:fev(jour)});

describe('V1.93 C : remboursement reçu le même mois d’un paiement mixte (280 € de provision + 20 € d’épargne ordinaire)',()=>{
  it('C-1 : 100 € remboursés : provision +100 €, ordinaire +0 € ; reste libre inchangé ; aucun mouvement physique ; 300 € payés − 100 € = 200 € de coût net',()=>{
    const sans=ok(calcul(mixte())),r=ok(calcul(avec(mixte(),[22,10000])));
    expect(prov(r.resultat,1)).toMatchObject({depense:30000,remboursements:10000,depassement:2000,restant:10000,coutNet:20000});
    expect(prov(sans.resultat,1)).toMatchObject({restant:0,remboursements:0});
    expect(couv(r.resultat)).toMatchObject([{montant:2000,rendu:0}]);                                    // ordinaire +0 €
    expect(libres(r.resultat)).toEqual(libres(sans.resultat));                                           // le remboursement ne devient jamais du reste libre
    // coût net = part nette de la provision + part nette de l'épargne ordinaire : (28000 − 10000) + 2000
    expect(28000-10000+couv(r.resultat)[0]!.montant).toBe(30000-10000);
    // rien de physique n'est supposé : mêmes flux, même stock, aucune localisation, aucune opération présentée
    expect(r.resultat.situationEpargne).toEqual(sans.resultat.situationEpargne);expect(r.localisations).toEqual([]);expect(compte(r.resultat).solde).toBe(8000);
    expect(listes(r.resultat)).toEqual([]);
    // la somme est réelle : un seul remboursement de 100 € est compté, restitué en entier au budget
    expect(r.resultat.periodes[1]!.budgets.remboursements).toMatchObject({total:10000,rendusAuxBudgets:10000,liste:[{id:'rmb1',montant:10000}]});
    expect(prov(r.resultat,2)).toMatchObject({cumuleEntrant:10000});                                               // la provision restituée passe au mois suivant
    juste(r.resultat);
  });
  it('C-2 : cumul de 290 € : provision +280 €, ordinaire +10 € ; coût net 10 € = 0 € de provision + 10 € d’épargne ordinaire ; reste libre inchangé',()=>{
    const sans=ok(calcul(mixte())),r=ok(calcul(avec(mixte(),[22,29000])));
    expect(prov(r.resultat,1)).toMatchObject({depense:30000,remboursements:29000,depassement:1000,restant:28000,coutNet:1000});
    expect(couv(r.resultat)).toMatchObject([{montant:1000,rendu:1000}]);
    expect(28000-28000+couv(r.resultat)[0]!.montant).toBe(30000-29000);
    expect(libres(r.resultat)).toEqual(libres(sans.resultat));
    expect(r.resultat.situationEpargne).toEqual(sans.resultat.situationEpargne);
    expect(r.resultat.periodes[1]!.budgets.remboursements).toMatchObject({total:29000,rendusAuxBudgets:29000});
    juste(r.resultat);
  });
  it('C-3 : frontières au centime : 280,00 € ; 280,01 € ; 300,00 € ; 300,01 € (supérieur aux paiements : garde conservée)',()=>{
    const cas:[number,number,number,number,number][]=[   // remboursement, restant de la provision, dépassement, ordinaire restant, ordinaire rendu
      [28000,28000,2000,2000,0],[28001,28000,1999,1999,1],[30000,28000,0,0,2000]];
    for(const [montant,restant,depassement,ordinaire,rendu] of cas){
      const r=ok(calcul(avec(mixte(),[22,montant])));
      expect(prov(r.resultat,1),String(montant)).toMatchObject({restant,depassement,remboursements:montant});
      expect(couv(r.resultat),String(montant)).toMatchObject([{montant:ordinaire,rendu}]);
      expect(libres(r.resultat),String(montant)).toEqual(libres(ok(calcul(mixte())).resultat));juste(r.resultat);
    }
    garde(calcul(avec(mixte(),[22,30001])),A_VENTILER);
  });
  it('C-4 : remboursements partiels répétés (100 €, 100 €, 90 €) : le cumul ne reconstitue jamais deux fois la même part ; même résultat qu’un seul remboursement de 290 €',()=>{
    const un=ok(calcul(avec(mixte(),[22,10000]),apres(22))),deux=ok(calcul(avec(mixte(),[22,10000],[23,10000]),apres(23)));
    expect(prov(un.resultat,1)).toMatchObject({restant:10000,depassement:2000});expect(prov(deux.resultat,1)).toMatchObject({restant:20000,depassement:2000,remboursements:20000});
    expect(couv(deux.resultat)).toMatchObject([{montant:2000,rendu:0}]);
    const trois=ok(calcul(avec(mixte(),[22,10000],[23,10000],[24,9000]),apres(24))),seul=ok(calcul(avec(mixte(),[24,29000]),apres(24)));
    expect(prov(trois.resultat,1)).toEqual(prov(seul.resultat,1));expect(couv(trois.resultat)).toEqual(couv(seul.resultat));expect(libres(trois.resultat)).toEqual(libres(seul.resultat));
    expect(couv(trois.resultat)).toMatchObject([{montant:1000,rendu:1000}]);
    // un quatrième remboursement de 10 € reste dans la limite des paiements (300 €) : l’ordinaire est rendu en entier ; 10,01 € au-delà : garde
    const quatre=ok(calcul(avec(mixte(),[22,10000],[23,10000],[24,9000],[25,1000]),apres(25)));expect(couv(quatre.resultat)).toMatchObject([{montant:0,rendu:2000}]);
    garde(calcul(avec(mixte(),[22,10000],[23,10000],[24,9000],[25,1001]),apres(25)),A_VENTILER);
  });
  it('C-5 : doublon, modification, annulation : un identifiant réutilisé est refusé ; un remboursement supprimé n’a aucun effet ; un autre mois : reste libre de la période de réception (V1.95, règle antérieure)',()=>{
    const d=avec(mixte(),[22,10000]);rembourser(d,'rmb1',fev(23),500);expect(()=>calcul(d)).toThrow();
    const a=avec(mixte(),[22,10000]);a.bb.remboursements![0]!.supprime=true;expect(calcul(a)).toEqual(calcul(mixte()));
    // V1.95 : un remboursement déplacé en mars est désormais CALCULÉ (mars +100 €, février jamais recrédité) ; l'ancienne garde ne reste que pour les faits ambigus
    const mo=avec(mixte(),[22,10000]);mo.bb.remboursements![0]!.date='2027-03-05';
    const r=ok(calcul(mo,{...O,aujourdhui:'2027-03-10'})),base=ok(calcul(mixte(),{...O,aujourdhui:'2027-03-10'}));
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+10000);expect(libres(r.resultat)[1]).toBe(libres(base.resultat)[1]);
  });
  it('C-6 : remboursement reçu un AUTRE mois : règle antérieure du reste libre de la période de réception (V1.95, décision validée) ; un remboursement supérieur aux paiements garde la garde',()=>{
    const m=mixte();m.bb.remboursements=[{id:'rmb',date:'2027-03-05',montant:10000,echeanceCle:m.cle}];
    const s=structuredClone(m);delete s.bb.remboursements;const base=ok(calcul(s,{...O,aujourdhui:'2027-03-10'}));           // sans le remboursement, le même paiement mixte est calculé
    const r=ok(calcul(m,{...O,aujourdhui:'2027-03-10'}));
    expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+10000);expect(libres(r.resultat)[1]).toBe(libres(base.resultat)[1]);
    m.bb.remboursements![0]!.montant=30001;garde(calcul(m,{...O,aujourdhui:'2027-03-10'}),A_VENTILER);                       // supérieur aux paiements : garde conservée
  });
  it('C-7 : chronologie : remboursement avant le paiement, ou à une date future : garde ; le même jour que le paiement : calculé comme les autres jours',()=>{
    // avant le paiement ou à une date future : refusé, comme avant, par la garde plus ancienne du calcul des provisions (K7) — elle précède la garde du paiement mixte
    garde(calcul(avec(mixte(),[18,10000])),AVANT_E1);
    garde(calcul(avec(mixte(),[25,10000]),apres(22)),AVANT_E1);
    const memeJour=ok(calcul(avec(mixte(),[20,10000]))),autre=ok(calcul(avec(mixte(),[22,10000])));
    expect(prov(memeJour.resultat,1)).toEqual(prov(autre.resultat,1));expect(couv(memeJour.resultat)).toEqual(couv(autre.resultat));expect(libres(memeJour.resultat)).toEqual(libres(autre.resultat));
  });
  it('C-8 : paiement partiel (acompte de 300 € sur 600 €, 280 € + 20 €) puis 100 € remboursés : la provision reçoit 100 €, 300 € restent à payer (règle antérieure), le reste libre gagne exactement ce que le remboursement finance',()=>{
    const faire=(rembourse:boolean)=>{
      const m=monde({facture:60000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'p1',30000,fev(20),{direct:'A',solde:false});confirmer(m,'cm','p1',2000);
      if(rembourse)rembourser(m,'rmb',fev(22),10000);return ok(calcul(m,apres(23)));
    };
    const sans=faire(false),r=faire(true);
    const ligne=(x:typeof r)=>x.resultat.periodes[1]!.lignes.find(l=>l.id==='taxe@2027-02-20')!;
    expect(ligne(r)).toMatchObject({montantCompte:60000,montantRecu:30000});                             // 300 € restent à payer : le remboursement ne les réduit pas
    expect(ligne(r).montantCompte!-ligne(r).montantRecu).toBe(30000);expect(ligne(sans)).toMatchObject({montantCompte:60000,montantRecu:30000});
    expect(couv(r.resultat)).toMatchObject([{montant:2000,rendu:0}]);                                    // l’ordinaire n’est pas touché par 100 € ≤ 280 €
    // février : les 100 € restitués à la provision financent d’autant le solde à payer, jamais le reste libre en plus ni deux fois
    expect(libres(r.resultat)[1]!-libres(sans.resultat)[1]!).toBe(10000);
    expect(compte(r.resultat)).toMatchObject({solde:8000,reserve:0});juste(r.resultat);
  });
  it('C-9 : facture payée en deux temps (280 € de provision, puis 50 € ordinaires confirmés, cas B) : mêmes règles — 100 € → provision ; 285 € → provision +280 €, ordinaire +5 €',()=>{
    const sans=ok(calcul(reliquat()));
    const un=ok(calcul(avec(reliquat(),[22,10000])));
    expect(prov(un.resultat,1)).toMatchObject({depense:33000,remboursements:10000,depassement:5000,restant:10000});
    expect(couv(un.resultat)).toMatchObject([{montant:5000,rendu:0}]);expect(libres(un.resultat)).toEqual(libres(sans.resultat));
    const deux=ok(calcul(avec(reliquat(),[22,28500])));
    expect(prov(deux.resultat,1)).toMatchObject({remboursements:28500,depassement:4500,restant:28000});
    expect(couv(deux.resultat)).toMatchObject([{montant:4500,rendu:500}]);expect(28000-28000+couv(deux.resultat)[0]!.montant).toBe(33000-28500);
    expect(libres(deux.resultat)).toEqual(libres(sans.resultat));juste(un.resultat);juste(deux.resultat);
    garde(calcul(avec(reliquat(),[22,33001])),A_VENTILER);
  });
  it('C-10 : une autre réserve du même livret (70 € de « prov2 ») n’est ni touchée ni reconstituée par le remboursement',()=>{
    const faire=(rembourse:boolean)=>{const m=mixte();ajouterProvision2(m,3500);localiser(m,'v2',7000,fev(14),'A','prov2');if(rembourse)rembourser(m,'rmb',fev(22),10000);return ok(calcul(m));};
    const sans=faire(false),r=faire(true);
    expect(r.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:7000}]);expect(compte(r.resultat)).toEqual(compte(sans.resultat));
    expect(r.resultat.periodes.map((_,i)=>prov(r.resultat,i,'prov2'))).toEqual(sans.resultat.periodes.map((_,i)=>prov(sans.resultat,i,'prov2')));
    expect(libres(r.resultat)).toEqual(libres(sans.resultat));juste(r.resultat);
  });
  it('C-11 : sans paiement mixte confirmé, le remboursement suit les règles d’avant : facture entièrement localisée, 100 € remboursés : aucune couverture, résultat inchangé (règle R2)',()=>{
    const m=monde({facture:28000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});rembourser(m,'rmb',fev(22),10000);
    const r=ok(calcul(m));expect(couv(r.resultat)).toEqual([]);
    expect(prov(r.resultat,1)).toMatchObject({depense:28000,remboursements:10000,depassement:0,restant:10000});
    expect(general(m).situationEpargne?.paiementsDirectsPeriode).toBe(28000);
  });
  it('C-12 : ordre de saisie indifférent, entrées jamais modifiées',()=>{
    const m=avec(mixte(),[22,10000],[23,9000]);const avant=structuredClone(m),a=ok(calcul(m,apres(23))),i=structuredClone(m);
    i.bb.remboursements!.reverse();i.bb.deplacements!.reverse();i.ff.versements!.reverse();
    expect(ok(calcul(i,apres(23)))).toEqual(a);expect(m).toEqual(avant);
  });
});

// ── Compléments ajoutés APRÈS le code (mutants survivants de la campagne de mutations).
describe('V1.93 C (compléments, ajoutés après le code) : plusieurs couvertures, remboursement entre deux paiements, fait ultérieur, deux factures',()=>{
  /** Deuxième facture fictive de 300 €, provision « prov3 », payée le 21 février depuis le livret A (280 € localisés + 20 € confirmés). */
  const secondeFacture=(m:Mon)=>{
    m.ff.regles.push({...regle('taxe3','charge','Seconde facture fictive',30000,{type:'annuelle',ancrage:'2020-02-21'}),categorie:'taxe3'});
    m.bb.budgets.push(budget('prov3',14000,[]));m.bb.liensProvisions!.push({id:'p3',echeanceCle:'taxe3@2027-02-21',mode:'provisionnee',budgetId:'prov3'});
    localiser(m,'v3',28000,fev(13),'A','prov3');payer(m,'pay3',30000,fev(21),{direct:'A',cle:'taxe3@2027-02-21'});confirmer(m,'cm3','pay3',2000,{budgetId:'prov3'});
  };
  it('C-13 : deux couvertures sur une même facture (20 € mixte, puis 50 € ordinaires) : 290 € remboursés → provision +280 €, les 10 € défont la couverture la PLUS RÉCENTE d’abord',()=>{
    const faire=(r?:number)=>{
      const m=monde({facture:35000,depart:10000});localiser(m,'v',28000,fev(12));
      payer(m,'p1',30000,fev(15),{direct:'A',solde:false});confirmer(m,'cm','p1',2000);
      payer(m,'p2',5000,fev(20),{direct:'A'});confirmerOrdinaire(m,'co','p2');
      if(r!==undefined)rembourser(m,'rmb',fev(22),r);return ok(calcul(m,{...O,aujourdhui:fev(23)}));
    };
    const sans=faire(),r=faire(29000);
    expect(couv(sans.resultat)).toMatchObject([{montant:2000,rendu:0},{montant:5000,rendu:0}]);
    expect(prov(r.resultat,1)).toMatchObject({depense:35000,remboursements:29000,restant:28000,depassement:6000});          // 350 € payés, 290 € remboursés : 28 000 restitués à la provision, 10 € à l’ordinaire
    expect(couv(r.resultat)).toMatchObject([{date:fev(15),montant:2000,rendu:0},{date:fev(20),montant:4000,rendu:1000}]);
    expect(libres(r.resultat)).toEqual(libres(sans.resultat));juste(r.resultat);
    // 100 € : uniquement la provision ; 300 € : la provision (280 €) puis 20 € de couverture, la plus récente (50 €) ramenée à 30 €
    expect(couv(faire(10000).resultat)).toMatchObject([{montant:2000,rendu:0},{montant:5000,rendu:0}]);
    expect(couv(faire(30000).resultat)).toMatchObject([{montant:2000,rendu:0},{montant:3000,rendu:2000}]);
  });
  it('C-14 : un remboursement reçu ENTRE deux paiements d’une même facture n’est jamais admis (paiement ultérieur du compte courant) : garde conservée ; reçu après le dernier paiement : calculé',()=>{
    const faire=(...r:[number,number][])=>{const m=monde({facture:60000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'p1',30000,fev(15),{direct:'A',solde:false});confirmer(m,'cm','p1',2000);
      payer(m,'p2',30000,fev(20));r.forEach(([jour,montant],i)=>rembourser(m,'rmb'+(i+1),fev(jour),montant));return m;};
    garde(calcul(faire([17,10000])),A_VENTILER);
    garde(calcul(faire([17,5000],[22,5000])),A_VENTILER);                       // le PREMIER remboursement décide, pas le dernier
    garde(calcul(faire([22,5000],[17,5000])),A_VENTILER);                       // l’ordre de saisie est indifférent
    ok(calcul(faire([22,10000])));
  });
  it('C-15 : une nouvelle localisation de la même provision APRÈS le premier remboursement : garde conservée (la réserve restituée n’est pas localisée)',()=>{
    const m=mixte();rembourser(m,'rmb',fev(22),10000);localiser(m,'v3',5000,fev(25));
    garde(calcul(m),A_VENTILER);
    const sans=mixte();localiser(sans,'v3',5000,fev(25));ok(calcul(sans));        // sans le remboursement, la même localisation tardive ne pose pas de problème ici
  });
  it('C-16 : deux factures confirmées : le remboursement admis de l’une ne lève JAMAIS la garde de l’autre (plafond de ses propres paiements) ; un remboursement reçu un autre mois reste indépendant (V1.95)',()=>{
    const seule=mixte();secondeFacture(seule);rembourser(seule,'rb1',fev(22),10000);
    const a=ok(calcul(seule));expect(couv(a.resultat)).toMatchObject([{montant:2000,rendu:0},{montant:2000,rendu:0}]);
    const m=mixte();secondeFacture(m);rembourser(m,'rb1',fev(22),10000);m.bb.remboursements!.push({id:'rb3',date:'2027-03-05',montant:10000,echeanceCle:'taxe3@2027-02-21'});
    // V1.95 : le remboursement de mars de la seconde facture est CALCULÉ (mars +100 €, février et la première facture inchangés) ; seul un montant supérieur à SES paiements garde la garde
    const apres=ok(calcul(m,{...O,aujourdhui:'2027-03-10'}));
    expect(libres(apres.resultat)[2]).toBe(libres(ok(calcul(seule,{...O,aujourdhui:'2027-03-10'})).resultat)[2]!+10000);
    expect(couv(apres.resultat)).toMatchObject([{montant:2000,rendu:0},{montant:2000,rendu:0}]);
    const trop=mixte();secondeFacture(trop);rembourser(trop,'rb1',fev(22),10000);trop.bb.remboursements!.push({id:'rb3',date:'2027-03-05',montant:30001,echeanceCle:'taxe3@2027-02-21'});
    garde(calcul(trop,{...O,aujourdhui:'2027-03-10'}),A_VENTILER);
    const les2=mixte();secondeFacture(les2);rembourser(les2,'rb1',fev(22),10000);les2.bb.remboursements!.push({id:'rb3',date:fev(23),montant:5000,echeanceCle:'taxe3@2027-02-21'});
    const b=ok(calcul(les2,{...O,aujourdhui:fev(24)}));expect(prov(b.resultat,1,'prov3')).toMatchObject({restant:5000});expect(prov(b.resultat,1)).toMatchObject({restant:10000});
  });
  it('C-18 : cas B (confirmation ordinaire) : un remboursement SUPÉRIEUR aux paiements reçu le jour du dernier paiement donne la garde « à ventiler », jamais « réserve non épuisée » ; 330 € exactement : calculé',()=>{
    for(const jour of [20,22]){
      garde(calcul(avec(reliquat(),[jour,33001]),apres(jour)),A_VENTILER);
      garde(calcul(avec(reliquat(),[jour,38000]),apres(jour)),A_VENTILER);
    }
    ok(calcul(avec(reliquat(),[20,33000]),apres(20)));ok(calcul(avec(reliquat(),[22,33000]),apres(22)));
  });
  it('C-17 : un remboursement lié à la fois à une dépense et à la charge est refusé à la lecture ; un remboursement déclaré par anticipation n’est jamais admis : garde conservée',()=>{
    const d=mixte();d.bb.remboursements=[{id:'rmb',date:fev(22),montant:10000,echeanceCle:d.cle,depenseIds:['d1']}];
    expect(()=>calcul(d)).toThrow();
    const a=mixte();a.bb.remboursements=[{id:'rmb',date:fev(22),montant:10000,echeanceCle:a.cle,paiementAnticipe:{confirmation:null}}];
    expect(calcul(a)).toMatchObject({etat:'a-verifier',resultat:null});
  });
});
