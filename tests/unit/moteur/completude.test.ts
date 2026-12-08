import { describe, expect, it } from 'vitest';
import {
  calculerBilans,
  ErreurMoteur,
  toutesCompletes,
  type CategorieFaits,
  type EtatCompletude,
  type FaitsMoteur,
} from '../../../src/engine/index';
import { avecRecus, E, faits, jeuCommun, jeuCouple, MOIS_CIVIL, mensuelle, periodeDu, recu, regle } from './aides';
import { verifierInvariants } from './invariants';

// Vérification n° 4 demandée par le propriétaire : « une liste de revenus ou de charges incomplète ne produit jamais un
// reste libre présenté comme complet et fiable ». Règle R19.3 (validée) : par défaut, une catégorie est « à compléter » ;
// « c'est tout » ou « aucun » la rend complète ; tout autre état est un MANQUE.

const options = { jusquau: '2027-03-31', budgetsReserves: E('910,00') };
const CATEGORIES: CategorieFaits[] = ['revenus', 'charges', 'epargne', 'budgets'];
const ETATS_NON_COMPLETS: EtatCompletude[] = ['a-completer', 'je-ne-sais-pas', 'prefere-ne-pas-repondre', 'plus-tard'];

function sansDeclaration(): FaitsMoteur {
  const { regles } = jeuCommun();
  const f = faits({ regles });
  delete f.completude;
  return f;
}

describe('moteur — une liste incomplète ne donne jamais un reste libre (R19.3)', () => {
  it('par défaut (aucune déclaration), même avec des lignes exactes : aucun reste libre, calcul partiel, résultat insuffisant', () => {
    const f = sansDeclaration();
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    for (const bilan of resultat.periodes) {
      expect(bilan.resteLibre).toBeNull();
      expect(bilan.calculPartiel).toBe(true);
      expect(bilan.fiabilite).toBe('insuffisant');
      expect(bilan.categoriesACompleter).toEqual(CATEGORIES);
      expect(bilan.equation).toBeNull();
      // Les faits connus restent donnés : ce n'est pas un reste libre, seulement ce qui est déjà sûr.
      expect(bilan.sousTotalConnu).toBe(E('3 500,00') - E('2 067,68') - E('200,00') - E('910,00'));
      expect(bilan.revenus).toBe(E('3 500,00'));
    }
  });

  it('aucune règle du tout, aucune déclaration : jamais un « reste libre » de zéro', () => {
    const f = faits({ regles: [] });
    delete f.completude;
    const resultat = calculerBilans(f, { jusquau: '2027-03-31' });
    expect(resultat.periodes).toHaveLength(3);
    expect(resultat.periodes.every((b) => b.resteLibre === null && b.fiabilite === 'insuffisant')).toBe(true);
  });

  it('« aucun » partout : une base vide déclarée complète est un zéro CONNU (reste libre 0,00)', () => {
    const f = faits({ regles: [] });
    const resultat = calculerBilans(f, { jusquau: '2027-02-28' });
    expect(resultat.periodes.map((b) => b.resteLibre)).toEqual([0, 0]);
    expect(resultat.periodes.every((b) => b.fiabilite === 'probable' && b.categoriesACompleter.length === 0)).toBe(true);
  });

  for (const categorie of CATEGORIES) {
    for (const etat of ETATS_NON_COMPLETS) {
      it(`« ${categorie} » à l'état « ${etat} » (les trois autres complètes) : aucun reste libre, la catégorie est nommée`, () => {
        const { regles } = jeuCommun();
        const f = faits({ regles, completude: { ...toutesCompletes(), [categorie]: etat } });
        const resultat = calculerBilans(f, options);
        expect(verifierInvariants(f, resultat)).toEqual([]);
        for (const bilan of resultat.periodes) {
          expect(bilan.resteLibre).toBeNull();
          expect(bilan.calculPartiel).toBe(true);
          expect(bilan.categoriesACompleter).toEqual([categorie]);
        }
      });
    }
  }

  it('les quatre catégories complètes : le reste libre est donné, « probable » (jamais « certain » au temps 2A)', () => {
    const { regles } = jeuCommun();
    const f = faits({ regles });
    const resultat = calculerBilans(f, options);
    for (const bilan of resultat.periodes) {
      expect(bilan.resteLibre).toBe(E('322,32'));
      expect(bilan.fiabilite).toBe('probable');
      expect(bilan.categoriesACompleter).toEqual([]);
    }
  });

  it('même quand TOUT est reçu et confirmé, le résultat n\'est pas « certain » : il faut que les dépenses soient à jour (R19.2, temps 2B et 2C)', () => {
    const { regles } = jeuCouple();
    const f = avecRecus(faits({ regles }), [
      recu('alice', '2027-01-26', '2027-01-26', E('1 874,50')),
      recu('bob', '2027-01-31', '2027-01-30', E('1 480,00')),
      recu('loyer', '2027-01-05', '2027-01-05', E('1 950,00')),
      recu('epargne', '2027-01-28', '2027-01-28', E('150,00')),
    ]);
    const resultat = calculerBilans(f, { jusquau: '2027-01-31', budgetsReserves: E('700,00') });
    expect(periodeDu(resultat, '2027-01-01').resteLibre).toBe(E('1 874,50') + E('1 480,00') - E('1 950,00') - E('150,00') - E('700,00'));
    expect(periodeDu(resultat, '2027-01-01').fiabilite).toBe('probable');
  });

  it('le propriétaire a saisi un seul salaire du couple et n\'a pas dit « c\'est tout » : aucun reste libre, seulement le sous-total connu', () => {
    const alice = mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26);
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('1 950,00'), 5);
    const f = faits({ regles: [alice, loyer], completude: { ...toutesCompletes(), revenus: 'a-completer' } });
    const bilan = periodeDu(calculerBilans(f, { jusquau: '2027-01-31', budgetsReserves: 0 }), '2027-01-01');
    expect(bilan.resteLibre).toBeNull();
    expect(bilan.sousTotalConnu).toBe(E('-50,00')); // un fait connu, qui peut seulement MONTER si le revenu manquant est saisi
    expect(bilan.calculPartiel).toBe(true);
  });

  it('une liste de charges incomplète (le loyer saisi, pas le reste) : aucun reste libre', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('650,00'), 5);
    const f = faits({ regles: [salaire, loyer], completude: { ...toutesCompletes(), charges: 'je-ne-sais-pas' } });
    const bilan = periodeDu(calculerBilans(f, { jusquau: '2027-01-31', budgetsReserves: 0 }), '2027-01-01');
    expect(bilan.resteLibre).toBeNull();
    expect(bilan.categoriesACompleter).toEqual(['charges']);
  });

  it('déclarer les catégories une à une : aucun reste libre avant la dernière, puis le montant, sans rien ressaisir', () => {
    const { regles } = jeuCommun();
    const etapes: Partial<Record<CategorieFaits, EtatCompletude>>[] = [
      {},
      { revenus: 'complete' },
      { revenus: 'complete', charges: 'complete' },
      { revenus: 'complete', charges: 'complete', epargne: 'complete' },
      toutesCompletes(),
    ];
    const restes = etapes.map((completude) => periodeDu(calculerBilans(faits({ regles, completude }), options), '2027-01-01').resteLibre);
    expect(restes).toEqual([null, null, null, null, E('322,32')]);
    // Le sous-total connu ne change pas : compléter la liste ne fait rien perdre.
    const sousTotaux = etapes.map((completude) => periodeDu(calculerBilans(faits({ regles, completude }), options), '2027-01-01').sousTotalConnu);
    expect(new Set(sousTotaux).size).toBe(1);
  });

  it('le moteur ne devine jamais la complétude d\'après le contenu : « aucun revenu » déclaré complet est un zéro connu, pas un doute du moteur', () => {
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('600,00'), 5);
    const f = faits({ regles: [loyer] }); // toutes les catégories complètes, aucun revenu
    const bilan = periodeDu(calculerBilans(f, { jusquau: '2027-01-31' }), '2027-01-01');
    expect(bilan.resteLibre).toBe(E('-600,00'));
  });

  it('un montant inconnu reste un manque même quand toutes les catégories sont complètes', () => {
    const salaire = regle('salaire', 'revenu', 'Salaire', 0, { type: 'mensuelle', ancrage: '2027-01-28' }, { montantInconnu: true });
    const f = faits({ regles: [salaire] });
    const bilan = periodeDu(calculerBilans(f, { jusquau: '2027-01-31' }), '2027-01-01');
    expect(bilan.resteLibre).toBeNull();
    expect(bilan.categoriesACompleter).toEqual([]);
    expect(bilan.manques).toHaveLength(1);
  });

  it('un état de complétude inconnu, ou une catégorie inconnue, est refusé (jamais deviné)', () => {
    const { regles } = jeuCommun();
    const mauvaisEtat = { ...faits({ regles }), completude: { revenus: 'peut-etre' } } as unknown as FaitsMoteur;
    expect(() => calculerBilans(mauvaisEtat, options)).toThrow(ErreurMoteur);
    const mauvaiseCategorie = { ...faits({ regles }), completude: { loisirs: 'complete' } } as unknown as FaitsMoteur;
    expect(() => calculerBilans(mauvaiseCategorie, options)).toThrow(ErreurMoteur);
  });

  it('la complétude donnée SANS date vaut pour toutes les périodes (accepté provisoirement ; voir aussi completude-datee.test.ts)', () => {
    const { regles } = jeuCommun();
    const f = faits({ regles, completude: { ...toutesCompletes(), epargne: 'plus-tard' } });
    const resultat = calculerBilans(f, { jusquau: '2027-06-30', budgetsReserves: E('910,00') });
    expect(resultat.periodes).toHaveLength(6);
    expect(resultat.periodes.every((b) => b.resteLibre === null)).toBe(true);
  });

  it('une règle dont la dernière échéance précède le début est une incohérence (K10) : aucune période ne donne de reste libre', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const impossible = mensuelle('credit', 'credit', 'Crédit', E('300,00'), 10, { debut: '2027-06-01', derniereEcheance: '2027-02-01' });
    const f = faits({ regles: [salaire, impossible] });
    const resultat = calculerBilans(f, { jusquau: '2027-03-31' });
    expect(verifierInvariants(f, resultat)).toEqual([]);
    for (const bilan of resultat.periodes) {
      expect(bilan.aVerifier).toBe(true);
      expect(bilan.incoherences.map((i) => i.code)).toEqual(['K10']);
      expect(bilan.resteLibre).toBeNull();
      expect(bilan.fiabilite).toBe('insuffisant');
    }
  });

  it('le résultat (avec ses nouveaux champs) reste sérialisable en JSON sans perte', () => {
    const f = sansDeclaration();
    const resultat = calculerBilans(f, options);
    expect(JSON.parse(JSON.stringify(resultat))).toEqual(resultat);
    expect(MOIS_CIVIL.type).toBe('mois-civil');
  });
});
