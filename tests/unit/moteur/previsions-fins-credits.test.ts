import {describe,it,expect} from 'vitest';
import {calculerFinsCredits,calculerBilansAvecBudgets,calculerCoutsAnnuels,calculerListeEcheancesAVenir,
  type FaitsMoteur,type FaitsBudgets,type RegleRecurrente,type OptionsCalcul,type DateCivile} from '../../../src/engine/index';
import {faits,mensuelle,regle,jourChoisi,avecRecus,recu} from './aides';
import {budget,faitsJeuDeDepart,budgetsJeuDeDepart} from './aides-budgets';

const v=():FaitsBudgets=>({budgets:[]});
const credit=(id='c',fin:DateCivile|undefined='2027-01-15',montant=25000)=>({...mensuelle(id,'credit','Crédit fictif',montant,15,fin===undefined?{}:{derniereEcheance:fin}),categorie:'credit'});
const f=(regles:RegleRecurrente[]=[credit()]):FaitsMoteur=>faits({debutSuivi:'2027-01-01',regles});
const opt={aujourdhui:'2027-01-10',jusquau:'2027-03-31'} as const;
const calc=(ff:FaitsMoteur,bb=v(),options:OptionsCalcul & {aujourdhui:DateCivile}=opt)=>calculerFinsCredits(ff,bb,options);
const premier=(ff:FaitsMoteur,bb=v(),options:OptionsCalcul & {aujourdhui:DateCivile}=opt)=>calc(ff,bb,options).credits[0]!;
const cle='c@2027-01-15';
const paiement=(montant=25000,dateReelle:DateCivile='2027-01-15')=>({id:'p',echeanceCle:cle,montant,dateReelle});
const apres={aujourdhui:'2027-02-01',jusquau:'2027-03-31'} as const;
describe('R21(e) — fin de la charge prévue, pas preuve de disponibilité',()=>{
  it('S-30 : 250 €/mois, dernière prévue le 15 janvier, première échéance évitée février, aucun fait ajouté',()=>{
    const ff=f(),bb=v(),initial=JSON.stringify([ff,bb]);
    const r=premier(ff,bb);
    expect(r).toMatchObject({creditId:'c',dateFinDeclaree:'2027-01-15',etatFin:'a-venir',dateDerniereNominale:'2027-01-15',
      derniereEcheance:{cle,date:'2027-01-15',montantPrevu:25000,paiement:{etat:'non-confirme',montantConfirme:0,montantRestant:25000}},
      premiereEvitee:{date:'2027-02-15',montant:25000,precision:'exact',cadence:{type:'mensuelle'},periode:{debut:'2027-02-01',fin:'2027-03-01'}},
      montantLibereParEcheance:25000,information:'rappel-possible',provisionAExaminer:false});
    expect(JSON.stringify([ff,bb])).toBe(initial);
    const bilan=calculerBilansAvecBudgets(ff,bb,opt);
    expect(bilan.periodes.map(p=>p.charges)).toEqual([25000,0,0]);
    expect(r).not.toHaveProperty('disponible');expect(r).not.toHaveProperty('resteLibre');
  });
  it('S-30 / S-31 : les montants propres avant et après restent ceux du moteur ; économie redirigée seulement si saisie',()=>{
    const ff=faitsJeuDeDepart(),bb={budgets:budgetsJeuDeDepart()};
    const c=ff.regles.find(r=>r.id==='credit-voiture')!;c.derniereEcheance='2027-01-05';
    const avant=calculerBilansAvecBudgets(ff,bb,opt);
    expect(avant.periodes[0]?.resteLibre).toBe(32232);expect(avant.periodes[1]?.resteLibre).toBe(57232);
    const r=calc(ff,bb);expect(r.credits.find(x=>x.creditId==='credit-voiture')?.premiereEvitee?.montant).toBe(25000);
    expect(calculerBilansAvecBudgets(ff,bb,opt)).toEqual(avant);
    ff.regles.push(mensuelle('p','epargne','Épargne fictive',25000,28,{debut:'2027-02-01'}));
    expect(calculerBilansAvecBudgets(ff,bb,opt).periodes[1]?.resteLibre).toBe(32232);
  });
  it('date de fin inconnue : charge poursuivie, aucun montant ou date libérés',()=>{
    const c=credit();delete c.derniereEcheance;
    const ff=f([c]),r=premier(ff);
    expect(r).toMatchObject({dateFinDeclaree:null,etatFin:'inconnue',derniereEcheance:null,premiereEvitee:null,montantLibereParEcheance:null,information:'aucune'});
    expect(calculerBilansAvecBudgets(ff,v(),opt).periodes.map(p=>p.charges)).toEqual([25000,25000,25000]);
  });
  it('fin passée sans règlement ou avec acompte : date passée, jamais crédit soldé ou argent libre',()=>{
    const ff=f();let r=premier(ff,v(),apres);
    expect(r).toMatchObject({etatFin:'date-passee',montantLibereParEcheance:null,information:'fin-calendaire-a-verifier',derniereEcheance:{paiement:{etat:'non-confirme',montantRestant:25000}},premiereEvitee:{montant:25000}});
    ff.versements=[paiement(10000)];r=premier(ff,v(),apres);
    expect(r.derniereEcheance?.paiement).toMatchObject({etat:'partiel',montantConfirme:10000,montantRestant:15000});
    expect(r.montantLibereParEcheance).toBeNull();
  });
  it('paiement futur déclaré complet ou anticipé non confirmé ne devient pas réglé par date seule',()=>{
    const ff=f();ff.statuts=[{cle,complete:true}];
    ff.versements=[paiement(25000,'2027-02-03')];
    expect(premier(ff,v(),apres).derniereEcheance?.paiement).toMatchObject({etat:'non-confirme',montantRestant:25000});
    ff.versements=[{...paiement(),paiementAnticipe:{confirmation:null}}];
    expect(premier(ff,v(),apres).derniereEcheance?.paiement).toMatchObject({etat:'non-confirme',montantConfirme:0,montantRestant:25000});
  });
  it('dernière échéance payée, date passée, information facultative avec clé stable et sans notification créée',()=>{
    const ff=f();ff.versements=[paiement()];
    const r=premier(ff,v(),apres),r2=premier(ff,v(),{...apres,aujourdhui:'2027-02-02'});
    expect(r).toMatchObject({etatFin:'date-passee',montantLibereParEcheance:25000,information:'fin-calendaire-info-possible',derniereEcheance:{paiement:{etat:'confirme',montantConfirme:25000,montantRestant:0}}});
    expect(r.cleInformation).not.toBeNull();expect(r2.cleInformation).toBe(r.cleInformation);
    expect(r).not.toHaveProperty('notificationEnvoyee');
  });
  it('dernier paiement réglé mais une échéance plus ancienne non soldée : ne pas annoncer un montant libre',()=>{
    const ff=faits({debutSuivi:'2026-12-01',regles:[credit()],versements:[paiement()]});
    const r=premier(ff,v(),apres);
    expect(r.derniereEcheance?.paiement.etat).toBe('confirme');
    expect(r.anciennesEcheancesNonConfirmees).toEqual([expect.objectContaining({cle:'c@2026-12-15',montantRestant:25000})]);
    expect(r.montantLibereParEcheance).toBeNull();expect(r.information).toBe('fin-calendaire-a-verifier');
  });
  it('report de dernière date à clé stable, premier évitement toujours nominal ; conflit si dernière reportée après',()=>{
    const ff=f();ff.statuts=[{cle,dateNominale:'2027-01-25'}];
    let r=premier(ff);expect(r.derniereEcheance).toMatchObject({cle,date:'2027-01-25'});expect(r.premiereEvitee?.date).toBe('2027-02-15');
    ff.statuts=[{cle,dateNominale:'2027-02-20'}];
    r=premier(ff);expect(r.etatFin).toBe('a-verifier');expect(r.motifs).toContain('dates-contradictoires');expect(r.montantLibereParEcheance).toBeNull();
  });
  it('ancienne occurrence déplacée après la dernière nominale : dernière effective identifiée, pas de fausse fin',()=>{
    const ff=faits({debutSuivi:'2026-12-01',regles:[credit()],statuts:[{cle:'c@2026-12-15',dateNominale:'2027-02-01'}]});
    const r=premier(ff);
    expect(r.dateDerniereNominale).toBe('2027-01-15');expect(r.derniereEcheance).toMatchObject({cle:'c@2026-12-15',date:'2027-02-01'});
    expect(r.etatFin).toBe('a-venir');expect(r.premiereEvitee?.date).toBe('2027-02-15');
  });
  it('date de fin déclarée non alignée sur la cadence = motif explicite, pas de montant promis',()=>{
    const r=premier(f([credit('c','2027-01-20')]));
    expect(r).toMatchObject({dateFinDeclaree:'2027-01-20',dateDerniereNominale:'2027-01-15',etatFin:'a-verifier',montantLibereParEcheance:null});
    expect(r.motifs).toContain('fin-non-alignee');
    expect(r.premiereEvitee?.date).toBe('2027-02-15');
  });
  it('dernier jour approximatif : ne pas transformer le premier du mois en date certaine',()=>{
    const c={...credit('c','2027-01-01')};c.versions[0]!.jourInconnu=true;
    const r=premier(f([c]));
    expect(r).toMatchObject({etatFin:'a-verifier',derniereEcheance:{jourApproximatif:true},premiereEvitee:{jourApproximatif:true},montantLibereParEcheance:null});
    expect(r.motifs).toContain('jour-approximatif');
  });
  it('montant habituel inconnu ou estimé, pas confondu avec zéro certain',()=>{
    const c=credit();c.versions[0]!.montant=null;
    let r=premier(f([c]));expect(r.premiereEvitee).toMatchObject({montant:null,precision:'exact'});expect(r.montantLibereParEcheance).toBeNull();
    c.versions[0]!.montant=25000;c.versions[0]!.precision='approximatif';
    r=premier(f([c]));expect(r.premiereEvitee).toMatchObject({montant:25000,precision:'approximatif'});expect(r.montantLibereParEcheance).toBeNull();
  });
  it('mensualité finale exceptionnelle et version ultérieure à la fin : montant du rythme qui cesse reste 250 €',()=>{
    const c=credit();c.versions.push({...c.versions[0]!,dateEffet:'2027-02-01',montant:99999});
    const ff=f([c]);ff.statuts=[{cle,montant:12000}];
    const r=premier(ff);
    expect(r.derniereEcheance?.montantPrevu).toBe(12000);
    expect(r.premiereEvitee?.montant).toBe(25000);
    expect(r.montantLibereParEcheance).toBe(25000);
  });
  it('cadences bimestrielle, personnalisée de 18 mois, jours et semaines : prochaine date selon la règle, pas une mensualité inventée',()=>{
    const b={...regle('b','credit','Crédit fictif',60000,{type:'bimestrielle',ancrage:'2020-01-15'}),derniereEcheance:'2027-01-15'};
    const p={...regle('p','credit','Crédit fictif',90000,{type:'personnalisee',chaque:18,unite:'mois',ancrage:'2027-01-15'}),derniereEcheance:'2027-01-15'};
    const j={...regle('j','credit','Crédit fictif',10000,{type:'personnalisee',chaque:14,unite:'jours',ancrage:'2027-01-15'}),debut:'2027-01-15',derniereEcheance:'2027-01-15'};
    const s={...regle('s','credit','Crédit fictif',10000,{type:'personnalisee',chaque:5,unite:'semaines',ancrage:'2027-01-15'}),derniereEcheance:'2027-01-15'};
    const r=calc(f([b,p,j,s]));
    expect(r.credits.map(x=>[x.creditId,x.premiereEvitee?.date,x.premiereEvitee?.cadence,x.montantLibereParEcheance])).toEqual([
      ['b','2027-03-15',{type:'bimestrielle'},60000],['j','2027-01-29',{type:'personnalisee',chaque:14,unite:'jours'},10000],
      ['p','2028-07-15',{type:'personnalisee',chaque:18,unite:'mois'},90000],['s','2027-02-19',{type:'personnalisee',chaque:5,unite:'semaines'},10000]]);
  });
  it('dates irrégulières : aucune prochaine échéance inventée, date future explicitement déclarée seulement, pas de montant périodique',()=>{
    const c={...regle('a','credit','Crédit fictif',50000,{type:'irreguliere',dates:[{date:'2027-01-15'}]}),derniereEcheance:'2027-01-15'};
    let r=premier(f([c]));expect(r.premiereEvitee).toBeNull();expect(r.montantLibereParEcheance).toBeNull();
    c.versions[0]!.frequence={type:'irreguliere',dates:[{date:'2027-01-15'},{date:'2027-09-10',montant:30000}]};
    r=premier(f([c]));expect(r.premiereEvitee).toMatchObject({date:'2027-09-10',montant:30000,cadence:{type:'irreguliere'}});expect(r.montantLibereParEcheance).toBeNull();
  });
  it('jour choisi et paie à paie : rang réel ou prévisionnel, sans inventer la période manquante',()=>{
    const ff=f();ff.reglagesPeriode=[jourChoisi(20)];
    let r=premier(ff);expect(r.premiereEvitee?.periode).toMatchObject({debut:'2027-01-20',fin:'2027-02-20'});
    const paie=avecRecus({...f([credit(),mensuelle('s','revenu','Salaire fictif',200000,28)]),debutSuivi:'2026-12-28',
      reglagesPeriode:[{type:'paie-a-paie',dateEffet:'2020-01-01',regleRevenuPrincipalId:'s'}]},[recu('s','2026-12-28','2026-12-28',200000)]);
    r=premier(paie);expect(r.premiereEvitee?.periode).toBeNull();
    r=premier(paie,v(),{...opt,avecPrevisions:true});expect(r.premiereEvitee?.periode?.previsionnelle).toBe(true);
  });
  it('crédit non mensuel provisionné : charge qui cesse distincte du reliquat, aucun mouvement automatique',()=>{
    const c={...regle('b','credit','Crédit fictif',60000,{type:'bimestrielle',ancrage:'2020-01-15'}),derniereEcheance:'2027-01-15'};
    const ff=f([c]),bb:FaitsBudgets={budgets:[budget('p',30000,[],{debut:'2027-01-01'})],liensProvisions:[{id:'l',echeanceCle:'b@2027-01-15',mode:'provisionnee',budgetId:'p'}]};
    const avant=JSON.stringify([ff,bb]),r=premier(ff,bb);
    expect(r).toMatchObject({provisionAExaminer:true,montantLibereParEcheance:null,premiereEvitee:{montant:60000}});
    expect(JSON.stringify([ff,bb])).toBe(avant);
  });
  it('paiement réel non prévu après arrêt conservé dans le bilan et signalé sans augmentation artificielle',()=>{
    const ff=f();ff.versements=[paiement(),{id:'t',echeanceCle:'c@2027-02-15',dateReelle:'2027-02-15',montant:1000}];
    const r=premier(ff,v(),{aujourdhui:'2027-02-20',jusquau:'2027-03-31'});
    expect(r.paiementsApresFin).toEqual([expect.objectContaining({date:'2027-02-15',montant:1000})]);
    expect(r.montantLibereParEcheance).toBeNull();
    expect(calculerBilansAvecBudgets(ff,v(),{...apres,aujourdhui:'2027-02-20'}).periodes[1]?.charges).toBe(1000);
  });
  it('lecture neutre des faits et des anciens résultats ; charges et règles informatives non concernées',()=>{
    const ff=f([credit(),mensuelle('l','charge','Facture fictive',50000,15),{...credit('i'),informative:true}]),bb=v(),initial=JSON.stringify([ff,bb]);
    const bilan=calculerBilansAvecBudgets(ff,bb,opt),cout=calculerCoutsAnnuels(ff,bb,opt.aujourdhui),ech=calculerListeEcheancesAVenir(ff,bb,opt);
    const r=calc(ff,bb);expect(r.credits.map(x=>x.creditId)).toEqual(['c']);
    expect(calc(ff,bb)).toEqual(r);expect(JSON.stringify([ff,bb])).toBe(initial);
    expect(calculerBilansAvecBudgets(ff,bb,opt)).toEqual(bilan);expect(calculerCoutsAnnuels(ff,bb,opt.aujourdhui)).toEqual(cout);
    expect(calculerListeEcheancesAVenir(ff,bb,opt)).toEqual(ech);
  });
});
describe('R21(e) — contrôles complémentaires de prudence',()=>{
  it('deux dernières dates effectives identiques : aucune identité finale choisie arbitrairement',()=>{
    const ff=faits({debutSuivi:'2026-12-01',regles:[credit()],statuts:[{cle:'c@2026-12-15',dateNominale:'2027-01-15'}]});
    const r=premier(ff);expect(r).toMatchObject({etatFin:'a-verifier',derniereEcheance:null,montantLibereParEcheance:null,motifs:['dernieres-dates-identiques']});
  });
  it('dernière nominale repoussée vers le passé : ancienne date plus tardive reste la dernière effective',()=>{
    const ff=faits({debutSuivi:'2026-12-01',regles:[credit()],statuts:[{cle,dateNominale:'2026-12-10'}]});
    const r=premier(ff);expect(r.derniereEcheance).toMatchObject({cle:'c@2026-12-15',date:'2026-12-15'});
  });
  it('jour exact de fin : pas encore un message de fin passée ; ancienne fin hors suivi non soldée par défaut',()=>{
    expect(premier(f(),v(),{...opt,aujourdhui:'2027-01-15'}).etatFin).toBe('a-venir');
    const r=premier(f([credit('c','2026-12-15')]),v(),apres);
    expect(r.derniereEcheance?.paiement).toMatchObject({etat:'hors-suivi',montantConfirme:null,montantRestant:null});
    expect(r.montantLibereParEcheance).toBeNull();
  });
  it('zéro connu et non-versement déclaré ne sont pas un règlement confirmé',()=>{
    const ff=f([credit('c','2027-01-15',0)]);
    expect(premier(ff,v(),apres).derniereEcheance?.paiement.etat).toBe('zero-connu');
    ff.statuts=[{cle,nonVerse:true}];
    const r=premier(ff,v(),apres);
    expect(r.derniereEcheance?.paiement.etat).toBe('non-verse');expect(r.information).toBe('fin-calendaire-a-verifier');
  });
  it('ambiguïtés de rapprochement et K18 : pas de paiement final certifié',()=>{
    const ff=f();ff.versements=[{...paiement(),echeanceCle:null,nature:'credit'}];
    expect(premier(ff,v(),apres).derniereEcheance?.paiement).toMatchObject({etat:'a-verifier',montantRestant:null});
    ff.versements=[];delete ff.regles[0]!.categorie;
    const bb={budgets:[],depenses:[{id:'d',date:'2027-01-15',libelle:'Dépense fictive',parts:[{categorie:'autre',montant:17000}]}]};
    const r=premier(ff,bb,apres);
    expect(r.derniereEcheance?.paiement).toMatchObject({etat:'a-verifier',montantRestant:null});
    expect(r.montantLibereParEcheance).toBeNull();
  });
  it('ticket choisi normalisé distinct du montant saisi, conflit non résolu reste incertain',()=>{
    const ff=f(),bb:FaitsBudgets={budgets:[],depenses:[{id:'d',date:'2027-01-15',libelle:'Dépense fictive',ticketId:'t',parts:[{categorie:'credit',montant:10000,echeanceCle:cle}]}],
      tickets:[{id:'t',date:'2027-01-15',parts:[{categorie:'credit',montant:25000,echeanceCle:cle}],choix:'prendre-le-ticket'}]};
    expect(premier(ff,bb,apres).derniereEcheance?.paiement).toMatchObject({etat:'confirme',montantConfirme:25000});
    delete bb.tickets![0]!.choix;
    expect(premier(ff,bb,apres).derniereEcheance?.paiement).toMatchObject({etat:'a-verifier',montantConfirme:null});
  });
  it('paiement tardif lié à la dernière vraie occurrence : conservé, pas classé comme nouvelle charge',()=>{
    const ff=f();ff.versements=[paiement(25000,'2027-02-20')];
    const r=premier(ff,v(),{...apres,aujourdhui:'2027-02-21'});
    expect(r.derniereEcheance?.paiement).toMatchObject({etat:'confirme',datesSaisies:['2027-02-20']});
    expect(r.paiementsApresFin).toEqual([]);
  });
  it('R21(e) S-207 : écart de reste libre 80 € et non 220 € ; les autres flux continuent',()=>{
    const regles:RegleRecurrente[]=[
      mensuelle('s','revenu','Salaire fictif',200000,28,{precision:'approximatif'}),
      {...mensuelle('loyer','charge','Loyer fictif',65000,5),categorie:'logement'},
      {...mensuelle('elec','charge','Électricité fictive',8000,12,{precision:'approximatif'}),categorie:'energie'},
      {...mensuelle('internet','charge','Internet fictif',3000,20),categorie:'internet'},
      {...regle('auto','charge','Assurance fictive',9000,{type:'trimestrielle',ancrage:'2020-01-10'}),categorie:'assurance'},
      {...mensuelle('c','credit','Crédit fictif',22000,10,{derniereEcheance:'2027-03-10'}),categorie:'credit'},
      mensuelle('e','epargne','Épargne fictive',10000,1)];
    const ff=faits({debutSuivi:'2027-03-01',regles,rentreesOccasionnelles:[{id:'cadeau',dateReelle:'2027-03-14',montant:5000,libelle:'Cadeau fictif'}]});
    const bb={budgets:[budget('courses',30000,['courses'],{debut:'2027-03-01'}),budget('loisirs',8000,['loisirs'],{debut:'2027-03-01'}),budget('provision',4000,['provision'],{debut:'2027-03-01'})]};
    const options={aujourdhui:'2027-03-05',jusquau:'2027-07-31'};
    const avant=calculerBilansAvecBudgets(ff,bb,options);
    expect(avant.periodes.map(p=>p.resteLibre)).toEqual([55000,63000,72000,72000,63000]);
    const r=premier(ff,bb,options);expect(r.premiereEvitee).toMatchObject({date:'2027-04-10',montant:22000});
    expect(calculerBilansAvecBudgets(ff,bb,options)).toEqual(avant);
  });
  it('96 cas de fins de mois : ancre 25–31, février bissextile ou non, reprise du jour voulu ; oracle civil indépendant',()=>{
    for(let i=0;i<96;i++){
      const an=2027+i%4,mois=1+Math.floor(i/4)%12,jour=25+i%7;
      const jourDans=(y:number,m:number)=>new Date(Date.UTC(y,m,0)).getUTCDate();
      const iso=(y:number,m:number,j:number)=>new Date(Date.UTC(y,m-1,j)).toISOString().slice(0,10);
      const fin=iso(an,mois,Math.min(jour,jourDans(an,mois)));
      const y2=mois===12?an+1:an,m2=mois===12?1:mois+1;
      const attendue=iso(y2,m2,Math.min(jour,jourDans(y2,m2)));
      const debut=iso(an,mois,1),c={...mensuelle('c','credit','Crédit fictif',10000+i,jour,{derniereEcheance:fin,debut}),categorie:'credit'};
      const ff=faits({debutSuivi:debut,regles:[c]});
      const r=premier(ff,v(),{aujourdhui:debut,jusquau:attendue});
      expect(r).toMatchObject({dateDerniereNominale:fin,premiereEvitee:{date:attendue,montant:10000+i},montantLibereParEcheance:10000+i});
    }
  });
});
it('jour inconnu : période de la charge évitée indéterminée si le mois chevauche une frontière',()=>{
  const c=credit('c','2027-01-01');c.versions[0]!.jourInconnu=true;
  const ff=f([c]);ff.reglagesPeriode=[jourChoisi(20)];
  expect(premier(ff).premiereEvitee).toMatchObject({date:'2027-02-01',jourApproximatif:true,periode:null});
});
