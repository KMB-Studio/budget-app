import { describe, expect, it } from 'vitest';
import {
  appliquerRapprochements,
  calculerBilans,
  cleEcheance,
  ErreurMoteur,
  proposerRapprochements,
  type BilanPeriode,
  type FaitsMoteur,
  type Ligne,
  type RegleRecurrente,
  type ResultatMoteur,
} from '../../../src/engine/index';
import { E, faits, mensuelle, periodeDu, regle } from './aides';
import { verifierInvariants } from './invariants';

// Vérification n° 2 demandée par le propriétaire : « sécuriser la modification des dates d'échéance et le rattachement des
// versements existants, sans faire reposer cette sécurité uniquement sur la future interface ».
// Le moteur lui-même (1) détecte l'argent qui risque d'être compté deux fois, (2) propose les rattachements sans jamais les
// faire tout seul, (3) permet de déplacer UNE échéance sans changer sa clé, (4) donne le même résultat quelle que soit la durée.

const options = { jusquau: '2027-03-31', budgetsReserves: 0 };

function lignes(bilan: BilanPeriode): Ligne[] {
  return bilan.lignes;
}

function figer<T>(valeur: T): T {
  return Object.freeze(JSON.parse(JSON.stringify(valeur))) as T;
}

/** Janvier et février payés (loyer le 5), puis l'utilisateur change la date de la règle : loyer le 10, dès le 1er janvier. */
function loyerDeplace(): { avant: FaitsMoteur; apres: FaitsMoteur } {
  const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
  const loyerLe5 = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5);
  const versements = [
    { id: 'v-janvier', echeanceCle: cleEcheance('loyer', '2027-01-05'), dateReelle: '2027-01-05', montant: E('1 100,00') },
    { id: 'v-fevrier', echeanceCle: cleEcheance('loyer', '2027-02-05'), dateReelle: '2027-02-05', montant: E('1 100,00') },
  ];
  const statuts = [
    { cle: cleEcheance('loyer', '2027-01-05'), complete: true },
    { cle: cleEcheance('loyer', '2027-02-05'), complete: true },
  ];
  const avant = faits({ regles: [salaire, loyerLe5], versements, statuts });
  const loyerLe10 = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 10);
  const apres: FaitsMoteur = { ...avant, regles: [salaire, loyerLe10] };
  return { avant, apres };
}

describe('moteur — changer la date d\'une règle déjà payée ne compte jamais deux fois le même argent (K12)', () => {
  it('référence : avant le changement de date, chaque loyer est une seule ligne, payée', () => {
    const { avant } = loyerDeplace();
    const resultat = calculerBilans(avant, options);
    expect(verifierInvariants(avant, resultat)).toEqual([]);
    expect(resultat.rapprochements).toEqual([]);
    for (const debut of ['2027-01-01', '2027-02-01']) {
      expect(periodeDu(resultat, debut).charges).toBe(E('1 100,00'));
      expect(periodeDu(resultat, debut).resteLibre).toBe(E('900,00'));
    }
  });

  it('après le changement de date : le moteur voit le danger (deux lignes pour un seul loyer), refuse tout reste libre et propose le rattachement', () => {
    const { apres } = loyerDeplace();
    const resultat = calculerBilans(apres, options);
    expect(verifierInvariants(apres, resultat)).toEqual([]);

    // Le danger est réel : le loyer payé (non prévu) ET le loyer attendu à sa nouvelle date sont dans la période.
    const janvier = periodeDu(resultat, '2027-01-01');
    expect(lignes(janvier).filter((l) => l.nature === 'charge')).toHaveLength(2);
    expect(janvier.charges).toBe(E('2 200,00'));

    // … mais jamais présenté comme fiable : période « à vérifier », aucun reste libre, résultat insuffisant.
    for (const debut of ['2027-01-01', '2027-02-01']) {
      const bilan = periodeDu(resultat, debut);
      expect(bilan.aVerifier).toBe(true);
      expect(bilan.incoherences.map((i) => i.code)).toContain('K12');
      expect(bilan.resteLibre).toBeNull();
      expect(bilan.fiabilite).toBe('insuffisant');
    }
    // Mars n'a rien d'orphelin : il reste calculé.
    expect(periodeDu(resultat, '2027-03-01').aVerifier).toBe(false);

    // Les propositions : une pour chaque versement et chaque précision, avec l'échéance voisine la plus proche.
    const versements = resultat.rapprochements.filter((r) => r.type === 'versement');
    expect(versements.map((r) => [r.reference, r.suggestion])).toEqual([
      ['v-fevrier', cleEcheance('loyer', '2027-02-10')],
      ['v-janvier', cleEcheance('loyer', '2027-01-10')],
    ]);
    expect(versements.find((r) => r.reference === 'v-janvier')?.candidats).toEqual([
      { cle: cleEcheance('loyer', '2027-01-10'), regleId: 'loyer', dateNominale: '2027-01-10', ecartEnJours: 5, ecartDateReelleEnJours: 5, eloigne: false },
    ]);
    // Février hésite entre deux voisines (le 10 janvier est libre) : la plus proche est suggérée parce qu'elle l'est nettement.
    expect(versements.find((r) => r.reference === 'v-fevrier')?.candidats.map((c) => c.cle)).toEqual([
      cleEcheance('loyer', '2027-02-10'),
      cleEcheance('loyer', '2027-01-10'),
    ]);
    expect(resultat.rapprochements.filter((r) => r.type === 'statut')).toHaveLength(2);
    expect(resultat.anomalies.filter((a) => a.code === 'versement-a-rapprocher')).toHaveLength(2);
    expect(proposerRapprochements(apres, options)).toEqual(resultat.rapprochements);
  });

  it('appliquer les suggestions : plus aucune alerte, chaque loyer est une seule ligne payée, rien ne change dans les faits reçus', () => {
    const { apres } = loyerDeplace();
    const gelee = figer(apres);
    const resultat = calculerBilans(gelee, options);
    const choix = resultat.rapprochements.map((r) => ({ type: r.type, reference: r.reference, cle: r.suggestion }));
    expect(choix.every((c) => c.cle !== null)).toBe(true);
    const corriges = appliquerRapprochements(gelee, choix);
    expect(gelee).toEqual(apres); // les faits d'origine ne sont jamais modifiés
    const final = calculerBilans(corriges, options);
    expect(verifierInvariants(corriges, final)).toEqual([]);
    expect(final.rapprochements).toEqual([]);
    for (const debut of ['2027-01-01', '2027-02-01', '2027-03-01']) {
      const bilan = periodeDu(final, debut);
      expect(bilan.aVerifier).toBe(false);
      expect(bilan.charges).toBe(E('1 100,00'));
      expect(bilan.resteLibre).toBe(E('900,00'));
    }
    // Les versements gardent leur date réelle et leur montant ; seule la clé a changé.
    const janvier = periodeDu(final, '2027-01-01').lignes.find((l) => l.regleId === 'loyer');
    expect(janvier?.id).toBe(cleEcheance('loyer', '2027-01-10'));
    expect(janvier?.datesReelles).toEqual(['2027-01-05']);
    expect(janvier?.etat).toBe('recu-paye');
    expect(final.anomalies.filter((a) => a.code === 'echeance-introuvable')).toEqual([]);
  });

  it('détacher un versement (« non prévu ») est un choix visible : il garde sa nature, la période n\'est plus à vérifier, il n\'y a plus d\'orphelin', () => {
    const { apres } = loyerDeplace();
    const resultat = calculerBilans(apres, options);
    const choix = resultat.rapprochements.filter((r) => r.type === 'versement').map((r) => ({ type: r.type, reference: r.reference, cle: null }));
    const detaches = appliquerRapprochements(apres, choix);
    expect(detaches.versements?.every((v) => v.echeanceCle === null && v.nature === 'charge')).toBe(true);
    const final = calculerBilans(detaches, options);
    expect(verifierInvariants(detaches, final)).toEqual([]);
    expect(final.rapprochements.filter((r) => r.type === 'versement')).toEqual([]);
    // Le choix est de l'utilisateur et il est visible : ces paiements sont désormais SÉPARÉS des loyers attendus.
    expect(periodeDu(final, '2027-01-01').aVerifier).toBe(false);
    expect(periodeDu(final, '2027-01-01').charges).toBe(E('2 200,00'));
    expect(periodeDu(final, '2027-01-01').lignes.filter((l) => l.origine === 'non-prevue')).toHaveLength(1);
  });

  it('le « c\'est complet » suit son versement : la somme payée (inférieure au prévu) reste comptée telle quelle après le rattachement', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const avant = faits({
      regles: [salaire, mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5)],
      versements: [{ id: 'v-janvier', echeanceCle: cleEcheance('loyer', '2027-01-05'), dateReelle: '2027-01-05', montant: E('1 050,00') }],
      statuts: [{ cle: cleEcheance('loyer', '2027-01-05'), complete: true }],
    });
    const apres: FaitsMoteur = { ...avant, regles: [salaire, mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 10)] };
    // Seul le versement est rattaché : sa précision « c'est complet » l'accompagne automatiquement.
    const corriges = appliquerRapprochements(apres, [{ type: 'versement', reference: 'v-janvier', cle: cleEcheance('loyer', '2027-01-10') }]);
    expect(corriges.statuts?.map((st) => st.cle)).toEqual([cleEcheance('loyer', '2027-01-10')]);
    const final = calculerBilans(corriges, options);
    expect(periodeDu(final, '2027-01-01').charges).toBe(E('1 050,00'));
    expect(periodeDu(final, '2027-01-01').lignes.find((l) => l.regleId === 'loyer')?.etat).toBe('recu-paye');
  });

  it('appliquer ne rattache que ce que l\'utilisateur a choisi : un choix partiel laisse le reste « à vérifier »', () => {
    const { apres } = loyerDeplace();
    const partiel = appliquerRapprochements(apres, [
      { type: 'versement', reference: 'v-janvier', cle: cleEcheance('loyer', '2027-01-10') },
      { type: 'statut', reference: cleEcheance('loyer', '2027-01-05'), cle: cleEcheance('loyer', '2027-01-10') },
    ]);
    const final = calculerBilans(partiel, options);
    expect(periodeDu(final, '2027-01-01').aVerifier).toBe(false);
    expect(periodeDu(final, '2027-02-01').aVerifier).toBe(true);
  });

  it('refus nets : versement ou précision inconnus, règle inconnue, précision déjà présente sur la cible', () => {
    const { apres } = loyerDeplace();
    expect(() => appliquerRapprochements(apres, [{ type: 'versement', reference: 'inconnu', cle: cleEcheance('loyer', '2027-01-10') }])).toThrow(ErreurMoteur);
    expect(() => appliquerRapprochements(apres, [{ type: 'versement', reference: 'v-janvier', cle: 'regle-inconnue@2027-01-10' }])).toThrow(ErreurMoteur);
    expect(() => appliquerRapprochements(apres, [{ type: 'statut', reference: 'inconnu@2027-01-05', cle: cleEcheance('loyer', '2027-01-10') }])).toThrow(ErreurMoteur);
    expect(() => appliquerRapprochements(apres, [{ type: 'statut', reference: cleEcheance('loyer', '2027-01-05'), cle: null }])).toThrow(ErreurMoteur);
    const deuxPrecisions = appliquerRapprochements(apres, [{ type: 'statut', reference: cleEcheance('loyer', '2027-01-05'), cle: cleEcheance('loyer', '2027-01-10') }]);
    expect(() => appliquerRapprochements(deuxPrecisions, [{ type: 'statut', reference: cleEcheance('loyer', '2027-02-05'), cle: cleEcheance('loyer', '2027-01-10') }])).toThrow(ErreurMoteur);
  });

  it('un rattachement vers une clé qui n\'existe pas n\'est pas accepté en silence : le calcul suivant le signale de nouveau', () => {
    const { apres } = loyerDeplace();
    const faux = appliquerRapprochements(apres, [{ type: 'versement', reference: 'v-janvier', cle: cleEcheance('loyer', '2027-01-20') }]);
    const resultat = calculerBilans(faux, options);
    expect(resultat.anomalies.some((a) => a.code === 'echeance-introuvable' && a.versementId === 'v-janvier')).toBe(true);
    expect(resultat.rapprochements.some((r) => r.reference === 'v-janvier')).toBe(true);
    expect(periodeDu(resultat, '2027-01-01').resteLibre).toBeNull();
  });

  it('une règle terminée dont la dernière échéance est déjà payée (aucune voisine libre) : le versement orphelin reste compté une fois, sans alerte inutile', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const credit = mensuelle('credit', 'credit', 'Crédit', E('300,00'), 10, { derniereEcheance: '2027-02-10' });
    const f = faits({
      regles: [salaire, credit],
      versements: [
        { id: 'v-fevrier', echeanceCle: cleEcheance('credit', '2027-02-10'), dateReelle: '2027-02-10', montant: E('300,00') },
        { id: 'v-mars', echeanceCle: cleEcheance('credit', '2027-03-10'), dateReelle: '2027-03-10', montant: E('300,00') },
      ],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.rapprochements).toEqual([]);
    expect(periodeDu(resultat, '2027-03-01').aVerifier).toBe(false);
    expect(periodeDu(resultat, '2027-03-01').lignes.filter((l) => l.versementIds.includes('v-mars'))).toHaveLength(1);
    expect(resultat.anomalies.some((a) => a.code === 'echeance-introuvable')).toBe(true);
  });

  it('une règle terminée dont la dernière échéance n\'est PAS payée : le paiement orphelin est signalé (il pourrait la régler), jamais compté deux fois en silence', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const credit = mensuelle('credit', 'credit', 'Crédit', E('300,00'), 10, { derniereEcheance: '2027-02-10' });
    const f = faits({
      regles: [salaire, credit],
      versements: [{ id: 'v-mars', echeanceCle: cleEcheance('credit', '2027-03-10'), dateReelle: '2027-03-10', montant: E('300,00') }],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.rapprochements.map((r) => [r.reference, r.suggestion])).toEqual([['v-mars', cleEcheance('credit', '2027-02-10')]]);
    expect(periodeDu(resultat, '2027-03-01').resteLibre).toBeNull();
    expect(periodeDu(resultat, '2027-02-01').resteLibre).toBeNull();
  });

  it('une règle supprimée : le versement devient « non prévu », compté une fois, signalé par une anomalie, sans fausse alerte de double comptage', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const f = faits({
      regles: [salaire],
      versements: [{ id: 'v-ancien', echeanceCle: cleEcheance('regle-supprimee', '2027-02-10'), dateReelle: '2027-02-10', montant: E('75,00'), nature: 'charge' }],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.rapprochements).toEqual([]);
    expect(periodeDu(resultat, '2027-02-01').charges).toBe(E('75,00'));
    expect(resultat.anomalies.some((a) => a.code === 'echeance-introuvable')).toBe(true);
  });
});

describe('moteur — « jour approximatif » précisé : les versements déjà rattachés sont retrouvés', () => {
  function edf(jourConnu: boolean): RegleRecurrente {
    return {
      id: 'edf',
      nature: 'charge',
      libelle: 'EDF',
      versions: [
        {
          dateEffet: '2020-01-01',
          montant: E('90,00'),
          precision: 'approximatif',
          frequence: { type: 'mensuelle', ancrage: jourConnu ? '2020-01-17' : '2020-01-01' },
          ...(jourConnu ? {} : { jourInconnu: true }),
        },
      ],
    };
  }
  const versement = { id: 'v-edf', echeanceCle: cleEcheance('edf', '2027-03-01'), dateReelle: '2027-03-17', montant: E('93,40') };

  it('le jour précisé change la clé : le versement devient orphelin, le moteur propose la nouvelle échéance', () => {
    const avant = faits({ regles: [edf(false)], versements: [versement], statuts: [{ cle: versement.echeanceCle, complete: true }] });
    const sain = calculerBilans(avant, options);
    expect(periodeDu(sain, '2027-03-01').lignes[0]?.jourApproximatif).toBe(true);
    expect(sain.rapprochements).toEqual([]);

    const apres: FaitsMoteur = { ...avant, regles: [edf(true)] };
    const resultat = calculerBilans(apres, options);
    expect(periodeDu(resultat, '2027-03-01').resteLibre).toBeNull();
    // Deux échéances voisines (17 février : 12 jours de l'ancienne date ; 17 mars : 16 jours, mais le jour du paiement) :
    // les deux signaux ne s'accordent pas, donc AUCUNE suggestion. Le moteur ne devine pas.
    const proposition = resultat.rapprochements.find((r) => r.reference === 'v-edf');
    expect(proposition?.suggestion).toBeNull();
    expect(proposition?.candidats.map((c) => [c.cle, c.ecartEnJours, c.ecartDateReelleEnJours])).toEqual([
      [cleEcheance('edf', '2027-02-17'), 12, 28],
      [cleEcheance('edf', '2027-03-17'), 16, 0],
    ]);

    const corriges = appliquerRapprochements(apres, [
      { type: 'versement', reference: 'v-edf', cle: cleEcheance('edf', '2027-03-17') },
      { type: 'statut', reference: cleEcheance('edf', '2027-03-01'), cle: cleEcheance('edf', '2027-03-17') },
    ]);
    const final = calculerBilans(corriges, options);
    expect(final.rapprochements).toEqual([]);
    expect(periodeDu(final, '2027-03-01').charges).toBe(E('93,40'));
    expect(periodeDu(final, '2027-03-01').lignes.filter((l) => l.regleId === 'edf')).toHaveLength(1);
  });

  it('sans changer la règle : « cette échéance-ci tombe le 17 » garde la clé, donc le versement reste rattaché (aucun orphelin possible)', () => {
    const f = faits({
      regles: [edf(false)],
      versements: [versement],
      statuts: [{ cle: versement.echeanceCle, complete: true, dateNominale: '2027-03-17' }],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.rapprochements).toEqual([]);
    const ligne = periodeDu(resultat, '2027-03-01').lignes.find((l) => l.regleId === 'edf');
    expect(ligne?.id).toBe(cleEcheance('edf', '2027-03-01'));
    expect(ligne?.dateNominale).toBe('2027-03-17');
    expect(ligne?.dateNominaleInitiale).toBe('2027-03-01');
    expect(ligne?.jourApproximatif).toBe(false);
    expect(ligne?.etat).toBe('recu-paye');
    expect(periodeDu(resultat, '2027-03-01').charges).toBe(E('93,40'));
  });
});

describe('moteur — déplacer UNE échéance (même clé, autre date)', () => {
  const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
  const loyer = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 31);

  it('le loyer du 31 janvier passé au 2 février : il change de période, une seule fois, avec son versement', () => {
    const cle = cleEcheance('loyer', '2027-01-31');
    const f = faits({
      regles: [salaire, loyer],
      versements: [{ id: 'v1', echeanceCle: cle, dateReelle: '2027-02-02', montant: E('1 100,00') }],
      statuts: [{ cle, complete: true, dateNominale: '2027-02-02' }],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(periodeDu(resultat, '2027-01-01').lignes.some((l) => l.id === cle)).toBe(false);
    const fevrier = periodeDu(resultat, '2027-02-01');
    expect(fevrier.lignes.filter((l) => l.id === cle)).toHaveLength(1);
    expect(fevrier.lignes.filter((l) => l.regleId === 'loyer')).toHaveLength(2); // le 2 février (déplacé) et le 28 février
    // Sur la durée, le total des loyers est exactement celui des échéances : rien de perdu, rien de doublé.
    const total = resultat.periodes.reduce((somme, b) => somme + b.charges, 0);
    expect(total).toBe(3 * E('1 100,00'));
  });

  it('sans déplacement, le même loyer reste dans sa période (la clé et le résultat ne changent pas)', () => {
    const cle = cleEcheance('loyer', '2027-01-31');
    const f = faits({
      regles: [salaire, loyer],
      versements: [{ id: 'v1', echeanceCle: cle, dateReelle: '2027-02-02', montant: E('1 100,00') }],
      statuts: [{ cle, complete: true }],
    });
    const resultat = calculerBilans(f, options);
    expect(periodeDu(resultat, '2027-01-01').lignes.find((l) => l.id === cle)?.recuHorsPeriode).toBe(true);
    expect(periodeDu(resultat, '2027-01-01').lignes.find((l) => l.id === cle)?.dateNominaleInitiale).toBeNull();
  });

  it('déplacer au même jour ne change rien ; déplacer avant le début du suivi : l\'échéance n\'est pas préparée (R2.7), signalée, jamais perdue en silence', () => {
    const cle = cleEcheance('loyer', '2027-01-31');
    const memeJour = calculerBilans(faits({ regles: [salaire, loyer], statuts: [{ cle, dateNominale: '2027-01-31' }] }), options);
    expect(memeJour.periodes.map((b) => b.charges)).toEqual(calculerBilans(faits({ regles: [salaire, loyer] }), options).periodes.map((b) => b.charges));

    const f = faits({
      regles: [salaire, loyer],
      debutSuivi: '2027-01-15',
      statuts: [{ cle, dateNominale: '2027-01-10' }],
      versements: [{ id: 'v1', echeanceCle: cle, dateReelle: '2027-01-12', montant: E('1 100,00') }],
    });
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    expect(resultat.anomalies.some((a) => a.code === 'echeance-hors-periodes')).toBe(true);
    expect(resultat.versementsHorsPeriodes.map((v) => v.id)).toEqual(['v1']); // le versement est conservé, jamais perdu
  });

  it('une date déplacée invalide est refusée', () => {
    const cle = cleEcheance('loyer', '2027-01-31');
    expect(() => calculerBilans(faits({ regles: [salaire, loyer], statuts: [{ cle, dateNominale: '2027-02-30' }] }), options)).toThrow(ErreurMoteur);
  });
});

describe('moteur — le résultat d\'une période ne dépend jamais de la durée demandée', () => {
  const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
  const assurance = regle('assurance', 'charge', 'Assurance annuelle', E('600,00'), { type: 'annuelle', ancrage: '2026-04-15' });

  /** Tout ce qui décrit une période, sauf les avertissements qui regardent la période voisine (A6). */
  function essentiel(bilan: BilanPeriode): unknown {
    return {
      periode: bilan.periode,
      lignes: bilan.lignes,
      revenus: bilan.revenus,
      charges: bilan.charges,
      resteLibre: bilan.resteLibre,
      manques: bilan.manques,
      incoherences: bilan.incoherences,
      fiabilite: bilan.fiabilite,
    };
  }

  function memesPeriodes(court: ResultatMoteur, long: ResultatMoteur): void {
    expect(court.periodes.length).toBeGreaterThan(0);
    for (const bilan of court.periodes) {
      const autre = long.periodes.find((p) => p.periode.debut === bilan.periode.debut);
      expect(autre, `période ${bilan.periode.debut}`).toBeDefined();
      expect(essentiel(autre as BilanPeriode), `période ${bilan.periode.debut}`).toEqual(essentiel(bilan));
    }
  }

  it('une échéance payée d\'avance, après le dernier jour calculé, est retrouvée : elle ne devient pas « non prévue » dans une durée courte', () => {
    const cle = cleEcheance('assurance', '2027-04-15');
    const f = faits({
      regles: [salaire, assurance],
      versements: [{ id: 'v-assurance', echeanceCle: cle, dateReelle: '2027-03-20', montant: E('600,00') }],
      statuts: [{ cle, complete: true }],
    });
    const court = calculerBilans(f, { jusquau: '2027-03-31', budgetsReserves: 0 });
    const long = calculerBilans(f, { jusquau: '2027-06-30', budgetsReserves: 0 });
    expect(verifierInvariants(f, court)).toEqual([]);
    expect(verifierInvariants(f, long)).toEqual([]);
    // Durée courte : le versement est conservé à part (jamais perdu), signalé, et ne fausse pas mars.
    expect(court.versementsHorsPeriodes.map((v) => v.id)).toEqual(['v-assurance']);
    expect(periodeDu(court, '2027-03-01').charges).toBe(0);
    // Durée longue : il est dans la période de sa date nominale (avril).
    expect(periodeDu(long, '2027-04-01').charges).toBe(E('600,00'));
    expect(periodeDu(long, '2027-03-01').charges).toBe(0);
    memesPeriodes(court, long);
  });

  it('avec le choix visible « à la date réelle », la période est la même quelle que soit la durée', () => {
    const cle = cleEcheance('assurance', '2027-04-15');
    const f = faits({
      regles: [salaire, assurance],
      versements: [{ id: 'v-assurance', echeanceCle: cle, dateReelle: '2027-03-20', montant: E('600,00') }],
      statuts: [{ cle, complete: true, rattachement: 'date-reelle' }],
    });
    const court = calculerBilans(f, { jusquau: '2027-03-31', budgetsReserves: 0 });
    const long = calculerBilans(f, { jusquau: '2027-06-30', budgetsReserves: 0 });
    expect(verifierInvariants(f, court)).toEqual([]);
    expect(periodeDu(court, '2027-03-01').charges).toBe(E('600,00'));
    expect(court.versementsHorsPeriodes).toEqual([]);
    expect(periodeDu(long, '2027-03-01').charges).toBe(E('600,00'));
    memesPeriodes(court, long);
  });

  it('versements orphelins : l\'alerte et les montants des périodes communes sont les mêmes pour deux durées', () => {
    const { apres } = loyerDeplace();
    const court = calculerBilans(apres, { jusquau: '2027-02-28', budgetsReserves: 0 });
    const long = calculerBilans(apres, { jusquau: '2027-12-31', budgetsReserves: 0 });
    memesPeriodes(court, long);
    expect(court.rapprochements).toEqual(long.rapprochements);
  });
});
