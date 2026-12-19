import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { CompteEpargne, Deplacement, ExtremiteDeplacement, PaiementAnticipe, RealiteDuFait, Versement } from '../../../src/engine/index';
import { monde } from './aides-anticipes';
import { deplacement, RESTE_LIBRE, bud } from './aides-deplacements';

const A: ExtremiteDeplacement = {genre:'epargne',compteId:'A'};
const B: ExtremiteDeplacement = {genre:'epargne',compteId:'B'};
const compte=(id:string,montant=0):CompteEpargne=>({id,libelle:id,mode:'virements',soldes:[{id:'s',date:'2027-01-01',montant,rang:1}],reserves:[]});
const options={jusquau:'2027-01-31',aujourdhui:'2027-01-22'};
const date='2027-01-10',montant=12345;
const attente: PaiementAnticipe={confirmation:null,revisionFinanciere:1};
const confirmer=(realite:RealiteDuFait,revision=1):PaiementAnticipe=>({revisionFinanciere:revision,confirmation:{dateDuFait:date,faiteLe:'2027-01-11',montant,realite,revisionFinanciere:revision}});
const direct:Versement={id:'direct',echeanceCle:null,nature:'epargne',dateReelle:date,montant,compteEpargneId:'A',paiementAnticipe:attente};
const calculVersement=(v:Versement)=>{
  const {f,b}=monde();
  f.versements=[...(f.versements??[]),v];
  return calculerBilansAvecEpargne(f,b,{}, {comptes:[compte('A'),compte('B')]},options);
};
const calculDeplacement=(d:Deplacement,depart=0)=>{
  const {f,b}=monde({supplementB:{deplacements:[d],deplacementsDistincts:[d.id]}});
  return calculerBilansAvecEpargne(f,b,{}, {comptes:[compte('A',depart),compte('B')]},options);
};
const trois=(r:ReturnType<typeof calculVersement>)=>r.periodes[0]!.fiabiliteDetaillee.trois;
const soldes=(r:ReturnType<typeof calculVersement>)=>r.situationEpargne?.comptes.map(c=>c.solde);
const empreinteDirecte:RealiteDuFait={nature:'epargne',sens:'sortie',compteId:'A'};
const empreinteDeplacement:RealiteDuFait={nature:'deplacement',sens:'sortie',de:RESTE_LIBRE,vers:A};

// D-C30/D-C34 : le geste de confirmation doit recopier exactement les données proposées par le moteur.
describe('2C-3 : confirmations des opérations nommées',()=>{
  it('un versement nommé à confirmer fournit le compte dans son empreinte et peut être effectivement confirmé',()=>{
    const r=calculVersement(direct);
    expect(soldes(r)).toEqual([0,0]);
    const e=trois(r).empreintesAConfirmer?.[0];
    expect(e?.realite).toEqual(empreinteDirecte);
    expect(e?.revisionFinanciere).toBe(1);
    const confirme=calculVersement({...direct,paiementAnticipe:confirmer(e!.realite)});
    expect(trois(confirme).faitsAConfirmer).toBeUndefined();
    expect(soldes(confirme)).toEqual([montant,0]);
  });
  it('un déplacement reste libre → épargne nommé fournit les deux extrémités, puis la confirmation compte le mouvement une seule fois',()=>{
    const d=deplacement('d',date,montant,RESTE_LIBRE,A,{paiementAnticipe:attente});
    const r=calculDeplacement(d);
    expect(soldes(r)).toEqual([0,0]);
    const e=trois(r).empreintesAConfirmer?.[0];
    expect(e?.realite).toEqual(empreinteDeplacement);
    expect(e?.revisionFinanciere).toBe(1);
    const confirme=calculDeplacement({...d,paiementAnticipe:confirmer(e!.realite)});
    expect(trois(confirme).faitsAConfirmer).toBeUndefined();
    expect(confirme.situationEpargne?.misDeCotePeriode).toBe(montant);
    expect(soldes(confirme)).toEqual([montant,0]);
  });
  it('une correction du compte d’un versement fait tomber le statut réalisé et transmet le nouveau compte',()=>{
    const v={...direct,paiementAnticipe:confirmer(empreinteDirecte)};
    expect(soldes(calculVersement(v))).toEqual([montant,0]);
    const r=calculVersement({...v,compteEpargneId:'B'});
    expect(soldes(r)).toEqual([0,0]);
    expect(trois(r).faitsAConfirmer?.[0]?.raison).toBe('realite-modifiee');
    expect(trois(r).empreintesAConfirmer?.[0]?.realite).toEqual({...empreinteDirecte,compteId:'B'});
  });
  it('si la nature effective change, un ancien compte ne garde pas une confirmation d’épargne valide',()=>{
    const r=calculVersement({...direct,nature:'revenu',paiementAnticipe:confirmer(empreinteDirecte)});
    expect(soldes(r)).toEqual([0,0]);
    expect(trois(r).faitsAConfirmer?.[0]?.raison).toBe('realite-modifiee');
    expect(trois(r).empreintesAConfirmer?.[0]?.realite).toEqual({nature:'revenu',sens:'entree'});
  });
  it('D-C34 : retour aux valeurs initiales ne suffit pas à réactiver une confirmation périmée',()=>{
    const v={...direct,paiementAnticipe:confirmer(empreinteDirecte)};
    const r=calculVersement({...v,paiementAnticipe:{...v.paiementAnticipe,revisionFinanciere:3}});
    expect(trois(r).faitsAConfirmer?.[0]?.raison).toBe('revision-modifiee');
    expect(trois(r).empreintesAConfirmer?.[0]?.revisionFinanciere).toBe(3);
    expect(soldes(r)).toEqual([0,0]);
    expect(soldes(calculVersement({...v,paiementAnticipe:confirmer(empreinteDirecte,3)}))).toEqual([montant,0]);
  });
  it('un transfert interne confirmé ne crée aucun apport ; révision et annulation le retirent du stock réel',()=>{
    const realite:RealiteDuFait={nature:'deplacement',sens:'sortie',de:A,vers:B};
    const d=deplacement('i',date,montant,A,B,{paiementAnticipe:confirmer(realite)});
    const r=calculDeplacement(d,50000);
    expect(soldes(r)).toEqual([50000-montant,montant]);
    expect(r.situationEpargne?.apportsPeriode).toBe(0);
    expect(r.situationEpargne?.misDeCotePeriode).toBe(0);
    expect(soldes(calculDeplacement({...d,paiementAnticipe:{...d.paiementAnticipe!,revisionFinanciere:2}},50000))).toEqual([50000,0]);
    expect(soldes(calculDeplacement({...d,annule:true},50000))).toEqual([50000,0]);
  });
  it('un versement budget → épargne confirmé puis annulé ne compte plus dans le stock',()=>{
    const realite:RealiteDuFait={nature:'deplacement',sens:'sortie',de:bud('courses'),vers:A};
    const d=deplacement('b',date,montant,bud('courses'),A,{paiementAnticipe:confirmer(realite)});
    expect(soldes(calculDeplacement(d))).toEqual([montant,0]);
    expect(soldes(calculDeplacement({...d,annule:true}))).toEqual([0,0]);
  });
});

describe('2C-3 : les transferts internes à confirmer sont distincts des flux du budget',()=>{
  it('un transfert interne à confirmer expose les deux comptes et la révision, sans modifier les trois montants',()=>{
    const d=deplacement('i',date,montant,A,B,{paiementAnticipe:attente});
    const r=calculDeplacement(d,50000);
    const realite:RealiteDuFait={nature:'deplacement',sens:'sortie',de:A,vers:B};
    expect(r.situationEpargne?.transfertsInternesAConfirmer).toEqual([{id:'i',date,montant,raison:'non-confirme',realite,revisionFinanciere:1}]);
    expect(soldes(r)).toEqual([50000,0]);
    const e=r.situationEpargne!.transfertsInternesAConfirmer![0]!;
    const confirme=calculDeplacement({...d,paiementAnticipe:confirmer(e.realite)},50000);
    expect(soldes(confirme)).toEqual([50000-montant,montant]);
    expect(confirme.situationEpargne?.transfertsInternesAConfirmer).toBeUndefined();
    expect(trois(confirme)).toEqual(trois(r));
  });
  it('une révision périmée ou une inversion du transfert interne exigent une nouvelle confirmation',()=>{
    const realite:RealiteDuFait={nature:'deplacement',sens:'sortie',de:A,vers:B};
    const d=deplacement('i',date,montant,A,B,{paiementAnticipe:confirmer(realite)});
    expect(calculDeplacement({...d,paiementAnticipe:{...d.paiementAnticipe!,revisionFinanciere:2}},50000).situationEpargne?.transfertsInternesAConfirmer).toEqual([
      {id:'i',date,montant,raison:'revision-modifiee',realite,revisionFinanciere:2}
    ]);
    expect(calculDeplacement({...d,de:B,vers:A},50000).situationEpargne?.transfertsInternesAConfirmer).toEqual([
      {id:'i',date,montant,raison:'realite-modifiee',realite:{...realite,de:B,vers:A},revisionFinanciere:1}
    ]);
  });
  it('un transfert futur ou annulé ne demande pas de confirmation à la date du calcul',()=>{
    const d=deplacement('i',date,montant,A,B,{paiementAnticipe:attente});
    expect(calculDeplacement({...d,date:'2027-01-23'},50000).situationEpargne?.transfertsInternesAConfirmer).toBeUndefined();
    expect(calculDeplacement({...d,annule:true},50000).situationEpargne?.transfertsInternesAConfirmer).toBeUndefined();
  });
});
