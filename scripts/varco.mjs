#!/usr/bin/env node
/**
 * Utility di Varco.
 *   pnpm varco hash-password      chiede una password e stampa le righe da mettere nel .env
 */
import { randomBytes, scrypt } from 'node:crypto';
import { createInterface } from 'node:readline';

const N = 16384, R = 8, P = 1;

function ask(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    // Nasconde i caratteri digitati.
    rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? s : s.replace(/[^\r\n]/g, '*'));
    rl.question(question, (a) => {
      rl.close();
      process.stdout.write('\n');
      resolve(a);
    });
  });
}

async function hashPassword() {
  const fromArg = process.argv[3];
  const pwd = fromArg ?? (await ask('Nuova password: '));
  if (!fromArg) {
    const again = await ask('Ripeti la password: ');
    if (again !== pwd) throw new Error('Le password non coincidono.');
  }
  if (pwd.length < 12) throw new Error('Usa almeno 12 caratteri.');
  const salt = randomBytes(16);
  const key = await new Promise((res, rej) => scrypt(pwd, salt, 32, { N, r: R, p: P }, (e, k) => (e ? rej(e) : res(k))));
  console.log('\nAggiungi queste righe al file .env:\n');
  console.log(`VARCO_ADMIN_PASSWORD=${['scrypt', N, R, P, salt.toString('base64url'), key.toString('base64url')].join(':')}`);
  console.log(`VARCO_SESSION_SECRET=${randomBytes(32).toString('base64url')}\n`);
}

const cmd = process.argv[2];
try {
  if (cmd === 'hash-password') await hashPassword();
  else {
    console.log('Uso: pnpm varco hash-password');
    process.exitCode = cmd ? 1 : 0;
  }
} catch (e) {
  console.error(`Errore: ${e.message}`);
  process.exit(1);
}
