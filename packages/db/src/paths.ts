import { existsSync, mkdirSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';

/**
 * Radice del monorepo: VARCO_ROOT, altrimenti la prima cartella che contiene
 * pnpm-workspace.yaml risalendo dalla cartella corrente. Non usiamo import.meta.url
 * perché i bundler (Next.js) lo riscrivono.
 */
function findRepoRoot(): string {
  if (process.env.VARCO_ROOT) return resolve(process.env.VARCO_ROOT);
  let dir = process.cwd();
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
}

export const REPO_ROOT = findRepoRoot();

export const migrationsDir = () => join(REPO_ROOT, 'packages', 'db', 'drizzle');

/**
 * Cartella dati di Varco: database SQLite e screenshot.
 * VARCO_DATA_DIR (assoluta, o relativa alla radice del progetto); default: <repo>/data.
 */
/** Percorso assoluto: se relativo, è inteso rispetto alla radice del progetto. */
export function resolveFromRoot(p: string): string {
  return isAbsolute(p) ? p : resolve(REPO_ROOT, p);
}

export function dataDir(): string {
  const env = process.env.VARCO_DATA_DIR;
  const dir = env ? resolveFromRoot(env) : join(REPO_ROOT, 'data');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export const dbFile = () => join(dataDir(), 'varco.db');

export function screenshotsDir(): string {
  const dir = join(dataDir(), 'screenshots');
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Percorso assoluto di uno screenshot dato il percorso relativo salvato nel DB, con protezione da path traversal. */
export function screenshotAbsPath(rel: string): string | null {
  const base = screenshotsDir();
  const abs = resolve(base, rel);
  return abs.startsWith(base + '/') || abs.startsWith(base + '\\') ? abs : null;
}
