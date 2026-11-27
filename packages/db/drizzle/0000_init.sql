CREATE TABLE `clients` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`email` text,
	`note` text,
	`creato_il` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `issues` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`fingerprint` text NOT NULL,
	`rule_id` text NOT NULL,
	`impatto` text NOT NULL,
	`selettore` text NOT NULL,
	`url` text NOT NULL,
	`html_snippet` text NOT NULL,
	`failure_summary` text,
	`occorrenze` integer DEFAULT 1 NOT NULL,
	`prima_vista` text NOT NULL,
	`ultima_vista` text NOT NULL,
	`ultima_scan_id` text,
	`stato` text DEFAULT 'aperto' NOT NULL,
	`nota` text,
	`risolto_il` text,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ultima_scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "issues_stato_ck" CHECK(stato in ('aperto', 'risolto', 'ignorato')),
	CONSTRAINT "issues_impatto_ck" CHECK(impatto in ('critical', 'serious', 'moderate', 'minor'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `issues_site_fingerprint_uq` ON `issues` (`site_id`,`fingerprint`);--> statement-breakpoint
CREATE INDEX `issues_site_stato_idx` ON `issues` (`site_id`,`stato`);--> statement-breakpoint
CREATE INDEX `issues_site_rule_idx` ON `issues` (`site_id`,`rule_id`);--> statement-breakpoint
CREATE TABLE `scan_pages` (
	`id` text PRIMARY KEY NOT NULL,
	`scan_id` text NOT NULL,
	`url` text NOT NULL,
	`stato` text DEFAULT 'ok' NOT NULL,
	`errore` text,
	`violazioni` text DEFAULT '[]' NOT NULL,
	`passes_count` integer DEFAULT 0 NOT NULL,
	`punteggio` integer,
	`screenshot_path` text,
	`analizzata_il` text NOT NULL,
	FOREIGN KEY (`scan_id`) REFERENCES `scans`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "scan_pages_stato_ck" CHECK(stato in ('ok', 'errore'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `scan_pages_scan_url_uq` ON `scan_pages` (`scan_id`,`url`);--> statement-breakpoint
CREATE TABLE `scans` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`origine` text DEFAULT 'manuale' NOT NULL,
	`stato` text DEFAULT 'in_coda' NOT NULL,
	`creata_il` text NOT NULL,
	`avviata_il` text,
	`completata_il` text,
	`punteggio` integer,
	`totale_violazioni_per_impatto` text DEFAULT '{}' NOT NULL,
	`pagine_analizzate` integer DEFAULT 0 NOT NULL,
	`pagine_fallite` integer DEFAULT 0 NOT NULL,
	`pagine_escluse` integer DEFAULT 0 NOT NULL,
	`errore` text,
	`screenshot_eliminati` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "scans_stato_ck" CHECK(stato in ('in_coda', 'in_corso', 'completata', 'errore')),
	CONSTRAINT "scans_origine_ck" CHECK(origine in ('manuale', 'programmata', 'cli')),
	CONSTRAINT "scans_punteggio_ck" CHECK("scans"."punteggio" is null or "scans"."punteggio" between 0 and 100)
);
--> statement-breakpoint
CREATE INDEX `scans_site_creata_idx` ON `scans` (`site_id`,`creata_il`);--> statement-breakpoint
CREATE INDEX `scans_stato_idx` ON `scans` (`stato`,`creata_il`);--> statement-breakpoint
CREATE UNIQUE INDEX `scans_una_attiva_per_sito` ON `scans` (`site_id`) WHERE stato in ('in_coda', 'in_corso');--> statement-breakpoint
CREATE TABLE `sites` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`dominio` text NOT NULL,
	`sitemap_url` text,
	`pagine_extra` text DEFAULT '[]' NOT NULL,
	`max_pagine` integer,
	`widget_key` text NOT NULL,
	`widget_config` text DEFAULT '{}' NOT NULL,
	`attivo` integer DEFAULT true NOT NULL,
	`creato_il` text NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "sites_max_pagine_ck" CHECK("sites"."max_pagine" is null or "sites"."max_pagine" between 1 and 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sites_widget_key_uq` ON `sites` (`widget_key`);--> statement-breakpoint
CREATE INDEX `sites_client_idx` ON `sites` (`client_id`);