import { defineConfig } from '@playwright/test';
import { randomBytes, scryptSync } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const E2E_PASSWORD = 'password-di-test-123';
const salt = randomBytes(16);
const hash = ['scrypt', 16384, 8, 1, salt.toString('base64url'), scryptSync(E2E_PASSWORD, salt, 32, { N: 16384, r: 8, p: 1 }).toString('base64url')].join(':');
const dataDir = fileURLToPath(new URL('./e2e/.data', import.meta.url));
const PORT = 3200;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: 'it-IT', trace: 'off' },
  webServer: {
    // Dati di prova (nessuna rete) + dashboard con autenticazione attiva.
    command: 'node --import tsx e2e/seed.ts && node scripts/serve.mjs start',
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VARCO_DATA_DIR: dataDir,
      VARCO_PORT: String(PORT),
      VARCO_HOST: '127.0.0.1',
      VARCO_ADMIN_PASSWORD: hash,
      VARCO_SESSION_SECRET: 'segreto-e2e',
      NO_PROXY: '127.0.0.1,localhost',
    },
  },
});
