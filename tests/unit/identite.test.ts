import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCROCHE_ALTERNATIVE, NOM_APPLICATION, SLOGAN } from '../../src/config/identite';

// Cahier des charges §14 : le nom et le slogan doivent être modifiables depuis UNE configuration centrale.
// Ce test refuse tout nom ou slogan écrit en dur ailleurs que dans src/config/identite.ts.

const racine = new URL('../../', import.meta.url).pathname;

function fichiers(dossier: string, extensions: RegExp): string[] {
  const resultat: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) {
      resultat.push(...fichiers(chemin, extensions));
    } else if (extensions.test(nom)) {
      resultat.push(chemin);
    }
  }
  return resultat;
}

/** Retire les commentaires : seuls les textes réellement affichés ou publiés nous intéressent. */
function sansCommentaires(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
}

const A_CONTROLER = [
  ...fichiers(join(racine, 'src'), /\.(ts|tsx)$/),
  join(racine, 'index.html'),
  join(racine, 'vite.config.ts'),
].filter((f) => !f.endsWith(join('src', 'config', 'identite.ts')));

describe('identité de l\'application (nom et slogan)', () => {
  it('le nom et le slogan officiels sont ceux du cahier des charges', () => {
    expect(NOM_APPLICATION).toBe('KOMBIEN');
    expect(SLOGAN).toBe('Ton argent. Enfin clair.');
    expect(ACCROCHE_ALTERNATIVE).toBe('Moins de calculs. Plus de vie.');
  });

  it('aucun fichier ne contient le nom écrit en dur (hors commentaires)', () => {
    // « KOMBIEN_BASE » (variable technique de construction) n'est pas le nom affiché : elle est tolérée.
    const nom = new RegExp(`${NOM_APPLICATION}(?!_)`);
    const fautifs = A_CONTROLER.filter((f) => nom.test(sansCommentaires(readFileSync(f, 'utf-8'))));
    expect(fautifs, 'utiliser NOM_APPLICATION (src/config/identite.ts)').toEqual([]);
  });

  it('aucun fichier ne contient le slogan ni l\'autre accroche écrits en dur', () => {
    for (const texte of [SLOGAN, ACCROCHE_ALTERNATIVE]) {
      const fautifs = A_CONTROLER.filter((f) => readFileSync(f, 'utf-8').includes(texte));
      expect(fautifs, texte).toEqual([]);
    }
  });

  it('index.html utilise les repères remplacés à la construction', () => {
    const html = readFileSync(join(racine, 'index.html'), 'utf-8');
    for (const repere of ['%NOM_COMPLET%', '%NOM_APPLICATION%', '%DESCRIPTION%', '%COULEUR_FOND_CLAIR%', '%COULEUR_FOND_SOMBRE%']) {
      expect(html, repere).toContain(repere);
    }
  });
});
