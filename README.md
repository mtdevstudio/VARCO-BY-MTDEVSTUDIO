# Varco

**Monitoraggio e miglioramento dell'accessibilità web** per i siti dei clienti di
[MTDevStudio](https://mtdevstudio.it), con riferimento a WCAG 2.1 AA e all'European Accessibility Act.

Varco scansiona periodicamente i siti con [axe-core](https://github.com/dequelabs/axe-core),
tiene lo storico dei problemi rilevati (cosa è nuovo, cosa è stato risolto) e aiuta a
correggerli nel codice. Un test automatico rileva solo una parte dei problemi di accessibilità:
Varco è uno strumento di supporto e non sostituisce una verifica manuale.

> Stato: **Fase 1 — motore di audit** completata. Dashboard (Fase 2) e widget (Fase 3) in arrivo.

## Struttura

```
apps/
  worker/      Node + Playwright (Chromium) + axe-core: crawler, analisi, coda, cron, backup
  dashboard/   Next.js (Fase 2)
packages/
  shared/      Tipi, normalizzazione URL/snippet, formula del punteggio
  db/          Schema Drizzle (SQLite), migrazioni, query
  widget/      Widget statico widget.js (Fase 3)
data/          (creata al primo avvio) varco.db + screenshot — ignorata da git
```

Nessun servizio esterno: database SQLite in un file, screenshot su disco.

## Requisiti

- Node.js ≥ 20 (consigliato 22) e pnpm 10 (`corepack enable`)
- Per la VPS: Docker + Docker Compose

## Uso in locale

```bash
pnpm install
pnpm --filter @varco/worker exec playwright install chromium   # solo la prima volta
cp .env.example .env                    # opzionale: i default vanno bene
```

Il database viene creato e migrato automaticamente al primo comando.

```bash
# Registrare un cliente e un sito (in Fase 2 si farà dalla dashboard)
pnpm worker client add --nome "Cliente Srl" --email info@cliente.it
pnpm worker site add --client <id-cliente> --dominio cliente.it [--max 25] [--extra /landing]

# Scansione immediata salvata nel database
pnpm worker scan --site <id-sito>

# Scansione di prova senza database: report JSON + screenshot in ./out/
pnpm worker scan --url https://esempio.it --max 10

# Worker sempre attivo: esegue le scansioni in coda (+ cron e backup se attivati nel .env)
pnpm start

# Altro
pnpm worker site list
pnpm worker scans --site <id-sito>
pnpm worker enqueue-all     # mette in coda tutti i siti attivi
pnpm worker backup          # backup immediato
pnpm worker help
```

La scansione programmata (`VARCO_CRON_ENABLED=true`, default lunedì 03:00 Europe/Rome)
gira solo mentre il worker è acceso.

## Uso su VPS (Docker)

```bash
git clone <repo> varco && cd varco
cp .env.example .env          # imposta almeno VARCO_CONCURRENCY e i limiti che preferisci
docker compose up -d --build
docker compose logs -f worker
```

Comandi della CLI dentro il container:

```bash
docker compose run --rm worker client add --nome "Cliente Srl"
docker compose run --rm worker site add --client <id> --dominio cliente.it
docker compose run --rm worker scan --site <id>
```

Nel `docker-compose.yml`:

- volume persistente `varco-data` montato su `/data` (database + screenshot);
- backup in `./backups` sull'host;
- scansione programmata e backup giornaliero **attivi**;
- `shm_size: 512m` e `mem_limit: 1536m` per Chromium (aumenta `mem_limit` se alzi `VARCO_CONCURRENCY`).

In Fase 2 si aggiungono il servizio `dashboard`, l'autenticazione opzionale e la configurazione
d'esempio di Caddy come reverse proxy con HTTPS.

## Configurazione

Tutte le variabili sono documentate in [`.env.example`](.env.example). Le principali:

| Variabile | Default | Descrizione |
|---|---|---|
| `VARCO_DATA_DIR` | `./data` | Database e screenshot |
| `VARCO_MAX_PAGES` | `25` | Pagine massime per scansione |
| `VARCO_CONCURRENCY` | `1` | Pagine analizzate in parallelo (1–8) |
| `VARCO_SCREENSHOT_RETENTION` | `4` | Scansioni per sito di cui tenere gli screenshot |
| `VARCO_CRON_ENABLED` / `VARCO_CRON` | `false` / `0 3 * * 1` | Scansione programmata |
| `VARCO_CRON_TZ` | `Europe/Rome` | Fuso orario delle pianificazioni |
| `VARCO_BACKUP_ENABLED` / `VARCO_BACKUP_CRON` | `false` / `30 2 * * *` | Backup giornaliero |
| `VARCO_BACKUP_DIR` / `VARCO_BACKUP_KEEP` | `data/backups` / `14` | Destinazione e numero di backup |

## Come funziona una scansione

1. **Scoperta delle pagine**: sitemap del sito → `robots.txt` → `/sitemap.xml`, `/sitemap_index.xml`,
   `/wp-sitemap.xml` (con gli indici di sitemap). Se non c'è una sitemap, segue i link interni dalla home.
   Solo stesso dominio (con o senza `www`), niente file né anchor, parametri di tracciamento rimossi.
   Ordine: home → pagine extra → resto, fino al limite.
2. **Analisi**: per ogni pagina Chromium attende `networkidle` (se la rete non si stabilizza ripiega
   sull'evento `load`), poi 1,5 s, poi axe con i tag `wcag2a, wcag2aa, wcag21a, wcag21aa, best-practice`.
   Vengono salvati selettore, snippet HTML, failureSummary, uno screenshot della pagina e degli elementi.
   User-agent: `VarcoBot/0.1 (+https://mtdevstudio.it)`.
3. **Issue**: ogni elemento in violazione ha un *fingerprint* = sha256(regola + URL normalizzato +
   snippet normalizzato senza spazi e attributi dinamici). Il vincolo unico è `(site_id, fingerprint)`;
   il selettore è informativo e viene aggiornato a ogni scansione.
   - issue nuova → `aperto`; ricomparsa dopo essere stata risolta → di nuovo `aperto`; `ignorato` resta tale;
   - un'issue `aperto` non più rilevata diventa `risolto` **solo se la sua pagina è stata analizzata con
     successo in questa scansione**. Pagine in errore, in timeout o escluse per il limite non toccano le loro issue.
4. **Punteggio 0–100** (formula in [`packages/shared/src/score.ts`](packages/shared/src/score.ts)):
   penalità per pagina = Σ peso(impatto) × min(elementi, 5), con pesi critical 10, serious 5,
   moderate 2, minor 1; media sulle pagine analizzate; `punteggio = round(100 · e^(−media/50))`.
   È un indicatore di andamento, non una misura di conformità.
5. **Retention**: a fine scansione vengono eliminati dal disco gli screenshot delle scansioni più
   vecchie oltre le ultime `VARCO_SCREENSHOT_RETENTION` del sito (i dati restano).

## Backup e ripristino

`pnpm worker backup` (o il backup giornaliero) crea `varco-<data>/varco.db` — copia consistente
fatta con l'API di backup di SQLite, sicura anche a worker acceso — e `screenshots.tar.gz`.
Vengono tenuti gli ultimi `VARCO_BACKUP_KEEP`. Conviene copiare periodicamente la cartella dei
backup fuori dalla VPS (es. `rsync` dal tuo computer).

Ripristino: ferma il worker, sostituisci `varco.db` nella cartella dati (cancella eventuali
`varco.db-wal` / `varco.db-shm`), estrai `screenshots.tar.gz` nella stessa cartella, riavvia.

## Sviluppo

```bash
pnpm test          # test unitari (vitest)
pnpm typecheck
pnpm db:generate   # dopo aver modificato packages/db/src/schema.ts: genera la migrazione SQL
```

Lo schema usa solo tipi portabili (UUID testuali, date ISO 8601, JSON in testo, CHECK al posto
degli enum) per facilitare un futuro passaggio a Postgres.
