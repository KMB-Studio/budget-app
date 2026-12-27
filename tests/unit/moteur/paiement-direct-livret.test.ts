// Lot 2C-4 : facture payée DIRECTEMENT depuis un livret d'épargne, sans double comptage avec les provisions.
// Écrit AVANT le correctif (méthode « tests avant programmation ») : les attendus viennent des règles R4.11, R8.2, R8.4, R8.5,
// R8.11, R9.3, de S-60, S-213 et de M10, jamais d'une sortie du moteur. Toutes les données sont fictives.
//
// Principe testé : une facture payée depuis un livret est UN SEUL paiement (le versement de la charge). Il consomme la provision
// UNE fois (ou compte comme charge UNE fois s'il n'y a pas de provision). La sortie du livret est un fait de provenance : elle
// n'est ni un apport (argent qui entre dans le reste libre), ni un revenu, ni une seconde consommation. Elle ne change AUCUN
// montant du budget : elle change seulement le stock du livret et la lecture « mis de côté ».
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargne,calculerBilansAvecEpargneEtMisesDeCote,
  type CompteEpargne,type FaitsBudgets,type FaitsEpargne,type FaitsMoteur,type LienMiseDeCoteProvision} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,ligneDe} from './aides-budgets';
import {mensuelle,regle} from './aides';

const CLE='taxe@2027-12-15';
const OPT={aujourdhui:'2027-12-20',jusquau:'2027-12-31'} as const;
const LIBRE_SANS_PAIEMENT=Array<number>(12).fill(27232); // S-60 : 322,32 − 50,00 par période, y compris décembre.

function taxe(ff:FaitsMoteur,id='taxe',montant=60000,ancrage='2020-12-15'):void{
  ff.regles.push({...regle(id,'charge','Taxe fictive',montant,{type:'annuelle',ancrage}),categorie:'taxe'});
}
function monde(){
  const ff=faitsJeuDeDepart();taxe(ff);
  ff.versements=[{id:'pay',echeanceCle:CLE,montant:60000,dateReelle:'2027-12-15'}];
  ff.statuts=[{cle:CLE,complete:true}];
  const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget('p',5000,[])],
    liensProvisions:[{id:'l',echeanceCle:CLE,mode:'provisionnee',budgetId:'p'}]};
  const livret=(montant:number,mode:CompteEpargne['mode']='virements'):CompteEpargne=>
    ({id:'A',libelle:'Livret fictif',mode,soldes:[{id:'s',date:'2027-01-01',rang:1,montant}],reserves:[]});
  const ee:FaitsEpargne={comptes:[livret(60000)],paiementsDepuisEpargne:[{id:'pd',versementId:'pay',compteId:'A'}]};
  return {ff,bb,ee,livret};
}
const copie=(m:ReturnType<typeof monde>):ReturnType<typeof monde>=>({ff:structuredClone(m.ff),bb:structuredClone(m.bb),ee:structuredClone(m.ee),livret:m.livret});
const sansFait=(ee:FaitsEpargne):FaitsEpargne=>{const {paiementsDepuisEpargne:_,...reste}=ee;return reste;};
const calcul=(m:ReturnType<typeof monde>,ee:FaitsEpargne=m.ee,o:{aujourdhui:string;jusquau:string}=OPT)=>
  calculerBilansAvecEpargne(structuredClone(m.ff),structuredClone(m.bb),{},structuredClone(ee),o);
const libres=(r:ReturnType<typeof calcul>)=>r.periodes.map(p=>p.resteLibre);
const A=(r:ReturnType<typeof calcul>)=>r.situationEpargne!.comptes[0]!;
const codes=(r:ReturnType<typeof calcul>)=>r.situationEpargne!.avertissements.map(a=>a.code).sort();

describe('Paiement direct depuis un livret : un seul paiement, aucun argent créé',()=>{
  it('provision suffisante : la provision est consommée une fois, le reste libre ne bouge pas, le livret baisse de 600,00 €',()=>{
    const m=monde(),r=calcul(m);
    expect(libres(r)).toEqual(LIBRE_SANS_PAIEMENT);
    expect(ligneDe(r,'2027-12-01','p')).toMatchObject({disponible:60000,depense:60000,depassement:0,restant:0});
    expect(A(r)).toMatchObject({solde:0,natureSolde:'calcule'});
    expect(r.situationEpargne).toMatchObject({paiementsDirectsPeriode:60000,apportsPeriode:0,misDeCotePeriode:0,economiesPeriode:null});
    expect(codes(r)).toEqual([]);
    expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
  it('le fait ne modifie AUCUN montant du budget : tout est identique à la même situation sans le fait, sauf le livret',()=>{
    const m=monde(),avec=calcul(m),sans=calcul(m,sansFait(m.ee));
    const {situationEpargne:sa,...resteAvec}=avec,{situationEpargne:ss,...resteSans}=sans;
    expect(resteAvec).toEqual(resteSans);
    expect(sa!.comptes[0]!.solde).toBe(0);
    expect(ss!.comptes[0]!.solde).toBe(60000); // sans le fait, le livret garde 600,00 € qui n'y sont plus
  });
  it('sans le fait (ou avec une liste vide) : forme et chiffres d’avant, aucune nouvelle clé',()=>{
    const m=monde(),sans=calcul(m,sansFait(m.ee)),vide=calcul(m,{...m.ee,paiementsDepuisEpargne:[]});
    expect(vide).toEqual(sans);
    expect(Object.keys(sans.situationEpargne!)).not.toContain('paiementsDirectsPeriode');
  });
  it('l’apport « épargne → reste libre » n’est plus nécessaire : le geste direct évite les +600,00 € de décembre',()=>{
    const m=monde(),direct=calcul(m);
    const contournement=copie(m);contournement.bb.deplacements=[{id:'ap',date:'2027-12-15',montant:60000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}}];
    const ancien=calcul(contournement,sansFait(m.ee));
    expect(libres(direct)[11]).toBe(27232);
    expect(libres(ancien)[11]).toBe(87232); // comportement historique du contournement : 600,00 € comptés une deuxième fois
  });
  it('facture NON provisionnée payée depuis le livret : une seule charge (S-33), le livret baisse, jamais d’apport',()=>{
    const m=monde();m.bb.liensProvisions=[{id:'l',echeanceCle:CLE,mode:'non-provisionnee'}];m.bb.budgets=budgetsJeuDeDepart();
    const r=calcul(m),sans=calcul(m,sansFait(m.ee));
    expect(libres(r)).toEqual(libres(sans));
    expect(libres(r)[11]).toBe(32232-60000); // S-33 : 322,32 − 600,00
    expect(A(r).solde).toBe(0);
    expect(r.situationEpargne).toMatchObject({apportsPeriode:0,paiementsDirectsPeriode:60000});
  });
  it('livret insuffisant : jamais refusé, alerte de manque et de stock négatif, aucun effet sur le budget',()=>{
    const m=monde();m.ee.comptes=[m.livret(10000)];
    const r=calcul(m);
    expect(libres(r)).toEqual(LIBRE_SANS_PAIEMENT);
    expect(A(r).solde).toBe(-50000);
    expect(r.situationEpargne!.avertissements).toEqual(expect.arrayContaining([
      expect.objectContaining({code:'A2',compteId:'A',montant:50000}),
      expect.objectContaining({code:'stock-negatif',compteId:'A',montant:50000})]));
  });
  it('livret en mode « soldes » : le solde déclaré après le paiement est expliqué, il n’est pas rapproché d’un revenu',()=>{
    const m=monde(),soldes=(avant:number,apres:number):CompteEpargne=>({id:'A',libelle:'Livret fictif',mode:'soldes',reserves:[],
      soldes:[{id:'s1',date:'2027-12-01',rang:1,montant:avant},{id:'s2',date:'2027-12-18',rang:2,montant:apres}]});
    m.ff.rentreesOccasionnelles=[{id:'cadeau',libelle:'Cadeau fictif',dateReelle:'2027-12-17',montant:60000}];
    const avec=calcul(m,{comptes:[soldes(60000,0)],paiementsDepuisEpargne:m.ee.paiementsDepuisEpargne!});
    const sans=calcul(m,{comptes:[soldes(60000,0)]});
    expect(A(avec).variation).toEqual({montant:-60000,expliquee:-60000,nonExpliquee:0});
    expect(avec.situationEpargne!.rapprochements).toEqual([]);
    expect(A(sans).variation.nonExpliquee).toBe(-60000);
    expect(sans.situationEpargne!.rapprochements).toHaveLength(1); // le piège évité : retrait pris pour un revenu de même montant
  });
});

describe('Paiements partiels : chaque versement a son état, aucune consommation en double',()=>{
  const partiel=(ac:object={},so:object={})=>{
    const m=monde();m.ff.versements=[
      {id:'ac',echeanceCle:CLE,montant:20000,dateReelle:'2027-11-20',...ac},
      {id:'so',echeanceCle:CLE,montant:40000,dateReelle:'2027-12-15',...so}];
    m.ee.paiementsDepuisEpargne=[{id:'pd1',versementId:'ac',compteId:'A'},{id:'pd2',versementId:'so',compteId:'A'}];
    return m;
  };
  it('acompte et solde tous deux payés depuis le livret : 600,00 € sortis en tout, 600,00 € consommés en tout',()=>{
    const m=partiel(),r=calcul(m);
    expect(libres(r)).toEqual(LIBRE_SANS_PAIEMENT);
    expect(ligneDe(r,'2027-12-01','p')).toMatchObject({depense:60000,depassement:0,restant:0});
    expect(A(r).solde).toBe(0);
    expect(r.situationEpargne).toMatchObject({paiementsDirectsPeriode:40000}); // la période de décembre ne voit que le solde
  });
  it('au 25 novembre, seul l’acompte est réalisé : le livret ne baisse que de 200,00 €, le solde est prévu',()=>{
    const m=partiel(),r=calcul(m,m.ee,{aujourdhui:'2027-11-25',jusquau:'2027-12-31'});
    expect(A(r).solde).toBe(40000);
    expect(r.situationEpargne).toMatchObject({paiementsDirectsPeriode:20000});
    expect(libres(r)).toEqual(libres(calcul(m,sansFait(m.ee),{aujourdhui:'2027-11-25',jusquau:'2027-12-31'})));
  });
  it('acompte payé depuis le livret, solde depuis le compte courant : seul l’acompte sort du livret',()=>{
    const m=partiel();m.ee.paiementsDepuisEpargne=[{id:'pd1',versementId:'ac',compteId:'A'}];
    const r=calcul(m);
    expect(A(r).solde).toBe(40000);
    expect(ligneDe(r,'2027-12-01','p')).toMatchObject({depense:60000,restant:0});
    expect(libres(r)).toEqual(LIBRE_SANS_PAIEMENT);
  });
  it('paiement déclaré par anticipation et non confirmé : rien ne sort du livret tant qu’il n’est pas confirmé',()=>{
    const m=monde();m.ff.versements![0]!.paiementAnticipe={confirmation:null};
    expect(A(calcul(m)).solde).toBe(60000);
    m.ff.versements![0]!.paiementAnticipe={confirmation:{dateDuFait:'2027-12-15',montant:60000,faiteLe:'2027-12-16'}};
    expect(A(calcul(m)).solde).toBe(0);
  });
  it('paiement daté après le calcul : prévu, le livret ne baisse pas encore',()=>{
    const m=monde(),r=calcul(m,m.ee,{aujourdhui:'2027-12-10',jusquau:'2027-12-31'});
    expect(A(r).solde).toBe(60000);
    expect(r.situationEpargne).toMatchObject({paiementsDirectsPeriode:0});
  });
});

describe('Remboursements : restitués à la provision une fois, jamais crédités au livret tout seuls',()=>{
  it('remboursement de 100,00 € dans la période : la provision retrouve 100,00 €, le reste libre et le livret ne changent pas',()=>{
    const m=monde();m.bb.remboursements=[{id:'mut',date:'2027-12-18',montant:10000,echeanceCle:CLE}];
    const r=calcul(m),sans=calcul(m,sansFait(m.ee));
    expect(ligneDe(r,'2027-12-01','p')).toMatchObject({depense:60000,remboursements:10000,restant:10000});
    expect(libres(r)).toEqual(LIBRE_SANS_PAIEMENT);
    expect(A(r).solde).toBe(0);
    expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
    const {situationEpargne:_a,...resteAvec}=r,{situationEpargne:_s,...resteSans}=sans;
    expect(resteAvec).toEqual(resteSans);
  });
  it('lecture « mis de côté » : le remboursement laisse 100,00 € réservés qui ne sont PAS au livret (manque 100,00 €), la sortie reste 600,00 €',()=>{
    const m=monde();m.bb.remboursements=[{id:'mut',date:'2027-12-18',montant:10000,echeanceCle:CLE}];
    const liens:LienMiseDeCoteProvision[]=[{budgetId:'p',compteId:'A',mouvementIds:[],paiementIds:['pd']}];
    const l=calculerBilansAvecEpargneEtMisesDeCote(m.ff,m.bb,{},m.ee,OPT,liens).provisions[0]!;
    expect(l).toMatchObject({reserve:10000,misDeCote:0,utilise:60000,misDeCoteApresPaiements:0,manque:10000,surplus:0,etat:'chiffre'});
  });
  it('remboursement reçu la période suivante : dépense négative hors budget, +100,00 € au reste libre de janvier (R9.3), provision déjà soldée',()=>{
    const m=monde();m.bb.remboursements=[{id:'mut',date:'2028-01-10',montant:10000,echeanceCle:CLE}];
    const o={aujourdhui:'2028-01-20',jusquau:'2028-01-31'};
    const r=calcul(m,m.ee,o),sans=calcul(m,sansFait(m.ee),o);
    expect(libres(r)).toEqual(libres(sans));
    expect(libres(r)[12]).toBe(32232+10000);
    expect(A(r).solde).toBe(0);
  });
});

describe('Lecture « mis de côté » après un paiement direct (R4.11, R8.11, S-213)',()=>{
  const miseDeCote=()=>{
    const m=monde();m.ee.comptes=[m.livret(5000)];
    m.bb.deplacements=Array.from({length:11},(_,i)=>({id:'v'+i,date:`2027-${String(i+1).padStart(2,'0')}-12`,montant:5000,
      de:{genre:'reste-libre' as const},vers:{genre:'epargne' as const,compteId:'A'}}));
    const ids=Array.from({length:11},(_,i)=>'v'+i);
    return {m,ids};
  };
  const lire=(m:ReturnType<typeof monde>,liens:LienMiseDeCoteProvision[],o:{aujourdhui:string;jusquau:string}=OPT)=>calculerBilansAvecEpargneEtMisesDeCote(m.ff,m.bb,{},m.ee,o,liens);
  it('550,00 € mis de côté, 600,00 € payés depuis le livret : plus rien de mis de côté, 50,00 € payés au-delà ; plus de « surplus » fantôme',()=>{
    const {m,ids}=miseDeCote();
    const r=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids,paiementIds:['pd']}]);
    expect(r.provisions[0]).toMatchObject({misDeCote:55000,utilise:60000,misDeCoteApresPaiements:0,excedentPaye:5000,
      reserve:0,manque:0,surplus:0,etat:'chiffre',motifs:[],paiementsRealises:[{id:'paiement-direct:pd',date:'2027-12-15',montant:60000}],paiementsNonRealises:[]});
    expect(r.resultat.situationEpargne!.comptes[0]!.solde).toBe(0);
  });
  it('sans le fait et sans « paiementIds » : la lecture est celle d’avant, champ pour champ, sans nouvelle clé',()=>{
    const {m,ids}=miseDeCote();m.ee=sansFait(m.ee);
    const p=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids}]).provisions[0]!;
    expect(p).toMatchObject({misDeCote:55000,reserve:0,manque:0,surplus:55000,etat:'chiffre'});
    for(const cle of ['utilise','misDeCoteApresPaiements','excedentPaye','paiementsRealises','paiementsNonRealises'])expect(Object.keys(p)).not.toContain(cle);
  });
  it('le fait est fourni mais le lien ne le cite pas : le livret est vidé de 600,00 €, les 550,00 € mis de côté n’y tiennent plus, donc à vérifier (jamais un chiffre faux)',()=>{
    const {m,ids}=miseDeCote();
    const p=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids}]).provisions[0]!;
    expect(p).toMatchObject({etat:'a-verifier',misDeCote:null,manque:null,surplus:null});
    expect(p.motifs).toContain('stock-a-verifier');
  });
  it('la sortie du livret n’est pas une « sortie à ventiler » (elle est expliquée), alors qu’un apport du même montant l’est toujours',()=>{
    const {m,ids}=miseDeCote();
    const direct=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids,paiementIds:['pd']}]).provisions[0]!;
    expect(direct.motifs).not.toContain('sortie-a-ventiler');
    const apport=copie(m);apport.ee.paiementsDepuisEpargne=[];
    apport.bb.deplacements!.push({id:'ap',date:'2027-12-15',montant:60000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}});
    const ancien=lire(apport,[{budgetId:'p',compteId:'A',mouvementIds:ids}]).provisions[0]!;
    expect(ancien).toMatchObject({etat:'a-verifier',misDeCote:null});
    expect(ancien.motifs).toContain('sortie-a-ventiler');
  });
  it('référence inconnue, déjà utilisée par une autre provision, ou d’une autre échéance : à vérifier, jamais devinée',()=>{
    const {m,ids}=miseDeCote();
    const inconnu=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids,paiementIds:['absent']}]).provisions[0]!;
    expect(inconnu).toMatchObject({etat:'a-verifier',misDeCote:null});expect(inconnu.motifs).toContain('paiement-introuvable');
    const deux=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids,paiementIds:['pd']},{budgetId:'q',compteId:'A',mouvementIds:[],paiementIds:['pd']}]).provisions;
    for(const x of deux.filter(y=>['p','q'].includes(y.budgetId)))expect(x.motifs).toContain('paiement-reutilise');
    const autre=copie(m);autre.bb.liensProvisions=[{id:'l',echeanceCle:CLE,mode:'provisionnee',budgetId:'q'}];autre.bb.budgets.push(budget('q',0,[]));
    const incompatible=lire(autre,[{budgetId:'p',compteId:'A',mouvementIds:ids,paiementIds:['pd']}]).provisions.find(x=>x.budgetId==='p')!;
    expect(incompatible.motifs).toContain('paiement-incompatible');
    const mauvaisCompte=copie(m);mauvaisCompte.ee.comptes!.push({id:'B',libelle:'Autre',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]});
    expect(lire(mauvaisCompte,[{budgetId:'p',compteId:'B',mouvementIds:[],paiementIds:['pd']}]).provisions[0]!.motifs).toContain('paiement-incompatible');
  });
  it('paiement non encore réalisé (daté après le calcul) : listé à part, rien n’est déduit de la mise de côté',()=>{
    const {m,ids}=miseDeCote();
    const p=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids,paiementIds:['pd']}],{aujourdhui:'2027-12-10',jusquau:'2027-12-31'}).provisions[0]!;
    expect(p).toMatchObject({misDeCote:55000,utilise:0,misDeCoteApresPaiements:55000,excedentPaye:0,paiementsRealises:[],paiementsNonRealises:[{id:'paiement-direct:pd',montant:60000}]});
  });
  it('le résultat historique de la même situation est inchangé par la lecture (aucun effet sur les montants)',()=>{
    const {m,ids}=miseDeCote(),initial=JSON.stringify([m.ff,m.bb,m.ee]);
    const r=lire(m,[{budgetId:'p',compteId:'A',mouvementIds:ids,paiementIds:['pd']}]);
    expect(r.resultat).toEqual(calculerBilansAvecEpargne(m.ff,m.bb,{},m.ee,OPT));
    expect(JSON.stringify([m.ff,m.bb,m.ee])).toBe(initial);
  });
});

describe('Plusieurs provisions sur un même livret : jamais de ventilation arbitraire',()=>{
  // Deux taxes de 300,00 € (15 octobre et 15 décembre), provisions de 30,00 € et 25,00 € par période.
  const deux=(miseDeCoteP1:number)=>{
    const ff=faitsJeuDeDepart();taxe(ff,'t1',30000,'2020-10-15');taxe(ff,'t2',30000,'2020-12-15');
    ff.versements=[{id:'pay1',echeanceCle:'t1@2027-10-15',montant:30000,dateReelle:'2027-10-15'}];
    ff.statuts=[{cle:'t1@2027-10-15',complete:true}];
    const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget('p1',3000,[]),budget('p2',2500,[])],
      liensProvisions:[{id:'l1',echeanceCle:'t1@2027-10-15',mode:'provisionnee',budgetId:'p1'},{id:'l2',echeanceCle:'t2@2027-12-15',mode:'provisionnee',budgetId:'p2'}],
      deplacements:[{id:'va',date:'2027-03-12',montant:miseDeCoteP1,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}},
        {id:'vb',date:'2027-04-12',montant:30000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}]};
    const ee:FaitsEpargne={comptes:[{id:'A',libelle:'Livret partagé',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]}],
      paiementsDepuisEpargne:[{id:'pd1',versementId:'pay1',compteId:'A'}]};
    return {ff,bb,ee};
  };
  const o={aujourdhui:'2027-10-20',jusquau:'2027-12-31'};
  const liens:LienMiseDeCoteProvision[]=[{budgetId:'p1',compteId:'A',mouvementIds:['va'],paiementIds:['pd1']},{budgetId:'p2',compteId:'A',mouvementIds:['vb']}];
  it('première facture payée depuis le livret : 300,00 € sortent, seule la provision de cette facture est diminuée, l’autre est intacte',()=>{
    const {ff,bb,ee}=deux(30000);
    const {resultat,provisions}=calculerBilansAvecEpargneEtMisesDeCote(ff,bb,{},ee,o,liens);
    const p1=provisions.find(x=>x.budgetId==='p1')!,p2=provisions.find(x=>x.budgetId==='p2')!;
    expect(resultat.situationEpargne!.comptes[0]!.solde).toBe(30000);
    expect(p1).toMatchObject({misDeCote:30000,utilise:30000,misDeCoteApresPaiements:0,excedentPaye:0,reserve:0,manque:0,surplus:0,etat:'chiffre'});
    expect(p2).toMatchObject({misDeCote:30000,reserve:25000,manque:0,surplus:5000,etat:'chiffre'});
    expect(ligneDe(resultat,'2027-10-01','p1')).toMatchObject({disponible:30000,depense:30000,restant:0,depassement:0});
    expect(ligneDe(resultat,'2027-10-01','p2').restant).toBe(25000);
  });
  it('seulement 200,00 € mis de côté pour la première facture : le livret ne peut plus contenir les deux mises de côté, les deux sont à vérifier',()=>{
    const {ff,bb,ee}=deux(20000);
    const {resultat,provisions}=calculerBilansAvecEpargneEtMisesDeCote(ff,bb,{},ee,o,liens);
    expect(resultat.situationEpargne!.comptes[0]!.solde).toBe(20000);
    for(const x of provisions){expect(x).toMatchObject({etat:'a-verifier',misDeCote:null,manque:null,surplus:null});expect(x.motifs).toContain('stock-a-verifier');}
  });
  it('les montants du budget sont les mêmes avec ou sans le fait, pour les deux provisions',()=>{
    const {ff,bb,ee}=deux(30000),{paiementsDepuisEpargne:_,...sans}=ee;
    const a=calculerBilansAvecEpargne(ff,bb,{},ee,o),b=calculerBilansAvecEpargne(ff,bb,{},sans,o);
    expect({...a,situationEpargne:null}).toEqual({...b,situationEpargne:null});
  });
});

describe('Validation du fait : jamais refusé sans raison, jamais deviné',()=>{
  it('versement inconnu, versement d’une autre nature, compte inconnu : avertissements, aucune sortie inventée',()=>{
    const m=monde();m.ff.regles.push(mensuelle('rente','revenu','Revenu fictif',10000,5));
    m.ff.versements!.push({id:'rv',echeanceCle:'rente@2027-12-05',montant:10000,dateReelle:'2027-12-05'});
    m.ee.paiementsDepuisEpargne=[{id:'x1',versementId:'absent',compteId:'A'},{id:'x2',versementId:'rv',compteId:'A'}];
    const r=calcul(m);
    expect(r.situationEpargne!.avertissements).toEqual(expect.arrayContaining([
      expect.objectContaining({code:'paiement-direct-introuvable',mouvementId:'x1'}),
      expect.objectContaining({code:'paiement-direct-incompatible',mouvementId:'x2'})]));
    expect(A(r).solde).toBe(60000); // aucune sortie inventée
    // Compte inconnu : comme pour tout mouvement d'épargne, il n'est attribué à aucun autre compte (stock ambigu), jamais deviné.
    m.ee.paiementsDepuisEpargne=[{id:'x3',versementId:'pay',compteId:'Z'}];
    const z=calcul(m);
    expect(z.situationEpargne!.avertissements).toEqual(expect.arrayContaining([expect.objectContaining({code:'compte-inconnu',compteId:'Z'})]));
    expect(A(z).solde).toBeNull();
  });
  it('un même versement déclaré deux fois pour le même compte : une seule sortie (jamais deux fois 600,00 €), avertissement de doublon',()=>{
    const m=monde();m.ee.paiementsDepuisEpargne=[{id:'pd',versementId:'pay',compteId:'A'},{id:'pd2',versementId:'pay',compteId:'A'}];
    const r=calcul(m);
    expect(A(r).solde).toBe(0);
    expect(r.situationEpargne!.avertissements).toEqual(expect.arrayContaining([expect.objectContaining({code:'paiement-direct-duplique'})]));
  });
  it('un même versement attribué à deux comptes : le livret n’est attribué à aucun (stock ambigu), jamais deviné',()=>{
    const m=monde();m.ee.comptes!.push({id:'B',libelle:'Autre',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:60000}],reserves:[]});
    m.ee.paiementsDepuisEpargne=[{id:'pd',versementId:'pay',compteId:'A'},{id:'pd2',versementId:'pay',compteId:'B'}];
    const r=calcul(m);
    expect(r.situationEpargne!.comptes.map(c=>c.solde)).toEqual([null,null]);
    expect(codes(r)).toEqual(expect.arrayContaining(['paiement-direct-duplique','stock-ambigu']));
  });
  it('identifiants vides ou répétés, montant ou liste invalides : erreur claire du moteur',()=>{
    const m=monde();
    for(const mauvais of [[{id:'',versementId:'pay',compteId:'A'}],[{id:'a',versementId:'pay',compteId:'A'},{id:'a',versementId:'pay',compteId:'A'}],
      [{id:'a',versementId:'',compteId:'A'}],[{id:'a',versementId:'pay',compteId:''}]])
      expect(()=>calcul(m,{...m.ee,paiementsDepuisEpargne:mauvais})).toThrow();
    expect(()=>calcul(m,{...m.ee,paiementsDepuisEpargne:'oui' as never})).toThrow();
  });
  it('versement antérieur au début du suivi : ignoré comme les autres faits d’avant le suivi',()=>{
    const m=monde();m.ff.versements![0]!.dateReelle='2026-06-15';
    expect(A(calcul(m)).solde).toBe(60000);
  });
});
