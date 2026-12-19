import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as moteur from '../../../src/engine/index';
import type { CompteEpargne, FaitsBudgets } from '../../../src/engine/index';
import { genererSim, faitsDeReportSim } from './aides-non-regression';
import { monde } from './aides-anticipes';

// Référence E3 (28c0f6b), mesurée avant toute optimisation E4.
// Empreintes du résultat JSON intégral : pas uniquement les montants.
const empreinte = (r: unknown) => createHash('sha256').update(JSON.stringify(r)).digest('hex');
describe('E4 : parité avec E3, sans mémoire entre calculs', () => {
  it('SIM-1 : comptes, corrections, nouvelles dépenses, confirmations, puis retour aux faits initiaux', () => {
    const j = genererSim(1, moteur);
    const base = moteur.calculerBilansAvecBudgets(j.f, j.b, j.options);
    const r = faitsDeReportSim(base, moteur);
    const comptes: CompteEpargne[] = ['A', 'B', 'C'].map(id => ({
      id, libelle: id, mode: 'virements',
      soldes: [{ id: 's'+id, date: j.f.debutSuivi, montant: 500000, rang: 1 }], reserves: [],
    }));
    const calcul = (b: FaitsBudgets, multiple = false) => {
      const nommer: FaitsBudgets = { ...b, deplacements: (b.deplacements ?? []).map((x,i) => {
        const compteId = multiple ? ['A','B','C'][i%3]! : 'A';
        return { ...x, de: x.de.genre === 'epargne' ? { ...x.de, compteId } : x.de,
          vers: x.vers.genre === 'epargne' ? { ...x.vers, compteId } : x.vers };
      }) };
      const e = { comptes: multiple ? comptes : comptes.slice(0,1) };
      const avant = structuredClone([j.f, nommer, r, e, j.options]);
      const resultat = moteur.calculerBilansAvecEpargne(j.f, nommer, r, e, j.options);
      expect([j.f, nommer, r, e, j.options]).toStrictEqual(avant);
      return empreinte(resultat);
    };
    const attendu = '294de1ccf6bc5816d60fd379ba78e7c61bafacca8da2253acd761ed39e4e4dad';
    expect(calcul(j.b)).toBe(attendu);
    expect(calcul(j.b,true)).toBe('de5a476a91e252dc511003a3b1f6ea23143044a9fb8c81526d37fd604e9a2140');
    const ds = j.b.depenses ?? [];
    const d = ds.find(d=>d.date<='2027-01-31'&&d.parts.length===1) ?? ds[0]!;
    expect(calcul({...j.b,depenses:ds.map(x=>x.id===d.id?{...x,parts:[{...x.parts[0]!,montant:x.parts[0]!.montant+1234}],datePrecedente:x.date,date:moteur.ajouterJours(x.date,3),modifieeLe:'2027-01-20T10:00:00Z'}:x)}))
      .toBe('ad61582ad0f4b9efa30e9e0b42b2f7166c78cf347f3d2aa0b9269df51d35a6d9');
    expect(calcul({...j.b,depenses:[...ds,{id:'nouvelle',date:j.options.jusquau,libelle:'nouvelle',parts:[{categorie:'courses',montant:2345}],modifieeLe:j.options.jusquau+'T18:00:00Z'}]}))
      .toBe('bff6c2eb03f5dc7a15ddb27b6dee5840e555fb1e9ad7b07c587222b72290172b');
    const milieu = base.periodes[Math.floor(base.periodes.length/2)]!.periode;
    expect(calcul({...j.b,confirmations:[...(j.b.confirmations ?? []),{id:'milieu',periodeDebut:milieu.debut,jusquau:moteur.ajouterJours(milieu.debut,10),faiteLe:moteur.ajouterJours(milieu.debut,12)+'T20:00:00Z'}]}))
      .toBe('997259adbf37c24d84135de956cf3fd3d319e53c6a29ebd51cd9b41be8830e5a');
    expect(calcul(j.b)).toBe(attendu);
    expect(empreinte(moteur.calculerBilansAvecFiabilite(j.f,j.b,r,j.options))).toBe('ec768fe65d6688019067473c38fb3036d6fecc8e13e7fb74deea5727421d506d');
  });
});

it("E4 : K2 doit être rejoué pendant la seconde passe, ni perdu ni ajouté deux fois", () => {
  const { f, b } = monde({
    depenses: [{ id: 'ticket', date: '2027-01-10', libelle: 'ticket fictif', montant: 1200, parts: [{ categorie: 'courses', montant: 1000 }] }],
    supplementB: { deplacements: [{ id: 'apport', date: '2027-01-12', montant: 1234, de: { genre: 'epargne' }, vers: { genre: 'reste-libre' } }] },
  });
  const opt = { jusquau: '2027-01-31', aujourdhui: '2027-01-22' };
  const avant = moteur.calculerBilansAvecFiabilite(f, b, {}, opt);
  const apres = moteur.calculerBilansAvecEpargne(f, b, {}, {}, opt);
  const alertes = avant.periodes[0]!.incoherences.filter(k => k.code === 'K2');
  expect(alertes).toHaveLength(1);
  expect(apres.periodes[0]!.incoherences.filter(k => k.code === 'K2')).toEqual(alertes);
  expect(apres.periodes[0]!.aVerifier).toBe(true);
});
