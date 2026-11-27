import 'server-only';
import { clients, issues, scanPages, scans, sites, type Scan } from '@varco/db';
import { and, asc, count, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { db } from './db';
import { groupIssues, type IssueRow } from './groups';

export function listClients() {
  return db()
    .select({
      id: clients.id,
      nome: clients.nome,
      email: clients.email,
      siti: sql<number>`(select count(*) from ${sites} where ${sites.client_id} = ${clients.id})`,
    })
    .from(clients)
    .orderBy(asc(clients.nome))
    .all();
}

export function getClient(id: string) {
  return db().select().from(clients).where(eq(clients.id, id)).get() ?? null;
}

/** Ultima scansione completata di ogni sito (subquery correlata, portabile su Postgres). */
const lastScore = sql<number | null>`(select ${scans.punteggio} from ${scans}
  where ${scans.site_id} = ${sites.id} and ${scans.stato} = 'completata'
  order by ${scans.creata_il} desc limit 1)`;
const lastScanAt = sql<string | null>`(select ${scans.completata_il} from ${scans}
  where ${scans.site_id} = ${sites.id} and ${scans.stato} = 'completata'
  order by ${scans.creata_il} desc limit 1)`;
const openIssues = sql<number>`(select count(*) from ${issues} where ${issues.site_id} = ${sites.id} and ${issues.stato} = 'aperto')`;

export function listSitesForClient(clientId: string) {
  return db()
    .select({ site: sites, punteggio: lastScore, ultima: lastScanAt, aperti: openIssues })
    .from(sites)
    .where(eq(sites.client_id, clientId))
    .orderBy(asc(sites.dominio))
    .all();
}

export function getSite(id: string) {
  const row = db().select({ site: sites, client: clients }).from(sites).innerJoin(clients, eq(sites.client_id, clients.id)).where(eq(sites.id, id)).get();
  return row ?? null;
}

export function listScans(siteId: string, limit = 50) {
  return db().select().from(scans).where(eq(scans.site_id, siteId)).orderBy(desc(scans.creata_il)).limit(limit).all();
}

export function activeScan(siteId: string): Scan | null {
  return (
    db()
      .select()
      .from(scans)
      .where(and(eq(scans.site_id, siteId), inArray(scans.stato, ['in_coda', 'in_corso'])))
      .get() ?? null
  );
}

/** Posizione in coda (1 = la prossima), per mostrare lo stato di una scansione in attesa. */
export function queuePosition(scan: Scan): number {
  const r = db()
    .select({ n: count() })
    .from(scans)
    .where(and(eq(scans.stato, 'in_coda'), lte(scans.creata_il, scan.creata_il)))
    .get();
  return r?.n ?? 1;
}

export function getScan(scanId: string) {
  return db().select().from(scans).where(eq(scans.id, scanId)).get() ?? null;
}

export function listScanPages(scanId: string) {
  return db().select().from(scanPages).where(eq(scanPages.scan_id, scanId)).orderBy(asc(scanPages.url)).all();
}

export function lastCompletedScan(siteId: string) {
  return (
    db()
      .select()
      .from(scans)
      .where(and(eq(scans.site_id, siteId), eq(scans.stato, 'completata')))
      .orderBy(desc(scans.creata_il))
      .limit(1)
      .get() ?? null
  );
}

/** Mappa fingerprint → screenshot dell'elemento, presa dall'ultima scansione completata che li conserva. */
export function screenshotsByFingerprint(siteId: string): Map<string, string> {
  const scan = db()
    .select({ id: scans.id })
    .from(scans)
    .where(and(eq(scans.site_id, siteId), eq(scans.stato, 'completata'), eq(scans.screenshot_eliminati, false)))
    .orderBy(desc(scans.creata_il))
    .limit(1)
    .get();
  const map = new Map<string, string>();
  if (!scan) return map;
  for (const p of db().select({ v: scanPages.violazioni }).from(scanPages).where(eq(scanPages.scan_id, scan.id)).all())
    for (const v of p.v) for (const n of v.nodi) if (n.screenshot_path) map.set(n.fingerprint, n.screenshot_path);
  return map;
}

export interface IssueFilter {
  stato?: IssueRow['stato'] | 'tutti';
  impatto?: IssueRow['impatto'] | 'tutti';
}

export function siteIssues(siteId: string, f: IssueFilter = {}): IssueRow[] {
  const conds = [eq(issues.site_id, siteId)];
  if (f.stato && f.stato !== 'tutti') conds.push(eq(issues.stato, f.stato));
  if (f.impatto && f.impatto !== 'tutti') conds.push(eq(issues.impatto, f.impatto));
  return db().select().from(issues).where(and(...conds)).all();
}

export function siteIssueGroups(siteId: string, f: IssueFilter = {}) {
  return groupIssues(siteIssues(siteId, f));
}

/** Dati per il report del periodo [da, a] (date ISO, estremi inclusi). */
export function reportData(siteId: string, da: string, a: string) {
  const site = getSite(siteId);
  if (!site) return null;
  const periodo = and(eq(scans.site_id, siteId), eq(scans.stato, 'completata'), gte(scans.creata_il, da), lte(scans.creata_il, a));
  const scansioni = db().select().from(scans).where(periodo).orderBy(asc(scans.creata_il)).all();
  // Punto di partenza: l'ultima scansione prima del periodo, per mostrare la variazione.
  const precedente =
    db()
      .select()
      .from(scans)
      .where(and(eq(scans.site_id, siteId), eq(scans.stato, 'completata'), sql`${scans.creata_il} < ${da}`))
      .orderBy(desc(scans.creata_il))
      .limit(1)
      .get() ?? null;

  const tutte = siteIssues(siteId);
  const aperte = groupIssues(tutte.filter((i) => i.stato === 'aperto'));
  const risolte = groupIssues(tutte.filter((i) => i.stato === 'risolto' && i.risolto_il && i.risolto_il >= da && i.risolto_il <= a));
  const nuove = groupIssues(tutte.filter((i) => i.stato === 'aperto' && i.prima_vista >= da && i.prima_vista <= a));
  const ignorate = groupIssues(tutte.filter((i) => i.stato === 'ignorato'));
  return { ...site, scansioni, precedente, aperte, risolte, nuove, ignorate, da, a };
}

export type ReportData = NonNullable<ReturnType<typeof reportData>>;
