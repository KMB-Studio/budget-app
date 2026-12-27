// Mission V1.95, correctif B : « Reliquat réel sans confirmation ». Écrit AVANT le code.
// Décision validée (cahier V1.95, point 2) : une facture provisionnée dont la réserve est DÉMONTRÉE épuisée (nulle la veille et après le paiement, trace de localisation sur ce livret) et qui est réellement payée depuis
// le livret SANS confirmation d'usage de l'épargne ordinaire n'est plus présentée comme un calcul fiable (double déduction du reste libre et du livret) : « à vérifier », confirmation demandée, paiement réel
// conservé par le calcul général, aucune répartition automatique. Après confirmation : un paiement, sans double déduction. Futur ou non réalisé : sans effet. Pas de généralisation : dépenses non provisionnées,
// réserves non prouvées, autres livrets et autres chemins gardent leur comportement d'avant.
// Oracles : arithmétique à la main (330 € = 280 € de réserve + 50 € ; livret 100 € ordinaires → 50 € ; reste libre de février 182,32 € une fois, jamais 132,32 €) et geste historique équivalent calculé sans nouveau fait.
import {describe,expect,it} from 'vitest';
import {ajouterProvision2,calcul,compte,confirmer,confirmerOrdinaire,fev,general,gesteReliquat,libres,localiser,monde,O,payer,reliquat,retour,totalDepense,type Calcul} from './aides-paiement-v195';
import {regle} from './aides';

const ok=(r:Calcul)=>{expect(r.etat,r.etat==='a-verifier'?JSON.stringify(r):undefined).toBe('calcule');if(r.etat!=='calcule')throw Error('à vérifier');return r;};
const garde=(r:Calcul,motif:string,mouvementId?:string)=>expect(r).toMatchObject({etat:'a-verifier',resultat:null,motif,...(mouvementId===undefined?{}:{mouvementId})});
const A_CONFIRMER='paiement-ordinaire-a-confirmer';

describe('V1.95 B : reliquat réellement payé depuis le livret après épuisement démontré de la provision, sans confirmation',()=>{
  it('B-1 : 330 € = 280 € de réserve consommée puis 50 € depuis le livret (100 € ordinaires) SANS confirmation : « à vérifier », paiement du reliquat désigné, confirmation demandée ; le paiement réel reste enregistré',()=>{
    garde(calcul(reliquat({confirme:false})),A_CONFIRMER,'paiement-direct:pd-p2');
    const g=general(reliquat({confirme:false}));                                                  // le calcul général garde la facture : jamais annulée par la vérification
    expect(g.situationEpargne!.paiementsDirectsPeriode).toBe(33000);
    expect(g.situationEpargne!.comptes.find(c=>c.id==='A')!.solde).toBe(5000);                    // 100 € ordinaires − 50 € : le livret a bien perdu 50 €
    expect(totalDepense(g,'prov')).toBe(33000);
  });
  it('B-2 : AVEC la confirmation réelle du seul paiement de 50 € : un seul paiement, stock final 50 €, reste libre de février neutralisé (182,32 €, jamais 132,32 €), égal au geste historique',()=>{
    const r=ok(calcul(reliquat())),g=ok(calcul(gesteReliquat()));
    expect(compte(r.resultat)).toMatchObject({solde:5000});
    expect(libres(r.resultat).slice(0,3)).toEqual([18232,18232,32232]);                           // 182,32 € : aucune double déduction des 50 €
    expect(libres(r.resultat)).toEqual(libres(g.resultat));
    expect(r.paiementsDirects).toMatchObject([{versementId:'p1',localise:28000,ordinaire:0},{versementId:'p2',localise:0,ordinaire:5000}]);
    expect(r.resultat.periodes[1]!.budgets.deplacements.couverturesParEpargne).toMatchObject([{montant:5000,rendu:0}]);
    expect(totalDepense(r.resultat,'prov')).toBe(33000);
  });
  it('B-3 : sans confirmation, une liste vide de confirmations vaut l’absence ; une confirmation mixte obsolète n’est jamais convertie en confirmation ordinaire ; une confirmation ordinaire valide sur un autre paiement n’aide pas',()=>{
    const vide=reliquat({confirme:false});vide.ee.confirmationsPaiementOrdinaire=[];expect(calcul(vide)).toEqual(calcul(reliquat({confirme:false})));
    const mixteObsolete=reliquat({confirme:false});confirmer(mixteObsolete,'cm','p2',5000);garde(calcul(mixteObsolete),'paiement-mixte-confirmation-invalide','paiement-direct:pd-p2');
    const sur1=reliquat({confirme:false});confirmerOrdinaire(sur1,'co','p1');garde(calcul(sur1),'paiement-ordinaire-confirmation-invalide');    // p1 est localisé : jamais « intégralement ordinaire »
  });
  it('B-4 : A2 (acompte mixte 290 € = 280 + 10, puis 10 € depuis le livret sans réserve) : sans confirmation du second acompte « à vérifier » ; confirmé : la première part reste neutralisée, aucune double déduction',()=>{
    const m=monde({facture:30000,depart:10000});localiser(m,'v',28000,fev(5));
    payer(m,'p1',29000,fev(10),{direct:'A',solde:false});payer(m,'p2',1000,fev(20),{direct:'A'});confirmer(m,'cm','p1',1000);
    garde(calcul(m),A_CONFIRMER,'paiement-direct:pd-p2');
    expect(general(m).situationEpargne!.paiementsDirectsPeriode).toBe(30000);
    const c=structuredClone(m);confirmerOrdinaire(c,'co','p2');const r=ok(calcul(c));
    expect(r.paiementsDirects).toMatchObject([{versementId:'p1',localise:28000,ordinaire:1000},{versementId:'p2',localise:0,ordinaire:1000}]);   // assertions d'A2 sur la première part
    expect(compte(r.resultat)).toMatchObject({solde:8000,reserve:0,libre:8000});
    const b=monde({facture:30000,depart:10000});localiser(b,'v',28000,fev(5));retour(b,'r1',28000,fev(8));retour(b,'r2',1000,fev(9),false);retour(b,'r3',1000,fev(19),false);
    payer(b,'p1',29000,fev(10),{solde:false});payer(b,'p2',1000,fev(20));
    expect(libres(r.resultat)).toEqual(libres(ok(calcul(b)).resultat));                           // geste équivalent : deux retours ordinaires de 10 €, les deux paiements depuis le compte courant
    // une confirmation MIXTE sur le second acompte reste invalide (aucune réserve localisée restante) : jamais transformée en confirmation ordinaire
    const seconde=structuredClone(m);confirmer(seconde,'cm2','p2',1000);garde(calcul(seconde),'paiement-mixte-confirmation-invalide');
  });
  it('B-5 : frontières : réserve non épuisée (80 € restent la veille) → le refus d’avant reste ; 20 € payés par le livret après une réserve de 280 € → « à vérifier » ; reliquat de 1 centime → « à vérifier »',()=>{
    // la réserve de 200 € localisés sur 280 € : 80 € de réserve subsistent, jamais « épuisée » : refus d'avant, pas le nouveau motif
    const partielle=monde({facture:33000,depart:10000});localiser(partielle,'v',20000,fev(12));payer(partielle,'p1',20000,fev(15),{direct:'A',solde:false});payer(partielle,'p2',13000,fev(20),{direct:'A'});
    garde(calcul(partielle),'stock-ou-reserves-a-ventiler');
    const vingt=monde({facture:30000,depart:10000});localiser(vingt,'v',28000,fev(12));payer(vingt,'p1',28000,fev(15),{direct:'A',solde:false});payer(vingt,'p2',2000,fev(20),{direct:'A'});
    garde(calcul(vingt),A_CONFIRMER,'paiement-direct:pd-p2');
    const centime=monde({facture:28001,depart:10000});localiser(centime,'v',28000,fev(12));payer(centime,'p1',28000,fev(15),{direct:'A',solde:false});payer(centime,'p2',1,fev(20),{direct:'A'});
    garde(calcul(centime),A_CONFIRMER,'paiement-direct:pd-p2');
    const c=structuredClone(centime);confirmerOrdinaire(c,'co','p2');expect(ok(calcul(c)).paiementsDirects).toMatchObject([{},{versementId:'p2',ordinaire:1}]);
  });
  it('B-6 : pas de généralisation : une dépense non provisionnée, une provision jamais localisée, un autre livret sans trace, un paiement futur : comportement d’avant, calculés',()=>{
    // (a) facture non provisionnée payée depuis le livret : aucune réserve à épuiser
    const np=monde({facture:30000,depart:10000});localiser(np,'v',28000,fev(12));payer(np,'p1',28000,fev(15),{direct:'A',solde:false});np.ff.regles.push({...regle('autre','charge','Facture sans provision',5000,{type:'annuelle',ancrage:'2020-02-25'}),categorie:'autre'});
    payer(np,'x',5000,fev(25),{direct:'A',cle:'autre@2027-02-25'});
    const rnp=ok(calcul(np));expect(rnp.paiementsDirects).toMatchObject([{versementId:'p1',localise:28000},{versementId:'x',localise:0,ordinaire:5000}]);
    // (b) provision jamais localisée nulle part : aucune réserve démontrée épuisée (aucune trace)
    const jamais=monde({facture:33000,depart:10000});payer(jamais,'p1',20000,fev(15),{direct:'A',solde:false});payer(jamais,'p2',13000,fev(20),{direct:'A'});ok(calcul(jamais));
    // (c) le reliquat payé depuis un AUTRE livret, sans trace de la provision sur celui-ci
    const autre=monde({facture:33000,depart:10000,comptes:['A','B']});localiser(autre,'v',28000,fev(12));payer(autre,'p1',28000,fev(15),{direct:'A',solde:false});payer(autre,'p2',5000,fev(20),{direct:'B'});
    expect(ok(calcul(autre)).paiementsDirects).toMatchObject([{versementId:'p1',localise:28000},{versementId:'p2',localise:0,ordinaire:5000}]);
    // (d) le reliquat est daté APRÈS le jour du calcul : un fait futur n'est jamais compté comme réalisé (aucun effet) ; le même fait, une fois réalisé, est le cas B
    const plusTard=monde({facture:33000,depart:10000});localiser(plusTard,'v',28000,fev(12));payer(plusTard,'p1',28000,fev(15),{direct:'A',solde:false});payer(plusTard,'p2',5000,fev(25),{direct:'A'});
    expect(ok(calcul(plusTard,{...O,aujourdhui:fev(22)})).paiementsDirects).toMatchObject([{versementId:'p1',localise:28000},{versementId:'p2',ordinaire:null}]);
    garde(calcul(plusTard,O),A_CONFIRMER,'paiement-direct:pd-p2');                                  // réalisé le 28 février : « à vérifier »
    // (e) le reliquat daté de mars, calcul fait en février : toujours sans effet (comportement d'avant)
    const mars=monde({facture:33000,depart:10000});localiser(mars,'v',28000,fev(12));payer(mars,'p1',28000,fev(15),{direct:'A',solde:false});payer(mars,'p2',5000,'2027-03-05',{direct:'A'});
    expect(ok(calcul(mars)).paiementsDirects).toMatchObject([{versementId:'p1',localise:28000},{versementId:'p2',ordinaire:null}]);
  });
  it('B-7 : les autres réserves du livret sont protégées : le refus d’avant (`paiement-depasse-localisation`) précède le nouveau motif ; la confirmation ordinaire protège toujours les autres réserves',()=>{
    const e=reliquat({confirme:false});ajouterProvision2(e,3500);localiser(e,'v2',7000,fev(14),'A','prov2');
    garde(calcul(e),'paiement-depasse-localisation','paiement-direct:pd-p2');
    const c=reliquat();ajouterProvision2(c,3500);localiser(c,'v2',7000,fev(14),'A','prov2');
    // avec la confirmation : les 70 € de prov2 restent réservés sur ce livret (stock 100 € + 280 € + 70 € − 280 € − 50 € = 120 €, dont 70 € de réserve, 50 € libres)
    expect(compte(ok(calcul(c)).resultat)).toMatchObject({solde:12000,reserve:7000,libre:5000});
    // et si le stock ne couvre plus cette réserve (livret de départ de 40 € seulement), la confirmation seule ne suffit pas
    const court=reliquat({depart:4000});ajouterProvision2(court,3500);localiser(court,'v2',7000,fev(14),'A','prov2');garde(calcul(court),'stock-ou-reserves-a-ventiler');
  });
  it('B-8 : un paiement réel sans réserve ni provision (cas ordinaire) ou entièrement localisé reste calculé comme avant ; l’ordre de saisie est indifférent ; les entrées ne sont jamais modifiées',()=>{
    const complet=monde({facture:30000,depart:10000});localiser(complet,'v',28000,fev(12));payer(complet,'p1',28000,fev(15),{direct:'A',solde:false});
    ok(calcul(complet));
    const m=reliquat({confirme:false}),avant=JSON.stringify(m);calcul(m);expect(JSON.stringify(m)).toBe(avant);
    const inverse=reliquat({confirme:false});inverse.ff.versements!.reverse();inverse.ee.paiementsDepuisEpargne!.reverse();
    garde(calcul(inverse),A_CONFIRMER,'paiement-direct:pd-p2');
  });
  it('B-9 : une correction après la confirmation (montant ou date du reliquat modifiés) rend la confirmation périmée : « à vérifier », jamais réappliquée ; sans confirmation, « à confirmer »',()=>{
    const c=reliquat();c.ff.versements!.find(v=>v.id==='p2')!.montant=5100;garde(calcul(c),'paiement-ordinaire-confirmation-invalide');
    const d=reliquat();d.ff.versements!.find(v=>v.id==='p2')!.dateReelle=fev(21);garde(calcul(d),'paiement-ordinaire-confirmation-invalide');
    const s=reliquat({confirme:false});s.ff.versements!.find(v=>v.id==='p2')!.montant=5100;garde(calcul(s),A_CONFIRMER);
  });
});
