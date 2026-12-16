import { describe, expect, it } from 'vitest';
import { declaration, partsDe } from './aides-report';
import { calculerAu, LE_22, LE_24, reglesCp13, SANS_CONFIRMATION } from './aides-anticipes';
import { ancienne, calculerMois, complete, E, marqueur, mondeVersement, mois, REALITE, troisAu, troisDuMois, troisVersement } from './aides-revision';

// COHÉRENCE DES DÉCISIONS D-C30 À D-C34 avec le reste du moteur — vérifications EXIGÉES par le propriétaire (16 décembre 2026, 15 h 11 UTC) : « la cohérence avec les
// déclarations, les corrections ultérieures, les reports partiels et la conservation des anciennes données ». Résultats déjà exécutés et vérifiés à la main le
// 16 décembre 2026 (`docs/etape-2c2-d-c29-recette.md`, section 11) ; ici ils deviennent des tests, avec la caducité rendue par le numéro de révision.
// Principe : une confirmation caduque (quelle qu'en soit la raison) a EXACTEMENT les effets d'un fait « à confirmer » ; seule la raison, donc le texte, change.
// Deux mois (janvier, février), calcul le 1er mars 2027, dépenses à jour. Une déclaration ne confirme JAMAIS un paiement ; une confirmation ne change JAMAIS une déclaration.

const LE_22_JAN = '2027-01-22';
const confirmeeValide = complete(LE_22_JAN, E('95,00'), LE_22_JAN, REALITE.charge, 1);
/** Même confirmation, mais le fait a été modifié puis remis à l'identique depuis (numéro 2 contre 1) : caduque. */
const confirmeeCaduque = marqueur({ faiteLe: LE_22_JAN, montant: E('95,00'), dateDuFait: LE_22_JAN, realite: REALITE.charge, revisionFinanciere: 1 }, 2);

describe('Cohérence — les DÉCLARATIONS « il me reste X » : la déclaration ancre le report, la caducité ne le propage pas', () => {
  it('déclaration « il me reste 297,32 € » en janvier : confirmation valide (a) ou caduque (b) : le report de février est identique, la part « sûre » est 297,32 €, le total 619,64 €', () => {
    const faitsReport = { declarations: [declaration('d1', '2027-01-01', E('297,32'), 0, { faiteLe: '2027-01-31T20:00:00Z' })] };
    const a = calculerMois({ mois: 2, assurance: { 1: confirmeeValide }, faitsReport });
    const b = calculerMois({ mois: 2, assurance: { 1: confirmeeCaduque }, faitsReport });
    expect(mois(b, 2).report).toEqual(mois(a, 2).report);
    expect(partsDe(mois(a, 2).report.entrant).some((p) => p.endsWith('|sur|29732'))).toBe(true);
    expect(mois(a, 2).report.total).toBe(E('619,64'));
    expect(troisDuMois(a, 2).avecReport!.argentRestantFiable).toMatchObject({ etat: 'exact', valeur: E('2 389,64') });
    expect(troisDuMois(b, 2).avecReport!.argentRestantFiable).toEqual(troisDuMois(a, 2).avecReport!.argentRestantFiable);
  });

  it('janvier : (a) exact 1 157,32 € ; (b) « au plus » 1 252,32 € : une déclaration ne confirme jamais un paiement (le fait reste à confirmer)', () => {
    const faitsReport = { declarations: [declaration('d1', '2027-01-01', E('297,32'), 0, { faiteLe: '2027-01-31T20:00:00Z' })] };
    const a = calculerMois({ mois: 2, assurance: { 1: confirmeeValide }, faitsReport });
    const b = calculerMois({ mois: 2, assurance: { 1: confirmeeCaduque }, faitsReport });
    expect(troisDuMois(a, 1).argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 157,32') });
    expect(troisDuMois(b, 1).argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 252,32') });
    expect(troisDuMois(b, 1).faitsAConfirmer).toHaveLength(1);
  });

  it('déclaration « il me reste 300,00 € » (écart figé de +2,68 €) : la caducité ne change ni le reste libre, ni le report, ni l\'écart : part 300,00 €, total 622,32 €', () => {
    const faitsReport = { declarations: [declaration('d2', '2027-01-01', E('300,00'), E('2,68'), { faiteLe: '2027-01-31T20:00:00Z' })] };
    const a = calculerMois({ mois: 2, assurance: { 1: confirmeeValide }, faitsReport });
    const b = calculerMois({ mois: 2, assurance: { 1: confirmeeCaduque }, faitsReport });
    expect(mois(b, 2).report).toEqual(mois(a, 2).report);
    expect(mois(b, 1).report).toEqual(mois(a, 1).report);
    expect(mois(a, 2).report.total).toBe(E('622,32'));
    expect(partsDe(mois(a, 2).report.entrant).some((p) => p.endsWith('|sur|30000'))).toBe(true);
  });
});

describe('Cohérence — les CORRECTIONS ULTÉRIEURES : le montant actuel sert de borne, la nouvelle confirmation redonne la validité', () => {
  it('assurance corrigée de 95,00 à 90,00 € après sa confirmation : reste libre de janvier 302,32 € ; janvier « au plus » 1 252,32 € ; février « au moins » 2 394,64 € (le montant CORRIGÉ)', () => {
    const r = calculerMois({ mois: 2, montantAssurance: { 1: E('90,00') }, assurance: { 1: confirmeeValide } });
    expect(mois(r, 1).resteLibre).toBe(E('302,32'));
    expect(troisDuMois(r, 1).faitsAConfirmer?.[0]).toMatchObject({ montant: E('90,00'), raison: 'modifie-depuis-la-confirmation' });
    expect(troisDuMois(r, 1).argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 252,32') });
    expect(troisDuMois(r, 2).avecReport!.argentRestantFiable).toMatchObject({ etat: 'au-moins', valeur: E('2 394,64'), niveau: 'insuffisant' });
  });

  it('une NOUVELLE confirmation, faite après la correction (numéro 2, montant 90,00 €), redonne la validité : janvier exact 1 162,32 €, février exact 2 394,64 €', () => {
    const nouvelle = complete(LE_22_JAN, E('90,00'), LE_22_JAN, REALITE.charge, 2);
    const r = calculerMois({ mois: 2, montantAssurance: { 1: E('90,00') }, assurance: { 1: nouvelle } });
    expect(troisDuMois(r, 1).argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 162,32') });
    expect(troisDuMois(r, 2).avecReport!.argentRestantFiable).toMatchObject({ etat: 'exact', valeur: E('2 394,64'), niveau: 'probable' });
    expect('faitsAConfirmer' in troisDuMois(r, 1)).toBe(false);
  });

  it('au jour du paiement, la même correction (95,00 → 90,00 €) puis une nouvelle confirmation : l\'argent restant devient exact 1 775,02 €', () => {
    const t = troisVersement(LE_22, { montant: E('90,00'), marqueur: complete(LE_22, E('90,00'), LE_22, REALITE.charge, 2) });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 775,02') });
  });
});

describe('Cohérence — un libellé ou une modification DESCRIPTIVE n\'impose JAMAIS une nouvelle confirmation (précision impérative du propriétaire)', () => {
  it('le libellé de la règle corrigé : résultat identique, la confirmation (numéro 1 et 1) reste valide', () => {
    const regles = reglesCp13().map((r) => (r.id === 'assurance' ? { ...r, libelle: 'Assurance habitation (libellé corrigé)' } : r));
    const reference = calculerMois({ mois: 2, assurance: { 1: confirmeeValide } });
    const corrige = calculerMois({ mois: 2, assurance: { 1: confirmeeValide }, regles });
    expect(troisDuMois(corrige, 1)).toEqual(troisDuMois(reference, 1));
    expect(troisDuMois(corrige, 2)).toEqual(troisDuMois(reference, 2));
    expect('faitsAConfirmer' in troisDuMois(corrige, 1)).toBe(false);
  });
});

describe('Cohérence — les ANCIENNES DONNÉES sont conservées : un fait sans marqueur, une ancienne confirmation sans empreinte ni numéro', () => {
  it('SANS aucun marqueur : aucun champ nouveau dans les trois montants, et les chiffres de CP-13 (1 157,32 € ; 2 389,64 €)', () => {
    const r = calculerMois({ mois: 2 });
    for (const m of [1, 2]) {
      expect(JSON.stringify(troisDuMois(r, m))).not.toMatch(/empreinte|realite|revisionFinanciere|AConfirmer/);
    }
    expect(troisDuMois(r, 1).argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 157,32') });
    expect(troisDuMois(r, 2).avecReport!.argentRestant).toBe(E('2 389,64'));
  });

  it('une ANCIENNE confirmation (montant et date seulement), jamais modifiée : résultat identique à celui sans marqueur, aucun fait à confirmer', () => {
    const sans = calculerMois({ mois: 2 });
    const ancien = calculerMois({ mois: 2, assurance: { 1: ancienne(LE_22_JAN, E('95,00'), LE_22_JAN) } });
    expect(troisDuMois(ancien, 1)).toEqual(troisDuMois(sans, 1));
    expect(troisDuMois(ancien, 2)).toEqual(troisDuMois(sans, 2));
  });

  it('un ANCIEN marqueur sans confirmation (ni empreinte ni numéro) : toujours « non confirmé », mêmes chiffres qu\'avant ; la liste d\'empreintes est un ajout, rien n\'est retiré', () => {
    const t = troisVersement(LE_22, { marqueur: SANS_CONFIRMATION });
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
    expect(t.faitsAConfirmer).toHaveLength(1);
    expect(t.faitsAConfirmer![0]).toMatchObject({ raison: 'non-confirme', nature: 'charge', montant: E('95,00') });
    expect(t.termes.dejaSaisiAConfirmer).toBe(-E('95,00'));
  });

  it('une confirmation complète valide produit EXACTEMENT le résultat du monde sans marqueur (un million de cas le vérifient aussi : propriété P-R3)', () => {
    const sans = troisAu(LE_22, mondeVersement({}));
    const complet = troisVersement(LE_22, { marqueur: confirmeeValideLe22() });
    expect(complet).toEqual(sans);
  });
});

function confirmeeValideLe22() {
  return complete(LE_22, E('95,00'), LE_22, REALITE.charge, 1);
}

describe('Cohérence — la raison n\'a AUCUN effet sur les chiffres : les six raisons donnent le même résultat (calcul le 24 janvier)', () => {
  const marqueurs: [string, ReturnType<typeof marqueur>][] = [
    ['non-confirme', SANS_CONFIRMATION],
    ['confirmation-avant-la-date', marqueur({ faiteLe: '2027-01-21', montant: E('95,00'), dateDuFait: LE_22, realite: REALITE.charge })],
    ['confirmation-apres-le-calcul', marqueur({ faiteLe: '2027-01-25', montant: E('95,00'), dateDuFait: LE_22, realite: REALITE.charge })],
    ['modifie-depuis-la-confirmation', marqueur({ faiteLe: LE_22, montant: E('96,00'), dateDuFait: LE_22, realite: REALITE.charge })],
    ['realite-modifiee', marqueur({ faiteLe: LE_22, montant: E('95,00'), dateDuFait: LE_22, realite: REALITE.revenu })],
    ['revision-modifiee', marqueur({ faiteLe: LE_22, montant: E('95,00'), dateDuFait: LE_22, realite: REALITE.charge, revisionFinanciere: 1 }, 2)],
  ];

  it.each(marqueurs)('%s : argent restant « au plus » 1 865,02 €, reste libre 297,32 €, total 297,32 €, UN fait à confirmer', (raison, paiementAnticipe) => {
    const r = calculerAu(LE_24, mondeVersement({ marqueur: paiementAnticipe }));
    const t = mois(r, 1).fiabiliteDetaillee.trois;
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02'), niveau: 'insuffisant' });
    expect(t.resteLibre.valeur).toBe(E('297,32'));
    expect(mois(r, 1).fiabiliteDetaillee.total.valeur).toBe(E('297,32'));
    expect(t.faitsAConfirmer).toHaveLength(1);
    expect(t.faitsAConfirmer![0]!.raison).toBe(raison);
    expect(t.termes.dejaSaisiAConfirmer).toBe(-E('95,00'));
    expect(t.termes.juste).toBe(true);
  });
});
