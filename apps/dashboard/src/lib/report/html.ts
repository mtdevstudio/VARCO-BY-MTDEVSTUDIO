import { IMPACTS, ruleInfo, scoreLabel, type Impact } from '@varco/shared';
import { screenshotAbsPath } from '@varco/db';
import { readFileSync } from 'node:fs';
import type { ReportData } from '../data';
import { countByImpact, type IssueGroup } from '../groups';
import { fmtDate, fmtDateTime, fmtShortDate, IMPATTO_IT } from '../format';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const IMPACT_COLORS: Record<Impact, [string, string]> = {
  critical: ['#fde2e1', '#8a1c13'],
  serious: ['#ffe8cc', '#7a3f00'],
  moderate: ['#fff4bf', '#5c4700'],
  minor: ['#e3e8f0', '#2f3a52'],
};

const pathOf = (url: string) => {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
};

function badge(i: Impact) {
  const [bg, fg] = IMPACT_COLORS[i];
  return `<span class="badge" style="background:${bg};color:${fg}">${IMPATTO_IT[i]}</span>`;
}

function chartSvg(points: { data: string; punteggio: number }[]): string {
  if (!points.length) return '<p class="muted">Nessuna scansione completata nel periodo.</p>';
  const W = 640, H = 200, l = 34, r = 14, t = 12, b = 26;
  const iw = W - l - r, ih = H - t - b;
  const x = (i: number) => l + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = (v: number) => t + ih - (v / 100) * ih;
  const grid = [0, 25, 50, 75, 100]
    .map((v) => `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="#d6d3cb"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#4a5263">${v}</text>`)
    .join('');
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.punteggio).toFixed(1)}`).join(' ');
  const every = Math.max(1, Math.ceil(points.length / 8));
  const dots = points
    .map(
      (p, i) =>
        `<circle cx="${x(i)}" cy="${y(p.punteggio)}" r="4" fill="#f7b828" stroke="#0a0f1f" stroke-width="1.5"/>` +
        (i % every === 0 || i === points.length - 1
          ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#4a5263">${fmtShortDate(p.data)}</text>` +
            `<text x="${x(i)}" y="${y(p.punteggio) - 9}" text-anchor="middle" font-size="10" font-weight="700" fill="#0a0f1f">${p.punteggio}</text>`
          : ''),
    )
    .join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Andamento del punteggio nel periodo">${grid}<path d="${d}" fill="none" stroke="#0a0f1f" stroke-width="2.5"/>${dots}</svg>`;
}

function shotDataUri(path: string | undefined): string | null {
  if (!path) return null;
  const abs = screenshotAbsPath(path);
  if (!abs) return null;
  try {
    const mime = path.endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${readFileSync(abs).toString('base64')}`;
  } catch {
    return null;
  }
}

function pagesList(g: IssueGroup, max = 6): string {
  const urls = [...new Set(g.issues.map((i) => pathOf(i.url)))];
  const shown = urls.slice(0, max).map((u) => `<li>${esc(u)}</li>`).join('');
  const more = urls.length > max ? `<li class="muted">e altre ${urls.length - max} pagine</li>` : '';
  return `<ul class="pages">${shown}${more}</ul>`;
}

function problemItem(g: IssueGroup, n: number, shots: Map<string, string>): string {
  const shot = shotDataUri(g.issues.map((i) => shots.get(i.fingerprint)).find(Boolean));
  return `<div class="item">
    <div class="cols"><div>
      <p class="where"><span class="num">${n}</span> ${badge(g.impatto)} ${g.pagine > 1 ? `Presente su <strong>${g.pagine} pagine</strong> (stesso elemento del template)` : `Pagina: <strong>${esc(pathOf(g.issues[0]!.url))}</strong>`}</p>
      <code class="snippet">${esc(g.html_snippet.slice(0, 400))}</code>
      ${g.pagine > 1 ? pagesList(g) : ''}
    </div>${shot ? `<img class="shot" src="${shot}" alt="">` : ''}</div>
  </div>`;
}

/** Problemi principali raggruppati per regola: spiegazione una volta sola, poi i singoli problemi. */
function topProblems(groups: IssueGroup[], shots: Map<string, string>): string {
  const byRule = new Map<string, IssueGroup[]>();
  for (const g of groups) byRule.set(g.rule_id, [...(byRule.get(g.rule_id) ?? []), g]);
  let n = 0;
  return [...byRule]
    .map(([rule, list]) => {
      const info = ruleInfo(rule);
      return `<article class="problem">
        <h3>${esc(info.titolo)}</h3>
        <p><strong>Cosa significa.</strong> ${esc(info.significato)}</p>
        <p><strong>Come si corregge.</strong> ${esc(info.correzione)}</p>
        ${list.map((g) => problemItem(g, ++n, shots)).join('')}
      </article>`;
    })
    .join('');
}

/** HTML completo del report per il cliente (A4, stampabile, brandizzato MTDevStudio). */
export function renderReportHtml(r: ReportData, shots: Map<string, string>, opts: { generatoIl: Date; logoSvg?: string | null }): string {
  const ultima = r.scansioni.at(-1) ?? null;
  const punteggio = ultima?.punteggio ?? null;
  const base = r.precedente?.punteggio ?? r.scansioni[0]?.punteggio ?? null;
  const delta = punteggio !== null && base !== null && (r.precedente || r.scansioni.length > 1) ? punteggio - base : null;
  const counts = countByImpact(r.aperte);
  const points = [...(r.precedente ? [r.precedente] : []), ...r.scansioni]
    .filter((s) => s.punteggio !== null)
    .map((s) => ({ data: s.creata_il, punteggio: s.punteggio! }));
  const top = r.aperte.slice(0, 10);
  const logo = opts.logoSvg ?? `<span class="logotype">MTDev<span>Studio</span></span>`;

  const risolte = r.risolte.length
    ? `<ul class="resolved">${r.risolte
        .map(
          (g) =>
            `<li><strong>${esc(ruleInfo(g.rule_id).titolo)}</strong> — ${g.pagine > 1 ? `${g.pagine} pagine` : esc(pathOf(g.issues[0]!.url))}${g.risolto_il ? ` <span class="muted">(${fmtDate(g.risolto_il)})</span>` : ''}</li>`,
        )
        .join('')}</ul>`
    : '<p class="muted">Nessun problema risolto in questo periodo.</p>';

  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8">
<title>Report di accessibilità — ${esc(r.site.dominio)}</title>
<style>
  @page { size: A4; margin: 16mm 14mm 18mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0a0f1f; font-size: 10.5pt; line-height: 1.45; margin: 0; }
  .cover { background: #0a0f1f; color: #fff; padding: 18px 22px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
  .logotype { font-weight: 800; font-size: 18pt; letter-spacing: -0.02em; } .logotype span { color: #f7b828; }
  .cover h1 { margin: 0; font-size: 15pt; } .cover p { margin: 2px 0 0; color: #d9dce5; font-size: 9.5pt; text-align: right; }
  h2 { font-size: 13pt; margin: 22px 0 8px; padding-bottom: 4px; border-bottom: 2px solid #f7b828; }
  h3 { font-size: 11pt; margin: 0 0 4px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .kpis { display: grid; grid-template-columns: 1.3fr 1fr 1fr 1fr; gap: 10px; margin-top: 14px; }
  .kpi { border: 1px solid #d6d3cb; border-radius: 10px; padding: 10px 12px; }
  .kpi .v { font-size: 26pt; font-weight: 800; line-height: 1.1; } .kpi .l { font-size: 9pt; color: #4a5263; }
  .kpi.main { background: #f4f2ed; border-color: #0a0f1f; }
  .impacts { display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
  .badge { display: inline-block; border-radius: 99px; padding: 1px 8px; font-size: 8.5pt; font-weight: 700; }
  .muted { color: #4a5263; }
  .keep { break-inside: avoid; }
  h2 { break-after: avoid; }
  .newpage { break-before: page; margin-top: 0; }
  .problem { border: 1px solid #d6d3cb; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; }
  .problem > h3 { margin-bottom: 6px; }
  .item { border-top: 1px solid #e6e3dc; margin-top: 8px; padding-top: 8px; break-inside: avoid; }
  .problem .num { background: #0a0f1f; color: #fff; border-radius: 99px; width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; font-size: 9pt; }
  .problem p { margin: 3px 0; } .where { color: #4a5263; font-size: 9.5pt; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .cols { display: flex; gap: 12px; } .cols > div { flex: 1; min-width: 0; }
  .shot { max-width: 190px; max-height: 110px; object-fit: contain; border: 1px solid #d6d3cb; border-radius: 6px; align-self: flex-start; }
  .snippet { display: block; background: #0a0f1f; color: #e8eaf0; font-family: Menlo, monospace; font-size: 8pt; padding: 6px 8px; border-radius: 6px; white-space: pre-wrap; word-break: break-all; margin-top: 4px; }
  .pages { margin: 4px 0 0; padding-left: 16px; font-size: 9pt; columns: 2; }
  .resolved li { margin-bottom: 3px; }
  .note { background: #f4f2ed; border-radius: 10px; padding: 10px 12px; font-size: 9pt; color: #333; break-inside: avoid; }
</style></head>
<body>
  <header class="cover">
    <div>${logo}<h1>Report di accessibilità</h1></div>
    <div><p><strong>${esc(r.client.nome)}</strong> · ${esc(r.site.dominio)}</p>
      <p>Periodo: ${fmtDate(r.da)} – ${fmtDate(r.a)}</p>
      <p>Generato il ${fmtDateTime(opts.generatoIl.toISOString())}</p></div>
  </header>

  <section class="kpis">
    <div class="kpi main">
      <div class="v">${r.aperte.length}</div>
      <div class="l">${r.aperte.length === 1 ? 'problema unico aperto' : 'problemi unici aperti'}</div>
      <div class="impacts">${IMPACTS.filter((i) => counts[i]).map((i) => `${badge(i)} <span>${counts[i]}</span>`).join(' ') || '<span class="muted">nessuno</span>'}</div>
    </div>
    <div class="kpi"><div class="v">${punteggio ?? 'n/d'}</div><div class="l">punteggio${punteggio !== null ? ` · ${scoreLabel(punteggio)}` : ''}${delta !== null && delta !== 0 ? ` · ${delta > 0 ? '+' : ''}${delta} nel periodo` : ''}</div></div>
    <div class="kpi"><div class="v">${r.risolte.length}</div><div class="l">problemi risolti nel periodo</div></div>
    <div class="kpi"><div class="v">${r.nuove.length}</div><div class="l">nuovi problemi rilevati nel periodo</div></div>
  </section>
  <p class="muted" style="font-size:9pt;margin-top:6px">Un elemento ripetuto su più pagine (es. menu o footer) conta come un solo problema. Problemi aperti alla data di generazione del report.</p>

  <h2>Andamento nel periodo</h2>
  ${chartSvg(points)}
  <p class="muted" style="font-size:9pt">${r.scansioni.length} ${r.scansioni.length === 1 ? 'scansione' : 'scansioni'} nel periodo${r.precedente ? `; il primo punto è l’ultima scansione precedente (${fmtDate(r.precedente.creata_il)})` : ''}.</p>

  <h2>Cosa è stato risolto</h2>
  ${risolte}

  <h2 class="newpage">Problemi principali da correggere</h2>
  ${top.length ? topProblems(top, shots) : '<p class="muted">Nessun problema aperto rilevato dai controlli automatici.</p>'}
  ${r.aperte.length > top.length ? `<p class="muted">Sono elencati i ${top.length} problemi più rilevanti su ${r.aperte.length}. L’elenco completo è disponibile su richiesta.</p>` : ''}

  <section class="keep"><h2>Nota sul metodo</h2>
  <div class="note">
    <p>Il monitoraggio è svolto con Varco, che analizza periodicamente le pagine del sito con il motore axe-core secondo i criteri WCAG 2.1 (livelli A e AA) e le buone pratiche di accessibilità. Il punteggio (0–100) è un indicatore interno dell’andamento nel tempo, pesato per gravità dei problemi.</p>
    <p>I controlli automatici individuano solo una parte dei possibili problemi di accessibilità: questo report è uno strumento di monitoraggio e miglioramento continuo e va integrato con verifiche manuali.${r.ignorate.length ? (r.ignorate.length === 1 ? ' 1 segnalazione è stata valutata come non applicabile e non è conteggiata.' : ` ${r.ignorate.length} segnalazioni sono state valutate come non applicabili e non sono conteggiate.`) : ''}</p>
    <p>MTDevStudio · mtdevstudio.it</p>
  </div></section>
</body></html>`;
}
