// Lot 2C-4 sur V1.86 : propriétés du paiement direct depuis un livret où la réserve est localisée, sur des mondes tirés au sort (graine fixe).
// Écrit AVANT le code. Modèle indépendant : le même monde est décrit deux fois, une fois avec le paiement direct, une fois avec « retour lié
// puis paiement depuis le compte courant » (mécanique E1 déjà validée). Les résultats budgétaires doivent être identiques. Données fictives.
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecLocalisationsProvisions,type FaitsBudgets,type FaitsEpargne,type FaitsMoteur,type LienLocalisationProvision,type OptionsCalcul} from '../../../src/engine/index';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart} from './aides-budgets';
import {regle} from './aides';
import {alea} from './aides-paiement-direct';

const GRAINES=400;
const jour=(n:number)=>`2027-02-${String(n).padStart(2,'0')}`;
interface Partie{id:string;montant:number;jour:number;realise:boolean}
interface Prov{k:number;facture:number;compte:string;ordinaire:number;jourFacture:number;parties:Partie[]}
interface Desc{provs:Prov[];options:OptionsCalcul}
function decrire(graine:number):Desc{
  const r=alea(graine),entre=(a:number,b:number)=>a+Math.floor(r()*(b-a+1));
  const aujourdhui=[21,23,28][entre(0,2)]!;
  const provs:Prov[]=[];
  for(let k=0;k<entre(1,2);k++){
    const facture=200*entre(100,300),jourFacture=k===0?20:24,compte=r()<.5?'A':'B';
    const deux=r()<.5,premier=100*entre(1,facture/100-1);
    const montants=deux?[premier,facture-premier]:[facture];
    provs.push({k,facture,compte,ordinaire:100*entre(0,3),jourFacture,
      parties:montants.map((montant,i)=>({id:`pay${k}${i}`,montant,jour:jourFacture+2*i,realise:jourFacture+2*i<=aujourdhui}))});
  }
  return {provs,options:{jusquau:'2027-12-31',aujourdhui:jour(aujourdhui)}};
}
interface Monde{ff:FaitsMoteur;bb:FaitsBudgets;ee:FaitsEpargne;liens:LienLocalisationProvision[]}
function construire(d:Desc,direct:boolean):Monde{
  const ff=faitsJeuDeDepart();const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart()],liensProvisions:[],deplacements:[],
    confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')]};
  const liens:LienLocalisationProvision[]=[],faits:{id:string;versementId:string;compteId:string}[]=[];
  ff.versements=[];ff.statuts=[];
  for(const p of d.provs){
    const cle=`taxe${p.k}@2027-02-${p.jourFacture}`,budgetId='p'+p.k;
    ff.regles.push({...regle('taxe'+p.k,'charge','Facture fictive '+p.k,p.facture,{type:'annuelle',ancrage:'2020-02-'+p.jourFacture}),categorie:'taxe'+p.k});
    bb.budgets.push(budget(budgetId,p.facture/2,[]));bb.liensProvisions!.push({id:'l'+p.k,echeanceCle:cle,mode:'provisionnee',budgetId});
    const v={id:'v'+p.k,date:jour(12+p.k),montant:p.facture+p.ordinaire,de:{genre:'reste-libre' as const},vers:{genre:'epargne' as const,compteId:p.compte}};
    bb.deplacements!.push(v);liens.push({mouvementId:v.id,budgetId,sens:'localiser',dateEffet:v.date});
    for(const x of p.parties){
      ff.versements.push({id:x.id,echeanceCle:cle,montant:x.montant,dateReelle:jour(x.jour)});
      if(direct)faits.push({id:'pd-'+x.id,versementId:x.id,compteId:p.compte});
      else if(x.realise){
        const r={id:'r'+x.id,date:jour(x.jour-1),montant:x.montant,de:{genre:'epargne' as const,compteId:p.compte},vers:{genre:'reste-libre' as const}};
        bb.deplacements!.push(r);liens.push({mouvementId:r.id,budgetId,sens:'retirer',dateEffet:r.date});
      }
    }
    if(p.parties.reduce((s,x)=>s+x.montant,0)===p.facture)ff.statuts.push({cle,complete:true});
  }
  const comptes=['A','B'].map(id=>({id,libelle:'Livret '+id,mode:'virements' as const,soldes:[{id:'s'+id,date:'2027-01-01',rang:1,montant:0}],reserves:[]}));
  return {ff,bb,ee:{comptes,...(direct?{paiementsDepuisEpargne:faits}:{})},liens};
}
const calculer=(m:Monde,o:OptionsCalcul)=>calculerBilansAvecLocalisationsProvisions(structuredClone(m.ff),structuredClone(m.bb),{},structuredClone(m.ee),o,structuredClone(m.liens));
const MOTIFS_ADMIS=new Set(['origine-localisee-consommee-a-ventiler','ordre-origines-meme-jour','ordre-localisations-meme-jour']);

describe('Paiement direct d’une provision localisée : propriétés sur des mondes tirés au sort',()=>{
  it('identique au « retour lié puis paiement courant », conservation du stock et de la localisation, jamais de mutation',()=>{
    let calcules=0,gardes=0;const motifs:Record<string,number>={};
    for(let g=0;g<GRAINES;g++){
      const d=decrire(g),a=construire(d,true),b=construire(d,false),avant=structuredClone(a);
      const ra=calculer(a,d.options),rb=calculer(b,d.options);
      expect(a,'graine '+g).toEqual(avant);                                                      // aucun fait d'entrée muté
      if(ra.etat==='a-verifier'){gardes++;motifs[ra.motif]=(motifs[ra.motif]??0)+1;expect(MOTIFS_ADMIS.has(ra.motif),`graine ${g} : motif ${ra.motif}`).toBe(true);expect(ra.resultat).toBeNull();continue;}
      calcules++;
      expect(rb.etat,'graine '+g+' : le monde de référence (retour lié) doit aussi être calculable').toBe('calcule');
      if(rb.etat!=='calcule')continue;
      // P1 : mêmes résultats budgétaires et mêmes localisations que sans paiement direct
      expect(ra.resultat.periodes.map(p=>p.resteLibre),'libre graine '+g).toEqual(rb.resultat.periodes.map(p=>p.resteLibre));
      expect(ra.resultat.periodes.map(p=>p.budgets.lignes),'lignes graine '+g).toEqual(rb.resultat.periodes.map(p=>p.budgets.lignes));
      expect(ra.localisations,'localisations graine '+g).toEqual(rb.localisations);
      expect(ra.resultat.situationEpargne!.comptes.map(c=>[c.id,c.solde,c.reserve,c.libre]),'stock graine '+g)
        .toEqual(rb.resultat.situationEpargne!.comptes.map(c=>[c.id,c.solde,c.reserve,c.libre]));
      // P2 : conservation, calculée à part du moteur : stock = versements − paiements réalisés ; localisé = réserve versée − paiements réalisés
      for(const compte of ['A','B']){
        const entree=d.provs.filter(p=>p.compte===compte).reduce((s,p)=>s+p.facture+p.ordinaire,0);
        const sortie=d.provs.filter(p=>p.compte===compte).flatMap(p=>p.parties).filter(x=>x.realise).reduce((s,x)=>s+x.montant,0);
        const c=ra.resultat.situationEpargne!.comptes.find(x=>x.id===compte)!;
        expect(c.solde,`stock ${compte} graine ${g}`).toBe(entree-sortie);
        const localise=d.provs.filter(p=>p.compte===compte).reduce((s,p)=>s+p.facture-p.parties.filter(x=>x.realise).reduce((t,x)=>t+x.montant,0),0);
        expect(c.reserve,`réserve ${compte} graine ${g}`).toBe(localise);expect(c.solde!,'jamais négatif').toBeGreaterThanOrEqual(0);
      }
      // P3 : un paiement direct n'est jamais un apport ; les paiements réalisés sont tous comptés
      const realises=d.provs.flatMap(p=>p.parties).filter(x=>x.realise);
      expect(ra.resultat.situationEpargne!.apportsPeriode).toBe(0);
      expect(ra.paiementsDirects!.filter(x=>x.etat==='ventile').length).toBe(realises.length);
      expect(ra.paiementsDirects!.every(x=>x.ordinaire===(x.etat==='ventile'?0:null))).toBe(true);
      // P4 : trois montants et équation des budgets restent justes
      expect(ra.resultat.periodes.every(p=>(p.budgets.equation==null||p.budgets.equation.juste)&&p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
    }
    expect(calcules,JSON.stringify(motifs)).toBe(GRAINES);                                       // mondes construits valides : aucune garde attendue
    expect(gardes).toBe(0);
  },300000);
  it('ordre de saisie indifférent (versements, faits, liens, déplacements inversés)',()=>{
    for(let g=0;g<GRAINES/4;g++){
      const d=decrire(g),a=construire(d,true),i=structuredClone(a);
      i.ff.versements!.reverse();i.ee.paiementsDepuisEpargne!.reverse();i.liens.reverse();i.bb.deplacements!.reverse();i.ff.statuts!.reverse();
      const attendu=calculer(a,d.options);expect(attendu.etat,'graine '+g).toBe('calcule');
      expect(calculer(i,d.options),'graine '+g).toEqual(attendu);
    }
  },300000);
});
