/**
 * Normalizzazione degli snippet HTML per il fingerprint delle issue.
 * Obiettivo: lo stesso elemento deve produrre lo stesso testo tra una scansione
 * e l'altra anche se cambiano spazi, ordine degli attributi o valori generati
 * (id casuali, classi CSS-in-JS, nonce, attributi dei framework…).
 */

/** Attributi sempre scartati perché dinamici o irrilevanti per l'identità. */
const DROP_ATTR = new Set([
  'style', 'nonce', 'integrity', 'crossorigin', 'srcset', 'sizes', 'loading', 'decoding',
  'fetchpriority', 'jsaction', 'jscontroller', 'jsname', 'jsmodel', 'data-ved', 'ping',
  'data-reactroot', 'data-reactid', 'data-n-head', 'data-hid', 'data-gtm', 'tabindex',
]);

/** Pattern di nomi attributo generati dai framework. */
const DROP_ATTR_PATTERN = [
  /^data-v-[0-9a-f]+$/, // Vue scoped
  /^_ng(content|host)-/, // Angular
  /^ng-/,
  /^data-astro-(cid|source)/, // Astro
  /^data-svelte-h$/,
  /^data-(styled|emotion)/,
  /^data-framer-/,
  /^data-aos/,
  /^data-wf-/, // Webflow
  /^aria-(describedby|labelledby|controls|owns|activedescendant)$/, // riferimenti a id spesso generati
];

/** Classi generate (CSS modules, styled-components, emotion, Tailwind JIT arbitrari…). */
function isGeneratedClass(c: string): boolean {
  if (/^(css|sc|jsx|svelte|astro|emotion|chakra|mui|tw)-[\w-]*$/i.test(c) && /\d/.test(c)) return true;
  if (/^_/.test(c)) return true;
  if (/__[\w-]{5,}$/.test(c)) return true; // modulo__hash
  // token misto lettere+cifre lungo ≥ 6 senza separatori: probabile hash
  if (/^[a-z0-9]{6,}$/i.test(c) && /\d/.test(c) && /[a-z]/i.test(c)) return true;
  return false;
}

/** Sostituisce nei valori i frammenti che cambiano tra un deploy e l'altro. */
function normalizeValue(name: string, value: string): string {
  let v = value.trim();
  if (name === 'href' || name === 'src' || name === 'action' || name === 'poster') {
    v = v.replace(/[?#].*$/, '');
  }
  if (name === 'class') {
    return v
      .split(/\s+/)
      .filter((c) => c && !isGeneratedClass(c))
      .sort()
      .join(' ');
  }
  return v
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '{uuid}')
    .replace(/\b(?=[a-z0-9_-]*\d)(?=[a-z0-9_-]*[a-z])[a-z0-9_-]{8,}\b/gi, '{tok}')
    .replace(/\d{3,}/g, '{n}');
}

function normalizeTag(tag: string, attrs: string): string {
  const out: [string, string][] = [];
  const re = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrs))) {
    const name = m[1]!.toLowerCase();
    if (DROP_ATTR.has(name) || DROP_ATTR_PATTERN.some((p) => p.test(name))) continue;
    const raw = m[2] ?? m[3] ?? m[4] ?? '';
    const value = normalizeValue(name, raw);
    if (name === 'class' && !value) continue;
    out.push([name, value]);
  }
  out.sort(([a], [b]) => a.localeCompare(b));
  return `<${tag.toLowerCase()}${out.map(([n, v]) => (v ? ` ${n}="${v}"` : ` ${n}`)).join('')}>`;
}

/**
 * Restituisce una versione canonica dello snippet:
 * - tag e attributi normalizzati e ordinati, attributi dinamici rimossi;
 * - tutti gli spazi bianchi eliminati (anche nel testo);
 * - commenti HTML rimossi.
 */
export function normalizeSnippet(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<([a-zA-Z][\w:-]*)((?:\s+[^>]*?)?)\s*(\/?)>/g, (_all, tag: string, attrs: string, selfClose: string) => {
      const t = normalizeTag(tag, attrs ?? '');
      return selfClose ? t.replace(/>$/, '/>') : t;
    })
    .replace(/<\/([a-zA-Z][\w:-]*)\s*>/g, (_a, tag: string) => `</${tag.toLowerCase()}>`)
    .replace(/\s+/g, '');
}
