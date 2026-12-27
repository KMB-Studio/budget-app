// R21(e) : cessation d'une charge prévue, jamais preuve de disponibilité bancaire.
// Lecture pure : ni versement, ni dotation, ni rappel persisté ne sont créés ici.
import {ajouterJours,ajouterMois,dateDepuisNumero,numeroDeJour,lireDate,estDateValide,premierDuMois,type DateCivile} from './dates.ts';
import {genererEcheances,lireCleEcheance,type Echeance} from './echeances.ts';
import {verifierFaits} from './calcul.ts';
import {verifierCentimes} from './erreurs.ts';
import {calculerBilansAvecBudgets} from './budgets.ts';
import {lireCoutsCalendairesAvecPaiements,type LigneCoutAnnuel} from './couts-annuels.ts';
import type {FaitsBudgets} from './budgets-types.ts';
import type {Centimes,FaitsMoteur,Frequence,OptionsCalcul,Periode,PrecisionMontant,RegleRecurrente,StatutEcheance} from './types.ts';

type Cadence=Pick<Frequence,'type'> & {chaque?:number;unite?:'jours'|'semaines'|'mois'};
type EtatPaiement='confirme'|'partiel'|'non-confirme'|'a-verifier'|'non-verse'|'zero-connu'|'inconnu'|'hors-suivi'|'hors-horizon';
type PaiementFinal={etat:EtatPaiement;montantConfirme:Centimes|null;montantRestant:Centimes|null;datesSaisies:DateCivile[]|null};
type MotifFin='aucune-echeance'|'fin-non-alignee'|'jour-approximatif'|'dates-contradictoires'|'dernieres-dates-identiques';
export interface FinCredit {
  creditId:string;
  libelle:string;
  personne:string|null;
  dateFinDeclaree:DateCivile|null;
  etatFin:'inconnue'|'a-venir'|'date-passee'|'a-verifier';
  dateDerniereNominale:DateCivile|null;
  derniereEcheance:null|{cle:string;date:DateCivile;dateNominaleInitiale:DateCivile|null;jourApproximatif:boolean;
    montantPrevu:Centimes|null;precision:PrecisionMontant;periodeComptable:DateCivile|null;paiement:PaiementFinal};
  premiereEvitee:null|{date:DateCivile;jourApproximatif:boolean;montant:Centimes|null;precision:PrecisionMontant;cadence:Cadence;
    periode:Pick<Periode,'debut'|'fin'|'type'|'previsionnelle'|'finPrevue'>|null};
  /** Charge prévue par occurrence, non un solde bancaire ni une somme à déplacer. */
  montantLibereParEcheance:Centimes|null;
  provisionAExaminer:boolean;
  anciennesEcheancesNonConfirmees:{cle:string;date:DateCivile;montantRestant:Centimes|null}[];
  paiementsApresFin:{cle:string;date:DateCivile;montant:Centimes;realise:boolean}[];
  motifs:MotifFin[];
  information:'aucune'|'rappel-possible'|'fin-calendaire-info-possible'|'fin-calendaire-a-verifier';
  cleInformation:string|null;
}
export interface FinsCredits {dateCalcul:DateCivile;credits:FinCredit[]}
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const max=(a:DateCivile,b:DateCivile)=>a>b?a:b;
const appartient=(cle:string,id:string)=>lireCleEcheance(cle)?.regleId===id;
const somme=(ns:readonly Centimes[])=>{let total=0;for(const n of ns){total+=n;verifierCentimes(total,'Fin de crédit');}return total;};
function appliquerStatut(e:Echeance,s:StatutEcheance|undefined):Echeance {
  const deplace=s?.dateNominale!==undefined&&s.dateNominale!==e.dateNominale;
  return {...e,dateNominale:s?.dateNominale??e.dateNominale,dateInitiale:deplace?e.dateNominale:null,
    jourApproximatif:e.jourApproximatif&&!deplace,montantPrevu:s?.montant!==undefined?s.montant:e.montantPrevu,precision:s?.precision??e.precision};
}
/** Fenêtres croissantes disjointes : ne pas matérialiser toute une règle
 * journalière ancienne juste pour connaître sa dernière occurrence. */
function dernieres(regle:RegleRecurrente,fin:DateCivile,statuts:ReadonlyMap<string,StatutEcheance>){
  const debut=max(regle.debut??regle.versions[0]!.dateEffet,regle.versions[0]!.dateEffet);
  const min=numeroDeJour(debut);
  let b=numeroDeJour(fin)+1,largeur=366,nominale:Echeance|undefined,nonDeplacee:Echeance|undefined;
  while(b>min&&nonDeplacee===undefined){
    const a=Math.max(min,b-largeur);
    const es=genererEcheances(regle,dateDepuisNumero(a),dateDepuisNumero(b));
    nominale??=es.at(-1);
    nonDeplacee=es.findLast(e=>{const s=statuts.get(e.cle);return s?.dateNominale===undefined||s.dateNominale===e.dateNominale;});
    b=a;largeur*=2;
  }
  const candidates:Echeance[]=nonDeplacee===undefined?[]:[appliquerStatut(nonDeplacee,statuts.get(nonDeplacee.cle))];
  for(const [cle,s] of statuts){
    const l=lireCleEcheance(cle);
    if(l?.regleId!==regle.id||!estDateValide(l.dateNominale)||l.dateNominale>fin||s.dateNominale===undefined||s.dateNominale===l.dateNominale)continue;
    const e=genererEcheances(regle,l.dateNominale,ajouterJours(l.dateNominale,1)).find(x=>x.cle===cle);
    if(e!==undefined)candidates.push(appliquerStatut(e,s));
  }
  candidates.sort((a,b)=>cmp(b.dateNominale,a.dateNominale)||cmp(a.cle,b.cle));
  const ambigu=candidates.length>1&&candidates[0]!.dateNominale===candidates[1]!.dateNominale;
  return {nominale:nominale?.dateNominale??null,effective:ambigu?undefined:candidates[0],ambigu};
}
function premiereSansArret(regle:RegleRecurrente,fin:DateCivile){
  // La cadence qui cesse est celle en vigueur à la date d'arrêt, non une
  // modification déclarée pour une date ultérieure ni un montant exceptionnel.
  const version=regle.versions.filter(v=>v.dateEffet<=fin).at(-1);
  if(version===undefined)return null;
  const {derniereEcheance:_,...reste}=regle;
  const hypothetique={...reste,versions:[version]};
  const f=version.frequence;
  const cadence:Cadence=f.type==='personnalisee'?{type:f.type,chaque:f.chaque,unite:f.unite}:{type:f.type};
  let a=numeroDeJour(ajouterJours(fin,1)),largeur=366;
  const limite=numeroDeJour('9999-12-31');
  if(f.type==='irreguliere'&&!f.dates.some(d=>d.date>fin))return null;
  while(a<limite){
    const b=Math.min(limite,a+largeur);
    const e=genererEcheances(hypothetique,dateDepuisNumero(a),dateDepuisNumero(b))[0];
    if(e!==undefined)return {date:e.dateNominale,jourApproximatif:e.jourApproximatif,montant:e.montantPrevu,precision:e.precision,cadence};
    a=b;largeur*=2;
  }
  return null;
}
export function calculerFinsCredits(faits:FaitsMoteur,budgets:FaitsBudgets,options:OptionsCalcul & {aujourdhui:DateCivile}):FinsCredits{
  const dateCalcul=options.aujourdhui;
  lireDate(dateCalcul,'Date de lecture des fins de crédit');
  const bilan=calculerBilansAvecBudgets(faits,budgets,options);
  const finLecture=max(ajouterMois(dateCalcul,12),ajouterJours(options.jusquau,1));
  const {lecture,paiements}=lireCoutsCalendairesAvecPaiements(faits,budgets,dateCalcul,finLecture);
  const statuts=verifierFaits(faits).statuts;
  const couts=new Map<string,LigneCoutAnnuel>();
  for(const c of [...lecture.lignes,...lecture.echeancesPasseesNonConfirmees])couts.set(c.cle,c);
  const doute=new Set([...bilan.rapprochements,...bilan.rapprochementsDepenses,...bilan.rapprochementsDeplacements].flatMap(r=>r.candidats.map(c=>c.cle)));
  const credits:FinCredit[]=[];
  for(const regle of faits.regles.filter(r=>r.nature==='credit'&&!r.informative).sort((a,b)=>cmp(a.id,b.id))){
    const fin=regle.derniereEcheance??null,id=regle.id;
    const r:FinCredit={creditId:id,libelle:regle.libelle,personne:regle.personne??null,dateFinDeclaree:fin,etatFin:'inconnue',
      dateDerniereNominale:null,derniereEcheance:null,premiereEvitee:null,montantLibereParEcheance:null,
      provisionAExaminer:(budgets.liensProvisions??[]).some(l=>l.mode==='provisionnee'&&appartient(l.echeanceCle,id)),
      anciennesEcheancesNonConfirmees:[],paiementsApresFin:[],motifs:[],information:'aucune',cleInformation:null};
    credits.push(r);
    if(fin===null)continue;
    const {nominale,effective:e,ambigu}=dernieres(regle,fin,statuts);
    r.dateDerniereNominale=nominale;
    if(nominale===null)r.motifs.push('aucune-echeance');
    else if(nominale!==fin)r.motifs.push('fin-non-alignee');
    if(ambigu)r.motifs.push('dernieres-dates-identiques');
    const prochaine=premiereSansArret(regle,fin);
    if(prochaine!==null){
      const p=bilan.periodes.find(p=>p.periode.debut<=prochaine.date&&prochaine.date<p.periode.fin&&
        (!prochaine.jourApproximatif||p.periode.debut<=premierDuMois(prochaine.date)&&ajouterMois(premierDuMois(prochaine.date),1)<=p.periode.fin))?.periode;
      const periode=p===undefined?null:{debut:p.debut,fin:p.fin,type:p.type,previsionnelle:p.previsionnelle,finPrevue:p.finPrevue};
      r.premiereEvitee={...prochaine,periode};
    }
    if(e?.jourApproximatif||prochaine?.jourApproximatif)r.motifs.push('jour-approximatif');
    if(e!==undefined&&prochaine!==null&&e.dateNominale>=prochaine.date)r.motifs.push('dates-contradictoires');
    r.etatFin=r.motifs.length>0?'a-verifier':dateCalcul>max(fin,e?.dateNominale??fin)?'date-passee':'a-venir';
    if(e!==undefined){
      const cle=e.cle,date=e.dateNominale,s=statuts.get(cle),c=couts.get(cle);
      const lc=bilan.periodes.find(p=>p.lignes.some(l=>l.id===cle&&l.origine==='echeance'));
      const k18=bilan.chargesSansCategorie.some(x=>x.regleId===id&&x.periodes.some(d=>d===lc?.periode.debut||
        bilan.periodes.some(p=>p.periode.debut===d&&d<=date&&date<p.periode.fin)));
      const preuve=paiements.get(cle)??[];
      const confirme=somme(preuve.filter(p=>p.realise).map(p=>p.montant));
      const nonRealise=somme(preuve.filter(p=>!p.realise).map(p=>p.montant));
      const nonVerse=s?.nonVerse===true&&preuve.length===0;
      const complete=s?.complete===true&&confirme>0;
      const montantConfirme=c!==undefined?c.payeConfirme:confirme;
      let restant=c!==undefined?c.restant:nonVerse?0:complete?nonRealise:e.montantPrevu===null?null:Math.max(0,e.montantPrevu-confirme,nonRealise);
      let paiement:PaiementFinal;
      if(date<faits.debutSuivi||(e.dateInitiale??date)<faits.debutSuivi) paiement={etat:'hors-suivi',montantConfirme:null,montantRestant:null,datesSaisies:null};
      else if(date>=finLecture) paiement={etat:'hors-horizon',montantConfirme:null,montantRestant:null,datesSaisies:null};
      else{
        const incertain=doute.has(cle)||k18||c?.motif==='paiement-a-verifier'||c?.motif==='date-incertaine'||montantConfirme===null||
          lecture.manques.some(m=>m.cle===cle&&m.motif==='paiement-a-verifier')||e.jourApproximatif;
        if(incertain)restant=null;
        const estime=c?.estime??(e.precision==='approximatif'&&!complete&&!nonVerse);
        const etat:EtatPaiement=incertain?'a-verifier':restant===null?'inconnu':nonVerse?'non-verse':
          restant===0&&!estime&&confirme>0?'confirme':restant===0&&!estime?'zero-connu':confirme>0?'partiel':'non-confirme';
        paiement={etat,montantConfirme,montantRestant:restant,datesSaisies:montantConfirme===null?null:preuve.map(p=>p.date).sort(cmp)};
      }
      r.derniereEcheance={cle,date,dateNominaleInitiale:e.dateInitiale,jourApproximatif:e.jourApproximatif,montantPrevu:e.montantPrevu,
        precision:e.precision,periodeComptable:lc?.periode.debut??null,paiement};
    }
    r.anciennesEcheancesNonConfirmees=lecture.echeancesPasseesNonConfirmees.filter(c=>appartient(c.cle,id)&&c.cle!==e?.cle)
      .map(c=>({cle:c.cle,date:c.date,montantRestant:c.restant}));
    // Paiements normalisés à une clé sans occurrence : ne pas les effacer,
    // ni les confondre avec un règlement tardif de la dernière vraie échéance.
    for(const [cle,ps] of paiements){
      const l=lireCleEcheance(cle);
      if(l?.regleId!==id||!estDateValide(l.dateNominale)||!ps.some(p=>p.date>fin))continue;
      if(l.dateNominale<=fin&&genererEcheances(regle,l.dateNominale,ajouterJours(l.dateNominale,1)).some(e=>e.cle===cle))continue;
      for(const p of ps)if(p.date>fin)r.paiementsApresFin.push({cle,...p});
    }
    r.paiementsApresFin.sort((a,b)=>cmp(a.date,b.date)||cmp(a.cle,b.cle)||a.montant-b.montant);
    const paiement=r.derniereEcheance?.paiement.etat;
    const sansReserve=!r.provisionAExaminer&&r.anciennesEcheancesNonConfirmees.length===0&&r.paiementsApresFin.length===0;
    const preuveSuffisante=r.etatFin==='a-venir'&&paiement!=='a-verifier'&&paiement!=='hors-suivi'||r.etatFin==='date-passee'&&paiement==='confirme';
    if(sansReserve&&preuveSuffisante&&prochaine!==null&&prochaine.cadence.type!=='irreguliere'&&prochaine.precision==='exact')
      r.montantLibereParEcheance=prochaine.montant;
    r.information=r.etatFin==='a-venir'?'rappel-possible':r.etatFin==='date-passee'&&r.montantLibereParEcheance!==null?
      'fin-calendaire-info-possible':'fin-calendaire-a-verifier';
    r.cleInformation=JSON.stringify(['fin-credit',id,fin]);
  }
  return {dateCalcul,credits};
}
