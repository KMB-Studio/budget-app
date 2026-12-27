// Mission V1.90 : paiement MIXTE d'une facture depuis un livret (réserve localisée + épargne ordinaire du même livret).
// Écrit AVANT le code. Les attendus viennent de la décision du cahier V1.90 validée par Sylvain (« oui »), de V1.79 (L12/L13), de R7/R8/R9.3/M10
// et de la mission du 27 décembre, jamais d'une sortie du moteur. Données fictives, centimes exacts.
//
// Cas validé : réserve localisée 280,00 € + épargne ordinaire 100,00 € sur le MÊME livret, facture réelle de 300,00 € ; KOMBIEN propose de couvrir 20,00 €
// par l'épargne ordinaire ; après CONFIRMATION EXPLICITE : paiement de 300,00 € compté une fois, stock 380 → 80, réserve 280 → 0, ordinaire 100 → 80,
// aucune autre réserve consommée, aucune double déduction du reste libre, aucun revenu fictif.
//
// Oracle indépendant du nouveau code : « retour lié de la réserve (280 €) + retour ordinaire (20 €, un apport) + paiement depuis le compte courant »,
// mécanique E1 déjà validée, SANS aucun nouveau fait. Les flux physiques diffèrent (le retour est un apport ; le paiement direct n'en est pas un, R7.7).
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargne,calculerBilansAvecEpargneEtMisesDeCote,type LienMiseDeCoteProvision} from '../../../src/engine/index';
import {ajouterProvision2,calcul,compte,confirmer,dep,fev,general,libres,lignes,livret,localiser,monde,O,payer,prov,retour,temoin,totalDepense,type Calcul,type Mon} from './aides-paiement-mixte';
import {confirmerOrdinaire} from './aides-paiement-v193';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const juste=(r:ReturnType<typeof calculerBilansAvecEpargne>)=>expect(r.periodes.every(p=>p.budgets.equation==null||p.budgets.equation.juste)&&r.periodes.every(p=>p.fiabiliteDetaillee.trois.termes.juste)).toBe(true);
const garde=(r:Calcul,motif:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif});
const CONFIRMATION_INVALIDE='paiement-mixte-confirmation-invalide';

/** Le cas validé : 100,00 € d'épargne ordinaire au 1er janvier, 280,00 € de réserve localisés le 12 février, facture de 300,00 € payée le 20 février depuis le livret. */
function valide(opt:{confirme?:boolean;depart?:number}={}):Mon{
  const m=monde({facture:30000,depart:opt.depart??10000});localiser(m,'v',28000,fev(12));payer(m,'pay',30000,fev(20),{direct:'A'});
  if(opt.confirme!==false)confirmer(m,'cm','pay',2000);return m;
}
/** Oracle : même monde décrit SANS nouveau fait, par des gestes déjà validés (retour lié de 280 €, retour ordinaire de 20 €, paiement depuis le compte courant). */
function reference(depart=10000,facture=30000):Mon{
  const m=monde({facture,depart});localiser(m,'v',28000,fev(12));retour(m,'r1',28000,fev(18));retour(m,'r2',facture-28000,fev(19),false);payer(m,'pay',facture,fev(20));return m;
}

describe('Paiement mixte : le cas validé (280 € de réserve + 100 € ordinaires, facture de 300 €)',()=>{
  it('M1 : après confirmation, un seul paiement de 300 €, stock 380 → 80 €, réserve 280 → 0, ordinaire 100 → 80',()=>{
    const m=valide(),avant=structuredClone(m);const r=ok(calcul(m));
    expect(r.ventilations).toMatchObject([{mouvementId:'v',etat:'ventile',localise:28000,ordinaire:0}]);
    expect(r.paiementsDirects).toHaveLength(1);                                                       // un seul paiement, jamais deux
    expect(r.paiementsDirects).toMatchObject([{versementId:'pay',budgetId:'prov',compteId:'A',date:fev(20),montant:30000,etat:'ventile',localise:28000,ordinaire:2000}]);
    expect(r.localisations).toEqual([]);                                                              // réserve 280 → 0
    expect(compte(r.resultat)).toMatchObject({solde:8000,reserve:0,libre:8000});                       // stock 380 → 80, dont 80 d'ordinaire
    expect(r.resultat.situationEpargne).toMatchObject({misDeCotePeriode:28000,apportsPeriode:0,paiementsDirectsPeriode:30000,economiesPeriode:28000});
    // la facture consomme sa provision UNE fois (300 €), le dépassement de 20 € est celui de la ligne de budget, rien n'est compté deux fois
    expect(prov(r.resultat,1)).toMatchObject({depense:30000,depassement:2000,restant:0});
    expect(totalDepense(r.resultat,'prov')).toBe(30000);
    expect(m).toEqual(avant);juste(r.resultat);                                                       // aucun fait d'entrée muté
  });
  it('M2 : mêmes résultats budgétaires que le geste équivalent (retour lié + retour ordinaire + paiement courant), flux physiques distincts',()=>{
    const r=ok(calcul(valide())),b=ok(calcul(reference()));
    expect(libres(r.resultat)).toEqual(libres(b.resultat));expect(lignes(r.resultat)).toEqual(lignes(b.resultat));
    expect(compte(r.resultat).solde).toBe(compte(b.resultat).solde);expect(compte(r.resultat).solde).toBe(8000);
    expect(r.localisations).toEqual(b.localisations);
    // le geste équivalent déplace 300 € vers le reste libre (apports) ; le paiement direct n'est JAMAIS un apport (R7.7 inchangé)
    expect(b.resultat.situationEpargne?.apportsPeriode).toBe(30000);expect(r.resultat.situationEpargne?.apportsPeriode).toBe(0);
  });
  it('M3 : pas de double déduction ni de revenu fictif : le libre ne diffère du paiement depuis le compte courant que du seul dépassement de 20 €, une fois',()=>{
    const r=ok(calcul(valide()));
    const courant=monde({facture:30000,depart:10000});payer(courant,'pay',30000,fev(20));        // facture payée depuis le compte courant, rien de localisé
    const t=general(courant);
    const attendu=libres(t).map((x,i)=>i===1&&x!==null?x+2000:x);                                      // février seul : le dépassement n'a pas été payé par le compte courant
    expect(libres(r.resultat)).toEqual(attendu);
    // jamais +300 € ni +280 € de revenu : l'écart total avec le compte courant est exactement 20,00 €
    const ecart=libres(r.resultat).map((x,i)=>x===null||libres(t)[i]===null?0:x-libres(t)[i]!).reduce((s,x)=>s+x,0);
    expect(ecart).toBe(2000);
  });
  it('M4 : sans confirmation (absente, liste vide, refusée) : aucun usage de l’ordinaire, la garde actuelle est conservée, la facture reste enregistrable',()=>{
    const m=valide({confirme:false});
    garde(calcul(m),'paiement-depasse-localisation');
    const vide=structuredClone(m);vide.ee.confirmationsPaiementMixte=[];
    expect(calcul(vide)).toEqual(calcul(m));
    const g=general(m);expect(g.situationEpargne?.paiementsDirectsPeriode).toBe(30000);            // le paiement réel est bien enregistré, sans scission automatique
    expect(g.periodes.length).toBeGreaterThan(0);
  });
  it('M5 : confirmation incomplète : jamais d’usage de l’ordinaire (garde explicite), la facture reste enregistrable',()=>{
    for(const champ of ['montantOrdinaire','faiteLe','budgetId','compteId','paiementId','versementId','date','montant'] as const){
      const m=valide({confirme:false});confirmer(m,'cm','pay',2000);delete (m.ee.confirmationsPaiementMixte![0] as unknown as Record<string,unknown>)[champ];
      // sans l'identifiant du paiement, la confirmation ne désigne aucun paiement : signalée, jamais ignorée en silence
      garde(calcul(m),champ==='paiementId'?'paiement-mixte-a-verifier':CONFIRMATION_INVALIDE);expect(general(m).situationEpargne?.paiementsDirectsPeriode,champ).toBe(30000);
    }
  });
  it('M6 : montant confirmé faux (19,99 €, 20,01 €, zéro, négatif, la facture entière, non entier) : refusé, jamais arrondi ni adapté',()=>{
    for(const faux of [1999,2001,0,-2000,30000,28000,2000.5,Number.NaN]){
      const m=valide({confirme:false});confirmer(m,'cm','pay',faux);garde(calcul(m),CONFIRMATION_INVALIDE);
    }
  });
  it('M6b : confirmation de zéro ou de la totalité sur un paiement qui n’en a pas besoin : refusée (la part ordinaire est strictement entre 0 et le montant)',()=>{
    const m=monde({facture:28000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'pay',28000,fev(20),{direct:'A'});
    for(const part of [0,28000,1,-1]){const c=structuredClone(m);confirmer(c,'cm','pay',part);garde(calcul(c),CONFIRMATION_INVALIDE);}
  });
  it('M7 : confirmation obsolète : compte, date, montant, révision financière, facture, provision ou paiement modifiés après coup',()=>{
    const cas:[string,(m:Mon)=>void][]=[
      ['compte du fait modifié',m=>{m.ee.comptes!.push(livret('B',50000));m.ee.paiementsDepuisEpargne![0]!.compteId='B';}],
      ['compte de la confirmation modifié',m=>{m.ee.confirmationsPaiementMixte![0]!.compteId='B';}],
      ['date du versement modifiée',m=>{m.ff.versements![0]!.dateReelle=fev(19);}],
      ['date de la confirmation modifiée',m=>{m.ee.confirmationsPaiementMixte![0]!.date=fev(19);}],
      ['montant du versement modifié',m=>{m.ff.versements![0]!.montant=30100;}],
      ['montant de la confirmation modifié',m=>{m.ee.confirmationsPaiementMixte![0]!.montant=29900;}],
      ['révision financière de la confirmation',m=>{m.ee.confirmationsPaiementMixte![0]!.revisionFinanciere=1;}],
      ['révision financière du versement',m=>{m.ff.versements![0]!.paiementAnticipe={confirmation:{faiteLe:fev(20),montant:30000,dateDuFait:fev(20),revisionFinanciere:1},revisionFinanciere:1};}],
      ['provision modifiée',m=>{m.ee.confirmationsPaiementMixte![0]!.budgetId='prov2';}],
      ['versement désigné modifié',m=>{m.ee.confirmationsPaiementMixte![0]!.versementId='autre';}],
      ['confirmée avant la date du paiement',m=>{m.ee.confirmationsPaiementMixte![0]!.faiteLe=fev(19);}],
      ['confirmée après la date du calcul',m=>{m.ee.confirmationsPaiementMixte![0]!.faiteLe='2027-03-01';}],
      ['date de confirmation mal formée',m=>{m.ee.confirmationsPaiementMixte![0]!.faiteLe='2027-02-25x';}],
    ];
    for(const [nom,modifier] of cas){
      const m=valide();modifier(m);const r=calcul(m);
      expect(r,nom).toMatchObject({etat:'a-verifier',resultat:null});                                 // jamais un chiffre fiable avec une confirmation périmée
      expect((r as {motif:string}).motif,nom).toBe(CONFIRMATION_INVALIDE);
      expect(general(m).situationEpargne?.paiementsDirectsPeriode,nom).toBeGreaterThan(0);          // la facture réelle reste enregistrable
    }
    // la même confirmation, avec la révision financière du versement recopiée, redevient valide
    const m=valide({confirme:false});m.ff.versements![0]!.paiementAnticipe={confirmation:{faiteLe:fev(20),montant:30000,dateDuFait:fev(20),revisionFinanciere:1},revisionFinanciere:1};
    confirmer(m,'cm','pay',2000);expect(ok(calcul(m)).paiementsDirects).toMatchObject([{ordinaire:2000}]);
    const faux=valide({confirme:false});faux.ff.versements![0]!.paiementAnticipe={confirmation:{faiteLe:fev(20),montant:30000,dateDuFait:fev(20),revisionFinanciere:1},revisionFinanciere:1};
    confirmer(faux,'cm','pay',2000,{revisionFinanciere:2});garde(calcul(faux),CONFIRMATION_INVALIDE);
  });
  it('M8 : une confirmation sans paiement correspondant est signalée (jamais ignorée en silence) ; elle n’autorise aucun autre paiement',()=>{
    const m=valide({confirme:false});confirmer(m,'cm','pay',2000,{paiementId:'pd-inconnu'});
    garde(calcul(m),'paiement-mixte-a-verifier');
  });
  it('M9 : confirmation en double pour le même paiement, identifiant réutilisé, fait de paiement en double : jamais d’usage de l’ordinaire',()=>{
    const d=valide();confirmer(d,'cm2','pay',2000);garde(calcul(d),CONFIRMATION_INVALIDE);
    const i=valide();confirmer(i,'cm','pay',2000);expect(()=>calcul(i)).toThrow();                     // identifiant de confirmation déjà utilisé
    const f=monde({facture:30000});f.ee.confirmationsPaiementMixte=[{id:'x'},{id:'x'}] as never;expect(()=>calcul(f)).toThrow();   // forme vérifiée même sans localisation active
    const p=valide();p.ee.paiementsDepuisEpargne!.push({id:'pd-bis',versementId:'pay',compteId:'A'});
    garde(calcul(p),'paiement-direct-a-verifier');
  });
  it('M10 : sans le nouveau fait (absent ou liste vide), le calcul est inchangé champ pour champ',()=>{
    const m=valide({confirme:false});const sans=calcul(m);const vide=structuredClone(m);vide.ee.confirmationsPaiementMixte=[];
    expect(calcul(vide)).toEqual(sans);
    // paiement entièrement localisé : une confirmation n'existe pas, le résultat est celui d'avant
    const n=monde({facture:28000});localiser(n,'v',28000,fev(12));payer(n,'pay',28000,fev(20),{direct:'A'});const avant=calcul(n);
    const o=structuredClone(n);o.ee.confirmationsPaiementMixte=[];expect(calcul(o)).toEqual(avant);
    expect(Object.keys(ok(avant).resultat.situationEpargne!)).not.toContain('confirmationsPaiementMixte');
  });
  it('M12 : un seul virement de 380 € (280 € de réserve localisés + 100 € ordinaires, L03) puis le paiement de 300 € confirmé : même résultat que le geste équivalent',()=>{
    const m=monde({facture:30000});localiser(m,'v',38000,fev(12));payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);
    const r=ok(calcul(m));
    expect(r.ventilations).toMatchObject([{mouvementId:'v',etat:'ventile',localise:28000,ordinaire:10000}]);
    expect(r.paiementsDirects).toMatchObject([{localise:28000,ordinaire:2000}]);expect(r.localisations).toEqual([]);
    expect(compte(r.resultat)).toMatchObject({solde:8000,reserve:0,libre:8000});
    const b=monde({facture:30000});localiser(b,'v',38000,fev(12));retour(b,'r1',28000,fev(18));retour(b,'r2',2000,fev(19),false);payer(b,'pay',30000,fev(20));
    const rb=ok(calcul(b));
    expect(libres(r.resultat)).toEqual(libres(rb.resultat));expect(lignes(r.resultat)).toEqual(lignes(rb.resultat));expect(compte(r.resultat).solde).toBe(compte(rb.resultat).solde);
    juste(r.resultat);
  });
  it('M11 : ordre de saisie indifférent (faits, confirmations, liens, déplacements inversés)',()=>{
    const m=valide({depart:10000});ajouterProvision2(m,3500);localiser(m,'v2',7000,fev(14),'A','prov2');
    const a=ok(calcul(m)),i=structuredClone(m);
    i.bb.deplacements!.reverse();i.liens.reverse();i.ff.versements!.reverse();i.ee.paiementsDepuisEpargne!.reverse();i.ee.confirmationsPaiementMixte!.reverse();
    expect(ok(calcul(i))).toEqual(a);
  });
});

describe('Paiement mixte : autres réserves, stock et preuves du jour',()=>{
  it('P1 : une seconde réserve localisée de 70 € sur le même livret : stock 450 → 150, les 70 € de l’autre réserve ne bougent pas, 80 € d’ordinaire',()=>{
    const m=monde({facture:30000,depart:10000});ajouterProvision2(m,3500);
    localiser(m,'v',28000,fev(12));localiser(m,'v2',7000,fev(14),'A','prov2');payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);
    const r=ok(calcul(m));
    expect(r.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:7000}]);
    expect(compte(r.resultat)).toMatchObject({solde:15000,reserve:7000,libre:8000});
    expect(r.paiementsDirects).toMatchObject([{budgetId:'prov',localise:28000,ordinaire:2000}]);
    // équivalence avec le geste de référence : même monde, MÊMES provisions, sans la localisation de l'autre réserve (une sortie non liée d'un livret
    // qui porte encore une réserve localisée est refusée, jamais attribuée) ; une réserve localisée ne change pas le libre (L03)
    const b=monde({facture:30000,depart:10000});ajouterProvision2(b,3500);
    localiser(b,'v',28000,fev(12));retour(b,'r1',28000,fev(18));retour(b,'r2',2000,fev(19),false);payer(b,'pay',30000,fev(20));
    const rb=ok(calcul(b));
    expect(libres(r.resultat)).toEqual(libres(rb.resultat));expect(lignes(r.resultat)).toEqual(lignes(rb.resultat));
    expect(compte(r.resultat).solde!-compte(rb.resultat).solde!).toBe(7000);                              // exactement la seconde réserve, intacte
    // l'autre provision n'est ni consommée ni modifiée
    expect(r.resultat.periodes.map((_,i)=>prov(r.resultat,i,'prov2'))).toEqual(temoin(m).periodes.map((_,i)=>prov(temoin(m),i,'prov2')));
    juste(r.resultat);
  });
  it('P2 : 100 € appartiennent à une autre réserve et aucune épargne ordinaire disponible : jamais consommés, même si le solde de 380 € paraît suffisant',()=>{
    const m=monde({facture:30000,depart:0});ajouterProvision2(m,5000);
    localiser(m,'v',28000,fev(12));localiser(m,'v2',10000,fev(14),'A','prov2');payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);
    garde(calcul(m),'stock-ou-reserves-a-ventiler');
    // sans le paiement, ce livret garde bien 380 € dont 100 € de la seconde réserve (la garde ne vient pas d'ailleurs)
    const s=monde({facture:30000,jour:'03-20',depart:0});ajouterProvision2(s,5000);localiser(s,'v',28000,fev(12));localiser(s,'v2',10000,fev(14),'A','prov2');
    expect(compte(ok(calcul(s)).resultat)).toMatchObject({solde:38000,reserve:38000,libre:0});
  });
  it('P3 : épargne ordinaire insuffisante : garde ; exactement suffisante : calcul, stock nul (frontière au centime)',()=>{
    garde(calcul(valide({depart:1999})),'stock-ou-reserves-a-ventiler');
    garde(calcul(valide({depart:1000})),'stock-ou-reserves-a-ventiler');
    garde(calcul(valide({depart:0})),'stock-ou-reserves-a-ventiler');
    // le solde d'aujourd'hui ne prouve pas le jour du paiement : un virement ordinaire POSTÉRIEUR ne comble pas un manque de la veille
    const tard=valide({depart:0});dep(tard,{id:'tard',date:fev(25),montant:50000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
    garde(calcul(tard),'stock-historique-insuffisant');
    const juste20=ok(calcul(valide({depart:2000})));
    expect(compte(juste20.resultat)).toMatchObject({solde:0,reserve:0,libre:0});expect(juste20.paiementsDirects).toMatchObject([{localise:28000,ordinaire:2000}]);
  });
  it('P4 : réserve virtuelle supérieure à la part localisée (140 € localisés sur 280 €), ou localisée aussi sur un autre livret : garde, jamais de scission devinée',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',14000,fev(12));payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',16000);
    garde(calcul(m),'paiement-mixte-reserve-virtuelle');
    const n=monde({facture:30000,depart:10000,comptes:['A','B']});localiser(n,'va',14000,fev(12),'A');localiser(n,'vb',14000,fev(13),'B');
    payer(n,'pay',30000,fev(20),{direct:'A'});confirmer(n,'cm','pay',16000);garde(calcul(n),'paiement-mixte-reserve-virtuelle');
    // la réserve de 280 € est localisée sur l'AUTRE livret : le livret débité n'en porte aucune part, la confirmation ne s'applique pas
    const e=monde({facture:30000,depart:10000,comptes:['A','B']});localiser(e,'va',28000,fev(12),'A');payer(e,'pay',30000,fev(20),{direct:'B'});confirmer(e,'cm','pay',2000);
    garde(calcul(e),CONFIRMATION_INVALIDE);
  });
  it('P5 : gardes de preuve conservées : ordre du même jour, solde déclaré ambigu, sortie non expliquée, virement entre livrets',()=>{
    const jour=valide({confirme:false});jour.bb.deplacements![0]!.date=fev(20);jour.liens[0]!.dateEffet=fev(20);confirmer(jour,'cm','pay',2000);
    expect(calcul(jour)).toMatchObject({etat:'a-verifier',resultat:null});
    expect(['ordre-budget-meme-jour','ordre-paiement-meme-jour']).toContain((calcul(jour) as {motif:string}).motif);
    const solde=valide();solde.ee.comptes![0]!.soldes.push({id:'nouveau',date:fev(15),rang:1,montant:38000});
    garde(calcul(solde),'nouveau-solde-a-ventiler');
    const sortie=valide();dep(sortie,{id:'ret',date:fev(15),montant:5000,de:{genre:'epargne',compteId:'A'},vers:{genre:'reste-libre'}});
    garde(calcul(sortie),'sortie-non-ventilee');
    const interne=valide();interne.ee.comptes!.push(livret('B'));dep(interne,{id:'int',date:fev(15),montant:1000,de:{genre:'epargne',compteId:'A'},vers:{genre:'epargne',compteId:'B'}});
    garde(calcul(interne),'sortie-non-ventilee');
    // deux paiements du même jour sur deux livrets pour la même provision : ordre inconnu
    const deux=valide();deux.ee.comptes!.push(livret('B',50000));payer(deux,'pay2',1000,fev(20),{direct:'B',solde:false});
    garde(calcul(deux),'ordre-paiement-meme-jour');
  });
  it('P5b : un versement de reste libre vers la provision le même jour couvre le dépassement autrement : jamais neutralisé en plus (réserve virtuelle)',()=>{
    const m=valide();dep(m,{id:'depot',date:fev(20),montant:5000,de:{genre:'reste-libre'},vers:{genre:'budget',budgetId:'prov'}});
    garde(calcul(m),'paiement-mixte-reserve-virtuelle');
  });
  it('P5c : confirmation d’un paiement depuis un livret inconnu du moteur : refusée, jamais ignorée',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,fev(12));payer(m,'pay',30000,fev(20),{direct:'Z'});confirmer(m,'cm','pay',2000);
    expect(calcul(m)).toMatchObject({etat:'a-verifier',resultat:null,motif:CONFIRMATION_INVALIDE});
  });
  it('P6 : paiement futur ou anticipé non confirmé sans effet ; paiement réel avec virement annulé à vérifier (décision V1.92)',()=>{
    for(const cas of ['futur','anticipe','annule'] as const){
      const base=monde({facture:30000,jour:'03-20',depart:10000});localiser(base,'v',28000,fev(12));
      payer(base,'pay',30000,cas==='futur'?'2027-03-10':fev(20),{direct:'A',anticipe:cas==='anticipe'});
      if(cas==='annule')base.bb.deplacements![0]!.annule=true;
      const sans=structuredClone(base),avec=structuredClone(base);confirmer(avec,'cm','pay',2000);
      const a=calcul(avec);
      if(cas==='annule'){
        garde(a,CONFIRMATION_INVALIDE);                                                 // paiement réel : localisation annulée, confirmation non applicable
        expect(compte(general(avec)).solde,cas).toBe(10000-30000);                      // paiement réel toujours enregistré
        expect(calcul(sans).etat).toBe('calcule');                                      // pas de confirmation : comportement précédent
      }else{
        expect(a,cas).toEqual(calcul(sans));                                            // paiement non réalisé : confirmation toujours sans effet
        expect(ok(a).localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:28000}]);expect(compte(ok(a).resultat).solde).toBe(38000);
      }
    }
  });

  it('P7 : paiement réel avec virement de réserve futur ou anticipé non confirmé : à vérifier, aucune réserve inventée (décision V1.92)',()=>{
    for(const cas of ['futur','anticipe'] as const){
      const base=monde({facture:30000,depart:10000});
      localiser(base,'v',28000,cas==='futur'?'2027-03-05':fev(12));
      if(cas==='anticipe')base.bb.deplacements![0]!.paiementAnticipe={confirmation:null};
      payer(base,'pay',30000,fev(20),{direct:'A'});
      const sans=structuredClone(base),avec=structuredClone(base);confirmer(avec,'cm','pay',2000);
      garde(calcul(avec),CONFIRMATION_INVALIDE);                                     // paiement réel : localisation non réalisée
      expect(calcul(sans).etat,cas).toBe('calcule');                                  // pas de confirmation : comportement précédent
      expect(compte(general(avec)).solde,cas).toBe(10000-30000);                                       // le paiement réel sort du livret, rien de localisé n'est inventé
    }
  });
  it('P8 : paiement le premier jour de la période (réserve de la veille inobservable) : garde, jamais de scission devinée',()=>{
    const m=monde({facture:30000,jour:'02-01',depart:10000});localiser(m,'v',14000,'2027-01-20');payer(m,'pay',30000,'2027-02-01',{direct:'A'});confirmer(m,'cm','pay',16000);
    garde(calcul(m),'paiement-mixte-reserve-virtuelle');
  });
});

describe('Paiement mixte : plusieurs paiements, remboursements et lecture S-213',()=>{
  it('A1 : deux acomptes, seul le second dépasse la part restante : une confirmation PAR acompte, historique conservé, rien de payé ni consommé deux fois',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,fev(5));
    payer(m,'p1',15000,fev(10),{direct:'A',solde:false});payer(m,'p2',15000,fev(20),{direct:'A'});confirmer(m,'cm','p2',2000);
    const r=ok(calcul(m));
    expect(r.paiementsDirects).toMatchObject([{versementId:'p1',date:fev(10),localise:15000,ordinaire:0},{versementId:'p2',date:fev(20),localise:13000,ordinaire:2000}]);
    expect(r.localisations).toEqual([]);expect(compte(r.resultat)).toMatchObject({solde:8000,reserve:0,libre:8000});
    expect(r.resultat.situationEpargne?.paiementsDirectsPeriode).toBe(30000);
    const b=monde({facture:30000,depart:10000});localiser(b,'v',28000,fev(5));retour(b,'r1',15000,fev(9));retour(b,'r2',13000,fev(18));retour(b,'r3',2000,fev(19),false);
    payer(b,'p1',15000,fev(10),{solde:false});payer(b,'p2',15000,fev(20));const rb=ok(calcul(b));
    expect(libres(r.resultat)).toEqual(libres(rb.resultat));expect(lignes(r.resultat)).toEqual(lignes(rb.resultat));
    // sans la confirmation du second acompte : garde ; la confirmation du premier acompte (entièrement localisé) ne le remplace pas
    const sans=monde({facture:30000,depart:10000});localiser(sans,'v',28000,fev(5));payer(sans,'p1',15000,fev(10),{direct:'A',solde:false});payer(sans,'p2',15000,fev(20),{direct:'A'});
    garde(calcul(sans),'paiement-depasse-localisation');
    confirmer(sans,'cm','p1',2000);garde(calcul(sans),CONFIRMATION_INVALIDE);
    // la confirmation du second acompte ne se réutilise pas sur le premier (montant et date différents) : le premier devient invalide
    const reutilise=monde({facture:30000,depart:10000});localiser(reutilise,'v',28000,fev(5));payer(reutilise,'p1',15000,fev(10),{direct:'A',solde:false});payer(reutilise,'p2',15000,fev(20),{direct:'A'});
    confirmer(reutilise,'cm','p2',2000,{paiementId:'pd-p1'});garde(calcul(reutilise),CONFIRMATION_INVALIDE);
  });
  it('A2 : premier acompte mixte (290 € = 280 + 10), second acompte de 10 € sans réserve localisée : seul le premier est neutralisé ; V1.95 : le second, sans confirmation, est « à vérifier » (plus de double déduction présentée comme fiable) ; avec la confirmation ordinaire, un seul paiement',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,fev(5));
    payer(m,'p1',29000,fev(10),{direct:'A',solde:false});payer(m,'p2',1000,fev(20),{direct:'A'});confirmer(m,'cm','p1',1000);
    // V1.95 (cahier V1.95, décision 2) : le reliquat réel de 10 €, la réserve de la provision étant démontrée épuisée, sans confirmation : à vérifier (ce test attendait le calcul d'avant)
    garde(calcul(m),'paiement-ordinaire-a-confirmer');
    // avec la confirmation explicite du seul second acompte, les assertions d'origine sur la première part restent vraies
    const c=structuredClone(m);confirmerOrdinaire(c,'co','p2');const r=ok(calcul(c));
    expect(r.paiementsDirects).toMatchObject([{versementId:'p1',localise:28000,ordinaire:1000},{versementId:'p2',localise:0,ordinaire:1000}]);
    expect(compte(r.resultat)).toMatchObject({solde:8000,reserve:0,libre:8000});
    // geste équivalent : retour lié, un retour ordinaire par part ordinaire (10 € + 10 €), les deux paiements depuis le compte courant
    const b=monde({facture:30000,depart:10000});localiser(b,'v',28000,fev(5));retour(b,'r1',28000,fev(8));retour(b,'r2',1000,fev(9),false);retour(b,'r3',1000,fev(19),false);
    payer(b,'p1',29000,fev(10),{solde:false});payer(b,'p2',1000,fev(20));
    expect(libres(r.resultat)).toEqual(libres(ok(calcul(b)).resultat));
    // une confirmation sur le second acompte (aucune réserve localisée restante) n'est jamais acceptée : la part ordinaire n'a plus de réserve à compléter
    const seconde=structuredClone(m);confirmer(seconde,'cm2','p2',1000);garde(calcul(seconde),CONFIRMATION_INVALIDE);
  });
  it('R1 : remboursement après un paiement mixte (même mois ou autre mois) : V1.95 — même mois : la provision d’abord (V1.93, décision 3) ; autre mois : reste libre de la période de réception (règle antérieure validée), jamais deviné autrement',()=>{
    for(const date of [fev(22),'2027-03-05']){
      const m=monde({facture:60000,dotation:29000,depart:10000});localiser(m,'v',58000,fev(12));payer(m,'pay',60000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);
      m.bb.remboursements=[{id:'rmb',date,montant:10000,echeanceCle:m.cle}];
      // V1.95 : les deux cas sont CALCULÉS (la garde « à ventiler » ne reste que pour les faits réellement ambigus : voir les tests V1.93 C et V1.95 A)
      const r=ok(calcul(m,{...O,aujourdhui:'2027-03-10'}));
      // sans le remboursement, le même paiement mixte est calculé
      const s=structuredClone(m);delete s.bb.remboursements;const base=ok(calcul(s,{...O,aujourdhui:'2027-03-10'}));
      expect(base.paiementsDirects).toMatchObject([{localise:58000,ordinaire:2000}]);
      expect(r.paiementsDirects).toEqual(base.paiementsDirects);                                               // le paiement réel reste enregistré, une seule fois
      if(date===fev(22)){expect(prov(r.resultat,1)).toMatchObject({remboursements:10000});expect(libres(r.resultat)).toEqual(libres(base.resultat));}   // même mois : provision +100 €, reste libre inchangé
      else{expect(libres(r.resultat)[2]).toBe(libres(base.resultat)[2]!+10000);expect(libres(r.resultat)[1]).toBe(libres(base.resultat)[1]);}          // autre mois : mars +100 €, février inchangé
    }
  });
  it('R2 : règle validée conservée : facture 600 €, 300 € payés (réserve suffisante), 100 € remboursés le même mois : 300 € restent à payer, rien n’est modifié par le nouveau fait',()=>{
    const m=monde({facture:60000,dotation:30000,depart:10000});localiser(m,'v',60000,fev(12));payer(m,'p1',30000,fev(20),{direct:'A',solde:false});
    m.bb.remboursements=[{id:'rmb',date:fev(22),montant:10000,echeanceCle:m.cle}];
    const options={...O,aujourdhui:fev(23)},r=ok(calcul(m,options)),t=temoin(m,options);
    expect(libres(r.resultat)).toEqual(libres(t));expect(lignes(r.resultat)).toEqual(lignes(t));
    expect(r.localisations).toMatchObject([{budgetId:'prov',compteId:'A',montant:30000}]);expect(compte(r.resultat)).toMatchObject({solde:40000,reserve:30000,libre:10000});
  });
  it('S1 : lecture S-213 (informative) : paiement de 300 € lu UNE fois, 20 € payés au-delà de la mise de côté, doublons de citation sans effet, la confirmation ne la modifie pas',()=>{
    const m=valide();const lien=(ids:string[]):LienMiseDeCoteProvision[]=>[{budgetId:'prov',compteId:'A',mouvementIds:['v'],paiementIds:ids}];
    const lire=(x:Mon,ids:string[])=>calculerBilansAvecEpargneEtMisesDeCote(structuredClone(x.ff),structuredClone(x.bb),{},structuredClone(x.ee),O,lien(ids)).provisions.find(p=>p.budgetId==='prov')!;
    const une=lire(m,['pd-pay']),deux=lire(m,['pd-pay','pd-pay']);
    expect(une).toMatchObject({etat:'chiffre',misDeCote:28000,utilise:30000,misDeCoteApresPaiements:0,excedentPaye:2000});
    expect(deux).toEqual(une);
    const sans=valide({confirme:false});expect(lire(sans,['pd-pay'])).toEqual(une);                  // S-213 reste indépendant de la confirmation (lecture informative)
  });
  it('S2 : un lien S-213 qui ne cite pas le paiement mixte ne le chiffre jamais (stock à vérifier) : la confirmation ne remplace jamais la citation',()=>{
    const m=valide();
    const l=calculerBilansAvecEpargneEtMisesDeCote(structuredClone(m.ff),structuredClone(m.bb),{},structuredClone(m.ee),O,[{budgetId:'prov',compteId:'A',mouvementIds:['v'],paiementIds:[]}]);
    expect(l.provisions.find(p=>p.budgetId==='prov')).toMatchObject({etat:'a-verifier',misDeCote:null,excedentPaye:null});
  });
});
