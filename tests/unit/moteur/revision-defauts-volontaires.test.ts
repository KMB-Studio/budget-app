import { describe, expect, it } from 'vitest';
import type { FiabilitePeriode, ResultatFiabilite } from '../../../src/engine/index';
import { calculerAu } from './aides-anticipes';
import { calculerF } from './aides-fiabilite';
import { melangeur } from './aides-report';
import {
  type CasMois,
  type CasRevision,
  etatAttendu,
  marqueurAssurance,
  marqueurDuCas,
  marqueurPrime,
  referenceMois,
  tirerCasMois,
  tirerCasRevision,
  verifierMois,
  verifierRevision,
} from './aides-revision-tirages';
import { mondeMois, mondeVersement, mois, troisDuMois, type OptionsMondeMois } from './aides-revision';

// D-C30 À D-C34 — « LES TESTS SAVENT ÉCHOUER » (même critère que les temps 2A, 2B et les lots 2C-1, 2C-2 et la correction D-C29). On fabrique volontairement les défauts que
// ces décisions ne doivent JAMAIS avoir (une confirmation caduque prise pour valide, une raison fausse, une empreinte ou un numéro faux, une liste incohérente, un fait à
// confirmer compté comme réalisé, un sens de borne inversé, une propagation oubliée, une valeur pour un calcul partiel, un « certain » donné à tort, un avertissement qui
// disparaît ou qui incite) et on vérifie que les vérificateurs des tirages au hasard (`aides-revision-tirages.ts`) les DÉTECTENT. Les défauts sont appliqués au RÉSULTAT :
// le moteur n'est pas modifié. Sans cette preuve, des propriétés « vertes » pourraient ne rien vérifier. Tests écrits AVANT le code.

const copie = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

interface EchantillonFait {
  cas: CasRevision;
  fiabilite: FiabilitePeriode;
}
const faits: EchantillonFait[] = (() => {
  const h = melangeur(31415926);
  return Array.from({ length: 700 }, () => {
    const cas = tirerCasRevision(h);
    const m = marqueurDuCas(cas);
    const resultat = calculerAu(cas.aujourdhui, mondeVersement({ rattacheA: cas.rattacheA, date: cas.date, montant: cas.montant, ...(m === undefined ? {} : { marqueur: m }) }));
    return { cas, fiabilite: mois(resultat, 1).fiabiliteDetaillee };
  });
})();

function defautFait(appliquer: (cas: CasRevision, f: FiabilitePeriode) => boolean, minimum = 5): { appliques: number; nonDetectes: string[] } {
  let appliques = 0;
  const nonDetectes: string[] = [];
  faits.forEach((e, i) => {
    const f = copie(e.fiabilite);
    if (appliquer(e.cas, f)) {
      appliques += 1;
      if (verifierRevision(e.cas, f).length === 0 && nonDetectes.length < 5) {
        nonDetectes.push(`cas ${i}`);
      }
    }
  });
  expect(appliques).toBeGreaterThanOrEqual(minimum);
  return { appliques, nonDetectes };
}

describe('D-C30 à D-C34 — le résultat sain ne déclenche aucun contrôle, et le lot de situations exerce tout ce qu\'on veut vérifier', () => {
  it('aucun problème sur les 700 faits sains', () => {
    const problemes = faits.flatMap((e, i) => verifierRevision(e.cas, e.fiabilite).map((p) => `cas ${i} : ${p}`));
    expect(problemes.slice(0, 5)).toEqual([]);
  });

  it('chaque raison et chaque état (réalisé, prévu) sont rencontrés ; une partie des cas est rattachée à l\'assurance (argent restant vérifié)', () => {
    const vus = new Set(faits.map((e) => etatAttendu(e.cas)));
    expect([...vus].sort()).toEqual(
      ['confirmation-apres-le-calcul', 'confirmation-avant-la-date', 'modifie-depuis-la-confirmation', 'non-confirme', 'prevu', 'realise', 'realite-modifiee', 'revision-modifiee'].sort(),
    );
    expect(faits.filter((e) => e.cas.rattacheA === 'assurance').length).toBeGreaterThan(100);
  });
});

describe('D-C30 à D-C34 — les défauts sur UN fait sont tous détectés', () => {
  it('défaut 1 : une confirmation périmée par l\'empreinte est lue comme « non confirmée » (mauvaise raison)', () => {
    const r = defautFait((_cas, f) => {
      const x = f.trois.faitsAConfirmer?.find((y) => y.raison === 'realite-modifiee');
      if (x === undefined) {
        return false;
      }
      x.raison = 'non-confirme';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 2 : une confirmation caduque par le numéro de révision est prise pour VALIDE (le fait disparaît de la liste)', () => {
    const r = defautFait((cas, f) => {
      if (etatAttendu(cas) !== 'revision-modifiee' || f.trois.faitsAConfirmer === undefined) {
        return false;
      }
      delete f.trois.faitsAConfirmer;
      delete f.trois.empreintesAConfirmer;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 3 : la raison « numéro modifié » est remplacée par « montant ou date » (l\'ordre des raisons est faux)', () => {
    const r = defautFait((_cas, f) => {
      const x = f.trois.faitsAConfirmer?.find((y) => y.raison === 'revision-modifiee');
      if (x === undefined) {
        return false;
      }
      x.raison = 'modifie-depuis-la-confirmation';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 4 : l\'empreinte à recopier a le mauvais sens', () => {
    const r = defautFait((_cas, f) => {
      const e = f.trois.empreintesAConfirmer?.[0];
      if (e === undefined) {
        return false;
      }
      e.realite.sens = e.realite.sens === 'entree' ? 'sortie' : 'entree';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 5 : l\'empreinte à recopier a une autre nature', () => {
    const r = defautFait((_cas, f) => {
      const e = f.trois.empreintesAConfirmer?.[0];
      if (e === undefined) {
        return false;
      }
      e.realite.nature = e.realite.nature === 'charge' ? 'epargne' : 'charge';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 6 : le numéro de révision courant n\'est pas recopié dans la liste des empreintes', () => {
    const r = defautFait((cas, f) => {
      const e = f.trois.empreintesAConfirmer?.[0];
      if (e === undefined || cas.revisionDuFait === undefined) {
        return false;
      }
      delete e.revisionFinanciere;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 7 : la liste des empreintes perd un fait à confirmer', () => {
    const r = defautFait((_cas, f) => {
      if (f.trois.empreintesAConfirmer === undefined || f.trois.empreintesAConfirmer.length === 0) {
        return false;
      }
      f.trois.empreintesAConfirmer.pop();
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 8 : une liste d\'empreintes apparaît alors qu\'aucun fait n\'est à confirmer (champ nouveau sans marqueur)', () => {
    const r = defautFait((_cas, f) => {
      if (f.trois.faitsAConfirmer !== undefined) {
        return false;
      }
      f.trois.empreintesAConfirmer = [{ id: 'fantome', realite: { nature: 'charge', sens: 'sortie' } }];
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 9 : un fait à confirmer est compté comme RÉALISÉ dans l\'argent restant (exact, montant déduit)', () => {
    const r = defautFait((cas, f) => {
      if (cas.rattacheA !== 'assurance' || f.trois.faitsAConfirmer === undefined || f.trois.argentRestant === null || f.trois.argentRestant.valeur === null) {
        return false;
      }
      f.trois.argentRestant = { ...f.trois.argentRestant, etat: 'exact', valeur: f.trois.argentRestant.valeur - cas.montant, niveau: 'probable', sens: 'aucun' };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 10 : le sens de la borne est inversé (« au plus » devient « au moins »)', () => {
    const r = defautFait((cas, f) => {
      if (cas.rattacheA !== 'assurance' || f.trois.argentRestant === null || f.trois.argentRestant.etat !== 'au-plus') {
        return false;
      }
      f.trois.argentRestant = { ...f.trois.argentRestant, etat: 'au-moins', sens: 'haut' };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 11 : l\'avertissement A9 d\'un fait à confirmer disparaît', () => {
    const r = defautFait((_cas, f) => {
      const avant = f.avertissements.length;
      f.avertissements = f.avertissements.filter((a) => a.code !== ('A9' as string));
      return f.avertissements.length < avant;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 12 : un texte A9 incite ou parle d\'argent « disponible »', () => {
    const r = defautFait((_cas, f) => {
      const a = f.avertissements.find((x) => x.code === ('A9' as string));
      if (a === undefined) {
        return false;
      }
      a.message = `${a.message} Cet argent est disponible.`;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 13 : la raison de l\'avertissement A9 n\'est pas celle du fait', () => {
    const r = defautFait((_cas, f) => {
      const a = f.avertissements.find((x) => x.code === ('A9' as string));
      if (a === undefined) {
        return false;
      }
      a.donnees['raison'] = a.donnees['raison'] === 'non-confirme' ? 'realite-modifiee' : 'non-confirme';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });
});

// ───────────────────────────── Plusieurs mois ─────────────────────────────

interface EchantillonMois {
  cas: CasMois;
  resultat: ResultatFiabilite;
}
const optionsDe = (cas: CasMois): OptionsMondeMois => {
  const assurance: NonNullable<OptionsMondeMois['assurance']> = {};
  const primes: NonNullable<OptionsMondeMois['primes']> = {};
  const sansAssurance: number[] = [];
  cas.assurance.forEach((etat, i) => {
    const marque = marqueurAssurance(etat, i + 1);
    if (marque !== undefined) {
      (assurance as Record<number, typeof marque>)[i + 1] = marque;
    }
    if (etat === 'non-saisie') {
      sansAssurance.push(i + 1);
    }
  });
  cas.prime.forEach((etat, i) => {
    const marque = marqueurPrime(etat, i + 1);
    if (marque !== undefined) {
      (primes as Record<number, typeof marque>)[i + 1] = marque;
    }
  });
  return { mois: cas.mois, assurance, primes, sansAssurance };
};
const situations: EchantillonMois[] = (() => {
  const h = melangeur(27182818);
  return Array.from({ length: 300 }, () => {
    const cas = tirerCasMois(h);
    const { f, b } = mondeMois(optionsDe(cas));
    return { cas, resultat: calculerF(f, b, {}, cas.mois, { aujourdhui: `2027-0${cas.mois + 1}-01` }) };
  });
})();

function defautMois(appliquer: (cas: CasMois, trois: ReturnType<typeof troisDuMois>) => boolean, minimum = 5): { appliques: number; nonDetectes: string[] } {
  let appliques = 0;
  const nonDetectes: string[] = [];
  situations.forEach((e, i) => {
    const resultat = copie(e.resultat);
    if (appliquer(e.cas, troisDuMois(resultat, e.cas.mois))) {
      appliques += 1;
      if (verifierMois(e.cas, resultat).length === 0 && nonDetectes.length < 5) {
        nonDetectes.push(`cas ${i}`);
      }
    }
  });
  expect(appliques).toBeGreaterThanOrEqual(minimum);
  return { appliques, nonDetectes };
}

describe('D-C33 — les défauts sur « argent restant + report » sont tous détectés', () => {
  it('le résultat sain ne déclenche aucun contrôle, et chaque état (exact, au plus, au moins, partiel) est rencontré', () => {
    const problemes = situations.flatMap((e, i) => verifierMois(e.cas, e.resultat).map((p) => `cas ${i} : ${p}`));
    expect(problemes.slice(0, 5)).toEqual([]);
    expect(new Set(situations.map((e) => referenceMois(e.cas).etat))).toEqual(new Set(['exact', 'au-plus', 'au-moins', 'partiel']));
  });

  it('défaut 14 : la propagation d\'une période précédente est oubliée (une borne devient « exact »)', () => {
    const r = defautMois((_cas, t) => {
      const a = t.avecReport?.argentRestantFiable;
      if (a === undefined || a === null || a.etat === 'exact' || a.etat === 'partiel') {
        return false;
      }
      t.avecReport!.argentRestantFiable = { ...a, etat: 'exact', sens: 'aucun', niveau: 'probable' };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 15 : le sens d\'un fait d\'une période antérieure n\'est pas inversé (« au moins » devient « au plus »)', () => {
    const r = defautMois((_cas, t) => {
      const a = t.avecReport?.argentRestantFiable;
      if (a === undefined || a === null || a.etat !== 'au-moins') {
        return false;
      }
      t.avecReport!.argentRestantFiable = { ...a, etat: 'au-plus', sens: 'bas' };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 16 : un calcul partiel porte une valeur (le milieu des deux bornes, par exemple)', () => {
    const r = defautMois((_cas, t) => {
      const a = t.avecReport?.argentRestantFiable;
      if (a === undefined || a === null || a.etat !== 'partiel') {
        return false;
      }
      t.avecReport!.argentRestantFiable = { ...a, valeur: t.avecReport!.argentRestant ?? 0 };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 17 : « argent restant + report » est « certain » alors qu\'un report existe', () => {
    const r = defautMois((_cas, t) => {
      const a = t.avecReport?.argentRestantFiable;
      if (a === undefined || a === null) {
        return false;
      }
      t.avecReport!.argentRestantFiable = { ...a, niveau: 'certain' };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 18 : la valeur est décalée d\'un centime', () => {
    const r = defautMois((_cas, t) => {
      const a = t.avecReport?.argentRestantFiable;
      if (a === undefined || a === null || a.valeur === null) {
        return false;
      }
      t.avecReport!.argentRestantFiable = { ...a, valeur: a.valeur + 1 };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 19 : un calcul partiel perd la raison « sens-opposes »', () => {
    const r = defautMois((_cas, t) => {
      const a = t.avecReport?.argentRestantFiable;
      if (a === undefined || a === null || a.etat !== 'partiel') {
        return false;
      }
      t.avecReport!.argentRestantFiable = { ...a, raisons: [] };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 20 : une borne reçoit une raison de calcul partiel', () => {
    const r = defautMois((_cas, t) => {
      const a = t.avecReport?.argentRestantFiable;
      if (a === undefined || a === null || a.etat === 'partiel') {
        return false;
      }
      t.avecReport!.argentRestantFiable = { ...a, raisons: ['depenses-non-a-jour'] };
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });
});
