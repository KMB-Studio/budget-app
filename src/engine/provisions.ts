// Lot 2C-4 : noyau pur des provisions (R8, R-C10, R21 d, A7, K7).
// Ce noyau calcule UNE échéance explicitement sélectionnée, à partir de
// réservations normalisées. Il ne crée ni ne modifie aucun fait, budget,
// versement ou rapprochement. L'intégrateur devra imputer les montants UNE fois,
// dans la période d'échéance, et transmettre les provenances du moteur existant.

import { lireDate, type DateCivile } from './dates.ts';
import { lireCleEcheance } from './echeances.ts';
import { ErreurMoteur, verifierCentimes } from './erreurs.ts';
import { repartirAuPlusGrandReste } from './remboursements.ts';
import type { Centimes, PrecisionMontant, VersionRegle } from './types.ts';

/** @internal Une charge ordinaire de tous les mois n'a pas de suggestion de provision. */
export function estMensuelleContinue(version:VersionRegle):boolean {
  const f=version.frequence,mois=new Set(version.moisConcernes??[]).size;
  return (mois===0||mois===12)&&(f.type==='mensuelle'||(f.type==='personnalisee'&&f.unite==='mois'&&f.chaque===1));
}

/** Dotation pour cette échéance uniquement. Période [début, fin[ déjà construite
 * par le moteur de calendrier ; aucune date de paie supposée par ce noyau. */
export interface DotationProvision {
  debut: DateCivile;
  fin: DateCivile;
  montant: Centimes | null;
  precision?: PrecisionMontant;
  /** Calendrier prévisionnel, par exemple paie à paie. */
  previsionnelle?: boolean;
}

export interface EntreeProjectionProvision {
  /** 'suggestion' : charge non provisionnée ; aucune dotation active, aucun A7. */
  mode: 'active' | 'suggestion';
  dateCalcul: DateCivile;
  dateEcheance: DateCivile;
  montantFacture: Centimes | null;
  precision: PrecisionMontant;
  /** Réservation acquise AVANT la période courante, y compris cumul initial déclaré,
   * distinct des sommes réellement virées. Null : origine/cumul indéterminé. */
  cumulAcquis: Centimes | null;
  /** Les périodes normalisées ; le dernier jour couvert doit dépasser l'échéance. */
  dotations: readonly DotationProvision[] | null;
  /** Un conflit de rattachement ou une attribution non résolue (M1/M2). */
  conflit?: boolean;
}

export interface SuggestionDotationProvision {
  periodeDebut: DateCivile;
  actuelle: Centimes;
  supplement: Centimes;
  proposee: Centimes;
}
export type RaisonProjectionProvision = 'montant-inconnu' | 'calendrier-incomplet' |
  'cumul-inconnu' | 'dotation-inconnue' | 'echeance-passee' | 'a-verifier';

export interface ProjectionProvision {
  mode: EntreeProjectionProvision['mode'];
  etat: 'suffisante' | 'insuffisante' | 'incomplet';
  raison: RaisonProjectionProvision | null;
  precision: PrecisionMontant;
  calendrierPrevisionnel: boolean;
  cumulProjete: Centimes | null;
  ecart: Centimes | null;
  /** Uniquement un projet d'écart actif de cette échéance, jamais une dépense réelle. */
  depassementPrevu: { periodeDebut: DateCivile; montant: Centimes; precision: PrecisionMontant } | null;
  avertissement: { code: 'A7'; date: DateCivile; ecart: Centimes; precision: PrecisionMontant } | null;
  suggestion: SuggestionDotationProvision[];
}

function nonNegatif(v: unknown, contexte: string): asserts v is Centimes {
  verifierCentimes(v, contexte);
  if (v < 0) throw new ErreurMoteur(`${contexte} : un montant de provision ne peut pas être négatif.`);
}
function precisionValide(p: unknown): asserts p is PrecisionMontant {
  if (p !== 'exact' && p !== 'approximatif') throw new ErreurMoteur('Provision : précision inconnue.');
}
function sommeSure(a: Centimes, b: Centimes): Centimes {
  const resultat = a + b;
  verifierCentimes(resultat, 'Total de provision');
  return resultat;
}
function fauxSiDefini(v: unknown): void {
  if (v !== undefined && typeof v !== 'boolean') throw new ErreurMoteur('Provision : indicateur invalide.');
}

export function calculerProjectionProvision(e: EntreeProjectionProvision): ProjectionProvision {
  lireDate(e.dateCalcul, 'Date du calcul de provision');
  lireDate(e.dateEcheance, 'Date de la facture');
  precisionValide(e.precision);
  fauxSiDefini(e.conflit);
  if (e.mode !== 'active' && e.mode !== 'suggestion') throw new ErreurMoteur('Provision : mode inconnu.');
  if (e.montantFacture !== null) nonNegatif(e.montantFacture, 'Montant de la facture');
  if (e.cumulAcquis !== null) nonNegatif(e.cumulAcquis, 'Cumul acquis');
  const calendrier = [...(e.dotations ?? [])].sort((a,b) => a.debut.localeCompare(b.debut));
  for (let i=0;i<calendrier.length;i++) {
    const p = calendrier[i]!;
    lireDate(p.debut, 'Début de période de provision');
    lireDate(p.fin, 'Fin de période de provision');
    if (p.debut >= p.fin) throw new ErreurMoteur('Provision : période vide ou inversée.');
    if (i > 0 && calendrier[i-1]!.fin > p.debut) throw new ErreurMoteur('Provision : périodes en chevauchement.');
    if (p.montant !== null) nonNegatif(p.montant, 'Dotation de provision');
    if (p.precision !== undefined) precisionValide(p.precision);
    fauxSiDefini(p.previsionnelle);
  }
  const restantes = calendrier.filter(p => p.fin > e.dateCalcul && p.debut <= e.dateEcheance);
  const calendrierPrevisionnel = restantes.some(p => p.previsionnelle === true);
  const precision: PrecisionMontant = calendrierPrevisionnel || e.precision === 'approximatif' ||
    restantes.some(p => p.precision === 'approximatif') ? 'approximatif' : 'exact';
  const base = { mode:e.mode, precision, calendrierPrevisionnel };
  const incomplet = (raison:RaisonProjectionProvision):ProjectionProvision => ({
    ...base, etat:'incomplet', raison, cumulProjete:null, ecart:null,
    depassementPrevu:null, avertissement:null, suggestion:[],
  });
  if (e.conflit) return incomplet('a-verifier');
  if (e.montantFacture === null) return incomplet('montant-inconnu');
  if (e.dateEcheance < e.dateCalcul) return incomplet('echeance-passee');
  if (e.cumulAcquis === null) return incomplet('cumul-inconnu');
  const premiere = restantes[0];
  const derniere = restantes.at(-1);
  if (!premiere || !derniere || premiere.debut > e.dateCalcul || derniere.fin <= e.dateEcheance ||
    restantes.some((p,i) => i>0 && restantes[i-1]!.fin !== p.debut)) return incomplet('calendrier-incomplet');
  if (restantes.some(p => p.montant === null)) return incomplet('dotation-inconnue');
  if (e.mode === 'suggestion' && restantes.some(p => p.montant !== 0)) return incomplet('a-verifier');
  const cumulProjete = restantes.reduce((s,p) => sommeSure(s,p.montant!),e.cumulAcquis);
  const ecart = Math.max(0,e.montantFacture-cumulProjete);
  const supplements = ecart === 0 ? [] : repartirAuPlusGrandReste(ecart,restantes.map(() => 1));
  const suggestion = ecart === 0 ? [] : restantes.map((p,i) => ({
    periodeDebut:p.debut, actuelle:p.montant!, supplement:supplements[i]!, proposee:sommeSure(p.montant!,supplements[i]!),
  }));
  const actifInsuffisant = e.mode === 'active' && ecart > 0;
  return {
    ...base, etat:ecart === 0 ? 'suffisante' : 'insuffisante', raison:null, cumulProjete, ecart,
    depassementPrevu:actifInsuffisant ? { periodeDebut:derniere.debut,montant:ecart,precision } : null,
    avertissement:actifInsuffisant ? { code:'A7',date:e.dateEcheance,ecart,precision } : null, suggestion,
  };
}

/** L'état de réalisation est fourni par le moteur de confirmations D-C29,
 * jamais déduit de la date, de la présence d'un montant ou de factureSoldee. */
export interface PaiementProvision {
  disponible: Centimes;
  montant: Centimes;
  etat: 'realise' | 'prevu' | 'a-confirmer';
  /** Paiement effectivement complet de CETTE échéance (et non de la règle récurrente). */
  factureSoldee: boolean;
}
export function ventilerPaiementProvision(p: PaiementProvision): {
  couvert: Centimes; depassement: Centimes; reliquat: Centimes; arreterDotations: boolean;
} {
  nonNegatif(p.disponible, 'Provision disponible');
  nonNegatif(p.montant, 'Montant du paiement');
  if (typeof p.factureSoldee !== 'boolean' || !['realise','prevu','a-confirmer'].includes(p.etat)) {
    throw new ErreurMoteur('Provision : état de réalisation du paiement invalide.');
  }
  if (p.etat !== 'realise') return { couvert:0,depassement:0,reliquat:p.disponible,arreterDotations:false };
  const couvert = Math.min(p.disponible,p.montant);
  return { couvert,depassement:p.montant-couvert,reliquat:p.disponible-couvert,arreterDotations:p.factureSoldee };
}

/** Réservation déclarée avant le suivi, jamais un solde ni un versement. */
export interface CumulInitialProvision {
  id: string;
  montant: Centimes | null;
  distinction: 'distincte-des-sommes-suivies' | 'a-verifier';
}

/** Liens actifs explicites (pas une recherche par libellé/fournisseur).
 * L'absence de lien n'est pas une déclaration contradictoire. Une réserve déjà
 * suivie peut être référencée par un déplacement existant, sans nouveau fait. */
export type LienProvision =
  | { id:string; echeanceCle:string; mode:'provisionnee'; budgetId:string; sourceInitiale?:string; sourceDeplacementId?:string }
  | { id:string; echeanceCle:string; mode:'non-provisionnee'; budgetId?:never; sourceInitiale?:never; sourceDeplacementId?:never };
export interface ConflitProvision {
  code:'K7';
  raison:'echeance-en-conflit' | 'source-initiale-reutilisee' | 'identifiant-duplique' | 'affectation-initiale-reutilisee' | 'sources-initiales-contradictoires';
  echeances:string[];
  liens:string[];
}
function verifierId(id:unknown,contexte:string):asserts id is string {
  if (typeof id !== 'string' || id.trim().length===0) throw new ErreurMoteur(`${contexte} : identifiant requis.`);
}
function ajouterGroupe(groupes:Map<string,LienProvision[]>,cle:string, lien:LienProvision):void {
  const groupe=groupes.get(cle);
  if (groupe === undefined) groupes.set(cle,[lien]);
  else groupe.push(lien);
}

/** Inventaire des conflits ; ne fusionne ni ne choisit aucun lien. Deux
 * échéances d'un budget récurrent peuvent coexister, mais les réservations de
 * chacun de leurs cycles devront être ventilées par le moteur appelant. */
export function controlerLiensProvisions(liens:readonly LienProvision[]):ConflitProvision[] {
  const parEcheance=new Map<string,LienProvision[]>(), parSource=new Map<string,LienProvision[]>(), parId=new Map<string,LienProvision[]>(), parDeplacement=new Map<string,LienProvision[]>();
  const contradictoires:ConflitProvision[]=[];
  for (const l of liens) {
    verifierId(l.id,'Lien de provision');
    verifierId(l.echeanceCle,'Clé de l’échéance');
    const lu=lireCleEcheance(l.echeanceCle);
    if (lu === null) throw new ErreurMoteur('Provision : clé d’échéance invalide.');
    lireDate(lu.dateNominale,'Date de la clé d’échéance de provision');
    if(l.mode==='provisionnee') {
      verifierId(l.budgetId,'Budget de provision');
      if(l.sourceInitiale!==undefined) {
        verifierId(l.sourceInitiale,'Source du cumul initial');
        ajouterGroupe(parSource,l.sourceInitiale,l);
      }
      if(l.sourceDeplacementId!==undefined){
        verifierId(l.sourceDeplacementId,'Déplacement de la réserve initiale');
        ajouterGroupe(parDeplacement,l.sourceDeplacementId,l);
        if(l.sourceInitiale!==undefined)contradictoires.push({code:'K7',raison:'sources-initiales-contradictoires',echeances:[l.echeanceCle],liens:[l.id]});
      }
    } else if(l.mode!=='non-provisionnee' || l.budgetId!==undefined || l.sourceInitiale!==undefined || l.sourceDeplacementId!==undefined) {
      throw new ErreurMoteur('Provision : lien contradictoire ou nature inconnue.');
    }
    ajouterGroupe(parEcheance,l.echeanceCle,l);ajouterGroupe(parId,l.id,l);
  }
  const recenser=(g:Map<string,LienProvision[]>,raison:ConflitProvision['raison']):ConflitProvision[] =>
    [...g.entries()].sort(([a],[b])=>a.localeCompare(b)).filter(([,v])=>v.length>1).map(([,v])=>({
      code:'K7',raison,echeances:[...new Set(v.map(l=>l.echeanceCle))].sort(),liens:[...new Set(v.map(l=>l.id))].sort(),
    }));
  return [...recenser(parId,'identifiant-duplique'),...recenser(parEcheance,'echeance-en-conflit'),...recenser(parSource,'source-initiale-reutilisee'),...recenser(parDeplacement,'affectation-initiale-reutilisee'),...contradictoires.sort((a,b)=>a.liens[0]!.localeCompare(b.liens[0]!))];
}

/** Comparaison informative (R8.11, S-213), sans influence financière.
 * Le null indique l'absence de compte/virement renseigné, pas un zéro. */
export function comparerReserveEtMiseDeCote(reserve:Centimes,nonConfirme:Centimes,misDeCote:Centimes|null): {
  reserve:Centimes; nonConfirme:Centimes; misDeCote:Centimes|null; manque:Centimes|null; surplus:Centimes|null;
} {
  nonNegatif(reserve,'Montant réservé');nonNegatif(nonConfirme,'Part de réserve non confirmée');
  if(nonConfirme>reserve)throw new ErreurMoteur('Provision : la part non confirmée dépasse la réservation.');
  if(misDeCote!==null)nonNegatif(misDeCote,'Réellement mis de côté');
  return {reserve,nonConfirme,misDeCote,manque:misDeCote===null?null:Math.max(0,reserve-misDeCote),surplus:misDeCote===null?null:Math.max(0,misDeCote-reserve)};
}
