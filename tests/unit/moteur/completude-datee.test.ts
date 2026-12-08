import { describe, expect, it } from 'vitest';
import {
  calculerBilans,
  ErreurMoteur,
  toutesCompletes,
  type CompletudeFaits,
  type FaitsMoteur,
} from '../../../src/engine/index';
import { E, faits, jeuCommun, periodeDu } from './aides';
import { verifierInvariants } from './invariants';

// Précision du propriétaire du 8 décembre 2026 : « accepter provisoirement la complétude non datée, tout en prévoyant la
// préservation de la fiabilité des anciens bilans ». La complétude peut être donnée SANS date (un état pour toutes les périodes,
// comme avant : rien ne change pour les appelants existants) ou AVEC des déclarations datées : « depuis le … » ; la déclaration
// en vigueur à la fin d'une période est celle qui compte, donc rouvrir une liste aujourd'hui ne retire pas, rétroactivement,
// la fiabilité des bilans déjà terminés. Aucune déclaration applicable : « à compléter » (R19.3).

const options = { jusquau: '2027-05-31', budgetsReserves: E('910,00') };

function avecCompletude(completude: CompletudeFaits): FaitsMoteur {
  const { regles } = jeuCommun();
  return faits({ regles, completude });
}

const toutesDepuisJanvier = (): CompletudeFaits => ({
  revenus: [{ etat: 'complete', depuis: '2027-01-01' }],
  charges: [{ etat: 'complete', depuis: '2027-01-01' }],
  epargne: [{ etat: 'complete', depuis: '2027-01-01' }],
  budgets: [{ etat: 'complete', depuis: '2027-01-01' }],
});

describe('moteur — complétude datée : les anciens bilans gardent leur fiabilité quand une liste est rouverte', () => {
  it('référence : des déclarations « complètes depuis le 1er janvier » donnent les mêmes résultats que l\'état sans date', () => {
    const datee = calculerBilans(avecCompletude(toutesDepuisJanvier()), options);
    const sansDate = calculerBilans(avecCompletude(toutesCompletes()), options);
    expect(datee.periodes.map((b) => b.resteLibre)).toEqual(sansDate.periodes.map((b) => b.resteLibre));
    expect(datee.periodes.every((b) => b.resteLibre === E('322,32') && b.fiabilite === 'probable')).toBe(true);
  });

  it('les charges sont rouvertes le 10 mars (« à compléter ») : janvier et février gardent leur reste libre ; mars et la suite n\'en ont plus', () => {
    const f = avecCompletude({
      ...toutesDepuisJanvier(),
      charges: [
        { etat: 'complete', depuis: '2027-01-01' },
        { etat: 'a-completer', depuis: '2027-03-10' },
      ],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(periodeDu(resultat, '2027-01-01').resteLibre).toBe(E('322,32'));
    expect(periodeDu(resultat, '2027-02-01').resteLibre).toBe(E('322,32'));
    expect(periodeDu(resultat, '2027-01-01').fiabilite).toBe('probable');
    for (const debut of ['2027-03-01', '2027-04-01', '2027-05-01']) {
      const bilan = periodeDu(resultat, debut);
      expect(bilan.resteLibre, debut).toBeNull();
      expect(bilan.categoriesACompleter, debut).toEqual(['charges']);
      expect(bilan.completudeUtilisee.charges, debut).toBe('a-completer');
      expect(bilan.fiabilite, debut).toBe('insuffisant');
    }
    expect(periodeDu(resultat, '2027-01-01').completudeUtilisee).toEqual(toutesCompletes());
  });

  it('puis les charges sont de nouveau complètes le 20 mars : mars (qui contient ce jour) redevient calculable, jamais avant', () => {
    const f = avecCompletude({
      ...toutesDepuisJanvier(),
      charges: [
        { etat: 'complete', depuis: '2027-01-01' },
        { etat: 'a-completer', depuis: '2027-03-10' },
        { etat: 'complete', depuis: '2027-03-20' },
      ],
    });
    const resultat = calculerBilans(f, options);
    expect(resultat.periodes.every((b) => b.resteLibre === E('322,32'))).toBe(true);
  });

  it('une première déclaration tardive (« c\'est tout » le 15 mars) ne rend PAS fiables les bilans qui l\'ont précédée', () => {
    const f = avecCompletude({
      revenus: [{ etat: 'complete', depuis: '2027-03-15' }],
      charges: [{ etat: 'complete', depuis: '2027-03-15' }],
      epargne: [{ etat: 'complete', depuis: '2027-03-15' }],
      budgets: [{ etat: 'complete', depuis: '2027-03-15' }],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(periodeDu(resultat, '2027-01-01').resteLibre).toBeNull();
    expect(periodeDu(resultat, '2027-02-01').resteLibre).toBeNull();
    expect(periodeDu(resultat, '2027-01-01').categoriesACompleter).toEqual(['revenus', 'charges', 'epargne', 'budgets']);
    // Mars contient le 15 mars : la déclaration du jour s'applique à la période qui la contient, puis aux suivantes.
    for (const debut of ['2027-03-01', '2027-04-01', '2027-05-01']) {
      expect(periodeDu(resultat, debut).resteLibre, debut).toBe(E('322,32'));
    }
  });

  it('même jour, déclarations contradictoires : la plus PRUDENTE l\'emporte, quel que soit l\'ordre de la liste', () => {
    const a = { etat: 'complete', depuis: '2027-02-01' } as const;
    const b = { etat: 'je-ne-sais-pas', depuis: '2027-02-01' } as const;
    const c = { etat: 'a-completer', depuis: '2027-02-01' } as const;
    const resultats = [
      [a, b, c],
      [c, b, a],
      [b, a, c],
    ].map((declarations) => calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), revenus: declarations }), options));
    expect(resultats[0]).toEqual(resultats[1]);
    expect(resultats[1]).toEqual(resultats[2]);
    expect(periodeDu(resultats[0]!, '2027-02-01').completudeUtilisee.revenus).toBe('a-completer');
    const sansC = calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), revenus: [a, b] }), options);
    expect(periodeDu(sansC, '2027-02-01').completudeUtilisee.revenus).toBe('je-ne-sais-pas');
  });

  it('l\'ordre des déclarations n\'a aucune importance', () => {
    const declarations = [
      { etat: 'complete', depuis: '2027-01-01' },
      { etat: 'plus-tard', depuis: '2027-03-10' },
      { etat: 'complete', depuis: '2027-04-20' },
    ] as const;
    const direct = calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), epargne: [...declarations] }), options);
    const inverse = calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), epargne: [...declarations].reverse() }), options);
    expect(inverse).toEqual(direct);
    expect(direct.periodes.map((b) => b.resteLibre)).toEqual([E('322,32'), E('322,32'), null, E('322,32'), E('322,32')]);
  });

  it('un état sans date et des déclarations datées peuvent se mélanger, catégorie par catégorie', () => {
    const f = avecCompletude({
      revenus: 'complete',
      charges: [
        { etat: 'complete', depuis: '2027-01-01' },
        { etat: 'a-completer', depuis: '2027-04-01' },
      ],
      epargne: 'complete',
      budgets: 'complete',
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.periodes.map((b) => b.resteLibre)).toEqual([E('322,32'), E('322,32'), E('322,32'), null, null]);
    expect(periodeDu(resultat, '2027-04-01').completudeUtilisee).toEqual({ revenus: 'complete', charges: 'a-completer', epargne: 'complete', budgets: 'complete' });
  });

  it('une liste de déclarations vide, ou aucune déclaration applicable : « à compléter », jamais « complet » par défaut', () => {
    const resultat = calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), budgets: [] }), options);
    expect(resultat.periodes.every((b) => b.resteLibre === null && b.categoriesACompleter.join() === 'budgets')).toBe(true);
    const futur = calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), budgets: [{ etat: 'complete', depuis: '2028-01-01' }] }), options);
    expect(futur.periodes.every((b) => b.resteLibre === null)).toBe(true);
  });

  it('les faits d\'origine ne sont jamais modifiés, et le résultat reste sérialisable en JSON', () => {
    const f = avecCompletude({ ...toutesDepuisJanvier(), charges: [{ etat: 'complete', depuis: '2027-01-01' }, { etat: 'plus-tard', depuis: '2027-03-10' }] });
    const copie = JSON.parse(JSON.stringify(f));
    const resultat = calculerBilans(f, options);
    expect(f).toEqual(copie);
    expect(JSON.parse(JSON.stringify(resultat))).toEqual(resultat);
  });

  it('une date de déclaration invalide, ou un état inconnu dans la liste, est refusé (jamais deviné)', () => {
    expect(() => calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), revenus: [{ etat: 'complete', depuis: '2027-02-30' }] }), options)).toThrow(ErreurMoteur);
    expect(() => calculerBilans(avecCompletude({ ...toutesDepuisJanvier(), revenus: [{ etat: 'complete', depuis: '10/03/2027' }] }), options)).toThrow(ErreurMoteur);
    const mauvais = { ...avecCompletude(toutesCompletes()), completude: { revenus: [{ etat: 'peut-etre', depuis: '2027-01-01' }] } } as unknown as FaitsMoteur;
    expect(() => calculerBilans(mauvais, options)).toThrow(ErreurMoteur);
    const pasUneListe = { ...avecCompletude(toutesCompletes()), completude: { revenus: { etat: 'complete', depuis: '2027-01-01' } } } as unknown as FaitsMoteur;
    expect(() => calculerBilans(pasUneListe, options)).toThrow(ErreurMoteur);
  });
});

describe('moteur — ne pas renseigner ses économies existantes n\'empêche pas la gestion du budget courant', () => {
  it('le moteur n\'a aucun champ « économies existantes » : le reste libre ne dépend que des revenus, charges, épargne PRÉVUE et budgets', () => {
    const { regles } = jeuCommun();
    const base = faits({ regles });
    const avecReponse = { ...base, economiesExistantes: 'prefere-ne-pas-repondre' } as unknown as FaitsMoteur;
    const sansReponse = calculerBilans(base, options);
    expect(calculerBilans(avecReponse, options)).toEqual(sansReponse);
    expect(sansReponse.periodes.every((b) => b.resteLibre === E('322,32'))).toBe(true);
  });

  it('une personne qui ne met rien de côté chaque mois (« aucune » épargne prévue, déclarée complète) a son budget courant, sans aucune économie renseignée', () => {
    const f = faits({ regles: [], completude: toutesCompletes() });
    const resultat = calculerBilans(f, { jusquau: '2027-01-31' });
    expect(resultat.periodes[0]?.resteLibre).toBe(0);
    expect(resultat.periodes[0]?.categoriesACompleter).toEqual([]);
  });

  it('seul le flux d\'épargne PRÉVUE compte dans la catégorie « épargne » : tant qu\'elle n\'est pas dite complète, le moteur le dit (sans bloquer les autres faits connus)', () => {
    const { regles } = jeuCommun();
    const f = faits({ regles, completude: { ...toutesCompletes(), epargne: 'prefere-ne-pas-repondre' } });
    const bilan = periodeDu(calculerBilans(f, options), '2027-01-01');
    expect(bilan.resteLibre).toBeNull();
    expect(bilan.categoriesACompleter).toEqual(['epargne']);
    // Le budget courant reste lisible : tout ce qui est connu est donné, rien n'est caché ni inventé.
    expect(bilan.revenus).toBe(E('3 500,00'));
    expect(bilan.charges).toBe(E('2 067,68'));
    expect(bilan.sousTotalConnu).toBe(E('3 500,00') - E('2 067,68') - E('200,00') - E('910,00'));
  });
});
