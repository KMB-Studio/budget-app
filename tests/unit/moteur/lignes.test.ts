import { describe, expect, it } from 'vitest';
import { calculerBilans, ErreurMoteur, type FaitsMoteur } from '../../../src/engine/index';
import { avecRecus, E, faits, jeuCommun, mensuelle, periodeDu, recu } from './aides';

// Lignes : prévue puis réelle sur la même ligne, règles datées, filet de sécurité, validations.

describe('moteur — lignes et règles datées', () => {
  const { regles, budgets } = jeuCommun();
  const options = { jusquau: '2027-03-31', budgetsReserves: budgets };

  it('R3.2 « ce mois uniquement » : seul ce mois change, les autres gardent leur montant', () => {
    const resultat = calculerBilans(faits({ regles, statuts: [{ cle: 'edf@2027-02-12', montant: E('96,00') }] }), options);
    expect(periodeDu(resultat, '2027-01-01').resteLibre).toBe(E('322,32'));
    expect(periodeDu(resultat, '2027-02-01').resteLibre).toBe(E('316,32'));
    expect(periodeDu(resultat, '2027-03-01').resteLibre).toBe(E('322,32'));
  });

  it('R3.2 « ce mois et les suivants » : nouvelle version datée, l\'ancien montant n\'est jamais effacé (90,00 € jusqu\'en février, 96,00 € dès mars)', () => {
    const modifiees = regles.map((r) =>
      r.id === 'edf' ? { ...r, versions: [r.versions[0]!, { ...r.versions[0]!, dateEffet: '2027-03-01', montant: E('96,00') }] } : r,
    );
    const resultat = calculerBilans(faits({ regles: modifiees }), options);
    expect(periodeDu(resultat, '2027-02-01').lignes.find((l) => l.regleId === 'edf')?.montantCompte).toBe(E('90,00'));
    expect(periodeDu(resultat, '2027-03-01').lignes.find((l) => l.regleId === 'edf')?.montantCompte).toBe(E('96,00'));
    expect(periodeDu(resultat, '2027-03-01').resteLibre).toBe(E('316,32'));
    // L'ancienne version est toujours là, intacte.
    expect(modifiees.find((r) => r.id === 'edf')?.versions[0]?.montant).toBe(E('90,00'));
  });

  it('rien n\'est préparé avant le début du suivi ; la première période est signalée incomplète', () => {
    const resultat = calculerBilans(faits({ regles, debutSuivi: '2027-01-20' }), options);
    const janvier = periodeDu(resultat, '2027-01-01');
    expect(janvier.periode.suiviCommenceLe).toBe('2027-01-20');
    // Les échéances antérieures au 20 janvier ne sont PAS préparées : pas de loyer (5), d'EDF (12)… seulement ce qui est dû ensuite.
    expect(janvier.lignes.map((l) => l.dateNominale)).toEqual(['2027-01-20', '2027-01-20', '2027-01-28', '2027-01-28']);
    expect(janvier.lignes.every((l) => (l.dateNominale ?? '') >= '2027-01-20')).toBe(true);
  });

  it('un revenu ou une charge « non versé » compte zéro ; un versement l\'emporte et la contradiction est signalée', () => {
    const f = avecRecus(faits({ regles }), [recu('edf', '2027-01-12', '2027-01-12', E('90,00'))], [{ cle: 'edf@2027-01-12', nonVerse: true }]);
    const resultat = calculerBilans(f, options);
    expect(resultat.anomalies.map((a) => a.code)).toContain('non-verse-mais-recu');
    expect(periodeDu(resultat, '2027-01-01').lignes.find((l) => l.regleId === 'edf')).toMatchObject({ etat: 'recu-paye', montantCompte: E('90,00') });
  });

  it('un total attendu inconnu avec un versement partiel : on compte ce qui est arrivé et on dit ce qui manque', () => {
    const inconnue = mensuelle('bob', 'revenu', 'Salaire de Bob', 0, 31, { montantInconnu: true });
    const f = avecRecus(faits({ regles: [inconnue] }), [recu('bob', '2027-01-31', '2027-01-30', E('600,00'), { complete: false })]);
    const janvier = periodeDu(calculerBilans(f, { jusquau: '2027-01-31' }), '2027-01-01');
    expect(janvier.revenus).toBe(E('600,00'));
    expect(janvier.manques).toEqual([expect.objectContaining({ motif: 'total-inconnu' })]);
    expect(janvier.resteLibre).toBeNull();
    // Dès que l'utilisateur dit « c'est complet », la ligne compte la somme reçue et le manque disparaît.
    const complet = avecRecus(faits({ regles: [inconnue] }), [recu('bob', '2027-01-31', '2027-01-30', E('600,00'), { complete: true })]);
    const apres = periodeDu(calculerBilans(complet, { jusquau: '2027-01-31' }), '2027-01-01');
    expect(apres.resteLibre).toBe(E('600,00'));
    expect(apres.manques).toEqual([]);
  });

  it('un versement en double (même identifiant) n\'est compté qu\'une fois, et c\'est signalé : un ré-import ne crée aucun doublon', () => {
    const v = recu('edf', '2027-01-12', '2027-01-12', E('90,00'));
    const f: FaitsMoteur = { ...avecRecus(faits({ regles }), [v]), versements: [v.versement, { ...v.versement }] };
    const resultat = calculerBilans(f, options);
    expect(resultat.anomalies.map((a) => a.code)).toEqual(['versement-en-double']);
    expect(periodeDu(resultat, '2027-01-01').lignes.find((l) => l.regleId === 'edf')?.montantRecu).toBe(E('90,00'));
  });

  it('une précision qui ne correspond à aucune échéance est signalée et ignorée', () => {
    const resultat = calculerBilans(faits({ regles, statuts: [{ cle: 'edf@2027-01-13', complete: true }] }), options);
    expect(resultat.anomalies.map((a) => a.code)).toContain('statut-sans-echeance');
  });

  it('A5 — la date du jour antérieure à une date réelle déjà saisie est signalée', () => {
    const f = avecRecus(faits({ regles }), [recu('edf', '2027-01-12', '2027-02-20', E('90,00'))]);
    const resultat = calculerBilans(f, { ...options, aujourdhui: '2027-02-01' });
    const a5 = resultat.periodes.flatMap((p) => p.avertissements).filter((a) => a.code === 'A5');
    expect(a5).toHaveLength(1);
    expect(a5[0]?.message).toContain('antérieure à une date réelle déjà saisie');
  });

  it('sans la date du jour, aucun avertissement de retard (le moteur n\'a pas d\'horloge)', () => {
    const resultat = calculerBilans(faits({ regles }), options);
    expect(resultat.periodes.flatMap((p) => p.avertissements)).toEqual([]);
  });

  it('une règle informative est visible dans les lignes mais jamais comptée dans les totaux', () => {
    const f = faits({ regles: [...regles, mensuelle('aide', 'revenu', 'Aide (info)', E('200,00'), 5, { informative: true })] });
    const janvier = periodeDu(calculerBilans(f, options), '2027-01-01');
    expect(janvier.revenus).toBe(E('3 500,00'));
    expect(janvier.lignes.find((l) => l.regleId === 'aide')?.informative).toBe(true);
    expect(janvier.resteLibre).toBe(E('322,32'));
  });

  it('un revenu principal en paie à paie pas encore reçu n\'est pas rangé dans la période en cours ; un paiement dont la période est hors durée est conservé à part', () => {
    const alice = mensuelle('alice', 'revenu', 'Salaire', E('1 900,00'), 26);
    const reglage = [{ type: 'paie-a-paie' as const, dateEffet: '2020-01-01', regleRevenuPrincipalId: 'alice' }];
    const f = avecRecus(faits({ regles: [alice], reglagesPeriode: reglage, debutSuivi: '2027-01-26' }), [
      recu('alice', '2027-01-26', '2027-01-26', E('1 900,00')),
      recu('alice', '2027-02-26', '2027-03-14', E('1 900,00'), { id: 'tard' }),
    ]);
    // Durée couverte : jusqu'au 1er mars seulement. Le salaire reçu le 14 mars ouvre une période qui n'est pas calculée.
    const resultat = calculerBilans(f, { jusquau: '2027-03-01', aujourdhui: '2027-03-01' });
    expect(resultat.periodes).toHaveLength(1);
    expect(resultat.periodes[0]?.revenus).toBe(E('1 900,00'));
    expect(resultat.versementsHorsPeriodes.map((v) => v.id)).toEqual(['tard']);
    expect(resultat.anomalies.map((a) => a.code)).toContain('versement-hors-periodes');
  });

  it('base vide : aucune règle, aucun versement : des périodes sans lignes, sans erreur', () => {
    const resultat = calculerBilans(faits({ regles: [] }), { jusquau: '2027-03-31' });
    expect(resultat.periodes).toHaveLength(3);
    expect(resultat.periodes.every((p) => p.lignes.length === 0 && p.revenus === 0 && p.charges === 0)).toBe(true);
  });
});

describe('moteur — faits inutilisables : refusés avec un message qui dit quoi corriger', () => {
  const { regles } = jeuCommun();
  const options = { jusquau: '2027-03-31' };

  it('refuse sans jamais corriger à la place de l\'utilisateur', () => {
    expect(() => calculerBilans(faits({ regles: [...regles, ...regles] }), options)).toThrow(/même identifiant/);
    expect(() => calculerBilans(faits({ regles, debutSuivi: '2027-13-01' }), options)).toThrow(ErreurMoteur);
    expect(() => calculerBilans(faits({ regles }), { jusquau: '2027-02-30' })).toThrow(ErreurMoteur);
    expect(() => calculerBilans(faits({ regles }), { ...options, aujourdhui: 'demain' })).toThrow(ErreurMoteur);
    const versement = (montant: number) => ({ id: 'v', echeanceCle: 'edf@2027-01-12', dateReelle: '2027-01-12', montant });
    expect(() => calculerBilans({ ...faits({ regles }), versements: [versement(0)] }, options)).toThrow(/positif/);
    expect(() => calculerBilans({ ...faits({ regles }), versements: [versement(-5)] }, options)).toThrow(/positif/);
    expect(() => calculerBilans({ ...faits({ regles }), versements: [versement(10.5)] }, options)).toThrow(/entier de centimes/);
    expect(() => calculerBilans({ ...faits({ regles }), versements: [{ ...versement(100), dateReelle: '2027-02-30' }] }, options)).toThrow(ErreurMoteur);
    expect(() => calculerBilans(faits({ regles, statuts: [{ cle: 'edf@2027-01-12', montant: -1 }] }), options)).toThrow(/négatif/);
    expect(() => calculerBilans(faits({ regles, statuts: [{ cle: 'edf@2027-01-12' }, { cle: 'edf@2027-01-12' }] }), options)).toThrow(/même échéance/);
    expect(() => calculerBilans({ ...faits({ regles }), rentreesOccasionnelles: [{ id: 'r', dateReelle: '2027-01-12', montant: 0, libelle: 'x' }] }, options)).toThrow(/positif/);
    expect(() => calculerBilans(faits({ regles }), { ...options, budgetsReserves: 10.5 })).toThrow(/entier de centimes/);
  });
});
