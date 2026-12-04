// Fournit une fausse base IndexedDB (en mémoire) aux tests exécutés sous Node,
// et repart d'un navigateur vide avant chaque test.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach } from 'vitest';
import { fermerToutesLesBases } from '../../src/storage/spaces';

beforeEach(() => {
  // Dexie garde une référence vers « indexedDB » : on la remplace pour isoler les tests.
  Dexie.dependencies.indexedDB = new IDBFactory();
});

afterEach(() => {
  fermerToutesLesBases();
});
