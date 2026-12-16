// Tirages au hasard et références ÉCRITES AUTREMENT QUE LE MOTEUR pour les décisions D-C30 à D-C34. Ce fichier n'est pas un test.
// TOUTES les données sont inventées (règle du dépôt public : aucune donnée financière réelle).
//
// Deux familles de situations :
//  1. UN fait (un versement de 95,00 € rattaché à une échéance au hasard), marqué « payé par anticipation » avec une confirmation de toutes sortes (aucune, valide,
//     avant la date, après le calcul, périmée par le montant, la date, l'empreinte ou le numéro de révision) : la référence donne l'état du fait par la règle écrite
//     dans le programme (`docs/etape-2c2-d-c29-recette.md`, section 11), sans recopier le moteur.
//  2. DEUX ou TROIS mois : une assurance et une prime à confirmer ou non, certains mois, avec ou sans échéance passée non saisie : la référence donne la borne de
//     « argent restant + report » par les extrêmes (D-C33) : le cumul de trésorerie « tout est payé », corrigé du seul fait de la période courante.

import { cleEcheance, type Centimes, type DateCivile, type FiabilitePeriode, type PaiementAnticipe, type RealiteDuFait, type ResultatFiabilite } from '../../../src/engine/index';
import { complete, dateDuMois, E, marqueur, REALITE, troisDuMois } from './aides-revision';
import { dateDe, SANS_CONFIRMATION } from './aides-anticipes';
import { choisir } from './aides-report-tirages';

// ───────────────────────────── 1. Un fait ─────────────────────────────

export type EcheanceDeRattachement = 'assurance' | 'abonnement' | 'credit' | 'epargne' | 'salaire';

export interface CasRevision {
  rattacheA: EcheanceDeRattachement;
  /** La date réelle du versement (18 à 22 janvier). */
  date: DateCivile;
  montant: Centimes;
  /** La date du calcul (21 à 24 janvier). */
  aujourdhui: DateCivile;
  /** Le fait est-il déclaré payé par anticipation ? */
  marque: boolean;
  /** Le numéro de révision financière COURANT du fait (posé par l'application ; absent = 0). */
  revisionDuFait: number | undefined;
  confirmation: null | { faiteLe: DateCivile; montant: Centimes; dateDuFait: DateCivile; realite: RealiteDuFait | undefined; revisionFinanciere: number | undefined };
}

export type EtatReference = 'realise' | 'prevu' | 'non-confirme' | 'confirmation-avant-la-date' | 'confirmation-apres-le-calcul' | 'modifie-depuis-la-confirmation' | 'realite-modifiee' | 'revision-modifiee';

/** La réalité ACTUELLE du versement, selon l'échéance à laquelle il est rattaché (nature de la ligne et sens). */
export function realiteActuelle(rattacheA: EcheanceDeRattachement): RealiteDuFait {
  switch (rattacheA) {
    case 'assurance':
    case 'abonnement':
      return REALITE.charge;
    case 'credit':
      return REALITE.credit;
    case 'epargne':
      return REALITE.epargne;
    case 'salaire':
      return REALITE.revenu;
  }
}

const memeRealite = (a: RealiteDuFait, b: RealiteDuFait): boolean => a.nature === b.nature && a.sens === b.sens;

/** L'état attendu d'un fait, écrit comme la règle (tableau 10.4 du programme et ordre des raisons) : jamais recopié du moteur. */
export function etatAttendu(cas: CasRevision): EtatReference {
  if (cas.date > cas.aujourdhui) {
    return 'prevu';
  }
  if (!cas.marque) {
    return 'realise';
  }
  const c = cas.confirmation;
  if (c === null) {
    return 'non-confirme';
  }
  if (c.montant !== cas.montant || c.dateDuFait !== cas.date) {
    return 'modifie-depuis-la-confirmation';
  }
  if (c.realite !== undefined && !memeRealite(c.realite, realiteActuelle(cas.rattacheA))) {
    return 'realite-modifiee';
  }
  if ((c.revisionFinanciere ?? 0) !== (cas.revisionDuFait ?? 0)) {
    return 'revision-modifiee';
  }
  if (c.faiteLe < cas.date) {
    return 'confirmation-avant-la-date';
  }
  if (c.faiteLe > cas.aujourdhui) {
    return 'confirmation-apres-le-calcul';
  }
  return 'realise';
}

const JOURS = [18, 19, 20, 21, 22] as const;
const ECHEANCES: readonly EcheanceDeRattachement[] = ['assurance', 'assurance', 'abonnement', 'credit', 'epargne', 'salaire'];
const jour = (n: number): DateCivile => dateDuMois(1, n);

/** Un fait tiré au hasard. Les cas « valides » sont fréquents (la moitié des confirmations sont faites pour être valides), les cas périmés de chaque sorte aussi. */
export function tirerCasRevision(h: () => number): CasRevision {
  const rattacheA = choisir(h, ECHEANCES);
  const date = jour(choisir(h, JOURS));
  const montant = choisir(h, [E('95,00'), E('95,00'), E('90,00')]);
  const aujourdhui = jour(choisir(h, [21, 22, 22, 22, 23, 24]));
  const marque = h() < 0.85;
  const revisionDuFait = choisir(h, [undefined, undefined, 1, 2, 3]);
  let confirmation: CasRevision['confirmation'] = null;
  if (h() < 0.8) {
    const valide = h() < 0.5;
    const dateDuFait = valide || h() < 0.8 ? date : jour(choisir(h, JOURS));
    const montantConfirme = valide || h() < 0.8 ? montant : choisir(h, [E('95,00'), E('90,00'), E('85,00')]);
    const realiteConfirmee: RealiteDuFait | undefined = valide
      ? choisir(h, [undefined, realiteActuelle(rattacheA)])
      : choisir<RealiteDuFait | undefined>(h, [undefined, realiteActuelle(rattacheA), REALITE.charge, REALITE.revenu, REALITE.credit, REALITE.epargne]);
    const revisionConfirmee = valide ? (realiteConfirmee === undefined && revisionDuFait === undefined ? undefined : revisionDuFait) : choisir(h, [undefined, 1, 2, 3, revisionDuFait]);
    const jourDuFait = Number(date.slice(8));
    const faiteLe = valide ? jour(choisir(h, [jourDuFait, jourDuFait, Math.min(jourDuFait + 1, 24)])) : jour(choisir(h, [17, 18, 19, 20, 21, 22, 23, 24]));
    confirmation = { faiteLe, montant: montantConfirme, dateDuFait, realite: realiteConfirmee, revisionFinanciere: revisionConfirmee };
  }
  return { rattacheA, date, montant, aujourdhui, marque, revisionDuFait, confirmation };
}

/** Le marqueur du cas, tel que l'application le produirait (les champs absents ne sont jamais écrits). */
export function marqueurDuCas(cas: CasRevision): PaiementAnticipe | undefined {
  if (!cas.marque) {
    return undefined;
  }
  const c = cas.confirmation;
  if (c === null) {
    return cas.revisionDuFait === undefined ? SANS_CONFIRMATION : marqueur(null, cas.revisionDuFait);
  }
  return marqueur(
    {
      faiteLe: c.faiteLe,
      montant: c.montant,
      dateDuFait: c.dateDuFait,
      ...(c.realite === undefined ? {} : { realite: c.realite }),
      ...(c.revisionFinanciere === undefined ? {} : { revisionFinanciere: c.revisionFinanciere }),
    },
    cas.revisionDuFait,
  );
}

/** Le même cas SANS aucune confirmation (la référence « caduque ≡ aucune confirmation »). */
export const sansConfirmation = (cas: CasRevision): CasRevision => ({ ...cas, confirmation: null });
/** Le même cas SANS marqueur (la référence « effectif ≡ sans marqueur »). */
export const sansMarqueur = (cas: CasRevision): CasRevision => ({ ...cas, marque: false, confirmation: null, revisionDuFait: undefined });

// ───────────────────────────── 2. Plusieurs mois ─────────────────────────────

export type EtatAssurance = 'normale' | 'a-confirmer' | 'caduque' | 'non-saisie' | 'confirmee';
export type EtatPrime = 'aucune' | 'a-confirmer' | 'confirmee';

export interface CasMois {
  mois: number;
  assurance: EtatAssurance[];
  prime: EtatPrime[];
}

export function tirerCasMois(h: () => number): CasMois {
  const mois = choisir(h, [2, 2, 3]);
  const assurance = Array.from({ length: mois }, () => choisir<EtatAssurance>(h, ['normale', 'normale', 'a-confirmer', 'caduque', 'non-saisie', 'confirmee']));
  const prime = Array.from({ length: mois }, () => choisir<EtatPrime>(h, ['aucune', 'aucune', 'a-confirmer', 'confirmee']));
  return { mois, assurance, prime };
}

/** Une sortie « non confirmée » au sens de la règle : à confirmer, caduque ou jamais saisie (une échéance passée est « attendue », jamais « payée »). */
const sortieIncertaine = (e: EtatAssurance): boolean => e === 'a-confirmer' || e === 'caduque' || e === 'non-saisie';

export interface ReferenceMois {
  etat: 'exact' | 'au-plus' | 'au-moins' | 'partiel';
  valeur: Centimes | null;
  sens: 'aucun' | 'bas' | 'haut' | 'mixte';
}

/**
 * « Argent restant + report » du DERNIER mois, par les extrêmes (D-C33) :
 *  - le cumul de trésorerie « tout est payé et reçu » : flux de chaque mois (1 157,32 € en janvier, 1 232,32 € ensuite) plus 100,00 € par prime existante ;
 *  - un fait incertain d'un mois ANTÉRIEUR est déjà compté dans le report : sortie → le vrai montant peut être plus HAUT, prime → plus BAS ;
 *  - un fait incertain du DERNIER mois n'est pas dans son argent restant : sortie → 95,00 € de plus (le montant donné est plus haut que le vrai), prime → 100,00 € de moins.
 */
export function referenceMois(cas: CasMois): ReferenceMois {
  const dernier = cas.mois - 1;
  let total = 0;
  for (let m = 0; m < cas.mois; m += 1) {
    total += m === 0 ? E('1 157,32') : E('1 232,32');
    total += cas.prime[m] === 'aucune' ? 0 : E('100,00');
  }
  let valeur = total;
  let haut = false;
  let bas = false;
  for (let m = 0; m < cas.mois; m += 1) {
    const sortie = sortieIncertaine(cas.assurance[m]!);
    const entree = cas.prime[m] === 'a-confirmer';
    if (m < dernier) {
      haut = haut || sortie;
      bas = bas || entree;
    } else {
      bas = bas || sortie;
      haut = haut || entree;
      valeur += sortie ? E('95,00') : 0;
      valeur -= entree ? E('100,00') : 0;
    }
  }
  if (haut && bas) {
    return { etat: 'partiel', valeur: null, sens: 'mixte' };
  }
  return { etat: haut ? 'au-moins' : bas ? 'au-plus' : 'exact', valeur, sens: haut ? 'haut' : bas ? 'bas' : 'aucun' };
}

/** Les marqueurs d'un mois, tels que l'application les produirait. */
export function marqueurAssurance(etat: EtatAssurance, m: number): PaiementAnticipe | undefined {
  const date = dateDuMois(m, 22);
  switch (etat) {
    case 'normale':
    case 'non-saisie':
      return undefined;
    case 'a-confirmer':
      return SANS_CONFIRMATION;
    case 'caduque':
      return marqueur({ faiteLe: date, montant: E('95,00'), dateDuFait: date, realite: REALITE.charge, revisionFinanciere: 1 }, 2);
    case 'confirmee':
      return complete(date, E('95,00'), date, REALITE.charge, 1);
  }
}

export function marqueurPrime(etat: EtatPrime, m: number): PaiementAnticipe | undefined {
  switch (etat) {
    case 'aucune':
      return undefined;
    case 'a-confirmer':
      return SANS_CONFIRMATION;
    case 'confirmee':
      return complete(dateDuMois(m, 18), E('100,00'), dateDuMois(m, 18), REALITE.rentree, 1);
  }
}

// ───────────────────────────── Les vérificateurs (utilisés par les propriétés et par les défauts volontaires) ─────────────────────────────

const MOTS_INTERDITS = /disponible|en banque|solde|urgent|vite|immédiat|dépêch|!/i;

/** Tout ce qu'un fait tiré doit respecter : sa raison, son empreinte, son numéro, son avertissement, et (rattaché à l'assurance) son argent restant. */
export function verifierRevision(cas: CasRevision, fiabilite: FiabilitePeriode): string[] {
  const erreurs: string[] = [];
  const attendu = etatAttendu(cas);
  const t = fiabilite.trois;
  const id = cleEcheance(cas.rattacheA, dateDe(cas.rattacheA));
  const aConfirmer = (t.faitsAConfirmer ?? []).filter((x) => x.id === id);
  const prevus = t.faitsDatesPlusTard.filter((x) => x.id === id);

  // 1. L'état et la raison.
  if (attendu === 'realise') {
    if (aConfirmer.length > 0 || prevus.length > 0) {
      erreurs.push('un fait réalisé est listé « à confirmer » ou « prévu »');
    }
  } else if (attendu === 'prevu') {
    if (prevus.length !== 1 || aConfirmer.length > 0) {
      erreurs.push('un fait daté après le calcul doit être « prévu » et jamais « à confirmer »');
    }
  } else if (aConfirmer.length !== 1) {
    erreurs.push(`${aConfirmer.length} faits à confirmer au lieu d'un (raison attendue : ${attendu})`);
  } else if (aConfirmer[0]!.raison !== attendu) {
    erreurs.push(`raison « ${aConfirmer[0]!.raison} » au lieu de « ${attendu} »`);
  }

  // 2. Les empreintes à recopier : mêmes identifiants et même ordre que les faits à confirmer, avec la réalité ACTUELLE et le numéro COURANT.
  const empreintes = t.empreintesAConfirmer;
  if (t.faitsAConfirmer === undefined) {
    if (empreintes !== undefined) {
      erreurs.push('une liste d\'empreintes existe sans aucun fait à confirmer');
    }
  } else if (empreintes === undefined || JSON.stringify(empreintes.map((x) => x.id)) !== JSON.stringify(t.faitsAConfirmer.map((x) => x.id))) {
    erreurs.push('la liste des empreintes ne suit pas celle des faits à confirmer');
  } else {
    for (const e of empreintes) {
      const reelle = realiteActuelle(cas.rattacheA);
      if (e.id === id && (e.realite.nature !== reelle.nature || e.realite.sens !== reelle.sens)) {
        erreurs.push(`empreinte ${e.realite.nature}/${e.realite.sens} au lieu de ${reelle.nature}/${reelle.sens}`);
      }
      if (e.id === id && e.revisionFinanciere !== cas.revisionDuFait) {
        erreurs.push(`numéro ${String(e.revisionFinanciere)} au lieu de ${String(cas.revisionDuFait)}`);
      }
    }
  }

  // 3. L'avertissement A9 : un seul par fait à confirmer, avec la même raison, sans mot interdit.
  const a9 = fiabilite.avertissements.filter((a) => a.code === ('A9' as string));
  if (a9.length !== (t.faitsAConfirmer ?? []).length) {
    erreurs.push(`${a9.length} avertissements A9 pour ${(t.faitsAConfirmer ?? []).length} faits à confirmer`);
  }
  for (const a of a9) {
    const fait = (t.faitsAConfirmer ?? []).find((x) => x.id === a.donnees['reference']);
    if (fait === undefined || a.donnees['raison'] !== fait.raison) {
      erreurs.push('la raison de l\'avertissement A9 n\'est pas celle du fait');
    }
    if (MOTS_INTERDITS.test(a.message) || !/confirm/i.test(a.message)) {
      erreurs.push('un texte A9 contient un mot interdit ou ne parle pas de confirmation');
    }
  }

  // 4. L'argent restant (versement rattaché à l'assurance : aucune autre échéance passée non saisie ne trouble la lecture).
  if (cas.rattacheA === 'assurance' && t.argentRestant !== null) {
    const sans = 186502; // 3 500,00 − 1 559,98 − 75,00 : tout CP-13 payé le jour dit SAUF l'assurance
    const a = t.argentRestant;
    if (attendu === 'realise') {
      if (a.etat !== 'exact' || a.valeur !== sans - cas.montant) {
        erreurs.push(`argent restant ${a.etat}/${String(a.valeur)} au lieu de exact/${sans - cas.montant}`);
      }
    } else if (attendu === 'prevu') {
      if (a.etat !== 'exact' || a.valeur !== sans) {
        erreurs.push(`argent restant ${a.etat}/${String(a.valeur)} au lieu de exact/${sans} (fait prévu)`);
      }
    } else if (a.etat !== 'au-plus' || a.valeur !== sans || a.niveau !== 'insuffisant' || a.sens !== 'bas') {
      erreurs.push(`argent restant ${a.etat}/${String(a.valeur)}/${a.niveau}/${a.sens} au lieu de au-plus/${sans}/insuffisant/bas`);
    }
  }
  return erreurs;
}

/** Tout ce qu'une situation de plusieurs mois doit respecter : « argent restant + report » du dernier mois est celui de la référence par les extrêmes. */
export function verifierMois(cas: CasMois, resultat: ResultatFiabilite): string[] {
  const erreurs: string[] = [];
  const attendu = referenceMois(cas);
  const a = troisDuMois(resultat, cas.mois).avecReport?.argentRestantFiable;
  if (a === undefined || a === null) {
    return ['argentRestantFiable absent'];
  }
  if (a.etat !== attendu.etat) {
    erreurs.push(`état ${a.etat} au lieu de ${attendu.etat}`);
  }
  if (a.valeur !== attendu.valeur) {
    erreurs.push(`valeur ${String(a.valeur)} au lieu de ${String(attendu.valeur)}`);
  }
  if (a.sens !== attendu.sens) {
    erreurs.push(`sens ${a.sens} au lieu de ${attendu.sens}`);
  }
  if (a.niveau !== (attendu.etat === 'exact' ? 'probable' : 'insuffisant')) {
    erreurs.push(`niveau ${a.niveau}`);
  }
  if (attendu.etat === 'partiel' && !a.raisons.includes('sens-opposes')) {
    erreurs.push('calcul partiel sans la raison « sens-opposes »');
  }
  if (attendu.etat !== 'partiel' && a.raisons.length > 0) {
    erreurs.push(`raisons ${a.raisons.join(',')} pour un montant ou une borne`);
  }
  return erreurs;
}
