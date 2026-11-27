import { claimNextScan, enqueueScan, failStuckScans, sites, type Db } from '@varco/db';
import { eq } from 'drizzle-orm';
import cron from 'node-cron';
import type { Config } from './config';
import { runBackup } from './backup';
import { log } from './log';
import { executeScan } from './persist';


/** Mette in coda una scansione programmata per ogni sito attivo (saltando quelli con una scansione già attiva). */
export function enqueueAllActiveSites(db: Db): number {
  const attivi = db.select({ id: sites.id }).from(sites).where(eq(sites.attivo, true)).all();
  const n = attivi.filter((s) => enqueueScan(db, s.id, 'programmata')).length;
  log.info(`Scansione programmata: ${n}/${attivi.length} siti messi in coda`);
  return n;
}

/**
 * Processo a lunga durata: polling della coda (tabella scans, stato "in_coda")
 * + scansione programmata opzionale. Le scansioni sono eseguite una alla volta.
 */
export async function runWorker(db: Db, cfg: Config): Promise<void> {
  let stopping = false;
  let wake: (() => void) | null = null;
  let timer: NodeJS.Timeout | undefined;
  const stop = () => {
    if (!stopping) log.info('Arresto richiesto: termino dopo la scansione in corso');
    stopping = true;
    clearTimeout(timer);
    wake?.();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  // Un solo worker per database: se all'avvio ci sono scansioni "in_corso", il processo precedente è morto.
  const sbloccate = failStuckScans(db);
  if (sbloccate) log.warn(`${sbloccate} scansioni rimaste "in_corso" segnate come errore`);

  if (cfg.cronEnabled) {
    if (!cron.validate(cfg.cron)) throw new Error(`VARCO_CRON non valida: "${cfg.cron}"`);
    cron.schedule(cfg.cron, () => enqueueAllActiveSites(db), { timezone: cfg.cronTz, name: 'varco-programmata' });
    log.info(`Scansione programmata attiva: "${cfg.cron}" (${cfg.cronTz})`);
  } else {
    log.info('Scansione programmata disattivata (VARCO_CRON_ENABLED=false)');
  }

  if (cfg.backupEnabled) {
    if (!cron.validate(cfg.backupCron)) throw new Error(`VARCO_BACKUP_CRON non valida: "${cfg.backupCron}"`);
    cron.schedule(cfg.backupCron, () => void runBackup(cfg).catch((e) => log.error(`Backup: ${(e as Error).message}`)), {
      timezone: cfg.cronTz,
      name: 'varco-backup',
    });
    log.info(`Backup giornaliero attivo: "${cfg.backupCron}" (${cfg.cronTz})`);
  }

  log.info(`Worker avviato: controllo la coda ogni ${cfg.pollIntervalMs / 1000}s`);
  while (!stopping) {
    try {
      const scan = claimNextScan(db);
      if (scan) {
        await executeScan(db, cfg, scan.id, scan.site_id).catch(() => {
          // già registrata come errore in executeScan
        });
        continue;
      }
    } catch (e) {
      log.error((e as Error).message);
    }
    await new Promise<void>((r) => {
      wake = r;
      timer = setTimeout(r, cfg.pollIntervalMs);
    });
    wake = null;
  }
  for (const t of cron.getTasks().values()) await t.stop();
  log.info('Worker arrestato');
}

