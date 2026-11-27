import 'server-only';
import { openDb, type Db } from '@varco/db';

/** Database condiviso con il worker (stesso file SQLite in WAL). Migrazioni applicate all'apertura. */
export function db(): Db {
  return openDb();
}
