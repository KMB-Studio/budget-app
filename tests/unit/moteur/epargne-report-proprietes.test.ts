import { describe, expect, it } from 'vitest';
import { calculerBilansAvecEpargne } from '../../../src/engine/index';
import type { Deplacement, ExtremiteDeplacement } from '../../../src/engine/index';
import { deplacement, RESTE_LIBRE } from './aides-deplacements';
import { FIN, jeuDeDepart, MOIS } from './aides-report';

const A: ExtremiteDeplacement = { genre: 'epargne', compteId: 'A' };
const B: ExtremiteDeplacement = { genre: 'epargne', compteId: 'B' };
const extremites = [RESTE_LIBRE, A, B];
const somme = (a: readonly number[]) => a.reduce((n,m)=>n+m,0);
const NOMBRE = Number(process.env['KOMBIEN_CAS_ALEATOIRES'] ?? '20000');

// Modèle indépendant : trois listes de centimes par mois, un simple FIFO puisque toutes les
// parts sont non confirmées. Pas d'appel au moteur pour obtenir les chiffres attendus.
// Pas de déficit, d'heure ambiguë, de déclaration ni de dépense dans cette propriété ciblée.
describe('P-2 / P-11 / P-12 / P-13 : conservation entre le report et deux comptes', () => {
  it(NOMBRE + ' chaînes de 12 périodes, modèle FIFO indépendant et neutralité des observations', () => {
    let seed = 0x2c37903;
    const suivant = (n: number) => {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      return (seed >>> 0) % n;
    };
    for(let chaine=0;chaine<NOMBRE;chaine++){
      const stocks: number[][] = Array.from({length:3},()=>Array<number>(12).fill(0));
      const ds: Deplacement[]=[];
      const attendus: {report: number[]; epargne: number; mouvement: {id:string;origines:{periodeDebut:string;montant:number;statut:string}[]}[]}[] = [];
      for(let mois=0;mois<12;mois++){
        const mouvements: typeof attendus[number]['mouvement']=[];
        for(let op=0;op<2;op++){
          const disponibles = stocks.map(somme).map((s,i)=>s>0?i:-1).filter(i=>i>=0);
          if(!disponibles.length)continue;
          const source=disponibles[suivant(disponibles.length)]!;
          const dest=(source+1+suivant(2))%3;
          const montant=1+suivant(somme(stocks[source]!));
          const id=`d-${mois}-${op}`;
          ds.push(deplacement(id, `${MOIS(mois+1).slice(0,7)}-${op===0?'10':'11'}`,montant,extremites[source]!,extremites[dest]!));
          let restant=montant;const origines:typeof mouvements[number]['origines']=[];
          for(let o=0;o<12;o++){
            const pris=Math.min(restant,stocks[source]![o]!);
            if(pris<=0)continue;
            stocks[source]![o]!-=pris;stocks[dest]![o]!+=pris;restant-=pris;
            origines.push({periodeDebut:MOIS(o+1),montant:pris,statut:'non-confirme'});
          }
          if(restant!==0)throw new Error('Modèle : mouvement non couvert');
          mouvements.push({id,origines});
        }
        stocks[0]![mois]!+=32232;
        attendus.push({report:[...stocks[0]!],epargne:somme(stocks[1]!)+somme(stocks[2]!),mouvement:mouvements});
      }
      const j=jeuDeDepart({deplacements:ds,deplacementsDistincts:ds.map(d=>d.id)});
      const options={jusquau:FIN(12),aujourdhui:FIN(12)};
      const r=calculerBilansAvecEpargne(j.f,j.b,{}, {},options);
      for(const [i,p] of r.periodes.entries()){
        const a=attendus[i]!;
        const parts=a.report.flatMap((m,o)=>m>0?[{origine:MOIS(o+1),montant:m,statut:'non-confirme'}]:[]);
        if(JSON.stringify(p.report.sortant)!==JSON.stringify(parts) ||
          p.budgets.deplacements.epargneNonConfirmee!==a.epargne ||
          p.report.total!==somme(a.report) ||
          p.report.total+a.epargne!==(i+1)*32232)throw new Error(`Chaîne ${chaine}, mois ${i+1} : conservation rompue`);
        for(const m of a.mouvement){
          const d=p.budgets.deplacements.liste.find(x=>x.id===m.id);
          // L'ordre des clés JS d'un objet ne porte aucune information financière.
          if(JSON.stringify(d?.origines.map(o=>[o.periodeDebut,o.montant,o.statut]))!==JSON.stringify(m.origines.map(o=>[o.periodeDebut,o.montant,o.statut])))throw new Error(`Chaîne ${chaine}, mouvement ${m.id} : origine différente`);
        }
      }
      if(chaine%20===0){
        const { situationEpargne: _avant, ...budgetAvant }=r;
        const { situationEpargne: _apres, ...budgetApres }=calculerBilansAvecEpargne(j.f,j.b,{},{
          comptes:[{id:'A',libelle:'A',mode:'soldes',soldes:[{id:'s',date:'2027-01-01',rang:1,montant:120000}],reserves:[]}],
          montantsDepart:[{id:'dep',date:'2027-01-01',rang:1,montant:150000}],
        },options);
        expect(budgetApres).toEqual(budgetAvant);
      }
    }
  }, 300000);
});
