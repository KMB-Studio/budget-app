// Mission V1.90 : propriétés du paiement mixte (réserve localisée + épargne ordinaire) sur des mondes tirés au sort (graine fixe, données fictives).
// Écrit AVANT le code. Modèle indépendant : le même monde est décrit deux fois, avec le paiement direct CONFIRMÉ, puis avec « retour lié + retour ordinaire
// (un apport) + paiement depuis le compte courant » (mécanique E1 déjà validée, sans le nouveau fait). Les résultats budgétaires doivent être identiques,
// le stock et la conservation sont recalculés à part, en arithmétique simple, sans passer par le moteur.
import {describe,expect,it} from 'vitest';
import {alea} from './aides-paiement-direct';
import {ajouterProvision2,calcul,compte,confirmer,fev,libres,lignes,localiser,monde,payer,retour,totalDepense,type Mon} from './aides-paiement-mixte';

const GRAINES=250;
interface Desc{dotation:number;ordinaire:number;mixte:number;depart:number;partie:number|null;autre:number}
/** Réserve localisée L = 2 × dotation (février) ; facture F = L + mixte ; `depart` = épargne ordinaire sur le livret ; `partie` = premier acompte (≤ L) ou null. */
function decrire(g:number):Desc{
  const r=alea(g*31+7),entre=(a:number,b:number)=>a+Math.floor(r()*(b-a+1));
  const dotation=5000*entre(1,6),mixte=100*entre(1,200),ordinaire=100*entre(0,100);
  const L=2*dotation;
  return {dotation,ordinaire,mixte,depart:mixte+ordinaire+(r()<.2?100*entre(0,50):0),partie:r()<.5?100*entre(1,L/100-1):null,autre:r()<.4?5000*entre(1,3):0};
}
const L=(d:Desc)=>2*d.dotation,F=(d:Desc)=>L(d)+d.mixte;
function direct(d:Desc,opt:{confirme?:boolean;ecart?:number;depart?:number}={}):Mon{
  const m=monde({facture:F(d),dotation:d.dotation,depart:opt.depart??d.depart});localiser(m,'v',L(d),fev(5));
  if(d.autre>0){ajouterProvision2(m,d.autre);localiser(m,'v2',2*d.autre,fev(6),'A','prov2');}
  if(d.partie===null){payer(m,'pay',F(d),fev(20),{direct:'A'});if(opt.confirme!==false)confirmer(m,'cm','pay',d.mixte+(opt.ecart??0));}
  else{payer(m,'p1',d.partie,fev(10),{direct:'A',solde:false});payer(m,'p2',F(d)-d.partie,fev(20),{direct:'A'});if(opt.confirme!==false)confirmer(m,'cm','p2',d.mixte+(opt.ecart??0));}
  return m;
}
function reference(d:Desc):Mon{
  const m=monde({facture:F(d),dotation:d.dotation,depart:d.depart});localiser(m,'v',L(d),fev(5));
  if(d.autre>0)ajouterProvision2(m,d.autre);                                                          // même provision existante, mais sa réserve n'est pas localisée ici
  if(d.partie===null){retour(m,'r1',L(d),fev(18));retour(m,'r2',d.mixte,fev(19),false);payer(m,'pay',F(d),fev(20));}
  else{retour(m,'r1',d.partie,fev(9));payer(m,'p1',d.partie,fev(10),{solde:false});retour(m,'r2',L(d)-d.partie,fev(18));retour(m,'r3',d.mixte,fev(19),false);payer(m,'p2',F(d)-d.partie,fev(20));}
  return m;
}

describe('Paiement mixte : propriétés sur des mondes tirés au sort',()=>{
  it('confirmé : identique au geste équivalent, conservation du stock, un seul paiement, jamais un apport, aucun fait muté',()=>{
    let calcules=0;
    for(let g=0;g<GRAINES;g++){
      const d=decrire(g),a=direct(d),avant=structuredClone(a),ra=calcul(a),rb=calcul(reference(d));
      expect(a,'graine '+g).toEqual(avant);
      expect(ra.etat,'graine '+g+' '+(ra.etat==='a-verifier'?ra.motif:'')).toBe('calcule');expect(rb.etat,'référence graine '+g).toBe('calcule');
      if(ra.etat!=='calcule'||rb.etat!=='calcule')continue;
      calcules++;
      // P1 : mêmes résultats budgétaires que le geste équivalent
      expect(libres(ra.resultat),'libre graine '+g).toEqual(libres(rb.resultat));expect(lignes(ra.resultat),'lignes graine '+g).toEqual(lignes(rb.resultat));
      expect(ra.localisations,'localisations graine '+g).toEqual(d.autre>0?[{budgetId:'prov2',compteId:'A',montant:2*d.autre,origines:ra.localisations[0]?.origines}]:[]);expect(rb.localisations).toEqual([]);
      // P2 : conservation recalculée à part : stock = ordinaire de départ + réserve versée − facture ; toute la facture sort UNE fois
      const c=compte(ra.resultat),autre=2*d.autre;expect(c.solde,'stock graine '+g).toBe(d.depart+L(d)+autre-F(d));expect(c.reserve,'autre réserve intacte').toBe(autre);expect(c.libre).toBe(c.solde!-autre);
      expect(c.solde!-autre).toBe(compte(rb.resultat).solde);expect(c.libre!).toBeGreaterThanOrEqual(0);
      expect(ra.resultat.situationEpargne!.paiementsDirectsPeriode).toBe(F(d));expect(ra.paiementsDirects!.reduce((s,p)=>s+p.montant,0)).toBe(F(d));
      expect(ra.paiementsDirects!.reduce((s,p)=>s+p.localise,0)).toBe(L(d));expect(ra.paiementsDirects!.reduce((s,p)=>s+(p.ordinaire??0),0)).toBe(d.mixte);
      expect(totalDepense(ra.resultat,'prov'),'consommation unique graine '+g).toBe(F(d));
      // P3 : un paiement direct n'est jamais un apport ; seul le geste équivalent en crée
      expect(ra.resultat.situationEpargne!.apportsPeriode).toBe(0);expect(rb.resultat.situationEpargne!.apportsPeriode).toBe(F(d));
      // P4 : équation des budgets et trois montants restent justes
      expect(ra.resultat.periodes.every(p=>(p.budgets.equation==null||p.budgets.equation.juste)&&p.fiabiliteDetaillee.trois.termes.juste),'équation graine '+g).toBe(true);
    }
    expect(calcules).toBe(GRAINES);
  },300000);
  it('refusé, absent, faux d’un centime ou ordinaire insuffisant : jamais de chiffre fiable, jamais une scission devinée',()=>{
    for(let g=0;g<GRAINES;g++){
      const d=decrire(g);
      expect(calcul(direct(d,{confirme:false})),'sans confirmation graine '+g).toMatchObject({etat:'a-verifier',resultat:null,motif:'paiement-depasse-localisation'});
      for(const ecart of [-1,1])expect(calcul(direct(d,{ecart})),`écart ${ecart} graine ${g}`).toMatchObject({etat:'a-verifier',resultat:null,motif:'paiement-mixte-confirmation-invalide'});
      // ordinaire d'un centime trop court : le stock du jour ne prouve pas la couverture
      const court=calcul(direct(d,{depart:d.mixte-1}));
      expect(court,'ordinaire insuffisant graine '+g).toMatchObject({etat:'a-verifier',resultat:null});
      expect(['stock-ou-reserves-a-ventiler','stock-historique-insuffisant']).toContain((court as {motif:string}).motif);
    }
  },300000);
  it('liste vide ou absente : identique ; ordre de saisie inversé : identique',()=>{
    for(let g=0;g<GRAINES/2;g++){
      const d=decrire(g),a=direct(d),i=structuredClone(a);
      i.bb.deplacements!.reverse();i.liens.reverse();i.ff.versements!.reverse();i.ee.paiementsDepuisEpargne!.reverse();i.ff.statuts!.reverse();
      const attendu=calcul(a);expect(attendu.etat,'graine '+g).toBe('calcule');expect(calcul(i),'ordre graine '+g).toEqual(attendu);
      const s=direct(d,{confirme:false}),v=structuredClone(s);v.ee.confirmationsPaiementMixte=[];expect(calcul(v),'vide graine '+g).toEqual(calcul(s));
    }
  },300000);
});
