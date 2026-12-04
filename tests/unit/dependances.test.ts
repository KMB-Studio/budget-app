import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAQUETS_EMBARQUES, genererLicences } from '../../scripts/generate-licences.mjs';
import licencesEnregistrees from '../../src/generated/licences.json';

const racine = new URL('../../', import.meta.url).pathname;

function fichiersSource(dossier: string): string[] {
  const resultat: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) {
      resultat.push(...fichiersSource(chemin));
    } else if (/\.(ts|tsx)$/.test(nom)) {
      resultat.push(chemin);
    }
  }
  return resultat;
}

/** Paquet npm d'un chemin d'import (« workbox-core/foo » → « workbox-core »). */
function nomPaquet(specifieur: string): string {
  const parties = specifieur.split('/');
  return specifieur.startsWith('@') ? parties.slice(0, 2).join('/') : (parties[0] ?? specifieur);
}

describe('composants libres et licences', () => {
  it('chaque paquet utilisé par le code de l\'application figure dans la liste des licences', () => {
    const utilises = new Set<string>();
    for (const fichier of fichiersSource(join(racine, 'src'))) {
      const code = readFileSync(fichier, 'utf-8');
      for (const trouve of code.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
        const specifieur = trouve[1] ?? '';
        if (!specifieur.startsWith('.') && !specifieur.startsWith('/') && !specifieur.startsWith('node:')) {
          utilises.add(nomPaquet(specifieur));
        }
      }
    }
    const manquants = [...utilises].filter((nom) => !PAQUETS_EMBARQUES.includes(nom));
    expect(manquants, 'ajouter ces paquets dans PAQUETS_EMBARQUES (scripts/generate-licences.mjs)').toEqual([]);
  });

  it('les dépendances d\'exécution déclarées sont toutes dans la liste des licences', () => {
    const paquet = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf-8')) as { dependencies?: Record<string, string> };
    for (const nom of Object.keys(paquet.dependencies ?? {})) {
      expect(PAQUETS_EMBARQUES, nom).toContain(nom);
    }
  });

  it('la page Licences est à jour (relancer « npm run licences » sinon)', () => {
    expect(licencesEnregistrees).toEqual(genererLicences());
  });

  it('chaque composant a une licence connue et son texte', () => {
    for (const paquet of licencesEnregistrees.paquets) {
      expect(paquet.licence, paquet.nom).toMatch(/^(MIT|Apache-2\.0|BSD-[23]-Clause|ISC)$/);
      expect(paquet.texte.length, `texte de licence manquant pour ${paquet.nom}`).toBeGreaterThan(200);
    }
  });
});
