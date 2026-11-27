import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema.ts',
  out: './drizzle',
  // Usato solo da drizzle-kit (generate/studio); l'app applica le migrazioni all'avvio.
  dbCredentials: { url: process.env.VARCO_DATA_DIR ? `${process.env.VARCO_DATA_DIR}/varco.db` : '../../data/varco.db' },
  strict: true,
});
