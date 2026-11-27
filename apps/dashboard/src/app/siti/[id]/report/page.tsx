import type { Metadata } from 'next';
import { defaultPeriod, isValidDay } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Report' };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ da?: string; a?: string }> };

export default async function ReportPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const def = defaultPeriod();
  const da = isValidDay(sp.da) ? sp.da : def.da;
  const a = isValidDay(sp.a) ? sp.a : def.a;
  const qs = new URLSearchParams({ da, a });

  return (
    <div className="space-y-6">
      <section className="card" aria-labelledby="report-periodo">
        <h2 id="report-periodo" className="mb-1 text-lg font-bold">
          Report PDF per il cliente
        </h2>
        <p className="mb-4 text-sm text-grigio">
          Riepilogo con problemi unici aperti, punteggio, andamento e problemi risolti nel periodo scelto. Predefinito: ultimo mese.
        </p>
        <form method="get" className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="r-da" className="field-label">
              Dal
            </label>
            <input id="r-da" name="da" type="date" defaultValue={da} className="input" required />
          </div>
          <div>
            <label htmlFor="r-a" className="field-label">
              Al
            </label>
            <input id="r-a" name="a" type="date" defaultValue={a} className="input" required />
          </div>
          <button type="submit" className="btn-secondary">
            Aggiorna periodo
          </button>
        </form>
      </section>

      <section className="card" aria-labelledby="report-azioni">
        <h2 id="report-azioni" className="mb-3 text-lg font-bold">
          Periodo selezionato: {new Date(`${da}T12:00:00Z`).toLocaleDateString('it-IT')} – {new Date(`${a}T12:00:00Z`).toLocaleDateString('it-IT')}
        </h2>
        <div className="flex flex-wrap gap-3">
          <a href={`/api/report/${id}?${qs}`} className="btn-oro">
            Scarica il PDF
          </a>
          <a href={`/api/report/${id}?${qs}&formato=html`} className="btn-secondary" target="_blank" rel="noreferrer">
            Anteprima<span className="sr-only">, si apre in una nuova scheda</span>
          </a>
        </div>
        <p className="mt-3 text-sm text-grigio">La generazione del PDF richiede qualche secondo.</p>
      </section>
    </div>
  );
}
