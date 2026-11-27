/** Popola un database di prova in VARCO_DATA_DIR (cancellato a ogni esecuzione). */
import { applyIssues, clients, closeDb, dataDir, issueGroupKey, openDb, scans, sites, type IssueInput } from '@varco/db';
import { rmSync } from 'node:fs';

rmSync(dataDir(), { recursive: true, force: true });
const db = openDb();
const [c] = db.insert(clients).values({ nome: 'Rossi Arredamenti Srl', email: 'info@rossi.example' }).returning().all();
const [s] = db.insert(sites).values({ client_id: c!.id, dominio: 'rossi.example' }).returning().all();
db.insert(sites).values({ client_id: c!.id, dominio: 'shop.rossi.example' }).run();

const day = (d: number) => new Date(Date.now() - d * 86400_000).toISOString();
const issue = (rule: string, url: string, html: string, impatto: IssueInput['impatto']): IssueInput => ({
  fingerprint: `${rule}|${url}|${html}`.replace(/\W/g, '').slice(-32) + url.length,
  gruppo: issueGroupKey(rule, html),
  rule_id: rule, impatto, selettore: 'footer > p', url, html_snippet: html, failure_summary: 'Fix any of the following: …', occorrenze: 1,
});
const pages = ['https://rossi.example/', 'https://rossi.example/chi-siamo', 'https://rossi.example/contatti'];
const footer = pages.map((u) => issue('color-contrast', u, '<p class="copy">© Rossi</p>', 'serious'));
const img = issue('image-alt', pages[1]!, '<img src="/team.jpg">', 'critical');
const vecchio = issue('link-name', pages[2]!, '<a href="/fb"><i class="fb"></i></a>', 'serious');

for (const [i, [d, score, list]] of ([[20, 62, [...footer, img, vecchio]], [3, 74, [...footer, img]]] as const).entries()) {
  const [scan] = db.insert(scans).values({
    site_id: s!.id, origine: 'cli', stato: 'completata', creata_il: day(d), avviata_il: day(d), completata_il: day(d),
    punteggio: score, pagine_analizzate: 3, totale_violazioni_per_impatto: { critical: 1, serious: list.length - 1, moderate: 0, minor: 0 },
  }).returning().all();
  applyIssues(db, s!.id, scan!.id, pages, [...list]);
  void i;
}
closeDb();
console.log('[e2e] database di prova pronto');
