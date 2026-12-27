// R4.11 / S-213, décision du 23 décembre 2026 : seule une référence
// explicite à un virement réel peut renseigner la mise de côté d'une provision.
// Cette lecture ne modifie aucun fait, stock, transfert, budget ou suggestion.
import {ErreurMoteur,verifierCentimes} from './erreurs.ts';
import {comparerReserveEtMiseDeCote} from './provisions.ts';
import type {FaitsBudgets} from './budgets-types.ts';
import type {MouvementEpargne} from './epargne-types.ts';
import type {ResultatAvecEpargne} from './epargne-integration.ts';
import type {Centimes} from './types.ts';
import type {DateCivile} from './dates.ts';

export interface LienMiseDeCoteProvision {
  budgetId:string;
  compteId:string;
  /** Identifiants normalisés : 'versement:'+id pour les versements des
   * échéances d'épargne, id du déplacement pour les autres virements. */
  mouvementIds:readonly string[];
  /** 2C-4 : identifiants des faits « payé depuis l'épargne » (`PaiementDepuisEpargne.id`) qui ont payé la facture de CETTE provision depuis CE compte.
   * Absent : lecture d'avant, inchangée champ pour champ. Présent (même vide) : la sortie du compte est déduite de la mise de côté. */
  paiementIds?:readonly string[];
}
export type MotifMiseDeCoteProvision='lien-ambigu'|'provision-a-verifier'|'compte-a-verifier'|
  'mouvement-reutilise'|'mouvement-introuvable'|'compte-ou-nature-incompatible'|'sortie-a-ventiler'|'stock-a-verifier'|'historique-incomplet'|
  'paiement-introuvable'|'paiement-reutilise'|'paiement-incompatible'|'paiement-non-cite';
interface VirementLu {id:string;date:DateCivile;montant:Centimes}
export interface MiseDeCoteProvision {
  budgetId:string;
  compteId:string|null;
  /** Reliquat calculé du budget dans la période, distinct d'un solde bancaire. */
  reserve:Centimes|null;
  nonConfirme:Centimes|null;
  /** Somme des virements rattachés réalisés, si leur affectation n'est pas
   * mise en doute. Ce n'est pas une garantie de disponibilité bancaire. */
  misDeCote:Centimes|null;
  manque:Centimes|null;
  surplus:Centimes|null;
  /** Écart de couverture par les seuls virements saisis, lorsque le cumul
   * initial encore réservé n’a pas de localisation démontrée. Ce n’est
   * pas un manque physique certain sur le compte. */
  nonJustifieParVirements?:Centimes;
  etat:'chiffre'|'non-renseigne'|'a-verifier'|'partiel';
  motifs:MotifMiseDeCoteProvision[];
  virementsRealises:VirementLu[];
  virementsNonRealises:VirementLu[];
  /** 2C-4, seulement si le lien porte `paiementIds` : les factures payées depuis ce compte, réalisées ou non à la date du calcul. */
  paiementsRealises?:VirementLu[];
  paiementsNonRealises?:VirementLu[];
  /** Somme des paiements réalisés : ce que la facture a pris dans le compte. `null` tant que la lecture est à vérifier. */
  utilise?:Centimes|null;
  /** Mis de côté − utilisé, jamais sous zéro : ce qui reste réellement mis de côté pour cette provision. */
  misDeCoteApresPaiements?:Centimes|null;
  /** Payé depuis le compte AU-DELÀ de ce qui y était mis de côté pour cette provision (jamais attribué à une autre provision). */
  excedentPaye?:Centimes|null;
}
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const somme=(ns:readonly Centimes[])=>{let s=0;for(const n of ns){s+=n;verifierCentimes(s,'Mise de côté de provision');}return s;};
const ordre=(a:VirementLu,b:VirementLu)=>cmp(a.date,b.date)||cmp(a.id,b.id);
const desc=(m:MouvementEpargne):VirementLu=>({id:m.id,date:m.date,montant:m.montant});

/** Lecture interne à partir des mêmes événements normalisés que l'épargne.
 * Ne jamais inférer une affectation à partir d'un libellé, d'un solde ou
 * d'une réserve de compte. Les sorties non ventilées sont un doute, pas
 * une déduction automatique de l'un des projets d'un compte partagé. */
export function lireMisesDeCoteProvisions(resultat:ResultatAvecEpargne,faitsBudgets:FaitsBudgets,
  mouvements:readonly MouvementEpargne[],dateCalcul:DateCivile|undefined,liens:readonly LienMiseDeCoteProvision[]):MiseDeCoteProvision[]{
  if(!Array.isArray(liens)||liens.some(l=>l===null||typeof l!=='object'||
    typeof l.budgetId!=='string'||!l.budgetId.trim()||typeof l.compteId!=='string'||!l.compteId.trim()||
    !Array.isArray(l.mouvementIds)||l.mouvementIds.some((id:unknown)=>typeof id!=='string'||!id.trim())||
    (l.paiementIds!==undefined&&(!Array.isArray(l.paiementIds)||l.paiementIds.some((id:unknown)=>typeof id!=='string'||!id.trim())))))
    throw new ErreurMoteur('Liens de mise de côté : références explicites attendues.');
  const idsProvisions=new Set((faitsBudgets.liensProvisions??[]).flatMap(l=>l.mode==='provisionnee'?[l.budgetId]:[]));
  const courant=dateCalcul===undefined?undefined:resultat.periodes.find(p=>p.periode.debut<=dateCalcul&&dateCalcul<p.periode.fin&&!p.periode.previsionnelle);
  const comptes=new Map((resultat.situationEpargne?.comptes??[]).map(c=>[c.id,c]));
  const parBudget=new Map<string,LienMiseDeCoteProvision[]>();
  const references=new Map<string,number>();
  for(const l of liens){
    const g=parBudget.get(l.budgetId)??[];g.push(l);parBudget.set(l.budgetId,g);
    for(const id of l.mouvementIds)references.set(id,(references.get(id)??0)+1);
  }
  const parId=new Map(mouvements.map(m=>[m.id,m]));
  // 2C-4 : chaque fait « payé depuis l'épargne » (par son identifiant) vers le paiement normalisé qui le porte.
  const paiementsParEntree=new Map<string,Extract<MouvementEpargne,{type:'paiement'}>>();
  for(const m of mouvements)if(m.type==='paiement')for(const e of m.entreeIds)paiementsParEntree.set(e,m);
  const referencesPaiements=new Map<string,number>();
  for(const l of liens)for(const id of new Set<string>((l.paiementIds??[]).map((e:string)=>paiementsParEntree.get(e)?.id).filter((x:string|undefined):x is string=>x!==undefined)))
    referencesPaiements.set(id,(referencesPaiements.get(id)??0)+1);
  const echeancesDuBudget=new Map<string,Set<string>>();
  for(const l of faitsBudgets.liensProvisions??[])if(l.mode==='provisionnee'){
    const g=echeancesDuBudget.get(l.budgetId)??new Set<string>();g.add(l.echeanceCle);echeancesDuBudget.set(l.budgetId,g);
  }
  const infos:MiseDeCoteProvision[]=[];
  for(const id of new Set([...idsProvisions,...parBudget.keys()].sort(cmp))){
    const groupe=parBudget.get(id)??[],l=groupe.length===1?groupe[0]:undefined;
    const ligne=courant?.budgets.lignes.find(x=>x.budgetId===id);
    const reserveConnue=idsProvisions.has(id)&&ligne!==undefined&&!courant!.incoherences.some(k=>k.code==='K7');
    const r:MiseDeCoteProvision={budgetId:id,compteId:l?.compteId??null,reserve:reserveConnue?ligne.restant:null,
      nonConfirme:reserveConnue?ligne.restantNonConfirme:null,misDeCote:null,manque:null,surplus:null,etat:'non-renseigne',motifs:[],
      virementsRealises:[],virementsNonRealises:[]};
    infos.push(r);
    const avecPaiements=l?.paiementIds!==undefined;
    if(avecPaiements){r.paiementsRealises=[];r.paiementsNonRealises=[];r.utilise=null;r.misDeCoteApresPaiements=null;r.excedentPaye=null;}
    const motif=(m:MotifMiseDeCoteProvision)=>{if(!r.motifs.includes(m))r.motifs.push(m);};
    if(!reserveConnue)motif('provision-a-verifier');
    if(groupe.length>1)motif('lien-ambigu');
    if(l===undefined){if(r.motifs.length)r.etat='a-verifier';continue;}
    const compte=comptes.get(l.compteId);
    if(compte===undefined||compte.ferme||dateCalcul===undefined)motif('compte-a-verifier');
    for(const ref of new Set(l.mouvementIds)){
      if((references.get(ref)??0)!==1){motif('mouvement-reutilise');continue;}
      const m=parId.get(ref);
      if(m===undefined){motif('mouvement-introuvable');continue;}
      if(m.type!=='versement'||m.compteId!==l.compteId){motif('compte-ou-nature-incompatible');continue;}
      if(compte===undefined||dateCalcul===undefined)continue;
      if(m.realise&&m.date<=dateCalcul)r.virementsRealises.push(desc(m));
      else r.virementsNonRealises.push(desc(m));
    }
    const dejaLus=new Set<string>();
    for(const ref of new Set<string>(l.paiementIds??[])){
      const m=paiementsParEntree.get(ref);
      if(m===undefined){motif('paiement-introuvable');continue;}
      // Plusieurs faits (ou plusieurs références) peuvent désigner le MÊME paiement normalisé : il n'est lu qu'une fois, jamais deux fois 600,00 €.
      if(dejaLus.has(m.id))continue;
      dejaLus.add(m.id);
      if((referencesPaiements.get(m.id)??0)!==1){motif('paiement-reutilise');continue;}
      // Jamais deviné : même compte que le lien, et facture rattachée à une échéance explicitement liée à CETTE provision.
      if(m.compteId!==l.compteId||m.echeanceCle===null||!(echeancesDuBudget.get(id)?.has(m.echeanceCle)??false)){motif('paiement-incompatible');continue;}
      if(compte===undefined||dateCalcul===undefined)continue;
      if(m.realise&&m.date<=dateCalcul)r.paiementsRealises!.push(desc(m));
      else r.paiementsNonRealises!.push(desc(m));
    }
    r.virementsRealises.sort(ordre);
    r.virementsNonRealises.sort(ordre);
    r.paiementsRealises?.sort(ordre);
    r.paiementsNonRealises?.sort(ordre);
    const premier=r.virementsRealises[0]?.date;
    if(premier!==undefined&&dateCalcul!==undefined&&mouvements.some(m=>m.realise&&m.date>=premier&&m.date<=dateCalcul&&
      (m.type==='apport'&&m.compteId===l.compteId||m.type==='interne'&&m.deCompteId===l.compteId)))motif('sortie-a-ventiler');
    if(r.motifs.length){r.etat='a-verifier';continue;}
    // Une affectation chiffrée, même de zéro, est distincte d'aucun lien.
    r.misDeCote=somme(r.virementsRealises.map(v=>v.montant));
    if(avecPaiements){
      r.utilise=somme(r.paiementsRealises!.map(v=>v.montant));
      r.misDeCoteApresPaiements=Math.max(0,r.misDeCote-r.utilise);
      r.excedentPaye=Math.max(0,r.utilise-r.misDeCote);
    }
    r.etat='chiffre';
  }
  // Contrôle commun du livret partagé : les affectations exclusives ne
  // peuvent dépasser un stock connu et suffisamment récent. Jamais de
  // ventilation arbitraire du manque entre les différentes provisions.
  for(const [id,compte] of comptes){
    const groupe=infos.filter(r=>r.compteId===id&&r.misDeCote!==null);
    // 2C-4 : une facture payée depuis le livret l'a vidé d'autant ; ce qui reste mis de côté est net de ces paiements, sinon le stock
    // serait comparé à des sommes déjà sorties. Jamais de ventilation arbitraire d'un excédent entre plusieurs provisions.
    const net=(r:MiseDeCoteProvision):Centimes=>r.misDeCoteApresPaiements??r.misDeCote!;
    const derniere=groupe.flatMap(r=>[...r.virementsRealises,...(r.paiementsRealises??[])].map(v=>v.date)).sort(cmp).at(-1);
    const soldeComparable=compte.solde!==null&&(compte.mode==='virements'||compte.dernierSoldeDeclare!==null&&
      (derniere===undefined||compte.dernierSoldeDeclare.date>=derniere));
    if(soldeComparable&&somme(groupe.map(net))>compte.solde!){
      for(const r of groupe){
        r.motifs.push('stock-a-verifier');r.misDeCote=null;r.etat='a-verifier';
        if(r.misDeCoteApresPaiements!==undefined){r.misDeCoteApresPaiements=null;r.excedentPaye=null;}
      }
    }
  }
  // 2C-4 (retour indépendant) : une facture de CETTE provision, payée depuis CE compte, réalisée, que le lien ne cite pas. Le stock peut suffire sans
  // prouver quelle somme a été consommée : la lecture est à vérifier, jamais un « surplus » certain. Même fenêtre que `sortie-a-ventiler` : un paiement
  // antérieur au premier virement rattaché n'a pas pu consommer ces virements. Un paiement d'un autre compte, ou non réalisé, n'annule rien.
  // Les autres provisions du même compte ne sont pas touchées : leur lecture reste celle que leurs propres références démontrent.
  const paiementsLus=mouvements.filter((m):m is Extract<MouvementEpargne,{type:'paiement'}>=>m.type==='paiement');
  if(paiementsLus.length>0&&dateCalcul!==undefined)for(const r of infos){
    const groupe=parBudget.get(r.budgetId),premier=r.virementsRealises[0]?.date;
    if(r.etat!=='chiffre'||groupe===undefined||groupe.length!==1||premier===undefined)continue;
    const l=groupe[0]!,cites=new Set<string>(l.paiementIds??[]),echeances=echeancesDuBudget.get(r.budgetId);
    if(!paiementsLus.some(m=>m.realise&&m.date<=dateCalcul&&m.date>=premier&&(m.compteId===undefined||m.compteId===l.compteId)&&
      m.echeanceCle!==null&&(echeances?.has(m.echeanceCle)??false)&&!m.entreeIds.some(e=>cites.has(e))))continue;
    r.motifs.push('paiement-non-cite');r.misDeCote=null;r.etat='a-verifier';
    if(r.misDeCoteApresPaiements!==undefined){r.utilise=null;r.misDeCoteApresPaiements=null;r.excedentPaye=null;}
  }
  for(const r of infos){
    if(r.etat==='chiffre'&&r.reserve!==null&&r.nonConfirme!==null&&r.misDeCote!==null){
      // 2C-4 : la comparaison se fait sur le net (après paiements directs), sinon sur le brut d'avant.
      const c=comparerReserveEtMiseDeCote(r.reserve,r.nonConfirme,r.misDeCoteApresPaiements??r.misDeCote);
      const initialRestant=courant?.budgets.lignes.find(b=>b.budgetId===r.budgetId)?.cumulInitialDeclare?.restantNonConfirme??0;
      // Une réserve initiale encore non localisée peut déjà se trouver sur
      // le compte. Ne compter que les virements rattachés, sans transformer
      // cet écart de preuve en manque physique certain ni attribuer le solde.
      if(initialRestant>0&&c.manque!==null&&c.manque>0){
        r.nonJustifieParVirements=c.manque;r.etat='partiel';r.motifs.push('historique-incomplet');
      }else{r.manque=c.manque;r.surplus=c.surplus;}
    }
  }
  for(const r of infos)r.motifs.sort(cmp);
  return infos;
}
