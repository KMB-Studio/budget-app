// Temps 2C-5, R13/R-C13 : lecture opt-in, sans changement du moteur ni des budgets.
// Montants en centimes. Une proposition n'est jamais un fait et ne s'applique jamais seule.
import { differenceEnJours, estDateValide, lireDate, type DateCivile } from './dates.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { calculerBilansAvecLocalisationsProvisions, type LienLocalisationProvision, type AnnulationProvisionLocalisee } from './provisions-localisation.ts';
import type { BilanPeriodeFiabilite, OptionsFiabilite } from './fiabilite-types.ts';
import type { FaitsMoteur, OptionsCalcul, Centimes } from './types.ts';
import type { DepensePeriode, FaitsBudgets } from './budgets-types.ts';
import type { FaitsReport, OptionsReport } from './report-types.ts';
import type { FaitsEpargne } from './epargne-types.ts';

export interface PartExceptionObservation {
  reference: string;
  categorie: string | null;
  montant: Centimes;
}
/** Un choix explicite de la dépense entière, sur sa ventilation normalisée.
 * Ce n'est pas une modification financière ; un instantané devenu différent ne s'applique plus. */
export interface ChoixExceptionObservation {
  depenseId: string;
  date: DateCivile;
  parts: readonly PartExceptionObservation[];
}
export interface OptionsObservation {
  periodeDebut: DateCivile;
  cycles?: 1 | 3 | 6 | 12;
  exceptions?: readonly ChoixExceptionObservation[];
}
export interface CategorieObservee {
  categorie: string | null;
  saisi: Centimes;
  habituel: Centimes;
  exceptionnel: Centimes;
}
export interface SuggestionBudgetObservation {
  categorie: string;
  montant: Centimes;
}
export interface SuggestionsObservation {
  categories: SuggestionBudgetObservation[];
  total: Centimes;
  marge: Centimes;
  manque: Centimes;
}
export type MotifObservation = 'cycle-incomplet' | 'depenses-non-confirmees' | 'fait-non-realise' | 'ressources-a-verifier' | 'categorie-manquante';
export interface ObservationPeriode {
  debut: DateCivile;
  fin: DateCivile;
  joursCycle: number;
  joursObserves: number;
  cycleComplet: boolean;
  /** Dépenses interprétables pour l’historique, indépendamment des ressources manquantes. */
  depensesVerifiables: boolean;
  /** Faits réellement datés et réalisés, sans extrapolation. Même les exceptions y restent. */
  categories: CategorieObservee[];
  depensesSaisies: Centimes;
  /** R13.1 — ressources du cycle d'après les saisies, hors report/cumulés. Une provision est comptée par sa dotation, pas par sa facture une seconde fois. */
  ressources: Centimes | null;
  dotationsProvisions: Centimes;
  /** Lecture brute R13 : ressources moins dépenses saisies, AVANT remboursements et autres mouvements ; jamais le solde d'un compte. */
  resteEstime: Centimes | null;
  remboursementsRecus: Centimes;
  propositionsExceptionnelles: ChoixExceptionObservation[];
  exceptionsConfirmees: string[];
  exceptionsAVerifier: string[];
  motifs: MotifObservation[];
  suggestions: SuggestionsObservation | null;
}
export interface HistoriqueObservation {
  cyclesDemandes: 1 | 3 | 6 | 12;
  cyclesUtilises: number;
  debutsUtilises: DateCivile[];
  categories: SuggestionBudgetObservation[] | null;
}
export type ResultatObservation =
  | { etat: 'calcule'; periode: ObservationPeriode; historique: HistoriqueObservation }
  | { etat: 'a-verifier'; motif: string };

export const SEUIL_EXCEPTION_OBSERVATION = 10000;
const comparer = (a: string,b: string) => a < b ? -1 : a > b ? 1 : 0;
const somme = (values: Iterable<Centimes>): Centimes => {
  let total=0;
  for(const x of values){verifierCentimes(x,'Observation');total+=x;verifierCentimes(total,'Observation');}
  return total;
};
function arrondiMedian(nombres: readonly Centimes[]): Centimes {
  const valeurs=[...nombres].sort((a,b)=>a-b);
  const i=Math.floor(valeurs.length/2);
  // Médiane exacte en DEmi-centimes, puis arrondi au multiple de 500 centimes.
  // Aucun arrondi intermédiaire au centime (qui pourrait déplacer une frontière).
  const double = valeurs.length % 2 ? 2n*BigInt(valeurs[i]!) : BigInt(valeurs[i-1]!)+BigInt(valeurs[i]!);
  const arrondi=Number(((double+500n)/1000n)*500n);
  verifierCentimes(arrondi,'Suggestion de budget');
  return arrondi;
}
function instantane(d: readonly DepensePeriode[]): ChoixExceptionObservation {
  return {depenseId:d[0]!.depenseId,date:d[0]!.dateReelle,parts:d.map(x=>({reference:x.reference,categorie:x.categorie,montant:x.montant})).sort((a,b)=>comparer(a.reference,b.reference))};
}
function memeChoix(a: ChoixExceptionObservation,b: ChoixExceptionObservation): boolean {
  const parts=[...a.parts].sort((x,y)=>comparer(x.reference,y.reference));
  return a.depenseId===b.depenseId && a.date===b.date && parts.length===b.parts.length &&
    parts.every((x,i)=>x.reference===b.parts[i]!.reference && x.categorie===b.parts[i]!.categorie && x.montant===b.parts[i]!.montant);
}
function lireChoix(choix: readonly ChoixExceptionObservation[]): Map<string,ChoixExceptionObservation[]> {
  if(!Array.isArray(choix))throw new ErreurMoteur('Observation : liste de choix attendue.');
  const result=new Map<string,ChoixExceptionObservation[]>();
  for(const c of choix){
    if(c===null || typeof c!=='object' || typeof c.depenseId!=='string' || c.depenseId.trim()==='' || !Array.isArray(c.parts) || c.parts.length===0)
      throw new ErreurMoteur('Observation : choix exceptionnel invalide.');
    lireDate(c.date,'Date de la dépense exceptionnelle');
    const references=new Set<string>();
    for(const p of c.parts){
      if(p===null || typeof p!=='object' || typeof p.reference!=='string' || !p.reference || references.has(p.reference) ||
        (p.categorie!==null && typeof p.categorie!=='string'))throw new ErreurMoteur('Observation : ventilation du choix invalide.');
      verifierCentimes(p.montant,'Part exceptionnelle');if(p.montant<0)throw new ErreurMoteur('Observation : part négative.');
      references.add(p.reference);
    }
    const l=result.get(c.depenseId)??[];l.push(c);result.set(c.depenseId,l);
  }
  return result;
}
function observer(p: BilanPeriodeFiabilite, choix: Map<string,ChoixExceptionObservation[]>, date: DateCivile, provisions: ReadonlySet<string>): ObservationPeriode {
  const periode=p.periode;
  const trois=p.fiabiliteDetaillee.trois;
  const nonRealises=[...trois.faitsDatesPlusTard,...(trois.faitsAConfirmer??[])];
  const refsNonRealisees=new Set(nonRealises.filter(x=>x.nature==='depense').map(x=>x.id));
  const remboursementsNonRealises=new Set(nonRealises.filter(x=>x.nature==='remboursement').map(x=>x.id));
  const depenses=p.budgets.depenses.filter(d=>d.dateReelle<=date&&!refsNonRealisees.has(d.reference));
  const parDepense=new Map<string,DepensePeriode[]>();
  const parCategorie=new Map<string|null,Set<string>>();
  for(const d of depenses){
    const l=parDepense.get(d.depenseId)??[];l.push(d);parDepense.set(d.depenseId,l);
    const s=parCategorie.get(d.categorie)??new Set<string>();s.add(d.depenseId);parCategorie.set(d.categorie,s);
  }
  const snapshots=[...parDepense.values()].map(instantane).sort((a,b)=>comparer(a.depenseId,b.depenseId));
  const exceptionsConfirmees:string[]=[];
  const exceptionsAVerifier:string[]=[];
  for(const d of snapshots){
    const decisions=choix.get(d.depenseId);
    if(decisions!==undefined){
      if(decisions.every(c=>memeChoix(c,d)))exceptionsConfirmees.push(d.depenseId);
      else exceptionsAVerifier.push(d.depenseId);
    }
  }
  for(const [id,decisions] of choix)if(!parDepense.has(id)&&decisions.some(c=>c.date>=periode.debut&&c.date<periode.fin))exceptionsAVerifier.push(id);
  exceptionsAVerifier.sort(comparer);
  const confirmees=new Set(exceptionsConfirmees);
  const categoriesParCle=new Map<string|null,CategorieObservee>();
  // Les confirmations excluent seulement la dépense des suggestions, jamais du total saisi.
  for(const d of depenses){
    const c=categoriesParCle.get(d.categorie)??{categorie:d.categorie,saisi:0,habituel:0,exceptionnel:0};
    c.saisi=somme([c.saisi,d.montant]);
    if(confirmees.has(d.depenseId))c.exceptionnel=somme([c.exceptionnel,d.montant]);
    else c.habituel=somme([c.habituel,d.montant]);
    categoriesParCle.set(d.categorie,c);
  }
  const categories=[...categoriesParCle.values()].sort((a,b)=>a.categorie===null?(b.categorie===null?0:1):b.categorie===null?-1:comparer(a.categorie,b.categorie));
  const depensesSaisies=somme(categories.map(c=>c.saisi));
  const dotationsProvisions=somme(p.budgets.lignes.filter(b=>provisions.has(b.budgetId)).map(b=>b.dotation));
  const ressources=p.calculPartiel||p.aVerifier?null:somme([p.revenus,-p.charges,-p.epargnePrevue,-dotationsProvisions]);
  const remboursementsRecus=somme(p.budgets.remboursements.liste.filter(r=>r.date<=date&&!remboursementsNonRealises.has(r.id)).map(r=>r.montant));
  const termine = periode.fin<=date && !periode.ouverte && !periode.finPrevue && !periode.previsionnelle && !p.periodeProvisoire && periode.suiviCommenceLe===null;
  const couvert = p.budgets.confirmeJusquau!==null && differenceEnJours(p.budgets.confirmeJusquau,periode.fin)<=1 && p.fiabiliteDetaillee.depensesAJour;
  const faitsAttendus = nonRealises.length!==0;
  const cycleComplet = termine && couvert && !nonRealises.some(f=>f.nature==='depense'||f.nature==='remboursement');
  const motifs:MotifObservation[]=[];
  if(!termine)motifs.push('cycle-incomplet');
  if(!couvert)motifs.push('depenses-non-confirmees');
  if(faitsAttendus)motifs.push('fait-non-realise');
  if(ressources===null || !p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes)motifs.push('ressources-a-verifier');
  if(categories.some(c=>c.categorie===null&&c.habituel>0))motifs.push('categorie-manquante');
  const depensesVerifiables=!p.aVerifier&&!motifs.includes('categorie-manquante');
  const propositionsExceptionnelles=cycleComplet?snapshots.filter(s=>{
    if(confirmees.has(s.depenseId))return false;
    const parCat=new Map<string,Centimes>();
    for(const part of s.parts)if(part.categorie!==null)parCat.set(part.categorie,somme([parCat.get(part.categorie)??0,part.montant]));
    return [...parCat].some(([cat,montant])=>montant>=SEUIL_EXCEPTION_OBSERVATION&&parCategorie.get(cat)?.size===1);
  }):[];
  let suggestions:SuggestionsObservation|null=null;
  if(motifs.length===0 && ressources!==null){
    const propositions=categories.filter((c):c is CategorieObservee & {categorie:string}=>c.categorie!==null&&
      (c.habituel>0||c.exceptionnel===0)).map(c=>({categorie:c.categorie,montant:arrondiMedian([c.habituel])}));
    const total=somme(propositions.map(c=>c.montant));
    const marge=somme([ressources,-total]);
    suggestions={categories:propositions,total,marge,manque:Math.max(0,-marge)};
  }
  const debutObserve=periode.suiviCommenceLe??periode.debut;
  const joursObserves=Math.max(0,Math.min(differenceEnJours(debutObserve,periode.fin),differenceEnJours(debutObserve,date)+1));
  return {debut:periode.debut,fin:periode.fin,joursCycle:periode.nombreDeJours,joursObserves,cycleComplet,depensesVerifiables,categories,depensesSaisies,
    ressources,dotationsProvisions,resteEstime:ressources===null?null:somme([ressources,-depensesSaisies]),remboursementsRecus,
    propositionsExceptionnelles,exceptionsConfirmees,exceptionsAVerifier,motifs,suggestions};
}
function historique(observations: readonly ObservationPeriode[], cycles: 1|3|6|12): HistoriqueObservation {
  // Fenêtre des N cycles réels demandés, non N cycles sélectionnés en allant
  // chercher arbitrairement plus loin. Une catégorie absente d'un cycle complet vaut zéro.
  const utilises=observations.filter(o=>o.cycleComplet&&o.depensesVerifiables);
  const categories=new Set<string>();
  for(const o of utilises)for(const c of o.categories)if(c.categorie!==null&&c.habituel>0)categories.add(c.categorie);
  return {cyclesDemandes:cycles,cyclesUtilises:utilises.length,debutsUtilises:utilises.map(o=>o.debut),
    categories:utilises.length===0?null:[...categories].sort(comparer).map(categorie=>({
      categorie,montant:arrondiMedian(utilises.map(o=>o.categories.find(c=>c.categorie===categorie)?.habituel??0)),
    }))};
}

/** Point d'entrée additif, déclenché seulement pour une lecture d'observation.
 * La date du calcul vient de l'appelant. Les confirmations faites après cette date
 * ne sont pas effectives pour cette lecture historique ; autres calculs inchangés. */
export function calculerObservation(faits:FaitsMoteur,faitsBudgets:FaitsBudgets,faitsReport:FaitsReport,faitsEpargne:FaitsEpargne,
  options:OptionsCalcul,observation:OptionsObservation,liens:readonly LienLocalisationProvision[]=[],optionsReport:OptionsReport={},
  optionsFiabilite:OptionsFiabilite={},annulations:readonly AnnulationProvisionLocalisee[]=[]):ResultatObservation {
  const date=options.aujourdhui;
  if(date===undefined)return {etat:'a-verifier',motif:'date-calcul-manquante'};
  lireDate(date,'Date de calcul de l’observation');
  lireDate(observation.periodeDebut,'Début de l’observation');
  const cycles=observation.cycles??1;
  if(![1,3,6,12].includes(cycles))throw new ErreurMoteur('Observation : nombre de cycles invalide.');
  const choix=lireChoix(observation.exceptions??[]);
  const confirmations=faitsBudgets.confirmations;
  // Une déclaration de complétude ne peut attester des dépenses de demain.
  // La lecture d'observation n'utilise que les déclarations effectives et
  // chronologiquement possibles ; une forme incohérente n'est jamais masquée.
  const idsConfirmation=new Set<string>();
  if(confirmations!==undefined){
    if(!Array.isArray(confirmations))return {etat:'a-verifier',motif:'confirmation-invalide'};
    for(const c of confirmations){
      if(c===null||typeof c!=='object'||typeof c.id!=='string'||c.id.trim()===''||idsConfirmation.has(c.id)||
        !estDateValide(c.periodeDebut)||!estDateValide(c.jusquau)||c.jusquau<c.periodeDebut||
        typeof c.faiteLe!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/.test(c.faiteLe)||
        !estDateValide(c.faiteLe.slice(0,10)))return {etat:'a-verifier',motif:'confirmation-invalide'};
      idsConfirmation.add(c.id);
    }
  }
  const budgets=confirmations===undefined?faitsBudgets:{...faitsBudgets,confirmations:confirmations.filter(c=>
    c.faiteLe.slice(0,10)<=date && c.faiteLe.slice(0,10)>=c.jusquau)};
  const calc=calculerBilansAvecLocalisationsProvisions(faits,budgets,faitsReport,faitsEpargne,options,liens,optionsReport,optionsFiabilite,annulations);
  if(calc.etat==='a-verifier')return {etat:'a-verifier',motif:calc.motif};
  const periodes=calc.resultat.periodes;
  const rang=periodes.findIndex(p=>p.periode.debut===observation.periodeDebut);
  if(rang<0)return {etat:'a-verifier',motif:'periode-introuvable'};
  const provisions=new Set((faitsBudgets.liensProvisions??[]).flatMap(l=>l.mode==='provisionnee'?[l.budgetId]:[]));
  const observes=periodes.slice(Math.max(0,rang+1-cycles),rang+1).map(p=>observer(p,choix,date,provisions));
  return {etat:'calcule',periode:observes.at(-1)!,historique:historique(observes,cycles)};
}

/** Lecture additive R14 : même instantané et même validation de choix que R13,
 * sans retirer ces dépenses du bilan. Un choix périmé n'est jamais confirmé. */
export function preparerLectureExceptionsObservation(choix:readonly ChoixExceptionObservation[],date:DateCivile,provisions:ReadonlySet<string>){
  const decisions=lireChoix(choix);
  return (p:BilanPeriodeFiabilite)=>{
    if(decisions.size===0)return {exceptionsConfirmees:[],exceptionsAVerifier:[]};
    const o=observer(p,decisions,date,provisions);
    return {exceptionsConfirmees:o.exceptionsConfirmees,exceptionsAVerifier:o.exceptionsAVerifier};
  };
}
