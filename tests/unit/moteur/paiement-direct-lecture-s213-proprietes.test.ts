// Lot 2C-4, retour indépendant du 27 décembre : propriétés de la lecture « mis de côté » (S-213) sur des mondes tirés au sort.
// Écrit AVANT le correctif. L'oracle est recalculé ici à partir des FAITS (dates, comptes, citations), jamais à partir de la sortie du moteur.
import {afterAll,describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargneEtMisesDeCote,
  type FaitsBudgets,type FaitsEpargne,type FaitsMoteur,type LienMiseDeCoteProvision,type MiseDeCoteProvision} from '../../../src/engine/index';
import {faitsJeuDeDepart,budgetsJeuDeDepart,budget} from './aides-budgets';
import {regle} from './aides';
import {alea} from './aides-paiement-direct';

const GRAINES=400;
const TAILLE_LOT=50;
const DEBUTS=Array.from({length:Math.ceil(GRAINES/TAILLE_LOT)},(_,i)=>1+i*TAILLE_LOT);
const TOUTES_GRAINES=Array.from({length:GRAINES},(_,i)=>i+1);
const entre=(r:()=>number,a:number,b:number)=>a+Math.floor(r()*(b-a+1));
const choix=<T,>(r:()=>number,l:readonly T[]):T=>l[Math.floor(r()*l.length)]!;
const jj=(m:number,j:number)=>`2027-${String(m).padStart(2,'0')}-${String(j).padStart(2,'0')}`;

type Cas='aucun'|'A'|'B'|'AB';
interface Desc{depart:number;q:boolean;moisPremierP:number;jourP:string;aujourdhui:string;casP:Cas;citeP:boolean;casQ:Cas;citeQ:boolean}
function decrire(g:number):Desc{
  const r=alea(g+90000);
  return {depart:choix(r,[0,30000,60000,100000,300000]),q:r()<.65,moisPremierP:choix(r,[1,3,5,7,9]),jourP:choix(r,['03-15','06-15','12-15']),
    aujourdhui:choix(r,['2027-05-20','2027-12-20']),casP:choix(r,['aucun','A','A','B','AB'] as Cas[]),citeP:r()<.5,casQ:choix(r,['aucun','A','A','B','AB'] as Cas[]),citeQ:r()<.5};
}
function construire(d:Desc,sansPaiementsDe:'p'|'q'|null=null){
  const cleP=`taxe@2027-${d.jourP}`,cleQ='taxe2@2027-10-15';
  const ff:FaitsMoteur=faitsJeuDeDepart();
  ff.regles.push({...regle('taxe','charge','Taxe fictive',60000,{type:'annuelle',ancrage:'2020-'+d.jourP}),categorie:'taxe'});
  ff.versements=[{id:'pay',echeanceCle:cleP,montant:60000,dateReelle:`2027-${d.jourP}`}];ff.statuts=[{cle:cleP,complete:true}];
  const liensProv:NonNullable<FaitsBudgets['liensProvisions']>=[{id:'l',echeanceCle:cleP,mode:'provisionnee',budgetId:'p'}];
  const budgets=[...budgetsJeuDeDepart(),budget('p',5000,[])];
  const deplacements:NonNullable<FaitsBudgets['deplacements']>=[];
  for(let m=d.moisPremierP;m<=11;m++)deplacements.push({id:'v'+(m-1),date:jj(m,12),montant:5000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
  if(d.q){
    ff.regles.push({...regle('taxe2','charge','Autre taxe fictive',30000,{type:'annuelle',ancrage:'2020-10-15'}),categorie:'taxe2'});
    ff.versements.push({id:'pay2',echeanceCle:cleQ,montant:30000,dateReelle:'2027-10-15'});ff.statuts.push({cle:cleQ,complete:true});
    liensProv.push({id:'l2',echeanceCle:cleQ,mode:'provisionnee',budgetId:'q'});budgets.push(budget('q',2500,[]));
    for(let m=3;m<=8;m++)deplacements.push({id:'w'+(m-3),date:jj(m,14),montant:5000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
  }
  const faits:{id:string;versementId:string;compteId:string}[]=[];
  const ajouter=(cas:Cas,suffixe:string,versementId:string)=>{
    if(cas==='A'||cas==='B')faits.push({id:'pd'+suffixe,versementId,compteId:cas});
    if(cas==='AB'){faits.push({id:'pd'+suffixe,versementId,compteId:'A'});faits.push({id:'pd'+suffixe+'x',versementId,compteId:'B'});}
  };
  if(sansPaiementsDe!=='p')ajouter(d.casP,'P','pay');
  if(d.q&&sansPaiementsDe!=='q')ajouter(d.casQ,'Q','pay2');
  const comptes:FaitsEpargne['comptes']=[
    {id:'A',libelle:'Livret fictif A',mode:'virements',soldes:[{id:'sA',date:'2027-01-01',rang:1,montant:d.depart}],reserves:[]},
    {id:'B',libelle:'Livret fictif B',mode:'virements',soldes:[{id:'sB',date:'2027-01-01',rang:1,montant:100000}],reserves:[]}];
  const ee:FaitsEpargne={comptes,...(faits.length>0?{paiementsDepuisEpargne:faits}:{})};
  const citees=(cas:Cas,cite:boolean,suffixe:string,sans:boolean)=>sans||!cite?[]:cas==='A'||cas==='B'?['pd'+suffixe]:cas==='AB'?['pd'+suffixe,'pd'+suffixe+'x']:[];
  const liens:LienMiseDeCoteProvision[]=[{budgetId:'p',compteId:'A',mouvementIds:deplacements.filter(x=>x.id.startsWith('v')).map(x=>x.id),paiementIds:citees(d.casP,d.citeP,'P',sansPaiementsDe==='p')}];
  if(d.q)liens.push({budgetId:'q',compteId:'A',mouvementIds:deplacements.filter(x=>x.id.startsWith('w')).map(x=>x.id),paiementIds:citees(d.casQ,d.citeQ,'Q',sansPaiementsDe==='q')});
  return {ff,bb:{budgets,liensProvisions:liensProv,deplacements} as FaitsBudgets,ee,liens,o:{aujourdhui:d.aujourdhui,jusquau:'2027-12-31'}};
}
const lire=(w:ReturnType<typeof construire>)=>calculerBilansAvecEpargneEtMisesDeCote(structuredClone(w.ff),structuredClone(w.bb),{},structuredClone(w.ee),w.o,structuredClone(w.liens));

/** Oracle écrit à partir des seuls faits : un paiement réalisé, attribuable à CETTE provision, débité (ou possiblement débité) du livret A,
 * daté du jour du premier virement rattaché ou après, que le lien ne cite pas. */
function garde(d:Desc,x:'p'|'q'):boolean{
  const cas=x==='p'?d.casP:d.casQ,cite=x==='p'?d.citeP:d.citeQ;
  if(cas==='aucun'||cas==='B')return false;
  const datePaiement=x==='p'?`2027-${d.jourP}`:'2027-10-15',premierVirement=x==='p'?jj(d.moisPremierP,12):jj(3,14);
  const realise=datePaiement<=d.aujourdhui;
  return realise&&datePaiement>=premierVirement&&!cite;
}

describe('Lecture « mis de côté » après un paiement direct : propriétés sur des mondes tirés au sort',()=>{
  it(`${GRAINES} mondes : un paiement direct réalisé non cité rend TOUJOURS la lecture à vérifier, et le motif n’est jamais inventé`,()=>{
    let gardes=0,chiffrees=0;
    for(let g=1;g<=GRAINES;g++){
      const d=decrire(g),r=lire(construire(d));
      for(const x of (d.q?['p','q']:['p']) as ('p'|'q')[]){
        const p=r.provisions.find(y=>y.budgetId===x)!;
        if(garde(d,x)){
          gardes++;
          expect(p.etat,`graine ${g}, ${x} : paiement non cité`).toBe('a-verifier');
          expect([p.misDeCote,p.manque,p.surplus],`graine ${g}, ${x} : aucun chiffre`).toEqual([null,null,null]);
        }else if(p.etat==='chiffre')chiffrees++;
        if((p.motifs as string[]).includes('paiement-non-cite'))expect(garde(d,x),`graine ${g}, ${x} : motif sans cause`).toBe(true);
      }
    }
    expect(gardes,'le tirage doit réellement exercer la garde').toBeGreaterThan(40);expect(chiffrees,'et laisser des lectures chiffrées').toBeGreaterThan(40);
  });
  describe('Même lecture si le paiement de l’autre provision est retiré — 400 mondes',()=>{
    const graines=new Set<number>(),compteurs=new Map<number,number>();
    it.each(DEBUTS)("graines à partir de %i",(debut)=>{
    let comparees=0;
    for(let g=debut;g<=Math.min(debut+TAILLE_LOT-1,GRAINES);g++){
      expect(graines.has(g),`graine ${g} rejouée deux fois`).toBe(false);graines.add(g);
      const d={...decrire(g),depart:300000,q:true};
      const avec=lire(construire(d)),sansQ=lire(construire(d,'q')),sansP=lire(construire(d,'p'));
      const egal=(x:MiseDeCoteProvision[],y:MiseDeCoteProvision[],id:string)=>expect(x.find(z=>z.budgetId===id),`graine ${g}, ${id}`).toEqual(y.find(z=>z.budgetId===id));
      // p n'a aucune raison de dépendre du paiement de q (et inversement) : même lecture que si l'autre paiement n'avait jamais été déclaré.
      if(!garde(d,'p')){egal(avec.provisions,sansQ.provisions,'p');comparees++;}
      if(!garde(d,'q')){egal(avec.provisions,sansP.provisions,'q');comparees++;}
    }
    compteurs.set(debut,comparees);
    });
    afterAll(()=>{
      expect([...graines].sort((a,b)=>a-b)).toEqual(TOUTES_GRAINES);
      expect(compteurs.size).toBe(DEBUTS.length);
      const comparees=[...compteurs.values()].reduce((a,b)=>a+b,0);
      expect(comparees).toBeGreaterThan(300);
    });
  });
  describe('Un seul paiement normalisé malgré plusieurs faits — 400 mondes',()=>{
    const graines=new Set<number>(),compteurs=new Map<number,number>();
    it.each(DEBUTS)("graines à partir de %i",(debut)=>{
    let avecCitation=0;
    for(let g=debut;g<=Math.min(debut+TAILLE_LOT-1,GRAINES);g++){
      expect(graines.has(g),`graine ${g} rejouée deux fois`).toBe(false);graines.add(g);
      const r=alea(g+5000),n=entre(r,1,3),depart=choix(r,[0,60000,100000,300000]),cite=r()<.75;
      const ids=['pd','pd2','pd3'].slice(0,n),monde=(faits:string[],refs:string[])=>{
        const d:Desc={depart,q:false,moisPremierP:1,jourP:'12-15',aujourdhui:'2027-12-20',casP:'aucun',citeP:false,casQ:'aucun',citeQ:false};
        const w=construire(d);w.ee.paiementsDepuisEpargne=faits.map(id=>({id,versementId:'pay',compteId:'A'}));
        w.liens=[{...w.liens[0]!,...(cite?{paiementIds:refs}:{})}];return w;
      };
      // références tirées au hasard, répétées, dans un ordre quelconque, mais toujours au moins une quand le lien cite
      const refs=Array.from({length:entre(r,1,5)},()=>choix(r,ids));
      const duplique=lire(monde(ids,refs)).provisions[0]!,unique=lire(monde(['pd'],['pd'])).provisions[0]!;
      const sans=lire(monde(['pd'],cite?['pd']:[])).provisions[0]!;
      const attendu=cite?unique:sans;
      expect({etat:duplique.etat,mis:duplique.misDeCote,utilise:duplique.utilise,apres:duplique.misDeCoteApresPaiements,exc:duplique.excedentPaye,
        reserve:duplique.reserve,manque:duplique.manque,surplus:duplique.surplus,motifs:duplique.motifs,nb:duplique.paiementsRealises?.length},`graine ${g}`)
        .toEqual({etat:attendu.etat,mis:attendu.misDeCote,utilise:attendu.utilise,apres:attendu.misDeCoteApresPaiements,exc:attendu.excedentPaye,
        reserve:attendu.reserve,manque:attendu.manque,surplus:attendu.surplus,motifs:attendu.motifs,nb:attendu.paiementsRealises?.length});
      if(cite&&duplique.etat==='chiffre'){avecCitation++;expect(duplique.utilise).toBe(60000);}
    }
    compteurs.set(debut,avecCitation);
    });
    afterAll(()=>{
      expect([...graines].sort((a,b)=>a-b)).toEqual(TOUTES_GRAINES);
      expect(compteurs.size).toBe(DEBUTS.length);
      const avecCitation=[...compteurs.values()].reduce((a,b)=>a+b,0);
      expect(avecCitation).toBeGreaterThan(100);
    });
  });
});
