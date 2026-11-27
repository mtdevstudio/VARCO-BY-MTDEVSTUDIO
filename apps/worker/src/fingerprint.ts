import { createHash } from 'node:crypto';
import { normalizeSnippet, normalizeUrl } from '@varco/shared';

/**
 * Identità stabile di una issue tra una scansione e l'altra:
 * sha256(rule_id | url normalizzato | snippet HTML normalizzato), primi 32 caratteri hex.
 * Il selettore NON fa parte del fingerprint perché cambia facilmente (nth-child, id generati).
 */
export function issueFingerprint(ruleId: string, url: string, html: string): string {
  const u = normalizeUrl(url) ?? url;
  return createHash('sha256').update(`${ruleId}|${u}|${normalizeSnippet(html)}`).digest('hex').slice(0, 32);
}
