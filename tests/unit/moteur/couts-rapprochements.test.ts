import {describe,it,expect} from 'vitest';
import {calculerCoutsAnnuels,appliquerRapprochements,type FaitsMoteur,type FaitsBudgets,type DateCivile} from '../../../src/engine/index';
import {regle,mensuelle} from './aides';
const date='2026-12-23';
const cle='a@2027-01-15';
const facture=(id='a',jour:DateCivile='2027-01-15',montant=60000)=>({...regle(id,'charge','Facture fictive',montant,{type:'irreguliere',dates:[{date:jour}]}),categorie:'taxe'});
const f=():FaitsMoteur=>({debutSuivi:'2026-01-01',reglagesPeriode:[],regles:[facture()],completude:{charges:'complete'}});
const b=():FaitsBudgets=>({budgets:[]});
const v={id:'p',echeanceCle:null,dateReelle:'2026-12-20',montant:60000,nature:'charge' as const};
const d={id:'d',date:'2026-12-20',libelle:'Dépense fictive',parts:[{categorie:'taxe',montant:60000}]};
const calc=(ff=f(),bb=b())=>calculerCoutsAnnuels(ff,bb,date);
describe('R21/R-C12 : rattachements non décidés par le moteur',()=>{
  it('K13 : paiement semblable non rattaché, pas de coût certain, aucun fait modifié',()=>{
    const ff={...f(),versements:[v]},avant=JSON.stringify(ff);
    expect(calc(ff)).toMatchObject({etat:'partiel',coutAnnuel:null,borneInferieure:0,manques:[{cle,motif:'paiement-a-verifier'}],rapprochements:[{type:'versement',reference:'p',candidats:[cle]}]});
    expect(JSON.stringify(ff)).toBe(avant);
  });
  it('choix « distinct » conserve 600 € ; choix « rattacher » déduit le paiement véritable',()=>{
    const ff={...f(),versements:[v]};
    const distinct=appliquerRapprochements(ff,[{type:'versement',reference:'p',cle:null}]);
    expect(calc(distinct).coutAnnuel).toBe(60000);
    const lie=appliquerRapprochements(ff,[{type:'versement',reference:'p',cle}]);
    expect(calc(lie).coutAnnuel).toBe(0);
  });
  it('deux factures ressemblantes restent deux candidats et aucune dette n’est déduite arbitrairement',()=>{
    const ff={...f(),regles:[facture(),facture('b')],versements:[v]};
    expect(calc(ff)).toMatchObject({coutAnnuel:null,sousTotalConnu:0,rapprochements:[{candidats:[cle,'b@2027-01-15']}]});
  });
  it('nature différente, personne incompatible, montant ou date éloignés : aucun rapprochement K13',()=>{
    for(const autre of [{...v,nature:'revenu' as const},{...v,montant:100},{...v,dateReelle:'2026-04-20'}])expect(calc({...f(),versements:[autre]}).coutAnnuel).toBe(60000);
    const ff=f();ff.regles[0]!.personne='A';ff.versements=[{...v,personne:'B'}];
    expect(calc(ff).coutAnnuel).toBe(60000);
  });
  it('K14 : part de dépense ressemblante, corbeille ignorée, respect du choix distinct et du rattachement',()=>{
    const ff=f(),bb={...b(),depenses:[d]};
    expect(calc(ff,bb)).toMatchObject({coutAnnuel:null,rapprochements:[{type:'depense',reference:'d',candidats:[cle]}]});
    expect(calc(ff,{...bb,depenses:[{...d,supprimee:true}]}).coutAnnuel).toBe(60000);
    expect(calc({...ff,elementsDistincts:['d']},bb).coutAnnuel).toBe(60000);
    // Ce champ concerne les doublons entre dépenses, pas le rapprochement avec une échéance.
    expect(calc(ff,{...bb,depensesDistinctes:['d']}).coutAnnuel).toBeNull();
    expect(calc(ff,{...bb,depenses:[{...d,parts:[{...d.parts[0]!,echeanceCle:cle}]}]}).coutAnnuel).toBe(0);
  });
  it('K14 : catégorie différente exclue, catégorie absente permet comparaison montant/date seulement',()=>{
    expect(calc(f(),{...b(),depenses:[{...d,parts:[{categorie:'autre',montant:60000}]}]}).coutAnnuel).toBe(60000);
    expect(calc(f(),{...b(),depenses:[{...d,parts:[{categorie:null,montant:60000}]}]}).coutAnnuel).toBeNull();
  });
  it('K12 : changement de date de règle et paiement orphelin gardent la charge à vérifier',()=>{
    const ff={...f(),versements:[{...v,echeanceCle:'a@2027-01-12'}]};
    expect(calc(ff)).toMatchObject({coutAnnuel:null,rapprochements:[{type:'versement',reference:'p',candidats:[cle]}]});
  });
  it('K12 : statut substantiel orphelin à vérifier, statut complet seul ne crée pas une preuve',()=>{
    expect(calc({...f(),statuts:[{cle:'a@2027-01-12',montant:100}]})).toMatchObject({coutAnnuel:null,rapprochements:[{type:'statut',reference:'a@2027-01-12',candidats:[cle]}]});
    expect(calc({...f(),statuts:[{cle:'a@2027-01-12',complete:true}]}).coutAnnuel).toBe(60000);
  });
  it('déclaration anticipée non confirmée non rattachée : le doute persiste, même si sa date est passée',()=>{
    expect(calc({...f(),versements:[{...v,paiementAnticipe:{confirmation:null}}]}).coutAnnuel).toBeNull();
  });
  it('paiement ressemblant hors des douze mois mais à proximité de la dernière échéance',()=>{
    const ff={...f(),regles:[facture('a','2027-12-15')],versements:[{...v,dateReelle:'2028-01-10'}]};
    expect(calc(ff)).toMatchObject({coutAnnuel:null,rapprochements:[{candidats:['a@2027-12-15']}]});
  });
  it('les retards sont visibles séparément, sans être additionnés au prévisionnel annuel',()=>{
    const ff={...f(),regles:[facture('a','2026-12-01'),facture('b','2027-01-15',10000)],versements:[{...v,echeanceCle:'a@2026-12-01',montant:30000,dateReelle:'2026-11-25'}]};
    expect(calc(ff)).toMatchObject({coutAnnuel:10000,echeancesPasseesNonConfirmees:[{cle:'a@2026-12-01',date:'2026-12-01',payeConfirme:30000,restant:30000}]});
    expect(calc({...ff,versements:[{...ff.versements[0]!,montant:60000}]}).echeancesPasseesNonConfirmees).toEqual([]);
  });
  it('un solde du même montant qu’une saisie non rattachée doit rester à vérifier après un acompte',()=>{
    const ff={...f(),versements:[{...v,id:'acompte',echeanceCle:cle,montant:30000},{...v,montant:30000}]};
    expect(calc(ff)).toMatchObject({coutAnnuel:null,lignes:[{cle,payeConfirme:30000,restant:null}],rapprochements:[{type:'versement',reference:'p',candidats:[cle]}]});
    expect(calc({...ff,elementsDistincts:['p']}).coutAnnuel).toBe(30000);
    expect(calc({...ff,versements:[ff.versements[0]!,{...ff.versements[1]!,echeanceCle:cle}]}).coutAnnuel).toBe(0);
  });
  it('une dépense de 300 € ressemble au solde de la facture après acompte, sans déduire une seconde fois',()=>{
    const ff={...f(),versements:[{...v,echeanceCle:cle,montant:30000}]};
    expect(calc(ff,{...b(),depenses:[{...d,parts:[{categorie:'taxe',montant:30000}]}]})).toMatchObject({coutAnnuel:null,rapprochements:[{type:'depense',reference:'d',candidats:[cle]}]});
  });
  it('ticket non choisi contenant un montant qui ressemble à une charge : le doute survit au montant différent de la saisie',()=>{
    const saisie={...d,ticketId:'t',parts:[{categorie:'taxe',montant:100}]};
    const ticket={id:'t',date:'2026-12-20',parts:[{categorie:'taxe',montant:60000}]};
    expect(calc(f(),{...b(),depenses:[saisie],tickets:[ticket]})).toMatchObject({coutAnnuel:null,rapprochements:[{type:'ticket',reference:'t',candidats:[cle]}]});
    expect(calc(f(),{...b(),depenses:[saisie],tickets:[{...ticket,choix:'garder-ma-saisie'}]}).coutAnnuel).toBe(60000);
    expect(calc(f(),{...b(),depenses:[saisie],tickets:[{...ticket,choix:'prendre-le-ticket'}]})).toMatchObject({coutAnnuel:null,rapprochements:[{type:'depense',reference:'d',candidats:[cle]}]});
  });
  it('corriger la date prévue conserve la clé lorsqu’une saisie est comparée',()=>{
    const ff={...f(),statuts:[{cle,dateNominale:'2027-11-15'}],versements:[{...v,dateReelle:'2027-11-12'}]};
    expect(calc(ff)).toMatchObject({coutAnnuel:null,rapprochements:[{type:'versement',reference:'p',candidats:[cle]}]});
  });
  it('une facture passée encore suspecte d’être payée demeure signalée, sans contaminer le total des futures',()=>{
    const ff={...f(),regles:[facture('a','2026-12-01'),facture('b','2027-06-15',10000)],versements:[{...v,dateReelle:'2026-11-29'}]};
    expect(calc(ff)).toMatchObject({coutAnnuel:10000,echeancesPasseesNonConfirmees:[{cle:'a@2026-12-01',restant:null,motif:'paiement-a-verifier'}],rapprochements:[{reference:'p',candidats:['a@2026-12-01']}]});
  });
  it('jour approximatif de ce mois non qualifié de retard ; le drapeau accompagne chaque date',()=>{
    const r=mensuelle('r','charge','Charge fictive',1000,25,{jourInconnu:true,debut:'2026-12-01'});
    expect(calc({...f(),regles:[r]})).toMatchObject({echeancesPasseesNonConfirmees:[],lignes:expect.arrayContaining([expect.objectContaining({cle:'r@2026-12-01',jourApproximatif:true})])});
  });
});
