import { describe, expect, it } from 'vitest';
import { dateDuMois, indexDuMois, moisDepuisIndex } from '../../../src/engine/dates.ts';
import { calculerProjectionProvision, ventilerPaiementProvision, controlerLiensProvisions, comparerReserveEtMiseDeCote } from '../../../src/engine/provisions.ts';
import type { EntreeProjectionProvision, DotationProvision, LienProvision } from '../../../src/engine/provisions.ts';

// Attendus établis dans la V1.57, R8, D-A5 et scénarios S-60 à S-66,
// S-208, S-213, CP-15/17/19 à 24. Ces tests visent le noyau pur, pas encore
// l'intégration aux bilans et au report.
function mois(annee: number, premier: number, n: number, montant: number | null): DotationProvision[] {
  return Array.from({ length: n }, (_, i) => {
    const a = moisDepuisIndex(indexDuMois(annee, premier) + i);
    const b = moisDepuisIndex(indexDuMois(annee, premier) + i + 1);
    return { debut: dateDuMois(a.annee, a.mois, 1), fin: dateDuMois(b.annee, b.mois, 1), montant };
  });
}
function entree(partielle: Partial<EntreeProjectionProvision> = {}): EntreeProjectionProvision {
  return {
    mode: 'active', dateCalcul: '2027-09-01', dateEcheance: '2027-10-15', montantFacture: 60000,
    precision: 'exact', cumulAcquis: 10000, dotations: mois(2027, 9, 2, 5000), ...partielle,
  };
}

describe('projections de provisions — S-208, R8.8–R8.10', () => {
  it('écart de 400 €, uniquement en octobre ; proposition à 250 € sans modifier les dotations reçues', () => {
    const e = entree(); const avant = structuredClone(e);
    const r = calculerProjectionProvision(e);
    expect(r.etat).toBe('insuffisante');
    expect(r.cumulProjete).toBe(20000);
    expect(r.ecart).toBe(40000);
    expect(r.depassementPrevu).toEqual({ periodeDebut: '2027-10-01', montant: 40000, precision: 'exact' });
    expect(r.avertissement).toEqual({ code: 'A7', date: '2027-10-15', ecart: 40000, precision: 'exact' });
    expect(r.suggestion).toEqual([
      { periodeDebut: '2027-09-01', actuelle: 5000, supplement: 20000, proposee: 25000 },
      { periodeDebut: '2027-10-01', actuelle: 5000, supplement: 20000, proposee: 25000 },
    ]);
    expect(e).toEqual(avant);
  });
  it('S-208 a : après acceptation la projection est suffisante, sans A7 ni supplément', () => {
    const r = calculerProjectionProvision(entree({ dotations: mois(2027, 9, 2, 25000) }));
    expect(r.cumulProjete).toBe(60000);
    expect(r.etat).toBe('suffisante');
    expect(r.ecart).toBe(0);
    expect(r.avertissement).toBeNull();
    expect(r.depassementPrevu).toBeNull();
    expect(r.suggestion).toEqual([]);
  });
  it('S-208 c : montant estimé, on propage cette précision', () => {
    const r = calculerProjectionProvision(entree({ precision: 'approximatif' }));
    expect(r.ecart).toBe(40000);
    expect(r.precision).toBe('approximatif');
    expect(r.avertissement?.precision).toBe('approximatif');
    expect(r.depassementPrevu?.precision).toBe('approximatif');
  });
  it('une dotation estimée ne rend pas un écart exact', () => {
    const d = mois(2027,9,2,5000);
    d[0]!.precision = 'approximatif';
    expect(calculerProjectionProvision(entree({dotations:d})).precision).toBe('approximatif');
  });
  it('S-208 d / CP-23 : montant inconnu, ni écart zéro ni dotations proposées', () => {
    const r = calculerProjectionProvision(entree({ montantFacture: null }));
    expect(r.etat).toBe('incomplet'); expect(r.raison).toBe('montant-inconnu');
    expect(r.ecart).toBeNull(); expect(r.suggestion).toEqual([]); expect(r.depassementPrevu).toBeNull();
  });
  it('zéro connu : différent de montant inconnu', () => {
    const r = calculerProjectionProvision(entree({ montantFacture: 0 }));
    expect(r.etat).toBe('suffisante'); expect(r.ecart).toBe(0); expect(r.suggestion).toEqual([]);
  });
  it('S-208 g : centime supplémentaire réparti sans perte', () => {
    const r = calculerProjectionProvision(entree({ montantFacture: 60001 }));
    expect(r.ecart).toBe(40001);
    expect(r.suggestion.map(s => s.proposee)).toEqual([25001, 25000]);
  });
  it('M3 : dotations futures différentes, supplément ajouté à chacune', () => {
    const d = mois(2027, 9, 2, 4000); d[1]!.montant = 7000;
    const r = calculerProjectionProvision(entree({ dotations: d }));
    expect(r.cumulProjete).toBe(21000); expect(r.ecart).toBe(39000);
    expect(r.suggestion.map(s => [s.actuelle,s.supplement,s.proposee])).toEqual([[4000,19500,23500],[7000,19500,26500]]);
  });
  it('la dotation de la période du 15 octobre compte même si la facture tombe le premier jour', () => {
    expect(calculerProjectionProvision(entree({ dateEcheance: '2027-10-01' })).cumulProjete).toBe(20000);
  });
  it('hors échéance, une dotation de novembre ne compte pas', () => {
    expect(calculerProjectionProvision(entree({ dotations: mois(2027, 9, 3, 5000) })).cumulProjete).toBe(20000);
  });
  it('un cumul excédentaire ne fait pas un manque négatif ni un revenu', () => {
    const r = calculerProjectionProvision(entree({ cumulAcquis: 70000 }));
    expect(r.ecart).toBe(0); expect(r.suggestion).toEqual([]); expect(r.depassementPrevu).toBeNull();
  });
  it('ne re-propose pas une dotation passée', () => {
    const r = calculerProjectionProvision(entree({ dotations: mois(2027, 7, 4, 5000) }));
    expect(r.cumulProjete).toBe(20000);
    expect(r.suggestion.map(d => d.periodeDebut)).toEqual(['2027-09-01','2027-10-01']);
  });
  it('calendrier non couvert ou inconnu : pas de création de dates', () => {
    for (const dotations of [null, [], mois(2027, 9, 1, 5000)]) {
      const r = calculerProjectionProvision(entree({ dotations }));
      expect(r.etat).toBe('incomplet'); expect(r.raison).toBe('calendrier-incomplet');
      expect(r.suggestion).toEqual([]); expect(r.ecart).toBeNull();
    }
  });
  it('trou de calendrier : aucun nombre de périodes inventé', () => {
    const d = mois(2027, 9, 3, 5000).filter((_,i) => i !== 1);
    expect(calculerProjectionProvision(entree({ dotations: d })).raison).toBe('calendrier-incomplet');
  });
  it('paie à paie : on consomme le calendrier fourni, pas le nombre de mois civils', () => {
    const dotations = [
      { debut: '2027-08-26', fin: '2027-09-28', montant: 5000 },
      { debut: '2027-09-28', fin: '2027-10-26', montant: 5000, previsionnelle: true },
    ];
    const r = calculerProjectionProvision(entree({ dotations }));
    expect(r.cumulProjete).toBe(20000);
    expect(r.calendrierPrevisionnel).toBe(true);
    expect(r.depassementPrevu?.periodeDebut).toBe('2027-09-28');
  });
  it('cumul acquis ou dotation inconnus : aucun écart certain ni suggestion', () => {
    const r1 = calculerProjectionProvision(entree({ cumulAcquis: null }));
    const r2 = calculerProjectionProvision(entree({ dotations: mois(2027,9,2,null) }));
    expect(r1.raison).toBe('cumul-inconnu'); expect(r2.raison).toBe('dotation-inconnue');
    for (const r of [r1,r2]) {expect(r.ecart).toBeNull(); expect(r.suggestion).toEqual([]);}
  });
  it('facture échue : pas de nouveau calendrier estimé en douce', () => {
    expect(calculerProjectionProvision(entree({ dateEcheance: '2027-08-15' })).raison).toBe('echeance-passee');
  });
  it('un conflit non résolu interdit une suggestion', () => {
    const r = calculerProjectionProvision(entree({ conflit: true }));
    expect(r.raison).toBe('a-verifier'); expect(r.ecart).toBeNull(); expect(r.suggestion).toEqual([]);
  });
  it('entrée triée différemment, mêmes résultats et aucune mutation', () => {
    const d = mois(2027,9,2,5000);
    const e = entree({ dotations: d }); const avant = structuredClone(e);
    expect(calculerProjectionProvision(e)).toEqual(calculerProjectionProvision(entree({ dotations: [...d].reverse() })));
    expect(e).toEqual(avant);
  });
  it('données impossibles : montant négatif, centime non entier, date invalide, chevauchement', () => {
    for (const e of [
      entree({ montantFacture: -1 }), entree({ cumulAcquis: 1.5 }),
      entree({ dateEcheance: '2027-02-29' }),
      entree({ dotations: [...mois(2027,9,2,5000), {debut:'2027-09-15',fin:'2027-10-01',montant:100}] }),
      entree({ dotations: mois(2027,9,2,-1) }),
      entree({ cumulAcquis: Number.MAX_SAFE_INTEGER, dotations: mois(2027,9,2,5000) }),
    ]) expect(() => calculerProjectionProvision(e)).toThrow();
  });
});

describe('suggestions sans activation — CP-15, CP-17, CP-19 à CP-24', () => {
  const sans: Partial<EntreeProjectionProvision> = { mode: 'suggestion', dateCalcul: '2026-12-01', cumulAcquis: 0 };
  it('CP-15 : 600 € sur 11 périodes ; aucune provision ni A7 ni dépassement créé', () => {
    const r = calculerProjectionProvision(entree({ ...sans, dotations: mois(2026,12,11,0) }));
    expect(r.suggestion.map(s=>s.proposee)).toEqual([...Array(6).fill(5455),...Array(5).fill(5454)]);
    expect(r.avertissement).toBeNull(); expect(r.depassementPrevu).toBeNull();
  });
  it('CP-17 : cumulé de départ de 300 €, 300 € à réserver sur 11 périodes', () => {
    const r = calculerProjectionProvision(entree({ ...sans, cumulAcquis: 30000, dotations: mois(2026,12,11,0) }));
    expect(r.suggestion.map(s=>s.proposee)).toEqual([...Array(3).fill(2728),...Array(8).fill(2727)]);
    expect(r.depassementPrevu).toBeNull(); expect(r.avertissement).toBeNull();
  });
  it.each([
    { cas:'CP-19', montant:10000, n:3, attendu:[3334,3333,3333] },
    { cas:'CP-20', montant:9000, n:2, attendu:[4500,4500] },
    { cas:'CP-21', montant:60000, n:6, attendu:Array(6).fill(10000) },
    { cas:'CP-24', montant:90000, n:18, attendu:Array(18).fill(5000) },
    { cas:'S-63', montant:60000, n:9, attendu:[...Array(6).fill(6667),...Array(3).fill(6666)] },
  ])('$cas : répartition au centime sur les périodes fournies', ({montant,n,attendu}) => {
    const d=mois(2027,1,n,0);
    const r=calculerProjectionProvision(entree({mode:'suggestion',dateCalcul:'2027-01-01',dateEcheance:d.at(-1)!.debut,montantFacture:montant,cumulAcquis:0,dotations:d}));
    expect(r.suggestion.map(s=>s.proposee)).toEqual(attendu);
  });
  it('CP-22 : deux dates distinctes ne partagent pas artificiellement leur montant', () => {
    const a=calculerProjectionProvision(entree({mode:'suggestion',dateCalcul:'2027-01-01',dateEcheance:'2027-03-12',montantFacture:18000,cumulAcquis:0,dotations:mois(2027,1,3,0)}));
    const b=calculerProjectionProvision(entree({mode:'suggestion',dateCalcul:'2027-04-01',dateEcheance:'2027-09-20',montantFacture:45000,cumulAcquis:0,dotations:mois(2027,4,6,0)}));
    expect(a.suggestion.map(s=>s.proposee)).toEqual([6000,6000,6000]);
    expect(b.suggestion.map(s=>s.proposee)).toEqual([7500,7500,7500,7500,7500,7500]);
  });
  it('une suggestion sans activation ne peut absorber des dotations existantes', () => {
    expect(calculerProjectionProvision(entree({mode:'suggestion'})).raison).toBe('a-verifier');
  });
  it('20 000 situations arithmétiques indépendantes : aucune perte ni supplément négatif', () => {
    let x = 119;
    for (let i=0;i<20000;i++) {
      x=(Math.imul(x,1664525)+1013904223)>>>0;
      const n=1+x%19, cible=(x>>>5)%1000000, acquis=(x>>>11)%20000;
      const d=mois(2027,1,n,0);
      for (let j=0;j<n;j++) d[j]!.montant=(x+j*193)%60000;
      const r=calculerProjectionProvision(entree({dateCalcul:'2027-01-01',dateEcheance:d.at(-1)!.debut,montantFacture:cible,cumulAcquis:acquis,dotations:d}));
      const projet=acquis+d.reduce((s,p)=>s+p.montant!,0);
      const manque=Math.max(0,cible-projet);
      if (r.ecart!==manque || r.cumulProjete!==projet || (manque>0 && (
        r.suggestion.reduce((s,p)=>s+p.supplement,0)!==manque ||
        r.suggestion.some(p=>p.supplement<0 || p.proposee!==p.actuelle+p.supplement)
      ))) throw new Error('propriété de conservation non respectée : '+i);
    }
  });
});

describe('ventilation du paiement effectivement réalisé — S-60 à S-66 (socle)', () => {
  it.each([
    [60000,60000,60000,0,0],
    [60000,63000,60000,3000,0],
    [46668,60000,46668,13332,0],
    [60000,58000,58000,0,2000],
    [15000,60000,15000,45000,0],
  ])('réservation %s, paiement %s : couvert %s, dépassement %s, reliquat %s', (disponible,montant,couvert,depassement,reliquat)=>{
    const r=ventilerPaiementProvision({disponible,montant,etat:'realise',factureSoldee:true});
    expect(r).toEqual({couvert,depassement,reliquat,arreterDotations:true});
    expect(r.couvert+r.depassement).toBe(montant);
    expect(r.couvert+r.reliquat).toBe(disponible);
  });
  it('paiement prévu ou pas encore confirmé : aucune réserve consommée ni arrêt de cycle', ()=>{
    for(const etat of ['prevu','a-confirmer'] as const) {
      expect(ventilerPaiementProvision({disponible:30000,montant:60000,etat,factureSoldee:true})).toEqual({couvert:0,depassement:0,reliquat:30000,arreterDotations:false});
    }
  });
  it('paiement réel partiel : consommation réelle, pas d’arrêt automatique du cycle', ()=>{
    expect(ventilerPaiementProvision({disponible:30000,montant:10000,etat:'realise',factureSoldee:false})).toEqual({couvert:10000,depassement:0,reliquat:20000,arreterDotations:false});
  });
  it('refuse des montants négatifs ou fractionnaires', ()=>{
    expect(()=>ventilerPaiementProvision({disponible:-1,montant:200,etat:'realise',factureSoldee:true})).toThrow();
    expect(()=>ventilerPaiementProvision({disponible:100,montant:1.2,etat:'realise',factureSoldee:true})).toThrow();
  });
});

describe('K7 et M2 : conflits explicites sans choisir à la place du propriétaire', ()=>{
  const l = (id:string,echeanceCle:string,budgetId:string,sourceInitiale?:string):LienProvision=>({id,echeanceCle,mode:'provisionnee',budgetId,...(sourceInitiale===undefined?{}:{sourceInitiale})});
  it('deux factures du même fournisseur restent distinctes, y compris même budget pour deux cycles', ()=>{
    expect(controlerLiensProvisions([l('p1','edf@2027-09-15','energie'),l('p2','edf@2027-12-15','energie')])).toEqual([]);
    expect(controlerLiensProvisions([l('p1','edf@2027-09-15','energie'),l('p2','edf-autre@2027-09-15','energie2')])).toEqual([]);
  });
  it('deux provisions pour la même échéance : K7, toutes les références', ()=>{
    expect(controlerLiensProvisions([l('p1','edf@2027-09-15','energie'),l('p2','edf@2027-09-15','autre')])).toEqual([
      { code:'K7',raison:'echeance-en-conflit',echeances:['edf@2027-09-15'],liens:['p1','p2'] }
    ]);
  });
  it('provisionnée et explicitement non provisionnée à la fois : K7', ()=>{
    expect(controlerLiensProvisions([
      {id:'p0',echeanceCle:'edf@2027-09-15',mode:'non-provisionnee'},
      l('p1','edf@2027-09-15','energie')
    ])[0]?.code).toBe('K7');
  });
  it('une déclaration initiale explicitement réutilisée sur deux cycles : conflit, pas de dédoublonnage silencieux', ()=>{
    const liens=[l('p1','edf@2027-09-15','energie','initial-a'),l('p2','taxe@2027-10-15','taxe','initial-a')];
    const r=controlerLiensProvisions(liens);
    expect(r).toEqual([{code:'K7',raison:'source-initiale-reutilisee',echeances:['edf@2027-09-15','taxe@2027-10-15'],liens:['p1','p2']}]);
    expect(controlerLiensProvisions([...liens].reverse())).toEqual(r);
  });
  it('identifiant dupliqué sur des échéances différentes : conflit', ()=>{
    expect(controlerLiensProvisions([l('p','edf@2027-09-15','energie'),l('p','taxe@2027-10-15','taxe')])[0]?.raison).toBe('identifiant-duplique');
  });
});

describe('S-213 : réservé n’est pas viré', ()=>{
  it.each([[10000,18000,0],[0,28000,0],[28000,0,0],[30000,0,2000]])('280 € réservé, mis de côté %s, manque %s, surplus %s',(reel,manque,surplus)=>{
    expect(comparerReserveEtMiseDeCote(28000,12000,reel)).toEqual({reserve:28000,nonConfirme:12000,misDeCote:reel,manque,surplus});
  });
  it('aucun compte renseigné, et non zéro connu', ()=>{
    expect(comparerReserveEtMiseDeCote(28000,12000,null)).toEqual({reserve:28000,nonConfirme:12000,misDeCote:null,manque:null,surplus:null});
  });
  it('ne permet pas de confirmer plus de réservations que le total', ()=>{
    expect(()=>comparerReserveEtMiseDeCote(100,101,null)).toThrow();
  });
});
