/** Configurazione del worker letta dalle variabili d'ambiente. */

export const USER_AGENT = 'VarcoBot/0.1 (+https://mtdevstudio.it)';

/** Tag axe-core usati per l'audit (WCAG 2.0/2.1 livello A e AA + best practice). */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'];

/** Attesa dopo il caricamento, per animazioni e contenuti caricati in ritardo. */
export const SETTLE_DELAY_MS = 1500;

function int(name: string, def: number): number {
  const v = process.env[name];
  if (!v) return def;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}

export const config = {
  maxPages: int('VARCO_MAX_PAGES', 25),
  /** Pagine analizzate in parallelo per scansione (1 = più leggero per il server e per i siti dei clienti). */
  concurrency: Math.min(Math.max(int('VARCO_CONCURRENCY', 1), 1), 8),
  screenshotRetention: Math.max(int('VARCO_SCREENSHOT_RETENTION', 4), 1),
  pollIntervalMs: Math.max(int('VARCO_POLL_INTERVAL_MS', 10_000), 1000),
  cron: process.env.VARCO_CRON ?? '0 3 * * 1',
  cronTz: process.env.VARCO_CRON_TZ ?? 'Europe/Rome',
  cronEnabled: (process.env.VARCO_CRON_ENABLED ?? 'false') === 'true',
  backupDir: process.env.VARCO_BACKUP_DIR ?? '',
  backupKeep: Math.max(int('VARCO_BACKUP_KEEP', 14), 1),
  backupCron: process.env.VARCO_BACKUP_CRON ?? '30 2 * * *',
  backupEnabled: (process.env.VARCO_BACKUP_ENABLED ?? 'false') === 'true',
  navTimeoutMs: int('VARCO_NAV_TIMEOUT_MS', 30_000),
  /** Limiti per contenere spazio e tempi. */
  maxScreenshotsPerPage: int('VARCO_MAX_SCREENSHOTS_PER_PAGE', 25),
  maxScreenshotsPerRule: 3,
  maxNodesPerRule: 50,
  maxHtmlLength: 2000,
};

export type Config = typeof config;
