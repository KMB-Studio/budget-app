// E1 : les mouvements physiques et les réservations budgétaires sont des
// lectures distinctes. Seule une intention explicite, sur un fait réel, peut
// neutraliser la part déjà réservée. S-213 reste un lien informatif séparé.
import {calculerBilansAvecEpargne,calculerBilansAvecEpargneVentilee,observerReservesAvantVirements,type ResultatAvecEpargne} from './epargne-integration.ts';
import type {AttributionsRemboursement,DemandeCouvertureEpargne,Deplacement,FaitsBudgets,OrigineSomme,RapportAttribution} from './budgets-types.ts';
import type {ConfirmationPaiementMixte,ConfirmationPaiementOrdinaire,FaitsEpargne,MouvementEpargne,RemboursementADestinationInconnue} from './epargne-types.ts';
import type {FaitsReport,OptionsReport} from './report-types.ts';
import type {OptionsFiabilite} from './fiabilite-types.ts';
import type {Centimes,FaitsMoteur,OptionsCalcul} from './types.ts';
import {verifierCentimes} from './erreurs.ts';
import {ajouterJours,lireDate} from './dates.ts';
import {genererEcheances,lireCleEcheance} from './echeances.ts';
import {estMensuelleContinue} from './provisions.ts';
import {confirmationCorrespond,lireConfirmationsPaiementMixte} from './epargne-paiements-mixtes.ts';
import {confirmationOrdinaireCorrespond,lireConfirmationsPaiementOrdinaire} from './epargne-paiements-ordinaires.ts';
import {lireDestinationsRemboursement} from './epargne-destinations-remboursement.ts';
import {lireAttributionsRemboursement} from './epargne-attributions-remboursement.ts';
import type {EtatReserveProvision} from './budgets.ts';

/** Un choix explicite sur un mouvement existant, distinct du lien S-213.
 * Ce choix concerne le mouvement lui-même, pas une affectation tardive. */
export interface LienLocalisationProvision {
  mouvementId:string;
  budgetId:string;
  sens:'localiser'|'retirer';
  /** Date d'effet explicite du choix, contemporaine du mouvement pour E1. */
  dateEffet:string;
}
/** Trace explicite conservée AU GESTE d'annulation : même identifiant de lien,
 * même échéance, ancien budget et date effective d'archivage. Ne recrée aucun
 * lien actif et ne constitue pas un flux. Seulement le cas sans paiement ni
 * affectation passée à reconstituer ; les cycles plus complexes restent gardés. */
export interface AnnulationProvisionLocalisee {
  budgetId:string;
  lienId:string;
  echeanceCle:string;
  dateEffet:string;
}
export interface VentilationLocalisation extends LienLocalisationProvision {
  date:string;
  compteId:string;
  montant:Centimes;
  etat:'ventile'|'non-realise';
  /** Part de réserve déplacée physiquement (sens donné par le lien). */
  localise:Centimes;
  /** Null si le fait n'est pas encore réalisé : pas de ventilation attestée. */
  ordinaire:Centimes|null;
  /** Origines prouvées au jour du mouvement, pas une nouvelle attribution de budget. */
  origines:OrigineSomme[];
}
interface PartLocalisee {budgetId:string;compteId:string;montant:Centimes;origines:OrigineSomme[]}
/** 2C-4 : une facture payée DIRECTEMENT depuis un livret (fait explicite `paiementsDepuisEpargne`). Présent seulement s'il y a au moins un fait.
 * La part `localise` est prise sur la réserve de CETTE provision localisée sur CE livret ; elle ne dépasse jamais cette réserve (sinon : à vérifier).
 * Le paiement ne crée ni apport, ni revenu, ni seconde consommation : la consommation du budget est celle du versement, comptée une seule fois. */
export interface PaiementLocalise {
  mouvementId:string;
  versementId:string;
  /** Provision de l'échéance payée ; null si la facture n'est pas provisionnée (charge ordinaire). */
  budgetId:string|null;
  compteId:string|null;
  date:string;
  montant:Centimes;
  etat:'ventile'|'non-realise';
  /** Part de la réserve localisée sur ce livret consommée par ce paiement. */
  localise:Centimes;
  /** Null si le paiement n'est pas réalisé : aucune sortie physique attestée. */
  ordinaire:Centimes|null;
}
export type ResultatLocalisationsProvisions =
  | {etat:'calcule';resultat:ResultatAvecEpargne;ventilations:VentilationLocalisation[];localisations:PartLocalisee[];paiementsDirects?:PaiementLocalise[];remboursementsADestinationInconnue?:RemboursementADestinationInconnue[]}
  | {etat:'a-verifier';resultat:null;motif:string;mouvementId?:string};
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const somme=(ns:readonly Centimes[])=>{const s=ns.reduce((a,b)=>{const n=a+b;verifierCentimes(n,'Localisation de provision');return n;},0);return s;};
const doute=(motif:string,mouvementId?:string):ResultatLocalisationsProvisions=>({etat:'a-verifier',resultat:null,motif,...(mouvementId===undefined?{}:{mouvementId})});
const cle=(budgetId:string,compteId:string)=>JSON.stringify([budgetId,compteId]);
const idValide=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
function groupes<T>(items:readonly T[],cle:(item:T)=>string):Map<string,T[]>{const r=new Map<string,T[]>();for(const x of items){const k=cle(x),g=r.get(k);if(g)g.push(x);else r.set(k,[x]);}return r;}
/** Les parties de même origine sont fongibles dans ce registre, jamais dans
 * une autre période. Convention R4.14 : ordre chronologique des origines sûres. */
function parOrigine(origines:readonly OrigineSomme[]):Map<string,Centimes>{
  const r=new Map<string,Centimes>();for(const m of origines)r.set(m.periodeDebut,somme([r.get(m.periodeDebut)??0,m.montant]));return r;
}
function morceaux(m:Map<string,Centimes>):OrigineSomme[]{return [...m].filter(([,n])=>n>0).sort((a,b)=>cmp(a[0],b[0])).map(([periodeDebut,montant])=>({periodeDebut,montant,statut:'sur'}));}
function soustraire(a:readonly OrigineSomme[],b:readonly OrigineSomme[]):OrigineSomme[]|null{
  const r=parOrigine(a);for(const [date,n] of parOrigine(b)){const m=(r.get(date)??0)-n;if(m<0)return null;r.set(date,m);}return morceaux(r);
}
function prendre(a:readonly OrigineSomme[],montant:Centimes):OrigineSomme[]|null{
  const r:OrigineSomme[]=[];let reste=montant;for(const m of morceaux(parOrigine(a))){const n=Math.min(reste,m.montant);if(n>0)r.push({...m,montant:n});reste-=n;}
  return reste===0?r:null;
}

/** V1.91 : une confirmation de paiement mixte doit désigner un fait de paiement connu du moteur (jamais ignorée en silence). */
function confirmationsOrphelines(confirmations:readonly {paiementId:string}[],mouvements:readonly MouvementEpargne[]):boolean{
  const faitsDePaiement=new Set(mouvements.flatMap(m=>m.type==='paiement'?m.entreeIds:[]));
  return confirmations.some(c=>c===null||typeof c.paiementId!=='string'||!faitsDePaiement.has(c.paiementId));
}
/** V1.91 : les confirmations quand AUCUNE localisation réelle n'existe (aucun lien, ou aucun mouvement lié réalisé). Rien d'observable : à vérifier, jamais ignorée.
 * Décision V1.92 : une confirmation d'un paiement RÉEL (réalisé, daté au plus tard aujourd'hui) ne peut plus s'appliquer, faute de réserve localisée : à vérifier aussi.
 * Une confirmation d'un paiement futur, anticipé non confirmé ou annulé reste sans effet, comme avant. */
function refusConfirmations(confirmations:readonly ConfirmationPaiementMixte[],lecture:{resultat:ResultatAvecEpargne;mouvements:readonly MouvementEpargne[]},
  aujourdhui:string|undefined,ordinaires:readonly ConfirmationPaiementOrdinaire[]=[]):{motif:string;mouvementId?:string}|null{
  if(lecture.resultat.situationEpargne===null||aujourdhui===undefined)return {motif:'stock-non-observable'};
  if(confirmationsOrphelines(confirmations,lecture.mouvements))return {motif:'paiement-mixte-a-verifier'};
  // V1.93 : même règle pour la confirmation « intégralement ordinaire » (fait distinct, jamais convertie en confirmation mixte).
  if(confirmationsOrphelines(ordinaires,lecture.mouvements))return {motif:'paiement-ordinaire-a-verifier'};
  const reelDe=(liste:readonly {paiementId:string}[])=>lecture.mouvements.find((m):m is Extract<MouvementEpargne,{type:'paiement'}>=>m.type==='paiement'&&m.realise&&m.date<=aujourdhui&&liste.some(c=>m.entreeIds.includes(c.paiementId)));
  const reel=reelDe(confirmations);
  if(reel!==undefined)return {motif:'paiement-mixte-confirmation-invalide',mouvementId:reel.id};
  const reelOrdinaire=reelDe(ordinaires);
  return reelOrdinaire===undefined?null:{motif:'paiement-ordinaire-confirmation-invalide',mouvementId:reelOrdinaire.id};
}

interface Demande {lien:LienLocalisationProvision;d:Deplacement;compteId:string;reel:boolean}

/** V1.93 (décision 3) : les factures dont les remboursements sont admis après un paiement confirmé (mixte ou intégralement ordinaire), et ces remboursements. */
interface RemboursementsAdmis {
  echeances:ReadonlySet<string>;
  /** Les remboursements du MÊME mois que le paiement (décision 3 de V1.93) : retirés du monde observé pour juger la réserve au jour du paiement. */
  ids:ReadonlySet<string>;
  /** V1.95 (A) : les remboursements reçus une AUTRE période : règle historique déjà validée (reste libre de la période de réception), aucune réserve ni couverture touchée. */
  autres:ReadonlySet<string>;
}
/**
 * V1.93 (décision 3) : un remboursement d'une facture payée avec une confirmation est admis SEULEMENT dans le cas validé : même période réelle que le paiement,
 * reçu à la date du paiement ou après et au plus tard aujourd'hui, jamais lié à une dépense ni anticipé, plus petit que ce que la facture a reçu en paiements (cumul compris),
 * rendu au budget de la provision par le calcul historique (aucun signal de ventilation), sans aucun autre fait de cette provision (paiement, localisation) après lui.
 * Tout le reste (autre mois, avant le paiement, futur, supérieur aux paiements, paiement ultérieur, doute) garde le refus d'avant : jamais deviné.
 * Aucun lieu physique n'est supposé : le remboursement n'a pas de compte, il ne bouge ni stock, ni flux.
 */
function remboursementsAdmis(a:{faits:FaitsMoteur;faitsBudgets:FaitsBudgets;lecture:{resultat:ResultatAvecEpargne;mouvements:readonly MouvementEpargne[]};
  paiements:ReadonlyMap<string,PaiementLocalise>;confirmes:readonly {paiementId:string}[];demandes:readonly Demande[];aujourdhui:string|undefined}):RemboursementsAdmis|null{
  const {faits,faitsBudgets,lecture,paiements,aujourdhui}=a;
  if(aujourdhui===undefined)return null;
  const remboursements=(faitsBudgets.remboursements??[]).filter(r=>r.supprime!==true);
  if(remboursements.length===0||a.confirmes.length===0)return null;
  const periodeDe=(date:string)=>lecture.resultat.periodes.find(p=>p.periode.debut<=date&&date<p.periode.fin)?.periode;
  const reels=lecture.mouvements.filter((m):m is Extract<MouvementEpargne,{type:'paiement'}>=>m.type==='paiement'&&m.realise&&m.date<=aujourdhui);
  const echeances=new Set<string>(),ids=new Set<string>(),hors=new Set<string>();
  for(const cle of new Set(reels.flatMap(m=>m.echeanceCle!==null&&a.confirmes.some(c=>m.entreeIds.includes(c.paiementId))?[m.echeanceCle]:[]))){
    const rs=remboursements.filter(r=>r.echeanceCle===cle);
    if(rs.length===0)continue;
    const budgets=new Set(reels.filter(m=>m.echeanceCle===cle).map(m=>paiements.get(m.id)?.budgetId??null));
    const budgetId=budgets.size===1?[...budgets][0]!:null;
    if(budgetId===null)continue;
    const ligne=lecture.resultat.periodes.flatMap(p=>p.lignes).find(l=>l.id===cle);
    const versements=(faits.versements??[]).filter(v=>v.echeanceCle===cle);
    const echeancesDuBudget=new Set((faitsBudgets.liensProvisions??[]).flatMap(l=>l.mode==='provisionnee'&&l.budgetId===budgetId?[l.echeanceCle]:[]));
    const periodeDuPaiement=versements.length===0?undefined:periodeDe(versements[0]!.dateReelle);
    if(ligne===undefined||ligne.montantRecu===null||periodeDuPaiement===undefined||periodeDuPaiement.previsionnelle)continue;
    // V1.95 (A) : chaque remboursement est du MÊME mois que le paiement (règle de V1.93) ou d'une période POSTÉRIEURE (règle historique du reste libre de la période de réception).
    const memes=rs.filter(r=>periodeDe(r.date)?.debut===periodeDuPaiement.debut),autres=rs.filter(r=>!memes.includes(r));
    const premiere=rs.map(r=>r.date).sort(cmp)[0]!;
    const premiereMeme=memes.map(r=>r.date).sort(cmp)[0];
    const reperage=(r:typeof rs[number])=>lecture.resultat.periodes.flatMap(p=>p.budgets.remboursements.liste).find(x=>x.id===r.id);
    const admis=versements.every(v=>v.dateReelle<=premiere&&periodeDe(v.dateReelle)?.debut===periodeDuPaiement.debut)&&
      // les remboursements d'une période postérieure ne touchent jamais le paiement : seulement le reste libre de la période où ils sont reçus (période réelle, jamais prévisionnelle)
      autres.every(r=>{const p=periodeDe(r.date);return p!==undefined&&!p.previsionnelle&&p.debut>periodeDuPaiement.debut;})&&
      // même mois : aucun paiement ultérieur de cette provision, aucune localisation de cette provision à partir du premier remboursement du mois
      (premiereMeme===undefined||(!(faits.versements??[]).some(v=>v.echeanceCle!==null&&echeancesDuBudget.has(v.echeanceCle)&&v.dateReelle>premiereMeme)&&
        !a.demandes.some(x=>x.lien.budgetId===budgetId&&x.d.date>=premiereMeme)))&&
      rs.every(r=>(r.depenseIds===undefined||r.depenseIds.length===0)&&r.paiementAnticipe===undefined&&r.date<=aujourdhui)&&
      // jamais plus que ce que la facture a reçu en paiements (cumul de TOUTES les périodes compris) : sinon la garde d'avant reste
      rs.reduce((t,r)=>t+r.montant,0)<=ligne.montantRecu&&
      // le calcul historique traite bien chaque remboursement comme attendu : rendu en entier au budget de la provision (même mois), ou dépense négative hors budget (autre période)
      memes.every(r=>{const fait=reperage(r);return fait!==undefined&&fait.repartition.length>0&&fait.repartition.every(x=>x.traitement==='rendu-au-budget'&&x.budgetId===budgetId)&&fait.repartition.reduce((t,x)=>t+x.montant,0)===r.montant;})&&
      autres.every(r=>{const fait=reperage(r);return fait!==undefined&&fait.repartition.length>0&&fait.repartition.every(x=>x.traitement==='depense-negative-hors-budget')&&fait.repartition.reduce((t,x)=>t+x.montant,0)===r.montant;});
    if(!admis)continue;
    echeances.add(cle);for(const r of rs)(memes.includes(r)?ids:hors).add(r.id);
  }
  return echeances.size===0?null:{echeances,ids,autres:hors};
}
function sortVentilations(a:VentilationLocalisation,b:VentilationLocalisation){return cmp(a.date,b.date)||cmp(a.mouvementId,b.mouvementId);}

/** La trace est un fait explicite, jamais une déduction de la réserve ou
 * du budget archivé. Le modèle historique non provisionné reste le calcul
 * de référence. Refuser toute situation dans laquelle il aurait fallu
 * reconstituer la consommation ou une affectation passée du cycle. */
function annulationsVerifiables(faits:FaitsMoteur,bb:FaitsBudgets,options:OptionsCalcul,
  traces:readonly AnnulationProvisionLocalisee[]):Map<string,AnnulationProvisionLocalisee>|null {
  if(!Array.isArray(traces))return null;
  const r=new Map<string,AnnulationProvisionLocalisee>();
  const cles=new Set<string>(),ids=new Set<string>();
  for(const a of traces){
    if(!a||!idValide(a.budgetId)||!idValide(a.lienId)||!idValide(a.echeanceCle)||
      !idValide(a.dateEffet)||r.has(a.budgetId)||cles.has(a.echeanceCle)||ids.has(a.lienId)||
      options.aujourdhui===undefined||a.dateEffet>options.aujourdhui||a.dateEffet<faits.debutSuivi)return null;
    const bs=bb.budgets.filter(b=>b.id===a.budgetId);
    const ls=(bb.liensProvisions??[]).filter(l=>l.id===a.lienId||l.echeanceCle===a.echeanceCle||
      l.mode==='provisionnee'&&l.budgetId===a.budgetId);
    if(bs.length!==1||bs[0]!.archiveLe!==a.dateEffet||bs[0]!.debut>=a.dateEffet||bs[0]!.categories.length!==0||
      ls.length!==1||ls[0]!.id!==a.lienId||ls[0]!.echeanceCle!==a.echeanceCle||ls[0]!.mode!=='non-provisionnee')return null;
    const cle=lireCleEcheance(a.echeanceCle);
    if(cle===null||cle.dateNominale<a.dateEffet)return null;
    const regles=faits.regles.filter(x=>x.id===cle.regleId),regle=regles[0];
    const version=regle?.versions.filter(x=>x.dateEffet<=cle.dateNominale).at(-1);
    if(regles.length!==1||!regle||!version||regle.informative===true||
      (regle.nature!=='charge'&&regle.nature!=='credit')||regle.nature==='credit'&&estMensuelleContinue(version))return null;
    try{
      lireDate(a.dateEffet);lireDate(cle.dateNominale);
      if(!genererEcheances(regle,cle.dateNominale,ajouterJours(cle.dateNominale,1)).some(e=>e.cle===a.echeanceCle))return null;
    }catch{return null;}
    // Une modification de date/rang peut déplacer une charge dans un ancien
    // mois ; pas de reconstitution implicite du passé.
    if((faits.statuts??[]).some(x=>x.cle===a.echeanceCle&&
      (x.dateNominale!==undefined||x.rattachement!==undefined||x.nonVerse===true)))return null;
    if((faits.versements??[]).some(x=>x.echeanceCle===a.echeanceCle&&x.dateReelle<a.dateEffet)||
      (bb.depenses??[]).some(x=>x.supprimee!==true&&x.date<a.dateEffet&&x.parts.some(p=>p.echeanceCle===a.echeanceCle))||
      (bb.tickets??[]).some(x=>x.parts.some(p=>p.echeanceCle===a.echeanceCle))||
      (bb.remboursements??[]).some(x=>x.supprime!==true&&x.echeanceCle===a.echeanceCle&&x.date<a.dateEffet))return null;
    if((bb.deplacements??[]).some(x=>x.annule!==true&&x.date<a.dateEffet&&
      [x.de,x.vers].some(e=>e.genre==='budget'&&e.budgetId===a.budgetId)))return null;
    r.set(a.budgetId,a);cles.add(a.echeanceCle);ids.add(a.lienId);
  }
  return r;
}

/** API opt-in, sans changement du chemin historique. Les cas non ventilables
 * ne retournent aucun résultat financier prétendument exact. Le résultat
 * ordinaire ne reçoit que le surplus ; les mouvements physiques originaux
 * vont au calcul de stock et le registre conserve les réserves identifiées. */
export function calculerBilansAvecLocalisationsProvisions(
  faits:FaitsMoteur,faitsBudgets:FaitsBudgets,faitsReport:FaitsReport,faitsEpargne:FaitsEpargne,options:OptionsCalcul,
  liens:readonly LienLocalisationProvision[],optionsReport:OptionsReport={},optionsFiabilite:OptionsFiabilite={},
  annulations:readonly AnnulationProvisionLocalisee[]=[],
):ResultatLocalisationsProvisions {
  const normal=()=>calculerBilansAvecEpargne(faits,faitsBudgets,faitsReport,faitsEpargne,options,optionsReport,optionsFiabilite);
  // V1.90 : forme des confirmations de paiement mixte vérifiée dès l'entrée (liste, identifiants) ; leur correspondance avec un paiement réel se juge plus loin.
  const confirmations=lireConfirmationsPaiementMixte(faitsEpargne.confirmationsPaiementMixte);
  const ordinaires=lireConfirmationsPaiementOrdinaire(faitsEpargne.confirmationsPaiementOrdinaire);
  if(!Array.isArray(liens))return doute('liens-invalides');
  const archives=annulationsVerifiables(faits,faitsBudgets,options,annulations);
  if(archives===null)return doute('annulation-provision-a-verifier');
  if(liens.length===0){
    const sansLocalisation={etat:'calcule' as const,resultat:normal(),ventilations:[],localisations:[]};
    if(confirmations.length===0&&ordinaires.length===0)return sansLocalisation;
    // V1.91 : sans aucun lien, une confirmation ne peut plus s'appliquer à rien ; ni ignorée en silence, ni appliquée. Un paiement réel confirmé ou une confirmation orpheline : à vérifier.
    const refus=refusConfirmations(confirmations,observerReservesAvantVirements(faits,faitsBudgets,faitsReport,faitsEpargne,options,new Map(),optionsReport,optionsFiabilite),options.aujourdhui,ordinaires);
    return refus===null?sansLocalisation:doute(refus.motif,refus.mouvementId);
  }
  const vus=new Set<string>();
  const demandes:Demande[]=[];
  const deplacements=faitsBudgets.deplacements??[];
  for(const l of liens){
    if(!l||!idValide(l.mouvementId)||!idValide(l.budgetId)||(l.sens!=='localiser'&&l.sens!=='retirer'))return doute('lien-invalide');
    if(vus.has(l.mouvementId))return doute('mouvement-reutilise',l.mouvementId);
    vus.add(l.mouvementId);
    const ds=deplacements.filter(d=>d.id===l.mouvementId);
    if(ds.length!==1)return doute('mouvement-introuvable-ou-ambigu',l.mouvementId);
    const d=ds[0]!;
    if(l.dateEffet!==d.date)return doute('affectation-tardive-ou-date-invalide',l.mouvementId);
    const budget=faitsBudgets.budgets.find(b=>b.id===l.budgetId);
    const affectations=(faitsBudgets.liensProvisions??[]).filter(x=>x.mode==='provisionnee'&&x.budgetId===l.budgetId);
    const archive=archives.get(l.budgetId);
    if(!budget||(affectations.length!==1&&archive===undefined))return doute('provision-inconnue-ou-ambigue',l.mouvementId);
    if(archive!==undefined&&l.sens==='localiser'&&d.date>=archive.dateEffet)return doute('localisation-apres-annulation',l.mouvementId);
    const compteId=l.sens==='localiser'&&d.de.genre==='reste-libre'&&d.vers.genre==='epargne'?d.vers.compteId:
      l.sens==='retirer'&&d.de.genre==='epargne'&&d.vers.genre==='reste-libre'?d.de.compteId:undefined;
    if(!idValide(compteId))return doute('sens-ou-compte-incompatible',l.mouvementId);
    demandes.push({lien:l,d,compteId,reel:false});
  }
  // Calcul historique intégral, avec observations de la réserve au jour réel.
  // Cette étape valide aussi les faits physiques initiaux, avant toute dérivation.
  const observer=(fb:FaitsBudgets,couvertures?:readonly DemandeCouvertureEpargne[],attributions?:AttributionsRemboursement)=>observerReservesAvantVirements(faits,fb,faitsReport,faitsEpargne,options,
    new Map(demandes.filter(x=>x.lien.sens==='localiser').map(x=>[x.d.id,x.lien.budgetId])),optionsReport,optionsFiabilite,new Set(demandes.map(x=>x.lien.budgetId)),new Set(archives.keys()),couvertures,faitsBudgets.remboursements,attributions);
  let lecture=observer(faitsBudgets);
  const parId=new Map(lecture.mouvements.map(m=>[m.id,m]));
  const ventilations:VentilationLocalisation[]=[];
  const ventiler=(x:Demande,localise:Centimes,etat:VentilationLocalisation['etat'],origines:OrigineSomme[]=[])=>{
    const ordinaire=etat==='ventile'?x.d.montant-localise:null;
    ventilations.push({...x.lien,date:x.d.date,compteId:x.compteId,montant:x.d.montant,etat,localise,ordinaire,origines});
  };
  for(const x of demandes){
    const m=parId.get(x.d.id);
    if(x.d.annule===true){ventiler(x,0,'non-realise');continue;}
    if(x.d.date<faits.debutSuivi)return doute('hors-suivi',x.d.id);
    if(m===undefined)return doute('mouvement-non-observable',x.d.id);
    if(!m.realise){ventiler(x,0,'non-realise');continue;}
    x.reel=true;
  }
  const reelles=demandes.filter(x=>x.reel);
  // 2C-4 : paiements directs depuis un livret. Une provision est celle de l'échéance payée, jamais déduite d'un libellé ni d'un solde.
  const paiements=new Map<string,PaiementLocalise>();
  for(const m of lecture.mouvements){
    if(m.type!=='paiement')continue;
    const liensEcheance=m.echeanceCle===null?[]:(faitsBudgets.liensProvisions??[]).filter(l=>l.mode==='provisionnee'&&l.echeanceCle===m.echeanceCle);
    if(liensEcheance.length>1)return doute('provision-inconnue-ou-ambigue',m.id);
    const budgetId=liensEcheance[0]?.budgetId??null;
    const realise=m.realise&&(options.aujourdhui===undefined||m.date<=options.aujourdhui);
    paiements.set(m.id,{mouvementId:m.id,versementId:m.versementId,budgetId,compteId:m.compteId??null,date:m.date,montant:m.montant,
      etat:realise?'ventile':'non-realise',localise:0,ordinaire:realise?m.montant:null});
  }
  const listePaiements=()=>paiements.size===0?{}:{paiementsDirects:[...paiements.values()].map(p=>({...p,ordinaire:p.etat==='ventile'?p.montant-p.localise:null})).sort((a,b)=>cmp(a.date,b.date)||cmp(a.mouvementId,b.mouvementId))};
  // V1.95 : remboursements d'une facture payée depuis un livret sans aucun fait de destination : localisation « à vérifier », rien d'inventé dans le stock. Absent sans eux.
  const complements=()=>{
    const inconnus=options.aujourdhui===undefined?[]:lireDestinationsRemboursement({liste:faitsEpargne.destinationsRemboursement,remboursements:faitsBudgets.remboursements??[],
      comptes:new Set((faitsEpargne.comptes??[]).map(c=>c.id)),debutSuivi:faits.debutSuivi,aujourdhui:options.aujourdhui,
      concernes:new Set(lecture.mouvements.flatMap(m=>m.type==='paiement'&&m.realise&&m.echeanceCle!==null?[m.echeanceCle]:[]))}).inconnus;
    return {...listePaiements(),...(inconnus.length===0?{}:{remboursementsADestinationInconnue:inconnus})};
  };
  // V1.93 (décision 3) : remboursements admis d'une facture payée avec une confirmation. Les contrôles de réserve qui suivent regardent alors le monde SANS ces remboursements
  // (la situation au moment du paiement, jamais modifiée par un remboursement ultérieur) ; le résultat final, lui, les contient, avec la couverture par l'épargne.
  const admission=remboursementsAdmis({faits,faitsBudgets,lecture,paiements,confirmes:[...confirmations,...ordinaires],demandes,aujourdhui:options.aujourdhui});
  if(admission!==null&&admission.ids.size>0)lecture=observer({...faitsBudgets,remboursements:(faitsBudgets.remboursements??[]).filter(r=>!admission.ids.has(r.id))});
  const remboursementAVentiler=(echeanceCle:string|null)=>(faitsBudgets.remboursements??[]).some(r=>r.supprime!==true&&r.echeanceCle===echeanceCle)&&
    (echeanceCle===null||admission===null||!admission.echeances.has(echeanceCle));
  // V1.95 (décision 4) : la preuve explicite, par livret, de la part ordinaire d'un remboursement de provision. Une preuve périmée ou impossible n'est jamais ignorée en silence.
  const attributionsLues=lireAttributionsRemboursement({liste:faitsEpargne.attributionsRemboursement,remboursements:faitsBudgets.remboursements??[],
    comptes:new Set((faitsEpargne.comptes??[]).map(c=>c.id)),aujourdhui:options.aujourdhui});
  if(attributionsLues.invalides.length>0)return doute('paiement-mixte-attribution-invalide');
  // Une preuve que le calcul n'a pas pu appliquer (aucune couverture à défaire, remboursement d'un autre mois…) est incohérente : jamais ignorée.
  const preuveSansObjet=attributionsLues.demandes.size>0;
  if(!reelles.length){
    // Décision V1.92 : même garde qu'en l'absence de lien. Un paiement réel avec localisation future, annulée ou anticipée non confirmée est à vérifier ;
    // un paiement non réalisé reste sans effet. Ne pas modifier le chemin sans confirmation.
    const refus=confirmations.length===0&&ordinaires.length===0?null:refusConfirmations(confirmations,lecture,options.aujourdhui,ordinaires);
    if(refus!==null)return doute(refus.motif,refus.mouvementId);
    if(preuveSansObjet)return doute('paiement-mixte-attribution-incoherente');
    return {etat:'calcule',resultat:lecture.resultat,ventilations:ventilations.sort(sortVentilations),localisations:[],...complements()};
  }
  const situation=lecture.resultat.situationEpargne;
  if(situation===null||options.aujourdhui===undefined)return doute('stock-non-observable');
  // Un fait de paiement introuvable, incompatible ou dupliqué ne produit jamais de chiffre fiable sur une réserve localisée.
  if(situation.avertissements.some(a=>a.code==='paiement-direct-introuvable'||a.code==='paiement-direct-incompatible'||a.code==='paiement-direct-duplique'))return doute('paiement-direct-a-verifier');
  // V1.90 : toute confirmation doit désigner un fait de paiement existant (jamais ignorée en silence) ; sa correspondance exacte se juge au jour du paiement.
  if(confirmationsOrphelines(confirmations,lecture.mouvements))return doute('paiement-mixte-a-verifier');
  if(confirmationsOrphelines(ordinaires,lecture.mouvements))return doute('paiement-ordinaire-a-verifier');
  const comptes=new Map((faitsEpargne.comptes??[]).map(c=>[c.id,c]));
  const pDuJour=(date:string)=>lecture.resultat.periodes.find(p=>p.periode.debut<=date&&date<p.periode.fin);
  const actifs=new Map<string,PartLocalisee>();
  const totalBudget=(b:string)=>somme([...actifs.values()].filter(x=>x.budgetId===b).map(x=>x.montant));
  const totalCompte=(c:string)=>somme([...actifs.values()].filter(x=>x.compteId===c).map(x=>x.montant));
  const originesBudget=(budgetId:string)=>[...actifs.values()].filter(x=>x.budgetId===budgetId).flatMap(x=>x.origines);
  const modifier=(x:Demande,parts:OrigineSomme[],retirer=false)=>{
    const k=cle(x.lien.budgetId,x.compteId),avant=actifs.get(k)?.origines??[];
    const origines=retirer?soustraire(avant,parts):morceaux(parOrigine([...avant,...parts]));
    if(origines===null)return false;
    actifs.set(k,{budgetId:x.lien.budgetId,compteId:x.compteId,montant:somme(origines.map(x=>x.montant)),origines});return true;
  };
  const comptesUtilises=new Set<string>();
  // Paiements mixtes dont la garde a été levée : part ordinaire confirmée, jour et compte (preuve de stock du jour, projection financière).
  const mixtes:{mouvementId:string;compteId:string;date:string;ordinaire:Centimes;budgetId:string}[]=[];
  // V1.91 : par jour et par livret d'un paiement mixte, la part de réserves localisées qui doit encore être couverte APRÈS les paiements du jour (preuve de disponibilité, voir le rejeu du stock).
  const exigencesMixtes=new Map<string,Centimes>();
  const localisesParCompte=()=>{const r=new Map<string,Centimes>();for(const x of actifs.values())if(x.montant>0)r.set(x.compteId,somme([r.get(x.compteId)??0,x.montant]));return r;};
  const mouvementsReels=lecture.mouvements.filter(m=>m.realise&&m.date<=options.aujourdhui!);
  const mouvParJour=groupes(mouvementsReels,m=>m.date),demandesParJour=groupes(reelles,x=>x.d.date),etatsParJour=groupes(lecture.etats,e=>e.date);
  const jours=[...new Set([...mouvParJour.keys(),...etatsParJour.keys()])].sort(cmp);
  const actifsParJour=new Map<string,Map<string,Centimes>>();
  for(const jour of jours){
    const ds=(demandesParJour.get(jour)??[]).sort((a,b)=>cmp(a.d.id,b.d.id));
    // V1.91 : réserves localisées présentes AU DÉBUT du jour (les virements du jour, des déplacements, passent après les dépenses : M4). Seulement s'il existe une confirmation.
    const localiseDebutJour=confirmations.length>0||ordinaires.length>0?localisesParCompte():undefined;
    // Les jours comptant des faits réels, mais aucun lien, doivent également
    // contrôler les sorties pendant une localisation active.
    const avantActifs=new Set([...actifs.values()].filter(x=>x.montant>0).map(x=>x.compteId));
    const budgetsJour=new Set(ds.map(x=>x.lien.budgetId));
    for(const budgetId of [...budgetsJour].sort(cmp)){
      const depots=ds.filter(x=>x.lien.budgetId===budgetId&&x.lien.sens==='localiser');
      const retours=ds.filter(x=>x.lien.budgetId===budgetId&&x.lien.sens==='retirer');
      if(depots.length&&retours.length)return doute('ordre-localisations-meme-jour',depots[0]!.d.id);
      if(depots.length){
        const p=pDuJour(jour),premier=depots[0]!;
        // K15 ici est l'ancienne hypothèse « virement entier ordinaire ».
        // Seuls les K15 des mouvements explicitement à ventiler peuvent
        // être réexaminés ; le surplus repasse ensuite par K15 normalement.
        const k15DuGeste=(k:NonNullable<typeof p>['incoherences'][number])=>k.code==='K15'&&demandes.some(x=>x.reel&&x.lien.sens==='localiser'&&x.d.id===k.donnees.deplacementId);
        if(!p||p.periode.previsionnelle||p.incoherences.some(k=>k.code==='K7')||
          (p.resteLibre===null&&(!p.incoherences.length||p.incoherences.some(k=>!k15DuGeste(k)))))return doute('provision-non-verifiable',premier.d.id);
        const budget=faitsBudgets.budgets.find(b=>b.id===budgetId)!;
        const observation=lecture.observations.get(premier.d.id);
        if(depots.some(x=>{const a=lecture.observations.get(x.d.id);return a?.archive||a?.autreFaitBudgetMemeJour||a?.reserve!==observation?.reserve||a?.nonConfirmee!==observation?.nonConfirmee;}))return doute('ordre-budget-meme-jour',premier.d.id);
        // Un budget qui ne commence qu'après cette date ne réserve encore rien.
        if(observation===undefined&&jour>=budget.debut)return doute('reserve-non-observable',premier.d.id);
        const disponible=observation?.reserve??0,nonConf=observation?.nonConfirmee??0;
        const deja=totalBudget(budgetId),sur=disponible-nonConf-deja;
        const disponibles=soustraire(observation?.originesSures??[],originesBudget(budgetId));
        if(sur<0||disponibles===null||somme(disponibles.map(x=>x.montant))!==sur)return doute('reserve-deja-localisee-a-ventiler',premier.d.id);
        const demande=somme(depots.map(x=>x.d.montant));
        if(demande>sur&&nonConf>0)return doute('reserve-non-confirmee',premier.d.id);
        if(depots.length>1&&demande>sur)return doute('ordre-localisations-meme-jour',premier.d.id);
        if(depots.length>1&&disponibles.length>1)return doute('ordre-origines-meme-jour',premier.d.id);
        let resteOrigines=disponibles;
        for(const x of depots){
          const part=Math.min(x.d.montant,sur); // plusieurs dépôts simultanés : tous couverts ou garde ci-dessus
          const prises=prendre(resteOrigines,part);
          if(prises===null)return doute('origine-insuffisante',x.d.id);
          ventiler(x,part,'ventile',prises);
          if(part>0){if(!modifier(x,prises))return doute('origine-insuffisante',x.d.id);comptesUtilises.add(x.compteId);}
          resteOrigines=soustraire(resteOrigines,prises)!;
        }
      }
      // Un retour exact ne crédite pas le budget : il change seulement le
      // lieu de la réservation. Un excès nécessite une ventilation explicite.
      for(const x of retours){
        const p=pDuJour(jour);if(!p||p.periode.previsionnelle)return doute('retour-hors-periode',x.d.id);
        const avant=actifs.get(cle(budgetId,x.compteId))?.montant??0;
        if(x.d.montant>avant)return doute('retour-superieur-a-localisation',x.d.id);
        const prises=prendre(actifs.get(cle(budgetId,x.compteId))?.origines??[],x.d.montant);
        if(prises===null||!modifier(x,prises,true))return doute('origine-retour-insuffisante',x.d.id);
        ventiler(x,x.d.montant,'ventile',prises);comptesUtilises.add(x.compteId);
      }
    }
    // 2C-4 : factures payées directement depuis un livret. Le paiement consomme la réserve UNE fois (c'est le versement de la charge qui la
    // consomme dans le budget) ; ici, seule la localisation physique suit : elle diminue de la part payée, au compte réellement débité.
    // Jamais un apport, jamais l'argent d'une autre réserve : tout paiement qui dépasse la part localisée de CETTE provision sur CE livret,
    // alors que ce livret porte une réserve localisée, est refusé (à vérifier). L'ordre inconnu d'un même jour est refusé aussi.
    const expliques=new Set<string>();
    const payesDuJour=(mouvParJour.get(jour)??[]).filter((m):m is Extract<typeof m,{type:'paiement'}>=>m.type==='paiement').sort((a,b)=>cmp(a.id,b.id));
    for(const m of payesDuJour){
      const info=paiements.get(m.id);
      const versement=(faits.versements??[]).find(v=>v.id===m.versementId);
      // V1.90 : la confirmation de CE paiement (jamais celle d'un autre). Zéro : comportement d'avant. Plus d'une ou périmée : refus explicite.
      const siennes=confirmations.filter(c=>m.entreeIds.includes(c.paiementId));
      // V1.93 : la confirmation « intégralement ordinaire » de CE paiement. Les deux sortes sur un même paiement ne se combinent jamais, ni ne se convertissent.
      const siennesO=ordinaires.filter(c=>m.entreeIds.includes(c.paiementId));
      if(siennes.length>0&&siennesO.length>0)return doute('paiement-ordinaire-confirmation-invalide',m.id);
      const confirmation=siennes.length===1&&info!==undefined&&confirmationCorrespond(siennes[0]!,{versementId:m.versementId,compteId:m.compteId,
        date:m.date,montant:m.montant,budgetId:info.budgetId,revisionFinanciere:versement?.paiementAnticipe?.revisionFinanciere??0},options.aujourdhui!)?siennes[0]!:undefined;
      if(siennes.length>0&&confirmation===undefined)return doute('paiement-mixte-confirmation-invalide',m.id);
      const ordinaire=siennesO.length===1&&info!==undefined&&confirmationOrdinaireCorrespond(siennesO[0]!,{versementId:m.versementId,compteId:m.compteId,
        date:m.date,montant:m.montant,budgetId:info.budgetId,revisionFinanciere:versement?.paiementAnticipe?.revisionFinanciere??0},options.aujourdhui!)?siennesO[0]!:undefined;
      if(siennesO.length>0&&ordinaire===undefined)return doute('paiement-ordinaire-confirmation-invalide',m.id);
      if(info===undefined||info.budgetId===null||m.compteId===undefined||!comptes.has(m.compteId)){
        if(confirmation!==undefined)return doute('paiement-mixte-confirmation-invalide',m.id);
        if(ordinaire!==undefined)return doute('paiement-ordinaire-confirmation-invalide',m.id);
        continue;
      }
      const budgetId=info.budgetId,compteId=m.compteId;
      if(ds.some(x=>x.lien.budgetId===budgetId)||payesDuJour.some(x=>x.id!==m.id&&paiements.get(x.id)?.budgetId===budgetId&&x.compteId!==compteId))return doute('ordre-paiement-meme-jour',m.id);
      const part=actifs.get(cle(budgetId,compteId)),localise=part?.montant??0;
      const compteTouche=[...actifs.values()].some(x=>x.montant>0&&x.compteId===compteId);
      if(confirmation!==undefined){
        // La part ordinaire confirmée (strictement entre 0 et le montant, vérifié avec la confirmation) doit être EXACTEMENT ce que la réserve localisée de cette
        // provision, sur ce livret, ne couvre pas : donc une part localisée non nulle, et un paiement qui la dépasse.
        if(part===undefined||confirmation.montantOrdinaire!==m.montant-localise)return doute('paiement-mixte-confirmation-invalide',m.id);
        // Un remboursement de cette facture : où va sa part (réserve ou épargne ordinaire) n'est pas décidé, jamais deviné.
        if(remboursementAVentiler(m.echeanceCle))return doute('paiement-mixte-remboursement-a-ventiler',m.id);
        // Toute la réserve de la provision est localisée sur CE livret : sinon une partie vit ailleurs (compte courant, autre livret), et la scission
        // serait devinée. La réserve vue la veille (même période) doit être la part localisée, et le paiement doit l'épuiser, dépassement compris.
        const periode=pDuJour(jour)?.periode.debut;
        const avant=lecture.etats.filter(e=>e.budgetId===budgetId&&e.date<jour&&e.periodeDebut===periode).sort((a,b)=>cmp(a.date,b.date)).at(-1);
        const apres=lecture.etats.find(e=>e.budgetId===budgetId&&e.date===jour);
        if(avant===undefined||apres===undefined||avant.reserve!==localise||apres.reserve!==0)return doute('paiement-mixte-reserve-virtuelle',m.id);
        if(prendre(part.origines,localise)===null)return doute('origine-retour-insuffisante',m.id);
        actifs.set(cle(budgetId,compteId),{budgetId,compteId,montant:0,origines:[]});     // TOUTE la part localisée est consommée, jamais celle d'une autre provision
        info.localise=localise;expliques.add(m.id);
        mixtes.push({mouvementId:m.id,compteId,date:jour,ordinaire:confirmation.montantOrdinaire,budgetId});
        continue;
      }
      if(ordinaire!==undefined){
        // V1.93 (décision 2) : le paiement entier est payé par l'épargne ordinaire de ce livret, SEULEMENT si la réserve de cette provision est réellement épuisée.
        // (i) une part localisée subsiste sur ce livret : ce n'est pas « intégralement ordinaire » (paiement mixte ou localisé) ; jamais convertie.
        if(part!==undefined&&part.montant>0)return doute('paiement-ordinaire-confirmation-invalide',m.id);
        // Même garde de remboursement que pour le paiement mixte, et au même rang (avant le contrôle de réserve) : la ventilation d'un remboursement n'est jamais devinée.
        if(remboursementAVentiler(m.echeanceCle))return doute('paiement-mixte-remboursement-a-ventiler',m.id);
        // (ii) la réserve vue la veille (même période) ET après le paiement doit être nulle : une réserve existante mais non localisée ici, localisée ailleurs ou
        // inconnue n'est jamais « épuisée » (doute = à vérifier) ; la couverture ne s'applique qu'à ce qui reste à payer de CETTE facture provisionnée.
        const periode=pDuJour(jour)?.periode.debut;
        const avant=lecture.etats.filter(e=>e.budgetId===budgetId&&e.date<jour&&e.periodeDebut===periode).sort((a,b)=>cmp(a.date,b.date)).at(-1);
        const apres=lecture.etats.find(e=>e.budgetId===budgetId&&e.date===jour);
        if(avant===undefined||apres===undefined||avant.reserve!==0||apres.reserve!==0)return doute('paiement-ordinaire-reserve-non-epuisee',m.id);
        // (iii) sans aucune trace de localisation de cette provision sur ce livret, rien ne permet de rattacher ce paiement à un livret : à vérifier.
        if(part===undefined)return doute('paiement-ordinaire-confirmation-invalide',m.id);
        info.localise=0;expliques.add(m.id);
        mixtes.push({mouvementId:m.id,compteId,date:jour,ordinaire:m.montant,budgetId});
        continue;
      }
      if(part===undefined||m.montant>localise){
        if(compteTouche)return doute('paiement-depasse-localisation',m.id);
        // V1.95 (B) : facture provisionnée dont la réserve est DÉMONTRÉE épuisée (trace de localisation sur ce livret, réserve nulle la veille ET après le paiement), réellement payée depuis ce livret
        // SANS confirmation : jamais une double déduction présentée comme un calcul fiable. « À vérifier » : la confirmation d'usage de l'épargne ordinaire est demandée, le paiement reste enregistré
        // par le calcul général, aucune répartition automatique. Tout autre cas (réserve non prouvée, jamais localisée, autre livret, dépense non provisionnée) garde le comportement d'avant.
        if(part!==undefined&&localise===0){
          const periodeB=pDuJour(jour)?.periode.debut;
          const veille=lecture.etats.filter(e=>e.budgetId===budgetId&&e.date<jour&&e.periodeDebut===periodeB).sort((a,b)=>cmp(a.date,b.date)).at(-1);
          const ceJour=lecture.etats.find(e=>e.budgetId===budgetId&&e.date===jour);
          if(veille!==undefined&&ceJour!==undefined&&veille.reserve===0&&ceJour.reserve===0)return doute('paiement-ordinaire-a-confirmer',m.id);
        }
        continue;
      }
      const prises=prendre(part.origines,m.montant),reste=prises===null?null:soustraire(part.origines,prises);
      if(prises===null||reste===null)return doute('origine-retour-insuffisante',m.id);
      actifs.set(cle(budgetId,compteId),{budgetId,compteId,montant:somme(reste.map(x=>x.montant)),origines:reste});
      info.localise=m.montant;expliques.add(m.id);
    }
    // V1.91 : après les paiements du jour, ce que les AUTRES réserves localisées de ce livret exigent encore (hors réserves consommées par ces paiements).
    if(localiseDebutJour!==undefined)for(const compteId of new Set(mixtes.filter(x=>x.date===jour).map(x=>x.compteId))){
      const consomme=somme(payesDuJour.filter(m=>m.compteId===compteId).map(m=>paiements.get(m.id)?.localise??0));
      exigencesMixtes.set(jour+'|'+compteId,(localiseDebutJour.get(compteId)??0)-consomme);
    }
    const apresActifs=new Set([...actifs.values()].filter(x=>x.montant>0).map(x=>x.compteId));
    const touches=new Set([...avantActifs,...apresActifs,...ds.filter(x=>x.lien.sens==='retirer').map(x=>x.compteId)]);
    for(const m of mouvParJour.get(jour)??[]){
      if(m.type==='versement'||m.type==='remboursement')continue;   // V1.95 : un remboursement perçu sur le livret est une ENTRÉE, jamais une sortie à ventiler
      const sortant=m.type==='interne'?m.deCompteId:m.compteId;
      const sortieExpliquée=ds.some(x=>x.d.id===m.id&&x.lien.sens==='retirer')||expliques.has(m.id);
      if(!sortieExpliquée&&((sortant===undefined||!comptes.has(sortant))?touches.size>0:touches.has(sortant)))return doute('sortie-non-ventilee',m.id);
    }
    // Une ancienne origine consommée ne peut être remplacée implicitement
    // par une nouvelle dotation ou un remboursement ultérieur. Contrôle
    // après tous les faits de chaque jour, même sans mouvement d'épargne.
    for(const etat of etatsParJour.get(jour)??[]){
      if(soustraire(etat.originesConnues,originesBudget(etat.budgetId))===null)return doute('origine-localisee-consommee-a-ventiler');
    }
    if(mouvParJour.has(jour))actifsParJour.set(jour,new Map([...apresActifs].map(id=>[id,totalCompte(id)])));
  }
  // Garde de stock : un solde seul n'attribue jamais une localisation. Pour
  // cette première intégration les comptes à soldes/ancres nouvelles exigent
  // une ventilation supplémentaire ; aucun chiffre disponible inventé.
  const localisations=[...actifs.values()].filter(x=>x.montant>0).sort((a,b)=>cmp(a.budgetId,b.budgetId)||cmp(a.compteId,b.compteId));
  // Le statut du registre courant reflète la preuve disponible à la date
  // du calcul, pas une promesse que le budget reste confirmé à vie.
  for(const budgetId of new Set(localisations.map(x=>x.budgetId))){
    const etat=lecture.etats.find(e=>e.budgetId===budgetId&&e.date===options.aujourdhui);
    if(!etat||soustraire(etat.originesConnues,originesBudget(budgetId))===null)return doute('reserve-consommee-a-ventiler');
    const nonConf=parOrigine(etat.originesConnues.filter(x=>x.statut==='non-confirme'));
    const parBudget=localisations.filter(x=>x.budgetId===budgetId);
    // Si une origine mêle les statuts, le moindre doute reste non confirmé :
    // aucun compte particulier n'obtient arbitrairement le bénéfice du sûr.
    for(const x of parBudget)x.origines=x.origines.map(o=>({...o,statut:(nonConf.get(o.periodeDebut)??0)>0?'non-confirme':'sur'}));
  }
  for(const compteId of comptesUtilises){
    const compte=comptes.get(compteId),stock=situation.comptes.find(x=>x.id===compteId),part=totalCompte(compteId);
    const lies=ventilations.filter(x=>x.compteId===compteId&&x.etat==='ventile'&&x.localise>0);
    const premiere=lies.map(x=>x.date).sort(cmp)[0]!;
    if(!compte||!stock||compte.mode!=='virements'||stock.ferme||stock.solde===null||stock.solde<part||compte.reserves.some(r=>r.montant>0||localisations.some(x=>x.compteId===compteId&&r.id==='localisation-provision:'+x.budgetId)))return doute('stock-ou-reserves-a-ventiler',lies[0]?.mouvementId);
    if(compte.soldes.some(s=>s.date>=premiere&&s.date<=options.aujourdhui!))return doute('nouveau-solde-a-ventiler',lies[0]?.mouvementId);
    // Un solde suffisant aujourd'hui ne prouve pas qu'il l'était au jour
    // de la localisation. Rejouer les nets réels depuis la dernière ancre
    // antérieure, sans attribuer les fonds d'un autre compte ni un solde futur.
    const ancre=stock.dernierSoldeDeclare;if(ancre===null||ancre.date>=premiere)return doute('stock-historique-inconnu',lies[0]?.mouvementId);
    let montant=ancre.montant;
    for(const [jour,ms] of [...mouvParJour].sort((a,b)=>cmp(a[0],b[0]))){
      if(jour<=ancre.date)continue;
      if(montant<0&&lies.some(x=>x.date===jour&&x.sens==='localiser'))return doute('stock-negatif-avant-localisation',lies[0]?.mouvementId);
      const veille=montant;
      montant=somme([montant,...ms.map(m=>m.type==='interne'?(m.versCompteId===compteId?m.montant:m.deCompteId===compteId?-m.montant:0):m.compteId===compteId?(m.type==='versement'||m.type==='remboursement'?m.montant:-m.montant):0)]);
      const localise=actifsParJour.get(jour)?.get(compteId)??0;
      // V1.90 : un jour de paiement mixte, même sans réserve restante, le stock du soir ne peut pas être négatif (l'ordinaire doit être là CE jour-là).
      if((localise>0||mixtes.some(x=>x.date===jour&&x.compteId===compteId))&&montant<localise)return doute('stock-historique-insuffisant',lies[0]?.mouvementId);
      // V1.91 : un jour de paiement mixte, le stock du SOIR ne prouve pas la disponibilité AU MOMENT du paiement : les dépenses passent avant les déplacements du jour (M4), donc un
      // dépôt du même jour ne finance rien. Le stock de la VEILLE, une fois tous les paiements du jour retirés, doit encore couvrir les autres réserves localisées de ce livret.
      const exigence=exigencesMixtes.get(jour+'|'+compteId);
      if(exigence!==undefined&&veille-somme(ms.flatMap(m=>m.type==='paiement'&&m.compteId===compteId?[m.montant]:[]))<exigence)
        return doute('paiement-mixte-disponibilite-non-prouvee',mixtes.find(x=>x.date===jour&&x.compteId===compteId)?.mouvementId);
    }
    if(montant!==stock.solde)return doute('stock-historique-ambigu',lies[0]?.mouvementId);
    if(situation.avertissements.some(a=>a.mouvementId!==undefined&&lies.some(x=>x.mouvementId===a.mouvementId)&&['A2','stock-inconnu','origine-indeterminee','ordre-declaration-mouvement','compte-inconnu','compte-ferme'].includes(a.code)))return doute('provenance-ou-stock-a-verifier',lies[0]?.mouvementId);
  }
  ventilations.sort(sortVentilations);
  const reductions=new Map(ventilations.filter(x=>x.etat==='ventile'&&x.localise>0).map(x=>[x.mouvementId,x.localise]));
  // Garde de cohérence (V1.93) : des remboursements admis supposent un paiement confirmé appliqué ; sinon `lecture` (monde sans ces remboursements) ne serait jamais le résultat.
  if(admission!==null&&!mixtes.length)return doute('paiement-mixte-remboursement-a-ventiler');
  if(!reductions.size&&!mixtes.length&&preuveSansObjet)return doute('paiement-mixte-attribution-incoherente');
  if(!reductions.size&&!mixtes.length)return {etat:'calcule',resultat:lecture.resultat,ventilations,localisations,...complements()};
  // Projection interne uniquement : la preuve de réalisation a été vérifiée
  // sur le mouvement physique original (montant + empreinte + révision).
  // Un morceau financier dérivé n'est pas une nouvelle confirmation saisie.
  const finances:Deplacement[]=deplacements.flatMap(d=>{
    const reduction=reductions.get(d.id);if(reduction===undefined)return [d];
    const montant=d.montant-reduction;if(montant===0)return [];
    const {paiementAnticipe:_,...reste}=d;return [{...reste,montant}];
  });
  // V1.90/V1.93 : la part ordinaire confirmée d'un paiement n'a PAS été payée par le compte courant : le dépassement de la provision qu'elle couvre ne doit pas peser sur le
  // reste libre. Ce n'est ni un virement ni un apport : une COUVERTURE par l'épargne (champ dédié, jamais dans la liste des déplacements ni dans les apports, R7.7 inchangé),
  // jamais sauvegardée, absente des flux physiques. Le reste libre total est celui du geste équivalent « retour ordinaire + paiement courant », au centime.
  const couvertures:DemandeCouvertureEpargne[]=mixtes.sort((a,b)=>cmp(a.mouvementId,b.mouvementId))
    .map(x=>({id:'paiement-mixte:'+x.mouvementId,paiementMouvementId:x.mouvementId,date:x.date,montant:x.ordinaire,budgetId:x.budgetId,compteId:x.compteId}));
  const idsFinanciers=new Set(finances.map(d=>d.id));
  const faitsFinanciers:FaitsBudgets={...faitsBudgets,deplacements:finances,...(faitsBudgets.deplacementsDistincts===undefined?{}:{deplacementsDistincts:faitsBudgets.deplacementsDistincts.filter(id=>idsFinanciers.has(id))})};
  // Étiquettes internes dérivées, jamais sauvegardées dans FaitsEpargne.
  // Aucun euro destiné à une facture n'apparaît dans le libre du livret.
  const epargneVentilee:FaitsEpargne={...faitsEpargne,comptes:(faitsEpargne.comptes??[]).map(c=>({...c,reserves:[...c.reserves,...localisations.filter(x=>x.compteId===c.id).map(x=>({id:'localisation-provision:'+x.budgetId,libelle:'Provision '+x.budgetId,montant:x.montant}))]}))};
  const etatsFinanciers=new Map<string,EtatReserveProvision>();
  // V1.93 : avec des remboursements admis, la référence de comparaison est le monde COMPLET (remboursements compris) avec la même couverture, sans les réductions de localisation :
  // seule une réservation modifiée par ces réductions doit être refusée, jamais la restitution voulue du remboursement.
  const rapports:RapportAttribution[]=[];
  const attributions:AttributionsRemboursement={demandes:attributionsLues.demandes,rapporter:r=>{rapports.push(r);}};
  const reference=admission===null?lecture:observer(faitsBudgets,couvertures,{demandes:attributionsLues.demandes,rapporter:()=>{}});
  const resultat=calculerBilansAvecEpargneVentilee(faits,faitsFinanciers,deplacements,faitsReport,epargneVentilee,options,optionsReport,optionsFiabilite,
    {budgetParMouvement:new Map(),reinitialiser:()=>etatsFinanciers.clear(),lire:()=>{},suivre:{budgets:new Set(demandes.map(x=>x.lien.budgetId)),jusquau:options.aujourdhui,
      dates:[...new Set(reference.etats.map(x=>x.date))],lire:e=>etatsFinanciers.set(JSON.stringify([e.budgetId,e.date]),e)}},couvertures,attributions);
  // V1.95 (décision 4) : jamais « le dernier paiement d'abord » entre livrets distincts ; la preuve explicite doit correspondre exactement à ce que le remboursement rend.
  if(rapports.some(r=>r.type==='a-preciser'))return doute('paiement-mixte-attribution-a-preciser');
  if(rapports.some(r=>r.type==='incoherente'))return doute('paiement-mixte-attribution-incoherente');
  const appliquees=new Set(rapports.flatMap(r=>r.type==='appliquee'?r.remboursementIds:[]));
  if([...attributionsLues.demandes.keys()].some(id=>!appliquees.has(id)))return doute('paiement-mixte-attribution-incoherente');
  if(reference.etats.some(e=>JSON.stringify(e)!==JSON.stringify(etatsFinanciers.get(JSON.stringify([e.budgetId,e.date])))))return doute('preuve-chronologique-modifiee');
  // Une correction du libre ne doit modifier aucune réservation budgétaire.
  // Si le pont change le niveau de preuve, ne pas réutiliser une observation
  // de l'ancien chemin comme autorisation de neutraliser le mouvement.
  if(resultat.periodes.length!==reference.resultat.periodes.length||resultat.periodes.some((p,i)=>JSON.stringify(p.budgets.lignes)!==JSON.stringify(reference.resultat.periodes[i]?.budgets.lignes)))return doute('provenance-reserve-modifiee');
  const physique=resultat.situationEpargne;
  if(physique===null||physique.comptes.length!==situation.comptes.length||physique.totalEpargne!==situation.totalEpargne||
    physique.misDeCotePeriode!==situation.misDeCotePeriode||physique.apportsPeriode!==situation.apportsPeriode||physique.economiesPeriode!==situation.economiesPeriode)return doute('flux-physiques-modifies');
  for(const c of physique.comptes){
    const original=situation.comptes.find(x=>x.id===c.id);
    if(original?.solde!==c.solde)return doute('stock-physique-modifie');
  }
  return {etat:'calcule',resultat,ventilations,localisations,...complements()};
}
