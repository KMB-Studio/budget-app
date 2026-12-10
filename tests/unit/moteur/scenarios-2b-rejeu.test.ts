import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { avecRecus, E } from './aides';
import { bilanDu, budgetsJeuDeDepart, calculerB, depense, faitsJeuDeDepart } from './aides-budgets';
import { bud, deplacement } from './aides-deplacements';

// LOT 2B-4 — REJEU DES 42 SCÉNARIOS ET DES 3 CAS PARTICULIERS DU TEMPS 2B. Le rejeu proprement dit est l'exécution de tous les tests du dépôt ;
// ce fichier prouve que RIEN n'a été oublié : chacun des 42 scénarios numérotés du programme (docs/temps-2b-regles-et-scenarios.md, « Le décompte,
// clarifié »), les trois cas particuliers CP-08 à CP-10 et le scénario S-120 rejoué dès le 2B porte son numéro dans le titre d'au moins un test
// (un scénario sans test, ou un test renommé sans numéro, fait échouer ce fichier). Il prouve aussi la « chaîne complète » : appeler le moteur avec
// TOUS les faits facultatifs présents mais vides donne exactement le même résultat que de ne les donner pas.

const SCENARIOS_2B = [
  'S-01', 'S-02', 'S-03', 'S-04', 'S-05', // 2B-1 budgets de base
  'S-40', 'S-41', 'S-42', 'S-43', 'S-44', 'S-45', 'S-46', 'S-47', 'S-48', 'S-49', // 2B-2 déplacements
  'S-70', 'S-71', 'S-72', 'S-73', 'S-74', 'S-75', 'S-76', // 2B-3 remboursements
  'S-200', 'S-201', 'S-202', 'S-212', // répartition validée
  'S-51', 'S-52', 'S-53', 'S-55', 'S-209', // D-B2 : budgets passés du 2C au 2B
  'S-214', 'S-215', 'S-216', 'S-217', 'S-218', 'S-219', 'S-220', 'S-221', 'S-222', // premier envoi
  'S-223', 'S-224', // précisions du 8 décembre
];
const CAS_PARTICULIERS = ['CP-08', 'CP-09', 'CP-10'];
const REJOUE_DES_LE_2B = ['S-120'];

const DOSSIER = __dirname;
const titres: string[] = readdirSync(DOSSIER)
  .filter((nom) => nom.endsWith('.test.ts') && nom !== 'scenarios-2b-rejeu.test.ts')
  .flatMap((nom) => readFileSync(join(DOSSIER, nom), 'utf8').split('\n').filter((l) => /\b(it|describe|test)\(/.test(l)));

describe('2B-4 — rejeu : les 42 scénarios, les 3 cas particuliers et S-120 ont chacun au moins un test nommé', () => {
  it('le programme compte 42 scénarios numérotés (sans doublon) et 3 cas particuliers', () => {
    expect(new Set(SCENARIOS_2B).size).toBe(42);
    expect(SCENARIOS_2B).toHaveLength(42);
    expect(CAS_PARTICULIERS).toHaveLength(3);
  });

  it('les 42 scénarios sont ceux du document de règles validé', () => {
    const doc = readFileSync(join(DOSSIER, '../../../docs/temps-2b-regles-et-scenarios.md'), 'utf8');
    for (const id of [...SCENARIOS_2B, ...CAS_PARTICULIERS, ...REJOUE_DES_LE_2B]) {
      expect(doc.includes(id), `${id} absent du document de règles`).toBe(true);
    }
  });

  for (const id of [...SCENARIOS_2B, ...CAS_PARTICULIERS, ...REJOUE_DES_LE_2B]) {
    it(`${id} est rejoué par au moins un test nommé`, () => {
      const motif = new RegExp(`(?<![A-Z0-9-])${id}(?![0-9])`);
      expect(titres.filter((t) => motif.test(t)).length, `aucun test ne porte le numéro ${id}`).toBeGreaterThan(0);
    });
  }
});

describe('2B-4 — chaîne complète : tous les faits facultatifs présents mais vides = absents (aucun effet de bord, aucun chiffre ne bouge)', () => {
  const f = faitsJeuDeDepart();
  const budgets = budgetsJeuDeDepart();
  it('dépenses, déplacements, remboursements et confirmations : vide ≡ absent ; avec un déplacement et une dépense, ajouter des listes vides ne change rien', () => {
    const base = { budgets, depenses: [depense('d1', '2027-01-10', E('50,00'), 'courses')], deplacements: [deplacement('m1', '2027-01-12', E('30,00'), bud('courses'), bud('vetements'))] };
    const absent = calculerB(f, base);
    const vides = calculerB(f, { ...base, remboursements: [], bons: [], confirmations: [], deplacementsDistincts: [], especesRetirees: [] });
    expect(JSON.stringify(vides)).toBe(JSON.stringify(absent));
    const sansRien = calculerB(f, { budgets });
    const toutVide = calculerB(f, { budgets, depenses: [], deplacements: [], remboursements: [], bons: [], confirmations: [] });
    expect(JSON.stringify(toutVide)).toBe(JSON.stringify(sansRien));
    expect(bilanDu(sansRien, '2027-01-01').resteLibre).toBe(E('322,32'));
    expect(avecRecus).toBeDefined();
  });
});
