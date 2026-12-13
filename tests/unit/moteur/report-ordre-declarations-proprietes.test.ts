import { describe, expect, it } from 'vitest';
import {
  calculerBilansAvecReport,
  prochainRangDeclaration,
  type DeclarationReste,
  type FaitsReport,
  type OptionsReport,
  type ResultatReport,
} from '../../../src/engine/index';
import { declaration, geler, jeuDeDepart, jusquaMois, melangeur, MOIS, rapportDe, sansHistorique } from './aides-report';
import { entier, melanger } from './aides-report-tirages';

// CORRECTION DU LOT 2C-1 — PREUVES SUR DES TIRAGES AU HASARD de l'ordre des déclarations (graine fixe ; `KOMBIEN_CAS_ALEATOIRES` change le nombre
// de tirages). Tests écrits AVANT le code. Le vérificateur ci-dessous est écrit autrement que le moteur (candidats explicites, aucun tri) et ne lit
// jamais le moteur. Propriétés : O-1 (la déclaration retenue ou les ambiguës sont celles que prévoit la règle), O-2 (l'ordre des faits ne change
// rien), O-3 (sans égalité d'instant ni numéro : le résultat de toujours), O-4 (après une restauration, la déclaration suivante est la dernière),
// O-5 (une ambiguïté vaut « aucune déclaration » : jamais un déficit masqué, jamais un montant préféré), O-6 (entrées intactes).

const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');
const DELAI = Math.max(120_000, NOMBRE * 12);
const ENR: OptionsReport = { ordreDesDeclarations: 'enregistrement' };
const INSTANTS = ['2027-12-01T10:00:00Z', '2027-12-01T10:00:00Z', '2027-12-01T10:00:00Z', '2027-12-02T09:00:00Z', '2027-11-30T08:00:00Z'];

interface Tirage {
  declarations: DeclarationReste[];
}

/** Une liste de déclarations de la période 1 : instants souvent égaux, numéros absents, complets, partiels ou en double, annulées parfois. */
function tirer(h: () => number, prefixe: string): Tirage {
  const k = entier(h, 1, 6);
  const mode = entier(h, 0, 3); // 0 aucun numéro, 1 tous numérotés et distincts, 2 numéros avec doublons, 3 numérotés au hasard (certains absents)
  const rangs = melanger(h, [1, 2, 3, 4, 5, 6, 7, 8]).slice(0, k);
  const declarations: DeclarationReste[] = [];
  for (let i = 0; i < k; i++) {
    const montant = entier(h, 0, 90_000);
    const d = declaration(`${prefixe}${String.fromCharCode(97 + entier(h, 0, 25))}${i}`, MOIS(1), montant, null, {
      faiteLe: INSTANTS[entier(h, 0, INSTANTS.length - 1)]!,
      ...(h() < 0.2 ? { annulee: true } : {}),
    });
    let rang: number | undefined;
    if (mode === 1) rang = rangs[i]!;
    else if (mode === 2) rang = entier(h, 1, 3);
    else if (mode === 3 && h() < 0.7) rang = rangs[i]!;
    declarations.push(rang === undefined ? d : { ...d, rang });
  }
  return { declarations };
}

const instantDe = (d: DeclarationReste): number => Date.parse(d.faiteLe);

/** La règle, écrite avec des candidats explicites (aucun tri, aucun parcours à l'envers comme dans le moteur). */
function attendu(declarations: readonly DeclarationReste[]): { retenue: string | null; ambigues: string[] } {
  const actives = declarations.filter((d) => d.annulee !== true);
  if (actives.length === 0) {
    return { retenue: null, ambigues: [] };
  }
  let candidats: DeclarationReste[];
  if (actives.every((d) => d.rang !== undefined)) {
    const meilleur = Math.max(...actives.map((d) => d.rang!));
    candidats = actives.filter((d) => d.rang === meilleur);
  } else {
    const dernier = Math.max(...actives.map(instantDe));
    const egales = actives.filter((d) => instantDe(d) === dernier);
    if (egales.length > 1 && egales.every((d) => d.rang !== undefined)) {
      const meilleur = Math.max(...egales.map((d) => d.rang!));
      candidats = egales.filter((d) => d.rang === meilleur);
    } else {
      candidats = egales;
    }
  }
  return candidats.length === 1 ? { retenue: candidats[0]!.id, ambigues: [] } : { retenue: null, ambigues: candidats.map((d) => d.id).sort() };
}

const rapport1 = (r: ResultatReport) => rapportDe(r, MOIS(1)).report as ReturnType<typeof rapportDe>['report'] & { declarationsAmbigues?: string[] };
const calc = (r: FaitsReport, options: OptionsReport = ENR, mois = 2): ResultatReport => {
  const { f, b } = jeuDeDepart();
  return calculerBilansAvecReport(f, b, r, jusquaMois(mois), options);
};

describe('Correction 2C-1 — preuves au hasard de l\'ordre des déclarations', () => {
  it('O-1 et O-2 : la déclaration retenue (ou les ambiguës) est celle de la règle ; l\'ordre dans lequel on donne les faits ne change AUCUN chiffre', { timeout: DELAI }, () => {
    const h = melangeur(20271213);
    const problemes: string[] = [];
    let ambiguesVues = 0;
    let retenuesVues = 0;
    for (let n = 0; n < NOMBRE && problemes.length < 5; n++) {
      const { declarations } = tirer(h, 'o');
      const faits = geler({ declarations });
      const r = calc(faits);
      const voulu = attendu(declarations);
      const vu = rapport1(r);
      if ((vu.declaration?.id ?? null) !== voulu.retenue) {
        problemes.push(`tirage ${n} : retenue ${String(vu.declaration?.id ?? null)} au lieu de ${String(voulu.retenue)}`);
      }
      if (JSON.stringify(vu.declarationsAmbigues) !== JSON.stringify(voulu.ambigues)) {
        problemes.push(`tirage ${n} : ambiguës ${JSON.stringify(vu.declarationsAmbigues)} au lieu de ${JSON.stringify(voulu.ambigues)}`);
      }
      const etats = new Map(vu.historique.map((x) => [x.declaration.id, x.etat]));
      for (const d of declarations) {
        const etatVoulu = d.annulee === true ? 'annulee' : d.id === voulu.retenue ? 'retenue' : voulu.ambigues.includes(d.id) ? 'ambigue' : 'remplacee';
        if (etats.get(d.id) !== etatVoulu) {
          problemes.push(`tirage ${n} : état de ${d.id} = ${String(etats.get(d.id))} au lieu de ${etatVoulu}`);
        }
      }
      if (voulu.ambigues.length > 0) ambiguesVues++;
      if (voulu.retenue !== null) retenuesVues++;
      const melangees = calc({ declarations: melanger(h, declarations) });
      if (JSON.stringify(melangees) !== JSON.stringify(r)) {
        problemes.push(`tirage ${n} : l'ordre des faits change le résultat`);
      }
    }
    expect(problemes).toEqual([]);
    // Le tirage doit réellement exercer les deux cas (sinon la preuve ne prouve rien).
    expect(ambiguesVues).toBeGreaterThan(NOMBRE / 20);
    expect(retenuesVues).toBeGreaterThan(NOMBRE / 4);
  });

  it('O-3 : sans égalité d\'instant parmi les déclarations non annulées ni numéro, le résultat est celui de toujours (aucun champ de plus que « declarationsAmbigues », vide)', { timeout: DELAI }, () => {
    const h = melangeur(1213);
    const problemes: string[] = [];
    for (let n = 0; n < NOMBRE && problemes.length < 5; n++) {
      const k = entier(h, 1, 5);
      const jours = melanger(h, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, k);
      const declarations = jours.map((j, i) =>
        declaration(`z${String.fromCharCode(97 + entier(h, 0, 25))}${i}`, MOIS(1), entier(h, 0, 90_000), null, { faiteLe: `2027-12-0${j}T10:00:00Z`, ...(h() < 0.2 ? { annulee: true } : {}) }),
      );
      const ancien = calc({ declarations }, {});
      const nouveau = calc({ declarations }, ENR);
      const retirer = (r: ResultatReport): unknown => JSON.parse(JSON.stringify(r, (cle, valeur: unknown) => (cle === 'declarationsAmbigues' ? undefined : valeur)));
      if (JSON.stringify(retirer(nouveau)) !== JSON.stringify(retirer(ancien))) {
        problemes.push(`tirage ${n} : le résultat diffère de l'ancien sans aucune égalité`);
      }
      if (rapport1(nouveau).declarationsAmbigues?.length !== 0) {
        problemes.push(`tirage ${n} : une ambiguïté est signalée sans égalité`);
      }
    }
    expect(problemes).toEqual([]);
  });

  it('O-4 : après une restauration (copie JSON), la déclaration enregistrée ensuite avec le numéro suivant est TOUJOURS la dernière, à n\'importe quel instant égal ou plus ancien', { timeout: DELAI }, () => {
    const h = melangeur(7);
    const problemes: string[] = [];
    for (let n = 0; n < NOMBRE && problemes.length < 5; n++) {
      const k = entier(h, 0, 5);
      const rangs = melanger(h, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, k);
      const anciennes = rangs.map((rang, i) =>
        ({ ...declaration(`o${String.fromCharCode(97 + entier(h, 0, 25))}${i}`, MOIS(1), entier(h, 0, 90_000), null, { faiteLe: INSTANTS[entier(h, 0, INSTANTS.length - 1)]!, ...(h() < 0.2 ? { annulee: true } : {}) }), rang }) as DeclarationReste,
      );
      const restauree = (JSON.parse(JSON.stringify({ declarations: anciennes })) as FaitsReport).declarations ?? [];
      const nouvelle: DeclarationReste = {
        ...declaration(`n${String.fromCharCode(97 + entier(h, 0, 25))}`, MOIS(1), entier(h, 0, 90_000), null, { faiteLe: INSTANTS[entier(h, 0, INSTANTS.length - 1)]! }),
        rang: prochainRangDeclaration(restauree),
      };
      const r = calc({ declarations: melanger(h, [...restauree, nouvelle]) });
      if (rapport1(r).declaration?.id !== nouvelle.id) {
        problemes.push(`tirage ${n} : la nouvelle déclaration n'est pas retenue (retenue : ${String(rapport1(r).declaration?.id ?? null)})`);
      }
    }
    expect(problemes).toEqual([]);
  });

  it('O-5 : une ambiguïté vaut « aucune déclaration » : mêmes montants, mêmes parts, mêmes ajustements que si la période n\'avait aucune déclaration (jamais un montant préféré, jamais un déficit masqué)', { timeout: DELAI }, () => {
    const h = melangeur(99);
    const problemes: string[] = [];
    let vues = 0;
    for (let n = 0; n < NOMBRE && problemes.length < 5; n++) {
      const { declarations } = tirer(h, 'a');
      const voulu = attendu(declarations);
      if (voulu.ambigues.length === 0) continue;
      vues++;
      const retirer = (r: ResultatReport): unknown =>
        JSON.parse(JSON.stringify(sansHistorique(r), (cle, valeur: unknown) => (cle === 'declarationsAmbigues' || cle === 'ecartNonResolu' ? undefined : valeur)));
      if (JSON.stringify(retirer(calc({ declarations }))) !== JSON.stringify(retirer(calc({})))) {
        problemes.push(`tirage ${n} : une ambiguïté (${voulu.ambigues.join(', ')}) change les montants`);
      }
    }
    expect(problemes).toEqual([]);
    expect(vues).toBeGreaterThan(NOMBRE / 20);
  });
});
