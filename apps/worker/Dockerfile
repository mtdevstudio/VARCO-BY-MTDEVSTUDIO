# Worker di Varco: Node + Playwright (Chromium) + axe-core.
# L'immagine ufficiale di Playwright include Node, Chromium e le librerie di sistema.
# La versione DEVE coincidere con quella di "playwright" in apps/worker/package.json.
FROM mcr.microsoft.com/playwright:v1.63.0-noble

ENV NODE_ENV=production \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    VARCO_DATA_DIR=/data

# Strumenti per compilare better-sqlite3 se non è disponibile un binario precompilato.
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
RUN pnpm install --frozen-lockfile --filter "@varco/worker..."

COPY packages/shared packages/shared
COPY packages/db packages/db
COPY apps/worker apps/worker

RUN mkdir -p /data /backups && chown -R pwuser:pwuser /data /backups
USER pwuser
WORKDIR /app/apps/worker

VOLUME ["/data"]
ENTRYPOINT ["node", "--import", "tsx", "src/cli.ts"]
CMD ["run"]
