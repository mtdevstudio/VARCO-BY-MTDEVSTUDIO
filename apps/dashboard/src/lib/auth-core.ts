/**
 * Autenticazione opzionale a utente singolo.
 * Usa solo Web Crypto, così funziona sia nel proxy sia nelle route/server action.
 *
 * VARCO_ADMIN_PASSWORD contiene l'hash (non la password): "scrypt:N:r:p:salt:hash" (base64url).
 * L'hash si genera con `pnpm varco hash-password`. Lo scrypt è verificato in auth-server.ts
 * (serve node:crypto); qui ci sono solo firma e verifica del cookie di sessione.
 */

export const SESSION_COOKIE = 'varco_sessione';
export const SESSION_DAYS = 7;

export function authEnabled(): boolean {
  return Boolean(process.env.VARCO_ADMIN_PASSWORD?.trim());
}

const enc = new TextEncoder();

function b64url(buf: ArrayBuffer): string {
  return Buffer.from(buf).toString('base64url');
}

/** Segreto per firmare i cookie: VARCO_SESSION_SECRET o, in mancanza, derivato dall'hash della password. */
async function secretKey(): Promise<CryptoKey> {
  const raw = process.env.VARCO_SESSION_SECRET?.trim() || `varco-session:${process.env.VARCO_ADMIN_PASSWORD ?? ''}`;
  return crypto.subtle.importKey('raw', enc.encode(raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** Valore del cookie: "<scadenza in ms>.<firma HMAC>". */
export async function createSessionValue(now = Date.now()): Promise<string> {
  const exp = now + SESSION_DAYS * 24 * 3600 * 1000;
  const sig = await crypto.subtle.sign('HMAC', await secretKey(), enc.encode(`admin.${exp}`));
  return `${exp}.${b64url(sig)}`;
}

export async function verifySessionValue(value: string | undefined, now = Date.now()): Promise<boolean> {
  if (!value) return false;
  const [expStr, sig] = value.split('.');
  const exp = Number(expStr);
  if (!sig || !Number.isFinite(exp) || exp < now) return false;
  try {
    return await crypto.subtle.verify('HMAC', await secretKey(), Buffer.from(sig, 'base64url'), enc.encode(`admin.${exp}`));
  } catch {
    return false;
  }
}

/** Host considerati locali: senza password la dashboard può ascoltare solo su questi. */
export function isLoopbackHost(host: string): boolean {
  return ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host.trim().toLowerCase());
}
