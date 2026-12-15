import { describe, expect, it } from 'vitest';
import type { ResultatFiabilite } from '../../../src/engine/index';
import { calculerF } from './aides-fiabilite';
import {
  type CasMilieu,
  type CasTire,
  etatArgentAttendu,
  etatAttendu,
  periodeCertaineAttendue,
  reference,
  resteLibreObserve,
  tirerCas,
  tirerCasMilieu,
  verifierFiabilite,
  verifierTroisMontants,
} from './aides-fiabilite-tirages';
import { melangeur } from './aides-report';

// LOT 2C-2 — « LES TESTS SAVENT ÉCHOUER » (même critère que les temps 2A, 2B et le lot 2C-1). On fabrique volontairement les défauts que la fiabilité ne
// doit JAMAIS avoir (borne sans ses conditions, inconnu pris pour zéro, « certain » faux, fait daté plus tard compté comme réalisé, chaîne qui ne se
// referme pas…) et on vérifie que les vérificateurs des tirages au hasard (`aides-fiabilite-tirages.ts`) les DÉTECTENT. Les défauts sont appliqués au
// RÉSULTAT : le moteur n'est pas modifié. Sans cette preuve, des propriétés « vertes » pourraient ne rien vérifier. Tests écrits AVANT le code.

type Periode = ResultatFiabilite['periodes'][number];
type Montant = Periode['fiabiliteDetaillee']['propre'];

const copie = (resultat: ResultatFiabilite): ResultatFiabilite => JSON.parse(JSON.stringify(resultat)) as ResultatFiabilite;

interface Echantillon {
  cas: CasTire;
  resultat: ResultatFiabilite;
}

/** Un lot de situations (graine fixe), calculé une fois : 240 sans l'option, 240 avec. */
const echantillons: Echantillon[] = (() => {
  const liste: Echantillon[] = [];
  for (const niveauCertain of [false, true]) {
    const h = melangeur(niveauCertain ? 31415 : 27182);
    for (let i = 0; i < 240; i++) {
      const cas = tirerCas(h, i, { niveauCertain });
      liste.push({ cas, resultat: calculerF(cas.f, cas.b, {}, cas.mois, { niveauCertain }) });
    }
  }
  return liste;
})();

const milieux: { cas: CasMilieu; resultat: ResultatFiabilite }[] = (() => {
  const h = melangeur(16180);
  return Array.from({ length: 240 }, () => {
    const cas = tirerCasMilieu(h);
    return { cas, resultat: calculerF(cas.f, cas.b, {}, 1, { aujourdhui: cas.aujourdhui }) };
  });
})();

/** Applique un défaut à chaque situation qu'il concerne : chacune DOIT alors être détectée ; il doit y en avoir assez pour que la preuve compte. */
function defaut(appliquer: (e: Echantillon, c: ResultatFiabilite) => boolean, minimum = 5): { appliques: number; nonDetectes: string[] } {
  let appliques = 0;
  const nonDetectes: string[] = [];
  for (const e of echantillons) {
    const c = copie(e.resultat);
    if (appliquer(e, c)) {
      appliques += 1;
      if (verifierFiabilite(e.cas, c).length === 0 && nonDetectes.length < 5) {
        nonDetectes.push(`cas ${e.cas.numero}`);
      }
    }
  }
  expect(appliques).toBeGreaterThanOrEqual(minimum);
  return { appliques, nonDetectes };
}

const dernier = (c: ResultatFiabilite, cas: CasTire): Periode => c.periodes[cas.mois - 1]!;
const propreDe = (c: ResultatFiabilite, n: number): Montant => c.periodes[n - 1]!.fiabiliteDetaillee.propre;

describe('2C-2 — le résultat sain ne déclenche aucun contrôle, et le lot de situations exerce tout ce qu\'on veut vérifier', () => {
  it('aucun problème sur les 480 situations saines', () => {
    const problemes = echantillons.flatMap((e) => verifierFiabilite(e.cas, e.resultat).map((p) => `cas ${e.cas.numero} : ${p}`));
    expect(problemes.slice(0, 5)).toEqual([]);
  });

  it('chaque état (exact, au plus, au moins, partiel) et le niveau « certain » sont bien rencontrés', () => {
    const etats = new Set(echantillons.flatMap((e) => e.resultat.periodes.map((p) => p.fiabiliteDetaillee.propre.etat)));
    expect([...etats].sort()).toEqual(['au-moins', 'au-plus', 'exact', 'partiel']);
    expect(echantillons.some((e) => e.resultat.periodes.some((p) => p.fiabiliteDetaillee.propre.niveau === 'certain'))).toBe(true);
  });
});

describe('2C-2 — les vérificateurs détectent les défauts volontaires des bornes et du niveau', () => {
  it('défaut 1 : une borne « au plus » donnée alors que des manques vont dans les DEUX sens', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (etatAttendu(e.cas, n, n) !== 'partiel' || propreDe(c, n).etat !== 'partiel' || (e.cas.lignes[n - 1] ?? []).some((l) => l.etat === 'estime')) {
        return false;
      }
      Object.assign(propreDe(c, n), { etat: 'au-plus', valeur: resteLibreObserve(e.cas, n) });
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 2 : une borne « au moins » donnée alors que les dépenses ne sont pas à jour', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      const lignes = e.cas.lignes[n - 1] ?? [];
      const revenuManque = lignes.some((l) => l.etat === 'inconnu' && l.nature === 'revenu') || e.cas.cache.revenu > 0;
      if (!revenuManque || e.cas.confirme[n - 1] === true || etatAttendu(e.cas, n, n) !== 'partiel') {
        return false;
      }
      Object.assign(propreDe(c, n), { etat: 'au-moins', valeur: resteLibreObserve(e.cas, n) });
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 3 : un montant INCONNU pris pour zéro (le calcul partiel porte la valeur 0)', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (propreDe(c, n).etat !== 'partiel') {
        return false;
      }
      propreDe(c, n).valeur = 0;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 4 : une borne donnée à travers un montant ESTIMÉ', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      const estime = (e.cas.lignes[n - 1] ?? []).some((l) => l.etat === 'estime');
      if (!estime || propreDe(c, n).etat !== 'partiel' || !(e.cas.cache.charge + e.cas.cache.epargne + e.cas.cache.budget > 0 || (e.cas.lignes[n - 1] ?? []).some((l) => l.etat === 'inconnu'))) {
        return false;
      }
      Object.assign(propreDe(c, n), { etat: 'au-plus', valeur: resteLibreObserve(e.cas, n) });
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 5 : une borne « au plus » dont la valeur est fausse (un centime de trop, puis un centime de moins)', () => {
    for (const delta of [1, -1]) {
      const r = defaut((e, c) => {
        const n = e.cas.mois;
        if (propreDe(c, n).etat !== 'au-plus' || propreDe(c, n).valeur === null) {
          return false;
        }
        propreDe(c, n).valeur = propreDe(c, n).valeur! + delta;
        return true;
      });
      expect(r.nonDetectes).toEqual([]);
    }
  });

  it('défaut 6 : « au plus » changé en « au moins » (le sens du manque inversé)', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (propreDe(c, n).etat !== 'au-plus') {
        return false;
      }
      propreDe(c, n).etat = 'au-moins';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 7 : une borne présentée comme « probable » au lieu d\'« insuffisante »', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (propreDe(c, n).etat !== 'au-plus' && propreDe(c, n).etat !== 'au-moins') {
        return false;
      }
      propreDe(c, n).niveau = 'probable';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 8 : « certain » avec un montant ESTIMÉ ou INCONNU dans le calcul', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (!e.cas.niveauCertain || !(e.cas.lignes[n - 1] ?? []).some((l) => l.etat === 'estime' || l.etat === 'inconnu') || propreDe(c, n).etat === 'partiel') {
        return false;
      }
      propreDe(c, n).niveau = 'certain';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 9 : « certain » alors que les dépenses ne sont PAS à jour', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (!e.cas.niveauCertain || e.cas.confirme[n - 1] === true || etatAttendu(e.cas, n, n) !== 'exact') {
        return false;
      }
      propreDe(c, n).niveau = 'certain';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 10 : « certain » donné SANS l\'option (désactivée par défaut, D-C25)', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (e.cas.niveauCertain || etatAttendu(e.cas, n, n) !== 'exact') {
        return false;
      }
      propreDe(c, n).niveau = 'certain';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 11 : « certain » REFUSÉ à tort quand toutes les conditions sont vraies (option activée)', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (!periodeCertaineAttendue(e.cas, n)) {
        return false;
      }
      propreDe(c, n).niveau = 'probable';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 12 : un TOTAL « certain » alors qu\'un mois précédent n\'est pas certain (report non sûr)', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      const tous = Array.from({ length: n }, (_, i) => periodeCertaineAttendue(e.cas, i + 1)).every(Boolean);
      if (!e.cas.niveauCertain || n < 2 || tous || dernier(c, e.cas).fiabiliteDetaillee.total.etat === 'partiel') {
        return false;
      }
      dernier(c, e.cas).fiabiliteDetaillee.total.niveau = 'certain';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 13 : un total qui n\'est pas la somme des mois (un centime de plus)', () => {
    const r = defaut((e, c) => {
      const total = dernier(c, e.cas).fiabiliteDetaillee.total;
      if (total.etat === 'partiel' || total.valeur === null) {
        return false;
      }
      total.valeur += 1;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 14 : une borne qui NE traverse PAS le report (le mois suivant redevient « exact » alors qu\'un manque en amont demeure)', () => {
    const r = defaut((e, c) => {
      const n = e.cas.mois;
      if (n < 2 || etatAttendu(e.cas, 1, n) === 'exact' || dernier(c, e.cas).fiabiliteDetaillee.total.etat === 'partiel') {
        return false;
      }
      dernier(c, e.cas).fiabiliteDetaillee.total.etat = 'exact';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });
});

describe('2C-2 — les vérificateurs détectent les défauts volontaires des trois montants', () => {
  function defautsMilieu(appliquer: (cas: CasMilieu, bilan: Periode) => boolean, minimum = 5): { appliques: number; nonDetectes: number[] } {
    let appliques = 0;
    const nonDetectes: number[] = [];
    milieux.forEach(({ cas, resultat }, i) => {
      const c = copie(resultat);
      if (appliquer(cas, c.periodes[0]!)) {
        appliques += 1;
        if (verifierTroisMontants(cas, c.periodes[0]!).length === 0) {
          nonDetectes.push(i);
        }
      }
    });
    expect(appliques).toBeGreaterThanOrEqual(minimum);
    return { appliques, nonDetectes };
  }

  it('le résultat sain ne déclenche aucun contrôle', () => {
    const problemes = milieux.flatMap(({ cas, resultat }, i) => verifierTroisMontants(cas, resultat.periodes[0]!).map((p) => `cas ${i} : ${p}`));
    expect(problemes.slice(0, 5)).toEqual([]);
  });

  it('défaut 15 : un fait DATÉ PLUS TARD compté comme réalisé dans l\'argent restant à ce jour', () => {
    const r = defautsMilieu((cas, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (reference(cas).dejaSaisi === 0 || t.argentRestant === null || t.argentRestant.valeur === null) {
        return false;
      }
      t.argentRestant.valeur += reference(cas).dejaSaisi;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 16 : le PASSAGE D\'UNE DATE pris pour un paiement (une échéance passée non saisie ne rend pas l\'argent restant exact)', () => {
    const r = defautsMilieu((cas, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (etatArgentAttendu(cas) === 'exact' || t.argentRestant === null) {
        return false;
      }
      Object.assign(t.argentRestant, { etat: 'exact', niveau: 'probable', sens: 'aucun', raisons: [] });
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 17 : le terme « déjà saisi, daté plus tard » oublié dans la chaîne', () => {
    const r = defautsMilieu((cas, p) => {
      if (reference(cas).dejaSaisi === 0) {
        return false;
      }
      p.fiabiliteDetaillee.trois.termes.dejaSaisiDatePlusTard = 0;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 18 : le reste prévisionnel confondu avec le reste libre (les budgets restants oubliés)', () => {
    const r = defautsMilieu((cas, p) => {
      if (reference(cas).budgetsRestants === 0) {
        return false;
      }
      p.fiabiliteDetaillee.trois.restePrevisionnel.valeur = p.fiabiliteDetaillee.trois.resteLibre.valeur;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 19 : une chaîne qui ne se referme pas mais se déclare « juste » (un centime d\'écart)', () => {
    const r = defautsMilieu((_cas, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (t.restePrevisionnel.valeur === null) {
        return false;
      }
      t.restePrevisionnel.valeur += 1;
      t.termes.juste = true;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 20 : le reste libre ou le reste prévisionnel présentés comme « certains »', () => {
    const r = defautsMilieu((_cas, p) => {
      p.fiabiliteDetaillee.trois.resteLibre.niveau = 'certain';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 21 : une échéance passée non saisie qui disparaît de la liste (elle devient invisible)', () => {
    const r = defautsMilieu((_cas, p) => {
      if (p.fiabiliteDetaillee.trois.echeancesPasseesNonConfirmees.length === 0) {
        return false;
      }
      p.fiabiliteDetaillee.trois.echeancesPasseesNonConfirmees = [];
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 22 : des faits datés plus tard qui ne sont pas listés (présentés comme réalisés ou perdus)', () => {
    const r = defautsMilieu((cas, p) => {
      if (reference(cas).futurs === 0) {
        return false;
      }
      p.fiabiliteDetaillee.trois.faitsDatesPlusTard = [];
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });
});
