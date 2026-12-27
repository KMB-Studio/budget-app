import {describe,expect,it} from 'vitest';
import {calcul,compte,confirmer,dep,fev,localiser,monde,payer} from './aides-paiement-mixte';

function scenario(depart=0) {
  const m=monde({facture:30000,depart});
  localiser(m,'reserve',28000,fev(12));
  payer(m,'pay',30000,fev(20),{direct:'A'});
  confirmer(m,'cm','pay',2000);
  return m;
}
describe('Relecture indépendante : preuve chronologique et confirmation périmée',()=>{
  it('D1 : versement ordinaire le jour du paiement, stock la veille insuffisant, ordre non prouvé : à vérifier',()=>{
    const m=scenario();
    // 280 € de stock au début du 20/02, la dépense de 300 € précède les déplacements (M4).
    // L'ajout d'un virement non ordonné de 20 € ce jour ne prouve pas sa disponibilité avant paiement.
    dep(m,{id:'entree',date:fev(20),montant:2000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
    const r=calcul(m);
    console.log('D1',JSON.stringify(r.etat==='calcule'?{etat:r.etat,solde:compte(r.resultat).solde,paiements:r.paiementsDirects}:r));
    expect(r.etat).toBe('a-verifier');
  });
  it('D2 : même versement ordinaire la veille, preuve suffisante : stock final nul et paiement mixte démontré',()=>{
    const m=scenario();
    dep(m,{id:'entree',date:fev(19),montant:2000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
    const r=calcul(m);
    expect(r.etat).toBe('calcule');
    if(r.etat==='calcule'){expect(compte(r.resultat).solde).toBe(0);expect(r.paiementsDirects).toMatchObject([{localise:28000,ordinaire:2000}]);}
  });
  it('D3 : suppression du lien de localisation après confirmation réelle : confirmation non applicable, à signaler',()=>{
    const m=scenario(10000); m.liens=[];
    const r=calcul(m);
    console.log('D3',JSON.stringify(r.etat==='calcule'?{etat:r.etat,solde:compte(r.resultat).solde,paiements:r.paiementsDirects,avis:r.resultat.situationEpargne?.avertissements}:r));
    expect(r.etat).toBe('a-verifier');
  });
  it('D4 : identifiant de confirmation orphelin et absence de localisation : à signaler aussi',()=>{
    const m=scenario(10000); m.liens=[]; m.ee.confirmationsPaiementMixte![0]!.paiementId='orphelin';
    const r=calcul(m);
    console.log('D4',r.etat);
    expect(r.etat).toBe('a-verifier');
  });
});
