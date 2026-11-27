/**
 * Rate limit in memoria per i tentativi di login (un solo processo dashboard).
 * Massimo `max` tentativi falliti per IP in `windowMs`; poi blocco fino alla scadenza della finestra.
 * Ogni tentativo fallito aggiunge anche un ritardo crescente (anti brute force).
 */
export interface Limiter {
  check(key: string, now?: number): { allowed: boolean; retryAfterMs: number };
  fail(key: string, now?: number): number;
  reset(key: string): void;
}

export function createLimiter(max = 5, windowMs = 15 * 60_000): Limiter {
  const hits = new Map<string, { count: number; first: number }>();
  const get = (key: string, now: number) => {
    const h = hits.get(key);
    if (!h || now - h.first > windowMs) {
      hits.delete(key);
      return null;
    }
    return h;
  };
  return {
    check(key, now = Date.now()) {
      const h = get(key, now);
      if (h && h.count >= max) return { allowed: false, retryAfterMs: windowMs - (now - h.first) };
      return { allowed: true, retryAfterMs: 0 };
    },
    fail(key, now = Date.now()) {
      const h = get(key, now) ?? { count: 0, first: now };
      h.count++;
      hits.set(key, h);
      if (hits.size > 10_000) hits.delete(hits.keys().next().value!);
      return Math.min(250 * 2 ** (h.count - 1), 4000); // ritardo suggerito in ms
    },
    reset(key) {
      hits.delete(key);
    },
  };
}

export const loginLimiter = createLimiter();
