# Varco

**Monitoraggio e miglioramento dell'accessibilità web** per i siti dei clienti di
[MTDevStudio](https://mtdevstudio.it), con riferimento a WCAG 2.1 AA e all'European Accessibility Act.

Varco scansiona periodicamente i siti con [axe-core](https://github.com/dequelabs/axe-core),
tiene lo storico dei problemi rilevati (cosa è nuovo, cosa è stato risolto), spiega in italiano
come correggerli e produce report PDF per i clienti. I controlli automatici rilevano solo una parte
dei problemi di accessibilità: Varco è uno strumento di supporto e non sostituisce una verifica manuale.

> Stato: **Fase 1 — motore di audit** e **Fase 2 — dashboard** completate. Widget (Fase 3) in arrivo.

## Struttura

```
apps/
  worker/      Node + Playwright (Chromium) + axe-core: crawler, analisi, coda, cron, backup
  dashboard/   Next.js (App Router) + Tailwind: clienti, siti, problemi, report PDF, dichiarazione
packages/
  shared/      Tipi, normalizzazione URL/snippet, punteggio, spiegazioni delle regole (rules-it.ts)
  db/          Schema Drizzle (SQLite), migrazioni, query
  widget/      Widget statico widget.js (Fase 3)
deploy/        Caddyfile d'esempio
scripts/       pnpm start, pnpm varco hash-password
data/          (creata al primo avvio) varco.db + screenshot — ignorata da git
```

Nessun servizio esterno o a pagamento: database SQLite in un file, screenshot su disco.

---

## Modalità 1 — In locale sul tuo computer

Requisiti: Node.js ≥ 20 (consigliato 22), pnpm 10 (`corepack enable`).

```bash
pnpm install
pnpm --filter @varco/worker exec playwright install chromium   # solo la prima volta
pnpm start
```

`pnpm start` avvia **worker e dashboard insieme** (alla prima esecuzione fa anche la build).
Apri <http://127.0.0.1:3000>. `Ctrl+C` ferma entrambi.

Senza `VARCO_ADMIN_PASSWORD` la dashboard **non ha login** e ascolta solo su `127.0.0.1`:
se provi a impostare `VARCO_HOST=0.0.0.0` senza password, si rifiuta di partire.

Il file `.env` è facoltativo (`cp .env.example .env`). Per attivare la scansione settimanale e il
backup giornaliero mentre il computer è acceso: `VARCO_CRON_ENABLED=true`, `VARCO_BACKUP_ENABLED=true`.

Durante lo sviluppo: `pnpm dev` (dashboard con hot reload) e, in un altro terminale, `pnpm worker run`.

## Modalità 2 — Sulla VPS con Docker

Requisiti: Docker + Docker Compose, un dominio (es. `varco.mtdevstudio.it`) con record DNS
verso la VPS, porte 80 e 443 aperte.

1. **Password** (sul tuo computer, nella cartella del progetto):

   ```bash
   pnpm varco hash-password
   ```

   Stampa due righe, `VARCO_ADMIN_PASSWORD=scrypt:…` e `VARCO_SESSION_SECRET=…`. Nel `.env` va
   l'hash, mai la password in chiaro.

2. **Configurazione** sulla VPS:

   ```bash
   git clone <repo> varco && cd varco
   cp .env.example .env
   # incolla le due righe del punto 1 e imposta VARCO_DOMINIO=varco.mtdevstudio.it
   ```

3. **Avvio** con HTTPS automatico (Caddy + Let's Encrypt):

   ```bash
   docker compose --profile caddy up -d --build
   docker compose logs -f
   ```

   Senza `--profile caddy` la dashboard resta raggiungibile solo dalla VPS stessa su
   `127.0.0.1:3000`: puoi usarla con un tunnel SSH (`ssh -L 3000:127.0.0.1:3000 utente@vps`)
   o dietro un reverse proxy già esistente.

Cosa c'è nel [`docker-compose.yml`](docker-compose.yml):

- un'unica immagine (Playwright + Chromium) per **worker** e **dashboard**: la dashboard usa Chromium per i PDF;
- volume persistente `varco-data` su `/data` (database + screenshot), condiviso dai due servizi;
- backup in `./backups` sull'host; scansione programmata e backup giornaliero attivi;
- `shm_size: 512m` e limiti di memoria (`1536m` worker, `1024m` dashboard): aumenta quello del
  worker se alzi `VARCO_CONCURRENCY`;
- dashboard pubblicata solo su `127.0.0.1:3000`, con `VARCO_TRUST_PROXY` e `VARCO_COOKIE_SECURE` attivi;
- servizio `caddy` opzionale con il [Caddyfile d'esempio](deploy/Caddyfile).

Comandi della CLI nel container:

```bash
docker compose exec worker node --import tsx src/cli.ts scan --site <id>
docker compose exec worker node --import tsx src/cli.ts backup
```

Aggiornamento: `git pull && docker compose --profile caddy up -d --build` (le migrazioni del
database si applicano da sole all'avvio).

---

## Accesso e sicurezza

- **Login opzionale a utente singolo**: attivo se `VARCO_ADMIN_PASSWORD` è impostata (hash scrypt).
- Sessione in un cookie `httpOnly`, `SameSite=Lax`, firmato HMAC, valido 7 giorni
  (`Secure` con `VARCO_COOKIE_SECURE=true` o dietro HTTPS).
- **Rate limit** sul login: 5 tentativi falliti ogni 15 minuti per IP, con ritardo crescente.
  Dietro Caddy imposta `VARCO_TRUST_PROXY=true` per usare l'IP reale del client.
- Controllo della sessione sia nel proxy di Next sia in ogni azione e route (screenshot, report).
- Senza password l'avvio su un indirizzo diverso da `127.0.0.1`/`localhost`/`::1` viene rifiutato.

## Dashboard

- **Clienti → siti → storico delle scansioni**, con grafico dell'andamento del punteggio.
- **Avvia scansione**: mette in coda una scansione per il worker. Se per quel sito ce n'è già una
  in coda o in corso non ne crea un'altra e mostra lo stato di quella esistente (si aggiorna da sola).
- **Problemi**: raggruppati per regola, con spiegazione in italiano, esempio di correzione, snippet,
  selettore e screenshot dell'elemento. Lo stesso elemento ripetuto su più pagine (header, footer…)
  è mostrato come **un unico problema "presente su N pagine"**, con l'elenco espandibile.
  Lo stato (aperto / risolto / ignorato con nota) si cambia per l'intero gruppo o per una singola pagina.
  Il punteggio continua a contare ogni pagina.
- **Report PDF** per il cliente con scelta del periodo (predefinito: ultimo mese): in alto il numero di
  **problemi unici** aperti (raggruppati, non elementi), poi punteggio, andamento e problemi risolti
  nel periodo, problemi principali con le spiegazioni, nota sul metodo. Generato con Playwright `page.pdf()`.
  Logo: se esiste `apps/dashboard/public/brand/logo.svg` viene usato al posto del logotipo testuale.
- **Dichiarazione di accessibilità**: modulo per **aziende private** che rientrano nell'European
  Accessibility Act (D.Lgs. 82/2022), non il modello AgID per la PA. Precompila i problemi aperti,
  genera un testo modificabile, export HTML e Markdown. È una bozza: non costituisce consulenza legale.

## Worker e CLI

```bash
pnpm worker scan --site <id-sito>                # scansione immediata salvata nel database
pnpm worker scan --url https://esempio.it --max 10   # prova senza database: JSON + screenshot in ./out/
pnpm worker run                                  # solo il worker (coda + cron/backup se attivi)
pnpm worker client add --nome "Cliente Srl" --email info@cliente.it
pnpm worker site add --client <id> --dominio cliente.it [--max 25] [--extra /landing]
pnpm worker site list | scans --site <id> | enqueue-all | backup | help
```

### Come funziona una scansione

1. **Scoperta delle pagine**: sitemap del sito → `robots.txt` → `/sitemap.xml`, `/sitemap_index.xml`,
   `/wp-sitemap.xml` (con gli indici di sitemap); se non c'è una sitemap, segue i link interni dalla home.
   Solo stesso dominio (con o senza `www`), niente file né anchor, parametri di tracciamento rimossi.
   Ordine: home → pagine extra → resto, fino al limite.
2. **Analisi**: Chromium attende `networkidle` (se la rete non si stabilizza ripiega su `load`), poi 1,5 s,
   poi axe con i tag `wcag2a, wcag2aa, wcag21a, wcag21aa, best-practice`. User-agent
   `VarcoBot/0.1 (+https://mtdevstudio.it)`, concorrenza `VARCO_CONCURRENCY` (default 1).
3. **Issue**: *fingerprint* = sha256(regola + URL normalizzato + snippet normalizzato), unico per sito;
   *gruppo* = sha256(regola + snippet normalizzato) senza URL, per i problemi di template.
   Un'issue aperta non più rilevata diventa `risolto` **solo se la sua pagina è stata analizzata con
   successo**; pagine in errore, in timeout o escluse per il limite non toccano le loro issue.
4. **Punteggio 0–100** ([`score.ts`](packages/shared/src/score.ts)): penalità per pagina =
   Σ peso × min(elementi, 5) con pesi critical 10, serious 5, moderate 2, minor 1; media sulle pagine;
   `round(100 · e^(−media/50))`. È un indicatore di andamento, non una misura di conformità.
5. **Retention**: a fine scansione si eliminano gli screenshot oltre le ultime
   `VARCO_SCREENSHOT_RETENTION` (default 4) scansioni del sito; i dati restano.

## Configurazione

Tutte le variabili sono in [`.env.example`](.env.example). Le principali:

| Variabile | Default | Descrizione |
|---|---|---|
| `VARCO_DATA_DIR` | `./data` | Database e screenshot |
| `VARCO_HOST` / `VARCO_PORT` | `127.0.0.1` / `3000` | Ascolto della dashboard |
| `VARCO_ADMIN_PASSWORD` / `VARCO_SESSION_SECRET` | — | Login (da `pnpm varco hash-password`) |
| `VARCO_TRUST_PROXY` / `VARCO_COOKIE_SECURE` | `false` | Dietro Caddy/HTTPS: `true` |
| `VARCO_MAX_PAGES` | `25` | Pagine massime per scansione |
| `VARCO_CONCURRENCY` | `1` | Pagine analizzate in parallelo (1–8) |
| `VARCO_SCREENSHOT_RETENTION` | `4` | Scansioni per sito di cui tenere gli screenshot |
| `VARCO_CRON_ENABLED` / `VARCO_CRON` | `false` / `0 3 * * 1` | Scansione programmata |
| `VARCO_CRON_TZ` | `Europe/Rome` | Fuso orario delle pianificazioni |
| `VARCO_BACKUP_ENABLED` / `VARCO_BACKUP_CRON` | `false` / `30 2 * * *` | Backup giornaliero |
| `VARCO_BACKUP_DIR` / `VARCO_BACKUP_KEEP` | `data/backups` / `14` | Destinazione e numero di backup |

## Backup e ripristino

`pnpm worker backup` (o il backup giornaliero) crea `varco-<data>/varco.db`, una copia consistente
fatta con l'API di backup di SQLite (sicura anche con worker e dashboard accesi), e
`screenshots.tar.gz`. Restano gli ultimi `VARCO_BACKUP_KEEP`. Sulla VPS i backup finiscono in
`./backups`: copiali periodicamente fuori dal server (es. `rsync` dal tuo computer).

Ripristino: ferma i servizi, sostituisci `varco.db` nella cartella dati (cancella `varco.db-wal` e
`varco.db-shm` se presenti), estrai `screenshots.tar.gz` nella stessa cartella, riavvia.

## Sviluppo e test

```bash
pnpm test                                   # test unitari (vitest) di tutti i pacchetti
pnpm typecheck
pnpm --filter @varco/dashboard build && pnpm --filter @varco/dashboard test:e2e
                                            # end-to-end: login, gruppi, scansioni, report, dichiarazione, axe
pnpm db:generate                            # dopo aver modificato packages/db/src/schema.ts
```

I test end-to-end usano un database di prova (`apps/dashboard/e2e/.data`) e verificano con axe
che le pagine della dashboard stessa non abbiano violazioni.

Lo schema usa solo tipi portabili (UUID testuali, date ISO 8601, JSON in testo, CHECK al posto
degli enum) per facilitare un futuro passaggio a Postgres.
