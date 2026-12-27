// R-C11 : aperçu informatif à partir des bilans déjà calculés.
// Aucun fait créé, aucune prolongation silencieuse du calendrier, aucun
// cumul du report et du reste propre. Le résultat ne modifie pas les bilans.
import type { ResultatFiabilite } from './fiabilite-types.ts';
import type { CategorieFaits, Centimes, Incoherence, ManqueLigne, Periode } from './types.ts';
import type { DateCivile } from './dates.ts';

export type ReportApercu =
  | { etat:'inconnu'; montant:null }
  | { etat:'a-confirmer'; montant:Centimes };

export type ApercuPeriodeSuivante =
  | { etat:'indisponible'; raison:'date-calcul-inconnue'|'periode-courante-non-calculee'|'periode-suivante-non-calculee'|'calendrier-non-contigu' }
  | {
    etat:'apercu-non-confirme';
    dateCalcul:DateCivile;
    periode:Pick<Periode,'debut'|'fin'|'nombreDeJours'|'type'|'previsionnelle'|'finPrevue'>;
    /** Les sous-totaux des faits connus ne constituent pas une preuve de disponibilité. */
    fluxConnus:{
      revenus:Centimes;
      chargesHorsProvisions:Centimes;
      epargnePrevue:Centimes;
      budgetsEtProvisions:Centimes;
      autresSurResteLibre:Centimes;
    };
    fluxIncomplets:boolean;
    resteLibrePrevisionnelPropre:Centimes|null;
    reportSepare:ReportApercu;
    fiabilite:'non-confirme'|'estime'|'insuffisant';
    manques:ManqueLigne[];
    categoriesACompleter:CategorieFaits[];
    estimes:string[];
    incoherences:Incoherence[];
  };

/** À demander au calcul financier déjà réalisé pour la date affichée :
 * si l'horizon n'inclut pas la prochaine période, le demandeur choisit de
 * recalculer avec un horizon/options explicites. L'aperçu ne devine rien. */
export function construireApercuPeriodeSuivante(resultat:ResultatFiabilite):ApercuPeriodeSuivante {
  const dateCalcul=resultat.periodes[0]?.fiabiliteDetaillee.trois.dateDuCalcul;
  if(dateCalcul==null)return {etat:'indisponible',raison:'date-calcul-inconnue'};
  const index=resultat.periodes.findIndex(p=>!p.periode.previsionnelle&&p.periode.debut<=dateCalcul&&dateCalcul<p.periode.fin&&
    (p.periode.suiviCommenceLe===null||p.periode.suiviCommenceLe<=dateCalcul));
  if(index<0)return {etat:'indisponible',raison:'periode-courante-non-calculee'};
  const courant=resultat.periodes[index]!,suivant=resultat.periodes[index+1];
  if(suivant===undefined)return {etat:'indisponible',raison:'periode-suivante-non-calculee'};
  if(courant.periode.fin!==suivant.periode.debut)return {etat:'indisponible',raison:'calendrier-non-contigu'};
  // Un aperçu prévisionnel de paie à paie conserve ses propres flux (R21),
  // mais le moteur du report ne doit jamais être prolongé dans ce calcul.
  const incomplet=suivant.calculPartiel||suivant.aVerifier||suivant.resteLibre===null||!suivant.fiabiliteDetaillee.trois.termes.juste;
  const r=courant.report;
  // Seul le report déjà calculé et non ambigu est mentionnable. Même un
  // report connu reste séparé, jamais disponible ni ajouté à l'aperçu.
  // Une déclaration explicite non ambiguë peut établir un report connu
  // lorsque le calcul propre est partiel (R-C4), sans combler ses manques.
  let heritageNonDemontre=false;
  for(let i=index;i>=0;i--){
    const p=resultat.periodes[i]!;
    if(p.report.declaration!==null){
      // La déclaration remplace le stock porté auparavant. Une déclaration
      // datée après le calcul ne peut établir un report à cette date.
      if(p.report.declaration.faiteLe.slice(0,10)>dateCalcul)heritageNonDemontre=true;
      break;
    }
    if(p.estimes.length>0||(p.report.declarationsAmbigues?.length??0)>0)heritageNonDemontre=true;
  }
  const reportConnu=r.connu&&r.total!==null&&!r.ecartNonResolu&&r.aVerifier===0&&!heritageNonDemontre&&
    (r.declarationsAmbigues?.length??0)===0&&!courant.aVerifier&&!courant.periodeProvisoire&&
    courant.fiabiliteDetaillee.trois.termes.juste&&
    (r.declaration!==null||courant.resteLibre!==null);
  const {debut,fin,nombreDeJours,type,previsionnelle,finPrevue}=suivant.periode;
  return {
    etat:'apercu-non-confirme',dateCalcul,
    periode:{debut,fin,nombreDeJours,type,previsionnelle,finPrevue},
    fluxConnus:{revenus:suivant.revenus,chargesHorsProvisions:suivant.charges,epargnePrevue:suivant.epargnePrevue,
      budgetsEtProvisions:suivant.budgetsReserves,autresSurResteLibre:suivant.depensesSurResteLibre??0},
    fluxIncomplets:incomplet,
    resteLibrePrevisionnelPropre:incomplet?null:suivant.resteLibre,
    reportSepare:reportConnu?{etat:'a-confirmer',montant:r.total!}:{etat:'inconnu',montant:null},
    fiabilite:incomplet?'insuffisant':suivant.estimes.length>0?'estime':'non-confirme',
    manques:suivant.manques.map(m=>({...m})),categoriesACompleter:[...suivant.categoriesACompleter],estimes:[...suivant.estimes],
    incoherences:suivant.incoherences.map(k=>({...k,donnees:{...k.donnees}})),
  };
}
