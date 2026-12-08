import { describe, expect, it } from 'vitest';
import { calculerBilans, type FaitsMoteur, type OptionsCalcul } from '../../../src/engine/index';
import { avecRecus, E, faits, jeuCouple, jourChoisi, mensuelle, periodeDu, recu, regle, versementsCouple } from './aides';

// Scénarios de l'étape 0 (S-20 à S-29), nouveaux scénarios (S-200 à S-202) et cas particuliers CP-04 à CP-06.
// Tous les chiffres sont inventés (voir docs/scenarios-etape-2.md).

function couple(reglage: FaitsMoteur['reglagesPeriode'], debutSuivi: string, avecVersements = true, dernier = '2027-04-30'): {
  f: FaitsMoteur;
  options: OptionsCalcul;
} {
  const { regles, budgets } = jeuCouple();
  const base = faits({ regles, reglagesPeriode: reglage, debutSuivi });
  return {
    f: avecVersements ? avecRecus(base, versementsCouple()) : base,
    options: { jusquau: dernier, aujourdhui: '2027-04-02', budgetsReserves: budgets },
  };
}

describe('moteur — revenus : jeu « couple »', () => {
  it('sans aucun versement, le reste libre attendu est 600,00 € (3 400,00 − 2 800,00)', () => {
    const { f, options } = couple([{ type: 'mois-civil', dateEffet: '2020-01-01' }], '2027-01-01', false);
    const resultat = calculerBilans(f, options);
    for (const bilan of resultat.periodes.slice(0, 3)) {
      expect(bilan.revenus).toBe(E('3 400,00'));
      expect(bilan.resteLibre).toBe(E('600,00'));
      expect(bilan.estimes).toHaveLength(2); // les deux salaires sont « estimés »
    }
  });

  it('S-20 — mois civil : janvier 554,50 € ; février 722,40 € (reçu en mars) ; mars 600,00 €', () => {
    const { f, options } = couple([{ type: 'mois-civil', dateEffet: '2020-01-01' }], '2027-01-01');
    const resultat = calculerBilans(f, { ...options, jusquau: '2027-03-31' });
    const [janvier, fevrier, mars] = resultat.periodes;
    expect(janvier?.revenus).toBe(E('3 354,50'));
    expect(janvier?.resteLibre).toBe(E('554,50'));
    expect(fevrier?.revenus).toBe(E('3 522,40'));
    expect(fevrier?.resteLibre).toBe(E('722,40'));
    expect(mars?.revenus).toBe(E('3 400,00'));
    expect(mars?.resteLibre).toBe(E('600,00'));
    // Le salaire de Bob attendu fin février, reçu le 2 mars : « reçu en mars », il reste dans février.
    const bob = fevrier?.lignes.find((l) => l.regleId === 'bob');
    expect(bob?.recuHorsPeriode).toBe(true);
    expect(bob?.datesReelles).toEqual(['2027-03-02']);
    expect(bob?.dateNominale).toBe('2027-02-28');
  });

  it('S-21 — jour choisi 26 : 554,50 € ; 722,40 € ; 600,00 € (31 jours, puis 28 jours)', () => {
    const { f, options } = couple([jourChoisi(26)], '2027-01-26');
    const resultat = calculerBilans(f, { ...options, jusquau: '2027-04-10' });
    expect(resultat.periodes.map((p) => [p.periode.debut, p.periode.nombreDeJours, p.resteLibre])).toEqual([
      ['2027-01-26', 31, E('554,50')],
      ['2027-02-26', 28, E('722,40')],
      ['2027-03-26', 31, E('600,00')],
    ]);
  });

  it('S-22 — de paie à paie (revenu principal : Alice) : mêmes résultats, 31 jours puis 29 jours', () => {
    const { f, options } = couple([{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'alice' }], '2027-01-01');
    const resultat = calculerBilans(f, { ...options, jusquau: '2027-04-10', aujourdhui: '2027-04-02' });
    expect(resultat.periodes.map((p) => [p.periode.debut, p.periode.fin, p.periode.nombreDeJours, p.resteLibre])).toEqual([
      ['2027-01-26', '2027-02-26', 31, E('554,50')],
      ['2027-02-26', '2027-03-27', 29, E('722,40')],
      ['2027-03-27', '2027-04-25', 29, E('600,00')],
    ]);
    expect(resultat.periodes[2]?.periode.ouverte).toBe(true);
  });

  it('S-23 — Alice payée en avance (24 mars, jour choisi 26) : 722,40 € puis 600,00 €, jamais deux salaires dans la même période', () => {
    const { regles, budgets } = jeuCouple();
    const base = faits({ regles, reglagesPeriode: [jourChoisi(26)], debutSuivi: '2027-01-26' });
    const versements = versementsCouple().map((v) =>
      v.versement.echeanceCle === 'alice@2027-03-26' ? recu('alice', '2027-03-26', '2027-03-24', E('1 905,00')) : v,
    );
    const resultat = calculerBilans(avecRecus(base, versements), { jusquau: '2027-04-10', budgetsReserves: budgets });
    expect(periodeDu(resultat, '2027-02-26').resteLibre).toBe(E('722,40'));
    expect(periodeDu(resultat, '2027-03-26').resteLibre).toBe(E('600,00'));
    const salairesAlice = resultat.periodes.flatMap((p) => p.lignes.filter((l) => l.regleId === 'alice' && l.dateNominale === '2027-03-26'));
    expect(salairesAlice).toHaveLength(1);
    expect(salairesAlice[0]?.recuHorsPeriode).toBe(true);
  });

  it('S-24 — estimer puis confirmer : 600,00 € → 574,50 € (− 25,50 €), une seule ligne, l\'estimation reste dans l\'historique', () => {
    const { f: sans, options } = couple([{ type: 'mois-civil', dateEffet: '2020-01-01' }], '2027-01-01', false);
    const { regles, budgets } = jeuCouple();
    const avec = avecRecus(faits({ regles }), [recu('alice', '2027-01-26', '2027-01-26', E('1 874,50'))]);
    const avant = periodeDu(calculerBilans(sans, { ...options, jusquau: '2027-01-31' }), '2027-01-01');
    const apres = periodeDu(calculerBilans(avec, { jusquau: '2027-01-31', budgetsReserves: budgets }), '2027-01-01');
    expect(avant.resteLibre).toBe(E('600,00'));
    expect(apres.resteLibre).toBe(E('574,50'));
    const lignes = apres.lignes.filter((l) => l.regleId === 'alice');
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({ etat: 'recu-paye', montantPrevu: E('1 900,00'), precisionPrevue: 'approximatif', montantRecu: E('1 874,50') });
  });

  it('S-25 — acompte puis solde : 600,00 € après l\'acompte (600 reçus + 900 estimés), 580,00 € après le solde', () => {
    const { regles, budgets } = jeuCouple();
    const acompte = recu('bob', '2027-01-31', '2027-01-30', E('600,00'), { id: 'acompte', complete: false });
    const solde = recu('bob', '2027-01-31', '2027-02-03', E('880,00'), { id: 'solde', complete: true });
    const apresAcompte = periodeDu(calculerBilans(avecRecus(faits({ regles }), [acompte]), { jusquau: '2027-01-31', budgetsReserves: budgets }), '2027-01-01');
    expect(apresAcompte.resteLibre).toBe(E('600,00'));
    const ligne = apresAcompte.lignes.find((l) => l.regleId === 'bob');
    expect(ligne).toMatchObject({ etat: 'partiel', montantRecu: E('600,00'), montantCompte: E('1 500,00') });
    const apresSolde = periodeDu(
      calculerBilans(avecRecus(faits({ regles }), [acompte, { versement: solde.versement, statut: solde.statut }]), { jusquau: '2027-01-31', budgetsReserves: budgets }),
      '2027-01-01',
    );
    expect(apresSolde.resteLibre).toBe(E('580,00'));
    expect(apresSolde.lignes.filter((l) => l.regleId === 'bob')).toHaveLength(1);
    expect(apresSolde.lignes.find((l) => l.regleId === 'bob')).toMatchObject({ etat: 'recu-paye', montantCompte: E('1 480,00'), versementIds: ['acompte', 'solde'] });
  });

  it('S-26 — « par date réelle » : février − 789,90 € et mars 2 112,30 € (c\'est la raison de la règle « période d\'échéance »)', () => {
    const { regles, budgets } = jeuCouple();
    const base = faits({ regles });
    const statuts = [{ cle: 'bob@2027-02-28', rattachement: 'date-reelle' as const }];
    const resultat = calculerBilans(avecRecus(base, versementsCouple(), statuts), { jusquau: '2027-03-31', budgetsReserves: budgets });
    expect(periodeDu(resultat, '2027-02-01').revenus).toBe(E('2 010,10'));
    expect(periodeDu(resultat, '2027-02-01').resteLibre).toBe(E('-789,90'));
    expect(periodeDu(resultat, '2027-03-01').revenus).toBe(E('4 912,30'));
    expect(periodeDu(resultat, '2027-03-01').resteLibre).toBe(E('2 112,30'));
  });

  it('S-27 — la lecture par période et la lecture par dates réelles donnent le même total (10 276,90 €)', () => {
    const { regles } = jeuCouple();
    const parPeriode = calculerBilans(avecRecus(faits({ regles }), versementsCouple()), { jusquau: '2027-03-31' });
    const parDate = calculerBilans(avecRecus(faits({ regles }), versementsCouple(), [{ cle: 'bob@2027-02-28', rattachement: 'date-reelle' }]), { jusquau: '2027-03-31' });
    const total = (r: typeof parPeriode): number => r.periodes.reduce((somme, p) => somme + p.revenus, 0);
    expect(total(parPeriode)).toBe(E('10 276,90'));
    expect(total(parDate)).toBe(E('10 276,90'));
  });

  it('S-28 / S-29 — aide au logement : versée au propriétaire (loyer restant à charge) ou à vous (loyer complet + aide) : même reste libre', () => {
    const socle = [mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28), mensuelle('autres', 'charge', 'Autres charges', E('500,00'), 15)];
    const options: OptionsCalcul = { jusquau: '2027-01-31', budgetsReserves: E('300,00') };
    // S-28 : le loyer restant à charge (600,00 €) est saisi ; l'aide (200,00 €) est affichée à titre informatif, jamais comptée.
    const auProprietaire = periodeDu(
      calculerBilans(
        faits({
          regles: [...socle, mensuelle('loyer', 'charge', 'Loyer restant à charge', E('600,00'), 5), mensuelle('aide', 'revenu', 'Aide au logement', E('200,00'), 5, { informative: true })],
        }),
        options,
      ),
      '2027-01-01',
    );
    // S-29 : loyer complet (800,00 €) en charge, aide (200,00 €) en revenu.
    const aVous = periodeDu(
      calculerBilans(
        faits({ regles: [...socle, mensuelle('loyer', 'charge', 'Loyer complet', E('800,00'), 5), mensuelle('aide', 'revenu', 'Aide au logement', E('200,00'), 5)] }),
        options,
      ),
      '2027-01-01',
    );
    expect(auProprietaire.resteLibre).toBe(E('600,00'));
    expect(aVous.resteLibre).toBe(E('600,00'));
    expect(auProprietaire.revenus).toBe(E('2 000,00')); // l'aide n'est pas un revenu
    expect(auProprietaire.lignes.find((l) => l.regleId === 'aide')?.informative).toBe(true);
  });
});

describe('moteur — revenus : cas particuliers', () => {
  it('CP-04 — Bob reçoit son salaire de février le 24 février, avant l\'ouverture de la période du 26 : la période en cours ne change pas', () => {
    const { regles, budgets } = jeuCouple();
    const versements = versementsCouple().map((v) =>
      v.versement.echeanceCle === 'bob@2027-02-28' ? recu('bob', '2027-02-28', '2027-02-24', E('1 512,30')) : v,
    );
    const { f, options } = couple([{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'alice' }], '2027-01-01');
    void regles;
    void budgets;
    const resultat = calculerBilans(avecRecus({ ...f, versements: [], statuts: [] }, versements), { ...options, jusquau: '2027-04-10' });
    expect(periodeDu(resultat, '2027-01-26').resteLibre).toBe(E('554,50'));
    expect(periodeDu(resultat, '2027-02-26').resteLibre).toBe(E('722,40'));
    const bob = periodeDu(resultat, '2027-02-26').lignes.find((l) => l.regleId === 'bob');
    expect(bob?.recuHorsPeriode).toBe(true);
    // Aucun versement perdu ni compté deux fois : six versements, six lignes.
    const comptes = resultat.periodes.flatMap((p) => p.lignes.filter((l) => l.origine === 'echeance' && l.versementIds.length > 0));
    expect(comptes).toHaveLength(6);
  });

  it('CP-05 — revenu nul confirmé à 0,00 € : un zéro connu se calcule (600,00 € → − 1 300,00 €)', () => {
    const { regles, budgets } = jeuCouple();
    const resultat = calculerBilans(faits({ regles, statuts: [{ cle: 'alice@2027-03-26', nonVerse: true }] }), { jusquau: '2027-03-31', budgetsReserves: budgets });
    const mars = periodeDu(resultat, '2027-03-01');
    expect(mars.resteLibre).toBe(E('-1 300,00'));
    expect(mars.calculPartiel).toBe(false);
    expect(mars.lignes.find((l) => l.regleId === 'alice')).toMatchObject({ etat: 'non-verse', montantCompte: 0 });
  });

  it('CP-05 (contraste) — salaire d\'Alice INCONNU : calcul partiel, aucun montant, jamais compté pour zéro', () => {
    const { regles, budgets } = jeuCouple();
    const inconnu = regles.map((r) => (r.id === 'alice' ? { ...r, versions: r.versions.map((v) => ({ ...v, montant: null })) } : r));
    const mars = periodeDu(calculerBilans(faits({ regles: inconnu }), { jusquau: '2027-03-31', budgetsReserves: budgets }), '2027-03-01');
    expect(mars.resteLibre).toBeNull();
    expect(mars.calculPartiel).toBe(true);
    expect(mars.manques).toEqual([expect.objectContaining({ libelle: 'Salaire d\'Alice', motif: 'montant-inconnu' })]);
    // Le sous-total des seuls montants connus n'est PAS le reste libre : il n'est pas présenté comme tel.
    expect(mars.sousTotalConnu).toBe(E('1 500,00') - E('1 950,00') - E('150,00') - E('700,00'));
    expect(mars.equation).toBeNull();
  });

  it('CP-06 — deux revenus de date inconnue : rattachés au 1er du mois, marqués « jour approximatif », montants jamais devinés', () => {
    const { regles, budgets } = jeuCouple();
    const inconnues = regles.map((r) => (r.nature === 'revenu' ? { ...r, versions: r.versions.map((v) => ({ ...v, jourInconnu: true })) } : r));
    const mois = periodeDu(calculerBilans(faits({ regles: inconnues }), { jusquau: '2027-03-31', budgetsReserves: budgets }), '2027-03-01');
    expect(mois.resteLibre).toBe(E('600,00'));
    const salaires = mois.lignes.filter((l) => l.nature === 'revenu');
    expect(salaires.map((l) => [l.dateNominale, l.jourApproximatif])).toEqual([['2027-03-01', true], ['2027-03-01', true]]);
    // Période « jour choisi 26 » : mars et avril sont chacun dans LEUR période, 600,00 € chacune.
    const jour26 = calculerBilans(faits({ regles: inconnues, reglagesPeriode: [jourChoisi(26)], debutSuivi: '2027-01-26' }), { jusquau: '2027-04-30', budgetsReserves: budgets });
    expect(periodeDu(jour26, '2027-02-26').resteLibre).toBe(E('600,00')); // contient le 1er mars
    expect(periodeDu(jour26, '2027-03-26').resteLibre).toBe(E('600,00')); // contient le 1er avril
  });
});

describe('moteur — revenus non mensuels et occasionnels (S-200 à S-202)', () => {
  const poche = regle('poche', 'revenu', 'Argent de poche', E('10,00'), { type: 'personnalisee', chaque: 1, unite: 'semaines', ancrage: '2027-02-01' }, { debut: '2027-02-01' });
  const loisirs = E('30,00');

  it('S-200 — 10,00 € chaque lundi : 4 versements en février (40,00 €, reste libre 10,00 €), 5 en mars (50,00 €, 20,00 €)', () => {
    const resultat = calculerBilans(faits({ regles: [poche], debutSuivi: '2027-02-01' }), { jusquau: '2027-04-30', budgetsReserves: loisirs });
    const [fevrier, mars, avril] = resultat.periodes;
    expect([fevrier?.revenus, fevrier?.resteLibre]).toEqual([E('40,00'), E('10,00')]);
    expect([mars?.revenus, mars?.resteLibre]).toEqual([E('50,00'), E('20,00')]);
    expect([avril?.revenus, avril?.resteLibre]).toEqual([E('40,00'), E('10,00')]);
    expect(fevrier?.echeancesParRegle).toEqual([{ regleId: 'poche', libelle: 'Argent de poche', nombre: 4 }]);
    expect(mars?.echeancesParRegle[0]?.nombre).toBe(5);
  });

  it('S-200 (c) — période « jour choisi 15 » : 4 versements (40,00 €) puis 5 (50,00 €) ; aucune période hebdomadaire n\'existe', () => {
    const resultat = calculerBilans(faits({ regles: [poche], reglagesPeriode: [jourChoisi(15)], debutSuivi: '2027-02-15' }), { jusquau: '2027-04-14', budgetsReserves: loisirs });
    expect(resultat.periodes.map((p) => [p.periode.debut, p.echeancesParRegle[0]?.nombre, p.revenus, p.resteLibre])).toEqual([
      ['2027-02-15', 4, E('40,00'), E('10,00')],
      ['2027-03-15', 5, E('50,00'), E('20,00')],
    ]);
  });

  it('S-200 (d) — un lundi non versé reste « attendu » et compte ; déclaré « non versé », il devient un zéro connu (février : 0,00 €)', () => {
    const attendu = periodeDu(calculerBilans(faits({ regles: [poche], debutSuivi: '2027-02-01' }), { jusquau: '2027-02-28', budgetsReserves: loisirs }), '2027-02-01');
    expect(attendu.resteLibre).toBe(E('10,00'));
    const nonVerse = periodeDu(
      calculerBilans(faits({ regles: [poche], debutSuivi: '2027-02-01', statuts: [{ cle: 'poche@2027-02-15', nonVerse: true }] }), { jusquau: '2027-02-28', budgetsReserves: loisirs }),
      '2027-02-01',
    );
    expect(nonVerse.resteLibre).toBe(E('0,00'));
    expect(nonVerse.calculPartiel).toBe(false);
  });

  it('S-200 (e) — versement reçu le mardi au lieu du lundi : aucun changement (la date nominale décide)', () => {
    const mardi = avecRecus(faits({ regles: [poche], debutSuivi: '2027-02-01' }), [recu('poche', '2027-03-01', '2027-03-02', E('10,00'))]);
    const resultat = calculerBilans(mardi, { jusquau: '2027-03-31', budgetsReserves: loisirs });
    expect(periodeDu(resultat, '2027-03-01').resteLibre).toBe(E('20,00'));
    expect(periodeDu(resultat, '2027-02-01').resteLibre).toBe(E('10,00'));
  });

  it('S-201 — un cadeau de 50,00 € le 14 mars compte une fois, à sa date réelle ; il n\'est jamais recopié en avril', () => {
    const base = faits({
      regles: [poche],
      debutSuivi: '2027-02-01',
      rentreesOccasionnelles: [{ id: 'cadeau', dateReelle: '2027-03-14', montant: E('50,00'), libelle: 'Cadeau' }],
    });
    const resultat = calculerBilans(base, { jusquau: '2027-04-30', budgetsReserves: loisirs });
    expect(periodeDu(resultat, '2027-03-01').revenus).toBe(E('100,00'));
    expect(periodeDu(resultat, '2027-03-01').resteLibre).toBe(E('70,00'));
    expect(periodeDu(resultat, '2027-04-01').revenus).toBe(E('40,00'));
    expect(periodeDu(resultat, '2027-04-01').resteLibre).toBe(E('10,00'));
    // Variante (a) : reçu le 1er avril, il compte en avril.
    const avril = faits({ regles: [poche], debutSuivi: '2027-02-01', rentreesOccasionnelles: [{ id: 'cadeau', dateReelle: '2027-04-01', montant: E('50,00'), libelle: 'Cadeau' }] });
    const r2 = calculerBilans(avril, { jusquau: '2027-04-30', budgetsReserves: loisirs });
    expect(periodeDu(r2, '2027-03-01').resteLibre).toBe(E('20,00'));
    expect(periodeDu(r2, '2027-04-01').revenus).toBe(E('90,00'));
  });

  describe('S-202 — étudiant : bourse de septembre à juin, petit emploi d\'été estimé', () => {
    const bourse = mensuelle('bourse', 'revenu', 'Bourse', E('400,00'), 5, { moisConcernes: [9, 10, 11, 12, 1, 2, 3, 4, 5, 6] });
    const emploi = regle('emploi', 'revenu', 'Petit emploi d\'été', E('300,00'), { type: 'irreguliere', dates: [{ date: '2027-08-25' }] }, { precision: 'approximatif' });
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('350,00'), 1);
    const options = { jusquau: '2027-09-30', budgetsReserves: E('150,00') };

    it('août : bourse = zéro connu, emploi estimé 300,00 €, loyer 350,00 €, budgets 150,00 € → − 200,00 € (estimé)', () => {
      const aout = periodeDu(calculerBilans(faits({ regles: [bourse, emploi, loyer], debutSuivi: '2027-08-01' }), options), '2027-08-01');
      expect(aout.resteLibre).toBe(E('-200,00'));
      expect(aout.revenus).toBe(E('300,00'));
      expect(aout.zerosConnus).toEqual([expect.objectContaining({ regleId: 'bourse', motif: 'mois-non-concerne' })]);
      expect(aout.estimes).toEqual(['emploi@2027-08-25']);
      expect(aout.calculPartiel).toBe(false);
    });

    it('(b) bourse déclarée par erreur « tous les mois, montant inconnu » : calcul partiel, jamais un zéro', () => {
      const inconnue = mensuelle('bourse', 'revenu', 'Bourse', 0, 5, { montantInconnu: true });
      const aout = periodeDu(calculerBilans(faits({ regles: [inconnue, emploi, loyer], debutSuivi: '2027-08-01' }), options), '2027-08-01');
      expect(aout.resteLibre).toBeNull();
      expect(aout.manques).toEqual([expect.objectContaining({ libelle: 'Bourse', motif: 'montant-inconnu' })]);
      expect(aout.zerosConnus).toEqual([]);
    });

    it('(c) l\'emploi est payé 280,00 € le 29 août : − 220,00 € (le réel remplace l\'estimation sur la même ligne)', () => {
      const f = avecRecus(faits({ regles: [bourse, emploi, loyer], debutSuivi: '2027-08-01' }), [recu('emploi', '2027-08-25', '2027-08-29', E('280,00'))]);
      const aout = periodeDu(calculerBilans(f, options), '2027-08-01');
      expect(aout.resteLibre).toBe(E('-220,00'));
      expect(aout.estimes).toEqual([]);
      expect(aout.lignes.filter((l) => l.regleId === 'emploi')).toHaveLength(1);
    });

    it('(d) septembre : bourse 400,00 − loyer 350,00 − budgets 150,00 = − 100,00 € (propre, sans report)', () => {
      const septembre = periodeDu(calculerBilans(faits({ regles: [bourse, emploi, loyer], debutSuivi: '2027-08-01' }), options), '2027-09-01');
      expect(septembre.resteLibre).toBe(E('-100,00'));
      expect(septembre.zerosConnus).toEqual([]);
    });
  });

  it('un revenu attendu non reçu reste « attendu depuis le … » (jamais supprimé ni mis à zéro en silence)', () => {
    const { regles, budgets } = jeuCouple();
    const resultat = calculerBilans(faits({ regles }), { jusquau: '2027-03-31', aujourdhui: '2027-03-20', budgetsReserves: budgets });
    const retard = periodeDu(resultat, '2027-03-01').avertissements.filter((a) => a.code === 'A4');
    // Le 26 et le 31 mars ne sont pas encore passés : seul le loyer du 5 mars (une charge) est attendu en retard.
    expect(retard.map((a) => a.donnees.ligneId)).toEqual(['loyer@2027-03-05']);
    const plusTard = calculerBilans(faits({ regles }), { jusquau: '2027-03-31', aujourdhui: '2027-04-05', budgetsReserves: budgets });
    const mars = periodeDu(plusTard, '2027-03-01');
    expect(mars.avertissements.filter((a) => a.code === 'A4').map((a) => a.message)).toContain("« Salaire d'Alice » est attendu depuis le 26 mars 2027.");
    expect(mars.revenus).toBe(E('3 400,00')); // il compte toujours
  });
});
