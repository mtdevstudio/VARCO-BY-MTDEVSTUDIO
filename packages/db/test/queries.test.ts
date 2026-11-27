import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, openDb, type Db } from '../src/client';
import { applyIssues, claimNextScan, enqueueScan, failStuckScans, scansBeyondRetention, type IssueInput } from '../src/queries';
import { clients, issues, scans, sites } from '../src/schema';

let dir: string;
let db: Db;
let siteId: string;

const issue = (fp: string, url = 'https://a.it/'): IssueInput => ({
  fingerprint: fp, gruppo: `g-${fp}`, rule_id: 'color-contrast', impatto: 'serious', selettore: `#${fp}`, url,
  html_snippet: `<p id="${fp}">x</p>`, failure_summary: null, occorrenze: 1,
});

function newScan(): string {
  const s = enqueueScan(db, siteId, 'cli')!;
  db.update(scans).set({ stato: 'completata' }).where(eq(scans.id, s.id)).run();
  return s.id;
}
const stato = (fp: string) => db.select().from(issues).where(eq(issues.fingerprint, fp)).get()?.stato;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'varco-test-'));
  db = openDb(join(dir, 'test.db'));
  const [c] = db.insert(clients).values({ nome: 'Test' }).returning().all();
  const [s] = db.insert(sites).values({ client_id: c!.id, dominio: 'a.it' }).returning().all();
  siteId = s!.id;
});
afterAll(() => {
  closeDb();
  rmSync(dir, { recursive: true, force: true });
});

describe('coda', () => {
  it('una sola scansione attiva per sito', () => {
    const a = enqueueScan(db, siteId);
    expect(a).not.toBeNull();
    expect(enqueueScan(db, siteId)).toBeNull();
    const claimed = claimNextScan(db);
    expect(claimed?.id).toBe(a!.id);
    expect(claimed?.stato).toBe('in_corso');
    expect(claimNextScan(db)).toBeNull();
    expect(enqueueScan(db, siteId)).toBeNull(); // in_corso conta come attiva
    expect(failStuckScans(db)).toBe(1);
  });
});

describe('applyIssues', () => {
  it('inserisce, risolve solo su pagine ok, riapre, rispetta ignorato', () => {
    const s1 = newScan();
    let r = applyIssues(db, siteId, s1, ['https://a.it/', 'https://a.it/b'], [issue('f1'), issue('f2'), issue('f3', 'https://a.it/b'), issue('f4', 'https://a.it/c')]);
    expect(r).toEqual({ nuove: 4, riaperte: 0, risolte: 0 });

    db.update(issues).set({ stato: 'ignorato' }).where(eq(issues.fingerprint, 'f2')).run();

    // Scansione 2: f1 sparisce da una pagina ok → risolto; f2 ignorato non visto → resta ignorato;
    // la pagina /b è andata in errore (non in urlOk) → f3 resta aperto; /c fuori limite → f4 resta aperto.
    const s2 = newScan();
    r = applyIssues(db, siteId, s2, ['https://a.it/'], []);
    expect(r.risolte).toBe(1);
    expect(stato('f1')).toBe('risolto');
    expect(stato('f2')).toBe('ignorato');
    expect(stato('f3')).toBe('aperto');
    expect(stato('f4')).toBe('aperto');

    // Scansione 3: f1 ricompare → riaperta; f2 ricompare → resta ignorata.
    const s3 = newScan();
    r = applyIssues(db, siteId, s3, ['https://a.it/'], [{ ...issue('f1'), selettore: '.nuovo' }, issue('f2')]);
    expect(r).toEqual({ nuove: 0, riaperte: 1, risolte: 0 });
    expect(stato('f1')).toBe('aperto');
    expect(stato('f2')).toBe('ignorato');
    const f1 = db.select().from(issues).where(eq(issues.fingerprint, 'f1')).get()!;
    expect(f1.selettore).toBe('.nuovo');
    expect(f1.risolto_il).toBeNull();
    expect(f1.ultima_scan_id).toBe(s3);
  });

  it('retention: oltre le ultime N scansioni completate', () => {
    const all = db.select().from(scans).where(eq(scans.stato, 'completata')).all();
    expect(scansBeyondRetention(db, siteId, 2)).toHaveLength(all.length - 2);
  });
});

describe('gruppi', () => {
  it('backfill al riavvio per le issue senza gruppo', async () => {
    const { issueGroupKey } = await import('../src/groups');
    db.update(issues).set({ gruppo: null }).run();
    closeDb();
    db = openDb(join(dir, 'test.db'));
    const rows = db.select().from(issues).all();
    expect(rows.every((r) => r.gruppo === issueGroupKey(r.rule_id, r.html_snippet))).toBe(true);
  });
});
