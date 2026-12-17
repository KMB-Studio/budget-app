// Temps 2C-3 : observations d'épargne issues des mêmes faits que les trois montants.
// La projection ne crée ni versement synthétique supplémentaire ni correction.
import { lireCleEcheance } from './echeances.ts';
import { ajouterFiabilite, calculerBilansAvecFiabilite, faitEpargneEstRealise } from './fiabilite.ts';
import { calculerBilansAvecBudgets } from './budgets.ts';
import { PontOriginesReport } from './pont-report.ts';
import { ErreurMoteur } from './erreurs.ts';
import { calculerSituationEpargne } from './epargne.ts';
import type { FaitsMoteur, OptionsCalcul, RealiteDuFait } from './types.ts';
import type { FaitsBudgets } from './budgets-types.ts';
import type { FaitsReport, OptionsReport } from './report-types.ts';
import type { OptionsFiabilite, ResultatFiabilite } from './fiabilite-types.ts';
import type { FaitsEpargne, MouvementEpargne, RentreePourEpargne, SituationEpargne } from './epargne-types.ts';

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
  let base = calculerBilansAvecFiabilite(faits, faitsBudgets, faitsReport, options, optionsReport, optionsFiabilite);
  // Première passe : les montants des périodes, indépendants du choix de leurs origines.
  // Deuxième passe : le report et les mouvements avancent ensemble, période par période.
  // Sans mouvement le chemin déjà validé reste inchangé.
  if ((faitsBudgets.deplacements ?? []).some(d => d.annule !== true && (d.de.genre === 'reste-libre' || d.vers.genre === 'reste-libre'))) {
    const pont = new PontOriginesReport(base, faitsReport, optionsReport);
    const budgets = calculerBilansAvecBudgets(faits, faitsBudgets, options, pont);
    if (budgets.periodes.length !== base.periodes.length || budgets.periodes.some((p,i) =>
      p.periode.debut !== base.periodes[i]?.periode.debut || p.resteLibre !== base.periodes[i]?.resteLibre || p.aVerifier !== base.periodes[i]?.aVerifier)) {
      throw new ErreurMoteur('Le choix des origines ne doit jamais modifier le calcul des montants.');
    }
    base = ajouterFiabilite(budgets, { faits, faitsBudgets, options }, faitsReport, optionsReport, optionsFiabilite, pont.partitions);
  }
  const aujourdhui = options.aujourdhui;
  const courant = base.periodes.find(({ periode: p }) =>
    aujourdhui !== undefined && p.debut <= aujourdhui && aujourdhui < p.fin && !p.previsionnelle);
  if (!courant || aujourdhui === undefined) {
    return { ...base, situationEpargne: null };
  }

  const mouvements: MouvementEpargne[] = [];
  const rentrees: RentreePourEpargne[] = [];
  for (const d of faitsBudgets.deplacements ?? []) {
    if (d.annule === true || d.date < faits.debutSuivi) continue;
    if (d.de.genre !== 'epargne' && d.vers.genre !== 'epargne') continue;
    const interne = d.de.genre === 'epargne' && d.vers.genre === 'epargne';
    const apport = d.de.genre === 'epargne';
    const realite: RealiteDuFait = d.de.genre === 'reste-libre' && d.vers.genre === 'epargne' && d.vers.compteId === undefined
      ? { nature: 'epargne', sens: 'sortie' }
      : { nature: 'deplacement', sens: apport && !interne ? 'entree' : 'sortie', de: d.de, vers: d.vers };
    const commun = { id: d.id, date: d.date, montant: d.montant,
      realise: faitEpargneEstRealise(d.date, d.montant, d.paiementAnticipe, aujourdhui, realite) };
    if (d.de.genre === 'epargne' && d.vers.genre === 'epargne') {
      if (d.de.compteId !== undefined && d.vers.compteId !== undefined && d.de.compteId !== d.vers.compteId) {
        mouvements.push({ ...commun, type: 'interne', deCompteId: d.de.compteId, versCompteId: d.vers.compteId });
      }
    } else {
      const compte = d.de.genre === 'epargne' ? d.de : d.vers.genre === 'epargne' ? d.vers : undefined;
      mouvements.push({ ...commun, type: apport ? 'apport' : 'versement', ...(compte?.compteId === undefined ? {} : { compteId: compte.compteId }) });
    }
  }
  const regles = new Map(faits.regles.map(r => [r.id, r]));
  for (const v of faits.versements ?? []) {
    if (v.dateReelle < faits.debutSuivi) continue;
    const cle = v.echeanceCle === null ? null : lireCleEcheance(v.echeanceCle);
    const nature = cle === null ? v.nature : regles.get(cle.regleId)?.nature ?? v.nature;
    if (nature !== 'epargne' && nature !== 'revenu') continue;
    const realite: RealiteDuFait = nature === 'revenu'
      ? { nature, sens: 'entree' }
      : { nature, sens: 'sortie', ...(v.compteEpargneId === undefined ? {} : { compteId: v.compteEpargneId }) };
    const commun = { id: 'versement:' + v.id, date: v.dateReelle, montant: v.montant,
      realise: faitEpargneEstRealise(v.dateReelle, v.montant, v.paiementAnticipe, aujourdhui, realite) };
    if (nature === 'revenu') rentrees.push(commun);
    else mouvements.push({ ...commun, type: 'versement', ...(v.compteEpargneId === undefined ? {} : { compteId: v.compteEpargneId }) });
  }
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
  return { ...base, situationEpargne };
}
