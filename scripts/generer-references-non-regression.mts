// Génère `tests/unit/moteur/non-regression-references.json` : les empreintes de référence de l'optimisation par indexation.
// Usage : node scripts/generer-references-non-regression.mts --moteur <chemin>/src/engine/index.ts --sortie <fichier.json> [--mondes 1200] [--nom "texte"]
// IMPORTANT : le moteur donné doit être celui D'AVANT l'optimisation (merge 6585fb0, extrait avec `git archive 6585fb0 src/engine`), jamais le moteur
// courant : les références disent « voici exactement ce que rendait le moteur avant », elles ne se recalculent jamais avec le moteur modifié.
// Toutes les données sont inventées (graines fixes). Le script ne modifie aucun fichier du dépôt en dehors de sa sortie.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { empreinteMonde, empreintesSim, type Moteur, type NumeroSim } from '../tests/unit/moteur/aides-non-regression.ts';

const arg = (nom: string, defaut: string): string => {
  const i = process.argv.indexOf(`--${nom}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1]! : defaut;
};
const chemin = resolve(arg('moteur', ''));
const sortie = arg('sortie', '');
const mondes = Number(arg('mondes', '1200'));
if (sortie === '' || arg('moteur', '') === '') {
  throw new Error('Usage : --moteur <chemin>/src/engine/index.ts --sortie <fichier.json> [--mondes 1200] [--nom "texte"]');
}
const moteur = (await import(pathToFileURL(chemin).href)) as Moteur;

const sim: Record<string, Record<string, string>> = {};
for (const numero of [1, 2, 3, 4] as NumeroSim[]) {
  sim[String(numero)] = empreintesSim(numero, moteur, numero <= 3);
  console.log(`SIM-${numero} : ${Object.keys(sim[String(numero)]!).join(', ')}`);
}
const empreintes: Record<string, string> = {};
const refuses: number[] = [];
const couverture: Record<string, number> = {};
for (let graine = 1; graine <= mondes; graine += 1) {
  const m = empreinteMonde(graine, moteur);
  empreintes[String(graine)] = m.empreinte;
  if (m.refuse) refuses.push(graine);
  for (const c of m.couverture) couverture[c] = (couverture[c] ?? 0) + 1;
}
console.log(`${mondes} mondes : ${refuses.length} refusés par le moteur ; couverture ${JSON.stringify(couverture)}`);
writeFileSync(
  sortie,
  JSON.stringify({ moteurDeReference: arg('nom', 'moteur donné en paramètre'), sim, mondes: { nombre: mondes, empreintes, refuses, couverture } }, null, 1),
);
