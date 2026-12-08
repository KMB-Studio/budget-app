import { describe, expect, it } from 'vitest';
import {
  ajouterPeriodesPrevisionnelles,
  calculerBilans,
  cleEcheance,
  type FaitsMoteur,
  type Periode,
  type RegleRecurrente,
  type ResultatMoteur,
} from '../../../src/engine/index';
import { avecRecus, E, faits, mensuelle, periodeDu, recu, regle } from './aides';
import { verifierInvariants } from './invariants';

// Vérification n° 1 demandée par le propriétaire : « préserver la possibilité de proposer des prévisions pour les prochaines
// périodes, même lorsque les dates de paie sont variables, sans inventer de revenus ».
// De paie à paie, la période en cours est « ouverte » : sa fin dépend du prochain salaire. Avec l'option `avecPrevisions`, les
// périodes suivantes sont calculées avec des bornes PRÉVISIONNELLES (dates habituelles du revenu principal), jamais enregistrées.

const PAIE_A_PAIE_ALICE = { type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'alice' } as const;

function alice(options: { montantInconnu?: boolean; derniereEcheance?: string } = {}): RegleRecurrente {
  return mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26, { precision: 'approximatif', ...options });
}

const loyer = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5);

/** Trois salaires reçus à des dates VARIABLES : le 26 janvier, le 24 février (2 jours avant), le 27 mars (1 jour après). */
function troisSalaires(regles: RegleRecurrente[] = [alice(), loyer]): FaitsMoteur {
  return avecRecus(
    faits({ regles, reglagesPeriode: [PAIE_A_PAIE_ALICE], debutSuivi: '2027-01-26' }),
    [
      recu('alice', '2027-01-26', '2027-01-26', E('1 905,00')),
      recu('alice', '2027-02-26', '2027-02-24', E('1 880,00')),
      recu('alice', '2027-03-26', '2027-03-27', E('1 910,00')),
    ],
  );
}

const avecPrevisions = { jusquau: '2027-06-30', aujourdhui: '2027-04-10', budgetsReserves: 0, avecPrevisions: true } as const;
const sansPrevisions = { jusquau: '2027-06-30', aujourdhui: '2027-04-10', budgetsReserves: 0 } as const;

function debuts(resultat: ResultatMoteur): string[] {
  return resultat.periodes.map((b) => b.periode.debut);
}

describe('moteur — prévisions de paie à paie, dates de paie variables, sans inventer de revenu', () => {
  it('sans l\'option (comportement d\'origine) : les périodes s\'arrêtent à la période ouverte, et le résultat le dit (horizon non couvert)', () => {
    const f = troisSalaires();
    const resultat = calculerBilans(f, sansPrevisions);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(debuts(resultat)).toEqual(['2027-01-26', '2027-02-24', '2027-03-27']);
    expect(resultat.periodes.at(-1)?.periode.ouverte).toBe(true);
    expect(resultat.horizonCouvert).toBe(false);
  });

  it('avec l\'option : des périodes prévisionnelles jusqu\'au dernier jour demandé, bornées par les dates habituelles du salaire', () => {
    const f = troisSalaires();
    const resultat = calculerBilans(f, avecPrevisions);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.horizonCouvert).toBe(true);
    expect(resultat.periodes.map((b) => [b.periode.debut, b.periode.fin, b.periode.previsionnelle])).toEqual([
      ['2027-01-26', '2027-02-24', false],
      ['2027-02-24', '2027-03-27', false],
      ['2027-03-27', '2027-04-27', false], // ouverte : fin prévue = même durée que la précédente (R2.4)
      ['2027-04-27', '2027-05-26', true],
      ['2027-05-26', '2027-06-26', true],
      ['2027-06-26', '2027-07-26', true],
    ]);
    const previsionnelles = resultat.periodes.filter((b) => b.periode.previsionnelle);
    expect(previsionnelles.map((b) => b.periode.ouvertePar)).toEqual([
      cleEcheance('alice', '2027-04-26'),
      cleEcheance('alice', '2027-05-26'),
      cleEcheance('alice', '2027-06-26'),
    ]);
    expect(previsionnelles.every((b) => b.periode.finPrevue && !b.periode.ouverte)).toBe(true);
    // Les périodes réelles ne changent pas : mêmes bornes, mêmes montants, avec ou sans prévisions.
    const sans = calculerBilans(f, sansPrevisions);
    for (const bilan of sans.periodes) {
      const avec = periodeDu(resultat, bilan.periode.debut);
      expect(avec.lignes).toEqual(bilan.lignes);
      expect(avec.resteLibre).toBe(bilan.resteLibre);
    }
  });

  it('aucun revenu inventé : chaque période prévisionnelle ne contient QUE l\'échéance déclarée qui l\'ouvre, attendue (jamais reçue), au montant de la règle', () => {
    const f = troisSalaires();
    const resultat = calculerBilans(f, avecPrevisions);
    for (const bilan of resultat.periodes.filter((b) => b.periode.previsionnelle)) {
      const revenus = bilan.lignes.filter((l) => l.nature === 'revenu');
      expect(revenus.map((l) => l.id)).toEqual([bilan.periode.ouvertePar]);
      expect(revenus[0]?.montantRecu).toBe(0);
      expect(revenus[0]?.montantPrevu).toBe(E('1 900,00'));
      expect(revenus[0]?.etat).toBe('estime'); // la règle est « approximative » : le moteur l'écrit
      expect(bilan.revenus).toBe(E('1 900,00'));
      expect(bilan.estimes).toContain(bilan.periode.ouvertePar);
    }
  });

  it('chaque salaire est compté une seule fois sur toute la durée : autant de lignes de salaire que de périodes ouvertes par un salaire', () => {
    const f = troisSalaires();
    const resultat = calculerBilans(f, avecPrevisions);
    const lignesSalaire = resultat.periodes.flatMap((b) => b.lignes.filter((l) => l.regleId === 'alice'));
    expect(new Set(lignesSalaire.map((l) => l.id)).size).toBe(lignesSalaire.length);
    expect(lignesSalaire.map((l) => l.id)).toEqual([
      cleEcheance('alice', '2027-01-26'),
      cleEcheance('alice', '2027-02-26'),
      cleEcheance('alice', '2027-03-26'),
      cleEcheance('alice', '2027-04-26'),
      cleEcheance('alice', '2027-05-26'),
      cleEcheance('alice', '2027-06-26'),
    ]);
  });

  it('les périodes prévisionnelles ont un reste libre PROBABLE (jamais certain) quand les catégories sont complètes et les montants connus', () => {
    const f = troisSalaires();
    const resultat = calculerBilans(f, avecPrevisions);
    for (const bilan of resultat.periodes.filter((b) => b.periode.previsionnelle)) {
      expect(bilan.fiabilite).toBe('probable');
      expect(bilan.resteLibre).toBe(E('1 900,00') - E('1 100,00'));
    }
  });

  it('un salaire de montant INCONNU : les périodes prévisionnelles sont un calcul partiel, jamais un revenu de zéro', () => {
    const f = troisSalaires([alice({ montantInconnu: true }), loyer]);
    const resultat = calculerBilans(f, avecPrevisions);
    const previsionnelles = resultat.periodes.filter((b) => b.periode.previsionnelle);
    expect(previsionnelles).toHaveLength(3);
    for (const bilan of previsionnelles) {
      expect(bilan.resteLibre).toBeNull();
      expect(bilan.calculPartiel).toBe(true);
      expect(bilan.manques.map((m) => m.motif)).toEqual(['montant-inconnu']);
      expect(bilan.revenus).toBe(0);
    }
  });

  it('une règle de revenu terminée n\'invente aucune période : après sa dernière échéance, on s\'arrête et le résultat dit que l\'horizon n\'est pas couvert', () => {
    const f = troisSalaires([alice({ derniereEcheance: '2027-04-30' }), loyer]);
    const resultat = calculerBilans(f, avecPrevisions);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const previsionnelles = resultat.periodes.filter((b) => b.periode.previsionnelle);
    expect(previsionnelles).toHaveLength(1); // seule l'échéance d'avril reste à recevoir
    expect(previsionnelles[0]?.periode.ouvertePar).toBe(cleEcheance('alice', '2027-04-26'));
    expect(resultat.horizonCouvert).toBe(false);
    expect(resultat.periodes.flatMap((b) => b.lignes).filter((l) => l.regleId === 'alice')).toHaveLength(4);
  });

  it('un revenu principal à dates saisies une à une (irrégulier) : seules les dates saisies bornent les périodes, jamais une date devinée', () => {
    const interim = regle('interim', 'revenu', 'Intérim', E('1 400,00'), {
      type: 'irreguliere',
      dates: [{ date: '2027-01-30' }, { date: '2027-03-02' }, { date: '2027-04-20' }, { date: '2027-06-10' }],
    });
    const f = avecRecus(
      faits({ regles: [interim], reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'interim' }], debutSuivi: '2027-01-30' }),
      [recu('interim', '2027-01-30', '2027-01-30', E('1 400,00')), recu('interim', '2027-03-02', '2027-03-05', E('1 380,00'))],
    );
    const resultat = calculerBilans(f, { jusquau: '2027-06-30', aujourdhui: '2027-03-20', avecPrevisions: true });
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const previsionnelles = resultat.periodes.filter((b) => b.periode.previsionnelle);
    expect(previsionnelles.map((b) => [b.periode.debut, b.periode.fin, b.periode.ouvertePar])).toEqual([
      ['2027-04-08', '2027-06-10', cleEcheance('interim', '2027-04-20')], // la période ouverte (reçue le 5 mars, 34 jours après la précédente) se termine le 8 avril (R2.4)
      ['2027-06-10', '2027-08-12', cleEcheance('interim', '2027-06-10')],
    ]);
    // Aucune date n'a été inventée au-delà de la liste saisie : après la dernière date, la fin est PRÉVUE comme la durée de la précédente.
    expect(previsionnelles.at(-1)?.periode.nombreDeJours).toBe(63);
    expect(previsionnelles.at(-1)?.periode.finPrevue).toBe(true);
  });

  it('sans aucune échéance attendue (règle sans date saisie), aucune période n\'est inventée', () => {
    const interim = regle('interim', 'revenu', 'Intérim', E('1 400,00'), { type: 'irreguliere', dates: [{ date: '2027-01-30' }] });
    const f = avecRecus(
      faits({ regles: [interim], reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'interim' }], debutSuivi: '2027-01-30' }),
      [recu('interim', '2027-01-30', '2027-01-30', E('1 400,00'))],
    );
    const resultat = calculerBilans(f, { jusquau: '2027-09-30', aujourdhui: '2027-02-10', avecPrevisions: true });
    expect(resultat.periodes.filter((b) => b.periode.previsionnelle)).toEqual([]);
    expect(resultat.horizonCouvert).toBe(false);
  });

  it('dates de paie variables : quand le salaire attendu arrive à une AUTRE date, les bornes prévues se recalculent et il n\'est jamais compté deux fois', () => {
    const base = troisSalaires();
    const avant = calculerBilans(base, avecPrevisions);
    // Le salaire d'avril, attendu le 26, arrive le 30 avril.
    const recu30 = avecRecus(base, [recu('alice', '2027-04-26', '2027-04-30', E('1 895,00'))]);
    const apres = calculerBilans(recu30, { ...avecPrevisions, aujourdhui: '2027-05-02' });
    expect(verifierInvariants(recu30, apres)).toEqual([]);
    const compte = (r: ResultatMoteur): number => r.periodes.flatMap((b) => b.lignes).filter((l) => l.id === cleEcheance('alice', '2027-04-26')).length;
    expect(compte(avant)).toBe(1);
    expect(compte(apres)).toBe(1);
    // Avant : le salaire d'avril ouvrait une période prévisionnelle ; après : il ouvre une période réelle commencée le 30 avril.
    expect(avant.periodes.find((b) => b.lignes.some((l) => l.id === cleEcheance('alice', '2027-04-26')))?.periode.previsionnelle).toBe(true);
    const reelle = apres.periodes.find((b) => b.lignes.some((l) => l.id === cleEcheance('alice', '2027-04-26')));
    expect(reelle?.periode.previsionnelle).toBe(false);
    expect(reelle?.periode.debut).toBe('2027-04-30');
    expect(reelle?.lignes.find((l) => l.regleId === 'alice')?.etat).toBe('recu-paye');
    // Les salaires déjà reçus et les anciennes périodes sont inchangés.
    expect(periodeDu(apres, '2027-01-26').lignes).toEqual(periodeDu(avant, '2027-01-26').lignes);
  });

  it('un salaire déclaré « non versé » n\'ouvre pas de période : il reste un zéro connu, la suite est calculée', () => {
    const f = avecRecus(troisSalaires(), [], [{ cle: cleEcheance('alice', '2027-04-26'), nonVerse: true }]);
    const resultat = calculerBilans(f, avecPrevisions);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const premiere = resultat.periodes.find((b) => b.periode.previsionnelle);
    expect(premiere?.periode.ouvertePar).toBe(cleEcheance('alice', '2027-05-26'));
    const ligneAvril = resultat.periodes.flatMap((b) => b.lignes).find((l) => l.id === cleEcheance('alice', '2027-04-26'));
    expect(ligneAvril?.etat).toBe('non-verse');
    expect(ligneAvril?.montantCompte).toBe(0);
  });

  it('un salaire très en retard n\'invente pas de périodes d\'un jour : les échéances en retard restent « attendues depuis le… »', () => {
    const f = avecRecus(
      faits({ regles: [alice(), loyer], reglagesPeriode: [PAIE_A_PAIE_ALICE], debutSuivi: '2027-01-26' }),
      [recu('alice', '2027-01-26', '2027-01-26', E('1 905,00')), recu('alice', '2027-02-26', '2027-02-24', E('1 880,00'))],
    );
    const resultat = calculerBilans(f, { jusquau: '2027-07-31', aujourdhui: '2027-06-01', budgetsReserves: 0, avecPrevisions: true });
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.periodes.every((b) => b.periode.nombreDeJours >= 15)).toBe(true);
    // Les salaires de mars, avril et mai, jamais reçus, sont toujours comptés (attendus), une seule fois chacun.
    const enRetard = resultat.periodes.flatMap((b) => b.lignes).filter((l) => l.regleId === 'alice' && l.montantRecu === 0 && l.dateNominale !== null && l.dateNominale < '2027-06-01');
    expect(enRetard.map((l) => l.id)).toEqual([cleEcheance('alice', '2027-03-26'), cleEcheance('alice', '2027-04-26'), cleEcheance('alice', '2027-05-26')]);
    expect(resultat.periodes.flatMap((b) => b.avertissements).filter((a) => a.code === 'A4').length).toBeGreaterThanOrEqual(3);
  });

  it('une date d\'échéance déplacée (« ce mois-ci, le salaire arrive le 3 mai ») borne la période prévisionnelle', () => {
    const f = avecRecus(troisSalaires(), [], [{ cle: cleEcheance('alice', '2027-05-26'), dateNominale: '2027-05-03' }]);
    const resultat = calculerBilans(f, avecPrevisions);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const previsionnelles = resultat.periodes.filter((b) => b.periode.previsionnelle);
    expect(previsionnelles[0]?.periode.fin).toBe('2027-05-03');
    expect(previsionnelles[1]?.periode.debut).toBe('2027-05-03');
  });

  it('mois civil ou jour choisi : les prévisions existent déjà (périodes de calendrier), même si le salaire est reçu à des dates différentes chaque mois', () => {
    const f = avecRecus(faits({ regles: [alice(), loyer], debutSuivi: '2027-01-01' }), [
      recu('alice', '2027-01-26', '2027-01-24', E('1 905,00')),
      recu('alice', '2027-02-26', '2027-03-01', E('1 880,00')),
    ]);
    const resultat = calculerBilans(f, { jusquau: '2027-06-30', aujourdhui: '2027-03-10', budgetsReserves: 0 });
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.horizonCouvert).toBe(true);
    expect(resultat.periodes).toHaveLength(6);
    expect(resultat.periodes.every((b) => !b.periode.previsionnelle)).toBe(true);
    // Chaque salaire est dans la période de sa DATE HABITUELLE (nominale), qu'il arrive avant ou après.
    expect(periodeDu(resultat, '2027-02-01').lignes.find((l) => l.regleId === 'alice')?.id).toBe(cleEcheance('alice', '2027-02-26'));
    expect(periodeDu(resultat, '2027-02-01').lignes.find((l) => l.regleId === 'alice')?.montantRecu).toBe(E('1 880,00'));
    for (const debut of ['2027-04-01', '2027-05-01', '2027-06-01']) {
      expect(periodeDu(resultat, debut).lignes.filter((l) => l.regleId === 'alice').map((l) => l.etat)).toEqual(['estime']);
    }
  });

  it('les périodes prévisionnelles ne sont jamais enregistrées : même faits, même résultat, et rien à stocker (JSON sans perte)', () => {
    const f = troisSalaires();
    const premier = calculerBilans(f, avecPrevisions);
    expect(calculerBilans(f, avecPrevisions)).toEqual(premier);
    expect(JSON.parse(JSON.stringify(premier))).toEqual(premier);
    expect(JSON.parse(JSON.stringify(f))).toEqual(f);
  });

  it('une période prévisionnelle n\'est jamais comparée à sa voisine par A6 (ses bornes sont provisoires)', () => {
    const resultat = calculerBilans(troisSalaires(), avecPrevisions);
    for (const bilan of resultat.periodes.filter((b) => b.periode.previsionnelle)) {
      expect(bilan.avertissements.filter((a) => a.code === 'A6')).toEqual([]);
    }
  });

  it('la fonction de prolongement ne fait rien sans période ouverte de paie à paie, et ne dépasse jamais le dernier jour demandé', () => {
    const fermee: Periode = {
      debut: '2027-01-01',
      fin: '2027-02-01',
      nombreDeJours: 31,
      type: 'mois-civil',
      revenuPrincipalId: null,
      ouverte: false,
      finPrevue: false,
      suiviCommenceLe: null,
      bornesModifiees: null,
      previsionnelle: false,
      ouvertePar: null,
    };
    expect(ajouterPeriodesPrevisionnelles([fermee], [{ cle: 'a@2027-02-05', dateNominale: '2027-02-05' }], '2027-12-31')).toEqual([fermee]);
    const resultat = calculerBilans(troisSalaires(), { ...avecPrevisions, jusquau: '2027-05-01' });
    expect(resultat.periodes.at(-1)?.periode.debut).toBe('2027-04-27');
    expect(resultat.periodes.filter((b) => b.periode.previsionnelle)).toHaveLength(1);
  });
});

// Précision du propriétaire du 8 décembre 2026 : « vérifier que les prévisions de paie à paie prennent en compte les autres
// revenus attendus du foyer, notamment le deuxième salaire et les primes prévues ». Le revenu principal OUVRE les périodes ;
// tous les autres revenus DÉCLARÉS (deuxième salaire, prime prévue) tombent dans la période prévisionnelle qui contient leur
// date, avec leur propre montant et leur propre degré de certitude. Rien n'est inventé : sans déclaration, aucune ligne.
describe('moteur — prévisions de paie à paie pour un foyer : deuxième salaire et primes prévues', () => {
  const bobSalaire = mensuelle('bob', 'revenu', 'Salaire de Bob', E('1 500,00'), 31, { precision: 'approximatif', personne: 'Bob' });
  const primeBob = regle('prime-bob', 'revenu', 'Prime de Bob', E('1 200,00'), { type: 'irreguliere', dates: [{ date: '2027-05-15' }] }, { personne: 'Bob' });
  const aliceDuFoyer = mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26, { precision: 'approximatif', personne: 'Alice' });

  function foyer(regles: RegleRecurrente[] = [aliceDuFoyer, bobSalaire, loyer, primeBob]): FaitsMoteur {
    return avecRecus(faits({ regles, reglagesPeriode: [PAIE_A_PAIE_ALICE], debutSuivi: '2027-01-26' }), [
      recu('alice', '2027-01-26', '2027-01-26', E('1 905,00')),
      recu('alice', '2027-02-26', '2027-02-24', E('1 880,00')),
      recu('alice', '2027-03-26', '2027-03-27', E('1 910,00')),
      recu('bob', '2027-01-31', '2027-01-30', E('1 480,00')),
      recu('bob', '2027-02-28', '2027-03-02', E('1 512,30')),
      recu('bob', '2027-03-31', '2027-03-29', E('1 495,00')),
    ]);
  }

  it('chaque période prévisionnelle contient le salaire d\'Alice (qui l\'ouvre), celui de Bob, le loyer et la prime de Bob dans SA période', () => {
    const f = foyer();
    const resultat = calculerBilans(f, avecPrevisions);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const previsionnelles = resultat.periodes.filter((b) => b.periode.previsionnelle);
    expect(previsionnelles.map((b) => [b.periode.debut, b.lignes.map((l) => l.id)])).toEqual([
      ['2027-04-27', [cleEcheance('alice', '2027-04-26'), cleEcheance('bob', '2027-04-30'), cleEcheance('loyer', '2027-05-05'), cleEcheance('prime-bob', '2027-05-15')]],
      ['2027-05-26', [cleEcheance('alice', '2027-05-26'), cleEcheance('bob', '2027-05-31'), cleEcheance('loyer', '2027-06-05')]],
      ['2027-06-26', [cleEcheance('alice', '2027-06-26'), cleEcheance('bob', '2027-06-30'), cleEcheance('loyer', '2027-07-05')]],
    ]);
    // Montants : 1 900 + 1 500 + 1 200 de prime = 4 600 € de revenus ; la prime est « attendue » (exacte), les salaires « estimés ».
    const premiere = previsionnelles[0]!;
    expect(premiere.revenus).toBe(E('4 600,00'));
    expect(premiere.resteLibre).toBe(E('3 500,00'));
    expect(premiere.lignes.find((l) => l.regleId === 'prime-bob')).toMatchObject({ etat: 'attendu', montantRecu: 0, montantCompte: E('1 200,00') });
    expect(premiere.lignes.find((l) => l.regleId === 'bob')).toMatchObject({ etat: 'estime', montantRecu: 0, montantCompte: E('1 500,00') });
    expect(previsionnelles[1]!.revenus).toBe(E('3 400,00'));
    expect(previsionnelles.every((b) => b.fiabilite === 'probable')).toBe(true);
  });

  it('aucun revenu inventé : sans le deuxième salaire ni la prime déclarés, les périodes prévisionnelles ne contiennent que le salaire d\'Alice', () => {
    const f = foyer([aliceDuFoyer, loyer]);
    const resultat = calculerBilans({ ...f, versements: (f.versements ?? []).filter((v) => !v.echeanceCle?.startsWith('bob@')), statuts: (f.statuts ?? []).filter((s) => !s.cle.startsWith('bob@')) }, avecPrevisions);
    for (const bilan of resultat.periodes.filter((b) => b.periode.previsionnelle)) {
      expect(bilan.lignes.filter((l) => l.nature === 'revenu').map((l) => l.regleId)).toEqual(['alice']);
      expect(bilan.revenus).toBe(E('1 900,00'));
    }
  });

  it('un deuxième salaire de montant INCONNU rend les périodes prévisionnelles « calcul partiel » : jamais un revenu de zéro, jamais un reste libre', () => {
    const f = foyer([aliceDuFoyer, mensuelle('bob', 'revenu', 'Salaire de Bob', E('1 500,00'), 31, { precision: 'approximatif', personne: 'Bob', montantInconnu: true }), loyer, primeBob]);
    const resultat = calculerBilans(f, avecPrevisions);
    for (const bilan of resultat.periodes.filter((b) => b.periode.previsionnelle)) {
      expect(bilan.calculPartiel).toBe(true);
      expect(bilan.resteLibre).toBeNull();
      expect(bilan.manques.map((m) => m.motif)).toEqual(['montant-inconnu']);
    }
  });

  it('une prime prévue puis reçue (saisie à la main) pendant une période prévisionnelle : doute signalé, jamais comptée deux fois en silence', () => {
    const f: FaitsMoteur = { ...foyer(), rentreesOccasionnelles: [{ id: 'prime-recue', dateReelle: '2027-05-18', montant: E('1 200,00'), libelle: 'Prime', personne: 'Bob' }] };
    const resultat = calculerBilans(f, avecPrevisions);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const premiere = periodeDu(resultat, '2027-04-27');
    expect(premiere.aVerifier).toBe(true);
    expect(premiere.incoherences.map((i) => i.code)).toEqual(['K13']);
    expect(premiere.resteLibre).toBeNull();
    // La prime prévue est le candidat le plus proche (3 jours) ; le salaire de Bob (montant approximatif voisin) en est un autre :
    // deux règles possibles, donc aucune suggestion (le moteur ne devine pas).
    expect(resultat.rapprochements).toMatchObject([{ type: 'rentree', reference: 'prime-recue', suggestion: null }]);
    expect(resultat.rapprochements[0]?.candidats[0]?.cle).toBe(cleEcheance('prime-bob', '2027-05-15'));
  });

  it('les prévisions ne changent jamais les périodes réelles, quel que soit le nombre de revenus du foyer', () => {
    const f = foyer();
    const avec = calculerBilans(f, avecPrevisions);
    const sans = calculerBilans(f, sansPrevisions);
    for (const bilan of sans.periodes) {
      const jumelle = periodeDu(avec, bilan.periode.debut);
      expect(jumelle.lignes).toEqual(bilan.lignes);
      expect(jumelle.resteLibre).toBe(bilan.resteLibre);
    }
  });
});
