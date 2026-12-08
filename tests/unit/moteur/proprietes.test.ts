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
  type CompletudeFaits,
  type EtatCompletude,
  type RentreeOccasionnelle,
  type StatutEcheance,
  type Versement,
  toutesCompletes,
} from '../../../src/engine/index';
import { E, faits, jourChoisi, mensuelle } from './aides';
import type { BilanPeriode } from '../../../src/engine/index';
import { appliquerRapprochements } from '../../../src/engine/index';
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
    let debutRegle = peut(0.2) ? dateDuMois(2027, entier(1, 12), entier(1, 28)) : undefined;
    let finRegle = peut(0.2) ? dateDuMois(2027, entier(1, 12), entier(1, 28)) : undefined;
    if (debutRegle !== undefined && finRegle !== undefined && finRegle < debutRegle && !peut(0.04)) {
      [debutRegle, finRegle] = [finRegle, debutRegle]; // une dernière échéance avant le début reste possible, mais rare (K10)
    }
    regles.push({
      id: `r${i}`,
      nature: i === 0 ? 'revenu' : choix(natures),
      libelle: `Règle ${i}`,
      ...(peut(0.15) ? { informative: true } : {}),
      ...(debutRegle !== undefined ? { debut: debutRegle } : {}),
      ...(finRegle !== undefined ? { derniereEcheance: finRegle } : {}),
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
        ...(peut(0.08) ? { dateNominale: ajouterJours(echeance.dateNominale, entier(-12, 40)) } : {}),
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
  const rentrees: RentreeOccasionnelle[] = Array.from({ length: entier(0, 3) }, (_, k) => ({
    id: `o${k}`,
    dateReelle: ajouterJours(debutSuivi, entier(-20, 450)),
    montant: entier(1, 90_000),
    libelle: `Rentrée ${k}`,
  }));

  // Un changement de date APRÈS les versements : le jour d'ancrage d'une règle mensuelle change, comme si l'utilisateur
  // modifiait la date d'une règle déjà payée. Les versements rattachés aux anciennes dates deviennent orphelins.
  if (peut(0.15)) {
    const choisie = regles.find((r) => r.versions[0]?.frequence.type === 'mensuelle');
    const version = choisie?.versions[0];
    if (choisie !== undefined && version !== undefined && version.frequence.type === 'mensuelle') {
      const ancre = version.frequence.ancrage;
      version.frequence = { type: 'mensuelle', ancrage: dateDuMois(2026, Number(ancre.slice(5, 7)), entier(1, 31)) };
    }
  }

  // Complétude déclarée : le plus souvent « c'est tout », parfois autre chose (« à compléter » est le défaut).
  const completude: CompletudeFaits = {};
  const autresEtats: EtatCompletude[] = ['a-completer', 'je-ne-sais-pas', 'prefere-ne-pas-repondre', 'plus-tard'];
  for (const categorie of ['revenus', 'charges', 'epargne', 'budgets'] as const) {
    if (peut(0.85)) {
      completude[categorie] = 'complete';
    } else if (peut(0.5)) {
      completude[categorie] = choix(autresEtats);
    }
  }

  // Ajouts du 8 décembre 2026 (tirés APRÈS tous les autres : les anciennes graines gardent leurs anciennes situations).
  // (a) Des saisies à la main qui RESSEMBLENT à une échéance attendue (prime prévue puis saisie, charge payée sans rattachement).
  const saisiesSimilaires: string[] = [];
  if (peut(0.4)) {
    for (let k = entier(1, 2); k > 0; k -= 1) {
      const modeles = regles.filter((r) => r.informative !== true);
      if (modeles.length === 0) {
        break;
      }
      const modele = choix(modeles);
      const echeances = genererEcheances(modele, ajouterJours(debutSuivi, -10), ajouterJours(jusquau, 30));
      if (echeances.length === 0) {
        continue;
      }
      const echeance = choix(echeances);
      const base = modele.versions[0]?.montant ?? entier(1, 100_000);
      const montant = Math.max(1, peut(0.3) ? entier(1, 300_000) : Math.round((base * (88 + entier(0, 24))) / 100));
      const date = ajouterJours(echeance.dateNominale, entier(-12, 25));
      compteur += 1;
      const id = `s${compteur}`;
      saisiesSimilaires.push(id);
      if (modele.nature === 'revenu' && peut(0.6)) {
        rentrees.push({ id, dateReelle: date, montant, libelle: `Saisie ${id}`, ...(peut(0.2) ? { personne: 'Alice' } : {}) });
      } else {
        versements.push({ id, echeanceCle: null, dateReelle: date, montant, nature: modele.nature, libelle: `Saisie ${id}`, ...(peut(0.2) ? { personne: 'Alice' } : {}) });
      }
    }
  }
  // (b) L'utilisateur confirme parfois que certaines saisies sont distinctes de toute échéance attendue.
  const elementsDistincts: string[] = [];
  if (peut(0.2)) {
    const sansRattachement = [...versements.filter((v) => v.echeanceCle === null).map((v) => v.id), ...rentrees.map((r) => r.id)];
    for (const id of sansRattachement) {
      if (peut(0.5)) {
        elementsDistincts.push(id);
      }
    }
  }
  // (c) Des déclarations de complétude datées (une ou plusieurs par catégorie, dates quelconques, même jour possible).
  const completudeDatee: CompletudeFaits = { ...completude };
  if (peut(0.3)) {
    for (const categorie of ['revenus', 'charges', 'epargne', 'budgets'] as const) {
      if (peut(0.6)) {
        completudeDatee[categorie] = Array.from({ length: entier(1, 3) }, () => ({
          etat: peut(0.6) ? ('complete' as const) : choix(['a-completer', 'je-ne-sais-pas', 'prefere-ne-pas-repondre', 'plus-tard'] as const),
          depuis: ajouterJours(debutSuivi, entier(-30, 300)),
        }));
      }
    }
  }

  return {
    f: {
      debutSuivi,
      reglagesPeriode,
      regles,
      completude: completudeDatee,
      statuts: [...statuts.values()],
      versements,
      rentreesOccasionnelles: rentrees,
      ...(elementsDistincts.length > 0 ? { elementsDistincts } : {}),
    },
    options: {
      jusquau,
      aujourdhui: ajouterJours(debutSuivi, entier(30, 300)),
      budgetsReserves: entier(0, 200_000),
      ...(peut(0.5) ? { avecPrevisions: true } : {}),
    },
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

/** Mélange l'ordre des déclarations datées de chaque catégorie (le résultat n'en dépend jamais). */
function melangerCompletude(completude: CompletudeFaits | undefined, hasard: () => number): CompletudeFaits {
  const resultat: CompletudeFaits = {};
  for (const categorie of ['revenus', 'charges', 'epargne', 'budgets'] as const) {
    const declaration = completude?.[categorie];
    if (declaration !== undefined) {
      resultat[categorie] = typeof declaration === 'string' ? declaration : melanger(declaration, hasard);
    }
  }
  return resultat;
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
    let avecPrevisions = 0;
    let avecOrphelins = 0;
    let lignesDeplacees = 0;
    let categoriesIncompletes = 0;
    let saisiesARapprocher = 0;
    let completudesDatees = 0;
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
      avecPrevisions += resultat.periodes.filter((p) => p.periode.previsionnelle).length;
      avecOrphelins += resultat.rapprochements.length;
      lignesDeplacees += resultat.periodes.flatMap((p) => p.lignes).filter((l) => l.dateNominaleInitiale !== null).length;
      categoriesIncompletes += resultat.periodes.filter((p) => p.categoriesACompleter.length > 0).length;
      saisiesARapprocher += resultat.rapprochements.filter((r) => r.motif === 'saisie-sans-rattachement').length;
      completudesDatees += Object.values(t.f.completude ?? {}).some((c) => typeof c !== 'string') ? 1 : 0;
    }
    // Le tirage doit réellement exercer les cas : des calculs complets, des calculs partiels, des refus rares.
    expect(calculees).toBeGreaterThan(NOMBRE * 0.9);
    expect(partielles).toBeGreaterThan(NOMBRE / 30);
    expect(avecEquation).toBeGreaterThan(NOMBRE);
    // Les nouveaux chemins sont réellement tirés : prévisions, rattachements à proposer, échéances déplacées, listes incomplètes.
    expect(avecPrevisions).toBeGreaterThan(NOMBRE / 100);
    expect(avecOrphelins).toBeGreaterThan(NOMBRE / 200);
    expect(lignesDeplacees).toBeGreaterThan(NOMBRE / 200);
    expect(categoriesIncompletes).toBeGreaterThan(NOMBRE / 30);
    // Les corrections du 8 décembre : saisies à la main à rapprocher (K13) et complétudes datées sont réellement tirées.
    expect(saisiesARapprocher).toBeGreaterThan(NOMBRE / 100);
    expect(completudesDatees).toBeGreaterThan(NOMBRE / 10);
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
          ...(t.f.elementsDistincts !== undefined ? { elementsDistincts: melanger(t.f.elementsDistincts, hasard) } : {}),
          completude: melangerCompletude(t.f.completude, hasard),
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
      const sansFaits = { ...t.f, regles: inconnues, completude: toutesCompletes(), statuts: [], versements: [], rentreesOccasionnelles: [] };
      const resultat = calculerOuNull({ f: sansFaits, options: t.options });
      if (resultat === null) {
        continue;
      }
      for (const bilan of resultat.periodes) {
        const contientUneLigne = bilan.lignes.length > 0;
        expect(bilan.calculPartiel, `graine ${graine} ${bilan.periode.debut}`).toBe(contientUneLigne);
        expect(bilan.resteLibre === null).toBe(contientUneLigne || bilan.aVerifier);
      }
    }
  });
});

/** Tout ce qui décrit une période, sauf les avertissements qui regardent la période voisine (A6) ou la durée (A5). */
function essentielDeLaPeriode(bilan: BilanPeriode): unknown {
  return {
    debut: bilan.periode.debut,
    lignes: bilan.lignes,
    revenus: bilan.revenus,
    charges: bilan.charges,
    epargnePrevue: bilan.epargnePrevue,
    resteLibre: bilan.resteLibre,
    manques: bilan.manques,
    categoriesACompleter: bilan.categoriesACompleter,
    fiabilite: bilan.fiabilite,
    echeancesParRegle: bilan.echeancesParRegle,
  };
}

describe('moteur — le résultat d\'une période ne dépend jamais de la durée demandée (vérification n° 2)', () => {
  it('600 situations : une durée courte et une durée longue donnent les mêmes lignes, totaux et restes libres pour les périodes communes', () => {
    let comparees = 0;
    for (let graine = 1; graine <= 600; graine += 1) {
      const t = tirage(graine);
      const long = calculerOuNull(t);
      const court = calculerOuNull({ f: t.f, options: { ...t.options, jusquau: ajouterJours(t.f.debutSuivi, 20 + (graine % 70)) } });
      if (long === null || court === null) {
        continue;
      }
      for (const bilan of court.periodes) {
        const autre = long.periodes.find((p) => p.periode.debut === bilan.periode.debut);
        if (autre === undefined) {
          // Seule la dernière période d'une durée courte peut manquer à la longue (changement de réglage, période ouverte).
          expect(bilan, `graine ${graine} ${bilan.periode.debut}`).toBe(court.periodes[court.periodes.length - 1]);
          continue;
        }
        const k12 = (b: BilanPeriode): boolean => b.incoherences.some((i) => i.code === 'K12');
        if (k12(bilan) || k12(autre) || bilan.periode.previsionnelle || autre.periode.previsionnelle) {
          continue; // le rayon des rattachements et les bornes prévisionnelles sont examinés par leurs propres tests
        }
        // La dernière période d'une durée courte, en paie à paie, peut avoir une fin différente : on compare le reste.
        expect(essentielDeLaPeriode(bilan), `graine ${graine} ${bilan.periode.debut}`).toEqual(essentielDeLaPeriode(autre));
        comparees += 1;
      }
    }
    expect(comparees).toBeGreaterThan(800);
  });
});

describe('moteur — appliquer les suggestions de rattachement ne crée jamais de double comptage', () => {
  it('toutes les situations tirées qui ont des éléments orphelins : après avoir appliqué les suggestions, les contrôles de conservation sont vrais', () => {
    let essais = 0;
    for (let graine = 1; graine <= 4000; graine += 1) {
      const t = tirage(graine);
      const avant = calculerOuNull(t);
      if (avant === null || avant.rapprochements.length === 0) {
        continue;
      }
      const choix = avant.rapprochements
        .filter((r) => r.suggestion !== null)
        .map((r) => ({ type: r.type, reference: r.reference, cle: r.suggestion }));
      let corriges;
      try {
        corriges = appliquerRapprochements(t.f, choix);
      } catch (erreur) {
        expect(erreur, `graine ${graine}`).toBeInstanceOf(ErreurMoteur);
        continue; // deux précisions sur la même cible : refusé, jamais écrasé
      }
      const apres = calculerOuNull({ f: corriges, options: t.options });
      if (apres === null) {
        continue;
      }
      expect(verifierInvariants(corriges, apres), `graine ${graine}`).toEqual([]);
      // Les éléments rattachés ne sont plus signalés.
      const encore = new Set(apres.rapprochements.map((r) => `${r.type}:${r.reference}`));
      for (const c of choix) {
        expect(encore.has(`${c.type}:${c.reference}`), `graine ${graine} ${c.reference}`).toBe(false);
      }
      essais += 1;
    }
    expect(essais).toBeGreaterThan(30);
  });
});

describe('moteur — confirmer qu\'une saisie est distincte ne crée jamais de double comptage caché', () => {
  it('toutes les saisies à rapprocher confirmées « distinctes » : plus aucune proposition de ce type, les contrôles restent vrais, rien n\'est perdu', () => {
    let essais = 0;
    for (let graine = 1; graine <= 4000; graine += 1) {
      const t = tirage(graine);
      const avant = calculerOuNull(t);
      const saisies = avant?.rapprochements.filter((r) => r.motif === 'saisie-sans-rattachement') ?? [];
      if (avant === null || saisies.length === 0) {
        continue;
      }
      const confirmes = appliquerRapprochements(t.f, saisies.map((r) => ({ type: r.type, reference: r.reference, cle: null })));
      const apres = calculerOuNull({ f: confirmes, options: t.options });
      if (apres === null) {
        continue;
      }
      expect(verifierInvariants(confirmes, apres), `graine ${graine}`).toEqual([]);
      expect(apres.rapprochements.filter((r) => r.motif === 'saisie-sans-rattachement'), `graine ${graine}`).toEqual([]);
      expect(apres.periodes.flatMap((p) => p.incoherences).filter((i) => i.code === 'K13'), `graine ${graine}`).toEqual([]);
      // La confirmation ne change aucun montant : seulement le doute (mêmes lignes, mêmes totaux).
      for (const bilan of avant.periodes) {
        const autre = apres.periodes.find((p) => p.periode.debut === bilan.periode.debut);
        expect(autre?.revenus, `graine ${graine} ${bilan.periode.debut}`).toBe(bilan.revenus);
        expect(autre?.charges, `graine ${graine} ${bilan.periode.debut}`).toBe(bilan.charges);
      }
      essais += 1;
    }
    expect(essais).toBeGreaterThan(30);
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
