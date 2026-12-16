import { describe, expect, it } from 'vitest';
import { cleEcheance, type ExtremiteDeplacement, type PaiementAnticipe, type RealiteDuFait } from '../../../src/engine/index';
import { bud, deplacement, EPARGNE, RESTE_LIBRE } from './aides-deplacements';
import { rembourse } from './aides-remboursements';
import { ventilee } from './aides-budgets';
import {
  ancienne,
  A_JOUR_AU_22,
  complete,
  DEPLACEMENT_BUDGET_VERS_EPARGNE,
  DEPLACEMENT_EPARGNE_VERS_BUDGET,
  E,
  mondeVersement,
  REALITE,
  troisAu,
  troisVersement,
} from './aides-revision';
import { dateDe, DEPENSES_CP13, depense, LE_20, LE_22, SANS_CONFIRMATION } from './aides-anticipes';

const LE_18 = '2027-01-18';

// D-C30 = A et D-C31 = A — ANOMALIE A-1 : « une confirmation de paiement anticipé ne tombait que si le MONTANT ou la DATE changeait ; une modification de la NATURE,
// du SENS d'un déplacement ou du rattachement d'un versement à une échéance d'une autre nature la laissait valide à tort » (constaté le 16 décembre 2026, exécuté :
// versement rattaché au salaire 1 770,02 → 1 960,02 € ; déplacement inversé 1 730,02 → 1 810,02 €).
// Décision : la RÉALITÉ d'un fait = nature, sens, et pour un déplacement le genre ET l'identifiant de ses extrémités. La confirmation COMPLÈTE (étape 3, D-C31 = A)
// recopie cette empreinte (`realite`) ; le moteur la compare : s'il y a une différence, la confirmation TOMBE (raison `realite-modifiee`), exactement comme un fait
// sans confirmation. Une ANCIENNE confirmation (ni empreinte ni numéro) reste valide sur le montant et la date : le moteur ne devine jamais (limite écrite).
// Ce qui n'est PAS de la réalité (libellé, personne, catégorie, ventilation à total égal, lien d'un remboursement, rattachement d'un déplacement à une échéance
// d'épargne, rattachement à une autre échéance DE MÊME NATURE) ne fait JAMAIS tomber une confirmation (précision impérative du propriétaire, 16 décembre 2026).
// Tests écrits AVANT le code ; chiffres calculés à la main sur CP-13 (argent restant le 22 janvier 1 770,02 € ; sans l'assurance 1 865,02 €).

const ID_ASSURANCE = cleEcheance('assurance', dateDe('assurance'));
const ID_SALAIRE = cleEcheance('salaire', dateDe('salaire'));

describe('A-1 — un versement de 95,00 € (assurance, le 22 janvier) : sa nature fait partie de sa réalité', () => {
  const confirme = (realite: RealiteDuFait = REALITE.charge) => complete(LE_22, E('95,00'), LE_22, realite);

  it('la confirmation complète (empreinte « charge, sortie ») d\'un fait resté le même est VALIDE : argent restant exact 1 770,02 €, aucun fait à confirmer', () => {
    const t = troisVersement(LE_22, { marqueur: confirme() });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02'), niveau: 'probable', sens: 'aucun' });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('D-C31 : une ANCIENNE confirmation (montant et date seulement, ni empreinte ni numéro) reste valide, comme avant', () => {
    const t = troisVersement(LE_22, { marqueur: ancienne(LE_22, E('95,00'), LE_22) });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('l\'empreinte dit « revenu, entrée » alors que le versement est une charge : la confirmation TOMBE, « au plus » 1 865,02 €, raison « realite-modifiee »', () => {
    const t = troisVersement(LE_22, { marqueur: complete(LE_22, E('95,00'), LE_22, REALITE.revenu) });
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02'), niveau: 'insuffisant', sens: 'bas' });
    expect(t.faitsAConfirmer).toEqual([{ id: ID_ASSURANCE, nature: 'charge', date: LE_22, montant: E('95,00'), raison: 'realite-modifiee' }]);
  });

  it('versement rattaché à l\'échéance « salaire » (un REVENU) après avoir été confirmé comme une charge : la confirmation tombe ; « au moins » 1 865,02 € (1 960,02 € jusque-là)', () => {
    const t = troisVersement(LE_22, { rattacheA: 'salaire', marqueur: confirme(), supplementB: A_JOUR_AU_22 });
    expect(t.argentRestant).toMatchObject({ etat: 'au-moins', valeur: E('1 865,02'), niveau: 'insuffisant', sens: 'haut' });
    expect(t.faitsAConfirmer).toEqual([{ id: ID_SALAIRE, nature: 'revenu', date: LE_22, montant: E('95,00'), raison: 'realite-modifiee' }]);
  });

  it('versement rattaché à « abonnement » (une AUTRE charge, même nature) : la confirmation reste VALIDE, argent restant exact 1 770,02 €', () => {
    const t = troisVersement(LE_22, { rattacheA: 'abonnement', marqueur: confirme() });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('versement rattaché à « credit » (un crédit n\'est pas une charge) : la confirmation tombe, « au plus » 1 865,02 €', () => {
    const t = troisVersement(LE_22, { rattacheA: 'credit', marqueur: confirme() });
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ nature: 'charge', raison: 'realite-modifiee' });
  });

  it('versement rattaché à « epargne » (une épargne n\'est pas une charge) : la confirmation tombe, « au plus » 1 865,02 €', () => {
    const t = troisVersement(LE_22, { rattacheA: 'epargne', marqueur: confirme() });
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 865,02') });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ nature: 'epargne', raison: 'realite-modifiee' });
  });

  it('une épargne confirmée comme telle (empreinte « épargne, sortie ») et rattachée à l\'échéance d\'épargne : VALIDE, exact 1 770,02 €', () => {
    const t = troisVersement(LE_22, { rattacheA: 'epargne', marqueur: complete(LE_22, E('95,00'), LE_22, REALITE.epargne) });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('un libellé ou une personne corrigés après la confirmation ne la font JAMAIS tomber (précision impérative du propriétaire)', () => {
    const reference = troisVersement(LE_22, { marqueur: confirme() });
    expect(troisVersement(LE_22, { marqueur: confirme(), libelle: 'Assurance habitation (corrigé)' })).toEqual(reference);
    expect(troisVersement(LE_22, { marqueur: confirme(), personne: 'Autre personne' })).toEqual(reference);
  });

  it('D-C31, limite écrite : une ANCIENNE confirmation (sans empreinte) ne voit pas un changement de nature : elle reste valide (1 960,02 € rattaché au salaire)', () => {
    const t = troisVersement(LE_22, { rattacheA: 'salaire', marqueur: ancienne(LE_22, E('95,00'), LE_22) });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 960,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('une confirmation tombée par la réalité a EXACTEMENT les effets d\'une confirmation absente (seule la raison diffère)', () => {
    const tombee = troisVersement(LE_22, { rattacheA: 'credit', marqueur: confirme() });
    const absente = troisVersement(LE_22, { rattacheA: 'credit', marqueur: SANS_CONFIRMATION });
    const sansRaison = (t: typeof tombee) => JSON.parse(JSON.stringify(t, (cle, v: unknown) => (cle === 'raison' ? undefined : v))) as unknown;
    expect(sansRaison(tombee)).toEqual(sansRaison(absente));
  });

  it('un versement SANS échéance (sa nature est déclarée) : sa nature changée (charge → épargne) après la confirmation la fait tomber', () => {
    const orphelin = (nature: 'charge' | 'epargne', paiementAnticipe: PaiementAnticipe) => ({
      supplementF: { versements: [{ id: 'orphelin', echeanceCle: null, dateReelle: LE_20, montant: E('33,00'), nature, paiementAnticipe }] },
    });
    const valide = troisAu(LE_22, orphelin('charge', complete(LE_20, E('33,00'), LE_20, REALITE.charge)));
    expect('faitsAConfirmer' in valide).toBe(false);
    const change = troisAu(LE_22, orphelin('epargne', complete(LE_20, E('33,00'), LE_20, REALITE.charge)));
    expect(change.faitsAConfirmer).toHaveLength(1);
    expect(change.faitsAConfirmer![0]).toMatchObject({ nature: 'epargne', montant: E('33,00'), raison: 'realite-modifiee' });
  });

  it('la raison « modifié depuis la confirmation » (montant ou date) passe AVANT l\'empreinte : un seul motif est donné', () => {
    const t = troisVersement(LE_22, { montant: E('90,00'), marqueur: complete(LE_22, E('95,00'), LE_22, REALITE.revenu) });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ montant: E('90,00'), raison: 'modifie-depuis-la-confirmation' });
  });
});

describe('A-1 — une rentrée occasionnelle (prime de 100,00 € le 18 janvier)', () => {
  const prime = (paiementAnticipe: PaiementAnticipe, extra = {}) => ({
    supplementF: { rentreesOccasionnelles: [{ id: 'prime', dateReelle: LE_18, montant: E('100,00'), libelle: 'Prime', paiementAnticipe, ...extra }] },
  });

  it('la confirmation complète (empreinte « rentrée, entrée ») d\'une rentrée restée la même est valide : exact 1 870,02 €', () => {
    const t = troisAu(LE_22, prime(complete(LE_18, E('100,00'), LE_18, REALITE.rentree)));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 870,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('l\'empreinte dit « revenu » (une rentrée n\'est pas l\'échéance d\'un revenu) : la confirmation tombe ; « au moins » 1 770,02 € (dépenses à jour), raison « realite-modifiee »', () => {
    const t = troisAu(LE_22, { ...prime(complete(LE_18, E('100,00'), LE_18, REALITE.revenu)), supplementB: A_JOUR_AU_22 });
    expect(t.argentRestant).toMatchObject({ etat: 'au-moins', valeur: E('1 770,02'), sens: 'haut' });
    expect(t.faitsAConfirmer).toEqual([{ id: 'rentree:prime', nature: 'rentree', date: LE_18, montant: E('100,00'), raison: 'realite-modifiee' }]);
  });

  it('un libellé ou une personne corrigés ne font pas tomber la confirmation', () => {
    const reference = troisAu(LE_22, prime(complete(LE_18, E('100,00'), LE_18, REALITE.rentree)));
    const corrige = troisAu(LE_22, prime(complete(LE_18, E('100,00'), LE_18, REALITE.rentree), { libelle: 'Prime exceptionnelle', personne: 'Autre' }));
    expect(corrige).toEqual(reference);
  });
});

describe('A-1 — une dépense de 40,00 € (le 20 janvier, budget « courses ») : seul l\'argent réellement payé compte', () => {
  const avec = (paiementAnticipe: PaiementAnticipe, categorie = 'courses') => ({ depenses: [...DEPENSES_CP13(), depense('resto', LE_20, E('40,00'), categorie, { paiementAnticipe })] });

  it('la confirmation complète (empreinte « dépense, sortie ») est valide : exact 1 730,02 €', () => {
    const t = troisAu(LE_22, avec(complete(LE_20, E('40,00'), LE_20, REALITE.depense)));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 730,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('la catégorie corrigée après la confirmation (courses → cadeaux) ne la fait JAMAIS tomber : même résultat', () => {
    const reference = troisAu(LE_22, avec(complete(LE_20, E('40,00'), LE_20, REALITE.depense)));
    const corrigee = troisAu(LE_22, avec(complete(LE_20, E('40,00'), LE_20, REALITE.depense), 'cadeaux'));
    expect(corrigee.argentRestant).toEqual(reference.argentRestant);
    expect('faitsAConfirmer' in corrigee).toBe(false);
  });

  it('la ventilation à TOTAL ÉGAL (25,00 + 15,00 €) ne fait pas tomber la confirmation (le total des parts est l\'argent payé)', () => {
    const parts = [
      { categorie: 'courses', montant: E('25,00') },
      { categorie: 'cadeaux', montant: E('15,00') },
    ];
    const t = troisAu(LE_22, {
      depenses: [...DEPENSES_CP13(), ventilee('resto', LE_20, parts, { paiementAnticipe: complete(LE_20, E('40,00'), LE_20, REALITE.depense) })],
    });
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 730,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('une empreinte « dépense, ENTRÉE » (le sens n\'est pas celui d\'une dépense) : la confirmation tombe, « au plus » 1 770,02 €', () => {
    const t = troisAu(LE_22, avec(complete(LE_20, E('40,00'), LE_20, { nature: 'depense', sens: 'entree' })));
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 770,02') });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ nature: 'depense', montant: E('40,00'), raison: 'realite-modifiee' });
  });

  it('la dépense mise en corbeille sort des calculs ; restaurée avec les mêmes éléments, sa confirmation redevient valide', () => {
    const confirmee = complete(LE_20, E('40,00'), LE_20, REALITE.depense);
    const corbeille = troisAu(LE_22, { depenses: [...DEPENSES_CP13(), depense('resto', LE_20, E('40,00'), 'courses', { paiementAnticipe: confirmee, supprimee: true })] });
    expect(corbeille.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
    expect('faitsAConfirmer' in corbeille).toBe(false);
    const restauree = troisAu(LE_22, avec(confirmee));
    expect(restauree.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 730,02') });
  });
});

describe('A-1 — un déplacement d\'argent de 40,00 € (le 20 janvier) : le sens et les extrémités (genre ET identifiant) font partie de sa réalité', () => {
  const deplacementDe = (de: ExtremiteDeplacement, vers: ExtremiteDeplacement, paiementAnticipe: PaiementAnticipe) => ({
    supplementB: { ...A_JOUR_AU_22, deplacements: [deplacement('mv1', LE_20, E('40,00'), de, vers, { paiementAnticipe })] },
  });

  it('budget « courses » → épargne, confirmé avec son empreinte : VALIDE, exact 1 730,02 €', () => {
    const t = troisAu(LE_22, deplacementDe(bud('courses'), EPARGNE, complete(LE_20, E('40,00'), LE_20, DEPLACEMENT_BUDGET_VERS_EPARGNE('courses'))));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 730,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('le BUDGET SOURCE corrigé après la confirmation (courses → vêtements) : la confirmation tombe, « au plus » 1 770,02 € (conséquence de D-C30 = A : avant, elle restait valide)', () => {
    const t = troisAu(LE_22, deplacementDe(bud('vetements'), EPARGNE, complete(LE_20, E('40,00'), LE_20, DEPLACEMENT_BUDGET_VERS_EPARGNE('courses'))));
    expect(t.argentRestant).toMatchObject({ etat: 'au-plus', valeur: E('1 770,02') });
    expect(t.faitsAConfirmer).toEqual([{ id: 'mv1', nature: 'deplacement', date: LE_20, montant: E('40,00'), raison: 'realite-modifiee' }]);
  });

  it('le SENS inversé (épargne → courses) après la confirmation de « courses → épargne » : elle tombe ; « au moins » 1 770,02 € (1 810,02 € jusque-là)', () => {
    const t = troisAu(LE_22, deplacementDe(EPARGNE, bud('courses'), complete(LE_20, E('40,00'), LE_20, DEPLACEMENT_BUDGET_VERS_EPARGNE('courses'))));
    expect(t.argentRestant).toMatchObject({ etat: 'au-moins', valeur: E('1 770,02'), sens: 'haut' });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ id: 'mv1', raison: 'realite-modifiee' });
  });

  it('le déplacement inversé confirmé avec SON empreinte (entrée, épargne → courses) est valide : exact 1 810,02 €', () => {
    const t = troisAu(LE_22, deplacementDe(EPARGNE, bud('courses'), complete(LE_20, E('40,00'), LE_20, DEPLACEMENT_EPARGNE_VERS_BUDGET('courses'))));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 810,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('reste libre → épargne (30,00 €, un versement d\'épargne) : le rattachement à l\'échéance d\'épargne prévue n\'est PAS de la réalité, la confirmation reste valide dans les deux cas', () => {
    const confirmee = complete(LE_18, E('30,00'), LE_18, REALITE.epargne);
    const sans = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv2', LE_18, E('30,00'), RESTE_LIBRE, EPARGNE, { paiementAnticipe: confirmee })] } });
    const avecEcheance = troisAu(LE_22, {
      supplementB: { deplacements: [deplacement('mv2', LE_18, E('30,00'), RESTE_LIBRE, EPARGNE, { paiementAnticipe: confirmee, echeanceCle: cleEcheance('epargne', dateDe('epargne')) })] },
    });
    expect(sans.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 740,02') });
    expect(avecEcheance.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 740,02') });
    expect('faitsAConfirmer' in sans).toBe(false);
    expect('faitsAConfirmer' in avecEcheance).toBe(false);
  });

  it('un déplacement reste libre → budget n\'entre ni ne sort de l\'argent restant : même marqué, aucun fait à confirmer, aucun changement', () => {
    const reference = troisAu(LE_22);
    const t = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv3', LE_20, E('20,00'), RESTE_LIBRE, bud('courses'), { paiementAnticipe: SANS_CONFIRMATION })] } });
    expect(t.argentRestant).toEqual(reference.argentRestant);
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('un déplacement ANNULÉ (corbeille) sort des calculs ; rétabli avec les mêmes éléments, sa confirmation redevient valide', () => {
    const confirmee = complete(LE_20, E('40,00'), LE_20, DEPLACEMENT_BUDGET_VERS_EPARGNE('courses'));
    const annule = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv1', LE_20, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: confirmee, annule: true })] } });
    expect(annule.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 770,02') });
    const retabli = troisAu(LE_22, { supplementB: { deplacements: [deplacement('mv1', LE_20, E('40,00'), bud('courses'), EPARGNE, { paiementAnticipe: confirmee })] } });
    expect(retabli.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 730,02') });
  });
});

describe('A-1 — un remboursement de 50,00 € (le 20 janvier) : seuls le montant et la date comptent, jamais le lien avec une dépense', () => {
  const avec = (paiementAnticipe: PaiementAnticipe, depenseId = 'optique') => ({
    depenses: [...DEPENSES_CP13(), depense('optique', '2027-01-10', E('80,00'), 'cadeaux'), depense('dentiste', '2027-01-12', E('70,00'), 'cadeaux')],
    supplementB: { ...A_JOUR_AU_22, remboursements: [rembourse('rb1', LE_20, E('50,00'), depenseId, { paiementAnticipe })] },
  });

  it('confirmé avec son empreinte (« remboursement, entrée ») : valide, exact 1 670,02 € (1 770,02 − 80,00 − 70,00 + 50,00)', () => {
    const t = troisAu(LE_22, avec(complete(LE_20, E('50,00'), LE_20, REALITE.remboursement)));
    expect(t.argentRestant).toMatchObject({ etat: 'exact', valeur: E('1 670,02') });
    expect('faitsAConfirmer' in t).toBe(false);
  });

  it('le lien corrigé vers une AUTRE dépense (optique → dentiste) ne fait pas tomber la confirmation : même résultat', () => {
    const reference = troisAu(LE_22, avec(complete(LE_20, E('50,00'), LE_20, REALITE.remboursement)));
    const lie = troisAu(LE_22, avec(complete(LE_20, E('50,00'), LE_20, REALITE.remboursement), 'dentiste'));
    expect(lie.argentRestant).toEqual(reference.argentRestant);
    expect('faitsAConfirmer' in lie).toBe(false);
  });

  it('une empreinte « remboursement, SORTIE » (le sens n\'est pas celui d\'un remboursement) : elle tombe ; « au moins » 1 620,02 €', () => {
    const t = troisAu(LE_22, avec(complete(LE_20, E('50,00'), LE_20, { nature: 'remboursement', sens: 'sortie' })));
    expect(t.argentRestant).toMatchObject({ etat: 'au-moins', valeur: E('1 620,02'), sens: 'haut' });
    expect(t.faitsAConfirmer?.[0]).toMatchObject({ id: 'rb1', nature: 'remboursement', raison: 'realite-modifiee' });
  });
});

describe('A-1 — le monde reste le même : une confirmation valide ne change jamais le reste du résultat', () => {
  it('avec une confirmation complète valide, le résultat est identique à celui d\'un monde SANS marqueur (aucun champ nouveau)', () => {
    const sansMarqueur = troisVersement(LE_22, {});
    const complet = troisVersement(LE_22, { marqueur: complete(LE_22, E('95,00'), LE_22, REALITE.charge) });
    expect(complet).toEqual(sansMarqueur);
    expect(JSON.stringify(complet)).not.toMatch(/AConfirmer|realite|revisionFinanciere/);
  });

  it('le monde de CP-13 sans AUCUN marqueur est inchangé : aucune liste, aucun terme, aucune empreinte', () => {
    const t = troisAu(LE_22, mondeVersement({}));
    expect(t.termes).toEqual({ revenusAVenir: 0, chargesAVenir: E('412,70'), epargneAVenir: E('200,00'), dejaSaisiDatePlusTard: 0, budgetsRestants: E('860,00'), juste: true });
  });
});
