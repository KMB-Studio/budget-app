// Mission V1.93, correctif D : « Confirmation devenue obsolète ». Écrit AVANT le code.
// Les attendus viennent de la décision 4 du cahier V1.93 (validée par Sylvain) : si les faits changent (notamment si la provision suffit finalement), signaler « à vérifier »,
// ne pas appliquer l'ancienne confirmation, demander une nouvelle vérification. Pas d'oubli silencieux. Le paiement réel reste enregistré, aucune nouvelle consommation sans preuve.
// Les attendus déjà validés (V1.92 : localisation future, annulée ou anticipée non confirmée ; paiement futur sans effet) ne sont pas touchés.
// Pour chaque cas : (1) le calcul est « à vérifier », (2) la facture réelle reste enregistrée par le calcul général, (3) la CONFIRMATION est la seule cause : sans elle le monde est calculé
// (ou garde le comportement précédent), (4) la confirmation n'est jamais appliquée en silence.
import {describe,expect,it} from 'vitest';
import {ajouterProvision2,calcul,compte,confirmer,confirmerOrdinaire,fev,general,livret,localiser,mixte,monde,payer,reliquat,type Calcul,type Mon} from './aides-paiement-v193';

const garde=(r:Calcul,motif:string|string[])=>{expect(r).toMatchObject({etat:'a-verifier',resultat:null});expect(Array.isArray(motif)?motif:[motif]).toContain((r as {motif:string}).motif);};
const MIXTE_INVALIDE='paiement-mixte-confirmation-invalide';
const ORDINAIRE_INVALIDE='paiement-ordinaire-confirmation-invalide';
/** Le paiement réel reste enregistré par le calcul général, et rien d'autre n'est refusé : seule la confirmation obsolète fait passer le calcul à « à vérifier ». */
function reste(m:Mon,sansConfirmation:((x:Mon)=>void)|undefined,total:number){
  expect(general(m).situationEpargne?.paiementsDirectsPeriode).toBe(total);
  if(sansConfirmation===undefined)return;
  const s=structuredClone(m);sansConfirmation(s);
  expect(calcul(s).etat==='calcule'||(calcul(s) as {motif?:string}).motif==='paiement-depasse-localisation').toBe(true);   // sans confirmation : calculé ou garde habituelle, jamais la confirmation
}
const sansMixte=(x:Mon)=>{x.ee.confirmationsPaiementMixte=[];};
const sansOrdinaire=(x:Mon)=>{x.ee.confirmationsPaiementOrdinaire=[];};

describe('V1.93 D : la confirmation d’un paiement devenue obsolète est signalée, jamais appliquée ni oubliée',()=>{
  it('D-1 : la provision suffit finalement (dotation relevée à 150 € : 300 € localisés, le paiement de 300 € est couvert) : l’ancienne confirmation de 20 € n’est pas appliquée, à vérifier',()=>{
    const m=monde({facture:30000,depart:10000,dotation:15000});localiser(m,'v',30000,fev(12));payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);
    garde(calcul(m),MIXTE_INVALIDE);reste(m,sansMixte,30000);
    // sans la confirmation obsolète : un paiement entièrement couvert par la réserve localisée, stock 400 → 100 €, aucune part ordinaire
    const s=structuredClone(m);sansMixte(s);const r=calcul(s);expect(r.etat).toBe('calcule');
    if(r.etat==='calcule'){expect(r.paiementsDirects).toMatchObject([{localise:30000,ordinaire:0}]);expect(compte(r.resultat).solde).toBe(10000);}
  });
  it('D-2 : la facture a baissé (280 € au lieu de 300 €) : le paiement n’a plus besoin d’ordinaire, confirmation obsolète, à vérifier',()=>{
    const m=mixte();m.ff.versements![0]!.montant=28000;
    garde(calcul(m),MIXTE_INVALIDE);
  });
  it('D-3 : la réserve localisée a été retirée avant le paiement (retour lié) : plus aucune part localisée, la confirmation de 20 € ne désigne plus rien, à vérifier',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,fev(12));
    m.bb.deplacements!.push({id:'r',date:fev(15),montant:28000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}});m.liens.push({mouvementId:'r',budgetId:'prov',sens:'retirer',dateEffet:fev(15)});
    payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);
    garde(calcul(m),[MIXTE_INVALIDE,'paiement-mixte-reserve-virtuelle']);
  });
  it('D-4 : le fait de paiement direct est supprimé (le versement reste) : la confirmation devient orpheline, à vérifier, jamais ignorée',()=>{
    const m=mixte();m.ee.paiementsDepuisEpargne=[];garde(calcul(m),'paiement-mixte-a-verifier');
  });
  it('D-5 : le paiement change de livret après la confirmation : confirmation obsolète, à vérifier ; le paiement réel reste enregistré',()=>{
    const m=mixte();m.ee.comptes!.push(livret('B',50000));m.ee.paiementsDepuisEpargne![0]!.compteId='B';
    garde(calcul(m),MIXTE_INVALIDE);reste(m,undefined,30000);                                        // le fait de paiement est sur un autre livret : d’autres gardes y répondent aussi sans confirmation
  });
  it('D-6 : la confirmation intégralement ordinaire (cas B) devient obsolète quand la provision suffit finalement (réserve relevée de 50 €) : à vérifier, jamais appliquée',()=>{
    const m=reliquat();m.bb.budgets.find(b=>b.id==='prov')!.dotations=[{dateEffet:'2027-01-01',montant:16500}];
    garde(calcul(m),['paiement-ordinaire-reserve-non-epuisee',ORDINAIRE_INVALIDE,'paiement-mixte-reserve-virtuelle']);reste(m,sansOrdinaire,33000);
  });
  it('D-7 : la confirmation ordinaire (cas B) devient obsolète quand le premier paiement change : le premier acompte est ramené à 200 € (80 € de réserve restent) : à vérifier',()=>{
    const m=reliquat();m.ff.versements![0]!.montant=20000;                                                                     // p1 : 200 € au lieu de 280 € : 80 € de réserve localisée restent
    garde(calcul(m),['paiement-ordinaire-reserve-non-epuisee',ORDINAIRE_INVALIDE,'paiement-depasse-localisation','paiement-mixte-reserve-virtuelle']);
  });
  it('D-8 : une confirmation mixte ne devient jamais une confirmation ordinaire (et inversement) quand les faits changent de nature : chacune reste refusée sur le paiement qui n’est pas de son espèce',()=>{
    const m=reliquat({confirme:false});confirmer(m,'cm','p2',5000);garde(calcul(m),MIXTE_INVALIDE);
    const v=mixte({confirme:false});confirmerOrdinaire(v,'co','pay');garde(calcul(v),ORDINAIRE_INVALIDE);
  });
  it('D-9 : deux confirmations pour le même paiement dont une obsolète : jamais choisie par le moteur, à vérifier',()=>{
    const m=mixte();confirmer(m,'cm2','pay',2000,{faiteLe:fev(19)});garde(calcul(m),MIXTE_INVALIDE);
    const r=reliquat();confirmerOrdinaire(r,'co2','p2',{faiteLe:fev(19)});garde(calcul(r),ORDINAIRE_INVALIDE);
  });
  it('D-10 : validé et conservé : paiement futur ou anticipé non confirmé = confirmation sans effet ; localisation future, annulée ou anticipée sur un paiement RÉEL = à vérifier (V1.92)',()=>{
    const futur=mixte({confirme:false});futur.ff.versements![0]!.dateReelle='2027-03-10';
    const sans=structuredClone(futur),avec=structuredClone(futur);confirmer(avec,'cm','pay',2000);expect(calcul(avec)).toEqual(calcul(sans));
    const annule=mixte();annule.bb.deplacements![0]!.annule=true;garde(calcul(annule),MIXTE_INVALIDE);
  });
  it('D-11 : une autre réserve du même livret est intacte quand la confirmation est obsolète : rien n’est consommé sans preuve (aucun résultat fiable)',()=>{
    const m=mixte();ajouterProvision2(m,3500);localiser(m,'v2',7000,fev(14),'A','prov2');m.ee.confirmationsPaiementMixte![0]!.montantOrdinaire=1999;
    const r=calcul(m);garde(r,MIXTE_INVALIDE);expect((r as {resultat:unknown}).resultat).toBeNull();
  });
});
