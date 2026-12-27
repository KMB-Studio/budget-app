// R21(d) / R-C10 : suggestions de réservations, jamais d'activation.
// Une lecture du vrai calendrier budgétaire et des coûts restant à payer,
// puis une projection pure. Ne pas écrire de budget, lien ou versement.
import {ajouterJours,ajouterMois,lireDate,type DateCivile} from './dates.ts';
import {genererEcheances,lireCleEcheance} from './echeances.ts';
import {ErreurMoteur,verifierCentimes} from './erreurs.ts';
import {calculerBilansAvecBudgets} from './budgets.ts';
import {lireCoutsCalendaires,type LigneCoutAnnuel} from './couts-annuels.ts';
import {calculerProjectionProvision,estMensuelleContinue,type ProjectionProvision,type CumulInitialProvision} from './provisions.ts';
import type {Centimes,FaitsMoteur,Periode,RegleRecurrente} from './types.ts';
import type {FaitsBudgets} from './budgets-types.ts';

export interface OptionsSuggestionsProvisions {
  aujourdhui:DateCivile;
  /** Inclus, fourni explicitement pour dépasser les 12 mois par défaut. */
  jusquau?:DateCivile;
  avecPrevisions?:boolean;
  /** Demande explicite de suggestion pour une cadence normalement courte.
   * Jamais un lien ou une activation, ni une exception pour une charge mensuelle. */
  echeancesChoisies?:readonly string[];
  /** Simulation explicite d'une réserve non encore affectée dans les faits,
   * sans créer de source réelle. Le même identifiant ne compte qu'une fois. */
  cumulsSimules?:readonly {echeanceCle:string;source:CumulInitialProvision}[];
}
export type RaisonBlocageSuggestion='paiement-a-verifier'|'paiement-deja-saisi'|'date-approximative'|
  'rattachement-incompatible'|'source-a-ventiler'|'calendrier-incomplet';
export interface SuggestionProvision {
  echeanceCle:string;
  libelle:string;
  dateEcheance:DateCivile;
  montantRestant:Centimes|null;
  raisonBlocage:RaisonBlocageSuggestion|null;
  sourceSimulee?:{id:string;montant:Centimes|null};
  projection:ProjectionProvision;
}
export interface SuggestionsProvisions {
  debut:DateCivile;
  finExclue:DateCivile;
  suggestions:SuggestionProvision[];
}
const rang=(periodes:readonly Periode[],date:DateCivile)=>periodes.findIndex(p=>p.debut<=date&&date<p.fin);

/** Admissibilité de la prochaine occurrence, pas d'inférence de montant.
 * Les fréquences courtes en jours/semaines requièrent un choix ; les plus
 * longues exigent un écart démontré dans le calendrier. Les dates une
 * à une / mois concernés sont admissibles ; si deux occurrences connues se
 * suivent dans la même période ou la suivante, pas de suggestion spontanée. */
function admissible(
  regle:RegleRecurrente,ligne:LigneCoutAnnuel,periodes:readonly Periode[],
  faits:FaitsMoteur,choisie:boolean,
):boolean {
  const cle=lireCleEcheance(ligne.cle);
  if(cle===null)return false;
  const version=regle.versions.filter(v=>v.dateEffet<=cle.dateNominale).at(-1);
  if(version===undefined)return false;
  const freq=version.frequence;
  const moisLimites=new Set(version.moisConcernes??[]).size;
  const restreinte=moisLimites>0&&moisLimites<12;
  if(estMensuelleContinue(version))return false;
  const joursSemaines=freq.type==='personnalisee'&&freq.unite!=='mois';
  if(joursSemaines&&!choisie&&(freq.unite==='jours'?freq.chaque:freq.chaque*7)<=45)return false;
  if(choisie)return true;
  // Comparer les périodes réelles si la précédente occurrence est connue.
  // Une première facture isolée ou un rythme de plusieurs mois déclaré est
  // admissible sans inventer des périodes avant le début du suivi.
  const avant=genererEcheances(regle,ajouterMois(cle.dateNominale,-24),cle.dateNominale).at(-1);
  if(avant!==undefined){
    const dateAvant=faits.statuts?.find(s=>s.cle===avant.cle)?.dateNominale??avant.dateNominale;
    if(dateAvant>=ligne.date)return false;
    const precedent=rang(periodes,dateAvant),actuel=rang(periodes,ligne.date);
    if(precedent>=0&&actuel>=0&&actuel-precedent<2)return false;
    if(joursSemaines&&(precedent<0||actuel<0))return false;
    if((restreinte||freq.type==='irreguliere')&&(precedent<0||actuel<0)){
      // Pas de présomption de cycle long si ces deux dates ne sont pas
      // séparées même par deux mois civils ; un choix explicite reste possible.
      const a=lireDate(dateAvant),b=lireDate(ligne.date);
      if((b.annee-a.annee)*12+b.mois-a.mois<2)return false;
    }
  }else if(joursSemaines)return false;
  return true;
}

export function calculerSuggestionsProvisions(faits:FaitsMoteur,budgets:FaitsBudgets,options:OptionsSuggestionsProvisions):SuggestionsProvisions {
  const debut=options.aujourdhui;
  lireDate(debut,'Date du calcul des suggestions');
  const finExclue=options.jusquau===undefined?ajouterMois(debut,12):ajouterJours(options.jusquau,1);
  if(finExclue<=debut)throw new ErreurMoteur('Suggestions : horizon antérieur à la date du calcul.');
  const lecture=lireCoutsCalendaires(faits,budgets,debut,finExclue);
  // Les périodes sont les vraies périodes calculées, non un calendrier
  // mensuel fabriqué pour faire fonctionner le calcul.
  const bilan=calculerBilansAvecBudgets(faits,budgets,{aujourdhui:debut,jusquau:ajouterJours(finExclue,-1),...(options.avecPrevisions===undefined?{}:{avecPrevisions:options.avecPrevisions})});
  const periodes=bilan.periodes.map(p=>p.periode);
  const courant=rang(periodes,debut);
  const liens=budgets.liensProvisions??[];
  const choix=new Set(options.echeancesChoisies??[]);
  const simulations=options.cumulsSimules??[];
  const parEcheance=new Map<string,CumulInitialProvision[]>();
  const parSource=new Map<string,number>();
  for(const s of simulations){
    if(typeof s.source.id!=='string'||s.source.id.trim()===''||!['distincte-des-sommes-suivies','a-verifier'].includes(s.source.distinction))throw new ErreurMoteur('Source simulée de provision invalide.');
    if(s.source.montant!==null){verifierCentimes(s.source.montant,'Cumul simulé');if(s.source.montant<0)throw new ErreurMoteur('Le cumul simulé ne peut être négatif.');}
    const groupe=parEcheance.get(s.echeanceCle)??[];groupe.push(s.source);parEcheance.set(s.echeanceCle,groupe);
    parSource.set(s.source.id,(parSource.get(s.source.id)??0)+1);
  }
  const sourcesExistantes=new Set([...(budgets.cumulsInitiauxProvisions??[]).map(s=>s.id),
    ...liens.flatMap(l=>l.mode==='provisionnee'&&l.sourceInitiale!==undefined?[l.sourceInitiale]:[])]);
  const sourcesSansLien=(budgets.cumulsInitiauxProvisions??[]).some(s=>!liens.some(l=>l.mode==='provisionnee'&&l.sourceInitiale===s.id));
  const regles=new Map(faits.regles.map(r=>[r.id,r]));
  const vues=new Set<string>();
  const suggestions:SuggestionProvision[]=[];
  for(const l of lecture.lignes){
    const cle=lireCleEcheance(l.cle);
    const regle=cle===null?undefined:regles.get(cle.regleId);
    if(regle===undefined||regle.informative||!['charge','credit'].includes(regle.nature))continue;
    if(l.date>=finExclue||l.date<debut&&!l.jourApproximatif)continue;
    if(l.restant===0&&!l.estime)continue;
    // Un seul cycle actif/proposé à la fois pour une règle : ne pas
    // sauter une première facture non acquittée pour suggérer la seconde.
    if(vues.has(regle.id))continue;
    vues.add(regle.id);
    if(liens.some(lien=>lien.echeanceCle===l.cle)||!admissible(regle,l,periodes,faits,choix.has(l.cle)))continue;
    const cible=rang(periodes,l.date);
    const rangComptable=bilan.periodes.findIndex(p=>p.lignes.some(x=>x.id===l.cle));
    const ligneComptable=rangComptable<0?undefined:bilan.periodes[rangComptable]!.lignes.find(x=>x.id===l.cle);
    const groupeSimule=parEcheance.get(l.cle)??[];
    const source=groupeSimule.length===1?groupeSimule[0]:undefined;
    const sourceIncertaine=groupeSimule.length>1||(source!==undefined&&(
      source.distinction!=='distincte-des-sommes-suivies'||parSource.get(source.id)!==1||sourcesExistantes.has(source.id)));
    let raisonBlocage:RaisonBlocageSuggestion|null=null;
    if(l.motif==='paiement-a-verifier'||bilan.chargesSansCategorie.some(x=>x.regleId===regle.id&&cible>=0&&x.periodes.includes(periodes[cible]!.debut)))raisonBlocage='paiement-a-verifier';
    else if(l.jourApproximatif)raisonBlocage='date-approximative';
    else if(l.motif==='date-incertaine'||(rangComptable>=0&&rangComptable!==cible))raisonBlocage='rattachement-incompatible';
    else if(ligneComptable!==undefined&&ligneComptable.montantRecu>0||l.payeConfirme!==null&&l.payeConfirme>0)raisonBlocage='paiement-deja-saisi';
    else if(sourcesSansLien||sourceIncertaine)raisonBlocage='source-a-ventiler';
    else if(debut<faits.debutSuivi||courant<0||cible<courant||rangComptable<0)raisonBlocage='calendrier-incomplet';
    const dotations=raisonBlocage==='calendrier-incomplet'?null:periodes.slice(Math.max(0,courant),Math.max(0,cible+1)).map(p=>({
      debut:p.debut,fin:p.fin,montant:0,previsionnelle:p.previsionnelle||p.finPrevue,
    }));
    const projection=calculerProjectionProvision({mode:'suggestion',dateCalcul:debut,dateEcheance:l.date,
      montantFacture:l.restant,precision:l.estime?'approximatif':'exact',cumulAcquis:sourceIncertaine?null:source===undefined?0:source.montant,dotations,
      conflit:raisonBlocage!==null&&raisonBlocage!=='calendrier-incomplet'});
    suggestions.push({echeanceCle:l.cle,libelle:l.libelle,dateEcheance:l.date,montantRestant:l.restant,raisonBlocage,projection,...(source===undefined?{}:{sourceSimulee:{id:source.id,montant:source.montant}})});
  }
  return {debut,finExclue,suggestions};
}
