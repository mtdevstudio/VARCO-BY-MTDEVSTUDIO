import { afterEach, describe, expect, it } from 'vitest';
import { createSessionValue, isLoopbackHost, verifySessionValue } from '../src/lib/auth-core';
import { hashPassword, verifyPassword } from '../src/lib/password';
import { createLimiter } from '../src/lib/rate-limit';

afterEach(() => {
  delete process.env.VARCO_ADMIN_PASSWORD;
  delete process.env.VARCO_SESSION_SECRET;
});

describe('password', () => {
  it('hash e verifica', async () => {
    const h = await hashPassword('una-password-lunga');
    expect(h).toMatch(/^scrypt:16384:8:1:[\w-]+:[\w-]+$/);
    expect(h).not.toContain('$');
    expect(await verifyPassword('una-password-lunga', h)).toBe(true);
    expect(await verifyPassword('sbagliata', h)).toBe(false);
    expect(await verifyPassword('x', 'formato-non-valido')).toBe(false);
  });
});

describe('cookie di sessione', () => {
  it('firma valida, scadenza e manomissione', async () => {
    process.env.VARCO_SESSION_SECRET = 'segreto-di-test';
    const v = await createSessionValue(1_000);
    expect(await verifySessionValue(v, 2_000)).toBe(true);
    expect(await verifySessionValue(v, 1_000 + 8 * 24 * 3600 * 1000)).toBe(false); // scaduto
    const [exp, sig] = v.split('.');
    expect(await verifySessionValue(`${Number(exp) + 1}.${sig}`, 2_000)).toBe(false); // scadenza alterata
    expect(await verifySessionValue(undefined)).toBe(false);
    process.env.VARCO_SESSION_SECRET = 'altro-segreto';
    expect(await verifySessionValue(v, 2_000)).toBe(false);
  });
});

describe('rate limit', () => {
  it('blocca dopo 5 tentativi falliti nella finestra', () => {
    const l = createLimiter(5, 60_000);
    for (let i = 0; i < 5; i++) {
      expect(l.check('ip', 0).allowed).toBe(true);
      l.fail('ip', 0);
    }
    expect(l.check('ip', 1000).allowed).toBe(false);
    expect(l.check('altro-ip', 1000).allowed).toBe(true);
    expect(l.check('ip', 61_000).allowed).toBe(true); // finestra scaduta
  });
  it('ritardo crescente', () => {
    const l = createLimiter();
    expect(l.fail('a', 0)).toBe(250);
    expect(l.fail('a', 0)).toBe(500);
  });
});

describe('host', () => {
  it('riconosce gli host locali', () => {
    expect(isLoopbackHost('127.0.0.1')).toBe(true);
    expect(isLoopbackHost('localhost')).toBe(true);
    expect(isLoopbackHost('::1')).toBe(true);
    expect(isLoopbackHost('0.0.0.0')).toBe(false);
    expect(isLoopbackHost('192.168.1.10')).toBe(false);
  });
});
