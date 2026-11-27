import { normalizeSnippet } from '@varco/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { issues } from './schema';
import type * as schema from './schema';

/**
 * Chiave del problema di template: sha256(rule_id | snippet normalizzato), senza URL.
 * Si calcola sullo snippet COME SALVATO (eventualmente troncato) così worker e
 * backfill producono sempre la stessa chiave.
 */
export function issueGroupKey(ruleId: string, htmlSnippet: string): string {
  return createHash('sha256').update(`${ruleId}|${normalizeSnippet(htmlSnippet)}`).digest('hex').slice(0, 32);
}

/** Calcola il gruppo per le issue create prima dell'introduzione della colonna. */
export function backfillIssueGroups(db: BetterSQLite3Database<typeof schema>): number {
  const rows = db.select({ id: issues.id, rule_id: issues.rule_id, html: issues.html_snippet }).from(issues).where(isNull(issues.gruppo)).all();
  if (!rows.length) return 0;
  db.transaction((tx) => {
    for (const r of rows) tx.update(issues).set({ gruppo: issueGroupKey(r.rule_id, r.html) }).where(and(eq(issues.id, r.id), isNull(issues.gruppo))).run();
  });
  return rows.length;
}
