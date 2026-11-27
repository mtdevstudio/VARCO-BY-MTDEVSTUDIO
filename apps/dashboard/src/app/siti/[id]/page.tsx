import type { Metadata } from 'next';
import Link from 'next/link';
import { ScanAutoRefresh, StartScanButton } from '@/components/ScanControls';
import { ScoreChart } from '@/components/ScoreChart';
import { EmptyState, ImpactCounts, ScoreBadge, StatusBadge } from '@/components/ui';
import { activeScan, getSite, lastCompletedScan, listScans, queuePosition, siteIssueGroups } from '@/lib/data';
import { countByImpact } from '@/lib/groups';
import { fmtDateTime, ORIGINE_IT, plural } from '@/lib/format';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getSite((await params).id)?.site.dominio ?? 'Sito' };
}

export default async function SitoPage({ params }: Props) {
  const { id } = await params;
  const attiva = activeScan(id);
  const ultima = lastCompletedScan(id);
  const scansioni = listScans(id, 30);
  const gruppiAperti = siteIssueGroups(id, { stato: 'aperto' });
  const punti = scansioni
    .filter((s) => s.stato === 'completata' && s.punteggio !== null)
    .reverse()
    .map((s) => ({ data: s.creata_il, punteggio: s.punteggio! }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-3">
        <section aria-labelledby="punteggio" className="card">
          <h2 id="punteggio" className="mb-3 text-sm font-semibold uppercase tracking-wide text-grigio">
            Punteggio attuale
          </h2>
          <ScoreBadge score={ultima?.punteggio ?? null} size="lg" />
          <p className="mt-3 text-sm text-grigio">{ultima ? `Ultima scansione: ${fmtDateTime(ultima.completata_il)}` : 'Nessuna scansione completata.'}</p>
        </section>
        <section aria-labelledby="aperti" className="card md:col-span-2">
          <h2 id="aperti" className="mb-3 text-sm font-semibold uppercase tracking-wide text-grigio">
            Problemi unici aperti: {gruppiAperti.length}
          </h2>
          <ImpactCounts counts={countByImpact(gruppiAperti)} label="Problemi unici aperti per impatto" />
          <p className="mt-3 text-sm">
            <Link href={`/siti/${id}/problemi`} className="link">
              Vedi tutti i problemi
            </Link>
          </p>
        </section>
      </div>

      <section aria-labelledby="scansione" className="card">
        <h2 id="scansione" className="mb-3 text-lg font-bold">
          Scansione
        </h2>
        {attiva ? (
          <div role="status" className="rounded-lg border border-[#b9c8f0] bg-[#eef3ff] p-4">
            <ScanAutoRefresh />
            <p className="font-semibold">
              {attiva.stato === 'in_coda'
                ? `Scansione in coda dal ${fmtDateTime(attiva.creata_il)} (posizione ${queuePosition(attiva)}).`
                : `Scansione in corso dal ${fmtDateTime(attiva.avviata_il)}.`}
            </p>
            <p className="mt-1 text-sm text-grigio">
              Non è possibile avviarne un’altra finché questa non termina. La pagina si aggiorna da sola.
              {attiva.stato === 'in_coda' && ' Assicurati che il worker sia in esecuzione.'}
            </p>
          </div>
        ) : (
          <StartScanButton siteId={id} />
        )}
      </section>

      <section aria-labelledby="andamento" className="card">
        <h2 id="andamento" className="mb-3 text-lg font-bold">
          Andamento
        </h2>
        <ScoreChart id="chart-sito" points={punti} />
      </section>

      <section aria-labelledby="storico" className="card">
        <h2 id="storico" className="mb-3 text-lg font-bold">
          Storico scansioni
        </h2>
        {scansioni.length === 0 ? (
          <EmptyState>Ancora nessuna scansione.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <caption className="sr-only">Storico delle scansioni</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Stato</th>
                  <th scope="col">Punteggio</th>
                  <th scope="col">Pagine</th>
                  <th scope="col">Origine</th>
                </tr>
              </thead>
              <tbody>
                {scansioni.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/siti/${id}/scansioni/${s.id}`} className="link">
                        {fmtDateTime(s.creata_il)}
                      </Link>
                    </td>
                    <td>
                      <StatusBadge stato={s.stato} tipo="scan" />
                      {s.errore && <span className="mt-1 block text-xs text-[#8a1c13]">{s.errore}</span>}
                    </td>
                    <td>
                      <ScoreBadge score={s.punteggio} />
                    </td>
                    <td>
                      {plural(s.pagine_analizzate, 'analizzata', 'analizzate')}
                      {s.pagine_fallite > 0 && `, ${s.pagine_fallite} in errore`}
                      {s.pagine_escluse > 0 && `, ${s.pagine_escluse} escluse per il limite`}
                    </td>
                    <td>{ORIGINE_IT[s.origine] ?? s.origine}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
