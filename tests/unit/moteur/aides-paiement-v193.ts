// Aides de la mission V1.93 (quatre décisions du paiement mixte). Ce fichier n'est pas un test : il complète `aides-paiement-mixte.ts` sans le modifier.
// Monde fictif, centimes exacts. Une facture, une provision « prov » qui réserve 140,00 € par période (280,00 € à la mi-février).
import type {ConfirmationPaiementOrdinaire} from '../../../src/engine/index';
import {confirmer,dep,fev,localiser,monde,payer,retour,type Mon} from './aides-paiement-mixte';

export * from './aides-paiement-mixte';

/** La confirmation EXPLICITE « ce paiement est intégralement payé par l'épargne ordinaire du livret » (réserve de la provision épuisée), recopiée des faits courants. */
export function confirmerOrdinaire(m:Mon,id:string,versementId:string,sur:Partial<ConfirmationPaiementOrdinaire>={}):ConfirmationPaiementOrdinaire{
  const v=m.ff.versements!.find(x=>x.id===versementId)!,fait=m.ee.paiementsDepuisEpargne!.find(x=>x.versementId===versementId)!;
  const c:ConfirmationPaiementOrdinaire={id,paiementId:fait.id,versementId,budgetId:'prov',compteId:fait.compteId,date:v.dateReelle,montant:v.montant,faiteLe:v.dateReelle,
    ...(v.paiementAnticipe?.revisionFinanciere===undefined?{}:{revisionFinanciere:v.paiementAnticipe.revisionFinanciere}),...sur};
  (m.ee.confirmationsPaiementOrdinaire??=[]).push(c);return c;
}
/** Un remboursement reçu de la charge payée (fait ordinaire du temps 2B-3). */
export const rembourser=(m:Mon,id:string,date:string,montant:number)=>{(m.bb.remboursements??=[]).push({id,date,montant,echeanceCle:m.cle});};

/** Le cas validé (A) : 100,00 € d'épargne ordinaire, 280,00 € de réserve localisés le 12 février, facture de 300,00 € payée le 20 février depuis le livret, 20,00 € confirmés. */
export function mixte(opt:{depart?:number;confirme?:boolean;facture?:number}={}):Mon{
  const m=monde({facture:opt.facture??30000,depart:opt.depart??10000});localiser(m,'v',28000,fev(12));
  payer(m,'pay',opt.facture??30000,fev(20),{direct:'A'});if(opt.confirme!==false)confirmer(m,'cm','pay',2000);return m;
}
/** Oracle : le même monde décrit SANS nouveau fait, par des gestes déjà validés (retour lié de 280 €, retour ordinaire de 20 €, paiement depuis le compte courant). */
export function geste(depart=10000,facture=30000):Mon{
  const m=monde({facture,depart});localiser(m,'v',28000,fev(12));retour(m,'r1',28000,fev(18));retour(m,'r2',facture-28000,fev(19),false);payer(m,'pay',facture,fev(20));return m;
}
/** Le cas B : facture de 330,00 €, réserve de 280,00 € localisée puis consommée par un premier paiement réel de 280,00 €, puis 50,00 € à payer depuis le même livret (100,00 € ordinaires). */
export function reliquat(opt:{depart?:number;confirme?:boolean}={}):Mon{
  const m=monde({facture:33000,depart:opt.depart??10000});localiser(m,'v',28000,fev(12));
  payer(m,'p1',28000,fev(15),{direct:'A',solde:false});payer(m,'p2',5000,fev(20),{direct:'A'});
  if(opt.confirme!==false)confirmerOrdinaire(m,'co','p2');return m;
}
/** Oracle du cas B : retour lié de 280 €, retour ordinaire de 50 € (un apport), les deux paiements depuis le compte courant. */
export function gesteReliquat(depart=10000):Mon{
  const m=monde({facture:33000,depart});localiser(m,'v',28000,fev(12));retour(m,'r1',28000,fev(14));retour(m,'r2',5000,fev(19),false);
  payer(m,'p1',28000,fev(15),{solde:false});payer(m,'p2',5000,fev(20));return m;
}
/** Un dépôt ordinaire sur le livret A (reste libre → épargne, sans lien avec une provision). */
export const depot=(m:Mon,id:string,jour:number,montant=5000)=>dep(m,{id,date:fev(jour),montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
/** Les listes déplacements de toutes les périodes (opérations présentées à l'utilisateur). */
export const listes=(r:{periodes:{budgets:{deplacements:{liste:{id:string;de:{genre:string};vers:{genre:string}}[]}}}[]})=>r.periodes.flatMap(p=>p.budgets.deplacements.liste);
