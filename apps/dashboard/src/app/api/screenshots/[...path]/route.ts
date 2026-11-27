import { screenshotAbsPath } from '@varco/db';
import { readFile } from 'node:fs/promises';
import { isAuthorized } from '@/lib/session';

export const dynamic = 'force-dynamic';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

/** Serve gli screenshot da VARCO_DATA_DIR/screenshots, con protezione da path traversal. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await isAuthorized())) return new Response('Non autorizzato', { status: 401 });
  const rel = (await params).path.join('/');
  const ext = rel.split('.').pop()?.toLowerCase() ?? '';
  const abs = TYPES[ext] ? screenshotAbsPath(rel) : null;
  if (!abs) return new Response('Non trovato', { status: 404 });
  try {
    const data = await readFile(abs);
    return new Response(new Uint8Array(data), {
      headers: { 'content-type': TYPES[ext]!, 'cache-control': 'private, max-age=86400, immutable' },
    });
  } catch {
    return new Response('Non trovato', { status: 404 });
  }
}
