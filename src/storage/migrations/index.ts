// Migrations de la structure des données.
//
// Comment faire évoluer la structure (étapes suivantes) :
//  1. Dans db.ts, ajouter une entrée à VERSIONS_STRUCTURE : { version: N, stores: {...}, upgrade: ... }.
//     Cela met à jour les données déjà présentes sur l'appareil, en une seule opération « tout ou rien ».
//     Au démarrage, l'application fait d'abord une copie de sécurité temporaire (voir migration-donnees.ts).
//  2. Ici, augmenter VERSION_SCHEMA_ACTUELLE et ajouter MIGRATIONS_DONNEES[N] : cela met à
//     jour les données lues dans une ancienne sauvegarde avant leur restauration.
//  3. Ajouter un test qui prouve que rien n'est perdu (voir tests/unit/migrations.test.ts et
//     tests/unit/compatibilite-sauvegardes.test.ts : la sauvegarde de la version 0.1.0 doit rester restaurable).
// Un test automatique vérifie que les deux côtés restent d'accord.

/** Contenu d'un espace : nom de table → lignes. */
export type TablesDonnees = Record<string, unknown[]>;

/** Transforme les données de la version N-1 vers la version N. */
export type MigrationDonnees = (tables: TablesDonnees) => TablesDonnees;

/** Version actuelle de la structure des données. */
export const VERSION_SCHEMA_ACTUELLE = 1;

/** Clé N : passage de la version N-1 à la version N (à partir de 2). */
export const MIGRATIONS_DONNEES: Record<number, MigrationDonnees> = {};

/**
 * Met à jour des données issues d'une ancienne version.
 * Refuse les données venant d'une version plus récente que celle de l'application.
 */
export function migrerDonnees(
  tables: TablesDonnees,
  deVersion: number,
  versVersion: number = VERSION_SCHEMA_ACTUELLE,
  migrations: Record<number, MigrationDonnees> = MIGRATIONS_DONNEES,
): TablesDonnees {
  if (!Number.isInteger(deVersion) || deVersion < 1) {
    throw new Error(`Version de données invalide : ${String(deVersion)}.`);
  }
  if (deVersion > versVersion) {
    throw new Error('Ces données viennent d\'une version plus récente de l\'application.');
  }
  let courant = tables;
  for (let version = deVersion + 1; version <= versVersion; version += 1) {
    const migration = migrations[version];
    if (!migration) {
      throw new Error(`Migration manquante vers la version ${version} des données.`);
    }
    courant = migration(courant);
  }
  return courant;
}
