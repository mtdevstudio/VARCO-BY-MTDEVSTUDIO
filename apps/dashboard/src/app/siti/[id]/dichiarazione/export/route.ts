import { getSite, lastCompletedScan, siteIssueGroups } from '@/lib/data';
import { campiPredefiniti, generaDichiarazione } from '@/lib/dichiarazione';
import { isoDay } from '@/lib/format';
import { markdownToHtml } from '@/lib/markdown';
import { isAuthorized } from '@/lib/session';

export const dynamic = 'force-dynamic';

const AVVISO = 'BOZZA — non costituisce consulenza legale. Rimuovi questa riga dopo la verifica.';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthorized())) return new Response('Non autorizzato', { status: 401 });
  const { id } = await params;
  const row = getSite(id);
  if (!row) return new Response('Non trovato', { status: 404 });
  const testo =
    row.site.dichiarazione?.testo ??
    generaDichiarazione(
      campiPredefiniti({
        ragioneSociale: row.client.nome,
        email: row.client.email,
        sito: `https://${row.site.dominio}`,
        dataValutazione: lastCompletedScan(id)?.completata_il?.slice(0, 10) ?? null,
        gruppiAperti: siteIssueGroups(id, { stato: 'aperto' }),
        oggi: isoDay(new Date()),
      }),
    );
  const base = `dichiarazione-accessibilita-${row.site.dominio.replace(/[^a-z0-9.-]/gi, '_')}`;
  if (new URL(req.url).searchParams.get('formato') === 'md') {
    return new Response(`<!-- ${AVVISO} -->\n\n${testo}\n`, {
      headers: { 'content-type': 'text/markdown; charset=utf-8', 'content-disposition': `attachment; filename="${base}.md"` },
    });
  }
  const html = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dichiarazione di accessibilità</title></head>
<body>
<!-- ${AVVISO} -->
${markdownToHtml(testo)}
</body></html>
`;
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'content-disposition': `attachment; filename="${base}.html"` },
  });
}
