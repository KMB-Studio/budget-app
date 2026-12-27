// Lot 2C-4 : propriétés du paiement direct depuis un livret, contre un modèle INDEPENDANT (sommes entières au centime,
// aucune fonction du moteur réutilisée pour l'attendu). Écrit AVANT le correctif. Données fictives, tirage reproductible.
//
// Ce que les mondes tirés au hasard doivent toujours vérifier :
//  P1  le fait « payé depuis un livret » ne change AUCUN montant du budget (aucun argent créé ou perdu) ;
//  P2  le stock d'un livret (mode « virements ») = départ + mises de côté réalisées − paiements directs réalisés ;
//  P3  lecture « mis de côté » : utilisé, net, excédent, manque, surplus = les formules des règles, par provision ;
//  P4  livret partagé : si la somme des mises de côté nettes dépasse le stock, TOUTES les provisions du livret sont à vérifier ;
//  P5  un fait déclaré deux fois ne compte qu'une fois ; l'ordre des faits ne change rien ;
//  P6  sans le fait, tout est identique à avant (forme et chiffres).
import {describe,expect,it} from 'vitest';
import {calculerBilansAvecEpargne,calculerBilansAvecEpargneEtMisesDeCote,
  type FaitsEpargne,type LienMiseDeCoteProvision} from '../../../src/engine/index';
import {GRAINES,monde} from './aides-paiement-direct';

const copie=<T,>(x:T):T=>structuredClone(x);
const sansFait=(ee:FaitsEpargne):FaitsEpargne=>{const {paiementsDepuisEpargne:_,...reste}=ee;return reste;};
const realise=(date:string,anticipeNonConfirme:boolean,aujourdhui:string)=>date<=aujourdhui&&!anticipeNonConfirme;

describe('Paiement direct depuis un livret : propriétés sur mondes tirés au hasard (modèle indépendant)',()=>{
  it(`${GRAINES} mondes : P1 aucun montant du budget ne change, P2 stock exact, P6 sans le fait rien ne change`,()=>{
    let compare=0;
    for(let g=0;g<GRAINES;g++){
      const w=monde(g);
      const avec=calculerBilansAvecEpargne(copie(w.ff),copie(w.bb),{},copie(w.ee),w.o);
      const sans=calculerBilansAvecEpargne(copie(w.ff),copie(w.bb),{},sansFait(copie(w.ee)),w.o);
      const {situationEpargne:sa,...ra}=avec,{situationEpargne:ss,...rs}=sans;
      expect(ra,`graine ${g} : le budget doit être identique`).toEqual(rs);
      // Une période « à vérifier » (K15 : mises de côté plus grandes que le reste libre) n'a pas d'équation : rien à contrôler alors.
      expect(avec.periodes.every(p=>(p.budgets.equation==null||p.budgets.equation.juste)&&p.fiabiliteDetaillee.trois.termes.juste),`graine ${g} : équation de conservation`).toBe(true);
      for(const compte of ['A','B']){
        const entrees=w.mises.filter(m=>m.compteId===compte&&m.date<=w.o.aujourdhui).reduce((s,m)=>s+m.montant,0);
        const sorties=w.paiements.filter(p=>p.compteId===compte&&realise(p.date,p.anticipeNonConfirme,w.o.aujourdhui)).reduce((s,p)=>s+p.montant,0);
        const attendu=w.depart[compte]!+entrees-sorties;
        expect(sa!.comptes.find(c=>c.id===compte)!.solde,`graine ${g}, livret ${compte}`).toBe(attendu);
        expect(ss!.comptes.find(c=>c.id===compte)!.solde,`graine ${g}, livret ${compte} sans le fait`).toBe(w.depart[compte]!+entrees);
      }
      const mois=w.o.aujourdhui.slice(0,7);
      const periode=w.paiements.filter(p=>p.date.startsWith(mois)&&realise(p.date,p.anticipeNonConfirme,w.o.aujourdhui)).reduce((s,p)=>s+p.montant,0);
      // Présent seulement si au moins un fait est fourni ; absent sinon (forme d'avant).
      expect(sa!.paiementsDirectsPeriode,`graine ${g}`).toBe(w.paiements.length>0?periode:undefined);
      expect(sa!.apportsPeriode).toBe(ss!.apportsPeriode);
      expect(sa!.misDeCotePeriode).toBe(ss!.misDeCotePeriode);
      expect(sa!.economiesPeriode).toBe(ss!.economiesPeriode);
      expect(Object.keys(ss!)).not.toContain('paiementsDirectsPeriode');
      compare++;
    }
    expect(compare).toBe(GRAINES);
  },120000);

  it(`${GRAINES} mondes : P3 et P4 lecture « mis de côté » et livret partagé`,()=>{
    let chiffres=0,aVerifier=0,avecPaiement=0,nonCites=0;
    for(let g=0;g<GRAINES;g++){
      const w=monde(g),{resultat,provisions}=calculerBilansAvecEpargneEtMisesDeCote(copie(w.ff),copie(w.bb),{},copie(w.ee),w.o,copie(w.liens));
      const stock=Object.fromEntries(resultat.situationEpargne!.comptes.map(c=>[c.id,c.solde])) as Record<string,number|null>;
      const brut=(l:LienMiseDeCoteProvision)=>w.mises.filter(m=>l.mouvementIds.includes(m.id)&&m.date<=w.o.aujourdhui).reduce((s,m)=>s+m.montant,0);
      const utilise=(l:LienMiseDeCoteProvision)=>w.paiements.filter(p=>l.paiementIds?.includes(p.id)&&realise(p.date,p.anticipeNonConfirme,w.o.aujourdhui)).reduce((s,p)=>s+p.montant,0);
      const net=(l:LienMiseDeCoteProvision)=>l.paiementIds===undefined?brut(l):Math.max(0,brut(l)-utilise(l));
      // Seules les provisions dont la réserve est connue (aucune alerte K7) sont chiffrables avant le contrôle du livret.
      const lues=w.liens.map(l=>({l,p:provisions.find(x=>x.budgetId===l.budgetId)!}));
      for(const compte of ['A','B']){
        const groupe=lues.filter(x=>x.l.compteId===compte&&x.p.reserve!==null);
        const trop=stock[compte]!==null&&groupe.reduce((s,x)=>s+net(x.l),0)>stock[compte]!;
        for(const {l,p} of groupe){
          if(trop){
            expect(p,`graine ${g}`).toMatchObject({etat:'a-verifier',misDeCote:null,manque:null,surplus:null});
            expect(p.motifs,`graine ${g}`).toContain('stock-a-verifier');aVerifier++;continue;
          }
          // Retour du 27 décembre : une facture de CETTE provision, payée depuis CE compte, réalisée, dont le lien ne cite pas le paiement ne prouve pas
          // la somme consommée : lecture à vérifier même si le livret contient assez (modèle indépendant : faits, dates, citations).
          const premier=w.mises.filter(m=>l.mouvementIds.includes(m.id)&&m.date<=w.o.aujourdhui).map(m=>m.date).sort()[0];
          const nonCite=premier!==undefined&&w.paiements.some(x=>x.taxe===(l.budgetId==='p1'?1:2)&&x.compteId===l.compteId&&
            realise(x.date,x.anticipeNonConfirme,w.o.aujourdhui)&&x.date>=premier&&!(l.paiementIds??[]).includes(x.id));
          if(nonCite){
            expect(p,`graine ${g}`).toMatchObject({etat:'a-verifier',misDeCote:null,manque:null,surplus:null});
            expect(p.motifs,`graine ${g}`).toContain('paiement-non-cite');nonCites++;continue;
          }
          expect(p.etat,`graine ${g}`).toBe('chiffre');
          expect(p.misDeCote,`graine ${g}`).toBe(brut(l));
          if(l.paiementIds===undefined){
            expect(Object.keys(p)).not.toContain('utilise');
            expect(p.manque).toBe(Math.max(0,p.reserve!-brut(l)));expect(p.surplus).toBe(Math.max(0,brut(l)-p.reserve!));
          }else{
            const u=utilise(l);avecPaiement++;
            expect(p.utilise,`graine ${g}`).toBe(u);
            expect(p.misDeCoteApresPaiements,`graine ${g}`).toBe(Math.max(0,brut(l)-u));
            expect(p.excedentPaye,`graine ${g}`).toBe(Math.max(0,u-brut(l)));
            expect(p.manque,`graine ${g}`).toBe(Math.max(0,p.reserve!-net(l)));
            expect(p.surplus,`graine ${g}`).toBe(Math.max(0,net(l)-p.reserve!));
            const attendusRealises=w.paiements.filter(x=>l.paiementIds!.includes(x.id)&&realise(x.date,x.anticipeNonConfirme,w.o.aujourdhui)).map(x=>x.id).sort();
            expect(p.paiementsRealises!.map(x=>x.id.replace('paiement-direct:','')).sort(),`graine ${g}`).toEqual(attendusRealises);
          }
          chiffres++;
        }
      }
    }
    expect(chiffres).toBeGreaterThan(GRAINES/2);
    expect(aVerifier).toBeGreaterThan(0);          // le contrôle du livret partagé est bien exercé
    expect(avecPaiement).toBeGreaterThan(GRAINES/2); // la lecture avec paiements est bien exercée
    expect(nonCites).toBeGreaterThan(0);              // le paiement direct non cité est bien exercé
  },120000);

  it(`${GRAINES} mondes : P5 doublon idempotent, ordre indifférent`,()=>{
    for(let g=0;g<GRAINES;g++){
      const w=monde(g),base=calculerBilansAvecEpargneEtMisesDeCote(copie(w.ff),copie(w.bb),{},copie(w.ee),w.o,copie(w.liens));
      const ee2=copie(w.ee);ee2.paiementsDepuisEpargne=[...ee2.paiementsDepuisEpargne!].reverse();
      const liens2=[...copie(w.liens)].reverse();
      const retourne=calculerBilansAvecEpargneEtMisesDeCote(copie(w.ff),copie(w.bb),{},ee2,w.o,liens2);
      expect(retourne.resultat.periodes.map(p=>p.resteLibre),`graine ${g}`).toEqual(base.resultat.periodes.map(p=>p.resteLibre));
      expect(retourne.resultat.situationEpargne!.comptes.map(c=>c.solde),`graine ${g}`).toEqual(base.resultat.situationEpargne!.comptes.map(c=>c.solde));
      expect([...retourne.provisions].sort((a,b)=>a.budgetId.localeCompare(b.budgetId))).toEqual([...base.provisions].sort((a,b)=>a.budgetId.localeCompare(b.budgetId)));
      if(w.paiements.length>0){
        const double=copie(w.ee);double.paiementsDepuisEpargne=[...double.paiementsDepuisEpargne!,{...double.paiementsDepuisEpargne![0]!,id:'doublon'}];
        const d=calculerBilansAvecEpargne(copie(w.ff),copie(w.bb),{},double,w.o);
        const b=calculerBilansAvecEpargne(copie(w.ff),copie(w.bb),{},copie(w.ee),w.o);
        expect(d.situationEpargne!.comptes.map(c=>c.solde),`graine ${g} : un doublon ne compte pas deux fois`).toEqual(b.situationEpargne!.comptes.map(c=>c.solde));
        expect(d.situationEpargne!.avertissements.map(a=>a.code)).toContain('paiement-direct-duplique');
      }
    }
  },120000);
});
