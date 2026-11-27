/** Estensioni di file che il crawler non deve visitare. */
const FILE_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'csv', 'txt', 'rtf',
  'zip', 'rar', '7z', 'gz', 'tar', 'dmg', 'exe', 'apk',
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'ico', 'bmp', 'tif', 'tiff', 'heic',
  'mp3', 'wav', 'ogg', 'm4a', 'mp4', 'webm', 'mov', 'avi', 'mkv',
  'css', 'js', 'mjs', 'json', 'xml', 'rss', 'atom', 'woff', 'woff2', 'ttf', 'otf', 'eot',
]);

/** Parametri di tracciamento rimossi durante la normalizzazione. */
const TRACKING_PARAM = /^(utm_\w+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|_ga|_gl|ref|yclid)$/i;

/** Host senza "www." e in minuscolo: www.esempio.it e esempio.it sono lo stesso sito. */
export function bareHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, '');
}

/** Accetta "esempio.it", "https://esempio.it/x" ecc. e restituisce l'URL della home. */
export function siteRootUrl(dominio: string): string {
  const withScheme = /^https?:\/\//i.test(dominio) ? dominio : `https://${dominio}`;
  const u = new URL(withScheme);
  return `${u.protocol}//${u.host}/`;
}

/**
 * Normalizza un URL per confronti e deduplicazione:
 * host minuscolo, niente hash, niente credenziali, niente parametri di tracciamento,
 * query ordinata, niente slash finale (tranne la radice), porta di default rimossa.
 * Il www e lo schema restano com'erano: l'URL deve restare visitabile.
 * Restituisce null se l'URL non è http(s) valido.
 */
export function normalizeUrl(input: string, base?: string): string | null {
  let u: URL;
  try {
    u = new URL(input, base);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  u.hash = '';
  u.username = '';
  u.password = '';
  u.hostname = u.hostname.toLowerCase();
  if ((u.protocol === 'https:' && u.port === '443') || (u.protocol === 'http:' && u.port === '80')) u.port = '';
  const params = [...u.searchParams.entries()]
    .filter(([k]) => !TRACKING_PARAM.test(k))
    .sort(([a], [b]) => a.localeCompare(b));
  u.search = '';
  for (const [k, v] of params) u.searchParams.append(k, v);
  let path = u.pathname.replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  u.pathname = path;
  return `${u.protocol}//${u.host}${u.pathname}${u.search}`;
}

/** true se l'URL appartiene allo stesso sito (www incluso/escluso). */
export function isSameSite(url: string, rootUrl: string): boolean {
  try {
    return bareHost(new URL(url).hostname) === bareHost(new URL(rootUrl).hostname);
  } catch {
    return false;
  }
}

/** true se il percorso termina con un'estensione di file da ignorare. */
export function isFileUrl(url: string): boolean {
  try {
    const last = new URL(url).pathname.split('/').pop() ?? '';
    const dot = last.lastIndexOf('.');
    if (dot < 0) return false;
    return FILE_EXTENSIONS.has(last.slice(dot + 1).toLowerCase());
  } catch {
    return true;
  }
}
