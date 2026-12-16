import { describe, expect, it } from 'vitest';
import type { ResultatFiabilite } from '../../../src/engine/index';
import { calculerF } from './aides-fiabilite';
import { type CasAnticipe, type RaisonReference, referenceAnticipee, tirerCasAnticipe, verifierAnticipes } from './aides-anticipes-tirages';
import { melangeur } from './aides-report';

// CORRECTION D-C29 — « LES TESTS SAVENT ÉCHOUER » (même critère que les temps 2A, 2B et les lots 2C-1 et 2C-2). On fabrique volontairement les défauts que la
// correction ne doit JAMAIS avoir (le passage d'une date pris pour une confirmation, une confirmation trop tôt ou trop tard acceptée, une modification qui ne
// fait pas réexaminer, un sens de borne inversé, une chaîne cassée, un « certain » donné à tort, un paiement anticipé compté dans le reste libre…) et on vérifie que le
// vérificateur des tirages au hasard (`aides-anticipes-tirages.ts`) les DÉTECTE. Les défauts sont appliqués au RÉSULTAT : le moteur n'est pas modifié. Sans cette
// preuve, des propriétés « vertes » pourraient ne rien vérifier. Tests écrits AVANT le code.

type Periode = ResultatFiabilite['periodes'][number];

const copie = (resultat: ResultatFiabilite): ResultatFiabilite => JSON.parse(JSON.stringify(resultat)) as ResultatFiabilite;

interface Echantillon {
  cas: CasAnticipe;
  resultat: ResultatFiabilite;
}

/** Un lot de situations (graine fixe), calculé une fois. */
const echantillons: Echantillon[] = (() => {
  const h = melangeur(27182818);
  return Array.from({ length: 600 }, () => {
    const cas = tirerCasAnticipe(h);
    return { cas, resultat: calculerF(cas.f, cas.b, {}, 1, { aujourdhui: cas.base.aujourdhui }) };
  });
})();

/** Applique un défaut à chaque situation qu'il concerne : chacune DOIT alors être détectée ; il doit y en avoir assez pour que la preuve compte. */
function defaut(appliquer: (e: Echantillon, p: Periode) => boolean, minimum = 5): { appliques: number; nonDetectes: string[] } {
  let appliques = 0;
  const nonDetectes: string[] = [];
  echantillons.forEach((e, i) => {
    const c = copie(e.resultat);
    if (appliquer(e, c.periodes[0]!)) {
      appliques += 1;
      if (verifierAnticipes(e.cas, c.periodes[0]!).length === 0 && nonDetectes.length < 5) {
        nonDetectes.push(`cas ${i}`);
      }
    }
  });
  expect(appliques).toBeGreaterThanOrEqual(minimum);
  return { appliques, nonDetectes };
}

/** Compte le fait à confirmer comme RÉALISÉ : l'argent le prend en compte, il disparaît de la liste, du terme et de l'avertissement. */
function compterCommeRealise(e: Echantillon, p: Periode, raison?: RaisonReference): boolean {
  const t = p.fiabiliteDetaillee.trois;
  const attendu = referenceAnticipee(e.cas).aConfirmer.filter((x) => raison === undefined || x.raison === raison);
  if (attendu.length === 0 || t.faitsAConfirmer === undefined || t.argentRestant === null || t.argentRestant.valeur === null) {
    return false;
  }
  const retires = t.faitsAConfirmer.filter((x) => attendu.some((y) => y.id === x.id));
  const signe = (nature: string): number => (nature === 'revenu' || nature === 'rentree' ? 1 : -1);
  const net = retires.reduce((total, x) => total + signe(x.nature) * x.montant, 0);
  t.argentRestant.valeur += net;
  t.termes.dejaSaisiAConfirmer = (t.termes.dejaSaisiAConfirmer ?? 0) - net;
  t.faitsAConfirmer = t.faitsAConfirmer.filter((x) => !retires.includes(x));
  if (t.faitsAConfirmer.length === 0) {
    delete t.faitsAConfirmer;
    delete t.termes.dejaSaisiAConfirmer;
  }
  p.fiabiliteDetaillee.avertissements = p.fiabiliteDetaillee.avertissements.filter(
    (w) => !(w.code === ('A9' as string) && retires.some((x) => x.id === w.donnees['reference'])),
  );
  return true;
}

describe('D-C29 — le résultat sain ne déclenche aucun contrôle, et le lot de situations exerce tout ce qu\'on veut vérifier', () => {
  it('aucun problème sur les 600 situations saines', () => {
    const problemes = echantillons.flatMap((e, i) => verifierAnticipes(e.cas, e.resultat.periodes[0]!).map((p) => `cas ${i} : ${p}`));
    expect(problemes.slice(0, 5)).toEqual([]);
  });

  it('chaque raison, chaque état de l\'argent restant, et des faits « prévus » marqués sont bien rencontrés', () => {
    const raisons = new Set(echantillons.flatMap((e) => referenceAnticipee(e.cas).aConfirmer.map((x) => x.raison)));
    expect([...raisons].sort()).toEqual(['confirmation-apres-le-calcul', 'confirmation-avant-la-date', 'modifie-depuis-la-confirmation', 'non-confirme']);
    const etats = new Set(echantillons.map((e) => referenceAnticipee(e.cas).etat));
    expect([...etats].sort()).toEqual(['au-moins', 'au-plus', 'exact', 'partiel']);
    expect(echantillons.some((e) => e.cas.faits.some((x) => x.marqueur !== null && x.jour > e.cas.base.jourDuCalcul))).toBe(true);
  });
});

describe('D-C29 — les vérificateurs détectent les défauts volontaires de la confirmation', () => {
  it('défaut 1 : le PASSAGE DE LA DATE pris pour une confirmation (tout fait déclaré payé par anticipation est compté comme réalisé)', () => {
    const r = defaut((e, p) => compterCommeRealise(e, p));
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 2 : une confirmation faite AVANT la date du paiement acceptée', () => {
    const r = defaut((e, p) => compterCommeRealise(e, p, 'confirmation-avant-la-date'));
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 3 : une confirmation datée APRÈS la date du calcul acceptée (déjà effective alors qu\'elle n\'est pas encore faite)', () => {
    const r = defaut((e, p) => compterCommeRealise(e, p, 'confirmation-apres-le-calcul'));
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 4 : une modification (montant ou date du fait) qui ne fait PAS réexaminer la confirmation', () => {
    const r = defaut((e, p) => compterCommeRealise(e, p, 'modifie-depuis-la-confirmation'));
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 5 : une confirmation valide ignorée (un fait confirmé le jour du paiement reste « à confirmer »)', () => {
    const r = defaut((e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      const confirmes = e.cas.faits.filter((x) => x.marqueur?.confirmation != null && x.jour <= e.cas.base.jourDuCalcul && !referenceAnticipee(e.cas).aConfirmer.some((y) => y.id === x.id));
      const x = confirmes[0];
      if (x === undefined || t.argentRestant === null || t.argentRestant.valeur === null) {
        return false;
      }
      t.argentRestant.valeur -= x.signe * x.montant;
      t.termes.dejaSaisiAConfirmer = (t.termes.dejaSaisiAConfirmer ?? 0) + x.signe * x.montant;
      t.faitsAConfirmer = [...(t.faitsAConfirmer ?? []), { id: x.id, nature: x.nature, date: '2027-01-01', montant: x.montant, raison: 'non-confirme' }];
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 6 : un fait seulement PRÉVU (daté après le calcul) présenté comme « à confirmer »', () => {
    const r = defaut((e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      const x = e.cas.faits.find((f) => f.marqueur !== null && f.jour > e.cas.base.jourDuCalcul);
      if (x === undefined) {
        return false;
      }
      t.faitsAConfirmer = [...(t.faitsAConfirmer ?? []), { id: x.id, nature: x.nature, date: '2027-01-28', montant: x.montant, raison: 'non-confirme' }];
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 7 : un fait NON marqué signalé « à confirmer » (le moteur doit deviner un paiement anticipé : jamais)', () => {
    const r = defaut((e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      const x = e.cas.faits.find((f) => f.marqueur === null && f.jour <= e.cas.base.jourDuCalcul);
      if (x === undefined) {
        return false;
      }
      t.faitsAConfirmer = [...(t.faitsAConfirmer ?? []), { id: x.id, nature: x.nature, date: '2027-01-01', montant: x.montant, raison: 'non-confirme' }];
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });
});

describe('D-C29 — les vérificateurs détectent les défauts volontaires des bornes et des chiffres', () => {
  it('défaut 8 : le SENS de la borne inversé (« au plus » devient « au moins » et inversement)', () => {
    const r = defaut((e, p) => {
      const a = p.fiabiliteDetaillee.trois.argentRestant;
      if (a === null || (a.etat !== 'au-plus' && a.etat !== 'au-moins') || referenceAnticipee(e.cas).aConfirmer.length === 0) {
        return false;
      }
      a.etat = a.etat === 'au-plus' ? 'au-moins' : 'au-plus';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 9 : des SENS OPPOSÉS (une entrée et une sortie à confirmer) qui donnent quand même une borne ou une valeur (au lieu d\'un calcul partiel)', () => {
    const r = defaut((e, p) => {
      const a = p.fiabiliteDetaillee.trois.argentRestant;
      const aConfirmer = referenceAnticipee(e.cas).aConfirmer;
      const entrees = aConfirmer.some((x) => x.nature === 'revenu' || x.nature === 'rentree');
      const sorties = aConfirmer.some((x) => x.nature !== 'revenu' && x.nature !== 'rentree');
      if (a === null || a.etat !== 'partiel' || !entrees || !sorties) {
        return false;
      }
      Object.assign(a, { etat: 'au-plus', valeur: 0, niveau: 'insuffisant' });
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 10 : un calcul partiel qui porte une VALEUR (jamais zéro, jamais un montant)', () => {
    const r = defaut((_e, p) => {
      const a = p.fiabiliteDetaillee.trois.argentRestant;
      if (a === null || a.etat !== 'partiel') {
        return false;
      }
      a.valeur = 0;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 11 : l\'argent restant présenté comme EXACT alors qu\'un paiement anticipé n\'est pas confirmé', () => {
    const r = defaut((e, p) => {
      const a = p.fiabiliteDetaillee.trois.argentRestant;
      if (a === null || a.etat === 'exact' || a.etat === 'partiel' || referenceAnticipee(e.cas).aConfirmer.length === 0) {
        return false;
      }
      Object.assign(a, { etat: 'exact', niveau: 'probable', sens: 'aucun', raisons: [] });
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 12 : la chaîne des trois montants cassée (un centime de plus dans le terme « déjà saisi à confirmer »)', () => {
    const r = defaut((_e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (t.termes.dejaSaisiAConfirmer === undefined) {
        return false;
      }
      t.termes.dejaSaisiAConfirmer += 1;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 13 : le terme « déjà saisi à confirmer » oublié dans la chaîne (la liste existe, le terme non)', () => {
    const r = defaut((_e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (t.termes.dejaSaisiAConfirmer === undefined) {
        return false;
      }
      delete t.termes.dejaSaisiAConfirmer;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 14 : un paiement anticipé non confirmé compté dans le RESTE LIBRE ou le reste prévisionnel (ils ne doivent jamais bouger)', () => {
    const r = defaut((_e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (t.termes.dejaSaisiAConfirmer === undefined || t.resteLibre.valeur === null) {
        return false;
      }
      t.resteLibre.valeur += t.termes.dejaSaisiAConfirmer;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 15 : une valeur de borne fausse d\'un centime', () => {
    const r = defaut((e, p) => {
      const a = p.fiabiliteDetaillee.trois.argentRestant;
      if (a === null || a.valeur === null || referenceAnticipee(e.cas).aConfirmer.length === 0) {
        return false;
      }
      a.valeur += 1;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });
});

describe('D-C29 — les vérificateurs détectent les défauts volontaires de l\'avertissement et du niveau « certain »', () => {
  it('défaut 16 : l\'avertissement A9 absent (un paiement anticipé non confirmé sans aucune question posée)', () => {
    const r = defaut((e, p) => {
      if (referenceAnticipee(e.cas).aConfirmer.length === 0) {
        return false;
      }
      p.fiabiliteDetaillee.avertissements = p.fiabiliteDetaillee.avertissements.filter((w) => w.code !== ('A9' as string));
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 17 : un avertissement A9 en trop (sans fait à confirmer)', () => {
    const r = defaut((e, p) => {
      if (referenceAnticipee(e.cas).aConfirmer.length > 0) {
        return false;
      }
      p.fiabiliteDetaillee.avertissements.push({ code: 'A9' as 'A5', periode: '2027-01-01', message: 'x', donnees: {} });
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 18 : « tous les montants confirmés » reste vrai alors qu\'un paiement anticipé n\'est pas confirmé', () => {
    const r = defaut((e, p) => {
      if (referenceAnticipee(e.cas).aConfirmer.length === 0) {
        return false;
      }
      p.fiabiliteDetaillee.conditionsCertain.montantsConfirmes = true;
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 19 : un montant « certain » alors qu\'un paiement anticipé n\'est pas confirmé', () => {
    const r = defaut((e, p) => {
      if (referenceAnticipee(e.cas).aConfirmer.length === 0) {
        return false;
      }
      p.fiabiliteDetaillee.propre.niveau = 'certain';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 20 : une liste « à confirmer » présente alors qu\'il n\'y a rien à confirmer (une clé qui devrait être absente)', () => {
    const r = defaut((e, p) => {
      if (referenceAnticipee(e.cas).aConfirmer.length > 0) {
        return false;
      }
      p.fiabiliteDetaillee.trois.faitsAConfirmer = [];
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 21 : un fait à confirmer qui disparaît de la liste alors qu\'il compte encore dans le terme (invisible pour l\'utilisateur)', () => {
    const r = defaut((e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (t.faitsAConfirmer === undefined || t.faitsAConfirmer.length < 2 || referenceAnticipee(e.cas).aConfirmer.length < 2) {
        return false;
      }
      t.faitsAConfirmer = t.faitsAConfirmer.slice(1);
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });

  it('défaut 22 : la RAISON d\'un fait à confirmer fausse (la raison dite à l\'utilisateur n\'est pas celle de la règle)', () => {
    const r = defaut((e, p) => {
      const t = p.fiabiliteDetaillee.trois;
      if (t.faitsAConfirmer === undefined || t.faitsAConfirmer.length === 0 || referenceAnticipee(e.cas).aConfirmer.length === 0) {
        return false;
      }
      const x = t.faitsAConfirmer[0]!;
      x.raison = x.raison === 'non-confirme' ? 'confirmation-avant-la-date' : 'non-confirme';
      return true;
    });
    expect(r.nonDetectes).toEqual([]);
  });
});
