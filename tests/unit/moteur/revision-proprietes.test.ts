import { describe, expect, it } from 'vitest';
import { calculerAu, dateDe } from './aides-anticipes';
import { calculerF } from './aides-fiabilite';
import { geler, melangeur } from './aides-report';
import {
  type CasMois,
  type CasRevision,
  etatAttendu,
  marqueurAssurance,
  marqueurDuCas,
  marqueurPrime,
  referenceMois,
  sansConfirmation,
  sansMarqueur,
  tirerCasMois,
  tirerCasRevision,
} from './aides-revision-tirages';
import { mondeMois, mondeVersement, mois, troisDuMois, type OptionsMondeMois } from './aides-revision';
import { cleEcheance } from '../../../src/engine/index';

// D-C30 À D-C34 — PREUVES SUR DES TIRAGES AU HASARD. Graine fixe ; `KOMBIEN_CAS_ALEATOIRES` change le nombre de cas (un million lors de la vérification finale).
// Tests écrits AVANT le code. Les références sont écrites AUTREMENT que le moteur (`aides-revision-tirages.ts`) : l'état d'un fait par la règle du tableau 10.4 du
// programme, la borne de « argent restant + report » par les extrêmes.
//   P-R1  Pour un fait tiré (rattachement, dates, montants, empreinte, numéros de révision, confirmation de toutes sortes) : la raison donnée par le moteur est
//         exactement celle de la règle (ou « réalisé », ou « prévu »).
//   P-R2  Une confirmation caduque, quelle qu'en soit la raison, a EXACTEMENT les effets d'une confirmation absente (seule la raison change).
//   P-R3  Un fait réalisé ou prévu donne EXACTEMENT le résultat du monde sans marqueur ; sans marqueur, aucun champ nouveau n'apparaît.
//   P-R4  « Argent restant + report » de deux ou trois mois : état, valeur (jamais de valeur pour un calcul partiel) et sens sont ceux de la référence par les extrêmes ;
//         les entrées ne sont jamais écrites.

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '4000');
const DELAI = Math.max(300_000, NOMBRE * 60);

const json = (valeur: unknown): unknown => JSON.parse(JSON.stringify(valeur)) as unknown;
/** Les trois montants sans la raison ni l'empreinte (seuls des textes et des numéros à recopier : jamais des chiffres). */
const sansRaison = (valeur: unknown): unknown => JSON.parse(JSON.stringify(valeur, (cle, v: unknown) => (cle === 'raison' || cle === 'empreintesAConfirmer' ? undefined : v))) as unknown;

function calculerCas(cas: CasRevision) {
  const m = marqueurDuCas(cas);
  return mois(
    calculerAu(
      cas.aujourdhui,
      mondeVersement({ rattacheA: cas.rattacheA, date: cas.date, montant: cas.montant, ...(m === undefined ? {} : { marqueur: m }) }),
    ),
    1,
  ).fiabiliteDetaillee;
}

describe('D-C30 à D-C34 — P-R1 : chaque fait tiré a EXACTEMENT l\'état de la règle écrite', () => {
  it(`${NOMBRE} faits au hasard : la raison, « réalisé » ou « prévu », jamais autre chose ; chaque raison est rencontrée`, () => {
    const h = melangeur(20271216);
    const problemes: string[] = [];
    const vus: Record<string, number> = {};
    for (let i = 0; i < NOMBRE; i++) {
      const cas = tirerCasRevision(h);
      const attendu = etatAttendu(cas);
      vus[attendu] = (vus[attendu] ?? 0) + 1;
      const t = calculerCas(cas).trois;
      const id = cleEcheance(cas.rattacheA, dateDe(cas.rattacheA));
      const aConfirmer = (t.faitsAConfirmer ?? []).filter((x) => x.id === id);
      const prevus = t.faitsDatesPlusTard.filter((x) => x.id === id);
      let trouve: string;
      if (aConfirmer.length === 1) {
        trouve = aConfirmer[0]!.raison;
      } else if (prevus.length === 1) {
        trouve = 'prevu';
      } else if (aConfirmer.length === 0 && prevus.length === 0) {
        trouve = 'realise';
      } else {
        trouve = `incoherent (${aConfirmer.length} à confirmer, ${prevus.length} prévus)`;
      }
      if (trouve !== attendu && problemes.length < 10) {
        problemes.push(`cas ${i} : ${JSON.stringify(cas)} → moteur « ${trouve} », règle « ${attendu} »`);
      }
      // L'empreinte à recopier existe exactement pour les faits à confirmer, dans le même ordre.
      const empreintes = t.empreintesAConfirmer ?? [];
      if (JSON.stringify(empreintes.map((x) => x.id)) !== JSON.stringify((t.faitsAConfirmer ?? []).map((x) => x.id)) && problemes.length < 10) {
        problemes.push(`cas ${i} : la liste d'empreintes ne suit pas la liste des faits à confirmer`);
      }
    }
    expect(problemes).toEqual([]);
    const minimum = Math.max(3, Math.floor(NOMBRE / 400));
    for (const etat of ['realise', 'prevu', 'non-confirme', 'confirmation-avant-la-date', 'confirmation-apres-le-calcul', 'modifie-depuis-la-confirmation', 'realite-modifiee', 'revision-modifiee']) {
      expect(vus[etat] ?? 0, `état « ${etat} » trop rare`).toBeGreaterThanOrEqual(minimum);
    }
  }, DELAI);
});

describe('D-C30 à D-C34 — P-R2 : une confirmation caduque a EXACTEMENT les effets d\'une confirmation absente', () => {
  it(`${NOMBRE} faits au hasard : mêmes chiffres, même liste, même argent restant, même reste libre ; seule la raison (et l'empreinte à recopier) change`, () => {
    const h = melangeur(20271217);
    const problemes: string[] = [];
    let compares = 0;
    for (let i = 0; i < NOMBRE; i++) {
      const cas = tirerCasRevision(h);
      const etat = etatAttendu(cas);
      if (etat === 'realise' || etat === 'prevu' || !cas.marque) {
        continue;
      }
      compares += 1;
      const avec = calculerCas(cas);
      const sans = calculerCas(sansConfirmation(cas));
      if (JSON.stringify(sansRaison(avec.trois)) !== JSON.stringify(sansRaison(sans.trois)) && problemes.length < 10) {
        problemes.push(`cas ${i} : ${JSON.stringify(cas)}`);
      }
      if (JSON.stringify(json({ ...avec, trois: null, avertissements: null })) !== JSON.stringify(json({ ...sans, trois: null, avertissements: null })) && problemes.length < 10) {
        problemes.push(`cas ${i} (propre, total ou conditions) : ${JSON.stringify(cas)}`);
      }
    }
    expect(problemes).toEqual([]);
    expect(compares).toBeGreaterThanOrEqual(Math.floor(NOMBRE / 4));
  }, DELAI);
});

describe('D-C30 à D-C34 — P-R3 : un fait réalisé ou prévu donne EXACTEMENT le résultat du monde sans marqueur ; sans marqueur, aucun champ nouveau', () => {
  it(`${NOMBRE} faits au hasard : le résultat est identique à celui du même monde SANS marqueur (anciennes données)`, () => {
    const h = melangeur(20271218);
    const problemes: string[] = [];
    let compares = 0;
    let sansMarque = 0;
    for (let i = 0; i < NOMBRE; i++) {
      const cas = tirerCasRevision(h);
      const etat = etatAttendu(cas);
      if (!cas.marque) {
        sansMarque += 1;
        if (/empreinte|AConfirmer|realite|revisionFinanciere/.test(JSON.stringify(calculerCas(cas).trois)) && problemes.length < 10) {
          problemes.push(`cas ${i} : un champ nouveau apparaît sans marqueur`);
        }
      }
      if (etat !== 'realise' && etat !== 'prevu') {
        continue;
      }
      compares += 1;
      if (JSON.stringify(json(calculerCas(cas))) !== JSON.stringify(json(calculerCas(sansMarqueur(cas)))) && problemes.length < 10) {
        problemes.push(`cas ${i} : ${JSON.stringify(cas)}`);
      }
    }
    expect(problemes).toEqual([]);
    expect(compares).toBeGreaterThanOrEqual(Math.floor(NOMBRE / 8));
    expect(sansMarque).toBeGreaterThanOrEqual(Math.floor(NOMBRE / 20));
  }, DELAI);
});

function optionsDuCas(cas: CasMois): OptionsMondeMois {
  const assurance: Record<number, NonNullable<ReturnType<typeof marqueurAssurance>>> = {};
  const primes: Record<number, NonNullable<ReturnType<typeof marqueurPrime>>> = {};
  const sansAssurance: number[] = [];
  cas.assurance.forEach((etat, i) => {
    const m = i + 1;
    const marque = marqueurAssurance(etat, m);
    if (marque !== undefined) {
      assurance[m] = marque;
    }
    if (etat === 'non-saisie') {
      sansAssurance.push(m);
    }
  });
  cas.prime.forEach((etat, i) => {
    const marque = marqueurPrime(etat, i + 1);
    if (marque !== undefined) {
      primes[i + 1] = marque;
    }
  });
  return { mois: cas.mois, assurance, primes, sansAssurance };
}

describe('D-C33 — P-R4 : « argent restant + report » sur deux ou trois mois est celui de la référence par les extrêmes', () => {
  it(`${Math.floor(NOMBRE / 2)} situations de deux ou trois mois : état, valeur (jamais de valeur pour un calcul partiel), sens, niveau, raison des sens opposés ; entrées jamais écrites`, () => {
    const h = melangeur(20271219);
    const nombre = Math.floor(NOMBRE / 2);
    const problemes: string[] = [];
    const vus = { exact: 0, 'au-plus': 0, 'au-moins': 0, partiel: 0 };
    for (let i = 0; i < nombre; i++) {
      const cas = tirerCasMois(h);
      const options = optionsDuCas(cas);
      const { f, b } = mondeMois(options);
      geler(f);
      geler(b);
      const resultat = calculerF(f, b, {}, cas.mois, { aujourdhui: `2027-0${cas.mois + 1}-01` });
      const attendu = referenceMois(cas);
      vus[attendu.etat] += 1;
      const a = troisDuMois(resultat, cas.mois).avecReport?.argentRestantFiable;
      const dit = (texte: string): void => {
        if (problemes.length < 10) {
          problemes.push(`cas ${i} (${JSON.stringify(cas)}) : ${texte}`);
        }
      };
      if (a === undefined || a === null) {
        dit('argentRestantFiable absent');
        continue;
      }
      if (a.etat !== attendu.etat) {
        dit(`état ${a.etat} au lieu de ${attendu.etat}`);
      }
      if (a.valeur !== attendu.valeur) {
        dit(`valeur ${String(a.valeur)} au lieu de ${String(attendu.valeur)}`);
      }
      if (a.sens !== attendu.sens) {
        dit(`sens ${a.sens} au lieu de ${attendu.sens}`);
      }
      if (a.niveau !== (attendu.etat === 'exact' ? 'probable' : 'insuffisant')) {
        dit(`niveau ${a.niveau}`);
      }
      if (attendu.etat === 'partiel' && !a.raisons.includes('sens-opposes')) {
        dit('calcul partiel sans la raison « sens-opposes »');
      }
      if (attendu.etat !== 'partiel' && a.raisons.length > 0) {
        dit(`raisons ${a.raisons.join(',')} pour un montant ou une borne`);
      }
      // Le nombre `avecReport.argentRestant` est conservé tel quel (jamais présenté seul) : il existe exactement quand l'argent restant PROPRE du mois a une valeur
      // (règle du lot 2C-2, inchangée : un argent restant propre en calcul partiel n'a pas de nombre) et vaut alors cette valeur plus le report entrant.
      const trois = troisDuMois(resultat, cas.mois);
      const nombreAttendu = trois.argentRestant === null || trois.argentRestant.valeur === null ? null : trois.argentRestant.valeur + trois.avecReport!.entrant;
      if (trois.avecReport!.argentRestant !== nombreAttendu) {
        dit(`le nombre avecReport.argentRestant est ${String(trois.avecReport!.argentRestant)} au lieu de ${String(nombreAttendu)}`);
      }
      // Le nombre de faits à confirmer de chaque mois est celui des faits incertains tirés.
      cas.assurance.forEach((etat, k) => {
        const attendus = (etat === 'a-confirmer' || etat === 'caduque' ? 1 : 0) + (cas.prime[k] === 'a-confirmer' ? 1 : 0);
        const trouves = (troisDuMois(resultat, k + 1).faitsAConfirmer ?? []).length;
        if (trouves !== attendus) {
          dit(`mois ${k + 1} : ${trouves} faits à confirmer au lieu de ${attendus}`);
        }
      });
    }
    expect(problemes).toEqual([]);
    const minimum = Math.max(3, Math.floor(nombre / 300));
    for (const etat of ['exact', 'au-plus', 'au-moins', 'partiel'] as const) {
      expect(vus[etat], `état « ${etat} » trop rare`).toBeGreaterThanOrEqual(minimum);
    }
  }, DELAI);

  it('la référence et le calcul à la main de la table validée : sortie en janvier → février « au moins » 2 389,64 € ; sorties en janvier et février → partiel', () => {
    expect(referenceMois({ mois: 2, assurance: ['a-confirmer', 'normale'], prime: ['aucune', 'aucune'] })).toEqual({ etat: 'au-moins', valeur: 238964, sens: 'haut' });
    expect(referenceMois({ mois: 2, assurance: ['a-confirmer', 'a-confirmer'], prime: ['aucune', 'aucune'] })).toEqual({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(referenceMois({ mois: 2, assurance: ['normale', 'normale'], prime: ['a-confirmer', 'a-confirmer'] })).toEqual({ etat: 'partiel', valeur: null, sens: 'mixte' });
    expect(referenceMois({ mois: 2, assurance: ['normale', 'a-confirmer'], prime: ['a-confirmer', 'aucune'] })).toEqual({ etat: 'au-plus', valeur: 258464, sens: 'bas' });
  });
});
