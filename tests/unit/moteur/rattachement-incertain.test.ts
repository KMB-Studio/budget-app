import { describe, expect, it } from 'vitest';
import {
  appliquerRapprochements,
  calculerBilans,
  cleEcheance,
  type FaitsMoteur,
  type RegleRecurrente,
} from '../../../src/engine/index';
import { E, faits, mensuelle, periodeDu, regle } from './aides';
import { verifierInvariants } from './invariants';

// Demande du propriétaire du 8 décembre 2026 : « même au-delà du rayon de 45 jours, un rattachement incertain ne doit pas produire
// un reste libre trompeur ». Une échéance voisine restée libre, même éloignée, est PROPOSÉE (jamais suggérée) tant que
// l'utilisateur n'a pas tranché ; les périodes concernées sont « à vérifier » et n'affichent aucun reste libre.

const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
const options = { jusquau: '2027-12-31', budgetsReserves: 0 };

/** Loyer mensuel le 5 jusqu'en janvier, puis TRIMESTRIEL (1 100 € le 5 de janvier, avril, juillet, octobre) dès le 1er février. */
function loyerDevenuTrimestriel(): RegleRecurrente {
  const base = regle('loyer', 'charge', 'Loyer', E('1 100,00'), { type: 'mensuelle', ancrage: '2020-01-05' });
  const version = base.versions[0]!;
  return {
    ...base,
    versions: [
      version,
      { ...version, dateEffet: '2027-02-01', frequence: { type: 'trimestrielle', ancrage: '2020-04-05' } },
    ],
  };
}

function loyerFevrierPaye(): FaitsMoteur {
  return faits({
    regles: [salaire, loyerDevenuTrimestriel()],
    versements: [
      { id: 'v-janvier', echeanceCle: cleEcheance('loyer', '2027-01-05'), dateReelle: '2027-01-05', montant: E('1 100,00') },
      { id: 'v-fevrier', echeanceCle: cleEcheance('loyer', '2027-02-05'), dateReelle: '2027-02-05', montant: E('1 100,00') },
    ],
    statuts: [
      { cle: cleEcheance('loyer', '2027-01-05'), complete: true },
      { cle: cleEcheance('loyer', '2027-02-05'), complete: true },
    ],
  });
}

describe('moteur — un rattachement incertain ne donne jamais un reste libre trompeur, même au-delà du rayon', () => {
  it('le loyer de février n\'existe plus (règle devenue trimestrielle) : la seule échéance voisine est à 59 jours, mais le doute est signalé', () => {
    const f = loyerFevrierPaye();
    const resultat = calculerBilans(f, options);
    expect(verifierInvariants(f, resultat)).toEqual([]);
    const fevrier = periodeDu(resultat, '2027-02-01');
    expect(fevrier.charges).toBe(E('1 100,00')); // le paiement est compté UNE fois en février…
    expect(periodeDu(resultat, '2027-04-01').charges).toBe(E('1 100,00')); // … et le loyer du 5 avril est attendu : peut-être le même argent
    // Jamais présenté comme fiable : février ET avril sont « à vérifier », sans reste libre.
    for (const debut of ['2027-02-01', '2027-04-01']) {
      const bilan = periodeDu(resultat, debut);
      expect(bilan.aVerifier, debut).toBe(true);
      expect(bilan.incoherences.map((i) => i.code), debut).toContain('K12');
      expect(bilan.resteLibre, debut).toBeNull();
      expect(bilan.fiabilite, debut).toBe('insuffisant');
    }
    // Les mois sans rapport restent calculés.
    expect(periodeDu(resultat, '2027-01-01').resteLibre).toBe(E('900,00'));
    expect(periodeDu(resultat, '2027-03-01').aVerifier).toBe(false);
    // La proposition : l'échéance éloignée est un CANDIDAT, jamais une SUGGESTION (aucune devinette).
    // (le versement ET la précision « c'est complet » qui l'accompagne sont proposés)
    expect(resultat.rapprochements).toMatchObject([
      { type: 'statut', motif: 'echeance-disparue', reference: cleEcheance('loyer', '2027-02-05'), suggestion: null },
      { type: 'versement', motif: 'echeance-disparue', reference: 'v-fevrier', suggestion: null },
    ]);
    for (const proposition of resultat.rapprochements) {
      expect(proposition.candidats).toMatchObject([{ cle: cleEcheance('loyer', '2027-04-05'), regleId: 'loyer', ecartEnJours: 59, eloigne: true }]);
    }
  });

  it('l\'utilisateur tranche : rattacher (même loin) fait une seule ligne payée ; détacher compte un paiement distinct, sans alerte', () => {
    const f = loyerFevrierPaye();
    const rattache = appliquerRapprochements(f, [{ type: 'versement', reference: 'v-fevrier', cle: cleEcheance('loyer', '2027-04-05') }]);
    const final = calculerBilans(rattache, options);
    expect(verifierInvariants(rattache, final)).toEqual([]);
    expect(final.rapprochements).toEqual([]); // la précision « c'est complet » suit son versement
    expect(periodeDu(final, '2027-04-01').charges).toBe(E('1 100,00'));
    expect(periodeDu(final, '2027-04-01').aVerifier).toBe(false);

    const detache = appliquerRapprochements(f, [{ type: 'versement', reference: 'v-fevrier', cle: null }]);
    const apres = calculerBilans(detache, options);
    expect(verifierInvariants(detache, apres)).toEqual([]);
    expect(apres.rapprochements.filter((r) => r.type === 'versement')).toEqual([]);
    expect(apres.periodes.every((p) => !p.aVerifier)).toBe(true);
    expect(periodeDu(apres, '2027-02-01').aVerifier).toBe(false);
    expect(periodeDu(apres, '2027-02-01').charges).toBe(E('1 100,00'));
    expect(periodeDu(apres, '2027-04-01').charges).toBe(E('1 100,00')); // deux loyers : le choix de l'utilisateur, visible
  });

  it('le résultat d\'une période ne dépend pas de la durée demandée, même pour un candidat éloigné', () => {
    const f = loyerFevrierPaye();
    const court = calculerBilans(f, { ...options, jusquau: '2027-03-31' });
    const long = calculerBilans(f, { ...options, jusquau: '2028-06-30' });
    expect(periodeDu(court, '2027-02-01')).toEqual(periodeDu(long, '2027-02-01'));
    expect(periodeDu(court, '2027-02-01').aVerifier).toBe(true);
    expect(court.rapprochements).toEqual(long.rapprochements);
  });

  it('au-delà d\'une année (366 jours) plus aucune échéance n\'est proposée : le paiement reste « non prévu », signalé par une anomalie', () => {
    const rare = regle('taxe', 'charge', 'Taxe', E('400,00'), { type: 'irreguliere', dates: [{ date: '2026-01-10' }, { date: '2029-01-10' }] });
    const dans = faits({
      regles: [salaire, rare],
      debutSuivi: '2026-01-01',
      versements: [{ id: 'v-taxe', echeanceCle: cleEcheance('taxe', '2027-01-11'), dateReelle: '2027-01-11', montant: E('400,00'), nature: 'charge' }],
    });
    // 2026-01-10 → 2027-01-11 : 366 jours, juste dans la limite : proposée.
    const proposee = calculerBilans(dans, options);
    expect(verifierInvariants(dans, proposee)).toEqual([]);
    expect(proposee.rapprochements[0]?.candidats).toMatchObject([{ cle: cleEcheance('taxe', '2026-01-10'), ecartEnJours: 366 }]);
    expect(periodeDu(proposee, '2027-01-01').resteLibre).toBeNull();
    const dehors = faits({
      regles: [salaire, rare],
      debutSuivi: '2026-01-01',
      versements: [{ id: 'v-taxe', echeanceCle: cleEcheance('taxe', '2027-01-12'), dateReelle: '2027-01-12', montant: E('400,00'), nature: 'charge' }],
    });
    const nonPrevu = calculerBilans(dehors, options);
    expect(verifierInvariants(dehors, nonPrevu)).toEqual([]);
    expect(nonPrevu.rapprochements).toEqual([]);
    expect(periodeDu(nonPrevu, '2027-01-01').charges).toBe(E('400,00'));
    expect(nonPrevu.anomalies.map((a) => a.code)).toContain('echeance-introuvable');
  });
});
