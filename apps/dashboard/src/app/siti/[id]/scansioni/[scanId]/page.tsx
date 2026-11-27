import { ruleInfo } from '@varco/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ImpactBadge, ScoreBadge, StatusBadge } from '@/components/ui';
import { getScan, listScanPages } from '@/lib/data';
import { fmtDateTime } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dettaglio scansione' };

export default async function ScanPage({ params }: { params: Promise<{ id: string; scanId: string }> }) {
  const { id, scanId } = await params;
  const scan = getScan(scanId);
  if (!scan || scan.site_id !== id) notFound();
  const pagine = listScanPages(scanId);
  const durata = scan.avviata_il && scan.completata_il ? Math.round((Date.parse(scan.completata_il) - Date.parse(scan.avviata_il)) / 1000) : null;

  return (
    <div className="space-y-6">
      <section className="card" aria-labelledby="dati-scan">
        <h2 id="dati-scan" className="mb-3 text-lg font-bold">
          Scansione del {fmtDateTime(scan.creata_il)}
        </h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-grigio">Stato</dt>
            <dd>
              <StatusBadge stato={scan.stato} tipo="scan" />
            </dd>
          </div>
          <div>
            <dt className="text-grigio">Punteggio</dt>
            <dd>
              <ScoreBadge score={scan.punteggio} />
            </dd>
          </div>
          <div>
            <dt className="text-grigio">Pagine</dt>
            <dd>
              {scan.pagine_analizzate} analizzate, {scan.pagine_fallite} in errore, {scan.pagine_escluse} escluse
            </dd>
          </div>
          <div>
            <dt className="text-grigio">Durata</dt>
            <dd>{durata !== null ? `${durata} s` : '—'}</dd>
          </div>
        </dl>
        {scan.errore && <p className="mt-3 text-sm text-[#8a1c13]">{scan.errore}</p>}
        {scan.screenshot_eliminati && <p className="mt-3 text-sm text-grigio">Gli screenshot di questa scansione sono stati eliminati (retention).</p>}
      </section>

      <section className="card" aria-labelledby="pagine-scan">
        <h2 id="pagine-scan" className="mb-3 text-lg font-bold">
          Pagine analizzate
        </h2>
        <div className="overflow-x-auto">
          <table className="table">
            <caption className="sr-only">Pagine della scansione</caption>
            <thead>
              <tr>
                <th scope="col">Pagina</th>
                <th scope="col">Punteggio</th>
                <th scope="col">Regole violate</th>
              </tr>
            </thead>
            <tbody>
              {pagine.map((p) => (
                <tr key={p.id}>
                  <td className="break-all">
                    <a href={p.url} className="link" target="_blank" rel="noreferrer">
                      {p.url}
                      <span className="sr-only">, si apre in una nuova scheda</span>
                    </a>
                    {p.errore && <span className="mt-1 block text-xs text-[#8a1c13]">Errore: {p.errore}</span>}
                  </td>
                  <td>{p.stato === 'ok' ? <ScoreBadge score={p.punteggio} /> : <StatusBadge stato="errore" tipo="scan" />}</td>
                  <td>
                    {p.violazioni.length === 0 ? (
                      p.stato === 'ok' ? 'Nessuna' : '—'
                    ) : (
                      <ul className="space-y-1">
                        {p.violazioni.map((v) => (
                          <li key={v.rule_id} className="flex flex-wrap items-center gap-2">
                            <ImpactBadge impatto={v.impatto} />
                            <span>
                              {ruleInfo(v.rule_id, v).titolo} ({v.nodi.length})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
