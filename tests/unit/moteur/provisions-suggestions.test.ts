import {describe,it,expect} from 'vitest';
import {calculerSuggestionsProvisions,calculerBilansAvecBudgets,calculerBilansAvecFiabilite,toutesCompletes,type FaitsMoteur,type FaitsBudgets,type RegleRecurrente,type DateCivile} from '../../../src/engine/index';
import {regle,mensuelle,MOIS_CIVIL} from './aides';
import {budget} from './aides-budgets';
const b=():FaitsBudgets=>({budgets:[]});
const f=(regles:RegleRecurrente[]=[annuelle()],debutSuivi:DateCivile='2026-12-01'):FaitsMoteur=>({debutSuivi,reglagesPeriode:[MOIS_CIVIL],regles,completude:toutesCompletes()});
const annuelle=(id='taxe',montant=60000)=>({...regle(id,'charge','Facture fictive',montant,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe'});
const cle='taxe@2027-10-15';
const suggestions=(ff=f([annuelle()]),bb=b(),date:DateCivile='2026-12-01',jusquau?:DateCivile)=>calculerSuggestionsProvisions(ff,bb,{aujourdhui:date,...(jusquau===undefined?{}:{jusquau})});
const montants=(r:ReturnType<typeof suggestions>)=>r.suggestions[0]!.projection.suggestion.map(s=>s.proposee);
describe('R21(d) / R-C10 : propositions sans activation de la prochaine facture',()=>{
  it('CP-15 : 600 € sur 11 périodes réelles, sans créer de budget ni changer un bilan',()=>{
    const ff=f([annuelle()]),bb=b(),avant=JSON.stringify([ff,bb]);
    const options={aujourdhui:'2026-12-01',jusquau:'2027-11-30'};
    const bilan=calculerBilansAvecBudgets(ff,bb,options);
    const r=suggestions(ff,bb);
    expect(r).toMatchObject({debut:'2026-12-01',finExclue:'2027-12-01',suggestions:[{echeanceCle:cle,dateEcheance:'2027-10-15',montantRestant:60000,projection:{mode:'suggestion',avertissement:null,depassementPrevu:null,ecart:60000}}]});
    expect(montants(r)).toEqual([...Array(6).fill(5455),...Array(5).fill(5454)]);
    expect(JSON.stringify([ff,bb])).toBe(avant);
    expect(calculerBilansAvecBudgets(ff,bb,options)).toEqual(bilan);
    expect(bilan.periodes.find(p=>p.periode.debut==='2027-10-01')?.charges).toBe(60000);
  });
  it.each([{type:'trimestrielle' as const,jour:'2020-03-15',montant:10000,attendu:[3334,3333,3333]},
    {type:'bimestrielle' as const,jour:'2020-02-15',montant:9000,attendu:[4500,4500]},
    {type:'semestrielle' as const,jour:'2020-06-15',montant:60000,attendu:Array(6).fill(10000)}])('CP-19/20/21 : $type, seulement la prochaine échéance',({type,jour,montant,attendu})=>{
      const ff=f([regle('a','charge','Facture fictive',montant,{type,ancrage:jour})],'2027-01-01');
      const r=suggestions(ff,b(),'2027-01-01');
      expect(r.suggestions).toHaveLength(1);
      expect(montants(r)).toEqual(attendu);
  });
  it('CP-22 : dates distinctes, mars puis septembre, sans superposer deux cycles',()=>{
    const ff=f([regle('a','charge','Factures fictives',0,{type:'irreguliere',dates:[{date:'2027-03-12',montant:18000},{date:'2027-09-20',montant:45000},{date:'2027-12-20',montant:null}]},{montantInconnu:true})],'2027-01-01');
    expect(montants(suggestions(ff,b(),'2027-01-01'))).toEqual([6000,6000,6000]);
    ff.versements=[{id:'p',dateReelle:'2027-03-12',montant:18000,echeanceCle:'a@2027-03-12'}];
    expect(montants(suggestions(ff,b(),'2027-04-01'))).toEqual(Array(6).fill(7500));
    ff.versements.push({id:'s',dateReelle:'2027-09-20',montant:45000,echeanceCle:'a@2027-09-20'});
    const r=suggestions(ff,b(),'2027-10-01');expect(r.suggestions[0]?.projection).toMatchObject({etat:'incomplet',raison:'montant-inconnu',suggestion:[]});
  });
  it('CP-23 : inconnu signalé sans montant zéro ; estimé signalé sans promesse',()=>{
    const ff=f([annuelle()]);ff.regles[0]!.versions[0]!.montant=null;
    expect(suggestions(ff).suggestions[0]?.projection).toMatchObject({etat:'incomplet',raison:'montant-inconnu',suggestion:[],ecart:null});
    ff.regles[0]!.versions[0]!.montant=60000;ff.regles[0]!.versions[0]!.precision='approximatif';
    expect(suggestions(ff).suggestions[0]?.projection.precision).toBe('approximatif');
  });
  it('CP-24 : aucune extension silencieuse ; 18 dotations de 50 € si horizon demandé',()=>{
    const ff=f([regle('a','charge','Facture fictive',90000,{type:'personnalisee',chaque:18,unite:'mois',ancrage:'2028-06-15'},{debut:'2027-01-01'})],'2027-01-01');
    expect(suggestions(ff,b(),'2027-01-01').suggestions).toEqual([]);
    const r=suggestions(ff,b(),'2027-01-01','2028-06-30');
    expect(montants(r)).toEqual(Array(18).fill(5000));
  });
  it('mensuelle, revenus, épargne, informatives, cadence courte : pas de proposition par défaut',()=>{
    const ff=f([mensuelle('m','charge','Mensuelle',100,15),mensuelle('r','revenu','Revenu',1000,15),regle('e','epargne','Epargne',60000,{type:'annuelle',ancrage:'2020-10-15'}),{...annuelle('i'),informative:true},
      regle('c','charge','Cycle court',3000,{type:'personnalisee',chaque:45,unite:'jours',ancrage:'2026-12-05'})]);
    expect(suggestions(ff).suggestions).toEqual([]);
    const r=calculerSuggestionsProvisions(ff,b(),{aujourdhui:'2026-12-01',echeancesChoisies:['c@2026-12-05','m@2026-12-15']});
    expect(r.suggestions.map(x=>x.echeanceCle)).toEqual(['c@2026-12-05']);
  });
  it('une facture déjà provisionnée, ou explicitement non provisionnée, ne suscite pas une nouvelle proposition',()=>{
    expect(suggestions(f(),{...b(),liensProvisions:[{id:'refus',echeanceCle:cle,mode:'non-provisionnee'}]}).suggestions).toEqual([]);
    expect(suggestions(f(),{budgets:[budget('p',5000,[],{debut:'2026-12-01'})],liensProvisions:[{id:'l',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]}).suggestions).toEqual([]);
  });
  it('facture anticipée intégralement payée ignorée, acompte conservé sans créer une provision rétroactive',()=>{
    const ff=f([annuelle()]);ff.versements=[{id:'p',echeanceCle:cle,montant:60000,dateReelle:'2026-12-01'}];
    expect(suggestions(ff).suggestions).toEqual([]);
    ff.versements[0]!.montant=30000;
    expect(suggestions(ff).suggestions[0]).toMatchObject({montantRestant:30000,raisonBlocage:'paiement-deja-saisi',projection:{etat:'incomplet',suggestion:[],avertissement:null}});
  });
  it('K13 : paiement semblable non lié, pas de provision proposée avant résolution',()=>{
    const ff=f([annuelle()]);ff.versements=[{id:'p',echeanceCle:null,nature:'charge',montant:60000,dateReelle:'2027-10-10'}];
    expect(suggestions(ff).suggestions[0]).toMatchObject({montantRestant:null,projection:{raison:'a-verifier',suggestion:[]}});
    ff.elementsDistincts=['p'];expect(montants(suggestions(ff))).toEqual([...Array(6).fill(5455),...Array(5).fill(5454)]);
  });
  it('jour inconnu : pas de date du premier du mois déguisée en date certaine',()=>{
    const ff=f([annuelle()]);ff.regles[0]!.versions[0]!.jourInconnu=true;
    expect(suggestions(ff).suggestions[0]).toMatchObject({raisonBlocage:'date-approximative',projection:{etat:'incomplet',suggestion:[]}});
  });
  it('date déplacée : nouvelle répartition depuis la période en cours, clé conservée',()=>{
    const ff=f([annuelle()]);ff.statuts=[{cle,dateNominale:'2027-02-15'}];
    const r=suggestions(ff);expect(r.suggestions[0]).toMatchObject({echeanceCle:cle,dateEcheance:'2027-02-15'});
    expect(montants(r)).toEqual([20000,20000,20000]);
  });
  it('cycle paie à paie sans horizon disponible : pas de périodes inventées',()=>{
    const ff=f([annuelle(),mensuelle('s','revenu','Salaire fictif',200000,28)]);
    ff.reglagesPeriode=[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'s'}];
    expect(suggestions(ff).suggestions[0]?.projection).toMatchObject({etat:'incomplet',raison:'calendrier-incomplet',suggestion:[]});
  });
  it('jour choisi : les échéances et la suggestion utilisent les limites de période réelles',()=>{
    const ff=f([annuelle()]);ff.reglagesPeriode=[{type:'jour-choisi',dateEffet:'2020-01-01',jourChoisi:20}];
    const r=suggestions(ff,b(),'2026-12-21');
    expect(r.suggestions[0]?.projection.suggestion.map(s=>s.periodeDebut)).toEqual(['2026-12-20','2027-01-20','2027-02-20','2027-03-20','2027-04-20','2027-05-20','2027-06-20','2027-07-20','2027-08-20','2027-09-20']);
    expect(montants(r)).toEqual(Array(10).fill(6000));
  });
  it('K18 : charge non catégorisée avec une dépense catégorisée dans sa période, pas de suggestion certaine',()=>{
    const ff=f([annuelle()]);delete ff.regles[0]!.categorie;
    const bb={...b(),depenses:[{id:'d',date:'2027-10-10',libelle:'Dépense fictive',parts:[{categorie:'taxe',montant:60000}]}]};
    expect(suggestions(ff,bb).suggestions[0]?.projection).toMatchObject({raison:'a-verifier',suggestion:[]});
  });
  it('un crédit non mensuel admissible peut être réellement provisionné, puis payé sans double comptage après choix explicite',()=>{
    const credit={...annuelle(),nature:'credit' as const};const ff=f([credit]);
    expect(montants(suggestions(ff))).toEqual([...Array(6).fill(5455),...Array(5).fill(5454)]);
    const bb:FaitsBudgets={budgets:[budget('p',5455,[],{debut:'2026-12-01',dotations:[{dateEffet:'2026-12-01',montant:5455},{dateEffet:'2027-06-01',montant:5454}]})],liensProvisions:[{id:'l',echeanceCle:cle,mode:'provisionnee',budgetId:'p'}]};
    ff.versements=[{id:'p',dateReelle:'2027-10-15',montant:60000,echeanceCle:cle}];
    const r=calculerBilansAvecFiabilite(ff,bb,{}, {aujourdhui:'2027-10-31',jusquau:'2027-10-31'});
    const oct=r.periodes.at(-1)!;
    expect(oct.lignes.find(l=>l.id===cle)).toMatchObject({nature:'credit',montantCompte:60000,provisionBudgetId:'p'});
    expect(oct.charges).toBe(0);
    expect(oct.budgets.lignes.find(l=>l.budgetId==='p')).toMatchObject({depense:60000,depassement:0,restant:0});
    expect(r.periodes.every(p=>p.budgets.equation?.juste&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
  });
});
describe('provisions non activées — simulation de cumul et calendrier confirmé',()=>{
  const simu=(id='s',montant:number|null=30000,distinction:'distincte-des-sommes-suivies'|'a-verifier'='distincte-des-sommes-suivies',echeanceCle=cle)=>({echeanceCle,source:{id,montant,distinction}});
  it('CP-17 : 300 € déclarés distincts réduisent la suggestion sans créer de réserve réelle',()=>{
    const ff=f(),bb=b(),o={aujourdhui:'2026-12-01',cumulsSimules:[simu()]},avant=JSON.stringify([ff,bb,o]);
    const r=calculerSuggestionsProvisions(ff,bb,o);
    expect(r.suggestions[0]).toMatchObject({sourceSimulee:{id:'s',montant:30000},projection:{cumulProjete:30000,ecart:30000,avertissement:null,depassementPrevu:null}});
    expect(montants(r)).toEqual([...Array(3).fill(2728),...Array(8).fill(2727)]);
    expect(JSON.stringify([ff,bb,o])).toBe(avant);
  });
  it('la source inconnue ou non distincte ne devient pas un cumul zéro ou certain',()=>{
    expect(calculerSuggestionsProvisions(f(),b(),{aujourdhui:'2026-12-01',cumulsSimules:[simu('s',null)]}).suggestions[0]?.projection).toMatchObject({raison:'cumul-inconnu',ecart:null,suggestion:[]});
    expect(calculerSuggestionsProvisions(f(),b(),{aujourdhui:'2026-12-01',cumulsSimules:[simu('s',30000,'a-verifier')]}).suggestions[0]).toMatchObject({raisonBlocage:'source-a-ventiler',projection:{raison:'a-verifier',suggestion:[]}});
  });
  it('une même réserve simulée ne peut pas réduire deux factures ni être reprise d’une source suivie',()=>{
    const ff=f([annuelle(),annuelle('autre')]);
    const r=calculerSuggestionsProvisions(ff,b(),{aujourdhui:'2026-12-01',cumulsSimules:[simu(),simu('s',30000,'distincte-des-sommes-suivies','autre@2027-10-15')]});
    expect(r.suggestions).toHaveLength(2);expect(r.suggestions.every(s=>s.raisonBlocage==='source-a-ventiler'&&s.projection.suggestion.length===0)).toBe(true);
    const bb={budgets:[budget('p',100,[],{debut:'2026-12-01'})],liensProvisions:[{id:'p',echeanceCle:'autre@2027-10-15',mode:'provisionnee' as const,budgetId:'p',sourceInitiale:'s'}],cumulsInitiauxProvisions:[simu().source]};
    expect(calculerSuggestionsProvisions(ff,bb,{aujourdhui:'2026-12-01',cumulsSimules:[simu()]}).suggestions[0]?.raisonBlocage).toBe('source-a-ventiler');
  });
  it('un cumul simulé négatif est refusé',()=>{
    expect(()=>calculerSuggestionsProvisions(f(),b(),{aujourdhui:'2026-12-01',cumulsSimules:[simu('s',-1)]})).toThrow(/négatif/);
  });
  it('mois concernés : le cycle long est suggéré, pas le prochain cycle d’un seul mois par défaut',()=>{
    const r=mensuelle('a','charge','Facture fictive',60000,15,{moisConcernes:[10,11]});r.categorie='taxe';
    const ff=f([r]);
    expect(suggestions(ff).suggestions[0]?.echeanceCle).toBe('a@2027-10-15');
    ff.versements=[{id:'p',echeanceCle:'a@2027-10-15',dateReelle:'2027-10-15',montant:60000}];
    expect(suggestions(ff,b(),'2027-11-01').suggestions).toEqual([]);
  });
  it('cadence en semaines longue : admissible si les deux périodes d’écart sont démontrées dans le calendrier',()=>{
    const ff=f([regle('a','charge','Facture fictive',9000,{type:'personnalisee',chaque:12,unite:'semaines',ancrage:'2027-03-26'})],'2027-01-01');
    const r=suggestions(ff,b(),'2027-01-10');
    expect(r.suggestions[0]?.echeanceCle).toBe('a@2027-03-26');
    expect(montants(r)).toEqual([3000,3000,3000]);
  });
  it('paie à paie demandée en prévision : périodes estimées explicitement, pas de paie inventée',()=>{
    const ff=f([annuelle(),mensuelle('s','revenu','Salaire fictif',200000,28)],'2026-12-28');
    ff.reglagesPeriode=[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'s'}];
    ff.versements=[{id:'v0',echeanceCle:'s@2026-12-28',dateReelle:'2026-12-28',montant:200000},{id:'v1',echeanceCle:'s@2027-01-28',dateReelle:'2027-01-27',montant:200000}];
    const r=calculerSuggestionsProvisions(ff,b(),{aujourdhui:'2027-01-30',avecPrevisions:true,jusquau:'2027-10-31'});
    expect(r.suggestions[0]?.projection).toMatchObject({precision:'approximatif',calendrierPrevisionnel:true,mode:'suggestion'});
    expect(r.suggestions[0]!.projection.suggestion.reduce((s,p)=>s+p.proposee,0)).toBe(60000);
  });
});
it('un crédit mensuel ne devient pas admissible par simple lien explicite : le garde-fou K7 historique reste',()=>{
  const ff=f([mensuelle('c','credit','Crédit fictif',5000,15)]);
  const bb:FaitsBudgets={budgets:[budget('p',5000,[],{debut:'2026-12-01'})],liensProvisions:[{id:'p',echeanceCle:'c@2026-12-15',mode:'provisionnee',budgetId:'p'}]};
  const r=calculerBilansAvecBudgets(ff,bb,{aujourdhui:'2026-12-01',jusquau:'2026-12-31'});
  expect(r.periodes[0]?.incoherences.some(k=>k.code==='K7')).toBe(true);
  expect(r.periodes[0]?.lignes.find(l=>l.id==='c@2026-12-15')?.provisionBudgetId).toBeUndefined();
});
