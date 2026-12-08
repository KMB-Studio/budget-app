import { describe, expect, it } from 'vitest';
import { appliquerRapprochements, calculerBilans } from '../../../src/engine/index';
import { verifierInvariants } from './invariants';
import { avecRecus, E, faits, jeuCommun, jourChoisi, mensuelle, periodeDu, recu, regle, restesLibres } from './aides';

// Scénarios de l'étape 0 (S-30 à S-33), S-210 (échéances mensuelles et périodes personnalisées),
// cas particuliers CP-01, CP-03, CP-16 et CP-18. Tous les chiffres sont inventés.

describe('moteur — jeu de départ commun (cahier §9)', () => {
  it('revenus 3 500,00 ; charges 2 067,68 ; budgets 910,00 ; épargne 200,00 : reste libre 322,32 € chaque mois', () => {
    const { regles, budgets } = jeuCommun();
    const resultat = calculerBilans(faits({ regles }), { jusquau: '2027-12-31', budgetsReserves: budgets });
    expect(resultat.periodes).toHaveLength(12);
    for (const bilan of resultat.periodes) {
      expect(bilan.revenus).toBe(E('3 500,00'));
      expect(bilan.charges).toBe(E('2 067,68'));
      expect(bilan.epargnePrevue).toBe(E('200,00'));
      expect(bilan.resteLibre).toBe(E('322,32'));
      expect(bilan.equation).toEqual({ gauche: E('3 500,00'), droite: E('3 500,00'), juste: true });
    }
  });
});

describe('moteur — charges et crédits (R3)', () => {
  it('S-30 — fin d\'un crédit de 250,00 € : charges 1 817,68 € et reste libre 572,32 € dès février, sans aucune décision ; 3 000,00 € sur 12 mois', () => {
    const { regles, budgets } = jeuCommun();
    const termine = regles.map((r) => (r.id === 'credit-voiture' ? { ...r, derniereEcheance: '2027-01-05' } : r));
    const resultat = calculerBilans(faits({ regles: termine }), { jusquau: '2028-01-31', budgetsReserves: budgets });
    expect(periodeDu(resultat, '2027-01-01').resteLibre).toBe(E('322,32'));
    const fevrier = periodeDu(resultat, '2027-02-01');
    expect(fevrier.charges).toBe(E('1 817,68'));
    expect(fevrier.resteLibre).toBe(E('572,32'));
    // 12 mois (février 2027 à janvier 2028) : 12 × 250,00 € libérés.
    const continue_ = calculerBilans(faits({ regles }), { jusquau: '2028-01-31', budgetsReserves: budgets });
    const gain = resultat.periodes.slice(1).reduce((somme, p, i) => somme + (p.resteLibre ?? 0) - (continue_.periodes[i + 1]?.resteLibre ?? 0), 0);
    expect(gain).toBe(E('3 000,00'));
  });

  it('S-30 (crédit sans date de fin connue) : la charge continue jusqu\'à ce que l\'utilisateur la termine', () => {
    const { regles, budgets } = jeuCommun();
    const resultat = calculerBilans(faits({ regles }), { jusquau: '2030-12-31', budgetsReserves: budgets });
    expect(resultat.periodes.every((p) => p.resteLibre === E('322,32'))).toBe(true);
  });

  it('S-31 — l\'utilisateur décide de mettre ces 250,00 € de côté : épargne prévue 450,00 €, reste libre 322,32 € (rien de forcé)', () => {
    const { regles, budgets } = jeuCommun();
    const termine = regles.map((r) => (r.id === 'credit-voiture' ? { ...r, derniereEcheance: '2027-01-05' } : r));
    const avecEpargne = [...termine, mensuelle('epargne-credit', 'epargne', 'Épargne (ancien crédit)', E('250,00'), 28, { debut: '2027-02-01' })];
    const fevrier = periodeDu(calculerBilans(faits({ regles: avecEpargne }), { jusquau: '2027-02-28', budgetsReserves: budgets }), '2027-02-01');
    expect(fevrier.epargnePrevue).toBe(E('450,00'));
    expect(fevrier.resteLibre).toBe(E('322,32'));
  });

  it('S-32 — charge trimestrielle de 120,00 € due en mars : mars 202,32 € ; avril 322,32 €', () => {
    const { regles, budgets } = jeuCommun();
    const trimestrielle = regle('assurance-trimestre', 'charge', 'Assurance trimestrielle', E('120,00'), { type: 'trimestrielle', ancrage: '2027-03-15' });
    const resultat = calculerBilans(faits({ regles: [...regles, trimestrielle] }), { jusquau: '2027-12-31', budgetsReserves: budgets });
    expect(restesLibres(resultat)).toEqual([
      E('322,32'), E('322,32'), E('202,32'), E('322,32'), E('322,32'), E('202,32'), E('322,32'), E('322,32'), E('202,32'), E('322,32'), E('322,32'), E('202,32'),
    ]);
  });

  it('S-33 — charge annuelle sans provision, 600,00 € en décembre : décembre − 277,68 € (« bosse »), les autres mois 322,32 €', () => {
    const { regles, budgets } = jeuCommun();
    const taxe = regle('taxe', 'charge', 'Taxe annuelle', E('600,00'), { type: 'annuelle', ancrage: '2026-12-10' });
    const resultat = calculerBilans(faits({ regles: [...regles, taxe] }), { jusquau: '2027-12-31', budgetsReserves: budgets });
    expect(periodeDu(resultat, '2027-12-01').resteLibre).toBe(E('-277,68'));
    expect(resultat.periodes.slice(0, 11).every((p) => p.resteLibre === E('322,32'))).toBe(true);
  });

  it('une charge de montant inconnu n\'est jamais comptée zéro : calcul partiel, et le manque est nommé', () => {
    const { regles, budgets } = jeuCommun();
    const inconnue = regles.map((r) => (r.id === 'edf' ? { ...r, versions: r.versions.map((v) => ({ ...v, montant: null })) } : r));
    const janvier = periodeDu(calculerBilans(faits({ regles: inconnue }), { jusquau: '2027-01-31', budgetsReserves: budgets }), '2027-01-01');
    expect(janvier.resteLibre).toBeNull();
    expect(janvier.manques).toEqual([{ ligneId: 'edf@2027-01-12', libelle: 'EDF', nature: 'charge', motif: 'montant-inconnu' }]);
    expect(janvier.sousTotalConnu).toBe(E('412,32')); // calcul avec les seuls montants connus : jamais présenté comme le reste libre
  });

  it('une charge estimée est comptée et marquée « estimé » (S-101) ; payée, le réel remplace l\'estimation sur la même ligne (S-102)', () => {
    const { regles, budgets } = jeuCommun();
    const estimee = regles.map((r) => (r.id === 'edf' ? { ...r, versions: r.versions.map((v) => ({ ...v, precision: 'approximatif' as const })) } : r));
    const estime = periodeDu(calculerBilans(faits({ regles: estimee }), { jusquau: '2027-01-31', budgetsReserves: budgets }), '2027-01-01');
    expect(estime.resteLibre).toBe(E('322,32'));
    expect(estime.estimes).toEqual(['edf@2027-01-12']);
    const paye = periodeDu(
      calculerBilans(avecRecus(faits({ regles: estimee }), [recu('edf', '2027-01-12', '2027-01-13', E('94,10'))]), { jusquau: '2027-01-31', budgetsReserves: budgets }),
      '2027-01-01',
    );
    expect(paye.resteLibre).toBe(E('318,22'));
    expect(paye.estimes).toEqual([]);
    expect(paye.lignes.filter((l) => l.regleId === 'edf')).toHaveLength(1);
  });

  it('charge payée en plusieurs fois : la ligne compte le plus grand du prévu et du payé, puis le payé quand c\'est complet (R3.3)', () => {
    const { regles, budgets } = jeuCommun();
    const options = { jusquau: '2027-01-31', budgetsReserves: budgets };
    const acompte = recu('loyer', '2027-01-05', '2027-01-05', E('400,00'), { id: 'a', complete: false });
    const partiel = periodeDu(calculerBilans(avecRecus(faits({ regles }), [acompte]), options), '2027-01-01');
    expect(partiel.resteLibre).toBe(E('322,32')); // 1 100,00 prévus > 400,00 payés
    const depasse = recu('loyer', '2027-01-05', '2027-01-06', E('1 150,00'), { id: 'b', complete: false });
    const plusGrand = periodeDu(calculerBilans(avecRecus(faits({ regles }), [acompte, depasse]), options), '2027-01-01');
    expect(plusGrand.lignes.find((l) => l.regleId === 'loyer')?.montantCompte).toBe(E('1 550,00')); // la somme payée dépasse le prévu
    const complet = recu('loyer', '2027-01-05', '2027-01-06', E('600,00'), { id: 'c', complete: true });
    const fini = periodeDu(calculerBilans(avecRecus(faits({ regles }), [acompte, complet]), options), '2027-01-01');
    expect(fini.lignes.find((l) => l.regleId === 'loyer')).toMatchObject({ etat: 'recu-paye', montantCompte: E('1 000,00') });
    expect(fini.resteLibre).toBe(E('422,32'));
  });

  it('CP-16 — un paiement sans échéance prévue devient une ligne « non prévu », comptée UNE fois (318,22 €) une fois confirmé distinct', () => {
    const { regles, budgets } = jeuCommun();
    const edfTerminee = regles.map((r) => (r.id === 'edf' ? { ...r, derniereEcheance: '2027-02-12' } : r));
    const nonPrevu = {
      ...faits({ regles: edfTerminee }),
      versements: [{ id: 'derniere-facture', echeanceCle: null, dateReelle: '2027-03-12', montant: E('94,10'), nature: 'charge' as const, libelle: 'EDF (dernière facture)' }],
    };
    // Depuis le 8 décembre 2026 (K13) : l'échéance EDF du 12 février est restée sans versement, à 28 jours et à 4,10 € de ce
    // paiement. Le moteur ne peut pas savoir si c'est « la facture de février payée en retard » : il le demande, sans reste libre trompeur.
    const doute = calculerBilans(nonPrevu, { jusquau: '2027-03-31', budgetsReserves: budgets });
    expect(verifierInvariants(nonPrevu, doute)).toEqual([]);
    expect(periodeDu(doute, '2027-03-01').resteLibre).toBeNull();
    expect(periodeDu(doute, '2027-03-01').incoherences.map((i) => i.code)).toEqual(['K13']);
    expect(periodeDu(doute, '2027-02-01').incoherences.map((i) => i.code)).toEqual(['K13']);
    expect(doute.rapprochements).toHaveLength(1);
    const proposition = doute.rapprochements[0]!;
    expect(proposition).toMatchObject({ type: 'versement', motif: 'saisie-sans-rattachement', reference: 'derniere-facture', suggestion: null });
    // Aucune devinette : plusieurs échéances de charges ont un montant voisin (EDF, mutuelle, assurance auto), donc aucune suggestion.
    expect(proposition.candidats.map((c) => c.cle)).toEqual([
      'mutuelle@2027-03-10',
      'assurance-auto@2027-03-15',
      'assurance-auto@2027-02-15',
      'edf@2027-02-12',
      'mutuelle@2027-04-10',
    ]);
    expect(proposition.candidats.find((c) => c.cle === 'edf@2027-02-12')?.ecartEnJours).toBe(28);

    // L'utilisateur confirme que c'est bien une dernière facture distincte : la ligne « non prévu » est comptée une seule fois.
    const confirme = appliquerRapprochements(nonPrevu, [{ type: 'versement', reference: 'derniere-facture', cle: null }]);
    const mars = periodeDu(calculerBilans(confirme, { jusquau: '2027-03-31', budgetsReserves: budgets }), '2027-03-01');
    expect(mars.resteLibre).toBe(E('318,22'));
    const ligne = mars.lignes.find((l) => l.origine === 'non-prevue');
    expect(ligne).toMatchObject({ libelle: 'EDF (dernière facture)', etat: 'recu-paye', montantCompte: E('94,10'), nature: 'charge' });
    // Sans ce paiement, le reste libre serait 412,32 € (le jeu sans EDF).
    const sansPaiement = periodeDu(calculerBilans(faits({ regles: edfTerminee }), { jusquau: '2027-03-31', budgetsReserves: budgets }), '2027-03-01');
    expect(sansPaiement.resteLibre).toBe(E('412,32'));
    // Rattaché à l'échéance voisine « EDF 90,00 € » : une seule ligne « payée 94,10 € », même résultat (318,22 €).
    const rattache = periodeDu(
      calculerBilans(avecRecus(faits({ regles }), [recu('edf', '2027-03-12', '2027-03-12', E('94,10'))]), { jusquau: '2027-03-31', budgetsReserves: budgets }),
      '2027-03-01',
    );
    expect(rattache.resteLibre).toBe(E('318,22'));
    expect(rattache.lignes.filter((l) => l.regleId === 'edf')).toHaveLength(1);
    expect(rattache.lignes.some((l) => l.origine === 'non-prevue')).toBe(false);
  });

  it('un versement rattaché à une échéance qui n\'existe pas est compté « non prévu » et signalé : jamais perdu', () => {
    const { regles, budgets } = jeuCommun();
    const f = {
      ...faits({ regles }),
      versements: [{ id: 'v', echeanceCle: 'edf@2027-03-13', dateReelle: '2027-03-13', montant: E('94,10') }],
    };
    const resultat = calculerBilans(f, { jusquau: '2027-03-31', budgetsReserves: budgets });
    const mars = periodeDu(resultat, '2027-03-01');
    expect(mars.lignes.filter((l) => l.versementIds.includes('v'))).toHaveLength(1);
    expect(mars.lignes.find((l) => l.versementIds.includes('v'))).toMatchObject({ origine: 'non-prevue', nature: 'charge', regleId: 'edf' });
    expect(resultat.anomalies.map((a) => a.code)).toContain('echeance-introuvable');
    // Un versement sans échéance ni nature est refusé : le moteur ne devine pas.
    expect(() => calculerBilans({ ...faits({ regles }), versements: [{ id: 'x', echeanceCle: null, dateReelle: '2027-03-13', montant: 100 }] }, { jusquau: '2027-03-31' })).toThrow(/nature/);
  });

  it('un versement hors de toute période est conservé à part, jamais perdu', () => {
    const { regles } = jeuCommun();
    const f = {
      ...faits({ regles }),
      versements: [{ id: 'ancien', echeanceCle: null, dateReelle: '2026-05-01', montant: E('10,00'), nature: 'charge' as const }],
      rentreesOccasionnelles: [{ id: 'r', dateReelle: '2030-05-01', montant: E('20,00'), libelle: 'Vente' }],
    };
    const resultat = calculerBilans(f, { jusquau: '2027-03-31' });
    expect(resultat.versementsHorsPeriodes.map((v) => v.id)).toEqual(['ancien']);
    expect(resultat.rentreesHorsPeriodes.map((r) => r.id)).toEqual(['r']);
  });

  it('CP-18 — factures de toute périodicité (bimestrielle, semestrielle, irrégulière) : 11 échéances, 1 195,00 € sur l\'année 2027', () => {
    const eau = regle('eau', 'charge', 'Eau', E('60,00'), { type: 'bimestrielle', ancrage: '2027-01-10' });
    const taxe = regle('taxe', 'charge', 'Taxe', E('300,00'), { type: 'semestrielle', ancrage: '2027-03-01' });
    const visite = regle('visite', 'charge', 'Visite d\'entretien', E('80,00'), {
      type: 'irreguliere',
      dates: [{ date: '2027-02-12' }, { date: '2027-06-03', montant: E('45,00') }, { date: '2027-11-20', montant: E('110,00') }],
    });
    const resultat = calculerBilans(faits({ regles: [eau, taxe, visite] }), { jusquau: '2027-12-31' });
    expect(resultat.periodes.map((p) => p.charges)).toEqual([
      E('60,00'), E('80,00'), E('360,00'), 0, E('60,00'), E('45,00'), E('60,00'), 0, E('360,00'), 0, E('170,00'), 0,
    ]);
    expect(resultat.periodes.reduce((total, p) => total + p.charges, 0)).toBe(E('1 195,00'));
    expect(resultat.periodes.flatMap((p) => p.lignes)).toHaveLength(11);
    // Un mois sans échéance est un zéro connu, pas un inconnu : aucun manque, aucun calcul partiel.
    const avril = periodeDu(resultat, '2027-04-01');
    expect(avril.charges).toBe(0);
    expect(avril.calculPartiel).toBe(false);
    expect(avril.resteLibre).toBe(0);
  });
});

describe('moteur — périodes personnalisées et échéances (R2, S-210, CP-01, CP-03)', () => {
  const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 31);
  const loyer = mensuelle('loyer', 'charge', 'Loyer', E('650,00'), 30);
  const base = { regles: [salaire, loyer], reglagesPeriode: [jourChoisi(31)], debutSuivi: '2027-01-31' };
  const options = { jusquau: '2027-05-30', budgetsReserves: E('400,00') };

  it('S-210 — jour choisi 31, loyer le 30 : 1 600,00 € puis 300,00 € (zéro puis deux loyers), moyenne 950,00 €', () => {
    const resultat = calculerBilans(faits(base), options);
    expect(resultat.periodes.map((p) => [p.periode.debut, p.periode.fin, p.echeancesParRegle.find((e) => e.regleId === 'loyer')?.nombre, p.resteLibre])).toEqual([
      ['2027-01-31', '2027-02-28', 0, E('1 600,00')],
      ['2027-02-28', '2027-03-31', 2, E('300,00')],
      ['2027-03-31', '2027-04-30', 0, E('1 600,00')],
      ['2027-04-30', '2027-05-31', 2, E('300,00')],
    ]);
    const [a, b] = resultat.periodes;
    expect(((a?.resteLibre ?? 0) + (b?.resteLibre ?? 0)) / 2).toBe(E('950,00'));
  });

  it('S-210 — l\'avertissement A6 dit « aucune » et « la suivante en contiendra deux » (et l\'inverse)', () => {
    const resultat = calculerBilans(faits(base), options);
    const premiere = periodeDu(resultat, '2027-01-31').avertissements.filter((a) => a.code === 'A6');
    expect(premiere).toHaveLength(1);
    expect(premiere[0]?.message).toBe('Cette période contient aucune échéance de « Loyer ». La période suivante en contiendra deux échéances.');
    const deuxieme = periodeDu(resultat, '2027-02-28').avertissements.filter((a) => a.code === 'A6');
    expect(deuxieme[0]?.message).toBe('Cette période contient deux échéances de « Loyer ». La période suivante en contiendra aucune échéance.');
    // Le salaire (le 31) a toujours une seule échéance : aucun avertissement pour lui.
    expect(resultat.periodes.flatMap((p) => p.avertissements).filter((a) => a.donnees.regleId === 'salaire')).toHaveLength(0);
  });

  it('S-210 (a) — mois civil : exactement une échéance de chaque règle par période, 950,00 € chaque mois, aucun avertissement A6', () => {
    const resultat = calculerBilans(faits({ ...base, reglagesPeriode: [{ type: 'mois-civil', dateEffet: '2020-01-01' }], debutSuivi: '2027-01-01' }), { ...options, jusquau: '2027-04-30' });
    expect(restesLibres(resultat)).toEqual([E('950,00'), E('950,00'), E('950,00'), E('950,00')]);
    expect(resultat.periodes.flatMap((p) => p.avertissements)).toEqual([]);
  });

  it('S-210 (b) — tu rattaches le loyer du 28 février à la période précédente : 950,00 € et 950,00 €, le loyer reste compté une seule fois', () => {
    const resultat = calculerBilans(faits({ ...base, statuts: [{ cle: 'loyer@2027-02-28', rattachement: 'periode-precedente' }] }), options);
    const [a, b] = resultat.periodes;
    expect([a?.resteLibre, b?.resteLibre]).toEqual([E('950,00'), E('950,00')]);
    const loyers = resultat.periodes.flatMap((p) => p.lignes.filter((l) => l.regleId === 'loyer'));
    expect(new Set(loyers.map((l) => l.id)).size).toBe(loyers.length);
    expect(loyers.filter((l) => l.dateNominale === '2027-02-28')).toHaveLength(1);
    // Ce choix est visible : la ligne dit qu'elle a été rattachée à la main, et l'avertissement A6 disparaît pour ces deux périodes.
    expect(a?.lignes.find((l) => l.dateNominale === '2027-02-28')?.rattachement).toBe('periode-precedente');
    expect(a?.avertissements.filter((w) => w.code === 'A6')).toHaveLength(0);
  });

  it('un rattachement impossible (aucune période voisine) est signalé et la date nominale est conservée', () => {
    const resultat = calculerBilans(faits({ ...base, statuts: [{ cle: 'loyer@2027-02-28', rattachement: 'periode-suivante' }, { cle: 'salaire@2027-01-31', rattachement: 'periode-precedente' }] }), { ...options, jusquau: '2027-02-27' });
    expect(resultat.anomalies.map((a) => a.code)).toContain('rattachement-impossible');
  });

  it('S-210 (c) — jour choisi 26, loyer le 5 : toujours une échéance par période (S-21)', () => {
    const f = faits({ regles: [mensuelle('s', 'revenu', 'Salaire', E('2 000,00'), 26), mensuelle('l', 'charge', 'Loyer', E('650,00'), 5)], reglagesPeriode: [jourChoisi(26)], debutSuivi: '2027-01-26' });
    const resultat = calculerBilans(f, { jusquau: '2030-12-31' });
    for (const bilan of resultat.periodes) {
      expect(bilan.echeancesParRegle.map((e) => e.nombre)).toEqual([1, 1]);
    }
  });

  describe('paie à paie, revenu en retard : une charge réelle n\'est jamais oubliée, la période longue est signalée', () => {
    function paieEnRetard(suivante: string) {
      const alice = mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26);
      const loyerCharges = mensuelle('loyer', 'charge', 'Loyer et charges', E('1 100,00'), 5);
      return calculerBilans(
        avecRecus(
          faits({
            regles: [alice, loyerCharges],
            reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'alice' }],
            debutSuivi: '2027-01-26',
          }),
          [recu('alice', '2027-01-26', '2027-01-26', E('1 900,00')), recu('alice', '2027-02-26', suivante, E('1 900,00'))],
        ),
        { jusquau: '2027-06-15', budgetsReserves: E('500,00'), aujourdhui: '2027-06-30' },
      );
    }

    it('CP-01 — 47 jours : deux loyers (5 février et 5 mars), 1 900 − 2 200 − 500 = − 800,00 € ; sur un mois : 300,00 €', () => {
      const periode = periodeDu(paieEnRetard('2027-03-14'), '2027-01-26');
      expect(periode.periode.nombreDeJours).toBe(47);
      expect(periode.echeancesParRegle.find((e) => e.regleId === 'loyer')?.nombre).toBe(2);
      expect(periode.resteLibre).toBe(E('-800,00'));
      expect(periode.avertissements.find((a) => a.code === 'A3')?.message).toBe(
        'Période inhabituellement longue (47 jours). Deux échéances de « Loyer et charges » y figurent.',
      );
      // Sur une période d'un mois (le suivant reçu à l'heure), le même foyer aurait 300,00 €.
      expect(periodeDu(paieEnRetard('2027-02-26'), '2027-01-26').resteLibre).toBe(E('300,00'));
    });

    it('T1 — 84 jours : TROIS loyers, − 1 900,00 € ; 120 jours : QUATRE loyers, − 3 000,00 € : aucun plafond à deux', () => {
      const trois = periodeDu(paieEnRetard('2027-04-20'), '2027-01-26');
      expect(trois.periode.nombreDeJours).toBe(84);
      expect(trois.echeancesParRegle.find((e) => e.regleId === 'loyer')?.nombre).toBe(3);
      expect(trois.resteLibre).toBe(E('-1 900,00'));
      expect(trois.avertissements.find((a) => a.code === 'A3')?.message).toContain('Trois échéances de « Loyer et charges » y figurent');
      const quatre = periodeDu(paieEnRetard('2027-05-26'), '2027-01-26');
      expect(quatre.periode.nombreDeJours).toBe(120);
      expect(quatre.echeancesParRegle.find((e) => e.regleId === 'loyer')?.nombre).toBe(4);
      expect(quatre.resteLibre).toBe(E('-3 000,00'));
    });
  });

  it('CP-03 — changement de type (jour choisi 26 → mois civil le 1er avril) : 300,00 €, 2 200,00 € (34 jours, signalée), 300,00 €, rien perdu ni doublé', () => {
    const salaire26 = mensuelle('s', 'revenu', 'Salaire', E('1 900,00'), 26);
    const loyer5 = mensuelle('l', 'charge', 'Loyer', E('1 100,00'), 5);
    const f = faits({
      regles: [salaire26, loyer5],
      debutSuivi: '2027-01-26',
      reglagesPeriode: [jourChoisi(26), { type: 'mois-civil', dateEffet: '2027-04-01', dateDecision: '2027-03-15' }],
    });
    const resultat = calculerBilans(f, { jusquau: '2027-04-30', budgetsReserves: E('500,00') });
    expect(resultat.periodes.map((p) => [p.periode.debut, p.periode.fin, p.periode.nombreDeJours, p.resteLibre])).toEqual([
      ['2027-01-26', '2027-02-26', 31, E('300,00')],
      ['2027-02-26', '2027-04-01', 34, E('2 200,00')],
      ['2027-04-01', '2027-05-01', 30, E('300,00')],
    ]);
    const ligneSalaires = resultat.periodes.flatMap((p) => p.lignes.filter((l) => l.regleId === 's'));
    expect(ligneSalaires.map((l) => l.dateNominale)).toEqual(['2027-01-26', '2027-02-26', '2027-03-26', '2027-04-26']);
    const ligneLoyers = resultat.periodes.flatMap((p) => p.lignes.filter((l) => l.regleId === 'l'));
    expect(ligneLoyers.map((l) => l.dateNominale)).toEqual(['2027-02-05', '2027-03-05', '2027-04-05']);
    expect(resultat.periodes[1]?.avertissements.find((a) => a.code === 'A3')?.message).toContain('34 jours');
    expect(resultat.periodes[1]?.periode.bornesModifiees).toBe('prolongee');
  });

  it('période inhabituellement courte (moins de 15 jours) : avertissement A3', () => {
    const f = faits({
      regles: [mensuelle('s', 'revenu', 'Salaire', E('1 900,00'), 26)],
      debutSuivi: '2027-01-26',
      reglagesPeriode: [jourChoisi(26), { type: 'mois-civil', dateEffet: '2027-03-10' }],
    });
    const resultat = calculerBilans(f, { jusquau: '2027-03-31' });
    expect(periodeDu(resultat, '2027-02-26').avertissements.map((a) => a.message)).toEqual(['Période inhabituellement courte (12 jours). Elle a été raccourcie par un changement de type de période.']);
  });
});
