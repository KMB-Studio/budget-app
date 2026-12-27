// Aides du lot 2C-4 / mission V1.90 : paiement MIXTE depuis un livret (réserve localisée + épargne ordinaire). Ce fichier n'est pas un test.
// Monde fictif, centimes exacts. Une facture, une provision « prov » qui réserve 140,00 € par période (280,00 € à la mi-février).
import type {CompteEpargne,ConfirmationPaiementMixte,FaitsBudgets,FaitsEpargne,FaitsMoteur,LienLocalisationProvision,OptionsCalcul} from '../../../src/engine/index';
import {calculerBilansAvecEpargne,calculerBilansAvecLocalisationsProvisions} from '../../../src/engine/index';
import {budget,budgetsJeuDeDepart,confirmation,faitsJeuDeDepart} from './aides-budgets';
import {regle} from './aides';

export type D=NonNullable<FaitsBudgets['deplacements']>[number];
export interface Mon{ff:FaitsMoteur;bb:FaitsBudgets;ee:FaitsEpargne;liens:LienLocalisationProvision[];cle:string}
export const O:OptionsCalcul={jusquau:'2027-12-31',aujourdhui:'2027-02-28'};
export const livret=(id:string,depart=0):CompteEpargne=>({id,libelle:'Livret fictif '+id,mode:'virements',soldes:[{id:'s'+id,date:'2027-01-01',rang:1,montant:depart}],reserves:[]});
export const fev=(jour:number)=>`2027-02-${String(jour).padStart(2,'0')}`;

/** `depart` : épargne ORDINAIRE déjà présente sur chaque livret au 1er janvier (jamais réservée à une facture). */
export function monde(p:{facture?:number;jour?:string;dotation?:number;depart?:number;comptes?:string[]}={}):Mon{
  const facture=p.facture??30000,jour=p.jour??'02-20',cle=`taxe@2027-${jour}`;
  const ff=faitsJeuDeDepart();ff.regles.push({...regle('taxe','charge','Facture fictive',facture,{type:'annuelle',ancrage:'2020-'+jour}),categorie:'taxe'});
  const bb:FaitsBudgets={budgets:[...budgetsJeuDeDepart(),budget('prov',p.dotation??14000,[])],
    liensProvisions:[{id:'p',echeanceCle:cle,mode:'provisionnee',budgetId:'prov'}],
    confirmations:[confirmation('c','2027-01-01','2027-01-31','2027-02-01T10:00:00Z')],deplacements:[]};
  return {ff,bb,ee:{comptes:(p.comptes??['A']).map(c=>livret(c,p.depart??0))},liens:[],cle};
}
/** Une seconde facture fictive de 600,00 € (échéance 15 novembre) avec sa propre provision « prov2 » (50,00 € par période). */
export function ajouterProvision2(m:Mon,dotation=5000){
  m.ff.regles.push({...regle('taxe2','charge','Autre facture fictive',60000,{type:'annuelle',ancrage:'2020-11-15'}),categorie:'taxe2'});
  m.bb.budgets.push(budget('prov2',dotation,[]));m.bb.liensProvisions!.push({id:'p2',echeanceCle:'taxe2@2027-11-15',mode:'provisionnee',budgetId:'prov2'});
}
export const dep=(m:Mon,d:D)=>{m.bb.deplacements!.push(d);return d;};
export function localiser(m:Mon,id:string,montant:number,date:string,compteId='A',budgetId='prov'){
  dep(m,{id,date,montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId}});m.liens.push({mouvementId:id,budgetId,sens:'localiser',dateEffet:date});
}
/** `lie=false` : retour d'épargne ORDINAIRE vers le reste libre (un apport, sans lien avec une provision). */
export function retour(m:Mon,id:string,montant:number,date:string,lie=true,compteId='A',budgetId='prov'){
  dep(m,{id,date,montant,de:{genre:'epargne',compteId},vers:{genre:'reste-libre'}});if(lie)m.liens.push({mouvementId:id,budgetId,sens:'retirer',dateEffet:date});
}
export function payer(m:Mon,id:string,montant:number,date:string,opt:{direct?:string;solde?:boolean;cle?:string;anticipe?:boolean;revision?:number}={}){
  const cle=opt.cle??m.cle;
  (m.ff.versements??=[]).push({id,echeanceCle:cle,montant,dateReelle:date,
    ...(opt.anticipe===true?{paiementAnticipe:{confirmation:null}}:{}),
    ...(opt.revision===undefined?{}:{paiementAnticipe:{confirmation:{faiteLe:date,montant,dateDuFait:date,revisionFinanciere:opt.revision},revisionFinanciere:opt.revision}})});
  if(opt.solde!==false&&!(m.ff.statuts??=[]).some(s=>s.cle===cle))m.ff.statuts!.push({cle,complete:true});
  if(opt.direct!==undefined)(m.ee.paiementsDepuisEpargne??=[]).push({id:'pd-'+id,versementId:id,compteId:opt.direct});
}
/** La confirmation EXPLICITE de l'utilisateur, recopiée des faits courants (instantané) ; `sur` écrase un champ pour les cas obsolètes ou faux. */
export function confirmer(m:Mon,id:string,versementId:string,montantOrdinaire:number,sur:Partial<ConfirmationPaiementMixte>={}):ConfirmationPaiementMixte{
  const v=m.ff.versements!.find(x=>x.id===versementId)!,fait=m.ee.paiementsDepuisEpargne!.find(x=>x.versementId===versementId)!;
  const c:ConfirmationPaiementMixte={id,paiementId:fait.id,versementId,budgetId:'prov',compteId:fait.compteId,date:v.dateReelle,montant:v.montant,montantOrdinaire,faiteLe:v.dateReelle,
    ...(v.paiementAnticipe?.revisionFinanciere===undefined?{}:{revisionFinanciere:v.paiementAnticipe.revisionFinanciere}),...sur};
  (m.ee.confirmationsPaiementMixte??=[]).push(c);return c;
}
export const calcul=(m:Mon,options:OptionsCalcul=O)=>
  calculerBilansAvecLocalisationsProvisions(structuredClone(m.ff),structuredClone(m.bb),{},structuredClone(m.ee),options,structuredClone(m.liens),{},{},[]);
export type Calcul=ReturnType<typeof calcul>;
/** Même monde sans aucun mouvement physique ni fait de paiement direct : le calcul historique de référence. */
export const temoin=(m:Mon,options:OptionsCalcul=O)=>calculerBilansAvecEpargne(structuredClone(m.ff),{...structuredClone(m.bb),deplacements:[]},{},{comptes:structuredClone(m.ee.comptes)},options);
/** Calcul historique général (sans E1) du monde tel quel : la facture reste enregistrable, rien n'est refusé. */
export const general=(m:Mon,options:OptionsCalcul=O)=>calculerBilansAvecEpargne(structuredClone(m.ff),structuredClone(m.bb),{},structuredClone(m.ee),options);
export const libres=(r:{periodes:{resteLibre:number|null}[]})=>r.periodes.map(p=>p.resteLibre);
export const lignes=(r:{periodes:{budgets:{lignes:unknown[]}}[]})=>r.periodes.map(p=>p.budgets.lignes);
export const prov=(r:{periodes:{budgets:{lignes:{budgetId:string}[]}}[]},i:number,id='prov')=>r.periodes[i]?.budgets.lignes.find(x=>x.budgetId===id);
export const compte=(r:ReturnType<typeof calculerBilansAvecEpargne>,id='A')=>r.situationEpargne!.comptes.find(c=>c.id===id)!;
/** Somme des dépenses imputées à une provision sur toutes les périodes (une facture ne doit y figurer qu'une fois). */
export const totalDepense=(r:{periodes:{budgets:{lignes:{budgetId:string;depense:number}[]}}[]},id:string)=>
  r.periodes.reduce((s,p)=>s+(p.budgets.lignes.find(x=>x.budgetId===id)?.depense??0),0);
