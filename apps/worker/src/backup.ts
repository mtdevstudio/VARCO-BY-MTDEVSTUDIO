import { backupDatabase, dataDir, resolveFromRoot } from '@varco/db';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Config } from './config';
import { log } from './log';

const run = promisify(execFile);

export function backupDir(cfg: Config): string {
  if (!cfg.backupDir) return join(dataDir(), 'backups');
  return resolveFromRoot(cfg.backupDir);
}

/**
 * Backup completo: copia consistente di varco.db + archivio tar.gz degli screenshot,
 * in una cartella datata. Mantiene gli ultimi `cfg.backupKeep` backup.
 */
export async function runBackup(cfg: Config): Promise<string> {
  const root = backupDir(cfg);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dest = join(root, `varco-${stamp}`);
  await mkdir(dest, { recursive: true });

  await backupDatabase(join(dest, 'varco.db'));
  if (existsSync(join(dataDir(), 'screenshots'))) {
    await run('tar', ['-czf', join(dest, 'screenshots.tar.gz'), '-C', dataDir(), 'screenshots']);
  }
  const size = (await stat(join(dest, 'varco.db'))).size;
  log.info(`Backup creato: ${dest} (database ${(size / 1024).toFixed(0)} KB)`);

  const all = (await readdir(root)).filter((d) => d.startsWith('varco-')).sort().reverse();
  for (const old of all.slice(cfg.backupKeep)) {
    await rm(join(root, old), { recursive: true, force: true });
    log.info(`Backup vecchio eliminato: ${old}`);
  }
  return dest;
}
