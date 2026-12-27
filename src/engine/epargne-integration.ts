// Temps 2C-3 : observations d'épargne issues des mêmes faits que les trois montants.
// La projection ne crée ni versement synthétique supplémentaire ni correction.
import { ajouterFiabilite, etatFaitEpargne, faitEpargneEstRealise, preparerEtatsVersements } from './fiabilite.ts';
import { lirePaiementsDepuisEpargne } from './epargne-paiements-directs.ts';
import { lireDestinationsRemboursement } from './epargne-destinations-remboursement.ts';
import { preparerCalculBudgets, type ObserverReserveProvision, type ObservationReserveProvision, type EtatReserveProvision } from './budgets.ts';
import { PontOriginesReport } from './pont-report.ts';
import { ErreurMoteur } from './erreurs.ts';
import { calculerSituationEpargne } from './epargne.ts';
import { lireMisesDeCoteProvisions,type LienMiseDeCoteProvision,type MiseDeCoteProvision } from './provisions-mise-de-cote.ts';
import type { FaitsMoteur, OptionsCalcul, RealiteDuFait } from './types.ts';
import type { AttributionsRemboursement, DemandeCouvertureEpargne, Deplacement, FaitsBudgets, Remboursement } from './budgets-types.ts';
import type { FaitsReport, OptionsReport } from './report-types.ts';
import type { OptionsFiabilite, ResultatFiabilite } from './fiabilite-types.ts';
import type { FaitsEpargne, MouvementEpargne, RentreePourEpargne, SituationEpargne, TransfertInterneAConfirmer, VersementOrigineEpargne } from './epargne-types.ts';

export interface ResultatAvecEpargne extends ResultatFiabilite {
  /** Information à la date du calcul. Sans date ou sans période correspondante, inconnue. */
  situationEpargne: SituationEpargne | null;
}

export function calculerBilansAvecEpargne(
  faits: FaitsMoteur,
  faitsBudgets: FaitsBudgets,
  faitsReport: FaitsReport,
  faitsEpargne: FaitsEpargne,
  options: OptionsCalcul,
  optionsReport: OptionsReport = {},
  optionsFiabilite: OptionsFiabilite = {},
): ResultatAvecEpargne {
  return calculerBilansAvecEpargneInterne(faits,faitsBudgets,faitsReport,faitsEpargne,options,optionsReport,optionsFiabilite);
}

/** Lecture additive : le même calcul et les mêmes mouvements normalisés,
 * aucune nouvelle écriture, aucun effet sur le résultat public historique. */
export function calculerBilansAvecEpargneEtMisesDeCote(
  faits:FaitsMoteur,faitsBudgets:FaitsBudgets,faitsReport:FaitsReport,faitsEpargne:FaitsEpargne,options:OptionsCalcul,
  liens:readonly LienMiseDeCoteProvision[],optionsReport:OptionsReport={},optionsFiabilite:OptionsFiabilite={},
):{resultat:ResultatAvecEpargne;provisions:MiseDeCoteProvision[]}{
  let mouvements:readonly MouvementEpargne[]=[];
  const resultat=calculerBilansAvecEpargneInterne(faits,faitsBudgets,faitsReport,faitsEpargne,options,optionsReport,optionsFiabilite,
    ms=>{mouvements=ms;});
  return {resultat,provisions:lireMisesDeCoteProvisions(resultat,faitsBudgets,mouvements,options.aujourdhui,liens)};
}
/** Point de lecture interne préparatoire à E1, sans neutralisation de flux.
 * Les snapshots sont ceux du calcul avec le pont des origines, si nécessaire.
 * Ce n'est pas une preuve de présence de l'argent sur le livret. */
export function observerReservesAvantVirements(
  faits:FaitsMoteur,faitsBudgets:FaitsBudgets,faitsReport:FaitsReport,faitsEpargne:FaitsEpargne,options:OptionsCalcul,
  budgetParMouvement:ReadonlyMap<string,string>,optionsReport:OptionsReport={},optionsFiabilite:OptionsFiabilite={},budgetsSuivis?:ReadonlySet<string>,
  budgetsHistoriquesVerifies?:ReadonlySet<string>,couvertures?:readonly DemandeCouvertureEpargne[],remboursementsPhysiques?:readonly Remboursement[],attributions?:AttributionsRemboursement,
):{resultat:ResultatAvecEpargne;observations:ReadonlyMap<string,ObservationReserveProvision>;mouvements:readonly MouvementEpargne[];etats:readonly EtatReserveProvision[]}{
  const observations=new Map<string,ObservationReserveProvision>();
  const etats=new Map<string,EtatReserveProvision>();
  const idsProvisions=new Set((faitsBudgets.liensProvisions??[]).flatMap(l=>l.mode==='provisionnee'?[l.budgetId]:[]));
  // Les ID archivés proviennent exclusivement du nouveau point d'entrée après validation de la trace d'annulation.
  const demandes=new Map([...budgetParMouvement].filter(([,id])=>idsProvisions.has(id)||budgetsHistoriquesVerifies?.has(id)===true));
  let mouvements:readonly MouvementEpargne[]=[];
  const resultat=calculerBilansAvecEpargneInterne(faits,faitsBudgets,faitsReport,faitsEpargne,options,optionsReport,optionsFiabilite,
    ms=>{mouvements=ms;},{budgetParMouvement:demandes,reinitialiser:()=>{observations.clear();etats.clear();},lire:o=>{observations.set(o.mouvementId,o);},
      ...(budgetsSuivis!==undefined&&options.aujourdhui!==undefined?{suivre:{budgets:budgetsSuivis,jusquau:options.aujourdhui,lire:(e:EtatReserveProvision)=>{etats.set(JSON.stringify([e.budgetId,e.date]),e);}}}:{})},
    undefined,couvertures,remboursementsPhysiques,attributions);
  return {resultat,observations,mouvements,etats:[...etats.values()]};
}

/** Raccordement E1 interne : calculer le seul flux financier ordinaire et
 * observer le mouvement physique complet, sans créer de fait persistant. */
export function calculerBilansAvecEpargneVentilee(
  faits:FaitsMoteur,faitsFinanciers:FaitsBudgets,deplacementsPhysiques:readonly Deplacement[],faitsReport:FaitsReport,
  faitsEpargne:FaitsEpargne,options:OptionsCalcul,optionsReport:OptionsReport,optionsFiabilite:OptionsFiabilite,
  observation?:ObserverReserveProvision,
  couvertures?:readonly DemandeCouvertureEpargne[],
  attributions?:AttributionsRemboursement,
):ResultatAvecEpargne {
  return calculerBilansAvecEpargneInterne(faits,faitsFinanciers,faitsReport,faitsEpargne,options,optionsReport,optionsFiabilite,
    undefined,observation,deplacementsPhysiques,couvertures,undefined,attributions);
}

function calculerBilansAvecEpargneInterne(
  faits:FaitsMoteur,faitsBudgets:FaitsBudgets,faitsReport:FaitsReport,faitsEpargne:FaitsEpargne,options:OptionsCalcul,
  optionsReport:OptionsReport,optionsFiabilite:OptionsFiabilite,lireMouvements?:(ms:readonly MouvementEpargne[])=>void,
  observation?:ObserverReserveProvision,
  deplacementsPhysiques?:readonly Deplacement[],
  couvertures?:readonly DemandeCouvertureEpargne[],
  /** V1.95 : la liste COMPLÈTE des remboursements, quand le monde budgétaire observé en a retiré (E1) : le stock physique ne dépend jamais du monde budgétaire observé. */
  remboursementsPhysiques?:readonly Remboursement[],
  /** V1.95 (décision 4) : la preuve explicite, par livret, de la part ordinaire des remboursements de provision (E1 seulement). */
  attributions?:AttributionsRemboursement,
):ResultatAvecEpargne{
  const calculerBudgets = preparerCalculBudgets(faits, faitsBudgets, options, couvertures, attributions);
  let base = ajouterFiabilite(calculerBudgets(undefined,[],observation), { faits, faitsBudgets, options }, faitsReport, optionsReport, optionsFiabilite);
  const aujourdhui = options.aujourdhui;
  const mouvements: MouvementEpargne[] = [];
  const rentrees: RentreePourEpargne[] = [];
  const versementsDirects: VersementOrigineEpargne[] = [];
  // La nature effectivement retenue par le moteur (et non celle supposée par
  // un identifiant) ; les lignes purement informatives n'impliquent aucun flux.
  if (aujourdhui !== undefined) {
    const natures = new Map<string, 'revenu' | 'epargne'>();
    for (const p of base.periodes) for (const l of p.lignes) {
      if (!l.informative && (l.nature === 'revenu' || l.nature === 'epargne')) {
        for (const id of l.versementIds) natures.set(id,l.nature);
      }
    }
    for (const v of faits.versements ?? []) {
      if (v.dateReelle < faits.debutSuivi) continue;
      const nature = natures.get(v.id);
      if (nature === undefined) continue;
      const realite: RealiteDuFait = nature === 'revenu'
        ? { nature, sens: 'entree' }
        : { nature, sens: 'sortie', ...(v.compteEpargneId === undefined ? {} : { compteId: v.compteEpargneId }) };
      const commun = { id: 'versement:' + v.id, date: v.dateReelle, montant: v.montant,
        realise: faitEpargneEstRealise(v.dateReelle, v.montant, v.paiementAnticipe, aujourdhui, realite) };
      if (nature === 'revenu') rentrees.push(commun);
      else {
        const compte = v.compteEpargneId === undefined ? {} : { compteId: v.compteEpargneId };
        mouvements.push({ ...commun, type: 'versement', ...compte });
        // Un paiement direct réalise déjà la ligne d'épargne : le registre
        // transporte sa provenance, mais ne crée PAS un second déplacement.
        if (commun.realise) versementsDirects.push({ id: commun.id, date: commun.date, montant: commun.montant, ...compte });
      }
    }
  }
  // Première passe : les montants des périodes, indépendants du choix de leurs origines.
  // Deuxième passe : le report et les mouvements avancent ensemble, période par période.
  // Sans mouvement le chemin déjà validé reste inchangé.
  let incertitudes: PontOriginesReport["mouvementsIndetermines"] | undefined;
  if (versementsDirects.length > 0 || (faitsBudgets.deplacements ?? []).some(d => d.annule !== true && (d.de.genre === 'reste-libre' || d.vers.genre === 'reste-libre'))) {
    const pont = new PontOriginesReport(base, faitsReport, optionsReport);
    observation?.reinitialiser();
    const budgets = calculerBudgets(pont, versementsDirects,observation);
    incertitudes=pont.mouvementsIndetermines;
    if (budgets.periodes.length !== base.periodes.length || budgets.periodes.some((p,i) =>
      p.periode.debut !== base.periodes[i]?.periode.debut || p.resteLibre !== base.periodes[i]?.resteLibre || p.aVerifier !== base.periodes[i]?.aVerifier)) {
      throw new ErreurMoteur('Le choix des origines ne doit jamais modifier le calcul des montants.');
    }
    base = ajouterFiabilite(budgets, { faits, faitsBudgets, options }, faitsReport, optionsReport, optionsFiabilite, pont.partitions);
  }
  const courant = base.periodes.find(({ periode: p }) =>
    aujourdhui !== undefined && p.debut <= aujourdhui && aujourdhui < p.fin && !p.previsionnelle);
  if (!courant || aujourdhui === undefined) {
    return { ...base, situationEpargne: null };
  }

  const internesAConfirmer: TransfertInterneAConfirmer[] = [];
  for (const d of deplacementsPhysiques ?? faitsBudgets.deplacements ?? []) {
    if (d.annule === true || d.date < faits.debutSuivi) continue;
    if (d.de.genre !== 'epargne' && d.vers.genre !== 'epargne') continue;
    const interne = d.de.genre === 'epargne' && d.vers.genre === 'epargne';
    const apport = d.de.genre === 'epargne';
    const realite: RealiteDuFait = d.de.genre === 'reste-libre' && d.vers.genre === 'epargne' && d.vers.compteId === undefined
      ? { nature: 'epargne', sens: 'sortie' }
      : { nature: 'deplacement', sens: apport && !interne ? 'entree' : 'sortie', de: d.de, vers: d.vers };
    const etat = etatFaitEpargne(d.date,d.montant,d.paiementAnticipe,aujourdhui,realite);
    const commun = { id: d.id, date: d.date, montant: d.montant, realise: etat === 'realise' };
    if (d.de.genre === 'epargne' && d.vers.genre === 'epargne') {
      if (d.de.compteId !== undefined && d.vers.compteId !== undefined && d.de.compteId !== d.vers.compteId) {
        mouvements.push({ ...commun, type: 'interne', deCompteId: d.de.compteId, versCompteId: d.vers.compteId });
        // Le transfert n'est jamais un revenu ni une sortie du budget ; son
        // geste de confirmation est donc disponible uniquement dans l'épargne.
        if (etat !== 'realise' && etat !== 'prevu') {
          const revisionFinanciere = d.paiementAnticipe?.revisionFinanciere;
          internesAConfirmer.push({ id:d.id,date:d.date,montant:d.montant,raison:etat,
            realite:{nature:'deplacement',sens:'sortie',de:{genre:'epargne',compteId:d.de.compteId},vers:{genre:'epargne',compteId:d.vers.compteId}},
            ...(revisionFinanciere === undefined ? {} : {revisionFinanciere}) });
        }
      }
    } else {
      const compte = d.de.genre === 'epargne' ? d.de : d.vers.genre === 'epargne' ? d.vers : undefined;
      mouvements.push({ ...commun, type: apport ? 'apport' : 'versement', ...(compte?.compteId === undefined ? {} : { compteId: compte.compteId }) });
    }
  }
  // 2C-4 : factures payées directement depuis un compte d'épargne. Aucun flux du budget : seulement la sortie du compte (provenance).
  const paiementsDirects = lirePaiementsDepuisEpargne(faits, faitsEpargne.paiementsDepuisEpargne,
    () => preparerEtatsVersements(faits, faitsBudgets, aujourdhui));
  mouvements.push(...paiementsDirects.mouvements);
  // V1.95 : le compte réellement crédité par un remboursement réel (fait explicite seulement). Un remboursement perçu sur un livret entre dans son stock une fois ; jamais un virement, un apport ni un revenu.
  const destinations = lireDestinationsRemboursement({
    liste: faitsEpargne.destinationsRemboursement, remboursements: remboursementsPhysiques ?? faitsBudgets.remboursements ?? [],
    comptes: new Set((faitsEpargne.comptes ?? []).map(c => c.id)), debutSuivi: faits.debutSuivi, aujourdhui,
    concernes: new Set(),   // les destinations inconnues sont signalées par la lecture E1, jamais dans la situation d'épargne
  });
  mouvements.push(...destinations.mouvements);
  for (const r of faits.rentreesOccasionnelles ?? []) {
    if (r.dateReelle < faits.debutSuivi) continue;
    rentrees.push({ id: 'rentree:' + r.id, date: r.dateReelle, montant: r.montant,
      realise: faitEpargneEstRealise(r.dateReelle, r.montant, r.paiementAnticipe, aujourdhui, { nature: 'rentree', sens: 'entree' }) });
  }

  const calendrier = base.periodes.filter(p => p.periode.debut >= courant.periode.debut);
  const situationEpargne = calculerSituationEpargne(faitsEpargne, mouvements, rentrees, {
    dateDuCalcul: aujourdhui,
    debutSuivi: faits.debutSuivi,
    periodeDebut: courant.periode.debut,
    periodeFin: courant.periode.fin,
    periodesRestantes: calendrier.map(p => p.periode.debut),
    finCalendrier: calendrier.at(-1)?.periode.fin ?? courant.periode.fin,
    ecartNonResolu: courant.report.ecartNonResolu || (courant.report.aVerifier ?? 0) !== 0 ||
      (courant.fiabiliteDetaillee.trois.avecReport?.aVerifier ?? 0) !== 0,
  });
  // Une déclaration de reste et un mouvement du même jour n'ont pas d'ordre
  // réel connu. Le pont conserve les provenances avant le bloc du jour ;
  // signalement structuré uniquement (pas de texte d'interface ni d'écart inventé).
  const joursDeclarations = new Set(base.periodes.flatMap(p =>
    p.report.declaration === null ? [] : [p.report.declaration.faiteLe.slice(0,10)]));
  const ambigus = new Map<string, {date: string; mouvementId: string}>();
  for (const m of mouvements) {
    // Un paiement direct ne passe ni par le reste libre ni par le registre des origines : aucun ordre à deviner.
    if (m.type !== 'paiement' && m.type !== 'remboursement' && m.realise && m.date <= aujourdhui && joursDeclarations.has(m.date)) {
      ambigus.set(m.id, {date:m.date, mouvementId:m.id});
    }
  }
  for (const p of base.periodes) for (const m of p.budgets.deplacements.liste) {
    // Les déplacements impliquant l'épargne sont vérifiés par le statut de
    // réalisation ci-dessus ; les autres déplacements gardent leur date réelle.
    if (m.de.genre !== 'epargne' && m.vers.genre !== 'epargne' &&
        m.date <= aujourdhui && joursDeclarations.has(m.date)) {
      ambigus.set(m.id, {date:m.date, mouvementId:m.id});
    }
  }
  for (const a of [...ambigus.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.mouvementId.localeCompare(b.mouvementId))) {
    situationEpargne.avertissements.push({code:'ordre-declaration-mouvement', ...a});
  }
  const nonRealises=new Set(mouvements.filter(m=>!m.realise).map(m=>m.id));
  // V1.93 : l'identifiant technique d'une couverture par l'épargne ne désigne aucune opération : l'avertissement désigne le paiement réel qu'elle accompagne.
  const paiementDeCouverture=new Map((couvertures??[]).map(c=>[c.id,c.paiementMouvementId]));
  for(const a of [...(incertitudes?.values()??[])].map(x=>({...x,mouvementId:paiementDeCouverture.get(x.mouvementId)??x.mouvementId})).sort((a,b)=>a.date.localeCompare(b.date)||a.mouvementId.localeCompare(b.mouvementId))){
    if(a.date<=aujourdhui&&!nonRealises.has(a.mouvementId))
      situationEpargne.avertissements.push({code:'origine-indeterminee',...a});
  }
  situationEpargne.avertissements.push(...paiementsDirects.avertissements);
  situationEpargne.avertissements.push(...destinations.avertissements);
  if (internesAConfirmer.length > 0) situationEpargne.transfertsInternesAConfirmer = internesAConfirmer.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id<b.id?-1:a.id>b.id?1:0);
  lireMouvements?.(mouvements);
  return { ...base, situationEpargne };
}
