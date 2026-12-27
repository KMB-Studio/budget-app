// R-C12 : lecture du coût restant sur une fenêtre civile glissante. Aucun effet
// sur les périodes, les reports, les provisions, les bilans ni les faits.
import {ajouterJours, ajouterMois, estDateValide, lireDate, premierDuMois, type DateCivile} from './dates.ts';
import {genererEcheances, lireCleEcheance, type Echeance} from './echeances.ts';
import {ErreurMoteur, verifierCentimes} from './erreurs.ts';
import {verifierFaits} from './calcul.ts';
import {lireDepensesPourCoutsAnnuels} from './budgets.ts';
import {faitEpargneEstRealise} from './fiabilite.ts';
import {rapprochementsDeCouts,type RapprochementCout} from './rapprochements-couts.ts';
import type {Centimes,FaitsMoteur,RegleRecurrente} from './types.ts';
import type {FaitsBudgets} from './budgets-types.ts';

type Motif = 'montant-inconnu'|'date-incertaine'|'paiement-a-verifier'|'liste-incomplete'|'debut-suivi';
export interface LigneCoutAnnuel {
  cle:string;
  libelle:string;
  date:DateCivile;
  jourApproximatif:boolean;
  montantPrevu:Centimes|null;
  payeConfirme:Centimes|null;
  restant:Centimes|null;
  estime:boolean;
  motif:Motif|null;
}
export interface CoutsAnnuels {
  debut:DateCivile;
  finExclue:DateCivile;
  etat:'complet'|'estime'|'partiel'|'partiel-estime';
  /** Somme des restants chiffrables, pas forcément le total. */
  sousTotalConnu:Centimes;
  coutAnnuel:Centimes|null;
  /** Approximation mensuelle du total complet ; arrondi au centime. */
  equivalentMensuel:Centimes|null;
  /** Seulement pour une lecture partielle constituée de montants exacts non négatifs. */
  borneInferieure:Centimes|null;
  lignes:LigneCoutAnnuel[];
  /** Dates passées et non soldées avec certitude, séparées du total prévisionnel. */
  echeancesPasseesNonConfirmees:LigneCoutAnnuel[];
  rapprochements:RapprochementCout[];
  manques:{cle:string|null;motif:Motif}[];
}
interface Paiement {date:DateCivile;montant:Centimes;realise:boolean}
const estCharge=(r:RegleRecurrente)=> !r.informative && (r.nature==='charge'||r.nature==='credit');
const somme=(valeurs:readonly number[])=>{
  let total=0;
  for(const v of valeurs){verifierCentimes(v,'Coût annuel');if(v<0)throw new ErreurMoteur('Un coût restant ne peut pas être négatif.');total+=v;verifierCentimes(total,'Coût annuel');}
  return total;
};
const parCle=(a:string,b:string)=>a<b?-1:a>b?1:0;

export function calculerCoutsAnnuels(faits:FaitsMoteur,budgets:FaitsBudgets,debut:DateCivile):CoutsAnnuels {
  const lecture=lireCoutsCalendaires(faits,budgets,debut,ajouterMois(debut,12));
  const partiel=lecture.manques.length>0;
  const total=lecture.sousTotalConnu;
  // Conserver aussi l'ordre sérialisé du résultat à douze mois.
  return {debut:lecture.debut,finExclue:lecture.finExclue,etat:lecture.etat,sousTotalConnu:total,
    coutAnnuel:partiel?null:total,equivalentMensuel:partiel?null:Math.floor(total/12)+(total%12>=6?1:0),
    borneInferieure:lecture.borneInferieure,lignes:lecture.lignes,echeancesPasseesNonConfirmees:lecture.echeancesPasseesNonConfirmees,
    rapprochements:lecture.rapprochements,manques:lecture.manques};
}

/** @internal Même lecture des coûts et des preuves pour un horizon explicitement demandé.
 * Aucun équivalent mensuel annuel n'est calculé ici pour une fenêtre autre que douze mois. */
export function lireCoutsCalendaires(faits:FaitsMoteur,budgets:FaitsBudgets,debut:DateCivile,finExclue:DateCivile):Omit<CoutsAnnuels,'coutAnnuel'|'equivalentMensuel'> {
  return lireCoutsCalendairesAvecPaiements(faits,budgets,debut,finExclue).lecture;
}

/** @internal L'échéancier utilise aussi les paiements normalisés, y compris
 * hors périodes calculées. La lecture historique conserve exactement sa forme. */
export function lireCoutsCalendairesAvecPaiements(faits:FaitsMoteur,budgets:FaitsBudgets,debut:DateCivile,finExclue:DateCivile):{
  lecture:Omit<CoutsAnnuels,'coutAnnuel'|'equivalentMensuel'>;
  paiements:ReadonlyMap<string,readonly Paiement[]>;
} {
  lireDate(debut,'Début de la lecture des coûts');
  lireDate(finExclue,'Fin exclue de la lecture des coûts');
  if(finExclue<=debut)throw new ErreurMoteur('Lecture des coûts : fenêtre vide ou inversée.');

  const dans=(d:DateCivile)=>d>=debut&&d<finExclue;
  const verifie=verifierFaits(faits);
  // Un double identifiant peut porter des faits contradictoires. Ne jamais exclure
  // une facture en choisissant par hasard l'une des deux copies.
  if(verifie.anomalies.some(a=>a.code==='versement-en-double'))throw new ErreurMoteur('Coût annuel : versement en double à vérifier.');
  const regles=new Map(faits.regles.filter(estCharge).map(r=>[r.id,r]));
  const occurrences=new Map<string,Echeance>();
  const paiements=new Map<string,Paiement[]>();
  const aVerifier=new Set<string>();
  const ids=new Set(verifie.versements.map(v=>v.id));
  const regleDe=(cle:string)=>{const lue=lireCleEcheance(cle);return lue===null?undefined:regles.get(lue.regleId);};
  const ajouter=(cle:string,p:Paiement)=>{
    const liste=paiements.get(cle)??[];liste.push(p);paiements.set(cle,liste);
  };
  for(const v of verifie.versements){
    if(v.echeanceCle===null)continue;
    const r=regleDe(v.echeanceCle);
    if(r===undefined)continue;
    if(v.nature!==undefined&&v.nature!==r.nature){aVerifier.add(v.echeanceCle);continue;}
    ajouter(v.echeanceCle,{date:v.dateReelle,montant:v.montant,realise:faitEpargneEstRealise(v.dateReelle,v.montant,v.paiementAnticipe,debut,{nature:r.nature,sens:'sortie'})});
  }
  // Les parts issues de dépenses passent par la même lecture que le budget.
  // Une confirmation porte sur le total d'origine, non sur une part isolée.
  const lecture=lireDepensesPourCoutsAnnuels(budgets);
  const {depenses,tickets}=lecture;
  const brutes=new Map((budgets.depenses??[]).map(d=>[d.id,d]));
  for(const d of depenses){
    if(d.supprimee)continue;
    const brute=brutes.get(d.id)!;
    const ticket=d.ticketId===null?undefined:tickets.get(d.ticketId);
    const totalBrut=somme(brute.parts.map(p=>p.montant));
    const cles=new Set([...brute.parts,...(ticket?.parts??[]),...d.parts].flatMap(p=>p.echeanceCle==null?[]:[p.echeanceCle]));
    const ticketDiffere=ticket!==undefined&&(ticket.date!==brute.date||somme(ticket.parts.map(p=>p.montant))!==totalBrut);
    // Sans choix, ou si un bon n'est pas ventilé par échéance, on ne peut pas
    // certifier ce qui reste à payer. Une correction d'un ticket marqué exige
    // une preuve de paiement compatible avec les faits normalisés.
    const ventilationChangee=d.parts.length!==brute.parts.length||d.parts.some(p=>!brute.parts.some((b,i)=>{
      const reference=b.id??(brute.parts.length===1?brute.id:`${brute.id}#${i+1}`);
      return reference===p.reference&&b.montant===p.montant&&(b.echeanceCle??null)===p.echeanceCle;
    }));
    const marqueurARevoir=brute.paiementAnticipe!==undefined&&ticket!==undefined&&
      (ticketDiffere&&ticket.choix==='prendre-le-ticket'||ventilationChangee);
    if((ticketDiffere&&ticket?.choix===undefined)||d.totalBons>0||
      (d.totalDeclare!==null&&d.totalDeclare!==d.totalParts+d.totalBons)||marqueurARevoir){
      for(const cle of cles)if(regleDe(cle)!==undefined)aVerifier.add(cle);
    }
    for(const p of d.parts){
      if(p.echeanceCle===null)continue;
      const r=regleDe(p.echeanceCle);
      if(r===undefined)continue;
      const id=`depense:${p.reference}`;
      if(ids.has(id))throw new ErreurMoteur('Coût annuel : part de dépense déjà comptée comme versement.');
      ids.add(id);
      ajouter(p.echeanceCle,{date:d.dateComptee,montant:p.montant,realise:faitEpargneEstRealise(d.dateComptee,totalBrut,brute.paiementAnticipe,debut,{nature:r.nature,sens:'sortie'})});
    }
  }
  // Inclure les mois aux frontières pour ne pas déguiser un jour inconnu en
  // jour certain ; compléter par les clés déplacées et paiements explicites.
  const debutRecherche=faits.debutSuivi;
  // La recherche de voisins doit également connaître les occurrences hors
  // fenêtre (366 jours, seuil K12/K14). Elles ne seront pas totalisées.
  const finRecherche=ajouterJours(ajouterMois(premierDuMois(finExclue),1),366);
  for(const r of regles.values())for(const e of genererEcheances(r,debutRecherche,finRecherche))occurrences.set(e.cle,e);
  const clesExplicites=new Set([...verifie.statuts.keys(),...paiements.keys(),...aVerifier]);
  for(const cle of clesExplicites){
    if(occurrences.has(cle))continue;
    const lue=lireCleEcheance(cle),r=regleDe(cle);
    if(lue===null||r===undefined||!estDateValide(lue.dateNominale)||lue.dateNominale<faits.debutSuivi)continue;
    const e=genererEcheances(r,lue.dateNominale,ajouterJours(lue.dateNominale,1)).find(x=>x.cle===cle);
    if(e!==undefined)occurrences.set(cle,e);
    else if(paiements.get(cle)?.some(p=>!p.realise&&dans(p.date)))aVerifier.add(cle);
  }
  const verificationPaiements=new Set(aVerifier);
  const rapprochementsTous=rapprochementsDeCouts(faits,regles,verifie.statuts,verifie.versements,lecture,occurrences,paiements,finRecherche);
  for(const rapprochement of rapprochementsTous)for(const cle of rapprochement.candidats)aVerifier.add(cle);
  const lignes:LigneCoutAnnuel[]=[];
  const echeancesPasseesNonConfirmees:LigneCoutAnnuel[]=[];
  const manques:CoutsAnnuels['manques']=[];
  const declaration=verifie.completude.charges;
  const etatInitial=typeof declaration==='string'?declaration:(()=>{
    const app=declaration.filter(d=>d.depuis<=debut);
    const derniere=app.map(d=>d.depuis).sort().at(-1);
    return derniere!==undefined&&app.filter(d=>d.depuis===derniere).every(d=>d.etat==='complete')?'complete':'a-completer';
  })();
  if(etatInitial!=='complete'||(typeof declaration!=='string'&&declaration.some(d=>d.depuis>debut&&d.depuis<finExclue&&d.etat!=='complete')))manques.push({cle:null,motif:'liste-incomplete'});
  if(debut<faits.debutSuivi)manques.push({cle:null,motif:'debut-suivi'});
  for(const e of occurrences.values()){
    const s=verifie.statuts.get(e.cle);
    const date=s?.dateNominale??e.dateNominale;
    const approx=e.jourApproximatif&&(s?.dateNominale===undefined||s.dateNominale===e.dateNominale);
    const finMois=ajouterMois(premierDuMois(date),1);
    const moisChevauche=approx&&premierDuMois(date)<finExclue&&finMois>debut&&(premierDuMois(date)<debut||finMois>finExclue);
    const ps=paiements.get(e.cle)??[];
    const futurDans=ps.some(p=>!p.realise&&dans(p.date));
    const futurHors=ps.some(p=>!p.realise&&p.date>=finExclue);
    const passee=date<debut&&(!approx||finMois<=debut);
    const dansPrevision=dans(date)||moisChevauche||futurDans;
    if(date<faits.debutSuivi||(!dansPrevision&&!passee))continue;
    const montantPrevu=s?.montant!==undefined?s.montant:e.montantPrevu;
    if(montantPrevu!==null)somme([montantPrevu]);
    const payeConfirme=somme(ps.filter(p=>p.realise).map(p=>p.montant));
    const restantDeclare=somme(ps.filter(p=>!p.realise).map(p=>p.montant));
    const estime=(s?.precision??e.precision)==='approximatif';
    let restant:Centimes|null;
    let motif:Motif|null=null;
    if(aVerifier.has(e.cle)){restant=null;motif='paiement-a-verifier';}
    else if(s?.nonVerse===true&&ps.length===0)restant=0;
    else if(s?.complete===true&&payeConfirme>0)restant=restantDeclare;
    else if(montantPrevu===null){restant=null;motif='montant-inconnu';}
    else restant=Math.max(0,montantPrevu-payeConfirme,restantDeclare);
    const estEstime=estime&&!(s?.complete===true&&payeConfirme>0)&&!(s?.nonVerse===true&&ps.length===0);
    const ligne={cle:e.cle,libelle:e.libelle,date,jourApproximatif:approx,montantPrevu,payeConfirme:verificationPaiements.has(e.cle)?null:payeConfirme,restant,estime:estEstime,motif};
    if(passee&&(restant!==0||estEstime))echeancesPasseesNonConfirmees.push(ligne);
    if(!dansPrevision)continue;
    if(restant!==0&&(moisChevauche||(!dans(date)&&futurDans)||futurHors)){
      restant=null;motif='date-incertaine';
    }
    if(!dans(date)&&restant===0)continue;
    lignes.push({...ligne,restant,motif});
    if(motif!==null)manques.push({cle:e.cle,motif});
  }
  for(const cle of aVerifier)if(!occurrences.has(cle))manques.push({cle,motif:'paiement-a-verifier'});
  lignes.sort((a,b)=>parCle(a.date,b.date)||parCle(a.cle,b.cle));
  echeancesPasseesNonConfirmees.sort((a,b)=>parCle(a.date,b.date)||parCle(a.cle,b.cle));
  const visibles=new Set([...lignes,...echeancesPasseesNonConfirmees].map(l=>l.cle));
  const rapprochements=rapprochementsTous.filter(r=>r.candidats.some(c=>visibles.has(c)));
  manques.sort((a,b)=>parCle(a.cle??'',b.cle??'')||parCle(a.motif,b.motif));
  const sousTotalConnu=somme(lignes.map(l=>l.restant??0));
  const estime=lignes.some(l=>l.estime);
  const partiel=manques.length>0;
  return {lecture:{debut,finExclue,etat:partiel?(estime?'partiel-estime':'partiel'):(estime?'estime':'complet'),sousTotalConnu,
    borneInferieure:partiel&&!estime?sousTotalConnu:null,lignes,echeancesPasseesNonConfirmees,rapprochements,manques},paiements};
}
