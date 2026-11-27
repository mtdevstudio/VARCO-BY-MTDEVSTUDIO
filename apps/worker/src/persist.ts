import { applyIssues, claimScan, enqueueScan, scanPages, scans, screenshotsDir, sites, type Db, type Site } from '@varco/db';
import type { InferInsertModel } from 'drizzle-orm';
import { eq } from 'drizzle-orm';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from './config';
import { log } from './log';
import { applyScreenshotRetention } from './retention';
import { runScan, type ScanResult } from './scan';

/** Salva screenshot su disco, pagine e issue di una scansione già eseguita. */
export async function saveScanResult(db: Db, site: Site, scanId: string, r: ScanResult) {
  const rel = `${site.id}/${scanId}`;
  const abs = join(screenshotsDir(), rel);
  await mkdir(abs, { recursive: true });

  const rows: InferInsertModel<typeof scanPages>[] = [];
  for (const p of r.pagine) {
    for (const s of p.shots) await writeFile(join(abs, s.nome), s.data);
    const path = (nome: string | null) => (nome ? `${rel}/${nome}` : null);
    rows.push({
      scan_id: scanId,
      url: p.url,
      stato: p.stato,
      errore: p.errore,
      violazioni: p.violazioni.map((v) => ({ ...v, nodi: v.nodi.map((n) => ({ ...n, screenshot_path: path(n.screenshot_path) })) })),
      passes_count: p.passesCount,
      punteggio: p.punteggio,
      screenshot_path: path(p.screenshotPagina),
    });
  }

  const fallite = r.pagine.filter((p) => p.stato === 'errore').length;
  const ok = r.pagine.length - fallite;

  const esito = db.transaction((tx) => {
    for (const row of rows) tx.insert(scanPages).values(row).run();
    const e = applyIssues(tx as unknown as Db, site.id, scanId, r.urlOk, r.issues);
    tx.update(scans)
      .set({
        stato: ok > 0 ? 'completata' : 'errore',
        errore: ok > 0 ? null : 'Nessuna pagina analizzata con successo',
        completata_il: new Date().toISOString(),
        punteggio: r.punteggio,
        totale_violazioni_per_impatto: r.totali,
        pagine_analizzate: ok,
        pagine_fallite: fallite,
        pagine_escluse: r.scoperta.esclusePerLimite,
      })
      .where(eq(scans.id, scanId))
      .run();
    return e;
  });
  log.info(`Issue: ${esito.nuove} nuove, ${esito.riaperte} riaperte, ${esito.risolte} risolte`);
  return esito;
}

export function loadSite(db: Db, siteId: string): Site {
  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  if (!site) throw new Error(`Sito non trovato: ${siteId}`);
  return site;
}

/** Esegue una scansione già presa in carico (stato "in_corso") e ne salva i risultati. */
export async function executeScan(db: Db, cfg: Config, scanId: string, siteId: string) {
  const site = loadSite(db, siteId);
  log.info(`Scansione ${scanId} — ${site.dominio}`);
  try {
    const result = await runScan(
      { dominio: site.dominio, sitemapUrl: site.sitemap_url, pagineExtra: site.pagine_extra, maxPages: site.max_pagine ?? cfg.maxPages },
      cfg,
    );
    const esito = await saveScanResult(db, site, scanId, result);
    log.info(`Scansione ${scanId} completata: punteggio ${result.punteggio ?? 'n/d'} in ${(result.durataMs / 1000).toFixed(0)}s`);
    try {
      await applyScreenshotRetention(db, site.id, cfg);
    } catch (e) {
      log.warn(`Retention screenshot non riuscita: ${(e as Error).message}`);
    }
    return { result, esito };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    log.error(`Scansione ${scanId} fallita: ${msg}`);
    await rm(join(screenshotsDir(), site.id, scanId), { recursive: true, force: true }).catch(() => {});
    db.update(scans).set({ stato: 'errore', errore: msg, completata_il: new Date().toISOString() }).where(eq(scans.id, scanId)).run();
    throw e;
  }
}

/** Crea una scansione per il sito (se non ce n'è già una attiva) e la esegue subito. */
export async function scanSiteNow(db: Db, cfg: Config, siteId: string) {
  loadSite(db, siteId);
  const scan = enqueueScan(db, siteId, 'cli');
  if (!scan) throw new Error('Per questo sito c’è già una scansione in coda o in corso');
  if (!claimScan(db, scan.id)) throw new Error('La scansione è stata presa in carico dal worker in esecuzione');
  return executeScan(db, cfg, scan.id, siteId);
}
