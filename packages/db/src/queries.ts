import { and, asc, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import type { Db } from './client';
import { issues, scans, type NewIssue, type Scan } from './schema';

type Origine = Scan['origine'];
const nowIso = () => new Date().toISOString();

/** Mette in coda una scansione se il sito non ne ha già una attiva. Restituisce null se era già in coda/in corso. */
export function enqueueScan(db: Db, siteId: string, origine: Origine = 'manuale'): Scan | null {
  const rows = db.insert(scans).values({ site_id: siteId, origine, stato: 'in_coda' }).onConflictDoNothing().returning().all();
  return rows[0] ?? null;
}

/**
 * Prende in carico in modo atomico la scansione in coda più vecchia.
 * Con SQLite le scritture sono serializzate: l'UPDATE … WHERE stato='in_coda' è sufficiente
 * a evitare doppie prese in carico anche con più processi.
 */
export function claimNextScan(db: Db): Scan | null {
  return db.transaction((tx) => {
    const next = tx.select({ id: scans.id }).from(scans).where(eq(scans.stato, 'in_coda')).orderBy(asc(scans.creata_il)).limit(1).get();
    if (!next) return null;
    const rows = tx
      .update(scans)
      .set({ stato: 'in_corso', avviata_il: nowIso() })
      .where(and(eq(scans.id, next.id), eq(scans.stato, 'in_coda')))
      .returning()
      .all();
    return rows[0] ?? null;
  });
}

/** Prende in carico una scansione specifica (usato dalla CLI). */
export function claimScan(db: Db, scanId: string): Scan | null {
  const rows = db
    .update(scans)
    .set({ stato: 'in_corso', avviata_il: nowIso() })
    .where(and(eq(scans.id, scanId), eq(scans.stato, 'in_coda')))
    .returning()
    .all();
  return rows[0] ?? null;
}

/** Segna come errore le scansioni rimaste "in_corso" (processo interrotto). */
export function failStuckScans(db: Db, olderThanMinutes = 0): number {
  const limit = new Date(Date.now() - olderThanMinutes * 60_000).toISOString();
  return db
    .update(scans)
    .set({ stato: 'errore', errore: 'Interrotta: il worker si è fermato durante la scansione', completata_il: nowIso() })
    .where(and(eq(scans.stato, 'in_corso'), lt(scans.avviata_il, limit)))
    .run().changes;
}

export interface IssueInput {
  fingerprint: string;
  gruppo: string;
  rule_id: string;
  impatto: NewIssue['impatto'];
  selettore: string;
  url: string;
  html_snippet: string;
  failure_summary: string | null;
  occorrenze: number;
}

export interface ApplyIssuesResult {
  nuove: number;
  riaperte: number;
  risolte: number;
}

/**
 * Aggiorna le issue di un sito con i risultati di una scansione, in un'unica transazione.
 *
 *  - issue nuova                → inserita come 'aperto'
 *  - issue già nota             → aggiornati selettore/snippet/ultima_vista; 'risolto' torna 'aperto';
 *                                 'ignorato' resta 'ignorato'
 *  - issue 'aperto' non rivista → 'risolto' SOLO se la sua pagina è tra `urlOk`
 *    (pagine analizzate con successo in questa scansione). Le pagine in errore,
 *    in timeout o fuori dal limite di pagine lasciano le loro issue invariate.
 */
export function applyIssues(db: Db, siteId: string, scanId: string, urlOk: string[], input: IssueInput[]): ApplyIssuesResult {
  const byFp = new Map(input.map((i) => [i.fingerprint, i]));
  const items = [...byFp.values()];
  const fps = [...byFp.keys()];
  const at = nowIso();

  return db.transaction((tx) => {
    const existing = new Map<string, string>();
    for (let i = 0; i < fps.length; i += 500) {
      const chunk = fps.slice(i, i + 500);
      for (const r of tx
        .select({ fp: issues.fingerprint, stato: issues.stato })
        .from(issues)
        .where(and(eq(issues.site_id, siteId), inArray(issues.fingerprint, chunk)))
        .all())
        existing.set(r.fp, r.stato);
    }
    const nuove = items.filter((i) => !existing.has(i.fingerprint)).length;
    const riaperte = items.filter((i) => existing.get(i.fingerprint) === 'risolto').length;

    for (let i = 0; i < items.length; i += 200) {
      const chunk = items.slice(i, i + 200);
      tx.insert(issues)
        .values(
          chunk.map((it) => ({
            ...it,
            site_id: siteId,
            prima_vista: at,
            ultima_vista: at,
            ultima_scan_id: scanId,
            stato: 'aperto' as const,
          })),
        )
        .onConflictDoUpdate({
          target: [issues.site_id, issues.fingerprint],
          set: {
            gruppo: sql`excluded.gruppo`,
            selettore: sql`excluded.selettore`,
            html_snippet: sql`excluded.html_snippet`,
            failure_summary: sql`excluded.failure_summary`,
            impatto: sql`excluded.impatto`,
            occorrenze: sql`excluded.occorrenze`,
            ultima_vista: at,
            ultima_scan_id: scanId,
            stato: sql`case when ${issues.stato} = 'ignorato' then 'ignorato' else 'aperto' end`,
            risolto_il: sql`case when ${issues.stato} = 'ignorato' then ${issues.risolto_il} else null end`,
          },
        })
        .run();
    }

    let risolte = 0;
    for (let i = 0; i < urlOk.length; i += 200) {
      const urls = urlOk.slice(i, i + 200);
      const conds = [eq(issues.site_id, siteId), eq(issues.stato, 'aperto'), inArray(issues.url, urls)];
      // Le issue appena viste hanno ultima_scan_id = scanId: escludendole non serve elencare i fingerprint.
      risolte += tx
        .update(issues)
        .set({ stato: 'risolto', risolto_il: at })
        .where(and(...conds, sql`(${issues.ultima_scan_id} is null or ${issues.ultima_scan_id} <> ${scanId})`))
        .run().changes;
    }
    return { nuove, riaperte, risolte };
  });
}

/** Scansioni completate di un sito i cui screenshot vanno eliminati (oltre le ultime `keep`). */
export function scansBeyondRetention(db: Db, siteId: string, keep: number): string[] {
  const rows = db
    .select({ id: scans.id })
    .from(scans)
    .where(and(eq(scans.site_id, siteId), eq(scans.stato, 'completata'), eq(scans.screenshot_eliminati, false)))
    .orderBy(desc(scans.creata_il))
    .all();
  return rows.slice(keep).map((r) => r.id);
}

export function markScreenshotsDeleted(db: Db, scanIds: string[]): void {
  if (scanIds.length) db.update(scans).set({ screenshot_eliminati: true }).where(inArray(scans.id, scanIds)).run();
}

