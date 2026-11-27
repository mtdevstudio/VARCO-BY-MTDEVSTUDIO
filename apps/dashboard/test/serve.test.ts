import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const serve = fileURLToPath(new URL('../scripts/serve.mjs', import.meta.url));
const run = (env: Record<string, string>) =>
  spawnSync(process.execPath, [serve, 'start'], {
    env: { ...process.env, VARCO_ADMIN_PASSWORD: '', VARCO_ROOT: '/nonexistent', ...env },
    encoding: 'utf8',
    timeout: 10_000,
  });

describe('avvio della dashboard', () => {
  it('rifiuta 0.0.0.0 senza password', () => {
    const r = run({ VARCO_HOST: '0.0.0.0' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Rifiuto di avviare la dashboard su 0.0.0.0');
  });
  it('rifiuta una password in chiaro', () => {
    const r = run({ VARCO_HOST: '0.0.0.0', VARCO_ADMIN_PASSWORD: 'password-in-chiaro' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('hash');
  });
});
