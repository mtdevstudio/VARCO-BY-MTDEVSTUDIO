import { isFileUrl, isSameSite, normalizeUrl, siteRootUrl } from '@varco/shared';
import type { BrowserContext } from 'playwright';
import { log } from './log';

export type TextFetcher = (url: string) => Promise<string | null>;
/** Restituisce gli href (assoluti) presenti in una pagina renderizzata. */
export type LinkExtractor = (url: string) => Promise<string[]>;

export interface DiscoverOptions {
  /** Dominio o URL del sito, es. "mtdevstudio.it". */
  dominio: string;
  sitemapUrl?: string | null;
  pagineExtra?: string[];
  maxPages: number;
  concurrency?: number;
  fetcher: TextFetcher;
  /** Usato solo se non c'è una sitemap. */
  linkExtractor?: LinkExtractor;
}

export interface DiscoverResult {
  /** URL normalizzati da analizzare, nell'ordine (home per prima). */
  urls: string[];
  fonte: 'sitemap' | 'link';
  sitemap: string | null;
  /** URL scoperti ma esclusi per il limite di pagine. */
  esclusePerLimite: number;
}

const MAX_SITEMAP_FILES = 20;

/** Estrae il contenuto dei tag <loc> da un XML di sitemap (urlset o sitemapindex). */
export function parseSitemap(xml: string): { tipo: 'index' | 'urlset' | 'sconosciuto'; locs: string[] } {
  const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*<\/loc>/gi)].map((m) =>
    m[1]!.replace(/&amp;/g, '&').trim(),
  );
  const tipo = /<sitemapindex[\s>]/i.test(xml) ? 'index' : /<urlset[\s>]/i.test(xml) ? 'urlset' : 'sconosciuto';
  return { tipo, locs };
}

/** Righe "Sitemap:" di robots.txt. */
export function sitemapsFromRobots(robots: string): string[] {
  return [...robots.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]!);
}

/** Tiene solo pagine HTML dello stesso sito, normalizzate e senza duplicati. */
export function filterPageUrls(candidates: string[], root: string, base?: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of candidates) {
    const n = normalizeUrl(c.trim(), base);
    if (!n || !isSameSite(n, root) || isFileUrl(n) || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

/** Legge le sitemap candidate (quella del sito, robots.txt, percorsi standard), seguendo gli indici. */
async function urlsFromSitemaps(root: string, explicit: string | null | undefined, fetcher: TextFetcher) {
  const candidates: string[] = [];
  if (explicit) candidates.push(explicit);
  const robots = await fetcher(new URL('/robots.txt', root).href);
  if (robots) candidates.push(...sitemapsFromRobots(robots));
  candidates.push(
    new URL('/sitemap.xml', root).href,
    new URL('/sitemap_index.xml', root).href,
    new URL('/wp-sitemap.xml', root).href,
  );

  for (const start of [...new Set(candidates)]) {
    const queue = [start];
    const visited = new Set<string>();
    const pages: string[] = [];
    while (queue.length && visited.size < MAX_SITEMAP_FILES) {
      const sm = queue.shift()!;
      if (visited.has(sm)) continue;
      visited.add(sm);
      const xml = await fetcher(sm);
      if (!xml) continue;
      const { tipo, locs } = parseSitemap(xml);
      if (tipo === 'index') queue.push(...locs);
      else if (tipo === 'urlset') pages.push(...locs);
    }
    if (pages.length) return { sitemap: start, pages };
  }
  return null;
}

/** Visita in ampiezza seguendo i link interni, finché non raggiunge il limite. */
async function urlsFromLinks(root: string, max: number, concurrency: number, extract: LinkExtractor) {
  const home = normalizeUrl(root)!;
  const found = [home];
  const seen = new Set(found);
  let frontier = [home];
  // Esploriamo un po' oltre il limite per poter riportare quante pagine sono state escluse.
  const target = max * 2;
  while (frontier.length && found.length < target) {
    const next: string[] = [];
    for (let i = 0; i < frontier.length && found.length < target; i += concurrency) {
      const batch = frontier.slice(i, i + concurrency);
      const results = await Promise.all(batch.map((u) => extract(u).catch(() => [] as string[])));
      results.forEach((hrefs, j) => {
        for (const n of filterPageUrls(hrefs, root, batch[j])) {
          if (seen.has(n)) continue;
          seen.add(n);
          found.push(n);
          next.push(n);
        }
      });
    }
    frontier = next;
  }
  return found;
}

/** Scarica testo (sitemap, robots.txt) tramite il contesto Playwright: stesso user-agent e stesse impostazioni di rete. */
export function playwrightFetcher(context: BrowserContext, timeoutMs = 15_000): TextFetcher {
  return async (url) => {
    try {
      const res = await context.request.get(url, { timeout: timeoutMs, failOnStatusCode: false, maxRedirects: 5 });
      return res.ok() ? await res.text() : null;
    } catch {
      // Errore di rete della request API (es. proxy di sistema non applicato):
      // ripieghiamo sulla navigazione del browser, che usa lo stack di rete di Chromium.
      const page = await context.newPage();
      try {
        const res = await page.goto(url, { waitUntil: 'commit', timeout: timeoutMs });
        return res?.ok() ? await res.text() : null;
      } catch {
        return null;
      } finally {
        await page.close();
      }
    }
  };
}

/** Estrattore di link basato su Playwright (funziona anche con siti renderizzati via JS). */
export function playwrightLinkExtractor(context: BrowserContext, timeoutMs: number): LinkExtractor {
  return async (url) => {
    const page = await context.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      return await page.$$eval('a[href]', (as) => as.map((a) => (a as HTMLAnchorElement).href));
    } finally {
      await page.close();
    }
  };
}

/**
 * Determina le pagine da analizzare:
 * home → pagine extra → URL della sitemap (o dei link interni), fino a maxPages.
 */
export async function discoverPages(opts: DiscoverOptions): Promise<DiscoverResult> {
  const root = siteRootUrl(opts.dominio);
  const fetcher = opts.fetcher;
  const home = normalizeUrl(root)!;
  const extra = filterPageUrls(opts.pagineExtra ?? [], root, root);

  let fonte: DiscoverResult['fonte'] = 'sitemap';
  let sitemap: string | null = null;
  let discovered: string[] = [];

  const fromSitemap = await urlsFromSitemaps(root, opts.sitemapUrl, fetcher);
  if (fromSitemap) {
    sitemap = fromSitemap.sitemap;
    discovered = filterPageUrls(fromSitemap.pages, root);
    log.info(`Sitemap ${sitemap}: ${discovered.length} pagine`);
  }
  if (!discovered.length) {
    fonte = 'link';
    if (!opts.linkExtractor) throw new Error('Nessuna sitemap trovata e nessun estrattore di link disponibile');
    log.info('Nessuna sitemap utilizzabile: seguo i link interni dalla home');
    discovered = await urlsFromLinks(root, opts.maxPages, opts.concurrency ?? 2, opts.linkExtractor);
  }

  const all = filterPageUrls([home, ...extra, ...discovered], root);
  return {
    urls: all.slice(0, opts.maxPages),
    fonte,
    sitemap,
    esclusePerLimite: Math.max(all.length - opts.maxPages, 0),
  };
}
