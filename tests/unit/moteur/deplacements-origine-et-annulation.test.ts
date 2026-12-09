import { describe, expect, it } from 'vitest';
import { appliquerChoixDeplacements, type Deplacement, type FaitsBudgets } from '../../../src/engine/index';
import { E, faits, mensuelle } from './aides';
import { bilanDu, budget, calculerB, confirmation, depense, ligneDe } from './aides-budgets';
import { bud, deplacement, EPARGNE, RESTE_LIBRE, sansDeplacements, totalNonConfirme, verifierInvariantsDeplacements } from './aides-deplacements';

// Temps 2B-2 — tes deux précisions du 9 décembre 2026 (17 h 30 UTC) :
//  1. l'ORIGINE et le STATUT des sommes non confirmées se conservent d'un déplacement à l'autre, y compris par le reste libre et l'épargne ;
//  2. ANNULER un déplacement rétablit EXACTEMENT la situation précédente ; un déplacement en sens inverse est un NOUVEAU déplacement.

const t = (jour: string, heure = '09:00:00'): string => `${jour}T${heure}Z`;
const f = faits({ regles: [mensuelle('salaire', 'revenu', 'Salaire', E('3 500,00'), 28), mensuelle('epargne', 'epargne', 'Épargne prévue', E('200,00'), 28)] });
const OPT = { jusquau: '2027-07-31', aujourdhui: '2027-07-31' };
const MARS = '2027-03-01';
const MAI = '2027-05-01';
const JUIN = '2027-06-01';

// « Anciennes » (plus de dotation à partir de mai) garde 500,00 € : 300,00 € de mars (NON confirmé) et 200,00 € d'avril (confirmé).
// Il n'est pas archivé : on peut y déplacer de l'argent (un déplacement en sens inverse, plus bas).
const anciennes = budget('anciennes', E('300,00'), ['anciennes'], {
  debut: MARS,
  dotations: [
    { dateEffet: MARS, montant: E('300,00') },
    { dateEffet: '2027-04-01', montant: E('200,00') },
    { dateEffet: MAI, montant: 0 },
  ],
});
const quotidien = budget('quotidien', E('650,00'), ['quotidien'], { debut: MAI });
const vacances = budget('vacances', 0, ['vacances'], { debut: MAI });
const avril = confirmation('c-avril', '2027-04-01', '2027-04-30', t('2027-05-02'));
// Mai est confirmé lui aussi : le seul non confirmé est celui de mars (300,00 €), le total à conserver.
const mai = confirmation('c-mai', MAI, '2027-05-31', t('2027-06-01', '08:00:00'));

function calculer(deplacements: Deplacement[], supplement: Partial<FaitsBudgets> = {}): { b: FaitsBudgets; r: ReturnType<typeof calculerB> } {
  const b: FaitsBudgets = { budgets: [anciennes, quotidien, vacances], confirmations: [avril, mai], deplacements, ...supplement };
  return { b, r: calculerB(f, b, OPT) };
}

const originesNonConfirmees = (r: ReturnType<typeof calculerB>, periode: string, id: string): { periodeDebut: string; montant: number }[] =>
  (bilanDu(r, periode).budgets.deplacements.liste.find((x) => x.id === id)?.origines ?? []).filter((o) => o.statut === 'non-confirme').map((o) => ({ periodeDebut: o.periodeDebut, montant: o.montant }));

describe('2B-2 — l\'origine et le statut des sommes non confirmées se conservent (plusieurs déplacements successifs)', () => {
  it('de budget en budget (A → B → C) : le sûr part d\'abord ; quand il manque, le non confirmé part AVEC sa période d\'origine (mars), jamais rendu sûr', () => {
    const { b, r } = calculer([
      deplacement('d1', '2027-05-10', E('350,00'), bud('anciennes'), bud('quotidien')), // 200,00 sûrs d'avril + 150,00 non confirmés de mars
      deplacement('d2', '2027-05-12', E('1 000,00'), bud('quotidien'), bud('vacances')), // 850,00 sûrs (avril 200 + mai 650) puis 150,00 non confirmés
    ]);
    expect(originesNonConfirmees(r, MAI, 'd1')).toEqual([{ periodeDebut: MARS, montant: E('150,00') }]);
    expect(originesNonConfirmees(r, MAI, 'd2')).toEqual([{ periodeDebut: MARS, montant: E('150,00') }]);
    expect(ligneDe(r, MAI, 'vacances')).toMatchObject({ deplacementsEntrants: E('1 000,00'), deplacementsEntrantsNonConfirmes: E('150,00'), restantNonConfirme: E('150,00'), reellementDisponible: E('850,00') });
    expect(ligneDe(r, MAI, 'quotidien')).toMatchObject({ restant: E('0,00') });
    expect(ligneDe(r, MAI, 'anciennes').restantNonConfirme).toBe(E('150,00'));
    // Le total non confirmé : 300,00 € avant, 300,00 € après (150,00 + 150,00).
    expect(totalNonConfirme(bilanDu(r, MAI))).toBe(E('300,00'));
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('par le reste libre (A → reste libre → B) : le non confirmé que le reste libre porte repart EN PREMIER, avec son origine ; le sûr reste sûr', () => {
    const { b, r } = calculer([
      deplacement('d1', '2027-05-10', E('350,00'), bud('anciennes'), RESTE_LIBRE),
      deplacement('d2', '2027-05-12', E('100,00'), RESTE_LIBRE, bud('vacances')),
    ]);
    const mai = bilanDu(r, MAI);
    expect(originesNonConfirmees(r, MAI, 'd1')).toEqual([{ periodeDebut: MARS, montant: E('150,00') }]);
    // 100,00 € repartent : ce sont des euros NON confirmés de mars d'abord (le non confirmé suit l'argent).
    expect(originesNonConfirmees(r, MAI, 'd2')).toEqual([{ periodeDebut: MARS, montant: E('100,00') }]);
    expect(ligneDe(r, MAI, 'vacances')).toMatchObject({ deplacementsEntrantsNonConfirmes: E('100,00'), reellementDisponible: 0, restantNonConfirme: E('100,00') });
    // Il reste 50,00 € non confirmés dans le reste libre et 150,00 € non confirmés dans « Anciennes » : 150 + 100 + 50 = 300,00 €.
    expect(mai.budgets.deplacements.nonConfirmePorteParLeResteLibre).toBe(E('50,00'));
    expect(totalNonConfirme(mai)).toBe(E('300,00'));
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('par le reste libre, jusqu\'au bout : 350,00 € repartent vers un budget avec EXACTEMENT la composition qui était partie (200,00 € sûrs d\'avril, 150,00 € non confirmés de mars)', () => {
    const { r } = calculer([
      deplacement('d1', '2027-05-10', E('350,00'), bud('anciennes'), RESTE_LIBRE),
      deplacement('d2', '2027-05-12', E('350,00'), RESTE_LIBRE, bud('vacances')),
    ]);
    const o1 = bilanDu(r, MAI).budgets.deplacements.liste.find((x) => x.id === 'd1')?.origines;
    const o2 = bilanDu(r, MAI).budgets.deplacements.liste.find((x) => x.id === 'd2')?.origines;
    expect(o2).toEqual(o1);
    expect(bilanDu(r, MAI).budgets.deplacements.nonConfirmePorteParLeResteLibre).toBe(0);
  });

  it('par l\'épargne, d\'un mois à l\'autre (A → épargne en mai → B en juin) : le non confirmé repart en premier avec son origine, rien n\'est perdu ni rendu sûr', () => {
    const { b, r } = calculer([
      deplacement('d1', '2027-05-10', E('350,00'), bud('anciennes'), EPARGNE),
      deplacement('d2', '2027-06-10', E('200,00'), EPARGNE, bud('vacances')),
    ]);
    const mai = bilanDu(r, MAI);
    expect(mai.budgets.deplacements.epargneNonConfirmeeEntree).toBe(E('150,00')); // signalé, jamais « mis de côté réellement »
    expect(mai.budgets.deplacements.epargneNonConfirmee).toBe(E('150,00'));
    expect(mai.budgets.deplacements.versementsEpargneDepuisBudgets).toBe(E('350,00'));
    // En juin, 200,00 € repartent de l'épargne : les 150,00 € non confirmés de mars d'abord, puis 50,00 € sûrs d'avril.
    expect(originesNonConfirmees(r, JUIN, 'd2')).toEqual([{ periodeDebut: MARS, montant: E('150,00') }]);
    expect(ligneDe(r, JUIN, 'vacances')).toMatchObject({ deplacementsEntrants: E('200,00'), deplacementsEntrantsNonConfirmes: E('150,00') });
    const juin = bilanDu(r, JUIN);
    expect(juin.budgets.deplacements.epargneNonConfirmee).toBe(0);
    // Le total non confirmé : « Anciennes » 150,00 + « Vacances » 150,00 (+ 0 dans l'épargne) = 300,00 €, comme avant le premier déplacement.
    expect(totalNonConfirme(juin)).toBe(E('300,00'));
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('une longue chaîne (budget → reste libre → épargne → budget → budget) : à chaque étape, le total non confirmé reste 300,00 €', () => {
    const { b, r } = calculer([
      deplacement('d1', '2027-05-05', E('400,00'), bud('anciennes'), RESTE_LIBRE), // 200 sûrs + 200 : 200 sûrs d'avril, puis 200 de mars
      deplacement('d2', '2027-05-08', E('300,00'), RESTE_LIBRE, EPARGNE),
      deplacement('d3', '2027-05-20', E('250,00'), EPARGNE, bud('quotidien')),
      deplacement('d4', '2027-05-25', E('800,00'), bud('quotidien'), bud('vacances')),
    ]);
    expect(totalNonConfirme(bilanDu(r, MAI))).toBe(E('300,00'));
    expect(totalNonConfirme(bilanDu(r, JUIN))).toBe(E('300,00'));
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('seule la confirmation de la période d\'origine rend la somme sûre, où qu\'elle soit (budget, reste libre, épargne) : confirmer mars → plus rien de non confirmé nulle part', () => {
    const deplacements = [
      deplacement('d1', '2027-05-10', E('350,00'), bud('anciennes'), EPARGNE),
      deplacement('d2', '2027-05-20', E('100,00'), EPARGNE, bud('vacances')),
    ];
    const avant = calculer(deplacements);
    expect(totalNonConfirme(bilanDu(avant.r, MAI))).toBe(E('300,00'));
    const apres = calculer(deplacements, { confirmations: [avril, mai, confirmation('c-mars', MARS, '2027-03-31', t('2027-06-03'))] });
    expect(totalNonConfirme(bilanDu(apres.r, MAI))).toBe(0);
    expect(totalNonConfirme(bilanDu(apres.r, JUIN))).toBe(0);
    expect(ligneDe(apres.r, MAI, 'vacances').reellementDisponible).toBe(E('100,00'));
    // Et l'inverse : le statut n'est jamais stocké. Si la confirmation d'avril tombe (une dépense d'avril modifiée après), les euros d'avril redeviennent non confirmés.
    const tombe = calculer(deplacements, { depenses: [depense('x', '2027-04-20', E('10,00'), 'sorties', { modifieeLe: t('2027-05-20') })] });
    expect(totalNonConfirme(bilanDu(tombe.r, MAI))).toBeGreaterThan(E('300,00'));
  });

  it('une somme qui vient du reste libre ou de l\'épargne SANS non confirmé n\'invente aucun non confirmé : elle se comporte comme une dotation de la période du déplacement', () => {
    const { r } = calculer([deplacement('d1', '2027-05-10', E('500,00'), EPARGNE, bud('vacances')), deplacement('d2', '2027-05-11', E('50,00'), RESTE_LIBRE, bud('vacances'))]);
    expect(ligneDe(r, MAI, 'vacances')).toMatchObject({ deplacementsEntrantsNonConfirmes: 0, restantNonConfirme: 0, reellementDisponible: E('550,00') });
    expect(originesNonConfirmees(r, MAI, 'd1')).toEqual([]);
  });
});

describe('2B-2 — annuler un déplacement n\'est PAS faire un déplacement en sens inverse', () => {
  const premier = deplacement('d1', '2027-05-10', E('250,00'), bud('anciennes'), bud('quotidien')); // 200,00 sûrs d'avril + 50,00 non confirmés de mars

  it('annuler (corbeille) rétablit EXACTEMENT la situation précédente : les périodes sont identiques, au caractère près, à celles d\'avant le déplacement', () => {
    const sans = calculer([]);
    const annule = calculer([{ ...premier, annule: true }]);
    expect(JSON.stringify(annule.r.periodes)).toBe(JSON.stringify(sans.r.periodes));
    expect(ligneDe(annule.r, MAI, 'anciennes')).toMatchObject({ restantNonConfirme: E('300,00'), restantSur: E('200,00'), deplacementsSortants: 0 });
    expect(annule.r.deplacementsAnnules).toEqual([{ id: 'd1', date: '2027-05-10', montant: E('250,00') }]);
    expect(verifierInvariantsDeplacements(f, annule.b, annule.r)).toEqual([]);
  });

  it('un déplacement en sens inverse (250,00 € de « Quotidien » vers « Anciennes ») NE rétablit PAS la situation : les deux déplacements restent dans l\'historique et la composition peut changer (le sûr repart d\'abord)', () => {
    const sans = calculer([]);
    const inverse = deplacement('d2', '2027-05-11', E('250,00'), bud('quotidien'), bud('anciennes'));
    const deuxFois = calculer([premier, inverse]);
    const m = bilanDu(deuxFois.r, MAI);
    expect(m.budgets.deplacements.liste.map((x) => x.id)).toEqual(['d1', 'd2']); // l'historique garde les deux
    expect(ligneDe(deuxFois.r, MAI, 'anciennes')).toMatchObject({ deplacementsSortants: E('250,00'), deplacementsEntrants: E('250,00') });
    expect(JSON.stringify(deuxFois.r.periodes)).not.toBe(JSON.stringify(sans.r.periodes));
    // Les totaux reviennent (500,00 € dans « Anciennes », 650,00 € de dotation dans « Quotidien »)…
    expect(ligneDe(deuxFois.r, MAI, 'anciennes').restant).toBe(E('500,00'));
    expect(ligneDe(deuxFois.r, MAI, 'quotidien').restant).toBe(E('650,00'));
    // … mais pas forcément la répartition : « Quotidien » rend d'abord son sûr le plus ancien (200,00 € d'avril puis 50,00 € de mai), le
    // non confirmé de mars (50,00 €) y reste : « Anciennes » récupère 250,00 € SÛRS, et non les 200,00 € sûrs + 50,00 € non confirmés partis.
    expect(originesNonConfirmees(deuxFois.r, MAI, 'd2')).toEqual([]);
    expect(ligneDe(deuxFois.r, MAI, 'anciennes').restantNonConfirme).toBe(E('250,00'));
    expect(ligneDe(deuxFois.r, MAI, 'quotidien').restantNonConfirme).toBe(E('50,00'));
    expect(ligneDe(sans.r, MAI, 'anciennes').restantNonConfirme).toBe(E('300,00'));
    // Le total non confirmé, lui, ne change JAMAIS : 300,00 € dans les deux cas.
    expect(totalNonConfirme(m)).toBe(totalNonConfirme(bilanDu(sans.r, MAI)));
    expect(verifierInvariantsDeplacements(f, deuxFois.b, deuxFois.r)).toEqual([]);
  });

  it('annuler le PREMIER déplacement d\'une chaîne change ce qui suit comme s\'il n\'avait jamais existé ; le sens inverse, jamais', () => {
    const chaine = [premier, deplacement('d2', '2027-05-12', E('900,00'), bud('quotidien'), bud('vacances'))];
    const annulation = calculer(chaine.map((d) => (d.id === 'd1' ? { ...d, annule: true } : d)));
    const sans = calculer([chaine[1] as Deplacement]);
    expect(JSON.stringify(annulation.r.periodes)).toBe(JSON.stringify(sans.r.periodes));
  });

  it('annuler puis récupérer (corbeille) redonne exactement le déplacement ; le choix passe par appliquerChoixDeplacements, sans toucher aux faits reçus', () => {
    const base = calculer([premier]);
    const annule = appliquerChoixDeplacements(f, base.b, [{ genre: 'annuler', deplacementId: 'd1', annule: true }]);
    expect(base.b.deplacements?.[0]?.annule).toBeUndefined();
    const rAnnule = calculerB(annule.faits, annule.budgets, OPT);
    expect(JSON.stringify(rAnnule.periodes)).toBe(JSON.stringify(calculer([]).r.periodes));
    const recupere = appliquerChoixDeplacements(annule.faits, annule.budgets, [{ genre: 'annuler', deplacementId: 'd1', annule: false }]);
    expect(JSON.stringify(calculerB(recupere.faits, recupere.budgets, OPT).periodes)).toBe(JSON.stringify(base.r.periodes));
  });

  it('un déplacement annulé n\'a AUCUN effet nulle part : pas de versement d\'épargne, pas d\'alerte K15, pas de K17, pas de « hors périodes »', () => {
    const echeance28 = [
      deplacement('vers-epargne', '2027-03-28', E('200,00'), RESTE_LIBRE, EPARGNE, { annule: true }), // ressemblerait au prévu : K15 s'il n'était pas annulé
      deplacement('vide', '2027-05-10', E('5 000,00'), bud('vacances'), RESTE_LIBRE, { annule: true }), // K17 s'il n'était pas annulé
      deplacement('avant', '2020-01-01', E('10,00'), RESTE_LIBRE, bud('vacances'), { annule: true }),
    ];
    const { b, r } = calculer(echeance28);
    const sans = calculer([]);
    expect(JSON.stringify(r.periodes)).toBe(JSON.stringify(sans.r.periodes));
    expect(r.rapprochementsDeplacements).toEqual([]);
    expect(r.deplacementsHorsPeriodes).toEqual([]);
    expect(r.versementsHorsPeriodes).toEqual(sans.r.versementsHorsPeriodes);
    expect(r.anomalies).toEqual(sans.r.anomalies);
    expect(r.deplacementsAnnules.map((x) => x.id)).toEqual(['avant', 'vers-epargne', 'vide']);
    expect(verifierInvariantsDeplacements(f, b, r)).toEqual([]);
  });

  it('ce n\'est pas non plus une « suppression » qui libère de l\'argent : un déplacement annulé ne change jamais les confirmations (R11.10 parle des dépenses)', () => {
    const depensesMai = [depense('x', '2027-05-03', E('20,00'), 'sorties', { modifieeLe: t('2027-05-03') })];
    const avec = calculer([premier], { depenses: depensesMai });
    expect(bilanDu(avec.r, MAI).budgets.etatDepenses).toBe('a-jour'); // un déplacement ne fait pas tomber la confirmation de mai
    const sans = calculer([], { depenses: depensesMai });
    expect(bilanDu(sans.r, MAI).budgets.etatDepenses).toBe('a-jour');
    expect(JSON.stringify(sansDeplacements(avec.b))).toBe(JSON.stringify(sansDeplacements(sans.b)));
    // Une confirmation ne tombe QUE par une dépense : un déplacement dans sa couverture ne la retire jamais, et ne la rétablit jamais.
    const tombee = calculer([premier], { depenses: [depense('x', '2027-05-03', E('20,00'), 'sorties', { modifieeLe: t('2027-06-10') })] });
    expect(bilanDu(tombee.r, MAI).budgets.etatDepenses).toBe('non-confirmees');
  });
});
