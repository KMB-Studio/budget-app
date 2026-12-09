import { describe, expect, it } from 'vitest';
import { ajouterJours, appliquerChoixDepenses, type FaitsBudgets, type FaitsMoteur, type RegleRecurrente } from '../../../src/engine/index';
import { E, faits, mensuelle, regle } from './aides';
import { bilanDu, budget, budgetsJeuDeDepart, calculerB, depense, faitsJeuDeDepart, ligneDe, reglesJeuDeDepart, verifierInvariantsBudgets } from './aides-budgets';

// Temps 2B-1, vérification du 9 décembre 2026 avant la clôture du lot, trois questions du propriétaire :
//   A. les dépenses d'avant la première paie : aucune période réelle n'est inventée, déplacée ni étendue ;
//   B. les charges sans catégorie : aucun double comptage silencieux ;
//   C. les déficits : un reste libre négatif est exact, jamais masqué, jamais confondu avec « pas de reste libre ».

function sain(f: FaitsMoteur, b: FaitsBudgets, resultat: ReturnType<typeof calculerB>): void {
  expect(verifierInvariantsBudgets(f, b, resultat)).toEqual([]);
}
const MARS = { jusquau: '2027-03-31', aujourdhui: '2027-03-31' };

/** Les bornes de toutes les périodes, avec tout ce qui les décrit : la photo qu'une dépense ne doit jamais changer. */
function bornes(resultat: ReturnType<typeof calculerB>): string {
  return JSON.stringify(resultat.periodes.map((p) => p.periode));
}

describe('2B-1 — A. les dépenses d\'avant la première paie : aucune période réelle n\'est inventée', () => {
  const regles = [mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 26)];
  const paieAPaie: FaitsMoteur = { ...faits({ regles, debutSuivi: '2026-12-08' }), reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }] };
  const avantLaPaie = [depense('courses', '2026-12-12', E('45,00'), 'courses'), depense('carburant', '2026-12-15', E('60,00'), 'carburant')];
  const budgets = [budget('courses', E('300,00'), ['courses'], { debut: '2026-12-26' }), budget('carburant', E('100,00'), ['carburant'], { debut: '2026-12-26' })];
  const paieRecue: FaitsMoteur = {
    ...paieAPaie,
    versements: [{ id: 'paie', echeanceCle: 'salaire@2026-12-26', dateReelle: '2026-12-26', montant: E('2 000,00') }],
    statuts: [{ cle: 'salaire@2026-12-26', complete: true }],
  };
  const APRES = { jusquau: '2027-01-10', aujourdhui: '2027-01-10' };
  const AVANT = { jusquau: '2026-12-20', aujourdhui: '2026-12-20' };

  it('la première paie est saisie (26 décembre) : la première période commence À CETTE PAIE ; les dépenses du 12 et du 15 ne créent aucune période, aucun début de suivi plus ancien', () => {
    const sansDepense = calculerB(paieRecue, { budgets }, APRES);
    const avecDepenses = calculerB(paieRecue, { budgets, depenses: avantLaPaie }, APRES);
    expect(avecDepenses.periodes[0]?.periode.debut).toBe('2026-12-26');
    expect(avecDepenses.periodes[0]?.periodeProvisoire).toBe(false);
    expect(bornes(avecDepenses)).toBe(bornes(sansDepense));
    expect(avecDepenses.periodes.every((p) => p.periode.debut >= '2026-12-26')).toBe(true);
    expect(avecDepenses.totalDepensesHorsPeriodes).toBe(E('105,00'));
    sain(paieRecue, { budgets, depenses: avantLaPaie }, avecDepenses);
  });

  it('même quand tu choisis de les compter dans la première période : les bornes ne bougent pas, les dépenses gardent leur VRAIE date', () => {
    const b: FaitsBudgets = { budgets, depenses: avantLaPaie };
    const sans = calculerB(paieRecue, b, APRES);
    const choisi = appliquerChoixDepenses(paieRecue, b, [
      { genre: 'premiere-periode', depenseId: 'courses', compter: true },
      { genre: 'premiere-periode', depenseId: 'carburant', compter: true },
    ]);
    const avec = calculerB(choisi.faits, choisi.budgets, APRES);
    expect(bornes(avec)).toBe(bornes(sans));
    expect(avec.periodes[0]?.periode.debut).toBe('2026-12-26');
    expect(avec.periodes[0]?.budgets.depenses.map((d) => [d.depenseId, d.dateReelle]).sort()).toEqual([
      ['carburant', '2026-12-15'],
      ['courses', '2026-12-12'],
    ]);
    sain(choisi.faits, choisi.budgets, avec);
  });

  it('aucune paie encore saisie : la seule période est la période PROVISOIRE du temps 2A (R2.4), marquée comme telle ; les dépenses ne la créent pas et ne la changent pas', () => {
    const sans = calculerB(paieAPaie, { budgets: [] }, AVANT);
    const avec = calculerB(paieAPaie, { budgets: [], depenses: avantLaPaie }, AVANT);
    expect(bornes(avec)).toBe(bornes(sans));
    expect(avec.periodes).toHaveLength(1);
    const provisoire = avec.periodes[0]!;
    expect(provisoire.periodeProvisoire).toBe(true);
    expect([provisoire.periode.debut, provisoire.periode.ouverte, provisoire.periode.finPrevue]).toEqual(['2026-12-08', true, true]);
    // Elle ne ment jamais par optimisme : les 105,00 € de dépenses y sont comptés (hors budget).
    expect(provisoire.budgets.depensesHorsBudget).toBe(E('105,00'));
    expect(avec.depensesHorsPeriodes).toEqual([]);
    sain(paieAPaie, { budgets: [], depenses: avantLaPaie }, avec);
  });

  it('puis la première paie est saisie : la période provisoire disparaît (rien n\'est gardé d\'elle), les dépenses passent « avant le début du suivi » avec leur vraie date, le total ne bouge pas d\'un centime', () => {
    const avant = calculerB(paieAPaie, { budgets: [], depenses: avantLaPaie }, AVANT);
    const apres = calculerB(paieRecue, { budgets, depenses: avantLaPaie }, APRES);
    const totalAvant = avant.periodes.reduce((s, p) => s + p.budgets.depensesHorsBudget + p.budgets.depensesDansLesBudgets, 0) + avant.totalDepensesHorsPeriodes;
    const totalApres = apres.periodes.reduce((s, p) => s + p.budgets.depensesHorsBudget + p.budgets.depensesDansLesBudgets, 0) + apres.totalDepensesHorsPeriodes;
    expect([totalAvant, totalApres]).toEqual([E('105,00'), E('105,00')]);
    expect(apres.periodes.some((p) => p.periodeProvisoire)).toBe(false);
    expect(apres.depensesHorsPeriodes.map((d) => [d.depenseId, d.date, d.rattachable])).toEqual([
      ['carburant', '2026-12-15', true],
      ['courses', '2026-12-12', true],
    ]);
  });

  it('une dépense datée AVANT le début du suivi, sans aucune paie : listée à part avec sa vraie date (la période provisoire ne remonte jamais dans le temps)', () => {
    const tot = depense('tot', '2026-12-01', E('30,00'), 'courses');
    const r = calculerB(paieAPaie, { budgets: [], depenses: [tot] }, AVANT);
    expect(r.periodes[0]?.periode.debut).toBe('2026-12-08');
    expect(r.depensesHorsPeriodes.map((d) => [d.date, d.motif, d.rattachable])).toEqual([['2026-12-01', 'avant-le-debut-du-suivi', true]]);
    expect(r.periodes[0]?.budgets.depensesHorsBudget).toBe(0);
  });

  it('mois civil : une dépense de décembre alors que le suivi commence en janvier ne crée pas de période de décembre ; à part, puis comptée en janvier SUR CHOIX avec sa vraie date', () => {
    const f = faitsJeuDeDepart();
    const decembre = depense('noel', '2026-12-20', E('80,00'), 'courses');
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [decembre] };
    const sans = calculerB(f, { budgets: budgetsJeuDeDepart() }, MARS);
    const avec = calculerB(f, b, MARS);
    expect(bornes(avec)).toBe(bornes(sans));
    expect(avec.periodes[0]?.periode.debut).toBe('2027-01-01');
    expect(avec.depensesHorsPeriodes.map((d) => [d.date, d.motif])).toEqual([['2026-12-20', 'avant-le-debut-du-suivi']]);
    const choisi = appliquerChoixDepenses(f, b, [{ genre: 'premiere-periode', depenseId: 'noel', compter: true }]);
    const compte = calculerB(choisi.faits, choisi.budgets, MARS);
    expect(bornes(compte)).toBe(bornes(sans));
    expect(compte.periodes[0]?.budgets.depenses.map((d) => [d.depenseId, d.dateReelle, d.rattacheeALaPremierePeriode])).toEqual([['noel', '2026-12-20', true]]);
    sain(choisi.faits, choisi.budgets, compte);
  });

  it('300 dates de dépense tirées avant, dans et après les périodes, avec ou sans le choix « première période » : jamais une période de plus, de moins, étendue ou déplacée', () => {
    const configurations: { nom: string; f: FaitsMoteur; options: { jusquau: string; aujourdhui: string } }[] = [
      { nom: 'mois civil', f: faitsJeuDeDepart({ debutSuivi: '2027-01-20' }), options: MARS },
      { nom: 'jour choisi', f: { ...faitsJeuDeDepart({ debutSuivi: '2027-01-20' }), reglagesPeriode: [{ type: 'jour-choisi', jourChoisi: 26, dateEffet: '2020-01-01' }] }, options: MARS },
      { nom: 'paie à paie, aucune paie saisie', f: paieAPaie, options: { jusquau: '2027-02-20', aujourdhui: '2027-02-20' } },
      { nom: 'paie à paie, paie saisie', f: paieRecue, options: APRES },
    ];
    for (const { nom, f, options } of configurations) {
      const reference = bornes(calculerB(f, { budgets: [] }, options));
      for (let i = 0; i < 75; i += 1) {
        const date = ajouterJours(f.debutSuivi, -45 + i * 2);
        const choisir = i % 2 === 0;
        const b: FaitsBudgets = { budgets: [], depenses: [depense('d', date, E('12,34'), 'courses', choisir ? { compterDansLaPremierePeriode: true } : {})] };
        const r = calculerB(f, b, options);
        expect(bornes(r), `${nom}, dépense du ${date}`).toBe(reference);
        sain(f, b, r);
      }
    }
  });
});

describe('2B-1 — B. les charges sans catégorie : aucun double comptage silencieux', () => {
  const regles = reglesJeuDeDepart();
  const sansCategorie = (id: string): RegleRecurrente[] => regles.map((r) => (r.id === id ? { ...r, categorie: null } : r));
  const edf = depense('d-edf', '2027-03-14', E('94,10'), 'energie');

  it('AVANT : une charge sans catégorie laissait passer en silence un double comptage ; MAINTENANT : la période est « à vérifier », sans reste libre, avec un message qui nomme la charge', () => {
    const f = faits({ regles: sansCategorie('edf') });
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [edf] };
    const r = calculerB(f, b, MARS);
    const mars = bilanDu(r, '2027-03-01');
    expect(mars.resteLibre).toBeNull();
    const k18 = mars.incoherences.filter((k) => k.code === 'K18');
    expect(k18).toHaveLength(1);
    expect(k18[0]?.message).toMatch(/EDF/);
    expect(k18[0]?.message).toMatch(/catégorie/);
    expect(r.anomalies.some((a) => a.code === 'charge-sans-categorie' && /EDF/.test(a.message))).toBe(true);
    // Février n'a aucune dépense : la charge sans catégorie n'y empêche rien.
    expect(bilanDu(r, '2027-02-01').incoherences.filter((k) => k.code === 'K18')).toEqual([]);
    expect(bilanDu(r, '2027-02-01').resteLibre).not.toBeNull();
    sain(f, b, r);
  });

  it('chaque charge sans catégorie est nommée : deux charges, deux messages, jamais un blocage muet', () => {
    const f = faits({ regles: regles.map((r) => (r.id === 'edf' || r.id === 'loyer' ? { ...r, categorie: '' } : r)) });
    const r = calculerB(f, { budgets: budgetsJeuDeDepart(), depenses: [edf] }, MARS);
    const messages = bilanDu(r, '2027-03-01').incoherences.filter((k) => k.code === 'K18').map((k) => k.message);
    expect(messages).toHaveLength(2);
    expect(messages.some((m) => /EDF/.test(m))).toBe(true);
    expect(messages.some((m) => /Loyer/.test(m))).toBe(true);
  });

  it('l\'utilisateur indique la catégorie : K18 disparaît et K14 reprend la main (proposition avec suggestion) ; rattachée, la dépense paie l\'électricité, comptée une seule fois (318,22 €)', () => {
    const f = faits({ regles: sansCategorie('edf') });
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [edf] };
    expect(bilanDu(calculerB(f, b, MARS), '2027-03-01').incoherences.map((k) => k.code)).toContain('K18');

    const categorisee = faitsJeuDeDepart();
    const r = calculerB(categorisee, b, MARS);
    expect(bilanDu(r, '2027-03-01').incoherences.map((k) => k.code)).not.toContain('K18');
    expect(r.rapprochementsDepenses[0]?.suggestion).toBe('edf@2027-03-12');
    expect(r.rapprochementsDepenses[0]?.categorieComparee).toBe(true);
    const rattache = appliquerChoixDepenses(categorisee, b, [{ genre: 'part', reference: 'd-edf', echeanceCle: 'edf@2027-03-12' }]);
    const final = calculerB(rattache.faits, rattache.budgets, MARS);
    expect(bilanDu(final, '2027-03-01').resteLibre).toBe(E('318,22'));
    sain(rattache.faits, rattache.budgets, final);
  });

  it('une charge DÉJÀ PAYÉE ne bloque rien (aucun double comptage possible : elle n\'est plus libre) ; une charge sans catégorie sans aucune dépense dans la période non plus', () => {
    const f: FaitsMoteur = {
      ...faits({ regles: sansCategorie('edf') }),
      versements: [{ id: 'v-edf', echeanceCle: 'edf@2027-03-12', dateReelle: '2027-03-12', montant: E('90,00') }],
      statuts: [{ cle: 'edf@2027-03-12', complete: true }],
    };
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('c', '2027-03-14', E('64,20'), 'courses')] };
    const r = calculerB(f, b, MARS);
    // Les autres charges de mars sont catégorisées : seule EDF est sans catégorie, et elle est payée.
    expect(bilanDu(r, '2027-03-01').incoherences.filter((k) => k.code === 'K18')).toEqual([]);
    sain(f, b, r);
    const sansDepense = calculerB(faits({ regles: sansCategorie('edf') }), { budgets: budgetsJeuDeDepart() }, MARS);
    expect(bilanDu(sansDepense, '2027-03-01').incoherences.filter((k) => k.code === 'K18')).toEqual([]);
    expect(bilanDu(sansDepense, '2027-03-01').resteLibre).not.toBeNull();
  });

  it('deux catégories connues et différentes : aucune alerte, rien ne bloque (R5.9.5 inchangée)', () => {
    const r = calculerB(faitsJeuDeDepart(), { budgets: budgetsJeuDeDepart(), depenses: [depense('d', '2027-03-14', E('94,10'), 'loisirs')] }, MARS);
    expect(r.rapprochementsDepenses).toEqual([]);
    expect(bilanDu(r, '2027-03-01').incoherences).toEqual([]);
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('228,22'));
  });

  describe('une part SANS catégorie : comparée aux charges sur le montant et la date, jamais suggérée', () => {
    const f = faitsJeuDeDepart();
    const sansCat = depense('d-sans', '2027-03-14', E('94,10'), null);

    it('proche de l\'électricité (2 jours, 4,56 %) : proposée SANS suggestion, période à vérifier, aucun reste libre', () => {
      const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [sansCat] };
      const r = calculerB(f, b, MARS);
      expect(r.rapprochementsDepenses).toHaveLength(1);
      expect(r.rapprochementsDepenses[0]?.reference).toBe('d-sans');
      expect(r.rapprochementsDepenses[0]?.suggestion).toBeNull();
      expect(r.rapprochementsDepenses[0]?.categorieComparee).toBe(false);
      expect(bilanDu(r, '2027-03-01').resteLibre).toBeNull();
      sain(f, b, r);
    });

    it('« c\'est distinct » : plus jamais redemandé ; ou rattachée à l\'électricité : comptée une seule fois', () => {
      const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [sansCat] };
      const distinct = appliquerChoixDepenses(f, b, [{ genre: 'part', reference: 'd-sans', echeanceCle: null }]);
      const r1 = calculerB(distinct.faits, distinct.budgets, MARS);
      expect(r1.rapprochementsDepenses).toEqual([]);
      expect(bilanDu(r1, '2027-03-01').resteLibre).toBe(E('228,22'));
      const rattache = appliquerChoixDepenses(f, b, [{ genre: 'part', reference: 'd-sans', echeanceCle: 'edf@2027-03-12' }]);
      const r2 = calculerB(rattache.faits, rattache.budgets, MARS);
      expect(bilanDu(r2, '2027-03-01').resteLibre).toBe(E('318,22'));
      sain(rattache.faits, rattache.budgets, r2);
    });

    it('limite connue, écrite : un montant éloigné de toute charge (au-delà de 15 % ou 40 %) n\'est pas détecté — point de vigilance n°1, inchangé', () => {
      const loin = depense('d-loin', '2027-03-14', E('160,00'), null);
      const r = calculerB(f, { budgets: budgetsJeuDeDepart(), depenses: [loin] }, MARS);
      expect(r.rapprochementsDepenses).toEqual([]);
      expect(bilanDu(r, '2027-03-01').resteLibre).not.toBeNull();
    });
  });
});

describe('2B-1 — C. les déficits et les restes libres négatifs', () => {
  const f = faitsJeuDeDepart();

  it('reste libre négatif exact : 322,32 € − 400,00 € de loisirs hors budget = − 77,68 €, jamais ramené à zéro, jamais masqué ; l\'équation reste vraie au centime ; les budgets ne sont pas touchés', () => {
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses: [depense('loisirs', '2027-03-14', E('400,00'), 'loisirs')] };
    const r = calculerB(f, b, MARS);
    const mars = bilanDu(r, '2027-03-01');
    expect(mars.resteLibre).toBe(-E('77,68'));
    expect(mars.budgets.depensesHorsBudget).toBe(E('400,00'));
    expect(mars.budgets.equation?.juste).toBe(true);
    expect(mars.budgets.equation?.gauche).toBe(mars.budgets.equation?.droite);
    expect(ligneDe(r, '2027-03-01', 'courses').restant).toBe(E('1 500,00'));
    sain(f, b, r);
  });

  it('dépassement + hors budget : courses 620,00 € sur 500,00 € (dépassement 120,00 €) + 300,00 € hors budget : reste libre − 97,68 € ; le restant du budget ne devient jamais négatif ; les causes (dépassement, hors budget) sont lisibles', () => {
    const b: FaitsBudgets = {
      budgets: budgetsJeuDeDepart('2027-03-01'),
      depenses: [depense('gros', '2027-03-10', E('620,00'), 'courses'), depense('loisirs', '2027-03-14', E('300,00'), 'loisirs')],
    };
    const r = calculerB(f, b, MARS);
    const mars = bilanDu(r, '2027-03-01');
    expect(ligneDe(r, '2027-03-01', 'courses')).toMatchObject({ depense: E('620,00'), depassement: E('120,00'), restant: 0 });
    expect(mars.budgets.depassements).toBe(E('120,00'));
    expect(mars.budgets.depensesHorsBudget).toBe(E('300,00'));
    expect(mars.resteLibre).toBe(-E('97,68'));
    // Les causes connues du déficit sont exactement ce qui dépasse les ressources : 322,32 + 97,68 = 120,00 + 300,00.
    expect(E('322,32') - mars.resteLibre!).toBe(mars.budgets.depassements + mars.budgets.depensesHorsBudget);
    expect(mars.budgets.equation?.juste).toBe(true);
    sain(f, b, r);
  });

  it('le déficit reste dans SA période : rien n\'est reporté ni effacé tout seul au temps 2B-1 (le report, la couverture par l\'épargne et l\'ajustement sont le temps 2C) ; la période suivante a son propre reste libre', () => {
    const b: FaitsBudgets = {
      budgets: budgetsJeuDeDepart('2027-03-01'),
      depenses: [depense('gros', '2027-03-10', E('620,00'), 'courses'), depense('loisirs', '2027-03-14', E('300,00'), 'loisirs')],
    };
    const r = calculerB(f, b, { jusquau: '2027-04-30', aujourdhui: '2027-04-30' });
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(-E('97,68'));
    expect(bilanDu(r, '2027-04-01').resteLibre).toBe(E('322,32'));
    expect(ligneDe(r, '2027-04-01', 'courses').cumuleEntrant).toBe(0);
    sain(f, b, r);
  });

  it('« reste libre négatif » n\'est jamais confondu avec « pas de reste libre » : un doute non levé donne AUCUN reste libre (null), pas un déficit inventé ; une fois le doute levé, le vrai déficit apparaît', () => {
    const b: FaitsBudgets = {
      budgets: budgetsJeuDeDepart(),
      depenses: [depense('d-edf', '2027-03-14', E('94,10'), 'energie'), depense('loisirs', '2027-03-15', E('400,00'), 'loisirs')],
    };
    const doute = calculerB(f, b, MARS);
    expect(bilanDu(doute, '2027-03-01').resteLibre).toBeNull();
    const distinct = appliquerChoixDepenses(f, b, [{ genre: 'part', reference: 'd-edf', echeanceCle: null }]);
    const leve = calculerB(distinct.faits, distinct.budgets, MARS);
    // 322,32 − 94,10 (énergie hors budget, l'électricité reste à payer) − 400,00 (loisirs hors budget).
    expect(bilanDu(leve, '2027-03-01').resteLibre).toBe(-E('171,78'));
    sain(distinct.faits, distinct.budgets, leve);
  });

  it('un déficit n\'est jamais caché par un budget : un budget à 0,00 € et toutes les dépenses hors budget donnent exactement ressources − dépenses', () => {
    const b: FaitsBudgets = { budgets: [], depenses: [depense('a', '2027-03-02', E('700,00'), 'loisirs'), depense('b', '2027-03-20', E('800,00'), 'restaurants')] };
    const r = calculerB(f, b, MARS);
    // Ressources du mois : 3 500,00 − 2 067,68 − 200,00 = 1 232,32 € ; dépensé 1 500,00 € : reste libre − 267,68 €... mais seulement en mars :
    // janvier et février n'ont aucune dépense.
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(E('1 232,32') - E('1 500,00'));
    expect(bilanDu(r, '2027-03-01').resteLibre).toBe(-E('267,68'));
    sain(f, b, r);
  });
});

describe('2B-1 — conditions du propriétaire du 9 décembre 2026 : K18 sans blocage de la saisie, une seule alerte par charge, un geste pour la lever', () => {
  const regles = reglesJeuDeDepart();
  const sansCategorie = (id: string): RegleRecurrente[] => regles.map((r) => (r.id === id ? { ...r, categorie: null } : r));
  const TROIS_MOIS = { jusquau: '2027-03-31', aujourdhui: '2027-03-31' };
  const depenses = [depense('j', '2027-01-09', E('64,20'), 'courses'), depense('f', '2027-02-09', E('72,00'), 'courses'), depense('m', '2027-03-09', E('51,10'), 'courses')];

  it('la saisie n\'est JAMAIS bloquée : avec une charge sans catégorie, toutes les dépenses sont acceptées, comptées une fois, et on peut continuer à les rattacher ou à les confirmer distinctes', () => {
    const f = faits({ regles: sansCategorie('loyer') });
    const b: FaitsBudgets = { budgets: budgetsJeuDeDepart(), depenses };
    const r = calculerB(f, b, TROIS_MOIS);
    // Les trois dépenses sont là, au centime, dans leurs budgets ; seul le reste libre est retenu (null).
    expect(ligneDe(r, '2027-01-01', 'courses').depense).toBe(E('64,20'));
    expect(ligneDe(r, '2027-02-01', 'courses').depense).toBe(E('72,00'));
    expect(ligneDe(r, '2027-03-01', 'courses').depense).toBe(E('51,10'));
    expect(r.periodes.map((p) => p.resteLibre)).toEqual([null, null, null]);
    // Les contrôles anti-double comptage passent toujours : rien n'est perdu ni compté deux fois.
    sain(f, b, r);
    // Et une nouvelle saisie dans la même situation est acceptée (aucune erreur du moteur).
    const encore: FaitsBudgets = { ...b, depenses: [...depenses, depense('n', '2027-03-20', E('12,00'), 'loisirs')] };
    expect(() => calculerB(f, encore, TROIS_MOIS)).not.toThrow();
    const choisi = appliquerChoixDepenses(f, encore, [{ genre: 'part', reference: 'n', echeanceCle: null }]);
    expect(() => calculerB(choisi.faits, choisi.budgets, TROIS_MOIS)).not.toThrow();
  });

  it('UNE SEULE alerte par charge, quel que soit le nombre de périodes : une anomalie, une entrée dans « chargesSansCategorie » qui liste les périodes, une seule incohérence K18 par période', () => {
    const f = faits({ regles: sansCategorie('loyer') });
    const r = calculerB(f, { budgets: budgetsJeuDeDepart(), depenses }, TROIS_MOIS);
    expect(r.anomalies.filter((a) => a.code === 'charge-sans-categorie')).toHaveLength(1);
    expect(r.chargesSansCategorie).toEqual([{ regleId: 'loyer', libelle: 'Loyer', periodes: ['2027-01-01', '2027-02-01', '2027-03-01'] }]);
    for (const p of r.periodes) {
      expect(p.incoherences.filter((k) => k.code === 'K18')).toHaveLength(1);
    }
  });

  it('une période longue qui contient DEUX échéances de la même charge sans catégorie : toujours une seule incohérence K18 pour cette période', () => {
    const f: FaitsMoteur = {
      ...faits({ regles: [mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28), { ...mensuelle('loyer', 'charge', 'Loyer', E('700,00'), 5), categorie: null }], debutSuivi: '2027-01-20' }),
      reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }],
      versements: [
        { id: 'p1', echeanceCle: 'salaire@2027-01-28', dateReelle: '2027-01-28', montant: E('2 000,00') },
        { id: 'p2', echeanceCle: 'salaire@2027-03-28', dateReelle: '2027-03-28', montant: E('2 000,00') },
      ],
    };
    const r = calculerB(f, { budgets: [], depenses: [depense('d', '2027-02-10', E('30,00'), 'courses')] }, { jusquau: '2027-03-30', aujourdhui: '2027-03-30' });
    const longue = r.periodes.find((p) => p.periode.debut === '2027-01-28')!;
    expect(longue.lignes.filter((l) => l.regleId === 'loyer')).toHaveLength(2);
    expect(longue.incoherences.filter((k) => k.code === 'K18')).toHaveLength(1);
    expect(r.chargesSansCategorie).toHaveLength(1);
  });

  it('UN GESTE suffit : indiquer la catégorie de la charge lève K18 dans TOUTES les périodes à la fois, rend les restes libres, et ne demande plus rien', () => {
    const avant = calculerB(faits({ regles: sansCategorie('loyer') }), { budgets: budgetsJeuDeDepart(), depenses }, TROIS_MOIS);
    expect(avant.periodes.every((p) => p.resteLibre === null)).toBe(true);
    const apres = calculerB(faitsJeuDeDepart(), { budgets: budgetsJeuDeDepart(), depenses }, TROIS_MOIS);
    expect(apres.chargesSansCategorie).toEqual([]);
    expect(apres.anomalies.filter((a) => a.code === 'charge-sans-categorie')).toEqual([]);
    expect(apres.periodes.every((p) => p.incoherences.length === 0 && p.resteLibre !== null)).toBe(true);
  });

  it('sans dépense, rien n\'est signalé : une charge sans catégorie n\'a aucune alerte tant qu\'aucune dépense n\'est comptée dans la période', () => {
    const r = calculerB(faits({ regles: sansCategorie('loyer') }), { budgets: budgetsJeuDeDepart() }, TROIS_MOIS);
    expect(r.chargesSansCategorie).toEqual([]);
    expect(r.anomalies.filter((a) => a.code === 'charge-sans-categorie')).toEqual([]);
    expect(r.periodes.every((p) => p.resteLibre !== null)).toBe(true);
  });

  it('la catégorie « autre » est une catégorie : une charge qu\'on ne veut pas comparer aux dépenses la reçoit et plus aucune alerte ne revient', () => {
    const f = faits({ regles: regles.map((r) => (r.id === 'loyer' ? { ...r, categorie: 'autre' } : r)) });
    const r = calculerB(f, { budgets: budgetsJeuDeDepart(), depenses }, TROIS_MOIS);
    expect(r.chargesSansCategorie).toEqual([]);
    expect(r.periodes.every((p) => p.resteLibre !== null)).toBe(true);
  });

  it('la période provisoire est identifiable à chaque calcul : indicateur « periodeProvisoire », période ouverte, fin seulement prévue ; la première période réelle ne l\'est jamais', () => {
    const regles2 = [mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 26)];
    const base: FaitsMoteur = { ...faits({ regles: regles2, debutSuivi: '2026-12-08' }), reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'salaire' }] };
    const provisoire = calculerB(base, { budgets: [] }, { jusquau: '2027-01-20', aujourdhui: '2027-01-20' }).periodes;
    expect(provisoire[0]).toMatchObject({ periodeProvisoire: true });
    expect(provisoire[0]?.periode).toMatchObject({ ouverte: true, finPrevue: true });
    expect(provisoire.slice(1).every((p) => !p.periodeProvisoire)).toBe(true);
    const reelle = calculerB(
      { ...base, versements: [{ id: 'paie', echeanceCle: 'salaire@2026-12-26', dateReelle: '2026-12-26', montant: E('2 000,00') }] },
      { budgets: [] },
      { jusquau: '2027-01-20', aujourdhui: '2027-01-20' },
    ).periodes;
    expect(reelle.every((p) => !p.periodeProvisoire)).toBe(true);
    // Les autres types de période ne sont jamais provisoires.
    const civil = calculerB(faitsJeuDeDepart(), { budgets: [] }, TROIS_MOIS).periodes;
    expect(civil.every((p) => !p.periodeProvisoire)).toBe(true);
  });
});

describe('2B-1 — R5.9 harmonisée le 9 décembre 2026 : détection jusqu\'à 366 jours, proposition sans suggestion au-delà de 45 jours', () => {
  // Une seule échéance libre (la taxe du 1er juin 2027) : la distance à la dépense est donc exactement celle qu'on teste.
  const taxe = { ...regle('taxe', 'charge', 'Taxe', E('94,00'), { type: 'annuelle', ancrage: '2026-06-01' }), categorie: 'taxe', debut: '2027-06-01' };
  const f = faits({ regles: [mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28), taxe], debutSuivi: '2026-05-01' });
  const options = { jusquau: '2027-06-30', aujourdhui: '2027-06-30' };

  it('à 366 jours : proposée, éloignée, JAMAIS suggérée, période « à vérifier » ; à 367 jours : plus aucune proposition (point de vigilance n°2)', () => {
    const a366: FaitsBudgets = { budgets: [], depenses: [depense('d', '2026-05-31', E('94,10'), 'taxe')] };
    const r366 = calculerB(f, a366, options);
    expect(r366.rapprochementsDepenses).toHaveLength(1);
    expect(r366.rapprochementsDepenses[0]?.candidats[0]).toMatchObject({ cle: 'taxe@2027-06-01', ecartEnJours: 366, eloigne: true });
    expect(r366.rapprochementsDepenses[0]?.suggestion).toBeNull();
    expect(bilanDu(r366, '2026-05-01').resteLibre).toBeNull();
    sain(f, a366, r366);

    const a367: FaitsBudgets = { budgets: [], depenses: [depense('d', '2026-05-30', E('94,10'), 'taxe')] };
    const r367 = calculerB(f, a367, options);
    expect(r367.rapprochementsDepenses).toEqual([]);
  });

  it('à 45 jours et à 46 jours : la suggestion est refusée dès que l\'écart de dates dépasse 15 jours, et l\'échéance n\'est « éloignée » qu\'au-delà de 45 jours', () => {
    const a45: FaitsBudgets = { budgets: [], depenses: [depense('d', '2027-04-17', E('94,10'), 'taxe')] };
    const r45 = calculerB(f, a45, options);
    expect(r45.rapprochementsDepenses[0]?.candidats[0]).toMatchObject({ ecartEnJours: 45, eloigne: false });
    expect(r45.rapprochementsDepenses[0]?.suggestion).toBeNull();
    const a46: FaitsBudgets = { budgets: [], depenses: [depense('d', '2027-04-16', E('94,10'), 'taxe')] };
    const r46 = calculerB(f, a46, options);
    expect(r46.rapprochementsDepenses[0]?.candidats[0]).toMatchObject({ ecartEnJours: 46, eloigne: true });
    expect(r46.rapprochementsDepenses[0]?.suggestion).toBeNull();
  });
});

