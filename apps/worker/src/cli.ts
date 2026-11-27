import { clients, closeDb, dbFile, openDb, scans, sites } from '@varco/db';
import { desc, eq } from 'drizzle-orm';
import { parseArgs } from 'node:util';
import { runBackup } from './backup';
import { config } from './config';
import { formatSummary, writeLocalReport } from './local';
import { log } from './log';
import { scanSiteNow } from './persist';
import { enqueueAllActiveSites, runWorker } from './queue';
import { runScan } from './scan';

const HELP = `Varco worker — monitoraggio e miglioramento dell'accessibilità

Uso:
  pnpm worker scan --site <id>                  Scansiona un sito registrato e salva nel database
  pnpm worker scan --url <url> [--max N] [--out cartella] [--sitemap url] [--extra url ...]
                                                Scansione di prova: report JSON + screenshot su disco, nessun salvataggio nel DB
  pnpm worker run                               Avvia il worker (coda + scansione programmata se attiva)
  pnpm worker enqueue-all                       Mette in coda una scansione per ogni sito attivo
  pnpm worker backup                            Backup di database e screenshot (VARCO_BACKUP_DIR)

  pnpm worker client add --nome <nome> [--email e] [--note n]
  pnpm worker client list
  pnpm worker site add --client <id> --dominio <dominio> [--sitemap url] [--max N] [--extra url ...]
  pnpm worker site list
  pnpm worker scans --site <id>                 Storico scansioni di un sito
`;

function parse(args: string[]) {
  return parseArgs({
    args,
    allowPositionals: true,
    options: {
      site: { type: 'string' },
      client: { type: 'string' },
      url: { type: 'string' },
      max: { type: 'string' },
      out: { type: 'string' },
      sitemap: { type: 'string' },
      extra: { type: 'string', multiple: true },
      nome: { type: 'string' },
      email: { type: 'string' },
      note: { type: 'string' },
      dominio: { type: 'string' },
    },
  });
}

const intOrUndef = (v?: string) => (v ? Number.parseInt(v, 10) : undefined);

async function main() {
  const argv = process.argv.slice(2).filter((a) => a !== '--');
  const { values: o, positionals } = parse(argv);
  const [cmd, sub] = positionals;

  switch (cmd) {
    case 'scan': {
      if (o.site) {
        const { result } = await scanSiteNow(openDb(), config, o.site);
        console.log(formatSummary(result));
        return;
      }
      if (!o.url) throw new Error('Specifica --site <id> oppure --url <url>');
      const r = await runScan(
        { dominio: o.url, sitemapUrl: o.sitemap, pagineExtra: o.extra, maxPages: intOrUndef(o.max) ?? config.maxPages },
        config,
      );
      const host = new URL(/^https?:/.test(o.url) ? o.url : `https://${o.url}`).hostname;
      const out = o.out ?? `out/${host}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
      const file = await writeLocalReport(r, out);
      console.log(formatSummary(r));
      console.log(`\nReport: ${file}`);
      return;
    }
    case 'run':
      log.info(`Database: ${dbFile()}`);
      await runWorker(openDb(), config);
      closeDb();
      process.exit(0);
    case 'backup':
      await runBackup(config);
      return;
    case 'enqueue-all':
      enqueueAllActiveSites(openDb());
      return;
    case 'client': {
      const db = openDb();
      if (sub === 'add') {
        if (!o.nome) throw new Error('--nome è obbligatorio');
        const [c] = db.insert(clients).values({ nome: o.nome, email: o.email, note: o.note }).returning().all();
        console.log(`Cliente creato: ${c!.id}  ${c!.nome}`);
      } else {
        for (const c of db.select().from(clients).orderBy(clients.nome).all()) console.log(`${c.id}  ${c.nome}${c.email ? `  <${c.email}>` : ''}`);
      }
      return;
    }
    case 'site': {
      const db = openDb();
      if (sub === 'add') {
        if (!o.client || !o.dominio) throw new Error('--client e --dominio sono obbligatori');
        const [s] = db
          .insert(sites)
          .values({ client_id: o.client, dominio: o.dominio, sitemap_url: o.sitemap, max_pagine: intOrUndef(o.max), pagine_extra: o.extra ?? [] })
          .returning()
          .all();
        console.log(`Sito creato: ${s!.id}  ${s!.dominio}  (widget_key ${s!.widget_key})`);
      } else {
        const rows = db.select({ s: sites, c: clients }).from(sites).innerJoin(clients, eq(sites.client_id, clients.id)).all();
        for (const { s, c } of rows) console.log(`${s.id}  ${s.dominio.padEnd(30)} ${c.nome}${s.attivo ? '' : '  (disattivato)'}`);
      }
      return;
    }
    case 'scans': {
      if (!o.site) throw new Error('--site è obbligatorio');
      const rows = openDb().select().from(scans).where(eq(scans.site_id, o.site)).orderBy(desc(scans.creata_il)).all();
      for (const s of rows)
        console.log(`${s.creata_il}  ${s.stato.padEnd(10)} ${String(s.punteggio ?? '-').padStart(3)}  ${s.pagine_analizzate} ok / ${s.pagine_fallite} err  ${s.origine}${s.errore ? `  ${s.errore}` : ''}`);
      return;
    }
    default:
      console.log(HELP);
      if (cmd && cmd !== 'help') process.exitCode = 1;
  }
}

main().catch((e) => {
  log.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
