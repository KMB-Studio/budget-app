// 2C-3, V1–V6 / M2–M3 : modèle pur des observations et mouvements d'épargne.
// Aucun de ces résultats n'est une entrée du calcul du reste libre.
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { controlerStockSuivi, type ObservationPourControle } from './epargne-controle-stock.ts';
import { estDateValide, type DateCivile } from './dates.ts';
import type { Centimes } from './types.ts';
import type { AvertissementEpargne, CompteEpargne, FaitsEpargne, MontantDepart, MouvementEpargne, OptionsSituationEpargne, RapprochementEpargne, RentreePourEpargne, SituationCompteEpargne, SituationEpargne, SoldeEpargne } from './epargne-types.ts';
const cmp = (a: string,b: string): number => a < b ? -1 : a > b ? 1 : 0;
const somme = (n: readonly Centimes[]): Centimes => { const r=n.reduce((t,v)=>t+v,0);verifierCentimes(r,'Somme épargne');return r; };
const idValide = (v: unknown): v is string => typeof v==='string' && v.trim().length>0;
function id(v: unknown, vus: Set<string>, contexte: string): asserts v is string {
  if (!idValide(v) || vus.has(v)) throw new ErreurMoteur(`${contexte} : identifiant vide ou déjà utilisé.`);
  vus.add(v);
}
function date(v: unknown): asserts v is DateCivile { if (!estDateValide(v)) throw new ErreurMoteur('Épargne : date civile invalide.'); }
function rang(v: unknown): void { if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1) throw new ErreurMoteur('Épargne : le rang de saisie doit être un entier positif.'); }
function montant(v: unknown, signe: 'libre'|'positif'|'non-negatif'): asserts v is Centimes {
  verifierCentimes(v,'Épargne'); if ((signe==='positif' && v<=0)||(signe==='non-negatif'&&v<0)) throw new ErreurMoteur('Épargne : montant hors limites.');
}
interface Net { id:string; date:DateCivile; montant:Centimes; ambigu:boolean }
const ordreSolde = (a:SoldeEpargne,b:SoldeEpargne):number => cmp(a.date,b.date)||a.rang-b.rang||cmp(a.id,b.id);
function observationDuJour(soldes: readonly SoldeEpargne[], jour:DateCivile): SoldeEpargne|null {
  const duJour=soldes.filter(s=>s.date===jour);
  if (!duJour.length) return null;
  const dernier=duJour.at(-1)!;
  return duJour.some(s=>s.rang===dernier.rang&&s.montant!==dernier.montant)?null:dernier;
}
function ancrage(soldes: readonly SoldeEpargne[], jour:DateCivile, strict=false): SoldeEpargne|null {
  const dernier=soldes.filter(s=>strict?s.date<jour:s.date<=jour).at(-1);
  return dernier===undefined?null:observationDuJour(soldes,dernier.date);
}
function netsDuCompte(compteId:string,mouvements:readonly MouvementEpargne[],comptes:ReadonlySet<string>):Net[] {
  const nets:Net[]=[];
  for(const m of mouvements){
    if(m.type==='interne') {
      if(m.deCompteId===compteId) nets.push({id:m.id,date:m.date,montant:-m.montant,ambigu:false});
      if(m.versCompteId===compteId) nets.push({id:m.id,date:m.date,montant:m.montant,ambigu:false});
      // Une identité inconnue n'est pas attribuée automatiquement à un autre compte.
    } else if(m.compteId===compteId || m.compteId===undefined || !comptes.has(m.compteId)) {
      nets.push({id:m.id,date:m.date,montant:m.type==='versement'||m.type==='remboursement'?m.montant:-m.montant,ambigu:m.compteId!==compteId});
    }
  }
  return nets;
}
function stock(mode:CompteEpargne['mode'], a:SoldeEpargne|null, nets:readonly Net[], jour:DateCivile):Centimes|null {
  if(a===null) return null;
  if(mode==='soldes')return a.montant;
  const depuis=nets.filter(m=>m.date>=a.date&&m.date<=jour);
  if(depuis.some(m=>m.ambigu||m.date===a.date))return null;
  return somme([a.montant,...depuis.map(m=>m.montant)]);
}
interface Baisse { compteId:string; soldeId:string; debut:DateCivile; fin:DateCivile; montant:Centimes }
function comparerVariation(a:SoldeEpargne|null,b:SoldeEpargne|null,nets:readonly Net[]):SituationCompteEpargne['variation'] {
  if(a===null || b===null || a.date>=b.date)return {montant:null,expliquee:null,nonExpliquee:null};
  const delta=somme([b.montant,-a.montant]);
  const intervalle=nets.filter(m=>m.date>=a.date&&m.date<=b.date);
  if(intervalle.some(m=>m.ambigu||m.date===a.date||m.date===b.date))return {montant:delta,expliquee:null,nonExpliquee:null};
  const expliquee=somme(intervalle.map(m=>m.montant));
  return {montant:delta,expliquee,nonExpliquee:somme([delta,-expliquee])};
}
function lireCompte(c:CompteEpargne,ids:Set<string>):void {
  id(c.id,ids,'Compte épargne');if(!idValide(c.libelle))throw new ErreurMoteur('Compte épargne : intitulé obligatoire.');
  if(c.mode!=='soldes'&&c.mode!=='virements')throw new ErreurMoteur('Compte épargne : mode inconnu.');
  if(c.fermeLe!==undefined)date(c.fermeLe);
  const soldes=new Set<string>();for(const s of c.soldes){id(s.id,soldes,'Solde');date(s.date);rang(s.rang);montant(s.montant,'libre');}
  const reserves=new Set<string>();for(const r of c.reserves){id(r.id,reserves,'Réserve');if(!idValide(r.libelle))throw new ErreurMoteur('Réserve : intitulé obligatoire.');montant(r.montant,'non-negatif');if(r.cible){montant(r.cible.montant,'non-negatif');if(r.cible.dateCible!==undefined)date(r.cible.dateCible);}}
}
function lireMontantsDepart(faits:FaitsEpargne,o:OptionsSituationEpargne):{montantDepart:MontantDepart|null;historiqueMontantsDepart:MontantDepart[]} {
  const ids=new Set<string>();const a=(faits.montantsDepart??[]).map(x=>{id(x.id,ids,'Montant de départ');date(x.date);rang(x.rang);montant(x.montant,'libre');return {...x};}).sort((x,y)=>x.rang-y.rang||cmp(x.id,y.id));
  const actifs=a.filter(x=>x.annule!==true&&x.date<=o.dateDuCalcul);const dernier=actifs.at(-1);
  const valeur=dernier!==undefined&&!actifs.some(x=>x.id!==dernier.id&&x.rang===dernier.rang)?dernier:null;
  return {montantDepart:valeur,historiqueMontantsDepart:a};
}
function rapprochements(baisse:readonly Baisse[], mouvements:readonly MouvementEpargne[], rentrees:readonly RentreePourEpargne[]):RapprochementEpargne[] {
  const candidats:RapprochementEpargne[]=[];
  for (const r of rentrees) {
    for (const b of baisse) if(r.date>b.debut&&r.date<=b.fin&&r.montant===b.montant)candidats.push({type:'variation',compteId:b.compteId,soldeId:b.soldeId,rentreeId:r.id,montant:r.montant,ambigu:false});
    for (const m of mouvements) if(m.type==='apport'&&m.date===r.date&&m.montant===r.montant)candidats.push({type:'apport',mouvementId:m.id,rentreeId:r.id,montant:r.montant,ambigu:false,...(m.compteId===undefined?{}:{compteId:m.compteId})});
  }
  const sources=new Map<string,number>(),revenus=new Map<string,number>();
  const source=(c:RapprochementEpargne):string=>JSON.stringify([c.type,c.type==='apport'?c.mouvementId:[c.compteId,c.soldeId]]);
  for(const c of candidats){sources.set(source(c),(sources.get(source(c))??0)+1);revenus.set(c.rentreeId,(revenus.get(c.rentreeId)??0)+1);}
  return candidats.map(c=>({...c,ambigu:sources.get(source(c))!==1||revenus.get(c.rentreeId)!==1})).sort((a,b)=>cmp(a.rentreeId,b.rentreeId)||cmp(source(a),source(b)));
}
/** Couche pure du lot 2C-3 ; le moteur appelant fournit uniquement ses faits normalisés et le calendrier. */
export function calculerSituationEpargne(faits:FaitsEpargne, mouvements:readonly MouvementEpargne[], rentrees:readonly RentreePourEpargne[], o:OptionsSituationEpargne):SituationEpargne {
  for(const d of [o.dateDuCalcul,o.debutSuivi,o.periodeDebut,o.periodeFin])date(d);
  if(o.periodeDebut>=o.periodeFin)throw new ErreurMoteur('Épargne : période vide.');
  const ids=new Set<string>();const comptes=[...(faits.comptes??[])].sort((a,b)=>cmp(a.id,b.id));for(const c of comptes)lireCompte(c,ids);
  const avertissements:AvertissementEpargne[]=[];const mIds=new Set<string>();
  for(const m of mouvements){id(m.id,mIds,'Mouvement épargne');date(m.date);montant(m.montant,'positif');if(typeof m.realise!=='boolean')throw new ErreurMoteur('Mouvement épargne : état réel obligatoire.');
    if(m.type==='interne'){if(!idValide(m.deCompteId)||!idValide(m.versCompteId)||m.deCompteId===m.versCompteId)throw new ErreurMoteur('Virement interne : deux comptes distincts sont nécessaires.');}
    else if(m.type!=='versement'&&m.type!=='apport'&&m.type!=='paiement'&&m.type!=='remboursement')throw new ErreurMoteur('Mouvement épargne : nature inconnue.');
    else if(m.compteId!==undefined&&!idValide(m.compteId))throw new ErreurMoteur('Mouvement épargne : identifiant de compte invalide.');
  }
  const reels=mouvements.filter(m=>m.realise&&m.date<=o.dateDuCalcul).sort((a,b)=>cmp(a.date,b.date)||cmp(a.id,b.id));
  for(const m of reels){const references=m.type==='interne'?[m.deCompteId,m.versCompteId]:m.compteId===undefined?[]:[m.compteId];for(const ref of references)if(!ids.has(ref))avertissements.push({code:'compte-inconnu',compteId:ref,mouvementId:m.id});}
  const rIds=new Set<string>();for(const r of rentrees){id(r.id,rIds,'Rentrée');date(r.date);montant(r.montant,'positif');if(typeof r.realise!=='boolean')throw new ErreurMoteur('Rentrée : état réel obligatoire.');}
  const candidates:Baisse[]=[];const sorties:SituationCompteEpargne[]=[];
  const observations: ObservationPourControle[] = [];
  const calendrier=[...new Set(o.periodesRestantes??[])].sort();for(const d of calendrier)date(d);
  for(const c of comptes){
    const soldes=c.soldes.map(s=>({...s})).sort(ordreSolde);const nets=netsDuCompte(c.id,reels,ids);
    const dates=[...new Set(soldes.map(s=>s.date))].sort();
    for(const d of dates){
      const meme=soldes.filter(s=>s.date===d);if(meme.length>1)avertissements.push({code:'soldes-meme-jour',compteId:c.id,date:d});
      if(observationDuJour(soldes,d)===null)avertissements.push({code:'rang-ambigu',compteId:c.id,date:d});
      if(d>o.dateDuCalcul)avertissements.push({code:'date-future',compteId:c.id,date:d});if(d<o.debutSuivi)avertissements.push({code:'avant-suivi',compteId:c.id,date:d});
    }
    const ferme=c.fermeLe!==undefined&&c.fermeLe<=o.dateDuCalcul;
    if(ferme&&nets.some(n=>n.date>c.fermeLe!))avertissements.push({code:'compte-ferme',compteId:c.id,date:c.fermeLe});
    const dernier=ancrage(soldes,o.dateDuCalcul);const valeur=stock(c.mode,dernier,nets,o.dateDuCalcul);
    if(valeur===null)avertissements.push({code:dernier===null?'stock-inconnu':'stock-ambigu',compteId:c.id});
    if(valeur!==null&&valeur<0)avertissements.push({code:'stock-negatif',compteId:c.id,montant:-valeur});
    for(const sortie of nets.filter(n=>!n.ambigu&&n.montant<0)){
      const reference=ancrage(soldes,sortie.date,true);const memeJour=nets.filter(n=>n.date===sortie.date);
      const before=reference===null||dates.includes(sortie.date)||memeJour.length>1?null:stock(c.mode,reference,nets.filter(n=>n.date<sortie.date),sortie.date);
      if(before===null)avertissements.push({code:'stock-inconnu',compteId:c.id,mouvementId:sortie.id,date:sortie.date});
      else {const manque=Math.max(0,-sortie.montant-Math.max(0,before));if(manque>0)avertissements.push({code:'A2',compteId:c.id,mouvementId:sortie.id,montant:manque,date:sortie.date});}
    }
    const passees=dates.filter(d=>d<=o.dateDuCalcul);
    for (const d of passees) {
      const solde = observationDuJour(soldes,d);
      if (solde !== null) observations.push({ compteId: c.id, solde });
    }
    let variation:SituationCompteEpargne['variation']={montant:null,expliquee:null,nonExpliquee:null};
    for(let i=1;i<passees.length;i++){const a=observationDuJour(soldes,passees[i-1]!);const b=observationDuJour(soldes,passees[i]!);variation=comparerVariation(a,b,nets);if(a&&b&&variation.nonExpliquee!==null&&variation.nonExpliquee<0)candidates.push({compteId:c.id,soldeId:b.id,debut:a.date,fin:b.date,montant:-variation.nonExpliquee});}
    const reserve=somme(c.reserves.map(r=>r.montant));const nonCouvert=valeur===null?null:Math.max(0,reserve-Math.max(0,valeur));
    if(nonCouvert!==null&&nonCouvert>0)avertissements.push({code:'K9',compteId:c.id,montant:nonCouvert});
    const libre=valeur===null||valeur<0||nonCouvert!==0?null:somme([valeur,-reserve]);
    const cibles=c.reserves.filter(r=>r.cible!==undefined).sort((a,b)=>cmp(a.id,b.id)).map(r=>{
      const obj=r.cible!;const manque=Math.max(0,obj.montant-r.montant);const cible=obj.dateCible;
      const periodes=cible===undefined?[]:calendrier.filter(d=>d>=o.periodeDebut&&d<=cible);
      if(!manque||cible===undefined||cible<o.dateDuCalcul||(o.finCalendrier!==undefined&&cible>=o.finCalendrier)||o.ecartNonResolu||libre===null||!periodes.length)return {reserveId:r.id,manque,versements:[]};
      const q=Math.floor(manque/periodes.length),reste=manque%periodes.length;
      return {reserveId:r.id,manque,versements:periodes.map((periodeDebut,i)=>({periodeDebut,montant:q+(i<reste?1:0)}))};
    });
    sorties.push({id:c.id,libelle:c.libelle,mode:c.mode,ferme,historiqueSoldes:soldes,dernierSoldeDeclare:dernier,solde:valeur,natureSolde:valeur===null?'inconnu':c.mode==='soldes'?'declare':'calcule',reserve,libre,variation,cibles});
  }
  avertissements.push(...controlerStockSuivi(ids,reels,observations));
  const periode=reels.filter(m=>m.date>=o.periodeDebut&&m.date<o.periodeFin);const misDeCotePeriode=somme(periode.filter(m=>m.type==='versement').map(m=>m.montant));const apportsPeriode=somme(periode.filter(m=>m.type==='apport').map(m=>m.montant));
  // 2C-4 : un paiement direct est une sortie de provenance, pas un mouvement d'épargne du budget : il n'ouvre pas « économies de la période ».
  // V1.95 : un remboursement perçu sur un livret n'est pas non plus un mouvement d'épargne du budget (le budget l'a déjà compté) : « économies de la période » inchangées (R7.7).
  const mouvementsDeLaPeriode=periode.filter(m=>m.type!=='paiement'&&m.type!=='remboursement');
  const paiementsDirects=faits.paiementsDepuisEpargne!==undefined&&faits.paiementsDepuisEpargne.length>0?{paiementsDirectsPeriode:somme(periode.filter(m=>m.type==='paiement').map(m=>m.montant))}:{};
  return {comptes:sorties,totalEpargne:sorties.length&&sorties.every(c=>c.solde!==null)?somme(sorties.map(c=>c.solde!)):null,misDeCotePeriode,apportsPeriode,...paiementsDirects,economiesPeriode:mouvementsDeLaPeriode.length?somme([misDeCotePeriode,-apportsPeriode]):null,avertissements,rapprochements:rapprochements(candidates,reels,rentrees.filter(r=>r.realise&&r.date<=o.dateDuCalcul)),...lireMontantsDepart(faits,o)};
}
