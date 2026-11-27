#!/usr/bin/env node
/**
 * pnpm start → avvia worker e dashboard insieme (build della dashboard se manca).
 * Ctrl+C ferma entrambi; se uno dei due termina, si ferma anche l'altro.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

if (!existsSync(join(root, 'apps/dashboard/.next/BUILD_ID'))) {
  console.log('[varco] Prima build della dashboard…');
  const r = spawnSync(pnpm, ['--filter', '@varco/dashboard', 'build'], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// Processi node lanciati direttamente (non tramite pnpm) così i segnali arrivano davvero a loro.
const envFile = existsSync(join(root, '.env')) ? [`--env-file=${join(root, '.env')}`] : [];
const procs = [
  ['worker', [...envFile, '--import', 'tsx', 'src/cli.ts', 'run'], join(root, 'apps/worker')],
  ['dashboard', ['scripts/serve.mjs', 'start'], join(root, 'apps/dashboard')],
].map(([name, args, cwd]) => {
  const p = spawn(process.execPath, args, { cwd, stdio: 'inherit' });
  p.on('exit', (code) => {
    console.log(`[varco] ${name} terminato (${code ?? 'segnale'})`);
    shutdown(code ?? 0);
  });
  return p;
});

let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  for (const p of procs) if (p.exitCode === null) p.kill('SIGTERM');
  setTimeout(() => process.exit(code), 15_000).unref();
  Promise.all(procs.map((p) => (p.exitCode !== null ? null : new Promise((r) => p.on('exit', r))))).then(() => process.exit(code));
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
