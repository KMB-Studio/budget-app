// Contrôle « aucune donnée personnelle dans le dépôt ».
// Usage : node scripts/check-no-personal-data.mjs     (ou : npm run garde-donnees)
// Sort avec un code d'erreur et explique le problème en français si quelque chose est trouvé.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyserChemin, analyserContenu, estFichierTexte } from './lib/garde-donnees.mjs';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const IGNORES = new Set(['node_modules', 'dist', '.git', 'coverage', 'playwright-report', 'test-results']);

function fichiersSuivis() {
  try {
    const sortie = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      cwd: racine,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return sortie.split('\0').filter(Boolean);
  } catch {
    // Pas de Git disponible : on parcourt les dossiers.
    const resultat = [];
    const parcourir = (dossier) => {
      for (const nom of readdirSync(dossier)) {
        if (IGNORES.has(nom)) continue;
        const chemin = join(dossier, nom);
        if (statSync(chemin).isDirectory()) parcourir(chemin);
        else resultat.push(relative(racine, chemin).split('\\').join('/'));
      }
    };
    parcourir(racine);
    return resultat;
  }
}

const problemes = [];
let controles = 0;
for (const chemin of fichiersSuivis()) {
  if (chemin.split('/').some((partie) => IGNORES.has(partie))) continue;
  controles += 1;
  for (const probleme of analyserChemin(chemin)) {
    problemes.push(`${chemin} : ${probleme}`);
  }
  if (estFichierTexte(chemin)) {
    let contenu;
    try {
      contenu = readFileSync(join(racine, chemin), 'utf-8');
    } catch {
      continue;
    }
    for (const probleme of analyserContenu(chemin, contenu)) {
      problemes.push(`${chemin} : ${probleme}`);
    }
  }
}

if (problemes.length > 0) {
  console.error('\nCONTRÔLE DES DONNÉES PERSONNELLES : PROBLÈME TROUVÉ\n');
  for (const probleme of problemes) console.error(` - ${probleme}`);
  console.error(
    '\nLe dépôt est public : aucune donnée financière personnelle, aucun secret, aucune photo de ticket ne doit y entrer.' +
      '\nRetirez ces éléments (et utilisez des données inventées), puis relancez le contrôle.\n',
  );
  process.exit(1);
}
console.log(`Contrôle des données personnelles : OK (${controles} fichiers vérifiés).`);
