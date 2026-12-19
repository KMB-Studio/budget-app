// M1 : localisation des parts d'épargne, sans jamais confondre stock déclaré et provenance.
// Le registre est local à un calcul, pas de stockage. Les morceaux gardent la représentation du 2B.
import { fusionnerMorceaux, prelever, type Morceau } from './deplacements.ts';
import type { Centimes } from './types.ts';

type Compte = string | undefined;
export interface PrelevementEpargne { pris: Morceau[]; manque: Centimes; localisationIncertaine: boolean }
export interface TransfertEpargne { pris: Morceau[]; nonSuivi: Centimes | null; localisationIncertaine: boolean }

export class RegistreOriginesEpargne {
  private readonly lieux = new Map<Compte, Morceau[]>();
  private readonly cmp = (a:Compte,b:Compte):number => a===b?0:a===undefined?1:b===undefined?-1:a<b?-1:1;
  global(): Morceau[] { return fusionnerMorceaux([...this.lieux.values()].flat()); }
  entrer(compte:Compte, parts: readonly Morceau[]):void {
    const nouvelles=fusionnerMorceaux([...(this.lieux.get(compte)??[]),...parts]);
    if(nouvelles.length>0)this.lieux.set(compte,nouvelles);else this.lieux.delete(compte);
  }
  private deLocaliser(comptes:readonly Compte[]):void {
    const parts:Morceau[]=[];
    for(const compte of comptes){if(compte!==undefined){parts.push(...(this.lieux.get(compte)??[]));this.lieux.delete(compte);}}
    this.entrer(undefined,parts);
  }
  private retirerEligible(lieux:readonly Compte[], montant:Centimes, estSure:(m:Morceau)=>boolean):{pris:Morceau[];manque:Centimes} {
    const ordonnes=[...lieux].sort(this.cmp);
    const {pris,manque}=prelever(fusionnerMorceaux(ordonnes.flatMap(l=>this.lieux.get(l)??[])),montant,m=>!estSure(m));
    const parOrigine=new Map(pris.map(m=>[m.origine,m.montant]));
    for(const lieu of ordonnes){
      const reste:Morceau[]=[];
      for(const m of this.lieux.get(lieu)??[]){
        const n=Math.min(m.montant,parOrigine.get(m.origine)??0);
        parOrigine.set(m.origine,(parOrigine.get(m.origine)??0)-n);
        if(m.montant>n)reste.push({origine:m.origine,montant:m.montant-n});
      }
      if(reste.length)this.lieux.set(lieu,reste);else this.lieux.delete(lieu);
    }
    return {pris,manque};
  }
  sortir(compte:Compte,montant:Centimes,estSure:(m:Morceau)=>boolean):PrelevementEpargne {
    const nonIdentifie=(this.lieux.get(undefined)?.length??0)>0;
    const lieux=compte===undefined?[...this.lieux.keys()]:[compte,undefined];
    const localisationIncertaine=compte===undefined?lieux.some(x=>x!==undefined):nonIdentifie;
    const {pris,manque}=this.retirerEligible(lieux,montant,estSure);
    if(compte===undefined)this.deLocaliser(lieux);else if(nonIdentifie)this.deLocaliser([compte]);
    return {pris,manque,localisationIncertaine};
  }
  transferer(de:string,vers:string,montant:Centimes,estSure:(m:Morceau)=>boolean):TransfertEpargne {
    if((this.lieux.get(undefined)?.length??0)>0){
      // Une attribution anonyme peut impliquer le compte source. Ne pas inventer les parts transférées.
      this.deLocaliser([de]);
      return {pris:[],nonSuivi:null,localisationIncertaine:true};
    }
    const {pris,manque}=this.retirerEligible([de],montant,estSure);
    this.entrer(vers,pris);
    return {pris,nonSuivi:manque,localisationIncertaine:false};
  }
}
