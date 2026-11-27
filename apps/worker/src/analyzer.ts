import AxeBuilder from '@axe-core/playwright';
import { isImpact, isSameSite, normalizeUrl, pageScore, type Impact, type ScoredRule, type PageViolation, type ViolationNode } from '@varco/shared';
import { chromium, errors, type Browser, type BrowserContext, type Page } from 'playwright';
import { AXE_TAGS, SETTLE_DELAY_MS, USER_AGENT, type Config } from './config';
import { issueFingerprint } from './fingerprint';

export interface Shot {
  /** Nome file relativo alla cartella della scansione. */
  nome: string;
  data: Buffer;
  contentType: 'image/png' | 'image/jpeg';
}

export interface PageResult {
  url: string;
  stato: 'ok' | 'errore';
  errore: string | null;
  /** true se la rete non si è mai stabilizzata e si è ripiegato sull'evento load. */
  networkidleMancato: boolean;
  violazioni: PageViolation[];
  passesCount: number;
  punteggio: number | null;
  /** Regole violate con il numero TOTALE di elementi (anche oltre quelli salvati), per il punteggio. */
  regole: ScoredRule[];
  screenshotPagina: string | null;
  shots: Shot[];
  durataMs: number;
}

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch({ args: ['--disable-dev-shm-usage'] });
}

export async function newScanContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    userAgent: USER_AGENT,
    locale: 'it-IT',
    viewport: { width: 1366, height: 900 },
    ignoreHTTPSErrors: false,
  });
}

type AxeTarget = string | string[];

/** Selettore leggibile; per lo Shadow DOM i livelli sono separati da " >>> ", per gli iframe da " | ". */
function targetToString(target: AxeTarget[]): string {
  return target.map((t) => (Array.isArray(t) ? t.join(' >>> ') : t)).join(' | ');
}

/** Selettore utilizzabile da Playwright (che attraversa lo Shadow DOM aperto); null se dentro un iframe. */
function targetToLocator(target: AxeTarget[]): string | null {
  if (target.length !== 1) return null;
  const t = target[0]!;
  return Array.isArray(t) ? t.join(' ') : t;
}

async function navigate(page: Page, url: string, timeout: number): Promise<{ status: number | null; networkidleMancato: boolean }> {
  try {
    const res = await page.goto(url, { waitUntil: 'networkidle', timeout });
    return { status: res?.status() ?? null, networkidleMancato: false };
  } catch (e) {
    if (!(e instanceof errors.TimeoutError)) throw e;
    // Alcuni siti non raggiungono mai networkidle (chat, analytics in long-polling):
    // se la pagina ha comunque completato il load la analizziamo lo stesso.
    await page.waitForLoadState('load', { timeout: 10_000 });
    return { status: null, networkidleMancato: true };
  }
}

export async function analyzePage(context: BrowserContext, url: string, index: number, cfg: Config): Promise<PageResult> {
  const started = Date.now();
  const page = await context.newPage();
  const shots: Shot[] = [];
  const base = { url, shots, durataMs: 0, passesCount: 0, violazioni: [] as PageViolation[], regole: [] as ScoredRule[], punteggio: null, screenshotPagina: null };
  try {
    const { status, networkidleMancato } = await navigate(page, url, cfg.navTimeoutMs);
    if (status !== null && status >= 400) throw new Error(`HTTP ${status}`);
    const finalUrl = page.url();
    if (!isSameSite(finalUrl, url)) throw new Error(`Reindirizzata fuori dal sito: ${finalUrl}`);

    await page.waitForTimeout(SETTLE_DELAY_MS);

    const axe = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();

    const pageShot = `p${String(index).padStart(3, '0')}-pagina.jpg`;
    shots.push({ nome: pageShot, data: await page.screenshot({ type: 'jpeg', quality: 70 }), contentType: 'image/jpeg' });

    const pageUrl = normalizeUrl(finalUrl) ?? url;
    const violazioni: PageViolation[] = [];
    let shotsOnPage = 0;

    for (const v of axe.violations) {
      const ruleImpact: Impact = isImpact(v.impact) ? v.impact : 'minor';
      const nodi: ViolationNode[] = [];
      let shotsForRule = 0;
      for (const n of v.nodes.slice(0, cfg.maxNodesPerRule)) {
        const html = n.html.length > cfg.maxHtmlLength ? `${n.html.slice(0, cfg.maxHtmlLength)}…` : n.html;
        const fingerprint = issueFingerprint(v.id, pageUrl, n.html);
        let screenshot_path: string | null = null;
        const loc = targetToLocator(n.target as AxeTarget[]);
        if (loc && shotsForRule < cfg.maxScreenshotsPerRule && shotsOnPage < cfg.maxScreenshotsPerPage) {
          try {
            const data = await page.locator(loc).first().screenshot({ timeout: 3000, animations: 'disabled' });
            screenshot_path = `p${String(index).padStart(3, '0')}-${fingerprint.slice(0, 12)}.png`;
            shots.push({ nome: screenshot_path, data, contentType: 'image/png' });
            shotsForRule++;
            shotsOnPage++;
          } catch {
            // Elemento nascosto, fuori schermo o di dimensione zero: niente screenshot.
          }
        }
        nodi.push({
          selettore: targetToString(n.target as AxeTarget[]),
          html,
          failure_summary: n.failureSummary ?? '',
          impatto: isImpact(n.impact) ? n.impact : ruleImpact,
          fingerprint,
          screenshot_path,
        });
      }
      violazioni.push({
        rule_id: v.id,
        impatto: ruleImpact,
        descrizione: v.description,
        aiuto: v.help,
        help_url: v.helpUrl,
        tags: v.tags,
        nodi,
      });
    }

    const regole: ScoredRule[] = axe.violations.map((v) => ({ impatto: isImpact(v.impact) ? v.impact : 'minor', nodi: v.nodes.length }));
    return {
      ...base,
      url: pageUrl,
      stato: 'ok',
      errore: null,
      networkidleMancato,
      violazioni,
      regole,
      punteggio: pageScore(regole),
      passesCount: axe.passes.length,
      screenshotPagina: pageShot,
      durataMs: Date.now() - started,
    };
  } catch (e) {
    return {
      ...base,
      shots: [],
      stato: 'errore',
      errore: e instanceof Error ? e.message.split('\n')[0]! : String(e),
      networkidleMancato: false,
      durataMs: Date.now() - started,
    };
  } finally {
    await page.close().catch(() => {});
  }
}
