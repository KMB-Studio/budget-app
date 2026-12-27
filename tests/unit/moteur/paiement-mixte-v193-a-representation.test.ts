// Mission V1.93, correctif A : « Détail du paiement, jamais de faux virement ». Écrit AVANT le code.
// Les attendus viennent de la décision 1 du cahier V1.93 (validée par Sylvain : « je valide ») et du cas validé du cahier V1.90 (280 € de réserve localisée + 100 € ordinaires,
// facture de 300 € payée depuis le livret, 20 € confirmés), jamais d'une sortie du moteur. Données fictives, centimes exacts.
//
// Décision : un seul paiement réel, avec l'information « 20 € payés depuis l'épargne ». Aucun virement fictif, aucun revenu ni apport imaginaire affiché. La projection interne
// distingue la couverture budgétaire (champ dédié `couverturesParEpargne`), mais cette correction comptable n'est ni une opération du compte courant ni une économie négative.
// Les équations et R7.7 sont préservés : le total du reste libre et les flux physiques sont ceux d'avant, au centime.
import {describe,expect,it} from 'vitest';
import {calcul,compte,depot,fev,general,geste,libres,lignes,listes,localiser,mixte,monde,payer,prov,confirmer,totalDepense,type Calcul,type Mon} from './aides-paiement-v193';
import {retour} from './aides-paiement-mixte';
import {calculerBilansAvecEpargneVentilee} from '../../../src/engine/epargne-integration';
import type {CompteEpargne} from '../../../src/engine/index';
import {deplacement,RESTE_LIBRE} from './aides-deplacements';
import {declaration,FIN,jeuDeDepart,MOIS} from './aides-report';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const equationsJustes=(r:ReturnType<typeof ok>['resultat'])=>{
  expect(r.periodes.every(p=>p.budgets.equation===null||p.budgets.equation.juste)).toBe(true);
  expect(r.periodes.every(p=>p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
};
const couvertures=(r:{periodes:{budgets:{deplacements:{couverturesParEpargne?:{date:string;montant:number;budgetId:string;compteId:string;rendu:number}[]}}}[]})=>
  r.periodes.flatMap(p=>p.budgets.deplacements.couverturesParEpargne??[]);

describe('V1.93 A : un seul paiement réel, jamais de faux virement ni de faux apport',()=>{
  it('A-1 : aucune opération « épargne → reste libre » n’est exposée dans la liste des déplacements (le seul virement est la mise de côté, dont la part déjà réservée ne coûte rien au reste libre)',()=>{
    const r=ok(calcul(mixte()));
    expect(listes(r.resultat)).toEqual([]);                                                          // aucun faux virement, aucune opération inventée
    expect(listes(r.resultat).some(d=>d.de.genre==='epargne'&&d.vers.genre==='reste-libre')).toBe(false);
    expect(r.resultat.periodes.flatMap(p=>p.budgets.deplacements.liste.map(d=>d.id)).some(id=>id.startsWith('paiement-mixte:'))).toBe(false);
  });
  it('A-2 : aucun apport affiché : « apports d’épargne » nul dans toutes les périodes, jamais dans apportsPeriode ni economiesPeriode (R7.7)',()=>{
    const r=ok(calcul(mixte()));
    expect(r.resultat.periodes.map(p=>p.budgets.deplacements.apportsEpargne)).toEqual(r.resultat.periodes.map(()=>0));
    expect(r.resultat.situationEpargne).toMatchObject({misDeCotePeriode:28000,apportsPeriode:0,paiementsDirectsPeriode:30000,economiesPeriode:28000});
  });
  it('A-3 : un seul paiement réel, l’information « 20 € payés depuis l’épargne » est le champ ordinaire du paiement ; une seule dépense de 300 € dans la provision',()=>{
    const r=ok(calcul(mixte()));
    expect(r.paiementsDirects).toHaveLength(1);
    expect(r.paiementsDirects).toMatchObject([{versementId:'pay',budgetId:'prov',compteId:'A',date:fev(20),montant:30000,etat:'ventile',localise:28000,ordinaire:2000}]);
    expect(totalDepense(r.resultat,'prov')).toBe(30000);                                              // jamais deux dépenses : le paiement n’est compté qu’une fois
    expect(prov(r.resultat,1)).toMatchObject({depense:30000,depassement:2000,restant:0});
  });
  it('A-4 : la couverture budgétaire est représentée à part (champ dédié), à la date du paiement, au compte débité, sans toucher la liste ni les apports ; absente des autres périodes',()=>{
    const r=ok(calcul(mixte()));
    expect(couvertures(r.resultat)).toMatchObject([{date:fev(20),budgetId:'prov',compteId:'A',montant:2000,rendu:0}]);
    r.resultat.periodes.forEach((p,i)=>{if(i!==1)expect('couverturesParEpargne' in p.budgets.deplacements,'période '+i).toBe(false);});
  });
  it('A-5 : le total du reste libre et les lignes budgétaires sont ceux du geste équivalent (retour lié + retour ordinaire + paiement courant), au centime, sur toutes les périodes',()=>{
    const r=ok(calcul(mixte())),b=ok(calcul(geste()));
    expect(libres(r.resultat)).toEqual(libres(b.resultat));expect(lignes(r.resultat)).toEqual(lignes(b.resultat));
    // les flux physiques diffèrent : le geste équivalent déplace 300 € vers le reste libre, le paiement direct n’est JAMAIS un apport (R7.7 inchangé)
    expect(b.resultat.situationEpargne?.apportsPeriode).toBe(30000);expect(r.resultat.situationEpargne?.apportsPeriode).toBe(0);
    expect(compte(r.resultat).solde).toBe(compte(b.resultat).solde);expect(compte(r.resultat).solde).toBe(8000);
  });
  it('A-6 : le reste libre ne diffère du paiement depuis le compte courant que du seul dépassement de 20 €, une fois (ni +300 ni +280 ni double déduction)',()=>{
    const r=ok(calcul(mixte()));
    const courant=monde({facture:30000,depart:10000});payer(courant,'pay',30000,fev(20));
    const t=general(courant);
    expect(libres(r.resultat)).toEqual(libres(t).map((x,i)=>i===1&&x!==null?x+2000:x));
  });
  it('A-7 : équation de conservation (T6) et équation de fiabilité justes sur toutes les périodes ; la couverture figure au côté des entrées, jamais dans les apports',()=>{
    const r=ok(calcul(mixte()));equationsJustes(r.resultat);
    const fev_=r.resultat.periodes[1]!;
    const eq=fev_.budgets.equation!;
    // entrées = revenus + cumulés entrants + apports (0) + couverture (20 €)
    expect(eq.gauche).toBe(fev_.revenus+fev_.budgets.cumulesEntrants+fev_.budgets.deplacements.apportsEpargne+2000);
    expect(eq.gauche).toBe(eq.droite);
  });
  it('A-8 : les virements réels restent distincts de la correction : un vrai retour d’épargne ordinaire de 15 € reste un apport de 15 €, la couverture de 20 € reste à part',()=>{
    const m=mixte();retour(m,'ap',1500,fev(21),false);
    const r=ok(calcul(m));
    expect(listes(r.resultat).map(d=>d.id)).toEqual(['ap']);                                         // seul le geste de l’utilisateur est une opération
    expect(r.resultat.periodes[1]!.budgets.deplacements.apportsEpargne).toBe(1500);
    expect(r.resultat.situationEpargne).toMatchObject({apportsPeriode:1500,paiementsDirectsPeriode:30000});
    expect(couvertures(r.resultat)).toMatchObject([{montant:2000}]);
    // même résultat budgétaire que le geste équivalent avec le même retour de 15 €
    const b=geste();retour(b,'ap',1500,fev(21),false);const rb=ok(calcul(b));
    expect(libres(r.resultat)).toEqual(libres(rb.resultat));expect(lignes(r.resultat)).toEqual(lignes(rb.resultat));
    equationsJustes(r.resultat);
  });
  it('A-9 : deux acomptes, seul le second dépasse la réserve : une seule couverture, de 20 €, à la date du second ; le premier acompte n’en a aucune',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,fev(5));
    payer(m,'p1',15000,fev(10),{direct:'A',solde:false});payer(m,'p2',15000,fev(20),{direct:'A'});confirmer(m,'cm','p2',2000);
    const r=ok(calcul(m));
    expect(couvertures(r.resultat)).toMatchObject([{date:fev(20),montant:2000,budgetId:'prov',compteId:'A'}]);
    expect(listes(r.resultat)).toEqual([]);equationsJustes(r.resultat);
    expect(r.resultat.periodes.map(p=>p.budgets.deplacements.apportsEpargne)).toEqual(r.resultat.periodes.map(()=>0));
  });
  it('A-10 : ordre de saisie indifférent, entrées jamais modifiées',()=>{
    const m=mixte();const avant=structuredClone(m);
    const a=ok(calcul(m)),i=structuredClone(m);
    i.bb.deplacements!.reverse();i.liens.reverse();i.ff.versements!.reverse();i.ee.paiementsDepuisEpargne!.reverse();i.ee.confirmationsPaiementMixte!.reverse();
    expect(ok(calcul(i))).toEqual(a);expect(m).toEqual(avant);
  });
  it('A-11 : sans paiement mixte confirmé (paiement entièrement localisé, sans confirmation, sans paiement direct) : aucun champ nouveau, résultat strictement inchangé',()=>{
    const m=monde({facture:28000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});
    const r=ok(calcul(m));
    expect(couvertures(r.resultat)).toEqual([]);
    r.resultat.periodes.forEach(p=>expect('couverturesParEpargne' in p.budgets.deplacements).toBe(false));
    const s=monde({facture:30000,depart:10000});payer(s,'pay',30000,fev(20));
    general(s).periodes.forEach(p=>expect('couverturesParEpargne' in p.budgets.deplacements).toBe(false));
    equationsJustes(r.resultat);
  });
  it('A-12 : le calcul général (hors E1) du même monde ne voit aucune couverture ni aucun faux virement : la facture reste enregistrée comme un paiement réel de 300 €',()=>{
    const g=general(mixte());
    expect(g.situationEpargne?.paiementsDirectsPeriode).toBe(30000);
    g.periodes.forEach(p=>expect('couverturesParEpargne' in p.budgets.deplacements).toBe(false));
  });
  it('A-13 : un dépôt ordinaire la veille et un dépôt le lendemain ne changent ni la couverture ni les opérations présentées, seulement ce que ces dépôts coûtent au reste libre',()=>{
    const m:Mon=mixte();depot(m,'dep',25,3000);
    const r=ok(calcul(m));
    expect(couvertures(r.resultat)).toMatchObject([{montant:2000}]);
    expect(listes(r.resultat).map(d=>d.id)).toEqual(['dep']);
    const b=geste();depot(b,'dep',25,3000);const rb=ok(calcul(b));
    expect(libres(r.resultat)).toEqual(libres(rb.resultat));
  });
});

// ── Compléments ajoutés APRÈS le code (mutants survivants de la campagne de mutations) : l'entrée interne `couvertures` et l'avertissement d'origine indéterminée.
describe('V1.93 A (compléments, ajoutés après le code) : validation de l’entrée interne et avertissement d’origine',()=>{
  const compteA:CompteEpargne={id:'A',libelle:'A',mode:'virements',soldes:[{id:'s',date:MOIS(1),montant:0,rang:1}],reserves:[]};
  const couv=(id:string,sur:Record<string,unknown>={})=>({id,paiementMouvementId:'pm',date:'2027-03-25',montant:10000,budgetId:'courses',compteId:'A',...sur});
  const calculerAvec=(cv:ReturnType<typeof couv>[])=>{
    const v=deplacement('v','2027-03-20',30000,RESTE_LIBRE,{genre:'epargne',compteId:'A'});
    const {f,b}=jeuDeDepart({deplacements:[v],deplacementsDistincts:['v']});
    return calculerBilansAvecEpargneVentilee(f,b,b.deplacements??[],{declarations:[declaration('d2',MOIS(2),60000,0,{faiteLe:'2027-03-20T23:59:00Z'})]},{comptes:[compteA]},{jusquau:FIN(3),aujourdhui:FIN(3)},{},{},undefined,cv);
  };
  it('A-14 : une couverture dupliquée, nulle, négative ou d’un budget inexistant est refusée (jamais ignorée) ; une couverture hors des périodes n’est jamais listée',()=>{
    expect(()=>calculerAvec([couv('c1'),couv('c1')])).toThrow();
    expect(()=>calculerAvec([couv('c1',{montant:0})])).toThrow();
    expect(()=>calculerAvec([couv('c1',{montant:-5})])).toThrow();
    expect(()=>calculerAvec([couv('c1',{budgetId:'inconnu'})])).toThrow();
    const hors=calculerAvec([couv('c1',{date:'2027-09-01'})]);
    expect(hors.periodes.flatMap(p=>p.budgets.deplacements.couverturesParEpargne??[])).toEqual([]);
    expect(JSON.stringify(hors.periodes.map(p=>p.budgets.deplacements))).not.toContain('"c1"');
    expect(hors.deplacementsHorsPeriodes.map(x=>x.id)).toEqual([]);                  // jamais listée parmi les déplacements hors périodes (ce n'est pas une opération)
    const dans=calculerAvec([couv('c1')]);
    expect(dans.periodes.flatMap(p=>p.budgets.deplacements.couverturesParEpargne??[])).toEqual([{id:'c1',date:'2027-03-25',budgetId:'courses',compteId:'A',montant:10000,rendu:0}]);
  });
  it('A-15 : l’origine indéterminée d’une couverture est signalée sur le PAIEMENT réel, jamais sur l’identifiant technique de la couverture',()=>{
    const r=calculerAvec([couv('paiement-mixte:pm')]);
    const avertissements=r.situationEpargne!.avertissements;
    expect(avertissements).toContainEqual({code:'origine-indeterminee',mouvementId:'pm',date:'2027-03-25',montant:10000});
    expect(avertissements.some(a=>String((a as {mouvementId?:string}).mouvementId).startsWith('paiement-mixte:'))).toBe(false);
  });
});
