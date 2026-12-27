// Mission V1.93, correctif B : « Provision épuisée — paiement du reliquat par l'épargne ordinaire, après confirmation explicite ». Écrit AVANT le code.
// Les attendus viennent de la décision 2 du cahier V1.93 (validée par Sylvain) et des règles déjà validées (M4 : les dépenses passent avant les déplacements du même jour ; R7.7 ;
// jamais deux déductions du reste libre ; aucune autre réserve consommée), jamais d'une sortie du moteur. Données fictives, centimes exacts.
//
// Cas de la décision : facture de 330 €, réserve de 280 € localisée sur le livret et consommée par un premier paiement réel de 280 € ; 100 € ordinaires sur le même livret ;
// il reste 50 € à payer depuis le livret. Après CONFIRMATION EXPLICITE (nouveau fait, distinct de la confirmation « mixte » : ici le paiement est intégralement ordinaire) :
// un unique paiement, stock 100 → 50, une dépense supplémentaire de 50 €, aucune deuxième déduction du reste libre, aucun revenu artificiel, aucune autre réserve touchée.
// Sans confirmation : aucune attribution automatique, le chemin précédent est conservé tel quel (voir le test A2 ancien).
import {describe,expect,it} from 'vitest';
import {ajouterProvision2,calcul,compte,confirmer,confirmerOrdinaire,depot,fev,general,gesteReliquat,libres,lignes,listes,livret,localiser,mixte,monde,payer,prov,reliquat,retour,totalDepense,type Calcul,type Mon} from './aides-paiement-v193';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string,mouvementId?:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif,...(mouvementId===undefined?{}:{mouvementId})});
const juste=(r:ReturnType<typeof ok>['resultat'])=>expect(r.periodes.every(p=>p.budgets.equation==null||p.budgets.equation.juste)&&r.periodes.every(p=>p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
const INVALIDE='paiement-ordinaire-confirmation-invalide';
const NON_EPUISEE='paiement-ordinaire-reserve-non-epuisee';
const ORPHELINE='paiement-ordinaire-a-verifier';
const DISPONIBILITE='paiement-mixte-disponibilite-non-prouvee';
const P2='paiement-direct:pd-p2';

describe('V1.93 B : le reliquat de 50 € payé par l’épargne ordinaire quand la provision est épuisée',()=>{
  it('B-1 : cas de la décision : un unique paiement, stock 100 → 50 €, réserve nulle, une dépense de 50 € de plus, aucun faux virement',()=>{
    const m=reliquat(),avant=structuredClone(m);const r=ok(calcul(m));
    expect(r.paiementsDirects).toMatchObject([
      {versementId:'p1',date:fev(15),montant:28000,etat:'ventile',localise:28000,ordinaire:0},
      {versementId:'p2',date:fev(20),montant:5000,etat:'ventile',localise:0,ordinaire:5000,budgetId:'prov',compteId:'A'}]);
    expect(r.localisations).toEqual([]);
    expect(compte(r.resultat)).toMatchObject({solde:5000,reserve:0,libre:5000});                       // 100 + 280 − 280 − 50 = 50 €, tous ordinaires
    expect(r.resultat.situationEpargne).toMatchObject({misDeCotePeriode:28000,apportsPeriode:0,paiementsDirectsPeriode:33000,economiesPeriode:28000});   // R7.7 : ni apport ni économie négative
    expect(totalDepense(r.resultat,'prov')).toBe(33000);                                                // 280 + 50 : le reliquat n’est compté qu’une fois
    expect(prov(r.resultat,1)).toMatchObject({depense:33000,depassement:5000,restant:0});
    expect(listes(r.resultat)).toEqual([]);                                                              // aucun virement fictif
    expect(r.resultat.periodes[1]!.budgets.deplacements.couverturesParEpargne).toMatchObject([{date:fev(20),montant:5000}]);   // les 50 € ne pèsent pas deux fois sur le reste libre
    expect(m).toEqual(avant);juste(r.resultat);
  });
  it('B-2 : aucune deuxième déduction du reste libre : mêmes résultats budgétaires que le geste équivalent (retour lié 280 + retour ordinaire 50 + paiements courants), au centime',()=>{
    const r=ok(calcul(reliquat())),b=ok(calcul(gesteReliquat()));
    expect(libres(r.resultat)).toEqual(libres(b.resultat));expect(lignes(r.resultat)).toEqual(lignes(b.resultat));
    expect(compte(r.resultat).solde).toBe(compte(b.resultat).solde);
    expect(r.resultat.periodes[1]!.budgets.deplacements.couverturesParEpargne).toMatchObject([{date:fev(20),montant:5000,budgetId:'prov',compteId:'A',rendu:0}]);
    expect(r.resultat.periodes[1]!.budgets.deplacements.apportsEpargne).toBe(0);
  });
  it('B-3 : sans confirmation, aucune attribution automatique : V1.95 — « à vérifier » (le calcul d’avant débitait reste libre ET livret de 50 €, vu par le calcul général) ; la confirmation évite exactement cette double déduction de 50 €',()=>{
    // V1.95 (cahier V1.95, décision 2) : sans confirmation, le reliquat réel après épuisement démontré n'est plus présenté comme un calcul fiable
    garde(calcul(reliquat({confirme:false})),'paiement-ordinaire-a-confirmer');
    const sans=general(reliquat({confirme:false})),avec=ok(calcul(reliquat()));
    expect(sans.situationEpargne!.paiementsDirectsPeriode).toBe(33000);                                   // le paiement réel reste enregistré
    expect(sans.situationEpargne!.comptes.find(c=>c.id==='A')!.solde).toBe(5000);                        // le livret a bien perdu 50 € dans les deux cas
    sans.periodes.forEach(p=>expect('couverturesParEpargne' in p.budgets.deplacements).toBe(false));
    // la confirmation neutralise la double déduction : février 182,32 € (le calcul d'avant, conservé dans les preuves V1.93, affichait 132,32 € = 50 € de moins)
    expect(libres(avec.resultat).slice(0,3)).toEqual([18232,18232,32232]);
    // liste vide de confirmations = absence de confirmation
    const vide=reliquat({confirme:false});vide.ee.confirmationsPaiementOrdinaire=[];expect(calcul(vide)).toEqual(calcul(reliquat({confirme:false})));
  });
  it('B-4 : frontière au centime : 50,00 € ordinaires exactement suffisants (stock final nul) : calculé ; 49,99 € : à vérifier',()=>{
    const juste50=ok(calcul(reliquat({depart:5000})));
    expect(compte(juste50.resultat)).toMatchObject({solde:0,reserve:0,libre:0});expect(juste50.paiementsDirects).toMatchObject([{},{ordinaire:5000,localise:0}]);
    expect(juste50.resultat.periodes[1]!.budgets.deplacements.couverturesParEpargne).toMatchObject([{montant:5000}]);
    garde(calcul(reliquat({depart:4999})),'stock-ou-reserves-a-ventiler');
    garde(calcul(reliquat({depart:0})),'stock-ou-reserves-a-ventiler');
    // la facture réelle reste enregistrée malgré le refus
    expect(general(reliquat({depart:4999})).situationEpargne?.paiementsDirectsPeriode).toBe(33000);
  });
  it('B-5 : M4 — un dépôt ordinaire le jour même du paiement ne le finance pas (les dépenses passent avant les déplacements) ; la veille, il le finance',()=>{
    const memeJour=reliquat({depart:0});depot(memeJour,'e',20);
    garde(calcul(memeJour),DISPONIBILITE,P2);
    expect(general(memeJour).situationEpargne?.paiementsDirectsPeriode).toBe(33000);
    const veille=reliquat({depart:0});depot(veille,'e',19);
    const r=ok(calcul(veille));expect(compte(r.resultat).solde).toBe(0);expect(r.paiementsDirects).toMatchObject([{},{ordinaire:5000}]);
  });
  it('B-6 : réserve encore existante mais NON localisée sur le livret (140 € localisés sur 280 €) : jamais « épuisée », garde ; sans confirmation, comportement d’avant',()=>{
    const m=monde({facture:19000,depart:10000});localiser(m,'v',14000,fev(12));
    payer(m,'p1',14000,fev(15),{direct:'A',solde:false});payer(m,'p2',5000,fev(20),{direct:'A'});
    const sans=structuredClone(m);confirmerOrdinaire(m,'co','p2');
    garde(calcul(m),NON_EPUISEE,P2);
    expect(calcul(sans).etat).toBe('calcule');                                                            // chemin précédent intact
    expect(general(m).situationEpargne?.paiementsDirectsPeriode).toBe(19000);
  });
  it('B-7 : réserve localisée sur un AUTRE livret : jamais épuisée sur celui-ci, garde',()=>{
    const m=monde({facture:30000,depart:10000,comptes:['A','B']});localiser(m,'v',28000,fev(12),'B');payer(m,'p2',5000,fev(20),{direct:'A',solde:false});
    confirmerOrdinaire(m,'co','p2');garde(calcul(m),NON_EPUISEE,P2);
  });
  it('B-9 : une autre réserve du même livret (70 € de « prov2 ») n’est jamais consommée : stock 450 → 120 €, 70 € intacts ; stock insuffisant pour la couvrir : garde',()=>{
    const m=reliquat({depart:10000});ajouterProvision2(m,3500);localiser(m,'v2',7000,fev(14),'A','prov2');
    const r=ok(calcul(m));
    expect(r.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:7000}]);
    expect(compte(r.resultat)).toMatchObject({solde:12000,reserve:7000,libre:5000});
    expect(r.paiementsDirects).toMatchObject([{budgetId:'prov',localise:28000},{budgetId:'prov',localise:0,ordinaire:5000}]);
    juste(r.resultat);
    // les 50 € ne peuvent pas être pris dans la réserve de l’autre provision : 49,99 € d’ordinaire disponible seulement
    garde(calcul((()=>{const n=reliquat({depart:4999});ajouterProvision2(n,3500);localiser(n,'v2',7000,fev(14),'A','prov2');return n;})()),'stock-ou-reserves-a-ventiler');
  });
  it('B-10 : confirmation obsolète ou fausse (compte, date, montant, révision, provision, versement, jour de confirmation) : à vérifier, jamais appliquée ; le paiement réel reste enregistré',()=>{
    const cas:[string,(m:Mon)=>void][]=[
      ['compte du fait modifié',m=>{m.ee.comptes!.push(livret('B',50000));m.ee.paiementsDepuisEpargne![1]!.compteId='B';}],
      ['compte de la confirmation modifié',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.compteId='B';}],
      ['date du versement modifiée',m=>{m.ff.versements![1]!.dateReelle=fev(19);}],
      ['date de la confirmation modifiée',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.date=fev(19);}],
      ['montant du versement modifié',m=>{m.ff.versements![1]!.montant=5100;}],
      ['montant de la confirmation modifié',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.montant=4900;}],
      ['révision financière de la confirmation',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.revisionFinanciere=1;}],
      ['révision financière du versement',m=>{m.ff.versements![1]!.paiementAnticipe={confirmation:{faiteLe:fev(20),montant:5000,dateDuFait:fev(20),revisionFinanciere:1},revisionFinanciere:1};}],
      ['provision modifiée',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.budgetId='prov2';}],
      ['versement désigné modifié',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.versementId='autre';}],
      ['confirmée avant la date du paiement',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.faiteLe=fev(19);}],
      ['confirmée après la date du calcul',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.faiteLe='2027-03-01';}],
      ['date de confirmation mal formée',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.faiteLe='2027-02-25x';}],
      ['montant nul ou négatif',m=>{m.ee.confirmationsPaiementOrdinaire![0]!.montant=0;}],
    ];
    for(const [nom,modifier] of cas){
      const m=reliquat();modifier(m);const r=calcul(m);
      expect(r,nom).toMatchObject({etat:'a-verifier',resultat:null});
      expect((r as {motif:string}).motif,nom).toBe(INVALIDE);
      expect(general(m).situationEpargne?.paiementsDirectsPeriode,nom).toBeGreaterThan(0);
    }
    // la même confirmation, avec la révision financière du versement recopiée, redevient valide
    const m=reliquat({confirme:false});m.ff.versements![1]!.paiementAnticipe={confirmation:{faiteLe:fev(20),montant:5000,dateDuFait:fev(20),revisionFinanciere:1},revisionFinanciere:1};
    confirmerOrdinaire(m,'co','p2');expect(ok(calcul(m)).paiementsDirects).toMatchObject([{},{ordinaire:5000}]);
  });
  it('B-11 : confirmation orpheline (aucun fait de paiement), doublon, identifiant réutilisé, confirmation mixte ET ordinaire sur le même paiement : jamais appliquée',()=>{
    const o=reliquat({confirme:false});confirmerOrdinaire(o,'co','p2',{paiementId:'pd-inconnu'});garde(calcul(o),ORPHELINE);
    const d=reliquat();confirmerOrdinaire(d,'co2','p2');garde(calcul(d),INVALIDE);
    const i=reliquat();confirmerOrdinaire(i,'co','p2');expect(()=>calcul(i)).toThrow();
    const f=monde({facture:33000});f.ee.confirmationsPaiementOrdinaire=[{id:'x'},{id:'x'}] as never;expect(()=>calcul(f)).toThrow();
    const deux=reliquat();confirmer(deux,'cm','p2',2000);garde(calcul(deux),INVALIDE);
  });
  it('B-12 : ancienne confirmation MIXTE devenue obsolète ≠ nouvelle confirmation intégralement ordinaire : une confirmation mixte sur le reliquat (ordinaire ≤ ou = montant) reste refusée, jamais convertie',()=>{
    for(const part of [5000,2000,0]){
      const m=reliquat({confirme:false});confirmer(m,'cm','p2',part);
      garde(calcul(m),'paiement-mixte-confirmation-invalide');
    }
    // une confirmation ordinaire n’est pas non plus une confirmation mixte : sur le cas validé 280 + 20, elle est refusée (la réserve localisée existe encore)
    const v=mixte({confirme:false});confirmerOrdinaire(v,'co','pay');garde(calcul(v),INVALIDE);
    // une confirmation ordinaire portant un champ de confirmation mixte n’est pas une confirmation ordinaire
    const x=reliquat();(x.ee.confirmationsPaiementOrdinaire![0] as unknown as Record<string,unknown>).montantOrdinaire=5000;garde(calcul(x),INVALIDE);
  });
  it('B-13 : la provision suffit finalement (dotation relevée de 50 € : la réserve de la provision n’est plus épuisée) : la confirmation devient obsolète, à vérifier, jamais appliquée',()=>{
    const m=reliquat();m.bb.budgets.find(b=>b.id==='prov')!.dotations=[{dateEffet:'2027-01-01',montant:16500}];            // 330 € de réserve au lieu de 280 € : 50 € existent encore au second paiement
    const r=calcul(m);expect(r).toMatchObject({etat:'a-verifier',resultat:null});
    expect(['paiement-ordinaire-reserve-non-epuisee','paiement-mixte-reserve-virtuelle',INVALIDE]).toContain((r as {motif:string}).motif);
    expect(general(m).situationEpargne?.paiementsDirectsPeriode).toBe(33000);
  });
  it('B-14 : deux paiements le même jour : l’ordre est inconnu, la réserve de la veille n’est pas épuisée : garde',()=>{
    const m=monde({facture:33000,depart:10000});localiser(m,'v',28000,fev(12));
    payer(m,'p1',28000,fev(20),{direct:'A',solde:false});payer(m,'p2',5000,fev(20),{direct:'A'});confirmerOrdinaire(m,'co','p2');
    garde(calcul(m),NON_EPUISEE,P2);
  });
  it('B-15 : sans aucune localisation (aucun lien) : une confirmation d’un paiement réel ne s’applique à rien, à vérifier ; paiement futur ou anticipé non confirmé : sans effet',()=>{
    const m=monde({facture:33000,depart:10000});payer(m,'p1',28000,fev(15),{direct:'A',solde:false});payer(m,'p2',5000,fev(20),{direct:'A'});confirmerOrdinaire(m,'co','p2');
    garde(calcul(m),INVALIDE);
    for(const cas of ['futur','anticipe'] as const){
      const base=reliquat({confirme:false});
      if(cas==='futur')base.ff.versements![1]!.dateReelle='2027-03-10';
      else base.ff.versements![1]!.paiementAnticipe={confirmation:null};
      const sans=structuredClone(base),avec=structuredClone(base);confirmerOrdinaire(avec,'co','p2');
      expect(calcul(avec),cas).toEqual(calcul(sans));
    }
  });
  it('B-16 : ordre de saisie indifférent ; entrées jamais modifiées',()=>{
    const m=reliquat();const avant=structuredClone(m),a=ok(calcul(m)),i=structuredClone(m);
    expect(a.resultat.periodes[1]!.budgets.deplacements.couverturesParEpargne).toMatchObject([{montant:5000}]);
    i.bb.deplacements!.reverse();i.liens.reverse();i.ff.versements!.reverse();i.ee.paiementsDepuisEpargne!.reverse();i.ee.confirmationsPaiementOrdinaire!.reverse();
    expect(ok(calcul(i))).toEqual(a);expect(m).toEqual(avant);
  });
  it('B-17 : ne s’étend pas à une facture non provisionnée ni à un paiement qui aurait encore une réserve à consommer',()=>{
    // facture non provisionnée : la confirmation ne désigne aucune provision, elle ne s’applique à rien
    const m=monde({facture:30000,depart:10000});m.bb.liensProvisions=[{id:'p',echeanceCle:m.cle,mode:'non-provisionnee'}];
    payer(m,'p2',5000,fev(20),{direct:'A'});confirmerOrdinaire(m,'co','p2');
    garde(calcul(m),INVALIDE);
    // paiement de 50 € alors que la réserve localisée de 280 € existe encore : pas épuisée, la confirmation ordinaire est refusée
    const n=monde({facture:30000,depart:10000});localiser(n,'v',28000,fev(12));payer(n,'p',5000,fev(20),{direct:'A',solde:false});confirmerOrdinaire(n,'co','p');
    garde(calcul(n),INVALIDE);
  });
  it('B-18 : plusieurs acomptes avant le reliquat (100 € puis 180 € de réserve, puis 50 €) : seul le dernier est confirmé ordinaire, historique conservé, rien de payé ni consommé deux fois',()=>{
    const m=monde({facture:33000,depart:10000});localiser(m,'v',28000,fev(5));
    payer(m,'p1',10000,fev(8),{direct:'A',solde:false});payer(m,'p2',18000,fev(12),{direct:'A',solde:false});payer(m,'p3',5000,fev(20),{direct:'A'});confirmerOrdinaire(m,'co','p3');
    const r=ok(calcul(m));
    expect(r.paiementsDirects).toMatchObject([{versementId:'p1',localise:10000,ordinaire:0},{versementId:'p2',localise:18000,ordinaire:0},{versementId:'p3',localise:0,ordinaire:5000}]);
    expect(compte(r.resultat)).toMatchObject({solde:5000,reserve:0});expect(totalDepense(r.resultat,'prov')).toBe(33000);
    expect(r.resultat.periodes[1]!.budgets.deplacements.couverturesParEpargne).toMatchObject([{date:fev(20),montant:5000}]);   // seul le reliquat est couvert par l’ordinaire
    juste(r.resultat);
  });
});

// ── Compléments ajoutés APRÈS le code (mutants survivants de la campagne de mutations).
describe('V1.93 B (compléments, ajoutés après le code) : réserve de l’après-paiement, localisation inconnue, orpheline sans lien, jour de confirmation',()=>{
  it('B-19 : une somme versée à la provision le jour même du paiement la laisse non nulle APRÈS le paiement : jamais « épuisée » (la veille nulle ne suffit pas)',()=>{
    const m=reliquat();m.bb.deplacements!.push({id:'ap',date:fev(20),montant:7000,de:{genre:'reste-libre'},vers:{genre:'budget',budgetId:'prov'}});
    garde(calcul(m),NON_EPUISEE,P2);
    // sans cette somme, le même monde est calculé
    ok(calcul(reliquat()));
  });
  it('B-20 : aucune localisation de cette provision sur ce livret : la confirmation ne s’applique pas (garde) ; sans aucune localisation observable de la provision, la réserve n’est jamais jugée épuisée',()=>{
    // (a) la provision n'est localisée nulle part : sa réserve n'est pas observée, jamais « épuisée » (le paiement du compte courant a pourtant consommé la réserve)
    const a=monde({facture:33000,depart:10000});ajouterProvision2(a,3500);localiser(a,'v2',7000,fev(14),'A','prov2');
    payer(a,'p1',28000,fev(15),{solde:false});payer(a,'p2',5000,fev(20),{direct:'A'});confirmerOrdinaire(a,'co','p2');
    garde(calcul(a),NON_EPUISEE,P2);expect(general(a).situationEpargne?.paiementsDirectsPeriode).toBe(5000);
    // (b) la provision a été localisée sur un AUTRE livret puis retirée : réserve observée et nulle, mais aucune trace de localisation sur CE livret : question posée à Sylvain, garde
    const b=monde({facture:33000,depart:10000,comptes:['A','B']});localiser(b,'v',28000,fev(12),'B');retour(b,'r1',28000,fev(14),true,'B');
    payer(b,'p1',28000,fev(15),{solde:false});payer(b,'p2',5000,fev(20),{direct:'A'});confirmerOrdinaire(b,'co','p2');
    garde(calcul(b),INVALIDE,P2);
  });
  it('B-21 : confirmation orpheline quand aucun lien de localisation n’existe : « à vérifier », jamais ignorée',()=>{
    const m=reliquat({confirme:false});m.liens=[];confirmerOrdinaire(m,'co','p2',{paiementId:'pd-inconnu'});
    garde(calcul(m),ORPHELINE);
  });
  it('B-22 : la confirmation peut être faite le jour du calcul même (limite incluse) ; un jour de plus : refusée',()=>{
    const m=reliquat({confirme:false});confirmerOrdinaire(m,'co','p2',{faiteLe:'2027-02-28'});
    expect(ok(calcul(m)).paiementsDirects).toMatchObject([{},{ordinaire:5000}]);
    const n=reliquat({confirme:false});confirmerOrdinaire(n,'co','p2',{faiteLe:'2027-03-01'});garde(calcul(n),INVALIDE);
  });
});
