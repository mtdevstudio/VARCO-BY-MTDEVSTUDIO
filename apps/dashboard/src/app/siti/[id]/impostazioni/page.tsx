import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { deleteSite } from '@/app/actions';
import { SiteForm } from '@/components/SiteForm';
import { getSite } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Impostazioni del sito' };

export default async function ImpostazioniPage({ params }: { params: Promise<{ id: string }> }) {
  const row = getSite((await params).id);
  if (!row) notFound();
  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <section className="card" aria-labelledby="imp-sito">
        <h2 id="imp-sito" className="mb-4 text-lg font-bold">
          Impostazioni
        </h2>
        <SiteForm site={row.site} />
      </section>
      <section className="card h-fit" aria-labelledby="elimina-sito">
        <h2 id="elimina-sito" className="mb-2 text-lg font-bold">
          Elimina sito
        </h2>
        <p className="mb-3 text-sm text-grigio">Elimina il sito con tutte le scansioni e i problemi registrati. L’operazione non è reversibile.</p>
        <form action={deleteSite} className="space-y-3">
          <input type="hidden" name="id" value={row.site.id} />
          <div className="flex items-start gap-2">
            <input id="conferma-elimina-sito" type="checkbox" required className="mt-1 h-4 w-4" />
            <label htmlFor="conferma-elimina-sito" className="text-sm">
              Confermo di voler eliminare {row.site.dominio}
            </label>
          </div>
          <button type="submit" className="btn-danger">
            Elimina definitivamente
          </button>
        </form>
      </section>
    </div>
  );
}
