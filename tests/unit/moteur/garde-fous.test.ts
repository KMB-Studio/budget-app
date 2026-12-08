import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Garde-fous du moteur financier (étape 2, temps 2A) :
//  - le moteur est PUR : aucun écran, stockage, réseau, horloge ni hasard ;
//  - il ne reçoit ni ne mentionne jamais l'âge, le profil ou l'accompagnement (règle R22) ;
//  - il n'est PAS encore branché sur l'application : aucune sauvegarde, aucune table, aucun écran n'en dépend (étape 3).

const racine = new URL('../../../', import.meta.url).pathname;
const dossierMoteur = join(racine, 'src', 'engine');

function fichiers(dossier: string, extension: RegExp): string[] {
  const resultat: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) {
      resultat.push(...fichiers(chemin, extension));
    } else if (extension.test(nom)) {
      resultat.push(chemin);
    }
  }
  return resultat;
}

const sourcesMoteur = fichiers(dossierMoteur, /\.ts$/).map((chemin) => ({ chemin, texte: readFileSync(chemin, 'utf-8') }));

describe('moteur — garde-fous', () => {
  it('le dossier du moteur existe et contient du code', () => {
    expect(sourcesMoteur.length).toBeGreaterThanOrEqual(6);
  });

  it('le moteur est pur : ni horloge, ni hasard, ni stockage, ni réseau, ni écran', () => {
    const interdits = [
      /\bDate\.now\b/,
      /\bnew Date\b/,
      /\bDate\.UTC\b/,
      /\bMath\.random\b/,
      /\bperformance\.now\b/,
      /\bcrypto\b/,
      /\blocalStorage\b/,
      /\bsessionStorage\b/,
      /\bindexedDB\b/,
      /\bfetch\s*\(/,
      /\bXMLHttpRequest\b/,
      /\bwindow\b/,
      /\bdocument\b/,
      /\bnavigator\b/,
      /\bsetTimeout\b/,
      /\bsetInterval\b/,
      /\bprocess\.env\b/,
    ];
    for (const { chemin, texte } of sourcesMoteur) {
      for (const motif of interdits) {
        expect(motif.test(sansCommentaires(texte)), `${chemin} : ${String(motif)}`).toBe(false);
      }
    }
  });

  it('le moteur n\'importe que ses propres fichiers (aucun module de l\'application, aucune dépendance)', () => {
    for (const { chemin, texte } of sourcesMoteur) {
      const imports = [...texte.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
      for (const source of imports) {
        expect(source.startsWith('./'), `${chemin} importe « ${source} »`).toBe(true);
      }
    }
  });

  it('le moteur ne mentionne jamais l\'âge, le profil, la situation personnelle ni l\'accompagnement (R22)', () => {
    const interdits = [/\bâge\b/i, /\bage\b/i, /\bprofil/i, /\baccompagnement\b/i, /\bquestionnaire\b/i, /\badolescen/i, /\bétudiant/i, /\bretrait/i, /\bsituation (personnelle|professionnelle)\b/i, /\bobjectif/i];
    for (const { chemin, texte } of sourcesMoteur) {
      for (const motif of interdits) {
        expect(motif.test(texte), `${chemin} : ${String(motif)}`).toBe(false);
      }
    }
  });

  it('aucun fichier de l\'application ne dépend encore du moteur : aucune sauvegarde, table ou écran n\'est modifié (temps 2A)', () => {
    const dehors = fichiers(join(racine, 'src'), /\.(ts|tsx)$/).filter((chemin) => !chemin.startsWith(dossierMoteur));
    for (const chemin of dehors) {
      expect(/from\s+['"][^'"]*\/engine[/'"]/.test(readFileSync(chemin, 'utf-8')), chemin).toBe(false);
    }
  });

  it('aucun montant à virgule n\'est calculé : toutes les opérations d\'argent restent en centimes entiers', () => {
    for (const { chemin, texte } of sourcesMoteur) {
      const code = sansCommentaires(texte);
      expect(/toFixed|parseFloat|Number\.parseFloat/.test(code), chemin).toBe(false);
      // Une division n'est permise que pour des dates et des durées (jamais sur un montant).
      if (!chemin.endsWith('dates.ts') && !chemin.endsWith('echeances.ts')) {
        expect(/\/\s*100\b/.test(code), chemin).toBe(false);
      }
    }
  });
});

function sansCommentaires(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
    .replace(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|"(?:[^"\\\n]|\\.)*"/g, "''");
}
