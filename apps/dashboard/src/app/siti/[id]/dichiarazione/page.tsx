import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DeclarationForm } from '@/components/DeclarationForm';
import { getSite, lastCompletedScan, siteIssueGroups } from '@/lib/data';
import { campiPredefiniti, generaDichiarazione, STATI_DICHIARAZIONE, TIPI_SERVIZIO } from '@/lib/dichiarazione';
import { fmtDateTime, isoDay } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dichiarazione di accessibilità' };

export default async function DichiarazionePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = getSite(id);
  if (!row) notFound();
  const salvata = row.site.dichiarazione;
  const ultima = lastCompletedScan(id);
  const campi =
    salvata?.campi ??
    campiPredefiniti({
      ragioneSociale: row.client.nome,
      email: row.client.email,
      sito: /^https?:\/\//.test(row.site.dominio) ? row.site.dominio : `https://${row.site.dominio}`,
      dataValutazione: ultima?.completata_il ? isoDay(new Date(ultima.completata_il)) : null,
      gruppiAperti: siteIssueGroups(id, { stato: 'aperto' }),
      oggi: isoDay(new Date()),
    });
  const testo = salvata?.testo ?? generaDichiarazione(campi);

  return (
    <div className="space-y-6">
      <div role="note" className="rounded-xl border-2 border-[#7a3f00] bg-[#fff4e5] p-4">
        <p className="font-bold">Bozza, non costituisce consulenza legale.</p>
        <p className="mt-1 text-sm">
          Modello pensato per aziende private che rientrano nell’ambito dell’European Accessibility Act (D.Lgs. 82/2022). Il testo va verificato e adattato con il consulente dell’azienda prima della pubblicazione.
        </p>
      </div>
      {salvata && <p className="text-sm text-grigio">Ultimo salvataggio: {fmtDateTime(salvata.aggiornata_il)}</p>}
      <div className="flex flex-wrap gap-3">
        <a href={`/siti/${id}/dichiarazione/export?formato=html`} className="btn-secondary">
          Scarica HTML
        </a>
        <a href={`/siti/${id}/dichiarazione/export?formato=md`} className="btn-secondary">
          Scarica testo (Markdown)
        </a>
      </div>
      <DeclarationForm siteId={id} campi={campi} testo={testo} tipiServizio={TIPI_SERVIZIO} stati={STATI_DICHIARAZIONE} />
    </div>
  );
}
