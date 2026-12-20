import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as moteur from '../../../src/engine/index';
import type { CompteEpargne, FaitsBudgets } from '../../../src/engine/index';
import { genererSim, faitsDeReportSim } from './aides-non-regression';
import { monde } from './aides-anticipes';

// Référence E3 (28c0f6b), mesurée avant toute optimisation E4.
// Empreintes du résultat JSON intégral : pas uniquement les montants.
// Le 20/12/2026 Sylvain a autorisé l'évolution de ce seul contrôle après
// diagnostic de R-C9. SIM-1 utilise un bloc de juin non décomposé (déficit
// antérieur) déclaré le 06/01/2030, après les mouvements de 2027. Les 39
// mouvements requalifiés par variante (28 sorties RL, 11 retours d'épargne)
// gardent tous leurs montants et leurs autres origines ; le stock incertain
// a été recompté par compte et par période et les anciens totaux sont intacts.
// Les anciennes empreintes E3 sont conservées ici, sans les réécrire.
// L'audit comparatif et l'oracle des 1 000 chaînes à déclaration tardive
// sont archivés hors dépôt. Les empreintes corrigées suivent ce diagnostic.
const E3_ORIGINAL = {
  un: '294de1ccf6bc5816d60fd379ba78e7c61bafacca8da2253acd761ed39e4e4dad',
  trois: 'de5a476a91e252dc511003a3b1f6ea23143044a9fb8c81526d37fd604e9a2140',
  correction: 'ad61582ad0f4b9efa30e9e0b42b2f7166c78cf347f3d2aa0b9269df51d35a6d9',
  ajout: 'bff6c2eb03f5dc7a15ddb27b6dee5840e555fb1e9ad7b07c587222b72290172b',
  confirmation: '997259adbf37c24d84135de956cf3fd3d319e53c6a29ebd51cd9b41be8830e5a',
} as const;
const R_C9_CORRIGE = {
  un: 'f49743c72ce0a7d2338d33c068c3c3bcf2c8655fba627df64ee3c993df77a0ae',
  trois: '86d7643ad64a4cd136039df846e6a212d258629f7f2701aa221c70386d950c36',
  correction: '7d5401b053c776e8674366aab10662910fe1bd7b465d53b7a9a27316ba5d51ab',
  ajout: '3a40a69899d6e99c950df0ed6cf959a95964c4a1df2d91c37232c4ad729923a3',
  confirmation: '321c629e6b7b4b6b5dbf8775cee93a7b16511b3e3d81c89bdfc9e044336e7c4d',
} as const;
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
      // Vérification explicite de la différence autorisée, en plus de
      // l'empreinte complète. Une origine sous ce marqueur ne prouve pas
      // une provenance de juin : juin est seulement la référence du bloc.
      const origines = resultat.periodes.flatMap(p=>p.budgets.deplacements.liste)
        .map(m=>({m,parts:m.origines.filter(o=>o.origineIndeterminee)}))
        .filter(x=>x.parts.length>0);
      expect(origines).toHaveLength(39);
      expect(origines.filter(x=>x.m.de.genre==='reste-libre')).toHaveLength(28);
      expect(origines.filter(x=>x.m.de.genre==='epargne')).toHaveLength(11);
      expect(origines.flatMap(x=>x.parts).every(o=>o.statut==='non-confirme'&&o.periodeDebut==='2027-06-01')).toBe(true);
      expect(origines.flatMap(x=>x.parts).reduce((s,o)=>s+o.montant,0)).toBe(multiple?46835:50547);
      expect(resultat.situationEpargne?.avertissements.filter(a=>a.code==='origine-indeterminee')).toHaveLength(39);
      // Conserver les anciennes empreintes explicitement distinctes du
      // résultat corrigé ; toute autre parité complète reste vérifiée.
      expect(Object.values(E3_ORIGINAL)).not.toContain(empreinte(resultat));
      return empreinte(resultat);
    };
    const attendu = R_C9_CORRIGE.un;
    expect(calcul(j.b)).toBe(attendu);
    expect(calcul(j.b,true)).toBe(R_C9_CORRIGE.trois);
    const ds = j.b.depenses ?? [];
    const d = ds.find(d=>d.date<='2027-01-31'&&d.parts.length===1) ?? ds[0]!;
    expect(calcul({...j.b,depenses:ds.map(x=>x.id===d.id?{...x,parts:[{...x.parts[0]!,montant:x.parts[0]!.montant+1234}],datePrecedente:x.date,date:moteur.ajouterJours(x.date,3),modifieeLe:'2027-01-20T10:00:00Z'}:x)}))
      .toBe(R_C9_CORRIGE.correction);
    expect(calcul({...j.b,depenses:[...ds,{id:'nouvelle',date:j.options.jusquau,libelle:'nouvelle',parts:[{categorie:'courses',montant:2345}],modifieeLe:j.options.jusquau+'T18:00:00Z'}]}))
      .toBe(R_C9_CORRIGE.ajout);
    const milieu = base.periodes[Math.floor(base.periodes.length/2)]!.periode;
    expect(calcul({...j.b,confirmations:[...(j.b.confirmations ?? []),{id:'milieu',periodeDebut:milieu.debut,jusquau:moteur.ajouterJours(milieu.debut,10),faiteLe:moteur.ajouterJours(milieu.debut,12)+'T20:00:00Z'}]}))
      .toBe(R_C9_CORRIGE.confirmation);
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
