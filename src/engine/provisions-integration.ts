// 2C-4 : affectation des lignes existantes aux cycles de provision explicites.
// Ne fabrique aucun versement ni aucune dépense saisie. Les consommations
// calculées rejoignent le registre de morceaux des budgets, pas les flux R18.
import type { ContexteExtension } from './calcul.ts';
import type { BilanPeriodeBudgets, FaitsBudgets, Remboursement } from './budgets-types.ts';
import type { Centimes, FaitsMoteur, Ligne, OptionsCalcul } from './types.ts';
import { calculerProjectionProvision, estMensuelleContinue, controlerLiensProvisions, type ProjectionProvision, type CumulInitialProvision } from './provisions.ts';
import { lireCleEcheance, genererEcheances } from './echeances.ts';
import { preparerPaiementsProvision } from './fiabilite.ts';
import { ajouterJours, type DateCivile } from './dates.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { indexPeriodeContenant } from './periodes.ts';

export interface ConsommationProvision { budgetId:string; date:DateCivile; montant:Centimes; previsionDifferee?:true }
interface AffectationInitiale { deplacementId:string; echeanceCle:string; rang:number }
export interface PlanProvisions {
  consommations: ConsommationProvision[][];
  arrets: Map<string,number>;
  cumulsInitiaux: Map<string,{sourceId:string;montant:Centimes;origine:number}>;
  /** Référence à un déplacement existant, pas une nouvelle injection. */
  affectationsInitiales: Map<string,AffectationInitiale>;
  /** Remboursement du même rang, postérieur à un paiement réel : restitution au
   * budget, et non déduction supplémentaire du reste libre. */
  remboursementsAuBudget: Map<string,string>;
}

/** Chaque lien vise une occurrence, jamais l'ensemble d'une règle.
 * Pour le premier raccordement, un budget dédié = un cycle ; les situations
 * dont le stock commun n'est pas encore ventilé restent à vérifier. */
export function planifierProvisions(contexte:ContexteExtension,faits:FaitsMoteur,budgets:FaitsBudgets,options:OptionsCalcul):PlanProvisions | undefined {
  if(budgets.liensProvisions===undefined&&budgets.cumulsInitiauxProvisions===undefined)return undefined;
  if(budgets.liensProvisions!==undefined&&!Array.isArray(budgets.liensProvisions))throw new ErreurMoteur('Liens de provisions : liste attendue.');
  if(budgets.cumulsInitiauxProvisions!==undefined&&!Array.isArray(budgets.cumulsInitiauxProvisions))throw new ErreurMoteur('Cumuls initiaux : liste attendue.');
  const liens=budgets.liensProvisions??[];
  const sources=new Map<string,CumulInitialProvision[]>();
  for(const source of budgets.cumulsInitiauxProvisions??[]){
    if(source===null||typeof source!=='object'||typeof source.id!=='string'||source.id.trim()===''||
      (source.distinction!=='distincte-des-sommes-suivies'&&source.distinction!=='a-verifier'))
      throw new ErreurMoteur('Cumul initial de provision invalide.');
    if(source.montant!==null){
      verifierCentimes(source.montant,'Cumul initial de provision');
      if(source.montant<0)throw new ErreurMoteur('Cumul initial de provision négatif.');
    }
    const g=sources.get(source.id)??[];g.push(source);sources.set(source.id,g);
  }
  // Rang réservé aux déclarations, hors des origines de périodes (>= 0).
  const origines=new Map([...sources.keys()].sort().map((id,i)=>[id,-(i+1)]));
  const cumulsInitiaux:PlanProvisions['cumulsInitiaux']=new Map();
  const affectationsInitiales:PlanProvisions['affectationsInitiales']=new Map();
  const remboursementsAuBudget:PlanProvisions['remboursementsAuBudget']=new Map();
  const consommations:ConsommationProvision[][]=contexte.periodes.map(()=>[]);
  const arrets=new Map<string,number>();
  const conflits=controlerLiensProvisions(liens);
  const bloques=new Set(conflits.flatMap(c=>c.echeances));
  const budgetsLies=new Map<string,string[]>();
  for(const l of liens) if(l.mode==='provisionnee') {
    const g=budgetsLies.get(l.budgetId)??[];g.push(l.echeanceCle);budgetsLies.set(l.budgetId,g);
  }
  const signaler=(cles:readonly string[],raison:string):void=>{
    const uniques=[...new Set(cles)].sort();uniques.forEach(c=>bloques.add(c));
    // Les dotations et cumulés peuvent affecter les périodes antérieures à la
    // facture. Tant que l'attribution n'est pas résolue, aucune de ces périodes
    // n'est présentée comme un résultat définitif.
    for(const liste of contexte.incoherencesParPeriode)liste.push({code:'K7',message:'Le rattachement de la provision est à vérifier.',donnees:{echeances:uniques.join(','),raison}});
  };
  for(const conflit of conflits)signaler(conflit.echeances,conflit.raison);
  for(const [id,g] of [...sources].sort(([a],[b])=>a.localeCompare(b))){
    const cles=liens.filter(l=>l.mode==='provisionnee'&&l.sourceInitiale===id).map(l=>l.echeanceCle);
    if(g.length>1)signaler(cles,'source-initiale-dupliquee');
    if(cles.length===0)signaler([],'source-initiale-sans-lien');
  }
  for(const g of budgetsLies.values())if(g.length>1)signaler(g,'cycles-a-ventiler');
  // Indexer les remboursements actifs une fois, y compris les liens via
  // une part de ticket. Ne jamais rapprocher par libellé ou montant.
  const remboursementsParCle=new Map<string,Remboursement[]>();
  const remboursementsIndirects=new Set<string>();
  const depensesParId=new Map((budgets.depenses??[]).filter(d=>d.supprimee!==true).map(d=>[d.id,d]));
  for(const r of budgets.remboursements??[]){
    if(r.supprime===true)continue;
    if(r.echeanceCle!=null){
      const groupe=remboursementsParCle.get(r.echeanceCle)??[];groupe.push(r);remboursementsParCle.set(r.echeanceCle,groupe);
    }
    for(const id of r.depenseIds??[]){
      const d=depensesParId.get(id);
      if(d===undefined)continue;
      for(const [i,p] of d.parts.entries())if(p.echeanceCle!=null&&
        (r.partReference==null||r.partReference===(p.id??(d.parts.length===1?d.id:`${d.id}#${i+1}`))))
        remboursementsIndirects.add(p.echeanceCle);
    }
  }
  const classer=preparerPaiementsProvision(faits,budgets,options.aujourdhui);
  const parId=new Map<string,{ligne:Ligne;rang:number}>();
  contexte.lignesParPeriode.forEach((ls,rang)=>ls.forEach(ligne=>parId.set(ligne.id,{ligne,rang})));
  for(const l of [...liens].sort((a,b)=>a.id.localeCompare(b.id))) {
    if(l.mode!=='provisionnee'||bloques.has(l.echeanceCle))continue;
    const b=budgets.budgets.find(b=>b.id===l.budgetId);
    const cle=lireCleEcheance(l.echeanceCle)!;
    const regle=faits.regles.find(r=>r.id===cle.regleId);
    const version=regle?.versions.filter(v=>v.dateEffet<=cle.dateNominale).at(-1);
    const creditInadmissible=regle?.nature==='credit'&&(version===undefined||estMensuelleContinue(version));
    if(creditInadmissible||b===undefined||b.categories.length!==0||regle===undefined||(regle.nature!=='charge'&&regle.nature!=='credit')||regle.informative===true) {
      signaler([l.echeanceCle],'budget-ou-source-a-verifier');continue;
    }
    const source=l.sourceInitiale===undefined?undefined:sources.get(l.sourceInitiale)?.[0];
    if(l.sourceInitiale!==undefined&&source===undefined){signaler([l.echeanceCle],'budget-ou-source-a-verifier');continue;}
    if(source!==undefined&&(source.montant===null||source.distinction!=='distincte-des-sommes-suivies')){
      signaler([l.echeanceCle],'cumul-initial-a-verifier');continue;
    }
    const mouvementsTouches=(budgets.deplacements??[]).filter(d=>d.annule!==true&&[d.de,d.vers].some(e=>e.genre==='budget'&&e.budgetId===b.id));
    const mouvements=mouvementsTouches.length>0;
    let affectation:AffectationInitiale|undefined;
    if(l.sourceDeplacementId!==undefined){
      const d=mouvementsTouches.find(d=>d.id===l.sourceDeplacementId);
      const rang=d===undefined?-1:indexPeriodeContenant(contexte.periodes,d.date);
      // Premier raccordement prudent : un seul déplacement déjà enregistré de
      // budget ordinaire vers budget dédié, dans une période réelle antérieure.
      // Les anticipations et les autres mouvements restent à ventiler.
      if(d===undefined||mouvementsTouches.length!==1||d.de.genre!=='budget'||d.vers.genre!=='budget'||
        d.vers.budgetId!==b.id||budgetsLies.has(d.de.budgetId)||d.paiementAnticipe!==undefined||
        options.aujourdhui===undefined||d.date>options.aujourdhui||d.date>=cle.dateNominale||
        rang<0||contexte.periodes[rang]!.previsionnelle){
        signaler([l.echeanceCle],'affectation-initiale-a-verifier');continue;
      }
      affectation={deplacementId:d.id,echeanceCle:l.echeanceCle,rang};
    }
    if(source!==undefined&&source.montant!==null&&source.montant>0&&mouvements){
      signaler([l.echeanceCle],'provenance-cumul-initial-a-ventiler');continue;
    }
    const ajouterCumul=():void=>{
      if(source!==undefined&&source.montant!==null)cumulsInitiaux.set(b.id,{sourceId:source.id,montant:source.montant,origine:origines.get(source.id)!});
      if(affectation!==undefined)affectationsInitiales.set(b.id,affectation);
    };
    const remboursements=remboursementsParCle.get(l.echeanceCle)??[];
    // Un remboursement indirect réclame encore la ventilation de ses parts.
    if(remboursementsIndirects.has(l.echeanceCle)){signaler([l.echeanceCle],'remboursement-a-ventiler');continue;}
    const trouve=parId.get(l.echeanceCle)??contexte.lignesProvisionsHorsAffichage.get(l.echeanceCle);
    if(trouve===undefined) {
      if(remboursements.length>0){signaler([l.echeanceCle],'remboursement-a-ventiler');continue;}
      const derniere=contexte.periodes.at(-1);
      const versements=(faits.versements??[]).some(v=>v.echeanceCle===l.echeanceCle);
      if(versements||derniere!==undefined&&cle.dateNominale<derniere.fin||
        ((source!==undefined||affectation!==undefined)&&!genererEcheances(regle,cle.dateNominale,ajouterJours(cle.dateNominale,1)).some(e=>e.cle===l.echeanceCle)))
        signaler([l.echeanceCle],'echeance-introuvable');
      else ajouterCumul();
      continue;
    }
    const {ligne,rang}=trouve, periode=rang===null?undefined:contexte.periodesConnues[rang];
    if(ligne.origine!=='echeance'||ligne.informative||(ligne.nature!=='charge'&&ligne.nature!=='credit')||(periode!==undefined&&(b.debut>periode.debut||(b.archiveLe!=null&&b.archiveLe<=periode.debut)))){
      signaler([l.echeanceCle],'echeance-ou-cycle-incompatible');continue;
    }
    const morceaux=classer(ligne);
    if(morceaux===null){signaler([l.echeanceCle],'paiements-a-ventiler');continue;}
    const soldee=morceaux.length>0&&morceaux.every(m=>m.realise)&&ligne.etat==='recu-paye';
    const rangsReels=soldee?morceaux.map(m=>indexPeriodeContenant(contexte.periodesConnues,m.date)):[];
    // Décision du 22 décembre : après le dernier règlement effectivement
    // confirmé, seule sa période réelle décide de l'arrêt des dotations.
    // La facture demeure dans son rang comptable, même hors de l'affichage.
    const rangArret=soldee?rangsReels.reduce((max,i)=>Math.max(max,i),-1):undefined;
    // R9.3/R9.9 : une réception ultérieure reste une dépense négative
    // hors budget. Décision de Sylvain du 23 décembre : dans le même rang,
    // restituer à la provision selon M10 (pas de libération automatique).
    // Décision complémentaire : l'acompte reste payé, le solde reste dû.
    // On exige une chronologie vérifiable. Avant le règlement complet, le
    // cumul des restitutions ne dépasse jamais les paiements déjà réalisés.
    // Après règlement complet, le signal A1 historique des excédents demeure.
    if(remboursements.length>0){
      const partielle=ligne.etat==='partiel'&&ligne.montantPrevu!==null&&
        ligne.precisionPrevue==='exact'&&ligne.montantCompte!==null&&ligne.montantCompte>ligne.montantRecu;
      const admissible=(soldee||partielle)&&rang!==null&&periode!==undefined&&(soldee||!periode.previsionnelle)&&morceaux.length>0&&
        morceaux.every(m=>m.realise&&indexPeriodeContenant(contexte.periodesConnues,m.date)===rang);
      let invalide=!admissible;
      if(admissible){
        const payes=[...morceaux].sort((a,b)=>a.date.localeCompare(b.date));
        const recus=[...remboursements].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
        let index=0,restaurationPossible=0;
        for(const r of recus){
          if(r.paiementAnticipe!==undefined||((!soldee||r.date<periode.fin)&&(options.aujourdhui===undefined||r.date>options.aujourdhui))){
            invalide=true;break;
          }
          // Convention du moteur : dépenses du jour avant remboursements.
          while(index<payes.length&&payes[index]!.date<=r.date){restaurationPossible+=payes[index]!.montant;index++;}
          if(soldee&&index===payes.length)continue;
          if(r.montant>restaurationPossible){invalide=true;break;}
          restaurationPossible-=r.montant;
        }
      }
      if(invalide){signaler([l.echeanceCle],'remboursement-a-ventiler');continue;}
    }
    if(soldee&&rangsReels.some(i=>i<0||contexte.periodesConnues[i]!.previsionnelle||contexte.periodesConnues[i]!.debut<b.debut)){
      signaler([l.echeanceCle],'periode-reelle-a-verifier');continue;
    }
    if(rangArret!==undefined&&rang!==null&&rangArret>rang){
      // Les dotations entre rattachement et paiement doivent encore être
      // ventilées : ne pas inventer un reliquat ou un dépassement.
      signaler([l.echeanceCle],'paiement-apres-rattachement-a-ventiler');continue;
    }
    // Si la consommation et le règlement tombent dans des périodes différentes,
    // le stock comptable ne prouve pas qu'un mouvement a été couvert réellement.
    if(affectation!==undefined&&(rang===null||affectation.rang>=rang)){
      signaler([l.echeanceCle],'affectation-initiale-a-verifier');continue;
    }
    if(mouvements&&(affectation===undefined?(!soldee||rang===null||rangsReels.some(i=>i!==rang)):
        (morceaux.length>0&&(!soldee||rangsReels.some(i=>i!==rang))))){
      signaler([l.echeanceCle],'provenance-a-ventiler');continue;
    }
    ajouterCumul();
    if(rang!==null&&rang<contexte.periodes.length&&periode!==undefined)
      for(const r of remboursements)if(r.date>=periode.debut&&r.date<periode.fin)remboursementsAuBudget.set(r.id,b.id);
    if(rangArret!==undefined)arrets.set(b.id,rangArret);
    // Rien n'est ajouté au bilan d'une période hors affichage ou indéterminée.
    if(rang===null||rang>=contexte.periodes.length||periode===undefined)continue;
    // Le rang du moteur fait foi ; les dates véritables restent sur la ligne.
    // Pour la consommation du budget, seules les bornes du rang de rattachement
    // sont utilisées (ni date inventée pour le paiement, ni double imputation).
    const dansPeriode=(d:DateCivile):DateCivile=>d<periode.debut?periode.debut:d>=periode.fin?ajouterJours(periode.fin,-1):d;
    ligne.provisionBudgetId=b.id;
    for(const m of morceaux)if(m.montant>0)consommations[rang]!.push({budgetId:b.id,date:dansPeriode(m.date),montant:m.montant});
    const restantPrevu=ligne.montantCompte===null?0:Math.max(0,ligne.montantCompte-ligne.montantRecu);
    if(restantPrevu>0)consommations[rang]!.push({budgetId:b.id,date:dansPeriode(ligne.dateNominale??periode.debut),montant:restantPrevu,
      // Le solde non payé reste une projection. Restituer d'abord les
      // morceaux effectivement consommés, puis projeter le solde restant dû.
      // Aucun mouvement touchant ce budget partiel n'est admis à ce stade.
      ...(!soldee&&remboursements.some(r=>remboursementsAuBudget.get(r.id)===b.id)?{previsionDifferee:true as const}:{})});
  }
  return {consommations,arrets,cumulsInitiaux,affectationsInitiales,remboursementsAuBudget};
}


export interface ProjectionCycleProvision {
  echeanceCle:string;
  budgetId:string;
  dateEcheance:DateCivile;
  projection:ProjectionProvision;
  sourceDeplacementId?:string;
}

/** A7 du premier raccordement : les dotations et cumulés proviennent des
 * bilans, jamais d'un solde d'épargne. Les périodes non calculées ne sont pas
 * inventées. Un transfert qui change la disponibilité pendant la projection
 * exige une ventilation indépendante avant de proposer une dotation. */
export function ajouterProjectionsProvisions(periodes:BilanPeriodeBudgets[],plan:PlanProvisions|undefined,dateCalcul:DateCivile|undefined):void {
  if(plan===undefined||dateCalcul===undefined)return;
  const courant=periodes.findIndex(p=>p.periode.debut<=dateCalcul&&dateCalcul<p.periode.fin);
  if(courant<0)return;
  const p=periodes[courant]!;
  const projections:ProjectionCycleProvision[]=[];
  for(let rang=courant;rang<periodes.length;rang++)for(const ligne of periodes[rang]!.lignes) {
    const budgetId=ligne.provisionBudgetId;
    if(budgetId===undefined||ligne.dateNominale===null||plan.arrets.has(budgetId))continue;
    const depart=p.budgets.lignes.find(b=>b.budgetId===budgetId);
    if(depart===undefined||depart.archive)continue;
    const attendue=periodes[rang]!;
    const date=ligne.dateNominale;
    // Le rang de rattachement prime pour l'imputation et le nombre de dotations ;
    // le libellé et la date réelle/nominale ne sont jamais modifiés.
    const dateImputation=date<attendue.periode.debut?attendue.periode.debut:date>=attendue.periode.fin?ajouterJours(attendue.periode.fin,-1):date;
    const suite=periodes.slice(courant,rang+1);
    const budgets=suite.map(x=>x.budgets.lignes.find(b=>b.budgetId===budgetId));
    const affectation=plan.affectationsInitiales.get(budgetId);
    // Le flux de réserve déjà enregistré est inclus une seule fois : s'il est
    // antérieur au mois courant, il figure déjà dans son cumul entrant.
    const d=affectation?.rang===courant?p.budgets.deplacements.liste.find(x=>x.id===affectation.deplacementId):undefined;
    const supplement=d!==undefined&&d.nonCouvert===0?d.montant:0;
    const conflit=suite.some(x=>x.aVerifier)||budgets.some((b,i)=>b===undefined||b.archive||
      b.deplacementsEntrants!==(i===0?supplement:0)||b.deplacementsSortants!==0||b.remboursements!==0);
    const projection=calculerProjectionProvision({mode:'active',dateCalcul,dateEcheance:dateImputation,
      montantFacture:ligne.etat==='partiel'&&ligne.montantPrevu===null?null:ligne.montantCompte,
      precision:ligne.etat==='estime'||(ligne.etat==='partiel'&&ligne.precisionPrevue==='approximatif')?'approximatif':'exact',
      cumulAcquis:depart.cumuleEntrant+supplement,
      dotations:suite.map((x,i)=>({debut:x.periode.debut,fin:x.periode.fin,montant:budgets[i]?.dotation??null,previsionnelle:x.periode.previsionnelle||x.periode.finPrevue})),conflit});
    if(projection.avertissement!==null){
      projection.avertissement.date=date;
      p.avertissements.push({code:'A7',periode:p.periode.debut,message:`Provision insuffisante avant la facture « ${ligne.libelle} ».`,donnees:{echeanceCle:ligne.id,date,ecart:projection.avertissement.ecart,precision:projection.precision}});
    }
    projections.push({echeanceCle:ligne.id,budgetId,dateEcheance:date,projection,...(affectation===undefined?{}:{sourceDeplacementId:affectation.deplacementId})});
  }
  if(projections.length>0)p.projectionsProvisions=projections.sort((a,b)=>a.echeanceCle.localeCompare(b.echeanceCle));
}
