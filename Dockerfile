# Immagine unica di Varco (worker + dashboard).
# Entrambi usano Chromium: il worker per le scansioni, la dashboard per i report PDF.
# La versione DEVE coincidere con quella di "playwright" nei package.json.
FROM mcr.microsoft.com/playwright:v1.63.0-noble

ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    NEXT_TELEMETRY_DISABLED=1 \
    VARCO_DATA_DIR=/data

# Strumenti per compilare better-sqlite3 se non c'è un binario precompilato.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/* \
 && corepack enable

WORKDIR /app

# Prima solo i manifest, per sfruttare la cache di Docker sulle dipendenze.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/db/package.json packages/db/
COPY apps/worker/package.json apps/worker/
COPY apps/dashboard/package.json apps/dashboard/
RUN pnpm install --frozen-lockfile

COPY packages packages
COPY apps apps
COPY scripts scripts
RUN NODE_ENV=production pnpm --filter @varco/dashboard build

ENV NODE_ENV=production
RUN mkdir -p /data /backups && chown -R pwuser:pwuser /data /backups /app/apps/dashboard/.next
USER pwuser

VOLUME ["/data"]
# Comando predefinito: worker. La dashboard si avvia con un comando diverso (vedi docker-compose.yml).
WORKDIR /app/apps/worker
ENTRYPOINT []
CMD ["node", "--import", "tsx", "src/cli.ts", "run"]
