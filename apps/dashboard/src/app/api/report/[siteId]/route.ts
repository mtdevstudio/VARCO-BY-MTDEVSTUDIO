import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { reportData, screenshotsByFingerprint } from '@/lib/data';
import { defaultPeriod, isValidDay, isoDay, romeDayEndIso, romeDayStartIso } from '@/lib/format';
import { renderReportHtml } from '@/lib/report/html';
import { htmlToPdf } from '@/lib/report/pdf';
import { isAuthorized } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** GET /api/report/<siteId>?da=YYYY-MM-DD&a=YYYY-MM-DD&formato=pdf|html */
export async function GET(req: Request, { params }: { params: Promise<{ siteId: string }> }) {
  if (!(await isAuthorized())) return new Response('Non autorizzato', { status: 401 });
  const { siteId } = await params;
  const q = new URL(req.url).searchParams;
  const def = defaultPeriod();
  let da = isValidDay(q.get('da') ?? undefined) ? q.get('da')! : def.da;
  let a = isValidDay(q.get('a') ?? undefined) ? q.get('a')! : def.a;
  if (da > a) [da, a] = [a, da];

  const data = reportData(siteId, romeDayStartIso(da), romeDayEndIso(a));
  if (!data) return new Response('Sito non trovato', { status: 404 });

  const logoPath = join(process.cwd(), 'public', 'brand', 'logo.svg');
  const logoSvg = existsSync(logoPath) ? readFileSync(logoPath, 'utf8') : null;
  const html = renderReportHtml(data, screenshotsByFingerprint(siteId), { generatoIl: new Date(), logoSvg });

  if (q.get('formato') === 'html') {
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  const pdf = await htmlToPdf(html, `Report di accessibilità · ${data.site.dominio} · ${da} – ${a}`);
  const nome = `report-accessibilita-${data.site.dominio.replace(/[^a-z0-9.-]/gi, '_')}-${isoDay(new Date())}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `${q.get('download') === '0' ? 'inline' : 'attachment'}; filename="${nome}"`,
    },
  });
}
