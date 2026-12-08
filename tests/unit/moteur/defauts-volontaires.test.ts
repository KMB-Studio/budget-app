import { describe, expect, it } from 'vitest';
import { calculerBilans, cleEcheance, dateDuMois, genererEcheances, type BilanPeriode, type FaitsMoteur, type ResultatMoteur } from '../../../src/engine/index';
import { avecRecus, E, faits, jeuCommun, mensuelle, recu, regle } from './aides';
import { verifierInvariants } from './invariants';

// « Les tests savent échouer » (critère de la section 7.2 des règles V2.1) : on fabrique volontairement les défauts
// que le moteur ne doit JAMAIS avoir (échéance oubliée, double comptage, centime perdu, inconnu compté zéro,
// mois court mal géré…) et on vérifie que les contrôles les DÉTECTENT. Si un seul passait inaperçu, le contrôle serait inutile.
// Ces défauts sont appliqués au RÉSULTAT ou à une copie défectueuse d'une fonction : le moteur lui-même n'est pas modifié.

function situation(): { f: FaitsMoteur; resultat: ResultatMoteur } {
  const { regles } = jeuCommun();
  const occasionnelle = { id: 'cadeau', dateReelle: '2027-02-14', montant: E('50,00'), libelle: 'Cadeau' };
  const f: FaitsMoteur = {
    ...avecRecus(faits({ regles, rentreesOccasionnelles: [occasionnelle] }), [recu('edf', '2027-01-12', '2027-01-13', E('94,10'))]),
    versements: [
      { id: 'v-edf', echeanceCle: 'edf@2027-01-12', dateReelle: '2027-01-13', montant: E('94,10') },
      { id: 'v-orphelin', echeanceCle: null, dateReelle: '2027-02-20', montant: E('12,00'), nature: 'charge' },
    ],
    statuts: [{ cle: 'edf@2027-01-12', complete: true }],
  };
  return { f, resultat: calculerBilans(f, { jusquau: '2027-03-31', budgetsReserves: E('910,00') }) };
}

function copie(resultat: ResultatMoteur): ResultatMoteur {
  return JSON.parse(JSON.stringify(resultat)) as ResultatMoteur;
}

function bilan(r: ResultatMoteur, indice: number): BilanPeriode {
  const b = r.periodes[indice];
  if (b === undefined) {
    throw new Error('période absente');
  }
  return b;
}

describe('moteur — les contrôles détectent les défauts volontaires', () => {
  it('le résultat sain ne déclenche aucun contrôle', () => {
    const { f, resultat } = situation();
    expect(verifierInvariants(f, resultat)).toEqual([]);
  });

  const defauts: { nom: string; fabriquer: (r: ResultatMoteur) => void }[] = [
    {
      nom: 'échéance oubliée (une ligne disparaît)',
      fabriquer: (r) => {
        const b = bilan(r, 0);
        b.lignes = b.lignes.filter((l) => l.id !== 'loyer@2027-01-05');
      },
    },
    {
      nom: 'double comptage (une ligne comptée deux fois)',
      fabriquer: (r) => {
        const b = bilan(r, 0);
        b.lignes.push({ ...b.lignes[0]! });
      },
    },
    {
      nom: 'salaire compté deux fois dans deux périodes',
      fabriquer: (r) => {
        const salaire = bilan(r, 0).lignes.find((l) => l.regleId === 'salaire')!;
        bilan(r, 1).lignes.push({ ...salaire });
      },
    },
    {
      nom: 'rentrée occasionnelle recopiée à la période suivante',
      fabriquer: (r) => {
        const cadeau = bilan(r, 1).lignes.find((l) => l.id === 'rentree:cadeau')!;
        bilan(r, 2).lignes.push({ ...cadeau });
      },
    },
    {
      nom: 'versement perdu (il n\'est plus dans aucune ligne)',
      fabriquer: (r) => {
        const ligne = bilan(r, 0).lignes.find((l) => l.versementIds.includes('v-edf'))!;
        ligne.versementIds = [];
      },
    },
    {
      nom: 'versement compté deux fois (dans une ligne et dans les « hors périodes »)',
      fabriquer: (r) => {
        r.versementsHorsPeriodes.push({ id: 'v-edf', echeanceCle: null, dateReelle: '2027-01-13', montant: E('94,10'), nature: 'charge' });
      },
    },
    {
      nom: 'centime perdu (un total ne correspond plus à la somme des lignes)',
      fabriquer: (r) => {
        bilan(r, 0).revenus += 1;
      },
    },
    {
      nom: 'reste libre faux d\'un centime (l\'équation de conservation n\'est plus vraie)',
      fabriquer: (r) => {
        bilan(r, 0).resteLibre = (bilan(r, 0).resteLibre ?? 0) + 1;
      },
    },
    {
      nom: 'montant inconnu compté zéro (la ligne n\'est plus signalée comme manquante)',
      fabriquer: (r) => {
        const b = bilan(r, 0);
        b.lignes[0] = { ...b.lignes[0]!, etat: 'inconnu', montantCompte: null };
        // un calcul normal est pourtant présenté : l'inconnu est traité comme un zéro
      },
    },
    {
      nom: 'borne affichée à tort (un reste libre est donné alors qu\'un montant est inconnu)',
      fabriquer: (r) => {
        const b = bilan(r, 0);
        b.calculPartiel = true;
        b.manques = [{ ligneId: 'edf@2027-01-12', libelle: 'EDF', nature: 'charge', motif: 'montant-inconnu' }];
      },
    },
    {
      nom: 'échéance inventée avant le début du suivi',
      fabriquer: (r) => {
        const b = bilan(r, 0);
        b.lignes.push({ ...b.lignes[0]!, id: 'loyer@2026-12-05', dateNominale: '2026-12-05' });
      },
    },
    {
      nom: 'chevauchement de deux périodes',
      fabriquer: (r) => {
        bilan(r, 1).periode.debut = '2027-01-31';
      },
    },
    {
      nom: 'trou entre deux périodes',
      fabriquer: (r) => {
        bilan(r, 0).periode.fin = '2027-01-30';
      },
    },
    {
      nom: 'montant avec décimale (un nombre à virgule dans les centimes)',
      fabriquer: (r) => {
        const b = bilan(r, 0);
        const l = b.lignes.find((x) => x.regleId === 'salaire')!;
        l.montantCompte = (l.montantCompte ?? 0) + 0.5;
      },
    },
  ];

  for (const { nom, fabriquer } of defauts) {
    it(`détecté : ${nom}`, () => {
      const { f, resultat } = situation();
      const defectueux = copie(resultat);
      fabriquer(defectueux);
      expect(verifierInvariants(f, defectueux), nom).not.toEqual([]);
    });
  }

  it('détecté : plafond à deux échéances (la troisième échéance d\'une période très longue disparaît)', () => {
    const alice = mensuelle('alice', 'revenu', 'Salaire', E('1 900,00'), 26);
    const loyer = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5);
    const f = avecRecus(
      faits({ regles: [alice, loyer], reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'alice' }], debutSuivi: '2027-01-26' }),
      [recu('alice', '2027-01-26', '2027-01-26', E('1 900,00')), recu('alice', '2027-02-26', '2027-04-20', E('1 900,00'))],
    );
    const sain = calculerBilans(f, { jusquau: '2027-05-01', budgetsReserves: E('500,00') });
    expect(verifierInvariants(f, sain)).toEqual([]);
    const plafonne = copie(sain);
    const premiere = bilan(plafonne, 0);
    premiere.lignes = premiere.lignes.filter((l) => l.id !== 'loyer@2027-04-05');
    expect(verifierInvariants(f, plafonne)).not.toEqual([]);
  });

  describe('vérifications demandées le 8 décembre : listes incomplètes, versements orphelins, prévisions', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const loyer5 = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5);

    function sansDeclaration(): { f: FaitsMoteur; resultat: ResultatMoteur } {
      const f = faits({ regles: [salaire, loyer5] });
      delete f.completude;
      return { f, resultat: calculerBilans(f, { jusquau: '2027-03-31' }) };
    }

    function orphelin(): { f: FaitsMoteur; resultat: ResultatMoteur } {
      const f = faits({
        regles: [salaire, mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 10)],
        versements: [{ id: 'v-ancien', echeanceCle: cleEcheance('loyer', '2027-01-05'), dateReelle: '2027-01-05', montant: E('1 100,00') }],
        statuts: [{ cle: cleEcheance('loyer', '2027-01-05'), complete: true }],
      });
      return { f, resultat: calculerBilans(f, { jusquau: '2027-03-31' }) };
    }

    function previsions(): { f: FaitsMoteur; resultat: ResultatMoteur } {
      const alice = mensuelle('alice', 'revenu', 'Salaire', E('1 900,00'), 26);
      const f = avecRecus(faits({ regles: [alice, loyer5], reglagesPeriode: [{ type: 'paie-a-paie', dateEffet: '2020-01-01', regleRevenuPrincipalId: 'alice' }], debutSuivi: '2027-01-26' }), [
        recu('alice', '2027-01-26', '2027-01-26', E('1 900,00')),
      ]);
      return { f, resultat: calculerBilans(f, { jusquau: '2027-05-31', aujourdhui: '2027-02-10', avecPrevisions: true }) };
    }

    it('les trois situations saines ne déclenchent aucun contrôle', () => {
      for (const { f, resultat } of [sansDeclaration(), orphelin(), previsions()]) {
        expect(verifierInvariants(f, resultat)).toEqual([]);
      }
      expect(sansDeclaration().resultat.periodes.every((b) => b.resteLibre === null)).toBe(true);
      expect(orphelin().resultat.periodes[0]?.resteLibre).toBeNull();
      expect(previsions().resultat.periodes.some((b) => b.periode.previsionnelle)).toBe(true);
    });

    const defauts: { nom: string; situation: () => { f: FaitsMoteur; resultat: ResultatMoteur }; fabriquer: (r: ResultatMoteur) => void }[] = [
      {
        nom: 'reste libre présenté alors que la liste de revenus n\'est pas déclarée complète',
        situation: sansDeclaration,
        fabriquer: (r) => {
          const b = bilan(r, 0);
          b.resteLibre = b.sousTotalConnu;
          b.calculPartiel = false;
        },
      },
      {
        nom: 'résultat déclaré « probable » alors qu\'une catégorie est à compléter',
        situation: sansDeclaration,
        fabriquer: (r) => {
          bilan(r, 0).fiabilite = 'probable';
        },
      },
      {
        nom: 'catégories à compléter oubliées (la liste est vide alors que rien n\'a été déclaré)',
        situation: sansDeclaration,
        fabriquer: (r) => {
          bilan(r, 0).categoriesACompleter = [];
        },
      },
      {
        nom: 'versement orphelin : le reste libre est présenté comme fiable malgré le risque de double comptage',
        situation: orphelin,
        fabriquer: (r) => {
          const b = bilan(r, 0);
          b.incoherences = [];
          b.aVerifier = false;
          b.fiabilite = 'probable';
          b.resteLibre = b.sousTotalConnu;
        },
      },
      {
        nom: 'versement orphelin : l\'incohérence K12 est retirée sans retirer la proposition de rattachement',
        situation: orphelin,
        fabriquer: (r) => {
          bilan(r, 0).incoherences = bilan(r, 0).incoherences.filter((i) => i.code !== 'K12');
          bilan(r, 0).aVerifier = bilan(r, 0).incoherences.length > 0;
        },
      },
      {
        nom: 'proposition de rattachement sans aucun candidat',
        situation: orphelin,
        fabriquer: (r) => {
          r.rapprochements[0]!.candidats = [];
        },
      },
      {
        nom: 'prévision : un salaire attendu ouvre deux périodes prévisionnelles',
        situation: previsions,
        fabriquer: (r) => {
          const prev = r.periodes.filter((b) => b.periode.previsionnelle);
          prev[1]!.periode.ouvertePar = prev[0]!.periode.ouvertePar;
        },
      },
      {
        nom: 'prévision : une période prévisionnelle sans période ouverte avant elle',
        situation: previsions,
        fabriquer: (r) => {
          const ouverte = r.periodes.find((b) => b.periode.ouverte)!;
          ouverte.periode.ouverte = false;
        },
      },
      {
        nom: 'prévision : un revenu inventé (la ligne attendue compte plus que le montant de sa règle)',
        situation: previsions,
        fabriquer: (r) => {
          const prev = r.periodes.find((b) => b.periode.previsionnelle)!;
          const ligne = prev.lignes.find((l) => l.nature === 'revenu')!;
          ligne.montantCompte = (ligne.montantCompte ?? 0) + E('500,00');
          prev.revenus += E('500,00');
          prev.sousTotalConnu += E('500,00');
          prev.resteLibre = (prev.resteLibre ?? 0) + E('500,00');
          prev.equation = { gauche: prev.revenus, droite: prev.revenus, juste: true };
        },
      },
      {
        nom: 'prévision : un revenu sans règle (ligne inventée dans une période prévisionnelle)',
        situation: previsions,
        fabriquer: (r) => {
          const prev = r.periodes.find((b) => b.periode.previsionnelle)!;
          prev.lignes.push({ ...prev.lignes.find((l) => l.nature === 'revenu')!, id: 'invente@2027-04-01', regleId: 'invente' });
        },
      },
      {
        nom: 'une période réelle qui porte une échéance d\'ouverture prévue',
        situation: previsions,
        fabriquer: (r) => {
          bilan(r, 0).periode.ouvertePar = 'alice@2027-02-26';
        },
      },
    ];

    for (const { nom, situation: fabriqueSituation, fabriquer } of defauts) {
      it(`détecté : ${nom}`, () => {
        const { f, resultat } = fabriqueSituation();
        const defectueux = copie(resultat);
        fabriquer(defectueux);
        expect(verifierInvariants(f, defectueux), nom).not.toEqual([]);
      });
    }
  });

  describe('corrections du 8 décembre (suite) : saisies sans rattachement (K13), rattachement incertain, complétude datée', () => {
    const salaire = mensuelle('salaire', 'revenu', 'Salaire', E('2 000,00'), 28);
    const loyer5 = mensuelle('loyer', 'charge', 'Loyer', E('1 100,00'), 5);
    const prime = regle('prime', 'revenu', 'Prime', E('1 200,00'), { type: 'irreguliere', dates: [{ date: '2027-06-15' }] });
    const jusquau = '2027-07-31';

    type Situation = { f: FaitsMoteur; resultat: ResultatMoteur };

    function primeDoublee(): Situation {
      const f = faits({ regles: [salaire, loyer5, prime], rentreesOccasionnelles: [{ id: 'prime-saisie', dateReelle: '2027-06-18', montant: E('1 200,00'), libelle: 'Prime' }] });
      return { f, resultat: calculerBilans(f, { jusquau }) };
    }

    function loyerDouble(): Situation {
      const f = faits({ regles: [salaire, loyer5], versements: [{ id: 'loyer-saisi', echeanceCle: null, dateReelle: '2027-03-06', montant: E('1 100,00'), nature: 'charge', libelle: 'Loyer' }] });
      return { f, resultat: calculerBilans(f, { jusquau }) };
    }

    function loyerTrimestriel(): Situation {
      const base = regle('loyer', 'charge', 'Loyer', E('1 100,00'), { type: 'mensuelle', ancrage: '2020-01-05' });
      const version = base.versions[0]!;
      const f = faits({
        regles: [salaire, { ...base, versions: [version, { ...version, dateEffet: '2027-02-01', frequence: { type: 'trimestrielle', ancrage: '2020-04-05' } }] }],
        versements: [{ id: 'v-fevrier', echeanceCle: cleEcheance('loyer', '2027-02-05'), dateReelle: '2027-02-05', montant: E('1 100,00') }],
        statuts: [{ cle: cleEcheance('loyer', '2027-02-05'), complete: true }],
      });
      return { f, resultat: calculerBilans(f, { jusquau }) };
    }

    function chargesRouvertes(): Situation {
      const f = faits({
        regles: [salaire, loyer5],
        completude: {
          revenus: 'complete',
          charges: [
            { etat: 'complete', depuis: '2027-01-01' },
            { etat: 'a-completer', depuis: '2027-03-10' },
          ],
          epargne: 'complete',
          budgets: 'complete',
        },
      });
      return { f, resultat: calculerBilans(f, { jusquau }) };
    }

    function confirmeDistinct(): Situation {
      const { f } = primeDoublee();
      const confirme: FaitsMoteur = { ...f, elementsDistincts: ['prime-saisie'] };
      return { f: confirme, resultat: calculerBilans(confirme, { jusquau }) };
    }

    const periodeDuMois = (r: ResultatMoteur, debut: string): BilanPeriode => {
      const b = r.periodes.find((p) => p.periode.debut === debut);
      if (b === undefined) {
        throw new Error(`période ${debut} absente`);
      }
      return b;
    };

    it('les cinq situations saines ne déclenchent aucun contrôle, et disent ce qu\'elles doivent dire', () => {
      for (const { f, resultat } of [primeDoublee(), loyerDouble(), loyerTrimestriel(), chargesRouvertes(), confirmeDistinct()]) {
        expect(verifierInvariants(f, resultat)).toEqual([]);
      }
      expect(periodeDuMois(primeDoublee().resultat, '2027-06-01').incoherences.map((i) => i.code)).toEqual(['K13']);
      expect(periodeDuMois(loyerDouble().resultat, '2027-03-01').incoherences.map((i) => i.code)).toEqual(['K13']);
      expect(periodeDuMois(loyerTrimestriel().resultat, '2027-02-01').incoherences.map((i) => i.code)).toContain('K12');
      expect(periodeDuMois(chargesRouvertes().resultat, '2027-02-01').resteLibre).not.toBeNull();
      expect(periodeDuMois(chargesRouvertes().resultat, '2027-03-01').resteLibre).toBeNull();
      expect(confirmeDistinct().resultat.rapprochements).toEqual([]);
    });

    const defauts: { nom: string; situation: () => Situation; fabriquer: (r: ResultatMoteur) => void }[] = [
      {
        nom: 'prime prévue puis saisie : le reste libre est présenté comme fiable malgré le risque de double comptage',
        situation: primeDoublee,
        fabriquer: (r) => {
          const b = periodeDuMois(r, '2027-06-01');
          b.incoherences = [];
          b.aVerifier = false;
          b.fiabilite = 'probable';
          b.resteLibre = b.sousTotalConnu;
        },
      },
      {
        nom: 'prime prévue puis saisie : l\'incohérence K13 est retirée alors que la proposition de rattachement reste',
        situation: primeDoublee,
        fabriquer: (r) => {
          const b = periodeDuMois(r, '2027-06-01');
          b.incoherences = b.incoherences.filter((i) => i.code !== 'K13');
          b.aVerifier = b.incoherences.length > 0;
        },
      },
      {
        nom: 'prime prévue puis saisie : la proposition de rattachement disparaît alors que K13 reste',
        situation: primeDoublee,
        fabriquer: (r) => {
          r.rapprochements = [];
        },
      },
      {
        nom: 'charge saisie sans rattachement : K13 oubliée dans la période voisine qui porte l\'échéance attendue',
        situation: loyerDouble,
        fabriquer: (r) => {
          const b = periodeDuMois(r, '2027-04-01');
          expect(b.incoherences.length).toBeGreaterThan(0); // l'échéance du 5 avril est aussi un candidat
          b.incoherences = [];
          b.aVerifier = false;
          b.resteLibre = b.sousTotalConnu;
          b.fiabilite = 'probable';
        },
      },
      {
        nom: 'rattachement incertain éloigné : le reste libre est donné malgré le doute',
        situation: loyerTrimestriel,
        fabriquer: (r) => {
          const b = periodeDuMois(r, '2027-02-01');
          b.incoherences = [];
          b.aVerifier = false;
          b.fiabilite = 'probable';
          b.resteLibre = b.sousTotalConnu;
        },
      },
      {
        nom: 'rattachement incertain éloigné : une suggestion est donnée vers une échéance éloignée (le moteur devinerait)',
        situation: loyerTrimestriel,
        fabriquer: (r) => {
          const proposition = r.rapprochements.find((p) => p.candidats.some((c) => c.eloigne));
          expect(proposition).toBeDefined();
          proposition!.suggestion = proposition!.candidats.find((c) => c.eloigne)!.cle;
        },
      },
      {
        nom: 'saisie confirmée « distincte » : elle est quand même proposée au rapprochement',
        situation: confirmeDistinct,
        fabriquer: (r) => {
          const autre = primeDoublee().resultat.rapprochements[0]!;
          r.rapprochements.push({ ...autre });
        },
      },
      {
        nom: 'rapprochement d\'une saisie présenté comme une précision (type statut) sans clé introuvable',
        situation: primeDoublee,
        fabriquer: (r) => {
          r.rapprochements[0]!.type = 'statut';
        },
      },
      {
        nom: 'complétude datée : une période ancienne perd à tort sa fiabilité (liste rouverte plus tard)',
        situation: chargesRouvertes,
        fabriquer: (r) => {
          const b = periodeDuMois(r, '2027-01-01');
          b.categoriesACompleter = ['charges'];
          b.completudeUtilisee.charges = 'a-completer';
          b.calculPartiel = true;
          b.resteLibre = null;
          b.fiabilite = 'insuffisant';
        },
      },
      {
        nom: 'complétude datée : la période rouverte garde un reste libre',
        situation: chargesRouvertes,
        fabriquer: (r) => {
          const b = periodeDuMois(r, '2027-03-01');
          b.resteLibre = b.sousTotalConnu;
        },
      },
      {
        nom: 'complétude datée : la période rouverte n\'annonce plus la catégorie à compléter',
        situation: chargesRouvertes,
        fabriquer: (r) => {
          periodeDuMois(r, '2027-03-01').categoriesACompleter = [];
        },
      },
      {
        nom: 'complétude datée : l\'état utilisé n\'est pas celui de la déclaration en vigueur',
        situation: chargesRouvertes,
        fabriquer: (r) => {
          periodeDuMois(r, '2027-05-01').completudeUtilisee.charges = 'complete';
        },
      },
    ];

    for (const { nom, situation: fabriquerSituation, fabriquer } of defauts) {
      it(`détecté : ${nom}`, () => {
        const { f, resultat } = fabriquerSituation();
        const defectueux = copie(resultat);
        fabriquer(defectueux);
        expect(verifierInvariants(f, defectueux), nom).not.toEqual([]);
      });
    }
  });

  describe('copies défectueuses de calculs de dates (comparées au moteur)', () => {
    it('détecté : un jour 31 qui déborde sur le mois suivant au lieu de se terminer le dernier jour du mois', () => {
      const debordement = (annee: number, mois: number, jour: number): string => new Date(Date.UTC(annee, mois - 1, jour)).toISOString().slice(0, 10);
      expect(debordement(2027, 2, 31)).toBe('2027-03-03'); // le défaut
      expect(dateDuMois(2027, 2, 31)).not.toBe(debordement(2027, 2, 31));
      expect(dateDuMois(2027, 2, 31)).toBe('2027-02-28');
    });

    it('détecté : un mois compté « 4 semaines » (le moteur trouve 4 ou 5 lundis selon le mois)', () => {
      const poche = regle('poche', 'revenu', 'Argent de poche', E('10,00'), { type: 'personnalisee', chaque: 1, unite: 'semaines', ancrage: '2027-02-01' });
      const lundis = (debut: string, fin: string): number => genererEcheances(poche, debut, fin).length;
      const approximation = 4; // le défaut : toujours quatre versements par mois
      expect(lundis('2027-03-01', '2027-04-01')).toBe(5);
      expect(lundis('2027-03-01', '2027-04-01')).not.toBe(approximation);
      expect(lundis('2027-02-01', '2027-03-01')).toBe(approximation);
    });

    it('détecté : l\'année 2100 prise pour une année bissextile', () => {
      const naif = (annee: number): boolean => annee % 4 === 0;
      expect(naif(2100)).toBe(true); // le défaut
      expect(dateDuMois(2100, 2, 29)).toBe('2100-02-28');
    });

    it('détecté : une période classée par date réelle au lieu de la date nominale (double paie, faux déficit : S-23)', () => {
      const alice = regle('alice', 'revenu', 'Salaire', E('1 900,00'), { type: 'mensuelle', ancrage: '2027-03-26' });
      const f = avecRecus(faits({ regles: [alice], reglagesPeriode: [{ type: 'jour-choisi', jourChoisi: 26, dateEffet: '2020-01-01' }], debutSuivi: '2027-02-26' }), [
        recu('alice', '2027-03-26', '2027-03-24', E('1 900,00')),
      ]);
      const resultat = calculerBilans(f, { jusquau: '2027-04-10' });
      // Le moteur : le salaire (nominal le 26 mars, reçu le 24) est dans la période du 26 mars, une seule fois.
      expect(resultat.periodes.map((p) => p.revenus)).toEqual([E('1 900,00'), E('1 900,00')]);
      expect(resultat.periodes[0]?.lignes.map((l) => l.dateNominale)).toEqual(['2027-02-26']);
      expect(resultat.periodes[1]?.lignes.map((l) => l.dateNominale)).toEqual(['2027-03-26']);
    });
  });
});
