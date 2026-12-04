import { describe, expect, it } from 'vitest';
import {
  MIGRATIONS_DONNEES,
  migrerDonnees,
  VERSION_SCHEMA_ACTUELLE,
  type MigrationDonnees,
} from '../../src/storage/migrations';
import { BaseKombien } from '../../src/storage/db';

describe('migrations de données', () => {
  it('existent pour chaque version après la première', () => {
    for (let version = 2; version <= VERSION_SCHEMA_ACTUELLE; version += 1) {
      expect(MIGRATIONS_DONNEES[version], `migration manquante vers la version ${version}`).toBeTypeOf('function');
    }
  });

  it('suivent la version de la base locale (Dexie)', () => {
    const base = new BaseKombien('kombien-test-version');
    // Dexie multiplie la version par 10 en interne : on lit la version déclarée.
    expect(base.verno).toBe(VERSION_SCHEMA_ACTUELLE);
    base.close();
  });

  it('ne changent rien quand les données sont déjà à jour', () => {
    const tables = { parametres: [{ cle: 'a', valeur: 1 }] };
    expect(migrerDonnees(tables, VERSION_SCHEMA_ACTUELLE)).toEqual(tables);
  });

  it('appliquent les migrations dans l\'ordre, sans rien perdre', () => {
    const m2: MigrationDonnees = (t) => ({ ...t, parametres: (t['parametres'] ?? []).map((l) => ({ ...(l as object), v2: true })) });
    const m3: MigrationDonnees = (t) => ({ ...t, parametres: (t['parametres'] ?? []).map((l) => ({ ...(l as object), v3: true })) });
    const resultat = migrerDonnees({ parametres: [{ cle: 'a', valeur: 1 }] }, 1, 3, { 2: m2, 3: m3 });
    expect(resultat['parametres']).toEqual([{ cle: 'a', valeur: 1, v2: true, v3: true }]);
  });

  it('refusent les données d\'une version plus récente', () => {
    expect(() => migrerDonnees({}, VERSION_SCHEMA_ACTUELLE + 1)).toThrow();
  });

  it('signalent une migration manquante au lieu de continuer', () => {
    expect(() => migrerDonnees({}, 1, 2, {})).toThrow();
  });

  it('refusent une version invalide', () => {
    expect(() => migrerDonnees({}, 0)).toThrow();
    expect(() => migrerDonnees({}, 1.5)).toThrow();
  });
});
