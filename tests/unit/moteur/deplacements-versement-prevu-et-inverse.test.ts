import { describe, expect, it } from 'vitest';
import { appliquerChoixDeplacements, cleEcheance, type Deplacement, type FaitsBudgets } from '../../../src/engine/index';
import { E } from './aides';
import { bilanDu, budgetsJeuDeDepart, calculerB, faitsJeuDeDepart } from './aides-budgets';
import { deplacement, EPARGNE, RESTE_LIBRE, verifierInvariantsDeplacements } from './aides-deplacements';

// Demande du propriétaire (9 décembre 2026, 18 h 19 UTC) : un déplacement vers l'épargne qui RÉALISE un versement prévu, suivi d'un
// déplacement INVERSE le même jour, ne doit produire AUCUN double comptage.
//
// Chiffres attendus calculés à la main AVANT d'écrire ces tests (jamais recopiés de la sortie du moteur). Point de repère : le jeu de
// départ donne un reste libre de 322,32 € par période, avec 200,00 € d'épargne prévue le 28 de chaque mois (S-48).
//   - versement rattaché à l'échéance prévue, montant m, puis m rendus au reste libre :
//       reste libre = 322,32 + (200,00 − m) + m = 522,32 €   si m ≥ 200,00 € (l'argent prévu a bien été mis de côté, puis repris : +200,00 €)
//       reste libre = 322,32 + m                              si m < 200,00 € et la ligne n'est pas déclarée terminée (R1.6 : le prévu reste réservé)
//   - versement distinct du prévu (ou sans ressemblance), montant m, puis m rendus :
//       reste libre = 322,32 − m + m = 322,32 €               (rien n'a bougé, le prévu reste à faire)
//   - l'équation de conservation reste vraie au centime : revenus + cumulés + apports = charges + épargne + … + reste libre.

const MARS = '2027-03-01';
const JOUR_PREVU = '2027-03-28';
const ECHEANCE = cleEcheance('epargne', JOUR_PREVU);
const REPERE = E('322,32');
const PREVU = E('200,00');

function calculer(deplacements: Deplacement[]): { f: ReturnType<typeof faitsJeuDeDepart>; b: FaitsBudgets; r: ReturnType<typeof calculerB> } {
  const f = faitsJeuDeDepart();
  const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), deplacements };
  return { f, b, r: calculerB(f, b) };
}

const aller = (id: string, montant: number, supplement: Partial<Deplacement> = {}, date = JOUR_PREVU): Deplacement =>
  deplacement(id, date, montant, RESTE_LIBRE, EPARGNE, supplement);
const retour = (id: string, montant: number, date = JOUR_PREVU): Deplacement => deplacement(id, date, montant, EPARGNE, RESTE_LIBRE);

describe('2B-2 — un versement qui réalise le prévu, puis le déplacement inverse le même jour : aucun double comptage', () => {
  it('rattaché au prévu (200,00 €) puis 200,00 € rendus : reste libre 522,32 €, épargne réalisée 200,00 €, apport 200,00 €, équation vraie, aucune alerte', () => {
    const { f, b, r } = calculer([aller('d1', PREVU, { echeanceCle: ECHEANCE }), retour('d2', PREVU)]);
    const mars = bilanDu(r, MARS);
    expect(mars.resteLibre).toBe(E('522,32'));
    expect(mars.epargnePrevue).toBe(PREVU); // une seule ligne d'épargne : le prévu, réalisé une fois
    expect(mars.budgets.deplacements.apportsEpargne).toBe(PREVU);
    expect(mars.budgets.deplacements.versementsEpargneDepuisResteLibre).toBe(PREVU);
    expect(mars.incoherences).toEqual([]);
    expect(mars.aVerifier).toBe(false);
    expect(r.rapprochementsDeplacements).toEqual([]);
    expect(r.rapprochements).toEqual([]);
    // L'équation : ce qui entre (revenus, cumulés, apport d'épargne) = ce qui est rangé, au centime.
    const equation = mars.budgets.equation;
    expect(equation?.juste).toBe(true);
    expect(equation?.gauche).toBe(mars.revenus + mars.budgets.cumulesEntrants + PREVU);
    expect(equation?.droite).toBe(equation?.gauche);
    // Ni une dépense, ni un revenu : les totaux sont ceux du jeu de départ.
    expect(mars.revenus).toBe(E('3 500,00'));
    expect(mars.budgets.depensesDansLesBudgets + mars.budgets.depensesHorsBudget).toBe(0);
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('l\'ordre des identifiants est indifférent : l\'inverse peut porter le plus petit identifiant, le résultat est le même au caractère près', () => {
    const un = calculer([aller('d1', PREVU, { echeanceCle: ECHEANCE }), retour('d2', PREVU)]);
    const deux = calculer([aller('d2', PREVU, { echeanceCle: ECHEANCE }), retour('d1', PREVU)]);
    expect(bilanDu(deux.r, MARS).resteLibre).toBe(E('522,32'));
    expect(JSON.stringify(deux.r.periodes.map((p) => [p.resteLibre, p.epargnePrevue, p.budgets.equation, p.incoherences]))).toBe(
      JSON.stringify(un.r.periodes.map((p) => [p.resteLibre, p.epargnePrevue, p.budgets.equation, p.incoherences])),
    );
    expect(verifierInvariantsDeplacements(deux.f, deux.b, deux.r)).toEqual([]);
  });

  it('sans réponse sur le rattachement : le premier est proposé (K15), jamais l\'inverse, aucun reste libre ; puis (a) rattaché 522,32 € ; (b) « c\'est distinct » 322,32 €', () => {
    const base = calculer([aller('d1', PREVU), retour('d2', PREVU)]);
    const mars = bilanDu(base.r, MARS);
    expect(mars.resteLibre).toBeNull();
    expect(mars.aVerifier).toBe(true);
    expect(base.r.rapprochementsDeplacements.map((x) => x.deplacementId)).toEqual(['d1']); // seul le versement vers l'épargne est proposé
    expect(mars.incoherences.filter((k) => k.code === 'K15').map((k) => k.donnees['deplacementId'])).toEqual(['d1']);
    // Jamais rattaché tout seul.
    expect(base.b.deplacements?.find((d) => d.id === 'd1')?.echeanceCle).toBeUndefined();
    expect(verifierInvariantsDeplacements(base.f, base.b, base.r)).toEqual([]);

    const rattache = appliquerChoixDeplacements(base.f, base.b, [{ genre: 'rattacher', deplacementId: 'd1', echeanceCle: ECHEANCE }]);
    const a = calculerB(rattache.faits, rattache.budgets);
    expect(bilanDu(a, MARS).resteLibre).toBe(E('522,32'));
    expect(bilanDu(a, MARS).epargnePrevue).toBe(PREVU);
    expect(verifierInvariantsDeplacements(rattache.faits, rattache.budgets, a)).toEqual([]);

    // « C'est distinct » : le prévu reste à faire (réservé : 322,32 € de repère), le versement et son retour s'annulent.
    const distinct = appliquerChoixDeplacements(base.f, base.b, [{ genre: 'rattacher', deplacementId: 'd1', echeanceCle: null }]);
    const d = calculerB(distinct.faits, distinct.budgets);
    expect(bilanDu(d, MARS).resteLibre).toBe(REPERE);
    expect(bilanDu(d, MARS).epargnePrevue).toBe(PREVU + PREVU); // le prévu (200,00 €) et le versement distinct (200,00 €), tous deux comptés UNE fois
    expect(bilanDu(d, MARS).incoherences).toEqual([]);
    expect(verifierInvariantsDeplacements(distinct.faits, distinct.budgets, d)).toEqual([]);
  });

  it('montants et jours variés : rattaché (m ≥ prévu) → 322,32 + (200,00 − m) + m = 522,32 €, (m < prévu, ligne non terminée) → 322,32 + m ; distinct ou sans ressemblance → 322,32 € ; toujours sans double comptage', () => {
    for (const montant of [E('50,00'), E('200,00'), E('250,00'), E('400,00')]) {
      for (const jour of ['2027-03-28', '2027-03-20', '2027-03-31']) {
        // Rattaché (le choix de l'utilisateur) : le prévu est réalisé, puis le montant revient.
        const rattache = calculer([aller('d1', montant, { echeanceCle: ECHEANCE }, jour), retour('d2', montant, jour)]);
        const m = bilanDu(rattache.r, MARS);
        // Règle validée (R1.6, S-48, S-49) : un versement rattaché ≥ au prévu est la seule ligne (le réalisé) ; un versement INFÉRIEUR, sans que
        // la ligne soit déclarée terminée, laisse le prévu réservé : seul le montant rendu revient dans le reste libre (322,32 + m).
        const attenduRL = montant >= PREVU ? E('522,32') : REPERE + montant;
        expect(m.resteLibre, `rattaché ${montant} le ${jour}`).toBe(attenduRL);
        expect(m.epargnePrevue, `rattaché ${montant} le ${jour}`).toBe(montant >= PREVU ? montant : PREVU);
        expect(m.budgets.equation?.juste, `rattaché ${montant} le ${jour}`).toBe(true);
        expect(verifierInvariantsDeplacements(rattache.f, rattache.b, rattache.r), `rattaché ${montant} le ${jour}`).toEqual([]);

        // Distinct (« c'est distinct » donné d'avance) : un versement de plus, puis son retour.
        const distinct = calculer([aller('d1', montant, {}, jour), retour('d2', montant, jour)]);
        const choisi = appliquerChoixDeplacements(distinct.f, distinct.b, [{ genre: 'rattacher', deplacementId: 'd1', echeanceCle: null }]);
        const rd = calculerB(choisi.faits, choisi.budgets);
        expect(bilanDu(rd, MARS).resteLibre, `distinct ${montant} le ${jour}`).toBe(REPERE);
        expect(bilanDu(rd, MARS).budgets.equation?.juste, `distinct ${montant} le ${jour}`).toBe(true);
        expect(verifierInvariantsDeplacements(choisi.faits, choisi.budgets, rd), `distinct ${montant} le ${jour}`).toEqual([]);
      }
    }
  });

  it('un montant sans ressemblance avec le prévu (50,00 € ou 400,00 €) n\'est jamais proposé : il compte en plus, puis son retour l\'annule (322,32 €), même si le reste libre passe un instant sous zéro', () => {
    for (const montant of [E('50,00'), E('400,00')]) {
      const { f, b, r } = calculer([aller('d1', montant), retour('d2', montant)]);
      const mars = bilanDu(r, MARS);
      expect(r.rapprochementsDeplacements, `${montant}`).toEqual([]);
      expect(mars.resteLibre, `${montant}`).toBe(REPERE);
      expect(mars.incoherences, `${montant}`).toEqual([]);
      expect(mars.budgets.deplacements.avertissementResteLibre, `${montant}`).toBeNull(); // le reste libre de la période n'est jamais négatif
      expect(verifierInvariantsDeplacements(f, b, r), `${montant}`).toEqual([]);
    }
  });

  it('ANNULER le versement (corbeille) n\'est pas faire le déplacement inverse : le prévu redevient « à faire » (322,32 €), sans apport ni alerte ; annuler les deux = jamais saisis', () => {
    const premier = calculer([aller('d1', PREVU, { echeanceCle: ECHEANCE, annule: true })]);
    expect(bilanDu(premier.r, MARS).resteLibre).toBe(REPERE);
    expect(bilanDu(premier.r, MARS).epargnePrevue).toBe(PREVU); // le prévu, jamais réalisé : une seule ligne
    expect(bilanDu(premier.r, MARS).budgets.deplacements.liste).toEqual([]);
    expect(premier.r.deplacementsAnnules.map((x) => x.id)).toEqual(['d1']);
    expect(verifierInvariantsDeplacements(premier.f, premier.b, premier.r)).toEqual([]);

    const deux = calculer([aller('d1', PREVU, { echeanceCle: ECHEANCE, annule: true }), retour('d2', PREVU, JOUR_PREVU)].map((d) => ({ ...d, annule: true })));
    const sans = calculer([]);
    expect(JSON.stringify(deux.r.periodes)).toBe(JSON.stringify(sans.r.periodes));
    expect(deux.r.deplacementsAnnules.map((x) => x.id)).toEqual(['d1', 'd2']);
  });

  it('limite écrite : un apport d\'épargne dont le versement a été annulé reste permis (aucune limite côté épargne avant le temps 2C) ; reste libre 522,32 €, jamais présenté comme un revenu', () => {
    const { f, b, r } = calculer([aller('d1', PREVU, { echeanceCle: ECHEANCE, annule: true }), retour('d2', PREVU)]);
    const mars = bilanDu(r, MARS);
    expect(mars.resteLibre).toBe(E('522,32'));
    expect(mars.revenus).toBe(E('3 500,00'));
    expect(mars.budgets.deplacements.apportsEpargne).toBe(PREVU);
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });
});
