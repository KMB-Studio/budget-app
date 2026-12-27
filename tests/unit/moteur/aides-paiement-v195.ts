// Aides de la mission V1.95 (quatre décisions complémentaires du paiement mixte). Ce fichier n'est pas un test : il complète `aides-paiement-v193.ts` sans le modifier.
// Monde fictif, centimes exacts. Une facture, une provision « prov » qui réserve 140,00 € par période (280,00 € à la mi-février).
import type {AttributionRemboursement,DestinationRemboursement} from '../../../src/engine/index';
import {ajouterProvision2,confirmer,confirmerOrdinaire,fev,localiser,monde,payer,retour,type Mon} from './aides-paiement-v193';

export * from './aides-paiement-v193';

/** Un remboursement reçu à une date quelconque (jour de février ou date complète), lié à la facture payée. */
export const rb=(m:Mon,id:string,date:string,montant:number)=>{(m.bb.remboursements??=[]).push({id,date,montant,echeanceCle:m.cle});return m;};
/** Date complète d'un jour de mars 2027. */
export const mars=(jour:number)=>`2027-03-${String(jour).padStart(2,'0')}`;
/** Le calcul est fait « le 10 mars » : février est une période passée et close. */
export const AU10MARS={jusquau:'2027-12-31',aujourdhui:'2027-03-10'};
/** Paiement mixte PARTIEL (acompte) : facture de 600,00 €, 280,00 € de réserve localisée, premier acompte de 300,00 € = 280 + 20 confirmés ; 300,00 € restent à payer. */
export function mixteAcompte():Mon{
  const m=monde({facture:60000,dotation:14000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'p1',30000,fev(20),{direct:'A',solde:false});confirmer(m,'cm','p1',2000);return m;
}
/** Le geste équivalent de l'acompte : retour lié de 280 €, retour ordinaire de 20 €, premier acompte payé depuis le compte courant. */
export function gesteAcompte():Mon{
  const m=monde({facture:60000,depart:10000,dotation:14000});localiser(m,'v',28000,fev(12));retour(m,'r1',28000,fev(18));retour(m,'r2',2000,fev(19),false);payer(m,'p1',30000,fev(20),{solde:false});return m;
}

/**
 * Le fait EXPLICITE (correctif C) « ce remboursement a été réellement perçu sur ce compte », recopié des faits courants (instantané : date, montant, identité, révision).
 * `compteId` : l'identifiant d'un livret, ou `null` pour le compte courant. `sur` écrase un champ pour les cas obsolètes ou faux.
 */
export function destination(m:Mon,id:string,remboursementId:string,compteId:string|null,sur:Partial<DestinationRemboursement>={}):DestinationRemboursement{
  const r=m.bb.remboursements!.find(x=>x.id===remboursementId)!;
  const d:DestinationRemboursement={id,remboursementId,destination:compteId===null?{genre:'courant'}:{genre:'epargne',compteId},date:r.date,montant:r.montant,
    echeanceCle:r.echeanceCle??null,...(r.depenseIds===undefined?{}:{depenseIds:[...r.depenseIds]}),faiteLe:r.date,
    ...(r.paiementAnticipe?.revisionFinanciere===undefined?{}:{revisionFinanciere:r.paiementAnticipe.revisionFinanciere}),...sur};
  (m.ee.destinationsRemboursement??=[]).push(d);return d;
}
/** Le cas validé (A) avec DEUX livrets : A (100 € ordinaires, 280 € localisés, paie 300 €, 20 € ordinaires confirmés) et B (100 € ordinaires, jamais touché). Stock au 10 mars : A 80,00 €, B 100,00 €. */
export function mixteDeuxLivrets():Mon{
  const m=monde({facture:30000,depart:10000,comptes:['A','B']});localiser(m,'v',28000,fev(12));payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);return m;
}
/** Le cas validé (A) plus une SECONDE provision (75,00 € par période) dont 150,00 € sont localisés sur le même livret A le 14 février et jamais consommée : A garde 150,00 € réservés. Stock au 10 mars : A 230,00 €. */
export function mixteAutreReserve():Mon{
  const m=monde({facture:30000,depart:10000});ajouterProvision2(m,7500);localiser(m,'v',28000,fev(12));localiser(m,'v2',15000,fev(14),'A','prov2');payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);return m;
}
/** Fige un objet en profondeur : toute écriture du moteur dans ses entrées lève une erreur. */
export function figer<T>(x:T):T{if(x!==null&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x as object))figer(v);}return x;}

/**
 * Correctif D. Une facture de 600,00 € dont la provision (140,00 € par période) est localisée pour moitié sur A (10 février) et pour moitié sur B (11 février) :
 * p1 140,00 € depuis A (entièrement localisé), p2 170,00 € depuis B (140,00 € localisés + 30,00 € d'épargne ordinaire confirmés), p3 50,00 € depuis A (réserve épuisée, 50,00 € ordinaires confirmés).
 * Financement : 280,00 € de provision, 80,00 € d'épargne ordinaire (B 30,00 € le 20 février, A 50,00 € le 22 février). Stocks au 28 février : A 150,00 €, B 170,00 €.
 */
export function deuxLivretsCouverts(opt:{p3Jour?:number}={}):Mon{
  const m=monde({facture:60000,dotation:14000,depart:20000,comptes:['A','B']});localiser(m,'v1',14000,fev(10));localiser(m,'v2',14000,fev(11),'B');
  payer(m,'p1',14000,fev(15),{direct:'A',solde:false});
  payer(m,'p2',17000,fev(20),{direct:'B',solde:false});confirmer(m,'cm','p2',3000);
  payer(m,'p3',5000,fev(opt.p3Jour??22),{direct:'A',solde:false});confirmerOrdinaire(m,'co','p3');return m;
}
/** Le même financement ordinaire mais sur UN SEUL livret : 280,00 € localisés sur A, p1 300,00 € depuis A (20,00 € ordinaires confirmés), p3 50,00 € depuis A (ordinaires confirmés). Couvertures : A 20,00 € (20 février) et A 50,00 € (22 février). */
export function memeCompteCouvert():Mon{
  const m=monde({facture:60000,dotation:14000,depart:20000});localiser(m,'v',28000,fev(12));
  payer(m,'p1',30000,fev(20),{direct:'A',solde:false});confirmer(m,'cm','p1',2000);
  payer(m,'p3',5000,fev(22),{direct:'A',solde:false});confirmerOrdinaire(m,'co','p3');return m;
}
/**
 * Le fait EXPLICITE (correctif D) « la part ORDINAIRE de ce remboursement rend ces montants à l'épargne ordinaire de ces livrets » : une preuve par livret, jamais par ordre des paiements.
 * Même instantané du remboursement que la destination ; `sur` écrase un champ.
 */
export function attribuer(m:Mon,id:string,remboursementId:string,parts:Record<string,number>,sur:Partial<AttributionRemboursement>={}):AttributionRemboursement{
  const r=m.bb.remboursements!.find(x=>x.id===remboursementId)!;
  const a:AttributionRemboursement={id,remboursementId,parts:Object.entries(parts).map(([compteId,montant])=>({compteId,montant})),date:r.date,montant:r.montant,
    echeanceCle:r.echeanceCle??null,...(r.depenseIds===undefined?{}:{depenseIds:[...r.depenseIds]}),faiteLe:r.date,
    ...(r.paiementAnticipe?.revisionFinanciere===undefined?{}:{revisionFinanciere:r.paiementAnticipe.revisionFinanciere}),...sur};
  (m.ee.attributionsRemboursement??=[]).push(a);return a;
}
