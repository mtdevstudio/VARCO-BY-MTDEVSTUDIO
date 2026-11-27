import { markScreenshotsDeleted, scansBeyondRetention, screenshotsDir, type Db } from '@varco/db';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from './config';
import { log } from './log';

/**
 * Elimina dal disco gli screenshot delle scansioni più vecchie, mantenendo quelli delle
 * ultime `cfg.screenshotRetention` scansioni completate del sito.
 * Violazioni, issue e punteggi restano nel database: si rimuovono solo le immagini.
 */
export async function applyScreenshotRetention(db: Db, siteId: string, cfg: Config): Promise<number> {
  const ids = scansBeyondRetention(db, siteId, cfg.screenshotRetention);
  for (const id of ids) await rm(join(screenshotsDir(), siteId, id), { recursive: true, force: true });
  markScreenshotsDeleted(db, ids);
  if (ids.length) log.info(`Retention: eliminati gli screenshot di ${ids.length} scansioni vecchie`);
  return ids.length;
}
