'use server';

import { clients, enqueueScan, issues, sites } from '@varco/db';
import type { Dichiarazione, DichiarazioneCampi } from '@varco/shared';
import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { authEnabled, createSessionValue, SESSION_COOKIE, SESSION_DAYS } from '@/lib/auth-core';
import { activeScan } from '@/lib/data';
import { db } from '@/lib/db';
import { generaDichiarazione } from '@/lib/dichiarazione';
import { verifyPassword } from '@/lib/password';
import { loginLimiter } from '@/lib/rate-limit';
import { requireAuth } from '@/lib/session';

export interface FormState {
  ok?: boolean;
  errore?: string;
  messaggio?: string;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const optStr = (fd: FormData, k: string) => str(fd, k) || null;

/** Normalizza il dominio inserito: accetta "esempio.it", "https://www.esempio.it/" ecc. */
function parseDominio(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (!u.hostname.includes('.')) return null;
    return u.protocol === 'http:' ? `http://${u.host}` : u.host;
  } catch {
    return null;
  }
}

function parseUrlList(input: string): string[] {
  return input
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ─── Login ─────────────────────────────────────────────────────────────

async function clientKey(): Promise<string> {
  const h = await headers();
  const list = (h.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  // Dietro un reverse proxy fidato (Caddy) l'IP del client è quello aggiunto dal proxy,
  // cioè il penultimo (l'ultimo è il proxy stesso visto da Next).
  if (process.env.VARCO_TRUST_PROXY === 'true') return list.at(-2) ?? list[0] ?? 'sconosciuto';
  return list.at(-1) ?? 'locale';
}

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  if (!authEnabled()) redirect('/');
  const key = await clientKey();
  const lim = loginLimiter.check(key);
  if (!lim.allowed) {
    const min = Math.ceil(lim.retryAfterMs / 60_000);
    return { errore: `Troppi tentativi. Riprova tra ${min} ${min === 1 ? 'minuto' : 'minuti'}.` };
  }
  const ok = await verifyPassword(str(fd, 'password'), process.env.VARCO_ADMIN_PASSWORD ?? '');
  if (!ok) {
    const delay = loginLimiter.fail(key);
    await new Promise((r) => setTimeout(r, delay));
    return { errore: 'Password non corretta.' };
  }
  loginLimiter.reset(key);
  const h = await headers();
  (await cookies()).set(SESSION_COOKIE, await createSessionValue(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: h.get('x-forwarded-proto') === 'https' || process.env.VARCO_COOKIE_SECURE === 'true',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 3600,
  });
  const da = str(fd, 'da');
  redirect(da.startsWith('/') && !da.startsWith('//') ? da : '/');
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/login');
}

// ─── Clienti ───────────────────────────────────────────────────────────

export async function saveClient(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const nome = str(fd, 'nome');
  if (!nome) return { errore: 'Il nome è obbligatorio.' };
  const email = optStr(fd, 'email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { errore: 'Email non valida.' };
  const values = { nome, email, note: optStr(fd, 'note') };
  const id = str(fd, 'id');
  if (id) {
    db().update(clients).set(values).where(eq(clients.id, id)).run();
    revalidatePath(`/clienti/${id}`);
    return { ok: true, messaggio: 'Cliente aggiornato.' };
  }
  const [c] = db().insert(clients).values(values).returning().all();
  redirect(`/clienti/${c!.id}`);
}

export async function deleteClient(fd: FormData): Promise<void> {
  await requireAuth();
  db().delete(clients).where(eq(clients.id, str(fd, 'id'))).run();
  redirect('/');
}

// ─── Siti ──────────────────────────────────────────────────────────────

export async function saveSite(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const dominio = parseDominio(str(fd, 'dominio'));
  if (!dominio) return { errore: 'Dominio non valido (es. esempio.it).' };
  const maxStr = str(fd, 'max_pagine');
  const max = maxStr ? Number.parseInt(maxStr, 10) : null;
  if (max !== null && (!Number.isFinite(max) || max < 1 || max > 500)) return { errore: 'Il numero massimo di pagine deve essere tra 1 e 500.' };
  const sitemap = optStr(fd, 'sitemap_url');
  if (sitemap && !/^https?:\/\//i.test(sitemap)) return { errore: 'L’URL della sitemap deve iniziare con http:// o https://.' };
  const values = {
    dominio,
    sitemap_url: sitemap,
    max_pagine: max,
    pagine_extra: parseUrlList(str(fd, 'pagine_extra')),
    attivo: fd.get('attivo') === 'on',
  };
  const id = str(fd, 'id');
  if (id) {
    db().update(sites).set(values).where(eq(sites.id, id)).run();
    revalidatePath(`/siti/${id}`);
    return { ok: true, messaggio: 'Sito aggiornato.' };
  }
  const clientId = str(fd, 'client_id');
  if (!clientId) return { errore: 'Cliente mancante.' };
  const [s] = db().insert(sites).values({ ...values, client_id: clientId }).returning().all();
  redirect(`/siti/${s!.id}`);
}

export async function deleteSite(fd: FormData): Promise<void> {
  await requireAuth();
  const s = db().delete(sites).where(eq(sites.id, str(fd, 'id'))).returning().all()[0];
  redirect(s ? `/clienti/${s.client_id}` : '/');
}

// ─── Scansioni ─────────────────────────────────────────────────────────

/**
 * Mette in coda una scansione. Se il sito ne ha già una in coda o in corso
 * non ne crea un'altra: la pagina mostrerà lo stato di quella esistente.
 */
export async function startScan(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const siteId = str(fd, 'site_id');
  const esistente = activeScan(siteId);
  if (esistente) {
    revalidatePath(`/siti/${siteId}`);
    return { ok: true, messaggio: `C’è già una scansione ${esistente.stato === 'in_coda' ? 'in coda' : 'in corso'} per questo sito.` };
  }
  const scan = enqueueScan(db(), siteId, 'manuale');
  revalidatePath(`/siti/${siteId}`);
  if (!scan) return { ok: true, messaggio: 'C’è già una scansione attiva per questo sito.' };
  return { ok: true, messaggio: 'Scansione messa in coda. Il worker la avvierà a breve.' };
}

// ─── Issue ─────────────────────────────────────────────────────────────

/** Cambia lo stato di una o più issue (un gruppo di template o una singola pagina). */
export async function setIssueStatus(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const siteId = str(fd, 'site_id');
  const ids = fd.getAll('issue_id').map(String).filter(Boolean);
  const stato = str(fd, 'stato');
  if (!ids.length || !['aperto', 'risolto', 'ignorato'].includes(stato)) return { errore: 'Richiesta non valida.' };
  const nota = optStr(fd, 'nota');
  if (stato === 'ignorato' && !nota) return { errore: 'Per ignorare un problema scrivi una nota con il motivo.' };
  db()
    .update(issues)
    .set({
      stato: stato as 'aperto' | 'risolto' | 'ignorato',
      nota,
      risolto_il: stato === 'risolto' ? new Date().toISOString() : null,
    })
    .where(and(eq(issues.site_id, siteId), inArray(issues.id, ids)))
    .run();
  revalidatePath(`/siti/${siteId}`);
  // Torna alla lista con gli stessi filtri e un esito da annunciare: il problema potrebbe
  // sparire dalla vista filtrata e con lui il messaggio locale del form.
  const filtri = new URLSearchParams(str(fd, 'filtri'));
  filtri.set('esito', stato);
  filtri.set('n', String(ids.length));
  redirect(`/siti/${siteId}/problemi?${filtri}`);
}

// ─── Dichiarazione ─────────────────────────────────────────────────────

const CAMPI: (keyof DichiarazioneCampi)[] = [
  'ragione_sociale', 'partita_iva', 'sede', 'sito', 'tipo_servizio', 'descrizione_servizio', 'stato', 'standard',
  'data_valutazione', 'contenuti_non_accessibili', 'deroghe', 'alternative', 'email_contatto', 'telefono_contatto',
  'tempi_risposta', 'autorita_vigilanza', 'data_redazione',
];

export async function saveDeclaration(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const siteId = str(fd, 'site_id');
  const campi = Object.fromEntries(CAMPI.map((k) => [k, str(fd, k)])) as unknown as DichiarazioneCampi;
  if (!['conforme', 'parzialmente_conforme', 'non_conforme'].includes(campi.stato)) campi.stato = 'parzialmente_conforme';
  campi.metodo_automatico = fd.get('metodo_automatico') === 'on';
  campi.metodo_manuale = fd.get('metodo_manuale') === 'on';
  const rigenera = fd.get('azione') === 'rigenera';
  const testo = rigenera ? generaDichiarazione(campi) : str(fd, 'testo') || generaDichiarazione(campi);
  const d: Dichiarazione = { campi, testo, aggiornata_il: new Date().toISOString() };
  db().update(sites).set({ dichiarazione: d }).where(eq(sites.id, siteId)).run();
  revalidatePath(`/siti/${siteId}/dichiarazione`);
  return { ok: true, messaggio: rigenera ? 'Testo rigenerato dal modulo e salvato.' : 'Bozza salvata.' };
}
