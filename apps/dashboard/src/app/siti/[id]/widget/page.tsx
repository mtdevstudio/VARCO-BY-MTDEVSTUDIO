import type { Metadata } from 'next';
import { getSite } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Widget' };

export default async function WidgetPage({ params }: { params: Promise<{ id: string }> }) {
  const row = getSite((await params).id);
  return (
    <section className="card" aria-labelledby="widget">
      <h2 id="widget" className="mb-2 text-lg font-bold">
        Widget di accessibilità
      </h2>
      <p className="text-sm text-grigio">
        Il widget è in arrivo nella prossima fase. Qui troverai lo snippet pronto da incollare nel sito, con la configurazione di colori, posizione e funzioni.
      </p>
      {row && (
        <p className="mt-3 text-sm">
          Chiave del sito: <code>{row.site.widget_key}</code>
        </p>
      )}
    </section>
  );
}
