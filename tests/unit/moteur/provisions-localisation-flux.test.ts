// E1 — attendus de V1.79, écrits avant le changement du calcul.
// Aucun solde ni mouvement réel. Tous les montants sont des centimes.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecLocalisationsProvisions,calculerBilansAvecEpargne,type CompteEpargne,type FaitsBudgets,type LienLocalisationProvision} from '../../../src/engine/index';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart} from './aides-budgets';
import {regle,mensuelle} from './aides';
const fact=()=>{const f=faitsJeuDeDepart();f.regles.push({...regle('taxe','charge','Facture fictive',60000,{type:'annuelle',ancrage:'2020-12-15'}),categorie:'taxe'});return f;};
const b=(dotation=14000):FaitsBudgets=>({budgets:[...budgetsJeuDeDepart(),budget('prov',dotation,[])],liensProvisions:[{id:'p',echeanceCle:'taxe@2027-12-15',mode:'provisionnee',budgetId:'prov'}],confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]});
const compte=(id='A'):CompteEpargne=>({id,libelle:'Livret fictif',mode:'virements',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:0}],reserves:[]});
const o={jusquau:'2027-12-31',aujourdhui:'2027-02-28'} as const;
const v=(id:string,date:string,montant:number,compteId='A'):NonNullable<FaitsBudgets['deplacements']>[number]=>({id,date,montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId}});
const retrait=(id:string,date:string,montant:number,compteId='A'):NonNullable<FaitsBudgets['deplacements']>[number]=>({id,date,montant,de:{genre:'epargne',compteId},vers:{genre:'reste-libre'}});
type LienTest=Omit<LienLocalisationProvision,'dateEffet'>&{dateEffet?:string};
const lien=(mouvementId:string,budgetId='prov',sens:LienLocalisationProvision['sens']='localiser'):LienTest=>({mouvementId,budgetId,sens});
const calcul=(bb:FaitsBudgets,liens:LienTest[],ff=fact(),comptes=[compte()],options:import("../../../src/engine/index").OptionsCalcul=o)=>calculerBilansAvecLocalisationsProvisions(ff,bb,{}, {comptes},options,liens.map(l=>({...l,dateEffet:l.dateEffet??bb.deplacements?.find(d=>d.id===l.mouvementId)?.date??""})));
const normal=(bb:FaitsBudgets,ff=fact(),comptes=[compte()],options:import("../../../src/engine/index").OptionsCalcul=o)=>calculerBilansAvecEpargne(ff,bb,{}, {comptes},options);
function reussite(r:ReturnType<typeof calcul>){expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('Localisation à vérifier');return r;}
const lignes=(r:ReturnType<typeof normal>)=>r.periodes.map(p=>p.budgets.lignes.find(x=>x.budgetId==='prov'));
const equations=(r:ReturnType<typeof normal>)=>expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
describe('E1, localisation physique explicite : ne pas déduire deux fois',()=>{
  it.each([[10000,10000,0],[28000,28000,0],[30000,28000,2000]])('L01-L03 : virement %i, localisé %i, surplus %i',(montant,localise,ordinaire)=>{
    const bb=b();const sans=normal(bb);bb.deplacements=[v('v','2027-02-12',montant)];const avant=structuredClone(bb);
    const r=reussite(calcul(bb,[lien('v')]));
    expect(r.ventilations).toMatchObject([{mouvementId:'v',etat:'ventile',montant,localise,ordinaire}]);
    expect(r.resultat.periodes[1]?.resteLibre).toBe(18232-ordinaire);
    expect(lignes(r.resultat)).toEqual(lignes(sans));
    expect(r.resultat.situationEpargne).toMatchObject({misDeCotePeriode:montant,economiesPeriode:montant,comptes:[{solde:montant,reserve:localise,libre:ordinaire}]});
    expect(bb).toEqual(avant);equations(r.resultat);
  });
  it('L04 : les virements fractionnés n’attribuent jamais deux fois les mêmes 280 €',()=>{
    const bb=b();bb.deplacements=[v('v2','2027-02-14',10000),v('v1','2027-02-12',20000)];
    const r=reussite(calcul(bb,[lien('v2'),lien('v1')]));
    expect(r.ventilations).toMatchObject([{mouvementId:'v1',localise:20000,ordinaire:0},{mouvementId:'v2',localise:8000,ordinaire:2000}]);
    expect(r.resultat.periodes[1]?.resteLibre).toBe(16232);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:30000,reserve:28000,libre:2000});
    const renverse={...bb,deplacements:[...bb.deplacements].reverse()};expect(calcul(renverse,[lien('v1'),lien('v2')])).toEqual(r);equations(r.resultat);
  });
  it('L05 : 80 € disponibles, surplus 20 €, aucune dotation future mobilisée',()=>{
    const bb=b(4000);const sans=normal(bb);bb.deplacements=[v('v','2027-02-12',10000)];
    const r=reussite(calcul(bb,[lien('v')]));expect(r.ventilations).toMatchObject([{localise:8000,ordinaire:2000}]);expect(r.resultat.periodes[1]?.resteLibre).toBe(sans.periodes[1]!.resteLibre!-2000);equations(r.resultat);
  });
  it('L06 : les centimes ne sont jamais perdus',()=>{
    const bb=b();bb.budgets.at(-1)!.dotations.push({dateEffet:'2027-02-01',montant:14001});bb.deplacements=[v('v1','2027-02-12',14001),v('v2','2027-02-14',14001)];
    const r=reussite(calcul(bb,[lien('v1'),lien('v2')]));expect(r.ventilations).toMatchObject([{localise:14001,ordinaire:0},{localise:14000,ordinaire:1}]);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:28002,reserve:28001,libre:1});equations(r.resultat);
  });
  it('L07 : avant le début de la provision, le virement reste ordinaire',()=>{
    const bb=b();bb.budgets.at(-1)!.debut='2027-03-01';bb.budgets.at(-1)!.dotations[0]!.dateEffet='2027-03-01';bb.deplacements=[v('v','2027-02-12',10000)];
    const r=reussite(calcul(bb,[lien('v')]));expect(r.ventilations).toMatchObject([{localise:0,ordinaire:10000}]);expect(r.resultat).toEqual(normal(bb));
  });
  it('L08 : sans geste explicite E1, la sortie ordinaire demeure intégrale',()=>{
    const bb=b();bb.deplacements=[v('v','2027-02-12',10000)];const r=reussite(calcul(bb,[]));expect(r.resultat).toEqual(normal(bb));expect(r.resultat.periodes[1]?.resteLibre).toBe(8232);expect(r.ventilations).toEqual([]);
  });
  it('L09 : futur, annulé, anticipé non confirmé ne localisent aucun argent',()=>{
    for(const d of [v('v','2027-03-10',10000),{...v('v','2027-02-12',10000),annule:true},{...v('v','2027-02-12',10000),paiementAnticipe:{confirmation:null}}]){
      const bb=b();bb.deplacements=[d];const r=reussite(calcul(bb,[lien('v')]));expect(r.ventilations).toMatchObject([{etat:'non-realise',localise:0}]);expect(r.resultat).toEqual(normal(bb));expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:0,reserve:0});
    }
  });
  it('L10 : deux provisions sur le même livret utilisent des montants distincts',()=>{
    const bb=b(),ff=fact();ff.regles.push({...regle('taxe2','charge','Facture fictive 2',60000,{type:'annuelle',ancrage:'2020-11-15'}),categorie:'taxe2'});bb.budgets.push(budget('prov2',4000,[]));bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe2@2027-11-15',mode:'provisionnee',budgetId:'prov2'});bb.deplacements=[v('v1','2027-02-12',20000),v('v2','2027-02-14',10000)];
    const r=reussite(calcul(bb,[lien('v1'),lien('v2','prov2')],ff));expect(r.ventilations).toMatchObject([{localise:20000,ordinaire:0},{localise:8000,ordinaire:2000}]);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:30000,reserve:28000,libre:2000});equations(r.resultat);
    expect(calcul(bb,[lien('v1'),lien('v1','prov2')],ff)).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('L10/L14 : même jour, capacité insuffisante, ordre inconnu ; ni priorité inventée ni chiffre financier faussement précis',()=>{
    const bb=b();bb.deplacements=[v('v1','2027-02-12',20000),v('v2','2027-02-12',10000)];expect(calcul(bb,[lien('v1'),lien('v2')])).toMatchObject({etat:'a-verifier',resultat:null});
    bb.confirmations=[];bb.deplacements=[v('v1','2027-02-12',20000)];expect(calcul(bb,[lien('v1')])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('L12 : retrait explicite de la réserve avant paiement, aucune rentrée ni augmentation du libre',()=>{
    const bb=b(),sans=normal(bb);bb.deplacements=[v('v','2027-02-12',10000),retrait('r','2027-02-20',10000)];
    const r=reussite(calcul(bb,[lien('v'),lien('r','prov','retirer')]));expect(r.ventilations).toMatchObject([{localise:10000,ordinaire:0},{localise:10000,ordinaire:0}]);expect(r.resultat.periodes[1]?.resteLibre).toBe(sans.periodes[1]?.resteLibre);expect(lignes(r.resultat)).toEqual(lignes(sans));expect(r.resultat.situationEpargne).toMatchObject({misDeCotePeriode:10000,apportsPeriode:10000,economiesPeriode:0,comptes:[{solde:0,reserve:0,libre:0}]});equations(r.resultat);
    expect(calcul(bb,[lien('v')])).toMatchObject({etat:'a-verifier',resultat:null});
    bb.deplacements[1]!.montant=10001;expect(calcul(bb,[lien('v'),lien('r','prov','retirer')])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('L13 : facture payée après retrait, puis remboursement dans la provision, mêmes résultats que sans déplacement physique',()=>{
    const ff=fact();ff.versements=[{id:'pay',echeanceCle:'taxe@2027-12-15',montant:60000,dateReelle:'2027-12-15'}];ff.statuts=[{cle:'taxe@2027-12-15',complete:true}];const bb=b(6000);bb.remboursements=[{id:'rmb',date:'2027-12-20',montant:10000,echeanceCle:'taxe@2027-12-15'}];
    const options={jusquau:'2027-12-31',aujourdhui:'2027-12-28'} as const;const sans=normal(bb,ff,[compte()],options);bb.deplacements=[v('v','2027-02-12',10000),retrait('r','2027-12-10',10000)];
    const r=reussite(calcul(bb,[lien('v'),lien('r','prov','retirer')],ff,[compte()],options));expect(r.resultat.periodes.map(p=>p.resteLibre)).toEqual(sans.periodes.map(p=>p.resteLibre));expect(lignes(r.resultat)).toEqual(lignes(sans));expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:0,reserve:0});equations(r.resultat);
  });
  it('L15 : seul le surplus ordinaire réalise l’épargne prévue, aucune seconde déduction',()=>{
    const ff=fact();ff.regles.push(mensuelle('ep','epargne','Épargne ordinaire fictive',2000,12));const bb=b(),sans=normal(bb,ff);bb.deplacements=[{...v('v','2027-02-12',30000),echeanceCle:'ep@2027-02-12'}];
    const r=reussite(calcul(bb,[lien('v')],ff));expect(r.ventilations).toMatchObject([{localise:28000,ordinaire:2000}]);expect(r.resultat.periodes[1]?.resteLibre).toBe(sans.periodes[1]?.resteLibre);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:30000,reserve:28000,libre:2000});equations(r.resultat);
  });
  it('un solde inconnu ou contradictoire ne prouve pas une localisation',()=>{
    const bb=b();bb.deplacements=[v('v','2027-02-12',10000)];const c=compte();c.soldes=[];expect(calcul(bb,[lien('v')],fact(),[c])).toMatchObject({etat:'a-verifier',resultat:null});
    c.mode='soldes';c.soldes=[{id:'s',date:'2027-02-28',rang:1,montant:5000}];expect(calcul(bb,[lien('v')],fact(),[c])).toMatchObject({etat:'a-verifier',resultat:null});
  });
});

describe('E1 — conservation des origines et frontières de preuve',()=>{
  it('L04 : les parts de janvier et février ne sont jamais revendiquées deux fois',()=>{
    const bb=b();bb.deplacements=[v('v1','2027-02-12',20000),v('v2','2027-02-14',10000)];
    const r=reussite(calcul(bb,[lien('v1'),lien('v2')]));
    expect(r.ventilations).toMatchObject([{origines:[{periodeDebut:'2027-01-01',montant:14000,statut:'sur'},{periodeDebut:'2027-02-01',montant:6000,statut:'sur'}]},{origines:[{periodeDebut:'2027-02-01',montant:8000,statut:'sur'}]}]);
    expect(r.localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:28000,origines:[{periodeDebut:'2027-01-01',montant:14000,statut:'sur'},{periodeDebut:'2027-02-01',montant:14000,statut:'sur'}]}]);
  });
  it('L12 : la part retournée garde l’origine de la localisation et seule celle-là disparaît',()=>{
    const bb=b();bb.deplacements=[v('v','2027-02-12',20000),retrait('r','2027-02-20',10000)];
    const r=reussite(calcul(bb,[lien('v'),lien('r','prov','retirer')]));
    expect(r.ventilations[1]).toMatchObject({origines:[{periodeDebut:'2027-01-01',montant:10000,statut:'sur'}]});
    expect(r.localisations).toMatchObject([{montant:10000,origines:[{periodeDebut:'2027-01-01',montant:4000,statut:'sur'},{periodeDebut:'2027-02-01',montant:6000,statut:'sur'}]}]);
  });
  it('ne reconstitue pas une origine de réserve consommée puis remboursée sans retrait explicite',()=>{
    const bb=b(),ff=fact();ff.versements=[{id:'paye',echeanceCle:'taxe@2027-12-15',montant:10000,dateReelle:'2027-02-18'}];ff.statuts=[{cle:'taxe@2027-12-15',complete:false}];bb.remboursements=[{id:'rmb',date:'2027-02-22',montant:10000,echeanceCle:'taxe@2027-12-15'}];bb.deplacements=[v('v1','2027-02-12',14000),v('v2','2027-02-24',1000)];
    expect(calcul(bb,[lien('v1'),lien('v2')],ff)).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('L09 : une confirmation complète vaut pour le vrai virement entier, jamais pour un faux fait',()=>{
    const bb=b();const d=v('v','2027-02-12',30000);d.paiementAnticipe={revisionFinanciere:1,confirmation:{faiteLe:'2027-02-12',dateDuFait:'2027-02-12',montant:30000,revisionFinanciere:1,realite:{nature:'deplacement',sens:'sortie',de:d.de,vers:d.vers}}};bb.deplacements=[d];const avant=structuredClone(bb);
    const r=reussite(calcul(bb,[lien('v')]));expect(r.ventilations).toMatchObject([{etat:'ventile',localise:28000,ordinaire:2000}]);expect(r.resultat.periodes[1]?.resteLibre).toBe(16232);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:30000,reserve:28000});expect(bb).toEqual(avant);
    d.paiementAnticipe.revisionFinanciere=2;const invalide=reussite(calcul(bb,[lien('v')]));expect(invalide.ventilations).toMatchObject([{etat:'non-realise',localise:0}]);expect(invalide.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:0,reserve:0});
  });
});

describe('E1 — conservation sur montants variés et gardes complémentaires',()=>{
  it('64 mondes déterministes : somme physique = localisation + surplus, sortie neutre et équations exactes',()=>{
    let seed=812;const alea=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
    for(let i=0;i<64;i++){
      const bb=b();const n=1+alea()%4;const montants=Array.from({length:n},()=>1+alea()%22000);const total=montants.reduce((s,m)=>s+m,0);const localise=Math.min(28000,total),surplus=total-localise;const sorti=1+alea()%localise;
      bb.deplacements=montants.map((m,j)=>v('v'+j,`2027-02-${String(5+j*2).padStart(2,'0')}`,m));bb.deplacementsDistincts=bb.deplacements.map(d=>d.id);bb.deplacements.push(retrait('r','2027-02-20',sorti));
      const r=reussite(calcul(bb,[...montants.map((_,j)=>lien('v'+j)),lien('r','prov','retirer')]));
      expect(r.resultat.periodes[1]?.resteLibre,`monde ${i}`).toBe(18232-surplus);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:total-sorti,reserve:localise-sorti,libre:surplus});
      for(const x of r.ventilations){expect(x.localise+x.ordinaire!).toBe(x.montant);expect(x.origines.reduce((s,o)=>s+o.montant,0)).toBe(x.localise);}
      equations(r.resultat);
    }
  },30000);
  it('L11 : le cumul initial n’est PAS une origine attestée de localisation',()=>{
    const bb=b(10000);const ff=fact();bb.liensProvisions![0]!.sourceInitiale='i';bb.cumulsInitiauxProvisions=[{id:'i',montant:30000,distinction:'distincte-des-sommes-suivies'}];bb.deplacements=[v('v','2027-02-12',10000)];
    const r=reussite(calcul(bb,[lien('v')],ff));expect(r.ventilations).toMatchObject([{localise:10000,ordinaire:0,origines:[{periodeDebut:'2027-01-01',montant:10000,statut:'sur'}]}]);expect(r.localisations).toMatchObject([{montant:10000}]);expect(r.resultat.situationEpargne?.comptes[0]).toMatchObject({solde:10000,reserve:10000});
    bb.deplacements[0]!.montant=30000;expect(calcul(bb,[lien('v')],ff)).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('une réserve manuelle du livret ou un solde redéclaré ne doit pas être superposé sans distinction explicite',()=>{
    const bb=b();bb.deplacements=[v('v','2027-02-12',10000)];const c=compte();c.reserves=[{id:'manuel',libelle:'Réserve fictive',montant:1000}];expect(calcul(bb,[lien('v')],fact(),[c])).toMatchObject({etat:'a-verifier',resultat:null});
    c.reserves=[];c.soldes.push({id:'s2',date:'2027-02-20',rang:2,montant:20000});expect(calcul(bb,[lien('v')],fact(),[c])).toMatchObject({etat:'a-verifier',resultat:null});
  });
  it('un transfert interne sortant sans affectation explicite ne libère pas la part localisée',()=>{
    const bb=b();bb.deplacements=[v('v','2027-02-12',10000),{id:'interne',date:'2027-02-15',montant:1000,de:{genre:'epargne',compteId:'A'},vers:{genre:'epargne',compteId:'B'}}];expect(calcul(bb,[lien('v')],fact(),[compte(),compte('B')])).toMatchObject({etat:'a-verifier',resultat:null});
  });
});

it('E1 : un versement ordinaire ultérieur ne répare pas une localisation physiquement non couverte au jour du virement',()=>{
  const bb=b();bb.deplacements=[retrait('ancien','2027-02-05',10000),v('v','2027-02-12',10000),v('autre','2027-02-20',10000)];
  expect(calcul(bb,[lien('v')])).toMatchObject({etat:'a-verifier',resultat:null});
});

it('L07 : une affectation datée après un virement ordinaire ne réécrit pas le mois de ce virement',()=>{
  const bb=b();bb.deplacements=[v('v','2027-02-12',10000)];
  const avant=normal(bb);expect(avant.periodes[1]?.resteLibre).toBe(8232);
  expect(calcul(bb,[{...lien('v'),dateEffet:'2027-02-20'}])).toMatchObject({etat:'a-verifier',resultat:null});
  expect(normal(bb)).toEqual(avant);
});
