import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne, calculerBilansAvecFiabilite } from '../../../src/engine/index';
import type { CompteEpargne, Deplacement, ExtremiteDeplacement, FaitsEpargne, PaiementAnticipe } from '../../../src/engine/index';
import { monde, PAYES_AU_22 } from './aides-anticipes';
import { bud, deplacement, RESTE_LIBRE } from './aides-deplacements';
import { FIN, jeuDeDepart, MOIS } from './aides-report';

const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
const B: ExtremiteDeplacement = { genre: 'epargne', compteId: 'B' };
const compte = (id: string, montant = 100000): CompteEpargne => ({
  id, libelle: id, mode: 'virements',
  soldes: [{ id: 's1', date: '2027-01-01', montant, rang: 1 }],
  reserves: [],
});
const options = { jusquau: '2027-01-31', aujourdhui: '2027-01-22' };
const calcul = (e: FaitsEpargne, ds: Deplacement[] = []) => {
  const { f, b } = monde({ supplementB: { deplacements: ds } });
  return calculerBilansAvecEpargne(f, b, {}, e, options);
};
describe('2C-3 : observations branchées au moteur pur, jamais au budget', () => {
  it('S-250 : montant de départ et comptes laissent tout le résultat financier identique', () => {
    const { f, b } = monde();
    const ancien = calculerBilansAvecFiabilite(f, b, {}, options);
    const { situationEpargne, ...nouveau } = calculerBilansAvecEpargne(f, b, {}, {
      comptes: [compte('A')],
      montantsDepart: [{ id: 'd', date: '2027-01-01', rang: 1, montant: 150000 }],
    }, options);
    expect(nouveau).toEqual(ancien);
    expect(situationEpargne?.montantDepart?.montant).toBe(150000);
  });
  it('S-243 : un virement interne effectif est compté une seule fois dans les stocks', () => {
    const r = calcul({ comptes: [compte('A'), compte('B', 50000)] }, [deplacement('v','2027-01-10',20000,A,B)]);
    expect(r.situationEpargne?.totalEpargne).toBe(150000);
    expect(r.situationEpargne?.comptes.map(c => c.solde)).toEqual([80000,70000]);
    expect(r.situationEpargne?.economiesPeriode).toBe(0);
  });
  it('le mouvement réel, le futur et celui à confirmer sont distincts', () => {
    const ds = [
      deplacement('r','2027-01-10',20000,A,RESTE_LIBRE),
      deplacement('f','2027-01-25',30000,A,RESTE_LIBRE),
      { ...deplacement('p','2027-01-12',40000,A,RESTE_LIBRE), paiementAnticipe: { confirmation: null } },
      { ...deplacement('a','2027-01-13',50000,A,RESTE_LIBRE), annule: true },
    ];
    const r = calcul({ comptes: [compte('A')] }, ds);
    expect(r.situationEpargne?.comptes[0]?.solde).toBe(80000);
    expect(r.situationEpargne?.apportsPeriode).toBe(20000);
  });
  it('D-C30 : la correction du compte source fait tomber la confirmation', () => {
    const marqueur: PaiementAnticipe = {
      confirmation: { dateDuFait: '2027-01-10', faiteLe: '2027-01-11', montant: 20000,
        realite: { nature: 'deplacement', sens: 'entree', de: A, vers: RESTE_LIBRE } },
    };
    const initial = { ...deplacement('r','2027-01-10',20000,A,RESTE_LIBRE), paiementAnticipe: marqueur };
    expect(calcul({ comptes: [compte('A'),compte('B')] }, [initial]).situationEpargne?.apportsPeriode).toBe(20000);
    const corrige = calcul({ comptes: [compte('A'),compte('B')] }, [{ ...initial, de: B }]);
    expect(corrige.situationEpargne?.apportsPeriode).toBe(0);
    expect(corrige.situationEpargne?.comptes.map(c => c.solde)).toEqual([100000,100000]);
  });
  it('M3 : apport réel et rentrée réelle distincte, rapprochement sans fusion automatique', () => {
    const { f, b } = monde({ supplementF: { rentreesOccasionnelles: [
      { id: 'prime', dateReelle: '2027-01-10', montant: 12345, libelle: 'Prime fictive' },
    ] }, supplementB: { deplacements: [deplacement('r','2027-01-10',12345,A,RESTE_LIBRE)] } });
    const ancien = calculerBilansAvecFiabilite(f,b,{},options);
    const { situationEpargne, ...base } = calculerBilansAvecEpargne(f,b,{}, { comptes: [compte('A')] },options);
    expect(base).toEqual(ancien);
    expect(situationEpargne?.rapprochements).toContainEqual(expect.objectContaining({ type: 'apport', mouvementId: 'r', rentreeId: 'rentree:prime', montant: 12345 }));
  });
  it('sans date de calcul, aucune situation actuelle inventée', () => {
    const { f, b } = monde();
    expect(calculerBilansAvecEpargne(f,b,{}, { comptes: [compte('A')] },{ jusquau: options.jusquau }).situationEpargne).toBeNull();
  });
});

describe('R7.3 / R-C9 : versements directs, une seule ligne financière', () => {
  it('un versement direct réel nommé conserve son mois d’origine lorsqu’il revient dans un budget', () => {
    const j = jeuDeDepart({deplacements: [deplacement('r','2027-02-10',30000,A,bud('courses'))]});
    j.f.versements = [{id:'direct',echeanceCle:null,nature:'epargne',dateReelle:'2027-01-15',montant:30000,compteEpargneId:'A'}];
    const opt = {jusquau:FIN(2),aujourdhui:FIN(2)};
    const ancien=calculerBilansAvecFiabilite(j.f,j.b,{},opt);
    const r=calculerBilansAvecEpargne(j.f,j.b,{}, {comptes:[compte('A',0)]},opt);
    expect(r.periodes.map(p=>p.resteLibre)).toEqual(ancien.periodes.map(p=>p.resteLibre));
    expect(r.periodes[1]?.budgets.deplacements.liste.find(d=>d.id==='r')?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
    expect(r.situationEpargne?.comptes[0]?.solde).toBe(0);
  });
  it('une épargne prévue effectivement payée reste une seule ligne et une seule opération de stock', () => {
    const { f,b } = monde({payes:[...PAYES_AU_22,'epargne'],reels:{epargne:{date:'2027-01-18'}}});
    f.versements=f.versements?.map(v=>v.id==='v-epargne'?{...v,compteEpargneId:'A'}:v);
    const ancien=calculerBilansAvecFiabilite(f,b,{},options);
    const r=calculerBilansAvecEpargne(f,b,{}, {comptes:[compte('A',0)]},options);
    expect(r.periodes[0]?.resteLibre).toBe(ancien.periodes[0]?.resteLibre);
    expect(r.situationEpargne?.misDeCotePeriode).toBe(20000);
    expect(r.situationEpargne?.comptes[0]?.solde).toBe(20000);
  });
  it('le compte prévu par la règle ne désigne pas le compte effectif', () => {
    const {f,b}=monde({payes:[...PAYES_AU_22,'epargne'],reels:{epargne:{date:'2027-01-18'}}});
    f.regles=f.regles.map(r=>r.id==='epargne'?{...r,compteEpargneId:'A'}:r);
    const r=calculerBilansAvecEpargne(f,b,{}, {comptes:[compte('A',0)]},options);
    expect(r.situationEpargne?.misDeCotePeriode).toBe(20000);
    expect(r.situationEpargne?.comptes[0]?.solde).toBeNull();
  });
  it('une ligne informative ne prouve pas une économie réelle', () => {
    const {f,b}=monde({payes:[...PAYES_AU_22,'epargne'],reels:{epargne:{date:'2027-01-18'}}});
    f.regles=f.regles.map(r=>r.id==='epargne'?{...r,informative:true}:r);
    f.versements=f.versements?.map(v=>v.id==='v-epargne'?{...v,compteEpargneId:'A'}:v);
    const r=calculerBilansAvecEpargne(f,b,{}, {comptes:[compte('A',0)]},options);
    expect(r.situationEpargne?.misDeCotePeriode).toBe(0);
    expect(r.situationEpargne?.comptes[0]?.solde).toBe(0);
  });
  it('une déclaration inférieure aux morceaux suivis ne change pas la suite des origines', () => {
    const j=jeuDeDepart({deplacements:[
      deplacement('v','2027-02-10',30000,RESTE_LIBRE,A),
      deplacement('r','2027-03-10',30000,A,bud('courses')),
    ]});
    const a=compte('A',0);a.soldes.push({id:'s2',date:'2027-02-20',rang:2,montant:10000});
    const opt={jusquau:FIN(3),aujourdhui:FIN(3)};
    const { situationEpargne: _avant, ...avant }=calculerBilansAvecEpargne(j.f,j.b,{}, {},opt);
    const { situationEpargne: apres, ...budgetApres }=calculerBilansAvecEpargne(j.f,j.b,{}, {comptes:[a]},opt);
    expect(budgetApres).toEqual(avant);
    expect(apres?.avertissements).toContainEqual({code:'stock-provenance',compteId:'A',date:'2027-02-20',soldeId:'s2',montant:20000,montantSuiviMinimum:30000});
    expect(budgetApres.periodes[2]?.budgets.deplacements.liste[0]?.origines).toEqual([{periodeDebut:MOIS(1),montant:30000,statut:'non-confirme'}]);
  });
});
