import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { fileURLToPath } from 'node:url';
import { dbFile } from './paths';
import * as schema from './schema';

export type Db = BetterSQLite3Database<typeof schema>;

const MIGRATIONS = fileURLToPath(new URL('../drizzle', import.meta.url));

let instance: { db: Db; sqlite: Database.Database } | null = null;

/**
 * Apre (una sola volta per processo) il database e applica le migrazioni mancanti.
 * WAL permette a dashboard e worker di leggere/scrivere lo stesso file in parallelo.
 */
export function openDb(file = dbFile()): Db {
  if (instance) return instance.db;
  const sqlite = new Database(file);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.pragma('synchronous = NORMAL');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS });
  instance = { db, sqlite };
  return db;
}

export function closeDb(): void {
  instance?.sqlite.close();
  instance = null;
}

/** Copia consistente del database (API di backup online di SQLite, sicura anche durante le scritture). */
export async function backupDatabase(dest: string): Promise<void> {
  openDb();
  await instance!.sqlite.backup(dest);
}
