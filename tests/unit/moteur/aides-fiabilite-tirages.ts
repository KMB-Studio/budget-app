// Tirages au hasard et vérificateur INDÉPENDANT du moteur pour le lot 2C-2 (niveau « certain », bornes, calcul partiel). Ce fichier n'est pas un test.
// TOUTES les données sont inventées. Les chiffres attendus viennent d'un « monde vrai » (ce qui est réellement arrivé) que le moteur ne voit jamais :
// il ne voit qu'un monde OBSERVÉ, dégradé honnêtement (montants inconnus ou estimés, listes incomplètes déclarées comme telles, dépenses non saisies tant
// qu'elles ne sont pas déclarées « à jour »). Une borne ou un « certain » annoncé par le moteur doit alors être VRAI dans le monde vrai.
//
// Modèle volontairement simple (quatre sommes), écrit autrement que le moteur :
//   reste libre vrai du mois = revenus vrais − charges vraies − épargne vraie − budgets vrais − dépenses vraies (toutes hors budget, catégorie « divers ») ;
//   total vrai du mois n = somme des restes libres vrais des mois 1 à n (aucune déclaration, aucun ajustement).

import {
  type Centimes,
  type FaitsBudgets,
  type FaitsMoteur,
  type RegleRecurrente,
  type ResultatFiabilite,
  type StatutEcheance,
  type Versement,
  cleEcheance,
} from '../../../src/engine/index';
import { faits, mensuelle } from './aides';
import { budget, depense } from './aides-budgets';
import { confirmer } from './aides-fiabilite';
import { FIN } from './aides-report';
import { choisir, entier, jour } from './aides-report-tirages';

export type EtatLigne = 'recu' | 'attendu' | 'inconnu' | 'estime';
export type NatureLigne = 'revenu' | 'charge' | 'epargne';

export interface LigneTiree {
  regleId: string;
  nature: NatureLigne;
  /** Le montant RÉEL (monde vrai). */
  vrai: Centimes;
  /** Le montant que le moteur voit : 0 pour un montant inconnu (compté comme zéro SEULEMENT dans la borne), l'estimation pour « estimé », le vrai sinon. */
  observe: Centimes;
  etat: EtatLigne;
}

export interface DepenseTiree {
  id: string;
  mois: number;
  montant: Centimes;
  /** Saisie dans l'application ? Une dépense d'un mois confirmé « à jour » est TOUJOURS saisie (déclaration honnête). */
  saisie: boolean;
}

export interface CasTire {
  numero: number;
  mois: number;
  niveauCertain: boolean;
  f: FaitsMoteur;
  b: FaitsBudgets;
  /** Les lignes par mois (index 0 = mois 1). */
  lignes: LigneTiree[][];
  /** Ce qui existe dans le monde vrai mais que l'utilisateur n'a pas encore saisi (la catégorie correspondante est déclarée « à compléter »). */
  cache: { revenu: Centimes; charge: Centimes; epargne: Centimes; budget: Centimes };
  depenses: DepenseTiree[];
  /** Les dépenses du mois n sont déclarées « à jour » jusqu'au dernier jour du mois. */
  confirme: boolean[];
  /** Les budgets VISIBLES (réservation par mois). */
  dotationVisible: Centimes;
}

const centimesTires = (h: () => number, minEuros: number, maxEuros: number): Centimes => entier(h, minEuros * 100, maxEuros * 100);

/** Un cas : un monde vrai, un monde observé (dégradé honnêtement) et les faits à donner au moteur. */
export function tirerCas(h: () => number, numero: number, options: { niveauCertain?: boolean; mois?: number } = {}): CasTire {
  const nombreDeMois = options.mois ?? entier(h, 1, 4);
  const probaInconnu = choisir(h, [0, 0.1, 0.25]);
  const probaEstime = choisir(h, [0, 0.1, 0.25]);
  const probaRecu = choisir(h, [0, 0.5, 1]);
  const cache = {
    revenu: h() < 0.15 ? centimesTires(h, 50, 600) : 0,
    charge: h() < 0.15 ? centimesTires(h, 20, 300) : 0,
    epargne: h() < 0.1 ? centimesTires(h, 20, 200) : 0,
    budget: h() < 0.1 ? centimesTires(h, 20, 200) : 0,
  };

  // Les règles (identiques tous les mois) : un salaire, un revenu facultatif, deux à quatre charges, une épargne facultative.
  const regles: { id: string; nature: NatureLigne; jour: number; montant: Centimes; categorie?: string }[] = [
    { id: 'salaire', nature: 'revenu', jour: entier(h, 1, 28), montant: centimesTires(h, 1500, 4000) },
  ];
  if (h() < 0.4) {
    regles.push({ id: 'second', nature: 'revenu', jour: entier(h, 1, 28), montant: centimesTires(h, 100, 900) });
  }
  const nombreDeCharges = entier(h, 2, 4);
  for (let i = 1; i <= nombreDeCharges; i++) {
    regles.push({ id: `charge-${i}`, nature: 'charge', jour: entier(h, 1, 28), montant: centimesTires(h, 20, 900), categorie: `categorie-${i}` });
  }
  if (h() < 0.6) {
    regles.push({ id: 'epargne', nature: 'epargne', jour: entier(h, 1, 28), montant: centimesTires(h, 20, 300) });
  }
  const dotationVisible = centimesTires(h, 100, 700);

  const lignes: LigneTiree[][] = [];
  const statuts: StatutEcheance[] = [];
  const versements: Versement[] = [];
  for (let n = 1; n <= nombreDeMois; n++) {
    const duMois: LigneTiree[] = [];
    for (const r of regles) {
      const tirage = h();
      const date = `2027-${jour(n)}-${jour(r.jour)}`;
      const cle = cleEcheance(r.id, date);
      let etat: EtatLigne;
      if (tirage < probaInconnu) {
        etat = 'inconnu';
      } else if (tirage < probaInconnu + probaEstime) {
        etat = 'estime';
      } else if (h() < probaRecu) {
        etat = 'recu';
      } else {
        etat = 'attendu';
      }
      let observe = r.montant;
      if (etat === 'inconnu') {
        observe = 0;
        statuts.push({ cle, montant: null });
      } else if (etat === 'estime') {
        // Une estimation toujours DIFFÉRENTE du vrai montant (±1 % à ±30 %) : aucun montant estimé ne justifie une borne.
        const ecart = Math.max(1, Math.round((r.montant * entier(h, 1, 30)) / 100));
        observe = h() < 0.5 ? r.montant + ecart : Math.max(1, r.montant - ecart);
        statuts.push({ cle, montant: observe, precision: 'approximatif' });
      } else if (etat === 'recu') {
        versements.push({ id: `v-${r.id}-${n}`, echeanceCle: cle, dateReelle: date, montant: r.montant });
        statuts.push({ cle, complete: true });
      }
      duMois.push({ regleId: r.id, nature: r.nature, vrai: r.montant, observe, etat });
    }
    lignes.push(duMois);
  }

  // Les dépenses vraies (toutes hors budget) et les mois « à jour » : un mois confirmé a toutes ses dépenses saisies.
  const confirme: boolean[] = [];
  const depenses: DepenseTiree[] = [];
  const probaConfirme = choisir(h, [0, 0.5, 1]);
  for (let n = 1; n <= nombreDeMois; n++) {
    const estConfirme = h() < probaConfirme;
    confirme.push(estConfirme);
    const nombre = entier(h, 0, 3);
    for (let k = 1; k <= nombre; k++) {
      depenses.push({ id: `d-${n}-${k}`, mois: n, montant: centimesTires(h, 3, 150), saisie: estConfirme ? true : h() < 0.6 });
    }
  }

  const completude = {
    revenus: cache.revenu > 0 ? 'a-completer' : 'complete',
    charges: cache.charge > 0 ? 'a-completer' : 'complete',
    epargne: cache.epargne > 0 ? 'a-completer' : 'complete',
    budgets: cache.budget > 0 ? 'a-completer' : 'complete',
  } as const;

  const reglesFaits: RegleRecurrente[] = regles.map((r) => {
    const base = mensuelle(r.id, r.nature, r.id, r.montant, r.jour);
    return r.categorie === undefined ? base : { ...base, categorie: r.categorie };
  });
  const f: FaitsMoteur = faits({ regles: reglesFaits, completude, statuts, versements });
  const b: FaitsBudgets = {
    budgets: [budget('b1', dotationVisible, ['courses'])],
    depenses: depenses.filter((d) => d.saisie).map((d) => depense(d.id, `2027-${jour(d.mois)}-${jour(entier(h, 1, 28))}`, d.montant, 'divers')),
    confirmations: confirme.flatMap((c, i) => (c ? [{ id: `conf-${i + 1}`, periodeDebut: `2027-${jour(i + 1)}-01`, jusquau: FIN(i + 1), faiteLe: `${FIN(i + 1)}T22:00:00Z` }] : [])),
  };
  return { numero, mois: nombreDeMois, niveauCertain: options.niveauCertain === true, f, b, lignes, cache, depenses, confirme, dotationVisible };
}

// ───────────────────────────── Le monde vrai ─────────────────────────────

const somme = (valeurs: readonly Centimes[]): Centimes => valeurs.reduce((t, x) => t + x, 0);

/** Le reste libre VRAI du mois n (1 à mois), connu de l'oracle seulement. */
export function resteLibreVrai(cas: CasTire, n: number): Centimes {
  const duMois = cas.lignes[n - 1] ?? [];
  const revenus = somme(duMois.filter((l) => l.nature === 'revenu').map((l) => l.vrai)) + cas.cache.revenu;
  const charges = somme(duMois.filter((l) => l.nature === 'charge').map((l) => l.vrai)) + cas.cache.charge;
  const epargne = somme(duMois.filter((l) => l.nature === 'epargne').map((l) => l.vrai)) + cas.cache.epargne;
  const budgets = cas.dotationVisible + cas.cache.budget;
  const depenses = somme(cas.depenses.filter((d) => d.mois === n).map((d) => d.montant));
  return revenus - charges - epargne - budgets - depenses;
}

/** Le reste libre que l'on peut calculer À PARTIR DES SEULS FAITS SAISIS (inconnu = 0, estimé = estimation, dépenses non saisies absentes). */
export function resteLibreObserve(cas: CasTire, n: number): Centimes {
  const duMois = cas.lignes[n - 1] ?? [];
  const revenus = somme(duMois.filter((l) => l.nature === 'revenu').map((l) => l.observe));
  const charges = somme(duMois.filter((l) => l.nature === 'charge').map((l) => l.observe));
  const epargne = somme(duMois.filter((l) => l.nature === 'epargne').map((l) => l.observe));
  const depenses = somme(cas.depenses.filter((d) => d.mois === n && d.saisie).map((d) => d.montant));
  return revenus - charges - epargne - cas.dotationVisible - depenses;
}

export const totalVrai = (cas: CasTire, n: number): Centimes => somme(Array.from({ length: n }, (_, i) => resteLibreVrai(cas, i + 1)));
export const totalObserve = (cas: CasTire, n: number): Centimes => somme(Array.from({ length: n }, (_, i) => resteLibreObserve(cas, i + 1)));

// ───────────────────────────── Ce que le moteur DOIT dire ─────────────────────────────

export type EtatAttendu = 'exact' | 'au-plus' | 'au-moins' | 'partiel';

interface Resume {
  bas: boolean;
  haut: boolean;
  estime: boolean;
  aJour: boolean;
  /** Toutes les lignes visibles sont reçues ou payées, aucune n'est inconnue ni estimée. */
  toutConfirme: boolean;
  /** Les quatre listes sont complètes. */
  complet: boolean;
}

function resumeDuMois(cas: CasTire, n: number): Resume {
  const duMois = cas.lignes[n - 1] ?? [];
  const bas = cas.cache.charge > 0 || cas.cache.epargne > 0 || cas.cache.budget > 0 || duMois.some((l) => l.etat === 'inconnu' && l.nature !== 'revenu');
  const haut = cas.cache.revenu > 0 || duMois.some((l) => l.etat === 'inconnu' && l.nature === 'revenu');
  return {
    bas,
    haut,
    estime: duMois.some((l) => l.etat === 'estime'),
    aJour: cas.confirme[n - 1] === true,
    toutConfirme: duMois.every((l) => l.etat === 'recu'),
    complet: cas.cache.revenu + cas.cache.charge + cas.cache.epargne + cas.cache.budget === 0,
  };
}

/** L'état attendu d'un résultat qui cumule les mois `de` à `a` (R19.5, R19.6, R-C5), écrit indépendamment du moteur. */
export function etatAttendu(cas: CasTire, de: number, a: number): EtatAttendu {
  const mois = Array.from({ length: a - de + 1 }, (_, i) => resumeDuMois(cas, de + i));
  const bas = mois.some((m) => m.bas);
  const haut = mois.some((m) => m.haut);
  const estime = mois.some((m) => m.estime);
  const aJour = mois.every((m) => m.aJour);
  if (!bas && !haut) {
    return 'exact';
  }
  if (estime) {
    return 'partiel';
  }
  if (bas && haut) {
    return 'partiel';
  }
  if (bas) {
    return 'au-plus';
  }
  return aJour ? 'au-moins' : 'partiel';
}

/** « Certain » (période seule) : tout confirmé, listes complètes, dépenses à jour, rien d'inconnu ni d'estimé, avec l'option activée. */
export function periodeCertaineAttendue(cas: CasTire, n: number): boolean {
  const m = resumeDuMois(cas, n);
  return cas.niveauCertain && etatAttendu(cas, n, n) === 'exact' && m.toutConfirme && m.complet && m.aJour && !m.estime;
}

// ───────────────────────────── Le vérificateur ─────────────────────────────

/** Les problèmes d'un résultat de fiabilité : une borne ou un « certain » faux dans le monde vrai, un état qui n'est pas celui que les règles imposent. */
export function verifierFiabilite(cas: CasTire, resultat: ResultatFiabilite): string[] {
  const problemes: string[] = [];
  for (let n = 1; n <= cas.mois; n++) {
    const bilan = resultat.periodes[n - 1];
    if (bilan === undefined) {
      problemes.push(`mois ${n} : période absente`);
      continue;
    }
    if (bilan.aVerifier) {
      problemes.push(`mois ${n} : la période est « à vérifier » alors que le tirage n'a aucune incohérence (${bilan.incoherences.map((k) => k.code).join(', ')})`);
      continue;
    }
    const verifs: { nom: string; montant: ResultatFiabilite['periodes'][number]['fiabiliteDetaillee']['propre']; vrai: Centimes; observe: Centimes; de: number }[] = [
      { nom: 'propre', montant: bilan.fiabiliteDetaillee.propre, vrai: resteLibreVrai(cas, n), observe: resteLibreObserve(cas, n), de: n },
      { nom: 'total', montant: bilan.fiabiliteDetaillee.total, vrai: totalVrai(cas, n), observe: totalObserve(cas, n), de: 1 },
    ];
    for (const { nom, montant, vrai, observe, de } of verifs) {
      const etiquette = `mois ${n}, ${nom}`;
      const attendu = etatAttendu(cas, de, n);
      if (montant.etat !== attendu) {
        problemes.push(`${etiquette} : état « ${montant.etat} » au lieu de « ${attendu} » (raisons : ${montant.raisons.join(', ')})`);
      }
      if (montant.etat === 'partiel') {
        if (montant.valeur !== null) {
          problemes.push(`${etiquette} : un calcul partiel porte une valeur (${String(montant.valeur)}) : jamais zéro, jamais un montant`);
        }
        continue;
      }
      if (montant.valeur !== observe) {
        problemes.push(`${etiquette} : valeur ${String(montant.valeur)} au lieu de ${observe} (le calcul des seuls faits saisis)`);
      }
      if (montant.etat === 'au-plus' && vrai > observe) {
        problemes.push(`${etiquette} : « au plus ${observe} » est FAUX dans le monde vrai (${vrai})`);
      }
      if (montant.etat === 'au-moins' && vrai < observe) {
        problemes.push(`${etiquette} : « au moins ${observe} » est FAUX dans le monde vrai (${vrai})`);
      }
      if (montant.niveau === 'certain' && vrai !== observe) {
        problemes.push(`${etiquette} : « certain » est FAUX dans le monde vrai (${vrai} au lieu de ${observe})`);
      }
      if (montant.etat !== 'exact' && montant.niveau !== 'insuffisant') {
        problemes.push(`${etiquette} : une borne est toujours « insuffisante » (niveau ${montant.niveau})`);
      }
    }
    // Le niveau « certain » d'une PÉRIODE : exactement quand les conditions de R19.2 sont toutes vraies (option activée), jamais sans l'option.
    const certaine = bilan.fiabiliteDetaillee.propre.niveau === 'certain';
    if (certaine !== periodeCertaineAttendue(cas, n)) {
      problemes.push(`mois ${n} : niveau « certain » ${certaine ? 'donné à tort' : 'refusé à tort'} (option ${cas.niveauCertain ? 'activée' : 'désactivée'})`);
    }
    // Un total « certain » exige que TOUS les mois jusqu'à lui soient certains.
    if (bilan.fiabiliteDetaillee.total.niveau === 'certain') {
      const tous = Array.from({ length: n }, (_, i) => periodeCertaineAttendue(cas, i + 1)).every(Boolean);
      if (!tous) {
        problemes.push(`mois ${n} : total « certain » alors qu'un mois précédent ne l'est pas`);
      }
    }
  }
  return problemes;
}

// ───────────────────────────── Les trois montants (R18) : un monde en milieu de mois ─────────────────────────────

export interface LigneMilieu {
  id: string;
  nature: 'revenu' | 'charge' | 'epargne';
  montant: Centimes;
  jourNominal: number;
  /** `null` = attendu (rien de saisi) ; sinon le jour du mois où le versement est saisi (peut être APRÈS la date du calcul). */
  jourReel: number | null;
}

export interface CasMilieu {
  f: FaitsMoteur;
  b: FaitsBudgets;
  aujourdhui: string;
  jourDuCalcul: number;
  aJour: boolean;
  lignes: LigneMilieu[];
  rentrees: { id: string; jour: number; montant: Centimes }[];
  depenses: { id: string; jour: number; montant: Centimes; dansBudget: boolean }[];
  dotation: Centimes;
}

export function tirerCasMilieu(h: () => number): CasMilieu {
  const jourDuCalcul = entier(h, 5, 25);
  const regles: { id: string; nature: LigneMilieu['nature']; montant: Centimes; jour: number; categorie?: string }[] = [
    { id: 'salaire', nature: 'revenu', montant: entier(h, 150_000, 400_000), jour: entier(h, 1, 28) },
  ];
  const nombreDeCharges = entier(h, 2, 4);
  for (let i = 1; i <= nombreDeCharges; i++) {
    regles.push({ id: `charge-${i}`, nature: 'charge', montant: entier(h, 2_000, 90_000), jour: entier(h, 1, 28), categorie: `categorie-${i}` });
  }
  if (h() < 0.6) {
    regles.push({ id: 'epargne', nature: 'epargne', montant: entier(h, 2_000, 30_000), jour: entier(h, 1, 28) });
  }
  const lignes: LigneMilieu[] = regles.map((r) => ({
    id: r.id,
    nature: r.nature,
    montant: r.montant,
    jourNominal: r.jour,
    jourReel: h() < 0.55 ? Math.min(28, Math.max(1, r.jour + entier(h, -2, 8))) : null,
  }));
  const dotation = entier(h, 10_000, 70_000);
  const rentrees = h() < 0.3 ? [{ id: 'vente', jour: entier(h, 1, 28), montant: entier(h, 1_000, 20_000) }] : [];
  const depenses: CasMilieu['depenses'] = [];
  let reste = dotation;
  for (let k = 1; k <= entier(h, 0, 4); k++) {
    const dansBudget = h() < 0.5;
    // Une dépense dans le budget ne le dépasse jamais (aucun dépassement dans ce modèle de référence).
    const montant = dansBudget ? Math.min(reste, entier(h, 300, 9_000)) : entier(h, 300, 9_000);
    if (dansBudget) {
      reste -= montant;
    }
    if (montant > 0) {
      depenses.push({ id: `d${k}`, jour: entier(h, 1, 28), montant, dansBudget });
    }
  }
  const aJour = h() < 0.5;

  const statuts: StatutEcheance[] = [];
  const versements: Versement[] = [];
  for (const l of lignes) {
    if (l.jourReel !== null) {
      const cle = cleEcheance(l.id, `2027-01-${jour(l.jourNominal)}`);
      versements.push({ id: `v-${l.id}`, echeanceCle: cle, dateReelle: `2027-01-${jour(l.jourReel)}`, montant: l.montant });
      statuts.push({ cle, complete: true });
    }
  }
  const reglesFaits: RegleRecurrente[] = regles.map((r) => {
    const base = mensuelle(r.id, r.nature, r.id, r.montant, r.jour);
    return r.categorie === undefined ? base : { ...base, categorie: r.categorie };
  });
  const f: FaitsMoteur = faits({
    regles: reglesFaits,
    statuts,
    versements,
    rentreesOccasionnelles: rentrees.map((r) => ({ id: r.id, dateReelle: `2027-01-${jour(r.jour)}`, montant: r.montant, libelle: r.id })),
  });
  const aujourdhui = `2027-01-${jour(jourDuCalcul)}`;
  const b: FaitsBudgets = {
    budgets: [budget('b1', dotation, ['courses'])],
    depenses: depenses.map((d) => depense(d.id, `2027-01-${jour(d.jour)}`, d.montant, d.dansBudget ? 'courses' : 'divers')),
    ...(aJour ? { confirmations: [confirmer(1, aujourdhui, `${aujourdhui}T22:00:00Z`)] } : {}),
  };
  return { f, b, aujourdhui, jourDuCalcul, aJour, lignes, rentrees, depenses, dotation };
}

/** Le calcul de référence des trois montants, écrit autrement que le moteur (sommes sur les faits bruts). */
export function reference(cas: CasMilieu) {
  const t = cas.jourDuCalcul;
  const realise = (l: LigneMilieu): boolean => l.jourReel !== null && l.jourReel <= t;
  const plusTard = (l: LigneMilieu): boolean => l.jourReel !== null && l.jourReel > t;
  const sens = (l: LigneMilieu): number => (l.nature === 'revenu' ? 1 : -1);
  const argent =
    somme(cas.lignes.filter(realise).map((l) => sens(l) * l.montant)) +
    somme(cas.rentrees.filter((r) => r.jour <= t).map((r) => r.montant)) -
    somme(cas.depenses.filter((d) => d.jour <= t).map((d) => d.montant));
  const aVenir = (nature: LigneMilieu['nature']): Centimes => somme(cas.lignes.filter((l) => l.nature === nature && l.jourReel === null).map((l) => l.montant));
  const dejaSaisi =
    somme(cas.lignes.filter(plusTard).map((l) => sens(l) * l.montant)) +
    somme(cas.rentrees.filter((r) => r.jour > t).map((r) => r.montant)) -
    somme(cas.depenses.filter((d) => d.jour > t).map((d) => d.montant));
  const revenusCaptes = somme(cas.lignes.filter((l) => l.nature === 'revenu').map((l) => l.montant)) + somme(cas.rentrees.map((r) => r.montant));
  const charges = somme(cas.lignes.filter((l) => l.nature === 'charge').map((l) => l.montant));
  const epargne = somme(cas.lignes.filter((l) => l.nature === 'epargne').map((l) => l.montant));
  const horsBudget = somme(cas.depenses.filter((d) => !d.dansBudget).map((d) => d.montant));
  const dansBudget = somme(cas.depenses.filter((d) => d.dansBudget).map((d) => d.montant));
  const resteLibre = revenusCaptes - charges - epargne - cas.dotation - horsBudget;
  const budgetsRestants = cas.dotation - dansBudget;
  const passeesNonSaisies = cas.lignes.filter((l) => l.jourReel === null && l.jourNominal < t);
  return {
    argent,
    revenusAVenir: aVenir('revenu'),
    chargesAVenir: aVenir('charge'),
    epargneAVenir: aVenir('epargne'),
    dejaSaisi,
    prevu: resteLibre + budgetsRestants,
    resteLibre,
    budgetsRestants,
    passeesNonSaisies,
    futurs: cas.lignes.filter(plusTard).length + cas.rentrees.filter((r) => r.jour > t).length + cas.depenses.filter((d) => d.jour > t).length,
  };
}


export type EtatArgent = 'exact' | 'au-plus' | 'au-moins' | 'partiel';

/** L'état attendu de l'argent restant à ce jour : les échéances passées non saisies sont des manques (revenu : plus haut ; charge ou épargne : plus bas). */
export function etatArgentAttendu(cas: CasMilieu): EtatArgent {
  const manques = reference(cas).passeesNonSaisies.map((l) => l.nature);
  const haut = manques.includes('revenu');
  const bas = manques.some((n) => n !== 'revenu');
  if (!haut && !bas) {
    return 'exact';
  }
  if (haut && bas) {
    return 'partiel';
  }
  if (bas) {
    return 'au-plus';
  }
  return cas.aJour ? 'au-moins' : 'partiel';
}

/** Les problèmes des trois montants d'un bilan, comparés au calcul de référence. */
export function verifierTroisMontants(cas: CasMilieu, bilan: ResultatFiabilite['periodes'][number]): string[] {
  const attendu = reference(cas);
  const t = bilan.fiabiliteDetaillee.trois;
  const erreurs: string[] = [];
  const etatA = etatArgentAttendu(cas);
  if (t.argentRestant === null) {
    erreurs.push('argent restant absent alors que la date du calcul est donnée');
  } else {
    if (t.argentRestant.etat !== etatA) {
      erreurs.push(`argent restant : état ${t.argentRestant.etat} au lieu de ${etatA}`);
    }
    const valeurAttendue = etatA === 'partiel' ? null : attendu.argent;
    if (t.argentRestant.valeur !== valeurAttendue) {
      erreurs.push(`argent restant ${String(t.argentRestant.valeur)} au lieu de ${String(valeurAttendue)}`);
    }
  }
  if (t.restePrevisionnel.valeur !== attendu.prevu) {
    erreurs.push(`reste prévisionnel ${String(t.restePrevisionnel.valeur)} au lieu de ${attendu.prevu}`);
  }
  if (t.resteLibre.valeur !== attendu.resteLibre || bilan.resteLibre !== attendu.resteLibre) {
    erreurs.push(`reste libre ${String(t.resteLibre.valeur)} (moteur ${String(bilan.resteLibre)}) au lieu de ${attendu.resteLibre}`);
  }
  const termes: Record<string, number> = {
    revenusAVenir: attendu.revenusAVenir,
    chargesAVenir: attendu.chargesAVenir,
    epargneAVenir: attendu.epargneAVenir,
    dejaSaisiDatePlusTard: attendu.dejaSaisi,
    budgetsRestants: attendu.budgetsRestants,
  };
  for (const [nom, valeur] of Object.entries(termes)) {
    const lu = (t.termes as unknown as Record<string, number>)[nom];
    if (lu !== valeur) {
      erreurs.push(`terme ${nom} : ${String(lu)} au lieu de ${valeur}`);
    }
  }
  if (!t.termes.juste) {
    erreurs.push('la chaîne n\'est pas déclarée juste');
  }
  if (t.faitsDatesPlusTard.length !== attendu.futurs) {
    erreurs.push(`${t.faitsDatesPlusTard.length} faits datés plus tard au lieu de ${attendu.futurs}`);
  }
  const passees = [...t.echeancesPasseesNonConfirmees].sort();
  const passeesAttendues = attendu.passeesNonSaisies.map((l) => `${l.id}@2027-01-${jour(l.jourNominal)}`).sort();
  if (JSON.stringify(passees) !== JSON.stringify(passeesAttendues)) {
    erreurs.push(`échéances passées non confirmées ${passees.join(',')} au lieu de ${passeesAttendues.join(',')}`);
  }
  if (t.argentRestant !== null && t.argentRestant.valeur !== null && t.restePrevisionnel.valeur !== null) {
    const somme4 = t.argentRestant.valeur + t.termes.revenusAVenir - t.termes.chargesAVenir - t.termes.epargneAVenir + t.termes.dejaSaisiDatePlusTard;
    if (somme4 !== t.restePrevisionnel.valeur) {
      erreurs.push('la chaîne annoncée ne se referme pas');
    }
  }
  if (t.resteLibre.niveau === 'certain' || t.restePrevisionnel.niveau === 'certain') {
    erreurs.push('le reste prévisionnel et le reste libre ne sont jamais « certains »');
  }
  return erreurs;
}
