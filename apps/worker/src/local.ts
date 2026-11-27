import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { IMPACTS, scoreLabel } from '@varco/shared';
import type { ScanResult } from './scan';

/** Salva report JSON e screenshot su disco (modalità senza database). */
export async function writeLocalReport(r: ScanResult, outDir: string): Promise<string> {
  await mkdir(join(outDir, 'screenshots'), { recursive: true });
  for (const p of r.pagine) for (const s of p.shots) await writeFile(join(outDir, 'screenshots', s.nome), s.data);
  const report = {
    generato_il: new Date().toISOString(),
    punteggio: r.punteggio,
    totali_per_impatto: r.totali,
    scoperta: r.scoperta,
    durata_ms: r.durataMs,
    issues: r.issues,
    pagine: r.pagine.map(({ shots: _s, ...p }) => p),
  };
  const file = join(outDir, 'report.json');
  await writeFile(file, JSON.stringify(report, null, 2));
  return file;
}

/** Riepilogo testuale per il terminale. */
export function formatSummary(r: ScanResult): string {
  const lines: string[] = [];
  const ok = r.pagine.filter((p) => p.stato === 'ok');
  const ko = r.pagine.filter((p) => p.stato === 'errore');
  lines.push('');
  lines.push('══════════════ VARCO — riepilogo scansione ══════════════');
  lines.push(`Punteggio:        ${r.punteggio ?? 'n/d'}${r.punteggio !== null ? ` / 100 (${scoreLabel(r.punteggio)})` : ''}`);
  lines.push(`Pagine:           ${ok.length} analizzate, ${ko.length} in errore` +
    (r.scoperta.esclusePerLimite ? `, ${r.scoperta.esclusePerLimite} escluse per il limite` : ''));
  lines.push(`Fonte URL:        ${r.scoperta.fonte}${r.scoperta.sitemap ? ` (${r.scoperta.sitemap})` : ''}`);
  lines.push(`Elementi in violazione per impatto: ` + IMPACTS.map((i) => `${i} ${r.totali[i]}`).join(' · '));
  lines.push(`Issue uniche:     ${r.issues.length}`);
  lines.push(`Durata:           ${(r.durataMs / 1000).toFixed(1)} s`);

  const byRule = new Map<string, { impatto: string; aiuto: string; nodi: number; pagine: Set<string> }>();
  for (const p of ok)
    for (const v of p.violazioni) {
      const e = byRule.get(v.rule_id) ?? { impatto: v.impatto, aiuto: v.aiuto, nodi: 0, pagine: new Set<string>() };
      e.nodi += v.nodi.length;
      e.pagine.add(p.url);
      byRule.set(v.rule_id, e);
    }
  const order = (i: string) => IMPACTS.indexOf(i as (typeof IMPACTS)[number]);
  lines.push('');
  lines.push('Regole violate:');
  for (const [id, e] of [...byRule].sort((a, b) => order(a[1].impatto) - order(b[1].impatto) || b[1].nodi - a[1].nodi)) {
    lines.push(`  [${e.impatto.padEnd(8)}] ${id.padEnd(28)} ${String(e.nodi).padStart(4)} elementi su ${e.pagine.size} pagine — ${e.aiuto}`);
  }
  lines.push('');
  lines.push('Pagine:');
  for (const p of r.pagine) {
    lines.push(p.stato === 'ok' ? `  ${String(p.punteggio).padStart(3)}  ${p.url}${p.networkidleMancato ? '  (networkidle non raggiunto)' : ''}` : `  ERR  ${p.url} — ${p.errore}`);
  }
  return lines.join('\n');
}
