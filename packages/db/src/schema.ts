/**
 * Schema del database di Varco (SQLite via Drizzle).
 *
 * Scelte per restare portabili verso Postgres:
 *  - id testuali UUID generati dall'applicazione (→ uuid)
 *  - date in testo ISO 8601 UTC (→ timestamptz)
 *  - JSON in colonne di testo (→ jsonb)
 *  - stati come testo + CHECK (→ enum o text + check)
 *  - booleani come integer 0/1 (→ boolean)
 *  - nessuna funzione specifica di SQLite nelle query applicative.
 */
import type { Dichiarazione, ImpactTotals, PageViolation, WidgetConfig } from '@varco/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const now = () => new Date().toISOString();
const ts = (name: string) => text(name);

export const SCAN_STATI = ['in_coda', 'in_corso', 'completata', 'errore'] as const;
export const SCAN_ORIGINI = ['manuale', 'programmata', 'cli'] as const;
export const ISSUE_STATI = ['aperto', 'risolto', 'ignorato'] as const;
export const IMPATTI = ['critical', 'serious', 'moderate', 'minor'] as const;

const inList = (col: string, values: readonly string[]) => sql.raw(`${col} in (${values.map((v) => `'${v}'`).join(', ')})`);

export const clients = sqliteTable('clients', {
  id: id(),
  nome: text('nome').notNull(),
  email: text('email'),
  note: text('note'),
  creato_il: ts('creato_il').notNull().$defaultFn(now),
});

export const sites = sqliteTable(
  'sites',
  {
    id: id(),
    client_id: text('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    dominio: text('dominio').notNull(),
    sitemap_url: text('sitemap_url'),
    pagine_extra: text('pagine_extra', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    /** null = default del worker (VARCO_MAX_PAGES) */
    max_pagine: integer('max_pagine'),
    widget_key: text('widget_key')
      .notNull()
      .$defaultFn(() => crypto.randomUUID().replace(/-/g, '')),
    widget_config: text('widget_config', { mode: 'json' }).$type<WidgetConfig>().notNull().default(sql`'{}'`),
    attivo: integer('attivo', { mode: 'boolean' }).notNull().default(true),
    /** Bozza della dichiarazione di accessibilità (campi del modulo + testo modificato). */
    dichiarazione: text('dichiarazione', { mode: 'json' }).$type<Dichiarazione>(),
    creato_il: ts('creato_il').notNull().$defaultFn(now),
  },
  (t) => [
    uniqueIndex('sites_widget_key_uq').on(t.widget_key),
    index('sites_client_idx').on(t.client_id),
    check('sites_max_pagine_ck', sql`${t.max_pagine} is null or ${t.max_pagine} between 1 and 500`),
  ],
);

export const scans = sqliteTable(
  'scans',
  {
    id: id(),
    site_id: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    origine: text('origine', { enum: SCAN_ORIGINI }).notNull().default('manuale'),
    stato: text('stato', { enum: SCAN_STATI }).notNull().default('in_coda'),
    /** messa in coda */
    creata_il: ts('creata_il').notNull().$defaultFn(now),
    /** presa in carico dal worker */
    avviata_il: ts('avviata_il'),
    completata_il: ts('completata_il'),
    punteggio: integer('punteggio'),
    totale_violazioni_per_impatto: text('totale_violazioni_per_impatto', { mode: 'json' })
      .$type<ImpactTotals | Record<string, never>>()
      .notNull()
      .default(sql`'{}'`),
    pagine_analizzate: integer('pagine_analizzate').notNull().default(0),
    pagine_fallite: integer('pagine_fallite').notNull().default(0),
    pagine_escluse: integer('pagine_escluse').notNull().default(0),
    errore: text('errore'),
    screenshot_eliminati: integer('screenshot_eliminati', { mode: 'boolean' }).notNull().default(false),
  },
  (t) => [
    index('scans_site_creata_idx').on(t.site_id, t.creata_il),
    index('scans_stato_idx').on(t.stato, t.creata_il),
    // Al massimo una scansione attiva (in coda o in corso) per sito.
    uniqueIndex('scans_una_attiva_per_sito').on(t.site_id).where(sql`stato in ('in_coda', 'in_corso')`),
    check('scans_stato_ck', inList('stato', SCAN_STATI)),
    check('scans_origine_ck', inList('origine', SCAN_ORIGINI)),
    check('scans_punteggio_ck', sql`${t.punteggio} is null or ${t.punteggio} between 0 and 100`),
  ],
);

export const scanPages = sqliteTable(
  'scan_pages',
  {
    id: id(),
    scan_id: text('scan_id')
      .notNull()
      .references(() => scans.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    stato: text('stato', { enum: ['ok', 'errore'] }).notNull().default('ok'),
    errore: text('errore'),
    violazioni: text('violazioni', { mode: 'json' }).$type<PageViolation[]>().notNull().default(sql`'[]'`),
    passes_count: integer('passes_count').notNull().default(0),
    punteggio: integer('punteggio'),
    /** Percorso relativo a VARCO_DATA_DIR/screenshots */
    screenshot_path: text('screenshot_path'),
    analizzata_il: ts('analizzata_il').notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex('scan_pages_scan_url_uq').on(t.scan_id, t.url), check('scan_pages_stato_ck', sql`stato in ('ok', 'errore')`)],
);

export const issues = sqliteTable(
  'issues',
  {
    id: id(),
    site_id: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    /** sha256(rule_id | url normalizzato | snippet normalizzato), calcolato dal worker */
    fingerprint: text('fingerprint').notNull(),
    /**
     * Chiave del "problema di template": sha256(rule_id | snippet normalizzato), SENZA url.
     * Lo stesso elemento ripetuto su più pagine (header, footer…) ha lo stesso gruppo.
     */
    gruppo: text('gruppo'),
    rule_id: text('rule_id').notNull(),
    impatto: text('impatto', { enum: IMPATTI }).notNull(),
    /** informativo, aggiornato a ogni scansione */
    selettore: text('selettore').notNull(),
    url: text('url').notNull(),
    html_snippet: text('html_snippet').notNull(),
    failure_summary: text('failure_summary'),
    /** elementi identici sulla stessa pagina */
    occorrenze: integer('occorrenze').notNull().default(1),
    prima_vista: ts('prima_vista').notNull().$defaultFn(now),
    ultima_vista: ts('ultima_vista').notNull().$defaultFn(now),
    ultima_scan_id: text('ultima_scan_id').references(() => scans.id, { onDelete: 'set null' }),
    stato: text('stato', { enum: ISSUE_STATI }).notNull().default('aperto'),
    nota: text('nota'),
    risolto_il: ts('risolto_il'),
  },
  (t) => [
    uniqueIndex('issues_site_fingerprint_uq').on(t.site_id, t.fingerprint),
    index('issues_site_stato_idx').on(t.site_id, t.stato),
    index('issues_site_rule_idx').on(t.site_id, t.rule_id),
    index('issues_site_gruppo_idx').on(t.site_id, t.gruppo),
    check('issues_stato_ck', inList('stato', ISSUE_STATI)),
    check('issues_impatto_ck', inList('impatto', IMPATTI)),
  ],
);

export type Client = typeof clients.$inferSelect;
export type Site = typeof sites.$inferSelect;
export type Scan = typeof scans.$inferSelect;
export type ScanPage = typeof scanPages.$inferSelect;
export type Issue = typeof issues.$inferSelect;
export type NewIssue = typeof issues.$inferInsert;
