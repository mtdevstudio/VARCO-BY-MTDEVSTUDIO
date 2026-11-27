import { emptyTotals, siteScore, type ImpactTotals } from '@varco/shared';
import { issueGroupKey, type IssueInput } from '@varco/db';
import type { Config } from './config';
import { discoverPages, playwrightFetcher, playwrightLinkExtractor, type DiscoverResult } from './crawler';
import { analyzePage, launchBrowser, newScanContext, type PageResult } from './analyzer';
import { log } from './log';

export interface ScanTarget {
  dominio: string;
  sitemapUrl?: string | null;
  pagineExtra?: string[];
  maxPages: number;
}


export interface ScanResult {
  scoperta: DiscoverResult;
  pagine: PageResult[];
  punteggio: number | null;
  totali: ImpactTotals;
  /** URL delle pagine analizzate con successo: solo le loro issue possono essere auto-risolte. */
  urlOk: string[];
  issues: IssueInput[];
  durataMs: number;
}

/** Esegue un pool di N promesse alla volta mantenendo l'ordine dei risultati. */
async function pool<T, R>(items: T[], n: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!, i);
    }
  });
  await Promise.all(workers);
  return out;
}

/** Riduce le violazioni delle pagine a un elenco di issue deduplicate per fingerprint. */
export function collectIssues(pagine: PageResult[]): IssueInput[] {
  const map = new Map<string, IssueInput>();
  for (const p of pagine) {
    if (p.stato !== 'ok') continue;
    for (const v of p.violazioni) {
      for (const n of v.nodi) {
        const prev = map.get(n.fingerprint);
        if (prev) {
          prev.occorrenze++;
          continue;
        }
        map.set(n.fingerprint, {
          fingerprint: n.fingerprint,
          gruppo: issueGroupKey(v.rule_id, n.html),
          rule_id: v.rule_id,
          impatto: n.impatto,
          selettore: n.selettore,
          url: p.url,
          html_snippet: n.html,
          failure_summary: n.failure_summary,
          occorrenze: 1,
        });
      }
    }
  }
  return [...map.values()];
}

/** Totale degli elementi in violazione per impatto (tutti, non solo quelli salvati). */
export function totalsByImpact(pagine: PageResult[]): ImpactTotals {
  const t = emptyTotals();
  for (const p of pagine) for (const r of p.regole) t[r.impatto] += r.nodi;
  return t;
}

/** Scansione completa di un sito, indipendente dal database. */
export async function runScan(target: ScanTarget, cfg: Config): Promise<ScanResult> {
  const started = Date.now();
  const browser = await launchBrowser();
  try {
    const context = await newScanContext(browser);
    const scoperta = await discoverPages({
      dominio: target.dominio,
      sitemapUrl: target.sitemapUrl,
      pagineExtra: target.pagineExtra,
      maxPages: target.maxPages,
      concurrency: cfg.concurrency,
      fetcher: playwrightFetcher(context),
      linkExtractor: playwrightLinkExtractor(context, cfg.navTimeoutMs),
    });
    log.info(
      `Pagine da analizzare: ${scoperta.urls.length} (fonte: ${scoperta.fonte}` +
        `${scoperta.esclusePerLimite ? `, ${scoperta.esclusePerLimite} escluse per il limite` : ''})`,
    );

    const pagine = await pool(scoperta.urls, cfg.concurrency, async (url, i) => {
      const r = await analyzePage(context, url, i, cfg);
      const esito = r.stato === 'ok' ? `punteggio ${r.punteggio}, ${r.violazioni.length} regole violate` : `ERRORE: ${r.errore}`;
      log.info(`[${i + 1}/${scoperta.urls.length}] ${url} → ${esito} (${(r.durataMs / 1000).toFixed(1)}s)`);
      return r;
    });
    await context.close();

    // Due URL possono reindirizzare alla stessa pagina: teniamo solo la prima occorrenza.
    const seen = new Set<string>();
    const ok = pagine.filter((p) => {
      if (p.stato !== 'ok' || seen.has(p.url)) return false;
      seen.add(p.url);
      return true;
    });
    return {
      scoperta,
      pagine: [...ok, ...pagine.filter((p) => p.stato !== 'ok')],
      punteggio: siteScore(ok.map((p) => p.regole)),
      totali: totalsByImpact(ok),
      urlOk: ok.map((p) => p.url),
      issues: collectIssues(ok),
      durataMs: Date.now() - started,
    };
  } finally {
    await browser.close();
  }
}
