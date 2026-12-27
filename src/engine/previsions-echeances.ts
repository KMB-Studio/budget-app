// R21(a) : lecture informative, sans créer de fait ni modifier les bilans.
// Les sections utilisent la date civile effective, non le rang comptable.
import {ajouterMois,lireDate,premierDuMois,type DateCivile} from './dates.ts';
import {lireCleEcheance} from './echeances.ts';
import {verifierCentimes} from './erreurs.ts';
import {verifierFaits} from './calcul.ts';
import {calculerBilansAvecBudgets} from './budgets.ts';
import {lireCoutsCalendairesAvecPaiements,type LigneCoutAnnuel} from './couts-annuels.ts';
import {preparerPaiementsEcheancier} from './fiabilite.ts';
import type {CategorieFaits,Centimes,FaitsMoteur,Incoherence,Ligne,ManqueLigne,NatureRegle,OptionsCalcul,Periode,Rattachement,RegleRecurrente} from './types.ts';
import type {BilanPeriodeBudgets,FaitsBudgets} from './budgets-types.ts';

export type EtatEcheancier='attendu'|'partiel'|'saisi-prevu'|'a-confirmer'|'a-verifier'|'inconnu'|'zero-connu'|'non-verse';
export type MotifEcheancier='montant-inconnu'|'date-incertaine'|'paiement-a-verifier'|'calendrier-incomplet';
export interface LigneEcheancier {
  cle:string;
  libelle:string;
  nature:NatureRegle;
  personne:string|null;
  date:DateCivile;
  jourApproximatif:boolean;
  periodeComptable:DateCivile|null;
  rattachement:Rattachement|null;
  /** Null si le bilan n'a pas établi le lien (notamment hors période calculée). */
  provisionBudgetId:string|null;
  provisionEtat:'aucune-declaree'|'non-provisionnee'|'declaree-a-verifier'|'rattachee';
  montantPrevu:Centimes|null;
  montantConfirme:Centimes|null;
  montantRestant:Centimes|null;
  /** Null lorsque la décomposition n'est pas démontrée ; non assimilé à zéro. */
  montantSaisiNonRealise:Centimes|null;
  datesSaisies:DateCivile[]|null;
  estime:boolean;
  etat:EtatEcheancier;
  motif:MotifEcheancier|null;
}
export interface SectionEcheancier {
  periode:Pick<Periode,'debut'|'fin'|'type'|'previsionnelle'|'finPrevue'>;
  incomplet:boolean;
  categoriesACompleter:CategorieFaits[];
  incoherences:Incoherence[];
  manques:ManqueLigne[];
  lignes:LigneEcheancier[];
}
export interface ListeEcheancesAVenir {
  dateCalcul:DateCivile;
  finLongTermeExclue:DateCivile;
  etat:'prevision-non-confirmee'|'insuffisant';
  courante:SectionEcheancier|null;
  suivante:SectionEcheancier|null;
  longTerme:LigneEcheancier[];
  passeesNonConfirmees:LigneEcheancier[];
  datesAVerifier:LigneEcheancier[];
  chargesAnnuellesIncompletes:boolean;
}
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const somme=(ns:readonly Centimes[])=>{
  let total=0;for(const n of ns){verifierCentimes(n,'Paiement de l’échéancier');total+=n;verifierCentimes(total,'Paiements de l’échéancier');}
  return total;
};
const estCharge=(n:NatureRegle)=>n==='charge'||n==='credit';
function rythmeLong(regle:RegleRecurrente,cle:string):boolean {
  const date=lireCleEcheance(cle)?.dateNominale;
  const f=date===undefined?undefined:regle.versions.filter(v=>v.dateEffet<=date).at(-1)?.frequence;
  return f!==undefined&&(f.type==='annuelle'||f.type==='trimestrielle'||f.type==='personnalisee'&&f.unite==='mois'&&(f.chaque===3||f.chaque===12));
}
type Emplacement='courante'|'suivante'|'longTerme'|'passeesNonConfirmees'|'datesAVerifier';
type Fenetre={debut:DateCivile;fin:DateCivile;emplacement:Emplacement};
const chevauche=(a:DateCivile,b:DateCivile,d:DateCivile,f:DateCivile)=>a<f&&d<b;
function section(p:BilanPeriodeBudgets):SectionEcheancier {
  const {debut,fin,type,previsionnelle,finPrevue}=p.periode;
  return {periode:{debut,fin,type,previsionnelle,finPrevue},incomplet:p.calculPartiel||p.aVerifier,
    categoriesACompleter:[...p.categoriesACompleter],incoherences:p.incoherences.map(k=>({...k,donnees:{...k.donnees}})),manques:p.manques.map(m=>({...m})),lignes:[]};
}

/** L'appelant choisit explicitement son horizon de bilans et les prévisions
 * paie à paie. Les dates civiles annuelles/trimestrielles sont lues en plus,
 * sans prolonger ni confirmer les périodes. */
export function calculerListeEcheancesAVenir(faits:FaitsMoteur,budgets:FaitsBudgets,options:OptionsCalcul & {aujourdhui:DateCivile}):ListeEcheancesAVenir {
  const dateCalcul=options.aujourdhui;
  lireDate(dateCalcul,'Date de l’échéancier');
  const finLongTermeExclue=ajouterMois(dateCalcul,12);
  const bilan=calculerBilansAvecBudgets(faits,budgets,options);
  const index=bilan.periodes.findIndex(p=>!p.periode.previsionnelle&&p.periode.debut<=dateCalcul&&dateCalcul<p.periode.fin&&
    (p.periode.suiviCommenceLe===null||p.periode.suiviCommenceLe<=dateCalcul));
  const courant=index<0?undefined:bilan.periodes[index];
  const candidatSuivant=index<0?undefined:bilan.periodes[index+1];
  const suivant=candidatSuivant!==undefined&&courant?.periode.fin===candidatSuivant.periode.debut?candidatSuivant:undefined;
  const courante=courant===undefined?null:section(courant),suivante=suivant===undefined?null:section(suivant);
  let finLecture=finLongTermeExclue;
  for(const p of [courant,suivant])if(p!==undefined&&p.periode.fin>finLecture)finLecture=p.periode.fin;
  const {lecture,paiements:paiementsCharges}=lireCoutsCalendairesAvecPaiements(faits,budgets,dateCalcul,finLecture);
  const regles=new Map(faits.regles.map(r=>[r.id,r]));
  const statuts=verifierFaits(faits).statuts;
  const paiements=preparerPaiementsEcheancier(faits,budgets,dateCalcul);
  const lignesComptables=new Map<string,{ligne:Ligne;periode:BilanPeriodeBudgets}>();
  for(const p of bilan.periodes)for(const l of p.lignes)if(l.origine==='echeance'&&!l.informative&&l.dateNominale!==null)lignesComptables.set(l.id,{ligne:l,periode:p});
  // Les coûts passés et leur éventuelle copie conflictuelle dans la fenêtre
  // future sont un seul fait : priorité à la date nominale passée.
  const couts=new Map<string,LigneCoutAnnuel>();
  for(const c of [...lecture.lignes,...lecture.echeancesPasseesNonConfirmees])couts.set(c.cle,c);
  const cles=new Set([...lignesComptables.keys(),...couts.keys()]);
  const doute=new Set([...bilan.rapprochements,...bilan.rapprochementsDepenses,...bilan.rapprochementsDeplacements].flatMap(r=>r.candidats.map(c=>c.cle)));
  const fenetres:Fenetre[]=[];
  if(courant!==undefined)fenetres.push({debut:dateCalcul,fin:courant.periode.fin,emplacement:'courante'});
  if(suivant!==undefined)fenetres.push({debut:suivant.periode.debut,fin:suivant.periode.fin,emplacement:'suivante'});
  const datesAVerifier:LigneEcheancier[]=[],passeesNonConfirmees:LigneEcheancier[]=[],longTerme:LigneEcheancier[]=[];
  const liensParCle=new Map<string,NonNullable<FaitsBudgets['liensProvisions']>>();
  for(const lien of budgets.liensProvisions??[]){const lg=liensParCle.get(lien.echeanceCle)??[];lg.push(lien);liensParCle.set(lien.echeanceCle,lg);}
  const groupes:Record<Emplacement,LigneEcheancier[]>={courante:courante?.lignes??[],suivante:suivante?.lignes??[],longTerme,passeesNonConfirmees,datesAVerifier};
  for(const cle of cles){
    const c=couts.get(cle),lc=lignesComptables.get(cle),l=lc?.ligne;
    const id=l?.regleId??lireCleEcheance(cle)?.regleId;
    const regle=id==null?undefined:regles.get(id);
    if(regle===undefined||regle.informative)continue;
    const date=c?.date??l?.dateNominale;
    if(date==null||date<faits.debutSuivi)continue;
    const approx=c?.jourApproximatif??l?.jourApproximatif??false;
    const longue=estCharge(regle.nature)&&rythmeLong(regle,cle);
    const moisDebut=premierDuMois(date),moisFin=ajouterMois(moisDebut,1);
    let emplacement:Emplacement|undefined;
    if(!approx){
      if(date<dateCalcul)emplacement='passeesNonConfirmees';
      else emplacement=fenetres.find(f=>f.debut<=date&&date<f.fin)?.emplacement;
      if(emplacement===undefined&&longue&&date>=dateCalcul&&date<finLongTermeExclue)emplacement='longTerme';
    }else if(moisFin<=dateCalcul)emplacement='passeesNonConfirmees';
    else {
      const touche=fenetres.filter(f=>chevauche(moisDebut,moisFin,f.debut,f.fin));
      const entier=touche.find(f=>f.debut<=moisDebut&&moisFin<=f.fin);
      if(entier!==undefined)emplacement=entier.emplacement;
      else if(touche.length>0)emplacement='datesAVerifier';
      else if(longue&&chevauche(moisDebut,moisFin,dateCalcul,finLongTermeExclue))emplacement=moisDebut>=dateCalcul&&moisFin<=finLongTermeExclue?'longTerme':'datesAVerifier';
    }
    if(emplacement===undefined)continue;
    // Pour les charges, lire exclusivement les preuves normalisées R-C12
    // (tickets, parties, bons). Ne pas réinterpréter un paiement hors bilan.
    // Une ligne passée absente de la liste des dettes R-C12 est soldée ou zéro
    // connu ; la lecture n'est pas remplacée par une ancienne saisie brute.
    if(estCharge(regle.nature)&&c===undefined&&emplacement==='passeesNonConfirmees')continue;
    const preuves=estCharge(regle.nature)
      ? c===undefined||c.payeConfirme===null?null:(paiementsCharges.get(cle)??[]).map(p=>({...p,etat:p.realise?'realise' as const:p.date>dateCalcul?'prevu' as const:'a-confirmer' as const}))
      : l===undefined?null:paiements(l);
    const nonRealises=preuves===null?null:preuves.filter(p=>p.etat!=='realise');
    const confirme=preuves===null?null:somme(preuves.filter(p=>p.etat==='realise').map(p=>p.montant));
    const montantSaisiNonRealise=nonRealises===null?null:somme(nonRealises.map(p=>p.montant));
    const montantConfirme=c===undefined?confirme:c.payeConfirme;
    const montantPrevu=c===undefined?l?.montantPrevu??null:c.montantPrevu;
    const nonVerse=l?.etat==='non-verse'||(l===undefined&&statuts.get(cle)?.nonVerse===true&&c?.restant===0&&preuves?.length===0);
    const completeConfirmee=confirme!==null&&confirme>0&&statuts.get(cle)?.complete===true;
    let estime=c===undefined?l?.precisionPrevue==='approximatif'&&!completeConfirmee&&!nonVerse:c.estime;
    let restant:Centimes|null;
    let motif:MotifEcheancier|null=null;
    if(c!==undefined){
      restant=c.restant;
      if(c.motif==='paiement-a-verifier'||c.motif==='date-incertaine'||c.motif==='montant-inconnu')motif=c.motif;
    }else if(nonVerse)restant=0;
    else if(confirme===null||montantSaisiNonRealise===null){restant=null;motif='paiement-a-verifier';}
    else if(completeConfirmee){restant=montantSaisiNonRealise;estime=false;}
    else if(montantPrevu===null){restant=null;motif='montant-inconnu';}
    else restant=Math.max(0,montantPrevu-confirme,montantSaisiNonRealise);
    // K12–K15 du bilan, et K18 dans la période comptable ET civile si connue.
    const k18=estCharge(regle.nature)&&bilan.chargesSansCategorie.some(x=>x.regleId===regle.id&&
      (lc!==undefined&&x.periodes.includes(lc.periode.periode.debut)||bilan.periodes.some(p=>p.periode.debut<=date&&date<p.periode.fin&&x.periodes.includes(p.periode.debut))));
    if(doute.has(cle)||k18){restant=null;motif='paiement-a-verifier';}
    else if(l===undefined&&(emplacement==='courante'||emplacement==='suivante')){restant=null;motif='calendrier-incomplet';}
    // Le seul zéro retiré des prochaines échéances est un règlement démontré.
    // Les zéros sans paiement sont visibles comme tels, sauf dans les retards.
    if(restant===0&&!estime&&(emplacement==='passeesNonConfirmees'||!nonVerse&&(montantConfirme??0)>0))continue;
    if(emplacement==='datesAVerifier'){restant=null;motif=motif==='paiement-a-verifier'?motif:'date-incertaine';}
    if(restant===null&&motif===null)motif='montant-inconnu';
    const etat:EtatEcheancier=motif==='paiement-a-verifier'||motif==='date-incertaine'||motif==='calendrier-incomplet'?'a-verifier':
      restant===null?'inconnu':nonVerse?'non-verse':
      nonRealises?.some(p=>p.etat!=='prevu')===true?'a-confirmer':
      (montantSaisiNonRealise??0)>0?'saisi-prevu':restant===0&&!estime?'zero-connu':(montantConfirme??0)>0?'partiel':'attendu';
    const liens=liensParCle.get(cle)??[];
    const provisionEtat:LigneEcheancier['provisionEtat']=l?.provisionBudgetId!==undefined?'rattachee':
      liens.length===0?'aucune-declaree':liens.length===1&&liens[0]!.mode==='non-provisionnee'?'non-provisionnee':'declaree-a-verifier';
    groupes[emplacement].push({cle,libelle:c?.libelle??l?.libelle??regle.libelle,nature:regle.nature,personne:regle.personne??null,date,jourApproximatif:approx,
      periodeComptable:lc?.periode.periode.debut??null,rattachement:l?.rattachement??statuts.get(cle)?.rattachement??null,provisionBudgetId:l?.provisionBudgetId??null,provisionEtat,
      montantPrevu,montantConfirme,montantRestant:restant,montantSaisiNonRealise,datesSaisies:preuves===null?null:preuves.map(p=>p.date).sort(cmp),estime,etat,motif});
  }
  for(const a of Object.values(groupes))a.sort((x,y)=>cmp(x.date,y.date)||cmp(x.cle,y.cle));
  const douteLigne=(l:LigneEcheancier)=>l.montantRestant===null;
  for(const s of [courante,suivante])if(s!==null&&(s.lignes.some(douteLigne)||datesAVerifier.some(l=>chevauche(
    premierDuMois(l.date),ajouterMois(premierDuMois(l.date),1),s.periode.debut,s.periode.fin))))s.incomplet=true;
  const chargesAnnuellesIncompletes=lecture.manques.length>0;
  const incomplet=courante===null||suivante===null||courante.incomplet||suivante.incomplet||chargesAnnuellesIncompletes||datesAVerifier.length>0||
    Object.values(groupes).some(ls=>ls.some(douteLigne));
  return {dateCalcul,finLongTermeExclue,etat:incomplet?'insuffisant':'prevision-non-confirmee',courante,suivante,longTerme,passeesNonConfirmees,datesAVerifier,chargesAnnuellesIncompletes};
}
