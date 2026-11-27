#!/usr/bin/env node
/**
 * Avvio della dashboard con controllo di sicurezza:
 *  - senza VARCO_ADMIN_PASSWORD la dashboard può ascoltare SOLO su 127.0.0.1 / localhost / ::1;
 *  - con la password può ascoltare anche su 0.0.0.0 (es. dietro Caddy sulla VPS).
 *
 * Uso: node scripts/serve.mjs [dev|start]
 *   VARCO_HOST (default 127.0.0.1), VARCO_PORT (default 3000)
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, '..');
const root = resolve(appDir, '../..');

// Variabili dal .env della radice del progetto (se presente e non già impostate).
for (const f of [join(root, '.env'), join(appDir, '.env')]) {
  if (existsSync(f)) process.loadEnvFile(f);
}

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const host = (process.env.VARCO_HOST || '127.0.0.1').trim();
const port = String(process.env.VARCO_PORT || '3000');
const hasPassword = Boolean(process.env.VARCO_ADMIN_PASSWORD?.trim());

if (!hasPassword && !LOOPBACK.has(host.toLowerCase())) {
  console.error(
    `\n[varco] Rifiuto di avviare la dashboard su ${host}: senza VARCO_ADMIN_PASSWORD è consentito solo 127.0.0.1.\n` +
      `        Genera una password con "pnpm varco hash-password" e impostala nel .env, oppure usa VARCO_HOST=127.0.0.1.\n`,
  );
  process.exit(1);
}
if (hasPassword && !/^scrypt:\d+:\d+:\d+:[\w-]+:[\w-]+$/.test(process.env.VARCO_ADMIN_PASSWORD.trim())) {
  console.error('\n[varco] VARCO_ADMIN_PASSWORD deve contenere l’hash generato da "pnpm varco hash-password", non la password in chiaro.\n');
  process.exit(1);
}

// La cartella dati è relativa alla radice del progetto, non alla cartella della dashboard.
process.env.VARCO_ROOT ||= root;
console.log(`[varco] Dashboard su http://${host.includes(':') && !host.startsWith('[') ? `[${host}]` : host}:${port} — accesso ${hasPassword ? 'protetto da password' : 'senza password (solo locale)'}`);

const mode = process.argv[2] === 'dev' ? 'dev' : 'start';
const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next', { paths: [appDir] });
const child = spawn(process.execPath, [nextBin, mode, '-H', host, '-p', port], { cwd: appDir, stdio: 'inherit', env: process.env });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code, signal) => process.exit(signal ? 0 : (code ?? 0)));
