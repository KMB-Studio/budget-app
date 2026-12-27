// Mission V1.91 : deux défauts du paiement mixte V1.90 démontrés par la relecture indépendante. Écrit AVANT le code.
// Les attendus viennent du cahier V1.91 (LIRE_EN_PREMIER.md) et de la décision validée par Sylvain pour le cas 280 € + 100 € / facture 300 €, jamais d'une sortie du moteur.
// Défaut 1 : le stock du SOIR ne prouve pas que la part ordinaire était disponible AU MOMENT du paiement (M4 : les dépenses passent avant les déplacements du même jour).
// Défaut 2 : une confirmation de paiement réel devenue non applicable (plus aucun lien de localisation) ou orpheline était ignorée en silence.
// Les 32 tests V1.90 et les quatre tests indépendants restent intacts ; ce fichier ne modifie rien d'existant. Données fictives, centimes exacts.
import {describe,expect,it} from 'vitest';
import {ajouterProvision2,calcul,compte,confirmer,dep,fev,general,libres,lignes,localiser,monde,payer,type Calcul,type Mon} from './aides-paiement-mixte';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string,mouvementId?:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif,...(mouvementId===undefined?{}:{mouvementId})});
const PAIEMENT='paiement-direct:pd-pay';                                                            // le mouvement du paiement désigné par le refus
const DISPONIBILITE='paiement-mixte-disponibilite-non-prouvee';
const INVALIDE='paiement-mixte-confirmation-invalide';
const ORPHELINE='paiement-mixte-a-verifier';
const entree=(m:Mon,id:string,jour:number,montant=2000)=>dep(m,{id,date:fev(jour),montant,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
/** Le cas validé sans épargne ordinaire de départ par défaut : 280,00 € localisés le 12 février, facture de 300,00 € payée le 20 février depuis le livret, 20,00 € confirmés. */
function mixte(depart=0):Mon{const m=monde({facture:30000,depart});localiser(m,'v',28000,fev(12));payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);return m;}
/** Deux réserves localisées sur le même livret : 280,00 € (la facture) et 70,00 € (une autre provision, jamais à toucher). */
function deuxReserves(depart:number):Mon{
  const m=monde({facture:30000,depart});ajouterProvision2(m,3500);
  localiser(m,'v',28000,fev(12));localiser(m,'v2',7000,fev(14),'A','prov2');payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);return m;
}

describe('V1.91 défaut 1 : la part ordinaire doit être prouvée DISPONIBLE avant le paiement, pas seulement présente le soir',()=>{
  it('D1-a : cas indépendant D1 — stock de la veille 280 €, dépôt ordinaire de 20 € le jour même : à vérifier, jamais calculé (le stock du soir est nul mais l’ordre n’est pas prouvé)',()=>{
    const m=mixte();entree(m,'entree',20);
    garde(calcul(m),DISPONIBILITE,PAIEMENT);
    // la facture reste enregistrable : le calcul général garde le paiement réel, rien n'est refusé ailleurs
    expect(general(m).situationEpargne?.paiementsDirectsPeriode).toBe(30000);
  });
  it('D1-b : cas indépendant D2 — le même dépôt la veille prouve la disponibilité : calculé, stock nul, 280 € + 20 €',()=>{
    const m=mixte();entree(m,'entree',19);
    const r=ok(calcul(m));
    expect(compte(r.resultat).solde).toBe(0);expect(r.paiementsDirects).toMatchObject([{localise:28000,ordinaire:2000}]);
  });
  it('D1-c : stock antérieur SUFFISANT même avec un dépôt le jour même : calculé (la preuve est la veille, le dépôt du jour n’y change rien)',()=>{
    const m=mixte(2000);entree(m,'entree',20,5000);                                             // 20 € d'ordinaire déjà présents le 1er janvier
    const r=ok(calcul(m));
    expect(compte(r.resultat).solde).toBe(2000+28000-30000+5000);expect(r.paiementsDirects).toMatchObject([{localise:28000,ordinaire:2000}]);
    // même résultat budgétaire que si le dépôt avait eu lieu la veille : la date du dépôt ne change aucun chiffre du budget
    const veille=mixte(2000);entree(veille,'entree',19,5000);
    const rv=ok(calcul(veille));expect(libres(r.resultat)).toEqual(libres(rv.resultat));expect(lignes(r.resultat)).toEqual(lignes(rv.resultat));
  });
  it('D1-d : frontière au centime — 299,99 € la veille et 0,01 € déposé le jour même : refusé ; 300,00 € la veille : calculé',()=>{
    const juste=mixte(1999);entree(juste,'e',20,1);garde(calcul(juste),DISPONIBILITE);          // le stock du soir est exactement nul, la veille manquait 1 centime
    ok(calcul((()=>{const m=mixte(2000);entree(m,'e',20,1);return m;})()));
    ok(calcul((()=>{const m=mixte(2000);entree(m,'e',19,1);return m;})()));
  });
  it('D1-e : plusieurs dépôts le jour même, aucun n’est antérieur au paiement : refusé ; un seul dépôt la veille suffit',()=>{
    const m=mixte();entree(m,'e1',20,1000);entree(m,'e2',20,1000);garde(calcul(m),DISPONIBILITE);
    const n=mixte();entree(n,'e1',19,2000);entree(n,'e2',20,1000);ok(calcul(n));
  });
  it('D1-f : un virement interne ou un retour entrant le jour même ne prouve pas non plus la disponibilité',()=>{
    const m=mixte();m.ee.comptes!.push({id:'B',libelle:'Livret fictif B',mode:'virements',soldes:[{id:'sB',date:'2027-01-01',rang:1,montant:50000}],reserves:[]});
    dep(m,{id:'interne',date:fev(20),montant:2000,de:{genre:'epargne',compteId:'B'},vers:{genre:'epargne',compteId:'A'}});
    const r=calcul(m);
    expect(r.etat).toBe('a-verifier');                                                           // quelle que soit la garde qui s'applique en premier, jamais un chiffre
  });
  it('D1-g : une AUTRE réserve localisée sur le même livret ne finance jamais le paiement, même provisoirement — veille 350 € = 280 + 70, dépôt de 20 € le jour même : refusé',()=>{
    const m=deuxReserves(0);entree(m,'entree',20);
    garde(calcul(m),DISPONIBILITE);
    // dépôt la veille : les 70 € de l'autre réserve restent intacts, calculé
    const v=deuxReserves(0);entree(v,'entree',19);
    const r=ok(calcul(v));expect(r.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:7000}]);expect(compte(r.resultat)).toMatchObject({solde:7000,reserve:7000,libre:0});
    // l'ordinaire déjà présent avant le jour du paiement suffit, même avec un dépôt le jour même
    const d=deuxReserves(2000);entree(d,'entree',20,3000);
    const rd=ok(calcul(d));expect(compte(rd.resultat)).toMatchObject({solde:10000,reserve:7000,libre:3000});
  });
  it('D1-h : plusieurs débits le même jour sur le livret (le paiement mixte + un acompte de 50 € de l’autre provision, payé sur sa réserve de 70 €)',()=>{
    const base=(depart:number,jourEntree:number)=>{const m=deuxReserves(depart);payer(m,'pay2',5000,fev(20),{direct:'A',cle:'taxe2@2027-11-15',solde:false});entree(m,'entree',jourEntree);return m;};
    garde(calcul(base(0,20)),DISPONIBILITE);                                                      // veille 350 € pour 350 € de débits, mais 20 € restent à garder pour l'autre réserve
    const r=ok(calcul(base(0,19)));                                                               // veille 370 € : 350 € de débits, 20 € de l'autre réserve restent couverts
    expect(r.localisations).toMatchObject([{budgetId:'prov2',compteId:'A',montant:2000}]);expect(compte(r.resultat).solde).toBe(2000);
  });
  it('D1-k : un paiement du même jour depuis un AUTRE livret ne diminue jamais la preuve de celui-ci (seuls les débits du livret payeur comptent)',()=>{
    const m=monde({facture:30000,comptes:['A','B']});ajouterProvision2(m,5000);localiser(m,'v',28000,fev(12));
    payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);
    dep(m,{id:'entree',date:fev(19),montant:2000,de:{genre:'reste-libre'},vers:{genre:'epargne',compteId:'A'}});
    payer(m,'pay2',50000,fev(20),{direct:'B',cle:'taxe2@2027-11-15',solde:false});m.ee.comptes![1]!.soldes[0]!.montant=90000;      // l'autre livret porte 900 € : son paiement ne touche pas le livret A
    const r=ok(calcul(m));expect(r.paiementsDirects).toMatchObject([{budgetId:'prov',localise:28000,ordinaire:2000},{budgetId:'prov2',compteId:'B',localise:0}]);
    expect(compte(r.resultat,'A').solde).toBe(0);expect(compte(r.resultat,'B').solde).toBe(40000);
  });
  it('D1-l : la réserve d’un autre livret consommée le même jour ne couvre jamais le manque de celui-ci (dépôt du jour non antérieur, paiement de 50 € sur la réserve de 70 € du livret B)',()=>{
    const m=monde({facture:30000,comptes:['A','B']});ajouterProvision2(m,3500);localiser(m,'v',28000,fev(12));localiser(m,'v2',7000,fev(14),'B','prov2');
    payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000);entree(m,'entree',20);
    payer(m,'pay2',5000,fev(20),{direct:'B',cle:'taxe2@2027-11-15',solde:false});
    garde(calcul(m),DISPONIBILITE,PAIEMENT);
    const v=monde({facture:30000,comptes:['A','B']});ajouterProvision2(v,3500);localiser(v,'v',28000,fev(12));localiser(v,'v2',7000,fev(14),'B','prov2');
    payer(v,'pay',30000,fev(20),{direct:'A'});confirmer(v,'cm','pay',2000);entree(v,'entree',19);payer(v,'pay2',5000,fev(20),{direct:'B',cle:'taxe2@2027-11-15',solde:false});
    ok(calcul(v));                                                                                       // la veille prouve la disponibilité : calculé
  });
  it('D1-i : sans le nouveau fait, rien ne change — le même monde sans confirmation garde exactement la garde du lot précédent',()=>{
    const m=mixte();entree(m,'entree',20);delete m.ee.confirmationsPaiementMixte;
    garde(calcul(m),'paiement-depasse-localisation');
    const n=mixte();entree(n,'entree',19);n.ee.confirmationsPaiementMixte=[];
    garde(calcul(n),'paiement-depasse-localisation');
  });
  it('D1-j : le calcul général (sans E1) du monde refusé enregistre toujours le paiement réel, aucun chiffre n’est caché ni inventé',()=>{
    const m=mixte();entree(m,'entree',20);
    const g=general(m);expect(g.situationEpargne?.paiementsDirectsPeriode).toBe(30000);expect(compte(g).solde).toBe(0+28000-30000+2000);
  });
});

describe('V1.91 défaut 2 : une confirmation ne disparaît jamais en silence (plus aucun lien de localisation)',()=>{
  it('D2-a : cas indépendant D3 — le lien de localisation est supprimé après la confirmation d’un paiement réel : à vérifier, jamais déduit ni ignoré',()=>{
    const m=mixte(10000);m.liens=[];
    garde(calcul(m),INVALIDE,PAIEMENT);
    expect(general(m).situationEpargne?.paiementsDirectsPeriode).toBe(30000);                      // le paiement réel reste enregistrable
  });
  it('D2-b : cas indépendant D4 — identifiant de confirmation orphelin et aucun lien : à vérifier',()=>{
    const m=mixte(10000);m.liens=[];m.ee.confirmationsPaiementMixte![0]!.paiementId='orphelin';
    garde(calcul(m),ORPHELINE);
  });
  it('D2-c : confirmation périmée ou fausse sur un paiement réel, sans lien : même signalement, jamais appliquée',()=>{
    for(const sur of [{montantOrdinaire:1999},{montant:29999},{compteId:'Z'},{date:fev(19)},{revisionFinanciere:3}]){
      const m=mixte(10000);m.liens=[];Object.assign(m.ee.confirmationsPaiementMixte![0]!,sur);
      garde(calcul(m),INVALIDE);
    }
  });
  it('D2-d : confirmation d’un paiement FUTUR ou ANTICIPÉ non confirmé, sans lien : sans effet, comme avant (jamais signalée à tort)',()=>{
    for(const cas of ['futur','anticipe'] as const){
      const base=monde({facture:30000,jour:'03-20',depart:10000});
      payer(base,'pay',30000,cas==='futur'?'2027-03-10':fev(20),{direct:'A',anticipe:cas==='anticipe'});
      const sans=structuredClone(base),avec=structuredClone(base);confirmer(avec,'cm','pay',2000);
      expect(calcul(avec),cas).toEqual(calcul(sans));expect(ok(calcul(avec)).paiementsDirects).toBeUndefined();
    }
  });
  it('D2-d2 : paiement daté APRÈS aujourd’hui mais déjà confirmé réalisé (anticipé confirmé), sans lien : pas encore un paiement réel du calcul, confirmation sans effet comme avant',()=>{
    const base=monde({facture:30000,jour:'03-20',depart:10000});payer(base,'pay',30000,'2027-03-10',{direct:'A',revision:1});
    const sans=structuredClone(base),avec=structuredClone(base);confirmer(avec,'cm','pay',2000);
    expect(calcul(avec)).toEqual(calcul(sans));expect(ok(calcul(avec)).etat).toBe('calcule');
  });
  it('D2-e : sans confirmation, un monde sans lien reste exactement le calcul historique (aucun nouveau fait : aucun changement)',()=>{
    const m=mixte(10000);m.liens=[];delete m.ee.confirmationsPaiementMixte;
    const r=ok(calcul(m));expect(r.ventilations).toEqual([]);expect(r.localisations).toEqual([]);expect(r.resultat).toEqual(general(m));
    const v=mixte(10000);v.liens=[];v.ee.confirmationsPaiementMixte=[];expect(calcul(v)).toEqual(calcul(m));
  });
  it('D2-f : confirmation d’un fait de paiement inutilisable (versement introuvable) ou d’un paiement sans compte connu, sans lien : signalée aussi',()=>{
    const m=mixte(10000);m.liens=[];m.ee.paiementsDepuisEpargne![0]!.versementId='inconnu';
    garde(calcul(m),ORPHELINE);                                                                    // le fait de paiement n'existe pas comme paiement : la confirmation ne désigne rien
    const n=mixte(10000);n.liens=[];n.ee.paiementsDepuisEpargne![0]!.compteId='Z';
    garde(calcul(n),INVALIDE);                                                                     // paiement réel depuis un livret inconnu : jamais appliquée
  });
  it('D2-g : sans date du jour, aucun paiement ne peut être jugé réalisé ni confirmation vérifiée : à vérifier plutôt qu’ignorée',()=>{
    const m=mixte(10000);m.liens=[];
    expect(calcul(m,{jusquau:'2027-12-31'})).toMatchObject({etat:'a-verifier',resultat:null,motif:'stock-non-observable'});
    delete m.ee.confirmationsPaiementMixte;expect(calcul(m,{jusquau:'2027-12-31'}).etat).toBe('calcule');   // sans confirmation, comportement inchangé
  });
  it('D2-h : liens présents mais aucun mouvement réalisé (localisation future ou annulée) : une confirmation ORPHELINE est signalée aussi',()=>{
    for(const cas of ['futur','annule'] as const){
      const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,cas==='futur'?'2027-03-05':fev(12));
      if(cas==='annule')m.bb.deplacements![0]!.annule=true;
      payer(m,'pay',30000,fev(20),{direct:'A'});confirmer(m,'cm','pay',2000,{paiementId:'orphelin'});
      garde(calcul(m),ORPHELINE);
    }
  });
  it('D2-i : décision V1.92 — lien annulé ou futur et paiement réel confirmé : à vérifier, paiement réel enregistré',()=>{
    for(const cas of ['futur','annule'] as const){
      const base=monde({facture:30000,depart:10000});localiser(base,'v',28000,cas==='futur'?'2027-03-05':fev(12));
      if(cas==='annule')base.bb.deplacements![0]!.annule=true;
      payer(base,'pay',30000,fev(20),{direct:'A'});
      const sans=structuredClone(base),avec=structuredClone(base);confirmer(avec,'cm','pay',2000);
      garde(calcul(avec),'paiement-mixte-confirmation-invalide');
      expect(calcul(sans).etat,cas).toBe('calcule');
      expect(compte(general(avec)).solde,cas).toBe(10000-30000);
    }
  });
  it('D2-j : une confirmation valide avec lien actif reste calculée (le correctif ne touche pas le cas validé)',()=>{
    const m=mixte(10000);const r=ok(calcul(m));
    expect(compte(r.resultat)).toMatchObject({solde:8000,reserve:0,libre:8000});expect(r.paiementsDirects).toMatchObject([{localise:28000,ordinaire:2000}]);
  });
});
