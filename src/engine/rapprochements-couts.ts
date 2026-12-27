// Adaptation calendaire des rapprochements K12/K13/K14 existants.
// Aucun rapprochement appliqué, aucun montant déplacé, aucune nouvelle tolérance.
import {candidatsPourOrphelin,chercherCandidats,preparerRechercheDeCandidats,statutSubstantiel,DISTANCE_MAXIMALE_RAPPROCHEMENT,RAYON_SAISIE_SANS_RATTACHEMENT} from './calcul.ts';
import {estDateValide,type DateCivile} from './dates.ts';
import {lireCleEcheance,type Echeance} from './echeances.ts';
import type {FaitsMoteur,Versement,StatutEcheance,RegleRecurrente,CandidatRapprochement} from './types.ts';
import type {lireDepensesPourCoutsAnnuels} from './budgets.ts';

export interface RapprochementCout {
  type:'versement'|'depense'|'statut'|'ticket';
  reference:string;
  candidats:string[];
}
type LectureDepenses=ReturnType<typeof lireDepensesPourCoutsAnnuels>;
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;

export function rapprochementsDeCouts(
  faits:FaitsMoteur,regles:ReadonlyMap<string,RegleRecurrente>,
  statuts:ReadonlyMap<string,StatutEcheance>,versements:readonly Versement[],
  lecture:LectureDepenses,echeances:ReadonlyMap<string,Echeance>,
  paiements:ReadonlyMap<string,readonly {montant:number;realise:boolean}[]>,
  finRecherche:DateCivile,
):RapprochementCout[]{
  // Toute date nominale explicitement déplacée est prise en compte dans le
  // choix des voisins, clé stable. La lecture source n'est pas modifiée.
  const deplacees=new Map([...echeances].map(([cle,e])=>{
    const d=statuts.get(cle)?.dateNominale;
    return [cle,d!==undefined&&d!==e.dateNominale?{...e,dateNominale:d,dateInitiale:e.dateNominale,jourApproximatif:false}:e] as const;
  }).filter(([,e])=>e.dateNominale>=faits.debutSuivi));
  const entrees=preparerRechercheDeCandidats(deplacees,statuts,paiements);
  // Un acompte avéré ne prouve pas que le solde ait été payé. Comparer les
  // saisies non rattachées au solde connu, avec LES MÊMES critères que K13/K14.
  // C'est une alerte informative de plus, jamais un rattachement ou une déduction.
  const soldes=new Map<string,Echeance>();
  const statutsSoldes=new Map<string,StatutEcheance>();
  for(const [cle,e] of deplacees){
    const s=statuts.get(cle);
    const montant=s?.montant!==undefined?s.montant:e.montantPrevu;
    if(montant===null||s?.complete===true||s?.nonVerse===true)continue;
    let paye=0;
    for(const p of paiements.get(cle)??[]){if(p.realise)paye+=p.montant;}
    if(paye<=0||paye>=montant)continue;
    soldes.set(cle,{...e,montantPrevu:montant-paye,precision:s?.precision??e.precision});
    statutsSoldes.set(cle,{cle,montant:montant-paye,precision:s?.precision??e.precision});
  }
  const entreesSoldes=preparerRechercheDeCandidats(soldes,statutsSoldes,new Map());
  const chercher=(saisie:Parameters<typeof chercherCandidats>[0],parametres:Parameters<typeof chercherCandidats>[2])=>{
    const candidats=[...chercherCandidats(saisie,entrees,parametres).candidats,...chercherCandidats(saisie,entreesSoldes,parametres).candidats];
    return [...new Map(candidats.map(c=>[c.cle,c])).values()].sort((a,b)=>a.ecartEnJours-b.ecartEnJours||cmp(a.cle,b.cle));
  };
  const resultat:RapprochementCout[]=[];
  const distincts=new Set(faits.elementsDistincts??[]);
  const sortir=(type:RapprochementCout['type'],reference:string,candidats:CandidatRapprochement[])=>{
    if(candidats.length>0)resultat.push({type,reference,candidats:candidats.map(c=>c.cle)});
  };
  const orphelin=(type:'versement'|'depense'|'statut'|'ticket',reference:string,cle:string)=>{
    const lue=lireCleEcheance(cle);
    if(lue===null||!regles.has(lue.regleId)||!estDateValide(lue.dateNominale)||echeances.has(cle)||(type==='statut'&&lue.dateNominale<faits.debutSuivi))return;
    const candidats=candidatsPourOrphelin(lue.dateNominale,entrees.echeancesParRegle.get(lue.regleId)??[],
      e=>entrees.estLibre(e)&&(type!=='statut'||!statuts.has(e.cle)));
    sortir(type,reference,candidats);
  };
  for(const v of versements){
    if(v.echeanceCle!==null){orphelin('versement',v.id,v.echeanceCle);continue;}
    if(v.nature===undefined||distincts.has(v.id)||v.dateReelle<faits.debutSuivi)continue;
    const candidats=chercher({date:v.dateReelle,montant:v.montant,nature:v.nature,personne:v.personne??null},{rayon:RAYON_SAISIE_SANS_RATTACHEMENT,regleAcceptee:()=>true});
    sortir('versement',v.id,candidats);
  }
  for(const s of statuts.values()){
    const lue=lireCleEcheance(s.cle);
    if(statutSubstantiel(s)&&lue!==null&&lue.dateNominale<finRecherche)orphelin('statut',s.cle,s.cle);
  }
  const comparerPart=(date:DateCivile,montant:number,categorie:string|null)=>{
    const sansCategorie=categorie===null||categorie==='';
    return chercher({date,montant,nature:'charge',personne:null},sansCategorie?
      {rayon:RAYON_SAISIE_SANS_RATTACHEMENT,montantConnuExige:true,regleAcceptee:()=>true}:
      {rayon:DISTANCE_MAXIMALE_RAPPROCHEMENT,regleAcceptee:id=>regles.get(id)?.categorie===categorie});
  };
  for(const d of lecture.depenses){
    if(d.supprimee)continue;
    const date=d.dateComptee<faits.debutSuivi&&d.compterDansLaPremierePeriode?faits.debutSuivi:d.dateComptee;
    if(date<faits.debutSuivi)continue;
    for(const p of d.parts){
      if(p.echeanceCle!==null){orphelin('depense',p.reference,p.echeanceCle);continue;}
      if(distincts.has(p.reference))continue;
      sortir('depense',p.reference,comparerPart(date,p.montant,p.categorie));
    }
    // Tant que la discordance du ticket n'est pas résolue, la SAISIE est
    // conservée ; le ticket est une seconde hypothèse, non un second paiement.
    const ticket=d.ticketId===null?undefined:lecture.tickets.get(d.ticketId);
    if(ticket===undefined||ticket.choix!==undefined||
      (ticket.date===d.date&&ticket.partsLues.reduce((n,p)=>n+p.montant,0)===d.totalParts))continue;
    const dateTicket=ticket.date<faits.debutSuivi&&d.compterDansLaPremierePeriode?faits.debutSuivi:ticket.date;
    if(dateTicket<faits.debutSuivi)continue;
    const candidatsTicket:CandidatRapprochement[]=[];
    for(const p of ticket.partsLues){
      if(p.echeanceCle!==null){orphelin('ticket',ticket.id,p.echeanceCle);continue;}
      candidatsTicket.push(...comparerPart(dateTicket,p.montant,p.categorie));
    }
    sortir('ticket',ticket.id,[...new Map(candidatsTicket.map(c=>[c.cle,c])).values()]);
  }
  return resultat.sort((a,b)=>cmp(a.type,b.type)||cmp(a.reference,b.reference));
}
