import { describe, expect, it } from 'vitest';
import {
  calculerBilans,
  cleEcheance,
  dateDuMois,
  ErreurMoteur,
  genererEcheances,
  ajouterJours,
  differenceEnJours,
  type FaitsMoteur,
  type Frequence,
  type NatureRegle,
  type OptionsCalcul,
  type RegleRecurrente,
  type ResultatMoteur,
  type StatutEcheance,
  type Versement,
} from '../../../src/engine/index';
import { E, faits, jourChoisi, mensuelle } from './aides';
import { verifierInvariants } from './invariants';

// ---------------------------------------------------------------------------------------------------------------
// Balayage des 961 combinaisons (S-210 d) : jour de période (1 à 31) × jour d'échéance (1 à 31), de 2027 à 2030.
// ---------------------------------------------------------------------------------------------------------------

describe('moteur — balayage « zéro ou deux échéances » (P3, T1)', () => {
  const COMBINAISONS_A_RISQUE = ['29/28', '30/28', '30/29', '31/28', '31/29', '31/30'];

  it('955 combinaisons donnent exactement une échéance dans chaque période ; six donnent parfois zéro ou deux ; jamais plus de deux', () => {
    let periodes = 0;
    let aZero = 0;
    let aDeux = 0;
    let uneSeule = 0;
    const irregulieres: string[] = [];
    for (let jourPeriode = 1; jourPeriode <= 31; jourPeriode += 1) {
      for (let jourEcheance = 1; jourEcheance <= 31; jourEcheance += 1) {
        const f = faits({
          regles: [mensuelle('r', 'charge', 'Loyer', E('1,00'), jourEcheance)],
          reglagesPeriode: [jourChoisi(jourPeriode)],
          debutSuivi: dateDuMois(2027, 1, jourPeriode),
        });
        const resultat = calculerBilans(f, { jusquau: '2030-12-31' });
        const nombres = resultat.periodes.map((p) => p.echeancesParRegle[0]?.nombre ?? -1);
        periodes += nombres.length;
        let irreguliere = false;
        for (const n of nombres) {
          expect(n, `${jourPeriode}/${jourEcheance}`).toBeLessThanOrEqual(2); // jamais plus de deux sur ces périodes de 28 à 31 jours
          if (n === 0) {
            aZero += 1;
            irreguliere = true;
          } else if (n === 2) {
            aDeux += 1;
            irreguliere = true;
          } else {
            uneSeule += 1;
          }
        }
        if (irreguliere) {
          irregulieres.push(`${jourPeriode}/${jourEcheance}`);
        }
        // Aucune échéance perdue ni comptée deux fois : le total est exactement celui des dates de la durée.
        const premiere = resultat.periodes[0]!.periode.debut;
        const fin = resultat.periodes[resultat.periodes.length - 1]!.periode.fin;
        const attendues = genererEcheances(f.regles[0]!, premiere, fin).length;
        expect(nombres.reduce((a, b) => a + b, 0), `${jourPeriode}/${jourEcheance}`).toBe(attendues);
        // L'avertissement A6 est présent exactement dans les périodes qui n'ont pas une seule échéance.
        for (const bilan of resultat.periodes) {
          const nombre = bilan.echeancesParRegle[0]?.nombre ?? -1;
          const a6 = bilan.avertissements.filter((a) => a.code === 'A6').length;
          expect(a6, `${jourPeriode}/${jourEcheance} ${bilan.periode.debut}`).toBe(nombre === 1 ? 0 : 1);
        }
      }
    }
    expect(periodes).toBe(46_128);
    expect(uneSeule).toBe(46_054);
    expect(aZero).toBe(37);
    expect(aDeux).toBe(37);
    expect(irregulieres).toEqual(COMBINAISONS_A_RISQUE);
    expect(31 * 31 - irregulieres.length).toBe(955);
  });

  it('mois civil : exactement une échéance par période, pour chacun des 31 jours d\'échéance, de 2027 à 2030 (et 2100)', () => {
    for (let jour = 1; jour <= 31; jour += 1) {
      for (const [debut, fin] of [['2027-01-01', '2030-12-31'], ['2099-12-01', '2101-03-31']] as const) {
        const resultat = calculerBilans(faits({ regles: [mensuelle('r', 'charge', 'Loyer', E('1,00'), jour)], debutSuivi: debut }), { jusquau: fin });
        expect(resultat.periodes.every((p) => p.echeancesParRegle[0]?.nombre === 1), `jour ${jour}`).toBe(true);
        expect(resultat.periodes.flatMap((p) => p.avertissements)).toEqual([]);
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Situations tirées au hasard (graine fixe : les tests restent reproductibles).
// ---------------------------------------------------------------------------------------------------------------

function melangeur(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

interface Tirage {
  f: FaitsMoteur;
  options: OptionsCalcul;
}

function tirage(graine: number): Tirage {
  const hasard = melangeur(graine);
  const entier = (min: number, max: number): number => min + Math.floor(hasard() * (max - min + 1));
  const choix = <T,>(liste: readonly T[]): T => liste[entier(0, liste.length - 1)]!;
  const peut = (probabilite: number): boolean => hasard() < probabilite;

  const debutSuivi = dateDuMois(2027, entier(1, 12), entier(1, 28));
  const typePeriode = choix(['mois-civil', 'jour-choisi', 'paie-a-paie'] as const);
  const regles: RegleRecurrente[] = [];
  const natures: NatureRegle[] = ['revenu', 'charge', 'credit', 'epargne'];
  const nombreDeRegles = entier(1, 6);
  for (let i = 0; i < nombreDeRegles; i += 1) {
    const frequence = ((): Frequence => {
      const ancrage = dateDuMois(2026, entier(1, 12), entier(1, 31));
      switch (entier(0, 6)) {
        case 0: return { type: 'mensuelle', ancrage };
        case 1: return { type: 'bimestrielle', ancrage };
        case 2: return { type: 'trimestrielle', ancrage };
        case 3: return { type: 'semestrielle', ancrage };
        case 4: return { type: 'annuelle', ancrage };
        case 5: return { type: 'personnalisee', chaque: entier(1, 60), unite: choix(['jours', 'semaines', 'mois'] as const), ancrage };
        default: {
          const dates = new Set<string>();
          for (let k = entier(1, 4); k > 0; k -= 1) {
            dates.add(dateDuMois(2027, entier(1, 12), entier(1, 28)));
          }
          return { type: 'irreguliere', dates: [...dates].map((date) => ({ date, ...(peut(0.3) ? { montant: entier(1, 50_000) } : {}) })) };
        }
      }
    })();
    regles.push({
      id: `r${i}`,
      nature: i === 0 ? 'revenu' : choix(natures),
      libelle: `Règle ${i}`,
      ...(peut(0.15) ? { informative: true } : {}),
      ...(peut(0.2) ? { debut: dateDuMois(2027, entier(1, 12), entier(1, 28)) } : {}),
      ...(peut(0.2) ? { derniereEcheance: dateDuMois(2027, entier(1, 12), entier(1, 28)) } : {}),
      versions: [
        {
          dateEffet: '2020-01-01',
          montant: peut(0.12) ? null : entier(0, 400_000),
          precision: peut(0.4) ? 'approximatif' : 'exact',
          frequence,
          ...(peut(0.1) ? { jourInconnu: true } : {}),
          ...(peut(0.15) ? { moisConcernes: [entier(1, 12), entier(1, 12)] } : {}),
        },
      ],
    });
  }

  const jusquau = ajouterJours(debutSuivi, entier(60, 420));
  const reglagesPeriode: FaitsMoteur['reglagesPeriode'] = [
    typePeriode === 'jour-choisi'
      ? jourChoisi(entier(1, 31))
      : typePeriode === 'paie-a-paie'
        ? { type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'r0' }
        : { type: 'mois-civil', dateEffet: '2020-01-01' },
  ];
  if (peut(0.3)) {
    const effet = ajouterJours(debutSuivi, entier(40, 200));
    reglagesPeriode.push({
      type: choix(['mois-civil', 'jour-choisi'] as const),
      ...(peut(0.5) ? { jourChoisi: entier(1, 31) } : { jourChoisi: 15 }),
      dateEffet: effet,
      ...(peut(0.7) ? { dateDecision: ajouterJours(effet, -entier(1, 25)) } : {}),
    });
  }

  // Faits réels : paiements sur des échéances, paiements non prévus, rentrées occasionnelles.
  const versements: Versement[] = [];
  const statuts = new Map<string, StatutEcheance>();
  let compteur = 0;
  for (const regle of regles) {
    for (const echeance of genererEcheances(regle, ajouterJours(debutSuivi, -10), ajouterJours(jusquau, 30))) {
      const principal = regle.id === 'r0' && typePeriode === 'paie-a-paie';
      if (!(principal ? peut(0.85) : peut(0.35))) {
        if (peut(0.1)) {
          statuts.set(echeance.cle, { cle: echeance.cle, nonVerse: true });
        }
        continue;
      }
      for (let k = entier(1, 3); k > 0; k -= 1) {
        compteur += 1;
        versements.push({
          id: `v${compteur}`,
          echeanceCle: echeance.cle,
          dateReelle: ajouterJours(echeance.dateNominale, entier(-5, principal ? 50 : 45)),
          montant: entier(1, 300_000),
        });
      }
      const rattachement = peut(0.12) ? choix(['date-reelle', 'periode-precedente', 'periode-suivante'] as const) : undefined;
      statuts.set(echeance.cle, {
        cle: echeance.cle,
        complete: peut(0.6),
        ...(peut(0.15) ? { montant: peut(0.3) ? null : entier(0, 100_000) } : {}),
        ...(rattachement !== undefined ? { rattachement } : {}),
      });
    }
  }
  for (let k = entier(0, 3); k > 0; k -= 1) {
    compteur += 1;
    versements.push({
      id: `v${compteur}`,
      echeanceCle: peut(0.3) ? cleEcheance(`r${entier(0, nombreDeRegles - 1)}`, dateDuMois(2027, entier(1, 12), entier(1, 28))) : null,
      dateReelle: ajouterJours(debutSuivi, entier(-30, 450)),
      montant: entier(1, 80_000),
      nature: choix(natures),
    });
  }
  const rentrees = Array.from({ length: entier(0, 3) }, (_, k) => ({
    id: `o${k}`,
    dateReelle: ajouterJours(debutSuivi, entier(-20, 450)),
    montant: entier(1, 90_000),
    libelle: `Rentrée ${k}`,
  }));

  return {
    f: { debutSuivi, reglagesPeriode, regles, statuts: [...statuts.values()], versements, rentreesOccasionnelles: rentrees },
    options: { jusquau, aujourdhui: ajouterJours(debutSuivi, entier(30, 300)), budgetsReserves: entier(0, 200_000) },
  };
}

function melanger<T>(liste: readonly T[], hasard: () => number): T[] {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(hasard() * (i + 1));
    [copie[i], copie[j]] = [copie[j]!, copie[i]!];
  }
  return copie;
}

function calculerOuNull(t: Tirage): ResultatMoteur | null {
  try {
    return calculerBilans(t.f, t.options);
  } catch (erreur) {
    if (erreur instanceof ErreurMoteur) {
      return null; // une combinaison que le moteur refuse (changement de période impossible…) : refusée, jamais devinée
    }
    throw erreur;
  }
}

// 20 000 situations à chaque exécution (critère C5 des règles V2.1) ; un million lors de la validation finale :
//   KOMBIEN_CAS_ALEATOIRES=1000000 npm test -- proprietes
const NOMBRE = Number(process.env.KOMBIEN_CAS_ALEATOIRES ?? '20000');

describe(`moteur — ${NOMBRE.toLocaleString('fr-FR')} situations tirées au hasard : aucun centime perdu, aucun doublon`, () => {
  it('après chaque calcul, tous les contrôles de conservation sont vrais', { timeout: 3_600_000 }, () => {
    let calculees = 0;
    let partielles = 0;
    let avecEquation = 0;
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const t = tirage(graine);
      const resultat = calculerOuNull(t);
      if (resultat === null) {
        continue;
      }
      calculees += 1;
      expect(verifierInvariants(t.f, resultat), `graine ${graine}`).toEqual([]);
      partielles += resultat.periodes.filter((p) => p.calculPartiel).length;
      avecEquation += resultat.periodes.filter((p) => p.equation !== null).length;
    }
    // Le tirage doit réellement exercer les cas : des calculs complets, des calculs partiels, des refus rares.
    expect(calculees).toBeGreaterThan(NOMBRE * 0.9);
    expect(partielles).toBeGreaterThan(NOMBRE / 30);
    expect(avecEquation).toBeGreaterThan(NOMBRE);
  });

  it('l\'ordre de saisie est indifférent : mélanger règles, versements, précisions et réglages donne exactement le même résultat', () => {
    for (let graine = 1; graine <= 600; graine += 1) {
      const t = tirage(graine);
      const reference = calculerOuNull(t);
      if (reference === null) {
        continue;
      }
      const hasard = melangeur(graine * 7919);
      const melange: Tirage = {
        options: t.options,
        f: {
          ...t.f,
          regles: melanger(t.f.regles, hasard),
          reglagesPeriode: melanger(t.f.reglagesPeriode, hasard),
          statuts: melanger(t.f.statuts ?? [], hasard),
          versements: melanger(t.f.versements ?? [], hasard),
          rentreesOccasionnelles: melanger(t.f.rentreesOccasionnelles ?? [], hasard),
        },
      };
      expect(calculerOuNull(melange), `graine ${graine}`).toEqual(reference);
    }
  });

  it('recalculer deux fois, ou après une copie JSON des faits, donne le même résultat (aucun doublon créé)', () => {
    for (let graine = 1; graine <= 600; graine += 1) {
      const t = tirage(graine);
      const premier = calculerOuNull(t);
      if (premier === null) {
        continue;
      }
      expect(calculerOuNull(t)).toEqual(premier);
      const copie: Tirage = { f: JSON.parse(JSON.stringify(t.f)) as FaitsMoteur, options: t.options };
      expect(calculerOuNull(copie)).toEqual(premier);
      // Le résultat est sérialisable en JSON sans perte.
      expect(JSON.parse(JSON.stringify(premier))).toEqual(premier);
    }
  });

  it('une règle au montant INCONNU n\'est jamais comptée zéro : toute période qui la contient devient un calcul partiel', () => {
    for (let graine = 1; graine <= 500; graine += 1) {
      const t = tirage(graine);
      const inconnues: RegleRecurrente[] = t.f.regles.map((r) => ({
        ...r,
        informative: false,
        versions: r.versions.map((v) => ({ ...v, montant: null, frequence: v.frequence.type === 'irreguliere' ? { ...v.frequence, dates: v.frequence.dates.map((d) => ({ date: d.date, montant: null })) } : v.frequence })),
      }));
      const sansFaits = { ...t.f, regles: inconnues, statuts: [], versements: [], rentreesOccasionnelles: [] };
      const resultat = calculerOuNull({ f: sansFaits, options: t.options });
      if (resultat === null) {
        continue;
      }
      for (const bilan of resultat.periodes) {
        const contientUneLigne = bilan.lignes.length > 0;
        expect(bilan.calculPartiel, `graine ${graine} ${bilan.periode.debut}`).toBe(contientUneLigne);
        expect(bilan.resteLibre === null).toBe(contientUneLigne);
      }
    }
  });
});

describe('moteur — le profil ne change jamais un calcul (S-206)', () => {
  it('1 080 combinaisons de profil, d\'âge et de situation ajoutées aux faits : résultat strictement identique', () => {
    const reference = tirage(42);
    const attendu = calculerBilans(reference.f, reference.options);
    const profils = ['sait', 'ne-sait-pas', 'pas-envie'];
    const tranches = ['moins-de-15', '15-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65-74', '75-plus', 'non-precise', 'prefere-ne-pas-repondre', 'autre'];
    const situations = ['etudiant', 'salarie', 'independant', 'sans-emploi', 'retraite', 'autre', 'non-precisee', 'prefere-ne-pas-repondre', 'aucune', 'plusieurs'];
    for (let i = situations.length; i < 30; i += 1) {
      situations.push(`situation-${i}`);
    }
    let compte = 0;
    for (const profil of profils) {
      for (const tranche of tranches) {
        for (const situation of situations) {
          const enrichi = { ...reference.f, profil, tranche, situation, accompagnement: 'complet', objectifs: ['voyage'] } as unknown as FaitsMoteur;
          expect(calculerBilans(enrichi, reference.options)).toEqual(attendu);
          compte += 1;
        }
      }
    }
    expect(compte).toBe(1080);
  });
});

describe('moteur — durées et cohérence des dates', () => {
  it('chaque période a exactement la durée de ses bornes', () => {
    for (let graine = 1; graine <= 300; graine += 1) {
      const t = tirage(graine);
      const r = calculerOuNull(t);
      if (r === null) {
        continue;
      }
      for (const b of r.periodes) {
        expect(b.periode.nombreDeJours).toBe(differenceEnJours(b.periode.debut, b.periode.fin));
      }
    }
  });
});
