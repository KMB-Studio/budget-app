// M2 : une réservation déjà suivie rejoint une provision par un déplacement explicite, sans second stock.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecBudgets,calculerBilansAvecEpargne,type FaitsBudgets,type FaitsMoteur} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,bilanDu} from './aides-budgets';
import {regle} from './aides';
const debut='2027-01-01',cle='taxe@2027-12-15',date='2027-02-10';
const o={jusquau:'2027-12-31',aujourdhui:'2027-02-15'} as const;
const charge={...regle('taxe','charge','Taxe annuelle',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'};
function f():FaitsMoteur{const base=faitsJeuDeDepart();return {...base,regles:[...base.regles,charge]};}
function b(montant=30000,stock=40000):FaitsBudgets{return {
  budgets:[...budgetsJeuDeDepart(),{...budget('reserve',stock,[],{debut}),dotations:[{dateEffet:debut,montant:stock},{dateEffet:'2027-02-01',montant:0}]},budget('p',0,[],{debut})],
  liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'p',sourceDeplacementId:'affecter'}],
  deplacements:[{id:'affecter',date,montant,de:{genre:'budget',budgetId:'reserve'},vers:{genre:'budget',budgetId:'p'}}],
};}
const ligne=(p:ReturnType<typeof bilanDu>,id='p')=>p.budgets.lignes.find(x=>x.budgetId===id)!;
const garde=(bb:FaitsBudgets,raison:string,ff=f(),opt:typeof o|{jusquau:string;aujourdhui?:string}=o)=>{
  const r=calculerBilansAvecBudgets(ff,bb,opt);
  expect(r.periodes.every(p=>p.resteLibre===null&&p.incoherences.some(k=>k.code==='K7'&&k.donnees.raison===raison))).toBe(true);
  return r;
};
describe('M2 : affectation explicite d’une réserve déjà suivie',()=>{
  it('300 € sur les 400 € déjà réservés : source diminuée, destination augmentée, reste libre inchangé, A7 sur les 300 € manquants',()=>{
    const bb=b(),ff=f(),avant=JSON.stringify([ff,bb]);
    const r=calculerBilansAvecBudgets(ff,bb,o),fev=bilanDu(r,'2027-02-01');
    expect(ligne(fev,'reserve')).toMatchObject({cumuleEntrant:40000,deplacementsSortants:30000,restant:10000});
    expect(ligne(fev)).toMatchObject({cumuleEntrant:0,deplacementsEntrants:30000,restant:30000,restantSur:0,restantNonConfirme:30000});
    expect(ligne(fev).cumulInitialDeclare).toBeUndefined();
    expect(ligne(fev,'reserve').restant+ligne(fev).restant).toBe(40000);
    expect(fev.resteLibre).toBe(32232);expect(fev.budgets.deplacements.liste).toHaveLength(1);
    expect(fev.budgets.deplacements.liste[0]).toMatchObject({couvert:30000,nonCouvert:0,dontNonConfirme:30000,origines:[{periodeDebut:'2027-01-01',montant:30000,statut:'non-confirme'}]});
    expect(fev.projectionsProvisions?.[0]).toMatchObject({sourceDeplacementId:'affecter',projection:{cumulProjete:30000,ecart:30000}});
    expect(fev.projectionsProvisions?.[0]?.projection.suggestion.map(x=>x.proposee)).toEqual([...Array(3).fill(2728),...Array(8).fill(2727)]);
    expect(ligne(r.periodes.at(-1)!)).toMatchObject({depense:60000,depassement:30000,restant:0});
    expect(r.periodes.every(p=>p.budgets.equation?.juste)).toBe(true);expect(JSON.stringify([ff,bb])).toBe(avant);
  });
  it('le mois suivant le stock est déjà dans le cumul entrant et ne doit pas être ajouté à nouveau',()=>{
    const r=calculerBilansAvecBudgets(f(),b(),{...o,aujourdhui:'2027-03-15'}),mars=bilanDu(r,'2027-03-01');
    expect(ligne(mars)).toMatchObject({cumuleEntrant:30000,deplacementsEntrants:0,restant:30000});
    expect(mars.projectionsProvisions?.[0]?.projection).toMatchObject({cumulProjete:30000,ecart:30000});
  });
  it('la confirmation de janvier préserve exactement la provenance réelle du déplacement, sans nouvelle confirmation',()=>{
    const bb=b();bb.confirmations=[{id:'c',periodeDebut:debut,jusquau:'2027-01-31',faiteLe:'2027-02-01T10:00:00Z'}];
    const r=calculerBilansAvecEpargne(f(),bb,{}, {comptes:[]},o),fev=bilanDu(r,'2027-02-01');
    expect(ligne(fev).restantSur).toBe(30000);expect(ligne(fev).restantNonConfirme).toBe(0);
    expect(fev.budgets.deplacements.liste[0]?.origines).toEqual([{periodeDebut:debut,montant:30000,statut:'sur'}]);
  });
  it('si le déplacement est annulé, la réserve revient à son budget et le rattachement est à vérifier',()=>{
    const bb=b();bb.deplacements![0]!.annule=true;const r=garde(bb,'affectation-initiale-a-verifier');
    expect(ligne(bilanDu(r,'2027-02-01'),'reserve').restant).toBe(40000);
    expect(ligne(bilanDu(r,'2027-02-01')).restant).toBe(0);
  });
  it('un lien sans déplacement existant n’invente aucun montant',()=>{const bb=b();bb.deplacements=[];garde(bb,'affectation-initiale-a-verifier');});
  it('si le mouvement ne prend pas une réserve de budget, il n’est pas un cumul initial lié',()=>{const bb=b();bb.deplacements![0]!.de={genre:'reste-libre'};garde(bb,'affectation-initiale-a-verifier');});
  it('un mouvement partiellement couvert reste à vérifier même si l’utilisateur garde le déplacement M5',()=>{
    const bb=b(30000,20000);bb.deplacements![0]!.gardeCouvertA=20000;
    const r=garde(bb,'reserve-initiale-insuffisante');const fev=bilanDu(r,'2027-02-01');
    expect(fev.budgets.deplacements.liste[0]).toMatchObject({couvert:20000,nonCouvert:10000,garde:true});
    expect(fev.projectionsProvisions?.[0]?.projection.ecart??null).toBeNull();
  });
  it('ne réutilise jamais le même déplacement pour deux cycles',()=>{
    const bb=b();bb.budgets.push(budget('p2',0,[],{debut}));bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe@2028-12-15',mode:'provisionnee',budgetId:'p2',sourceDeplacementId:'affecter'});
    garde(bb,'affectation-initiale-reutilisee');
  });
  it('un mouvement futur ou déclaré par anticipation ne devient pas une réserve acquise',()=>{
    garde(b(),'affectation-initiale-a-verifier',f(),{...o,aujourdhui:'2027-02-01'});
    const bb=b();bb.deplacements![0]!.paiementAnticipe={confirmation:null};garde(bb,'affectation-initiale-a-verifier');
  });
  it('une réserve distincte et une affectation existante ne peuvent pas être cumulées par un lien ambigu',()=>{
    const bb=b();const l=bb.liensProvisions![0]!;if(l.mode==='provisionnee')l.sourceInitiale='distincte';
    bb.cumulsInitiauxProvisions=[{id:'distincte',montant:30000,distinction:'distincte-des-sommes-suivies'}];garde(bb,'sources-initiales-contradictoires');
  });
  it('horizon court : le mouvement reste unique, sans inventer la facture hors affichage',()=>{
    const r=calculerBilansAvecBudgets(f(),b(),{jusquau:'2027-02-28',aujourdhui:o.aujourdhui});
    expect(r.periodes).toHaveLength(2);expect(ligne(r.periodes[1]!).restant).toBe(30000);
    expect(r.periodes.every(p=>!p.aVerifier)).toBe(true);expect(r.periodes.flatMap(p=>p.lignes).some(l=>l.id===cle)).toBe(false);
  });
  it('si la facture déjà réglée au même rang comptable provient de la réserve, une seule consommation avec reliquat',()=>{
    const ff=f();ff.versements=[{id:'paye',echeanceCle:cle,montant:28000,dateReelle:'2027-12-15'}];ff.statuts=[{cle,complete:true}];
    const r=calculerBilansAvecBudgets(ff,b(),{...o,aujourdhui:'2027-12-31'}),dec=r.periodes.at(-1)!;
    expect(ligne(dec)).toMatchObject({depense:28000,depassement:0,restant:2000});
    expect(dec.resteLibre).toBe(32232);expect(r.periodes.every(p=>p.budgets.equation?.juste)).toBe(true);
  });
  it('si un acompte est déjà saisi ou un autre mouvement touche la provision, le cas reste à ventiler',()=>{
    const ff=f();ff.versements=[{id:'acompte',echeanceCle:cle,montant:1000,dateReelle:'2027-03-15'}];
    garde(b(),'provenance-a-ventiler',ff);
    const bb=b();bb.deplacements!.push({id:'autre',date:'2027-04-15',montant:100,de:{genre:'budget',budgetId:'p'},vers:{genre:'reste-libre'}});garde(bb,'affectation-initiale-a-verifier');
  });
  it('une correction ancienne du budget source peut invalider la couverture, sans effacer le déplacement',()=>{
    const bb=b();const avant=calculerBilansAvecBudgets(f(),bb,o);
    expect(bilanDu(avant,'2027-02-01').budgets.deplacements.liste[0]?.couvert).toBe(30000);
    bb.budgets.find(x=>x.id==='reserve')!.dotations[0]!.montant=25000;
    const apres=garde(bb,'reserve-initiale-insuffisante');
    expect(bilanDu(apres,'2027-02-01').budgets.deplacements.liste[0]).toMatchObject({id:'affecter',montant:30000,couvert:25000,nonCouvert:5000});
  });
  it('une autre enveloppe de provision comme source, une date sans rang antérieur ou une date non attestée restent à vérifier',()=>{
    const bb=b();bb.liensProvisions!.push({id:'r',echeanceCle:'taxe@2028-12-15',mode:'provisionnee',budgetId:'reserve'});
    garde(bb,'affectation-initiale-a-verifier');
    const same=b();same.deplacements![0]!.date='2027-12-01';garde(same,'affectation-initiale-a-verifier',f(),{...o,aujourdhui:'2027-12-05'});
    garde(b(),'affectation-initiale-a-verifier',f(),{jusquau:o.jusquau});
  });
  it('deux mouvements distincts d’un même stock ne comptent que les parts réellement disponibles',()=>{
    const bb=b(30000,50000);bb.budgets.push(budget('p2',0,[],{debut}));bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe@2028-12-15',mode:'provisionnee',budgetId:'p2',sourceDeplacementId:'autre'});
    bb.deplacements!.push({id:'autre',date:'2027-02-11',montant:20000,de:{genre:'budget',budgetId:'reserve'},vers:{genre:'budget',budgetId:'p2'}});
    const r=calculerBilansAvecBudgets(f(),bb,o),fev=bilanDu(r,'2027-02-01');
    expect(fev.aVerifier).toBe(false);expect([ligne(fev,'reserve').restant,ligne(fev).restant,ligne(fev,'p2').restant]).toEqual([0,30000,20000]);
    const inverse=structuredClone(bb);inverse.liensProvisions!.reverse();inverse.deplacements!.reverse();
    expect(calculerBilansAvecBudgets(f(),inverse,o)).toEqual(r);
    bb.deplacements![1]!.montant=30000;garde(bb,'reserve-initiale-insuffisante');
  });
  it('oracle indépendant : 120 combinaisons couverture, dotations et factures',()=>{
    for(const stock of [100,10000,30000,40000,60000])
      for(const montant of [1,100,10000,30000])
        for(const dotation of [0,500])
          for(const facture of [100,30000,60000]){
            const bb=b(montant,stock);bb.budgets.at(-1)!.dotations=[{dateEffet:debut,montant:dotation}];
            const ff=f();ff.versements=[{id:'paye',echeanceCle:cle,montant:facture,dateReelle:'2027-12-15'}];ff.statuts=[{cle,complete:true}];
            const r=calculerBilansAvecBudgets(ff,bb,{...o,aujourdhui:'2027-12-31'}),fev=bilanDu(r,'2027-02-01'),dec=r.periodes.at(-1)!;
            expect(fev.budgets.deplacements.liste[0]).toMatchObject({couvert:Math.min(stock,montant),nonCouvert:Math.max(0,montant-stock)});
            expect(ligne(fev,'reserve').restant).toBe(Math.max(0,stock-montant));
            expect(ligne(fev).restant).toBe(montant+2*dotation);
            expect(ligne(dec)).toMatchObject({depense:facture,depassement:Math.max(0,facture-montant-12*dotation),restant:Math.max(0,montant+12*dotation-facture)});
            // R18 ne publie pas d'équation chiffrée quand K7 interdit un
            // reste libre unique. On contrôle aussi la conservation brute du
            // registre malgré l'éventuel déficit financé par le reste libre.
            expect(ligne(fev,'reserve').restant+ligne(fev).restant-ligne(fev,'reserve').depassement).toBe(stock+2*dotation);
            expect(r.periodes.every(p=>montant>stock?p.budgets.equation===null:p.budgets.equation?.juste===true)).toBe(true);
            expect(r.periodes.some(p=>p.incoherences.some(k=>k.code==='K7'))).toBe(montant>stock);
          }
  });
});
