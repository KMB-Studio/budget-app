import { describe, expect, it } from 'vitest';
import {
  appliquerRapprochements,
  calculerBilans,
  cleEcheance,
  type FaitsMoteur,
  type RegleRecurrente,
  type RentreeOccasionnelle,
  type Versement,
} from '../../../src/engine/index';
import { E, faits, mensuelle, periodeDu, regle } from './aides';
import { verifierInvariants } from './invariants';

// Demande du propriétaire du 8 décembre 2026 : « détecter les risques de double comptage des primes, 13ᵉ mois et autres revenus
// déjà prévus puis saisis manuellement, et le cas des charges payées et saisies sans rattachement. Proposer le rapprochement
// sans l'imposer, directement dans le moteur et ultérieurement dans l'interface. »
// Le moteur DÉTECTE (K13), PROPOSE (rapprochements, suggestion seulement si évidente), n'IMPOSE jamais ;
// `appliquerRapprochements` ne fait que ce que l'utilisateur choisit. Toutes les données sont inventées.

const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
const loyer = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5);
const prime = regle('prime', 'revenu', 'Prime de fin d\'année', E('1 200,00'), { type: 'irreguliere', dates: [{ date: '2027-06-15' }] });
const treizieme = regle('treizieme', 'revenu', '13ᵉ mois', E('2 000,00'), { type: 'annuelle', ancrage: '2020-12-15' });

const options = { jusquau: '2027-12-31', budgetsReserves: 0 };

function rentree(id: string, date: string, montant: number, libelle = 'Prime', personne?: string): RentreeOccasionnelle {
  return { id, dateReelle: date, montant, libelle, ...(personne !== undefined ? { personne } : {}) };
}

function charge(id: string, date: string, montant: number, libelle = 'Paiement', personne?: string): Versement {
  return { id, echeanceCle: null, dateReelle: date, montant, nature: 'charge', libelle, ...(personne !== undefined ? { personne } : {}) };
}

function sansDoublon(f: FaitsMoteur, jusquau = '2027-12-31') {
  const resultat = calculerBilans(f, { ...options, jusquau });
  expect(verifierInvariants(f, resultat)).toEqual([]);
  return resultat;
}

describe('moteur — revenu prévu puis saisi à la main (prime, 13ᵉ mois) : jamais compté deux fois en silence (K13)', () => {
  const prevuEtSaisi = (): FaitsMoteur => faits({ regles: [salaire, loyer, prime], rentreesOccasionnelles: [rentree('prime-saisie', '2027-06-18', E('1 200,00'))] });

  it('référence : la prime prévue seule compte 1 200 € ; la même prime saisie seule (sans prévision) aussi', () => {
    const prevue = periodeDu(sansDoublon(faits({ regles: [salaire, loyer, prime] })), '2027-06-01');
    expect(prevue.revenus).toBe(E('3 200,00'));
    expect(prevue.resteLibre).toBe(E('2 100,00'));
    const saisie = periodeDu(sansDoublon(faits({ regles: [salaire, loyer], rentreesOccasionnelles: [rentree('prime-saisie', '2027-06-18', E('1 200,00'))] })), '2027-06-01');
    expect(saisie.revenus).toBe(E('3 200,00'));
    expect(saisie.aVerifier).toBe(false);
  });

  it('prime prévue 1 200 € ET la même prime saisie à la main : le moteur voit le danger, refuse tout reste libre et propose le rattachement', () => {
    const f = prevuEtSaisi();
    const resultat = sansDoublon(f);
    const juin = periodeDu(resultat, '2027-06-01');
    // Le danger est réel : les deux lignes sont dans la période (2 400 € de primes).
    expect(juin.revenus).toBe(E('4 400,00'));
    // … mais jamais présenté comme fiable.
    expect(juin.aVerifier).toBe(true);
    expect(juin.incoherences.map((i) => i.code)).toEqual(['K13']);
    expect(juin.resteLibre).toBeNull();
    expect(juin.fiabilite).toBe('insuffisant');
    expect(resultat.anomalies.map((a) => a.code)).toContain('saisie-a-rapprocher');
    // La proposition : rattacher cette rentrée à la prime prévue du 15 juin (3 jours, même montant : évident).
    expect(resultat.rapprochements).toEqual([
      {
        type: 'rentree',
        motif: 'saisie-sans-rattachement',
        reference: 'prime-saisie',
        cleIntrouvable: null,
        regleId: null,
        candidats: [{ cle: cleEcheance('prime', '2027-06-15'), regleId: 'prime', dateNominale: '2027-06-15', ecartEnJours: 3, ecartDateReelleEnJours: null, eloigne: false }],
        suggestion: cleEcheance('prime', '2027-06-15'),
      },
    ]);
    // Les autres mois ne sont pas touchés.
    expect(periodeDu(resultat, '2027-05-01').aVerifier).toBe(false);
    expect(periodeDu(resultat, '2027-07-01').aVerifier).toBe(false);
  });

  it('le moteur ne rattache JAMAIS tout seul : les faits d\'origine et le calcul restent inchangés tant que l\'utilisateur n\'a pas choisi', () => {
    const f = prevuEtSaisi();
    const copie = JSON.parse(JSON.stringify(f));
    const premier = calculerBilans(f, options);
    const second = calculerBilans(f, options);
    expect(f).toEqual(copie);
    expect(second).toEqual(premier);
  });

  it('appliquer la suggestion : la prime est UNE seule ligne (1 200 €), plus aucune alerte, le reste libre revient', () => {
    const f = prevuEtSaisi();
    const resultat = sansDoublon(f);
    const choix = resultat.rapprochements.map((r) => ({ type: r.type, reference: r.reference, cle: r.suggestion }));
    const corriges = appliquerRapprochements(f, choix);
    expect(f.rentreesOccasionnelles).toHaveLength(1); // les faits reçus ne sont jamais modifiés
    expect(corriges.rentreesOccasionnelles ?? []).toEqual([]);
    expect(corriges.versements).toEqual([{ id: 'prime-saisie', echeanceCle: cleEcheance('prime', '2027-06-15'), dateReelle: '2027-06-18', montant: E('1 200,00'), libelle: 'Prime' }]);
    const final = sansDoublon(corriges);
    expect(final.rapprochements).toEqual([]);
    const juin = periodeDu(final, '2027-06-01');
    expect(juin.revenus).toBe(E('3 200,00'));
    expect(juin.aVerifier).toBe(false);
    expect(juin.resteLibre).toBe(E('2 100,00'));
    const ligne = juin.lignes.find((l) => l.regleId === 'prime');
    expect(ligne).toMatchObject({ etat: 'recu-paye', montantCompte: E('1 200,00'), datesReelles: ['2027-06-18'] });
  });

  it('confirmer « c\'est une autre rentrée » (cle: null) est un choix visible de l\'utilisateur : les deux comptent, plus d\'alerte, jamais redemandé', () => {
    const f = prevuEtSaisi();
    const confirme = appliquerRapprochements(f, [{ type: 'rentree', reference: 'prime-saisie', cle: null }]);
    expect(confirme.elementsDistincts).toEqual(['prime-saisie']);
    expect(confirme.rentreesOccasionnelles).toHaveLength(1);
    const final = sansDoublon(confirme);
    expect(final.rapprochements).toEqual([]);
    const juin = periodeDu(final, '2027-06-01');
    expect(juin.aVerifier).toBe(false);
    expect(juin.revenus).toBe(E('4 400,00')); // la prime prévue ET une autre rentrée : décidé par l'utilisateur
    // Appliquer deux fois la même confirmation ne change rien (pas de doublon dans la liste).
    expect(appliquerRapprochements(confirme, [{ type: 'rentree', reference: 'prime-saisie', cle: null }]).elementsDistincts).toEqual(['prime-saisie']);
  });

  it('prime reçue plus petite que prévue (1 100 € pour 1 200 €) : proposée mais pas suggérée ; rattachée avec « c\'est complet » elle compte 1 100 €', () => {
    const f = faits({ regles: [salaire, loyer, prime], rentreesOccasionnelles: [rentree('prime-saisie', '2027-06-18', E('1 100,00'))] });
    const resultat = sansDoublon(f);
    expect(resultat.rapprochements[0]).toMatchObject({ type: 'rentree', suggestion: null });
    expect(resultat.rapprochements[0]?.candidats.map((c) => c.cle)).toEqual([cleEcheance('prime', '2027-06-15')]);
    expect(periodeDu(resultat, '2027-06-01').resteLibre).toBeNull();
    const corriges = appliquerRapprochements(f, [{ type: 'rentree', reference: 'prime-saisie', cle: cleEcheance('prime', '2027-06-15'), complete: true }]);
    const final = sansDoublon(corriges);
    expect(final.rapprochements).toEqual([]);
    const juin = periodeDu(final, '2027-06-01');
    expect(juin.revenus).toBe(E('3 100,00'));
    expect(juin.resteLibre).toBe(E('2 000,00'));
  });

  it('13ᵉ mois prévu le 15 décembre puis saisi le 20 décembre (2 150 € pour 2 000 €) : même doute, même traitement', () => {
    const f = faits({ regles: [salaire, loyer, treizieme], rentreesOccasionnelles: [rentree('treizieme-saisi', '2027-12-20', E('2 150,00'), '13ᵉ mois')] });
    const resultat = sansDoublon(f);
    const decembre = periodeDu(resultat, '2027-12-01');
    expect(decembre.aVerifier).toBe(true);
    expect(decembre.resteLibre).toBeNull();
    expect(resultat.rapprochements).toMatchObject([{ type: 'rentree', reference: 'treizieme-saisi', suggestion: null }]);
    // Le 13ᵉ mois est le candidat le plus proche (5 jours) ; le salaire, à montant voisin, est aussi à moins de 45 jours : aucune devinette.
    expect(resultat.rapprochements[0]?.candidats.map((c) => c.cle)).toEqual([cleEcheance('treizieme', '2027-12-15'), cleEcheance('salaire', '2027-12-28'), cleEcheance('salaire', '2027-11-28')]);
    // Le choix de l'utilisateur : rattachée, la ligne du 13ᵉ mois compte le plus grand du prévu et du reçu (2 150 €), jamais les deux.
    const corriges = appliquerRapprochements(f, [{ type: 'rentree', reference: 'treizieme-saisi', cle: cleEcheance('treizieme', '2027-12-15') }]);
    const final = sansDoublon(corriges);
    expect(periodeDu(final, '2027-12-01').revenus).toBe(E('4 150,00'));
    expect(periodeDu(final, '2027-12-01').aVerifier).toBe(false);
  });

  it('prime prévue d\'un montant INCONNU : le doute ne peut pas être écarté par le montant, la saisie est quand même proposée', () => {
    const inconnue = regle('prime', 'revenu', 'Prime', 0, { type: 'irreguliere', dates: [{ date: '2027-06-15', montant: null }] });
    const f = faits({ regles: [salaire, loyer, inconnue], rentreesOccasionnelles: [rentree('prime-saisie', '2027-06-18', E('777,00'))] });
    const resultat = sansDoublon(f);
    expect(resultat.rapprochements).toHaveLength(1);
    expect(resultat.rapprochements[0]?.suggestion).toBeNull(); // jamais de suggestion sans montant connu
    expect(periodeDu(resultat, '2027-06-01').resteLibre).toBeNull();
  });
});

describe('moteur — charge payée et saisie « non prévue » alors qu\'une échéance l\'attend (K13)', () => {
  const loyerPaye = (): FaitsMoteur => faits({ regles: [salaire, loyer], versements: [charge('loyer-payé', '2027-03-06', E('1 100,00'), 'Loyer de mars')] });

  it('le loyer prévu le 5 mars ET le même loyer saisi à la main le 6 : danger signalé, aucun reste libre trompeur, rattachement suggéré', () => {
    const f = loyerPaye();
    const resultat = sansDoublon(f);
    const mars = periodeDu(resultat, '2027-03-01');
    expect(mars.charges).toBe(E('2 200,00')); // le danger est réel
    expect(mars.aVerifier).toBe(true);
    expect(mars.resteLibre).toBeNull();
    expect(mars.incoherences.map((i) => i.code)).toEqual(['K13']);
    expect(resultat.rapprochements).toMatchObject([
      { type: 'versement', motif: 'saisie-sans-rattachement', reference: 'loyer-payé', suggestion: cleEcheance('loyer', '2027-03-05') },
    ]);
    // Les deux échéances voisines libres sont proposées (celle du 5 mars, la plus proche, puis celle du 5 avril).
    expect(resultat.rapprochements[0]?.candidats.map((c) => c.cle)).toEqual([cleEcheance('loyer', '2027-03-05'), cleEcheance('loyer', '2027-04-05')]);
    // Les périodes voisines concernées par le doute sont signalées aussi : avril pourrait être « le loyer payé d'avance ».
    expect(periodeDu(resultat, '2027-04-01').incoherences.map((i) => i.code)).toEqual(['K13']);
    expect(periodeDu(resultat, '2027-02-01').aVerifier).toBe(false);
  });

  it('appliquer la suggestion : le loyer de mars est une seule ligne payée le 6 mars ; février redevient calculable', () => {
    const f = loyerPaye();
    const resultat = sansDoublon(f);
    const corriges = appliquerRapprochements(f, [{ type: 'versement', reference: 'loyer-payé', cle: resultat.rapprochements[0]?.suggestion ?? null }]);
    const final = sansDoublon(corriges);
    expect(final.rapprochements).toEqual([]);
    const mars = periodeDu(final, '2027-03-01');
    expect(mars.charges).toBe(E('1 100,00'));
    expect(mars.lignes.find((l) => l.regleId === 'loyer')).toMatchObject({ etat: 'recu-paye', datesReelles: ['2027-03-06'] });
    expect(periodeDu(final, '2027-02-01').resteLibre).toBe(E('900,00'));
  });

  it('un loyer vraiment distinct (« c\'est un autre paiement ») se confirme : il compte en plus, sans alerte ni nouvelle question', () => {
    const f = loyerPaye();
    const confirme = appliquerRapprochements(f, [{ type: 'versement', reference: 'loyer-payé', cle: null }]);
    expect(confirme.elementsDistincts).toEqual(['loyer-payé']);
    const final = sansDoublon(confirme);
    expect(final.rapprochements).toEqual([]);
    expect(periodeDu(final, '2027-03-01').charges).toBe(E('2 200,00'));
    expect(periodeDu(final, '2027-03-01').aVerifier).toBe(false);
  });

  it('la déclaration « non versé » ou un versement déjà rattaché rend l\'échéance non candidate : aucun doute à lever', () => {
    const nonVerse = faits({
      regles: [salaire, loyer],
      versements: [charge('loyer-payé', '2027-03-06', E('1 100,00'))],
      statuts: [
        { cle: cleEcheance('loyer', '2027-02-05'), nonVerse: true },
        { cle: cleEcheance('loyer', '2027-03-05'), nonVerse: true },
        { cle: cleEcheance('loyer', '2027-04-05'), nonVerse: true },
      ],
    });
    expect(sansDoublon(nonVerse).rapprochements).toEqual([]);
    const dejaPaye = faits({
      regles: [salaire, loyer],
      versements: [
        { id: 'v-mars', echeanceCle: cleEcheance('loyer', '2027-03-05'), dateReelle: '2027-03-05', montant: E('1 100,00') },
        { id: 'v-fev', echeanceCle: cleEcheance('loyer', '2027-02-05'), dateReelle: '2027-02-05', montant: E('1 100,00') },
        { id: 'v-avr', echeanceCle: cleEcheance('loyer', '2027-04-05'), dateReelle: '2027-04-05', montant: E('1 100,00') },
        charge('loyer-payé', '2027-03-06', E('1 100,00')),
      ],
    });
    expect(sansDoublon(dejaPaye).rapprochements).toEqual([]);
  });
});

describe('moteur — aucune fausse alerte : seules les saisies qui ressemblent VRAIMENT à une échéance libre sont proposées', () => {
  it('un petit cadeau, une rentrée éloignée de plus de 45 jours, une autre personne, une charge pour un revenu : aucun doute', () => {
    const couple: RegleRecurrente[] = [
      mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26, { personne: 'Alice' }),
      mensuelle('bob', 'revenu', 'Salaire de Bob', E('1 500,00'), 31, { personne: 'Bob' }),
      loyer,
      regle('prime-bob', 'revenu', 'Prime de Bob', E('1 200,00'), { type: 'irreguliere', dates: [{ date: '2027-06-15' }] }, { personne: 'Bob' }),
    ];
    const cas: Record<string, Partial<FaitsMoteur>> = {
      'petit cadeau de 50 € près de la prime': { rentreesOccasionnelles: [rentree('cadeau', '2027-06-16', E('50,00'), 'Cadeau')] },
      'même montant mais 60 jours plus tard': { rentreesOccasionnelles: [rentree('tard', '2027-08-14', E('1 200,00'))] },
      'prime d\'Alice (pas de Bob)': { rentreesOccasionnelles: [rentree('prime-alice', '2027-06-16', E('1 200,00'), 'Prime', 'Alice')] },
      'une charge de 1 200 € (un revenu ne double pas une charge)': { versements: [charge('achat', '2027-06-16', E('1 200,00'), 'Réparation', 'Bob')] },
    };
    // Charge de 1 200 € hors loyer (1 100 € le 5) : 9 % d'écart mais à 11 jours du 5 juillet… voir le dernier cas.
    for (const [nom, supplement] of Object.entries(cas)) {
      if (nom.startsWith('une charge')) {
        continue;
      }
      const resultat = sansDoublon(faits({ regles: couple, ...supplement }));
      expect(resultat.rapprochements, nom).toEqual([]);
      expect(resultat.periodes.every((p) => !p.aVerifier), nom).toBe(true);
    }
    // Une charge de 1 200 € près du loyer de 1 100 € (9 %, 11 jours avant le 5 juillet) : doute légitime sur le LOYER seulement.
    const reparation = sansDoublon(faits({ regles: couple, versements: [charge('achat', '2027-06-24', E('1 200,00'), 'Réparation', 'Bob')] }));
    expect(reparation.rapprochements.map((r) => r.candidats.map((c) => c.regleId))).toEqual([['loyer', 'loyer']]);
  });

  it('une saisie est comparée aux échéances de MÊME nature seulement : un revenu de 1 100 € le 5 ne ressemble pas au loyer', () => {
    const f = faits({ regles: [salaire, loyer], rentreesOccasionnelles: [rentree('vente', '2027-03-05', E('1 100,00'), 'Vente d\'un vélo')] });
    expect(sansDoublon(f).rapprochements).toEqual([]);
  });

  it('un montant « approximatif » tolère 40 % (un salaire estimé 1 900 € et 2 500 € reçus) ; un montant exact 15 %', () => {
    const approximatif = faits({
      regles: [mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26, { precision: 'approximatif' }), loyer],
      rentreesOccasionnelles: [rentree('paie', '2027-03-27', E('2 500,00'), 'Paie de mars')],
    });
    expect(sansDoublon(approximatif).rapprochements.map((r) => r.reference)).toEqual(['paie']);
    const exact = faits({
      regles: [mensuelle('alice', 'revenu', 'Salaire d\'Alice', E('1 900,00'), 26), loyer],
      rentreesOccasionnelles: [rentree('paie', '2027-03-27', E('2 500,00'), 'Paie de mars')],
    });
    expect(sansDoublon(exact).rapprochements).toEqual([]);
  });
});

describe('moteur — la détection ne dépend ni de l\'ordre des faits, ni de la durée demandée, ni du profil', () => {
  const f = (): FaitsMoteur =>
    faits({
      regles: [salaire, loyer, prime],
      rentreesOccasionnelles: [rentree('prime-saisie', '2027-06-18', E('1 200,00')), rentree('autre', '2027-09-02', E('30,00'), 'Cadeau')],
      versements: [charge('loyer-payé', '2027-03-06', E('1 100,00'))],
    });

  it('même résultat dans n\'importe quel ordre des règles, des rentrées et des versements', () => {
    const base = f();
    const melange: FaitsMoteur = {
      ...base,
      regles: [...base.regles].reverse(),
      rentreesOccasionnelles: [...(base.rentreesOccasionnelles ?? [])].reverse(),
      versements: [...(base.versements ?? [])].reverse(),
    };
    expect(calculerBilans(melange, options)).toEqual(calculerBilans(base, options));
  });

  it('même résultat pour une période, que le calcul s\'arrête en juin ou en décembre', () => {
    const court = calculerBilans(f(), { ...options, jusquau: '2027-06-30' });
    const long = calculerBilans(f(), { ...options, jusquau: '2027-12-31' });
    for (const debut of ['2027-03-01', '2027-06-01']) {
      expect(periodeDu(court, debut)).toEqual(periodeDu(long, debut));
    }
    expect(court.rapprochements.map((r) => r.reference)).toEqual(['prime-saisie', 'loyer-payé']);
  });

  it('une saisie confirmée comme distincte par erreur d\'identifiant (inconnu) ne masque rien d\'autre', () => {
    const confirme: FaitsMoteur = { ...f(), elementsDistincts: ['inconnu'] };
    expect(calculerBilans(confirme, options).rapprochements.map((r) => r.reference)).toEqual(['prime-saisie', 'loyer-payé']);
  });
});
