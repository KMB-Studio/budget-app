// R4.11 / S-213, décision Sylvain 23 décembre : uniquement des virements
// explicitement rattachés, jamais le solde d'un livret partagé.
import {describe,it,expect} from 'vitest';
import {calculerBilansAvecEpargne,calculerBilansAvecEpargneEtMisesDeCote,calculerSuggestionsProvisions,
  type FaitsBudgets,type FaitsEpargne,type LienMiseDeCoteProvision,type CompteEpargne} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget,confirmation} from './aides-budgets';
import {regle,mensuelle} from './aides';
const p='p',cle='taxe@2027-12-15';
const options={aujourdhui:'2027-07-01',jusquau:'2027-12-31'} as const;
const compte=(id='A',montant=0,mode:CompteEpargne['mode']='virements'):CompteEpargne=>({id,libelle:'Livret fictif',mode,soldes:[{id:'s',date:'2027-01-01',rang:1,montant}],reserves:[]});
function scenario(montant=10000){
  const ff=faitsJeuDeDepart();ff.regles.push({...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});
  const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget(p,4000,[])],liensProvisions:[{id:'l',echeanceCle:cle,mode:'provisionnee',budgetId:p}],
    confirmations:['01','02','03'].map((m,i)=>confirmation('c'+i,'2027-'+m+'-01',['2027-01-31','2027-02-28','2027-03-31'][i]!,['2027-02-01T10:00:00Z','2027-03-01T10:00:00Z','2027-04-01T10:00:00Z'][i]!)),
    deplacements:montant===0?[]:[{id:'v',date:'2027-02-12',montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}}]};
  const ee:FaitsEpargne={comptes:[compte()]};
  return {ff,bb,ee};
}
const lien=(mouvementIds=['v'],budgetId=p,compteId='A'):LienMiseDeCoteProvision=>({budgetId,compteId,mouvementIds});
function lire({ff,bb,ee}:ReturnType<typeof scenario>,liens:LienMiseDeCoteProvision[]){
  const initial=JSON.stringify([ff,bb,ee,liens]),ancien=calculerBilansAvecEpargne(ff,bb,{},ee,options),suggestions=calculerSuggestionsProvisions(ff,bb,options);
  const r=calculerBilansAvecEpargneEtMisesDeCote(ff,bb,{},ee,options,liens);
  expect(r.resultat).toEqual(ancien);
  expect(calculerSuggestionsProvisions(ff,bb,options)).toEqual(suggestions);
  expect(JSON.stringify([ff,bb,ee,liens])).toBe(initial);
  return r.provisions.find(x=>x.budgetId===p)!;
}
describe('S-213 — chiffres exacts, comparaison pure',()=>{
  it('280 € réservés dont 120 € non confirmés ; 100 € explicitement virés, manque 180 €',()=>{
    const r=lire(scenario(),[lien()]);
    expect(r).toMatchObject({budgetId:p,compteId:'A',reserve:28000,nonConfirme:12000,misDeCote:10000,manque:18000,surplus:0,etat:'chiffre',virementsRealises:[{id:'v',date:'2027-02-12',montant:10000}]});
  });
  it('aucun compte lié : non renseigné même si un compte et un mouvement existent',()=>{
    expect(lire(scenario(),[])).toMatchObject({reserve:28000,nonConfirme:12000,compteId:null,misDeCote:null,manque:null,surplus:null,etat:'non-renseigne'});
  });
  it('compte lié et aucun virement rattaché : zéro connu, jamais solde du livret',()=>{
    const sc=scenario();sc.ee.comptes=[compte('A',50000)];
    expect(lire(sc,[lien([])])).toMatchObject({reserve:28000,misDeCote:0,manque:28000,surplus:0,etat:'chiffre'});
    expect(lire(sc,[lien()])).toMatchObject({misDeCote:10000,manque:18000});
  });
  it.each([[28000,0,0],[30000,0,2000]])('virement rattaché %i : manque %i / surplus %i, aucun nouveau revenu',(montant,manque,surplus)=>{
    expect(lire(scenario(montant),[lien()])).toMatchObject({misDeCote:montant,manque,surplus,etat:'chiffre'});
  });
  it('un transfert non rattaché dans le même compte ne gonfle pas la provision',()=>{
    const sc=scenario();sc.bb.deplacements!.push({id:'autre',date:'2027-03-12',montant:18000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
    expect(lire(sc,[lien()])).toMatchObject({misDeCote:10000,manque:18000});
    expect(lire(sc,[lien(['v','autre'])])).toMatchObject({misDeCote:28000,manque:0});
  });
  it('une épargne prévue effectivement versée, pas un deuxième mouvement, est admissible via sa référence',()=>{
    const sc=scenario(0);sc.ff.regles.push(mensuelle('e','epargne','Épargne fictive',10000,12));
    sc.ff.versements=[{id:'v',echeanceCle:'e@2027-02-12',montant:10000,dateReelle:'2027-02-12',compteEpargneId:'A'}];
    expect(lire(sc,[lien(['versement:v'])])).toMatchObject({misDeCote:10000,manque:18000});
  });
});
describe('S-213 — aucun rapprochement implicite ou dupliqué',()=>{
  it('futur et anticipation non confirmée : zéro réalisé, virements en attente séparés',()=>{
    const sc=scenario();sc.bb.deplacements![0]!.paiementAnticipe={confirmation:null};
    expect(lire(sc,[lien()])).toMatchObject({misDeCote:0,manque:28000,virementsNonRealises:[{id:'v',montant:10000}]});
    sc.bb.deplacements![0]!.paiementAnticipe={confirmation:{dateDuFait:'2027-02-12',montant:10000,faiteLe:'2027-02-13'}};
    expect(lire(sc,[lien()])).toMatchObject({misDeCote:10000});
    delete sc.bb.deplacements![0]!.paiementAnticipe;
    sc.bb.deplacements![0]!.date='2027-08-12';
    expect(lire(sc,[lien()])).toMatchObject({misDeCote:0,virementsNonRealises:[{id:'v',montant:10000}]});
  });
  it('annulé, introuvable, autre compte, compte inconnu : pas de montant attribué par défaut',()=>{
    const sc=scenario();sc.bb.deplacements![0]!.annule=true;
    expect(lire(sc,[lien()])).toMatchObject({etat:'a-verifier',misDeCote:null,manque:null,motifs:['mouvement-introuvable']});
    sc.bb.deplacements![0]!.annule=false;sc.ee.comptes!.push(compte('B'));
    expect(lire(sc,[lien(['v'],p,'B')])).toMatchObject({etat:'a-verifier',misDeCote:null,motifs:['compte-ou-nature-incompatible']});
    expect(lire(sc,[lien(['v'],p,'inconnu')])).toMatchObject({etat:'a-verifier',misDeCote:null});
  });
  it('référence réutilisée sur deux provisions, même livret : aucune double attribution ; deux virements distincts sont possibles',()=>{
    const sc=scenario();sc.ff.regles.push({...regle('a','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-11-15'}),categorie:'assurance'});
    sc.bb.budgets.push(budget('p2',4000,[]));sc.bb.liensProvisions!.push({id:'l2',echeanceCle:'a@2027-11-15',mode:'provisionnee',budgetId:'p2'});
    let r=calculerBilansAvecEpargneEtMisesDeCote(sc.ff,sc.bb,{},sc.ee,options,[lien(),lien(['v'],'p2')]).provisions;
    expect(r).toHaveLength(2);expect(r.every(x=>x.misDeCote===null&&x.motifs.includes('mouvement-reutilise'))).toBe(true);
    sc.bb.deplacements!.push({id:'v2',date:'2027-03-12',montant:20000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
    r=calculerBilansAvecEpargneEtMisesDeCote(sc.ff,sc.bb,{},sc.ee,options,[lien(),lien(['v2'],'p2')]).provisions;
    expect(r.map(x=>[x.budgetId,x.misDeCote])).toEqual([['p',10000],['p2',20000]]);
  });
  it('deux fois le même mouvement, ou deux liens pour une provision : à vérifier, pas un choix arbitraire',()=>{
    expect(lire(scenario(),[lien(['v','v'])])).toMatchObject({etat:'a-verifier',misDeCote:null,motifs:['mouvement-reutilise']});
    expect(lire(scenario(),[lien(),lien([])])).toMatchObject({etat:'a-verifier',misDeCote:null,motifs:['lien-ambigu']});
  });
  it('retour d’argent ou transfert interne après le virement : historique conservé, pas de somme encore affectée affirmée',()=>{
    const sc=scenario();sc.bb.deplacements!.push({id:'retrait',date:'2027-04-11',montant:1000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}});
    expect(lire(sc,[lien()])).toMatchObject({etat:'a-verifier',misDeCote:null,manque:null,virementsRealises:[{id:'v',montant:10000}],motifs:['sortie-a-ventiler']});
    sc.ee.comptes!.push(compte('B'));sc.bb.deplacements![1]!.vers={genre:'epargne',compteId:'B'};
    expect(lire(sc,[lien()])).toMatchObject({etat:'a-verifier',motifs:['sortie-a-ventiler']});
    expect(lire(sc,[lien(['retrait'])])).toMatchObject({etat:'a-verifier',motifs:['compte-ou-nature-incompatible']});
  });
  it('solde postérieur inférieur au virement : contradiction, jamais le solde repris comme affectation',()=>{
    const sc=scenario();sc.ee.comptes![0]!.mode='soldes';sc.ee.comptes![0]!.soldes.push({id:'s2',date:'2027-03-01',rang:2,montant:5000});
    expect(lire(sc,[lien()])).toMatchObject({etat:'a-verifier',misDeCote:null,manque:null,motifs:['stock-a-verifier']});
  });
});
describe('S-213 — frontières et oracle d’affectation exclusif',()=>{
  it('deux projets compatibles séparément mais pas ensemble avec le stock déclaré : pas de ventilation arbitraire',()=>{
    const sc=scenario();sc.ff.regles.push({...regle('a','charge','Assurance fictive',60000,{type:'annuelle',ancrage:'2020-11-15'}),categorie:'assurance'});
    sc.bb.budgets.push(budget('p2',4000,[]));sc.bb.liensProvisions!.push({id:'l2',echeanceCle:'a@2027-11-15',mode:'provisionnee',budgetId:'p2'});
    sc.bb.deplacements!.push({id:'v2',date:'2027-03-12',montant:20000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
    sc.ee.comptes![0]!.mode='soldes';sc.ee.comptes![0]!.soldes.push({id:'s2',date:'2027-04-01',rang:2,montant:25000});
    const liens=[lien(),lien(['v2'],'p2')];
    const r=calculerBilansAvecEpargneEtMisesDeCote(sc.ff,sc.bb,{},sc.ee,options,liens).provisions;
    expect(r.every(x=>x.misDeCote===null&&x.motifs.includes('stock-a-verifier'))).toBe(true);
    expect(calculerBilansAvecEpargneEtMisesDeCote(sc.ff,sc.bb,{},sc.ee,options,[...liens].reverse()).provisions).toEqual(r);
  });
  it('sortie antérieure au premier virement et solde ancien non comparable : le fait rattaché reste lu',()=>{
    const sc=scenario();sc.ee.comptes![0]=compte('A',10000,'soldes');
    sc.bb.deplacements!.push({id:'sortie',date:'2027-01-11',montant:5000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}});
    expect(lire(sc,[lien()])).toMatchObject({misDeCote:10000,etat:'chiffre',manque:18000});
  });
  it('sans période courante ou provision non démontrée : pas de chiffre inventé',()=>{
    const sc=scenario();
    const r=calculerBilansAvecEpargneEtMisesDeCote(sc.ff,sc.bb,{},sc.ee,{jusquau:'2027-07-31'},[lien()]).provisions[0]!;
    expect(r).toMatchObject({reserve:null,misDeCote:null,manque:null,etat:'a-verifier'});
    sc.bb.liensProvisions!.push({id:'contradictoire',echeanceCle:cle,mode:'non-provisionnee'});
    expect(lire(sc,[lien()])).toMatchObject({reserve:null,misDeCote:null,etat:'a-verifier',motifs:['provision-a-verifier']});
  });
  it('compte fermé : quantité historique non présentée comme encore affectée',()=>{
    const sc=scenario();sc.ee.comptes![0]!.fermeLe='2027-06-01';
    expect(lire(sc,[lien()])).toMatchObject({misDeCote:null,manque:null,etat:'a-verifier',motifs:['compte-a-verifier']});
  });
  it('48 combinaisons par oracle indépendant : montant choisi seulement, manque/surplus au centime',()=>{
    for(let i=0;i<48;i++){
      const m=1+1739*i,autre=60000+i*331,sc=scenario(m);
      sc.ee.comptes=[compte('A',50000)];
      sc.bb.deplacements!.push({id:'hors',date:'2027-03-12',montant:autre,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
      const r=calculerBilansAvecEpargneEtMisesDeCote(sc.ff,sc.bb,{},sc.ee,options,[lien()]).provisions[0]!;
      expect(r).toMatchObject({reserve:28000,nonConfirme:12000,misDeCote:m,manque:Math.max(0,28000-m),surplus:Math.max(0,m-28000)});
    }
  });
  it('lien mal formé : erreur explicite et non mise de côté fantôme',()=>{
    const sc=scenario();
    expect(()=>calculerBilansAvecEpargneEtMisesDeCote(sc.ff,sc.bb,{},sc.ee,options,[{budgetId:p,compteId:'A',mouvementIds:'v'} as unknown as LienMiseDeCoteProvision])).toThrow('références explicites');
  });
});
