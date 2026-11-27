import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { deleteClient } from '@/app/actions';
import { ClientForm } from '@/components/ClientForm';
import { SiteForm } from '@/components/SiteForm';
import { Breadcrumbs, EmptyState, PageTitle, ScoreBadge } from '@/components/ui';
import { getClient, listSitesForClient } from '@/lib/data';
import { fmtDateTime } from '@/lib/format';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = getClient((await params).id);
  return { title: c?.nome ?? 'Cliente' };
}

export default async function ClientePage({ params }: Props) {
  const { id } = await params;
  const cliente = getClient(id);
  if (!cliente) notFound();
  const siti = listSitesForClient(id);

  return (
    <>
      <Breadcrumbs items={[{ href: '/', label: 'Clienti' }, { label: cliente.nome }]} />
      <PageTitle>{cliente.nome}</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="siti">
          <h2 id="siti" className="mb-3 text-lg font-bold">
            Siti
          </h2>
          {siti.length === 0 ? (
            <EmptyState>Nessun sito per questo cliente.</EmptyState>
          ) : (
            <table className="table card !p-0">
              <caption className="sr-only">Siti di {cliente.nome}</caption>
              <thead>
                <tr>
                  <th scope="col">Dominio</th>
                  <th scope="col">Punteggio</th>
                  <th scope="col">Problemi aperti</th>
                  <th scope="col">Ultima scansione</th>
                </tr>
              </thead>
              <tbody>
                {siti.map(({ site, punteggio, ultima, aperti }) => (
                  <tr key={site.id}>
                    <td>
                      <Link href={`/siti/${site.id}`} className="link">
                        {site.dominio}
                      </Link>
                      {!site.attivo && <span className="ml-2 text-xs text-grigio">(disattivato)</span>}
                    </td>
                    <td>
                      <ScoreBadge score={punteggio} />
                    </td>
                    <td>{aperti}</td>
                    <td>{fmtDateTime(ultima)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <section aria-labelledby="nuovo-sito" className="card mt-6">
            <h2 id="nuovo-sito" className="mb-4 text-lg font-bold">
              Aggiungi un sito
            </h2>
            <SiteForm clientId={cliente.id} />
          </section>
        </section>
        <aside aria-labelledby="dati-cliente" className="space-y-6">
          <section className="card">
            <h2 id="dati-cliente" className="mb-4 text-lg font-bold">
              Dati del cliente
            </h2>
            <ClientForm client={cliente} />
          </section>
          <section className="card" aria-labelledby="elimina-cliente">
            <h2 id="elimina-cliente" className="mb-2 text-lg font-bold">
              Elimina cliente
            </h2>
            <p className="mb-3 text-sm text-grigio">Elimina il cliente con tutti i suoi siti, scansioni e problemi. L’operazione non è reversibile.</p>
            <form action={deleteClient} className="space-y-3">
              <input type="hidden" name="id" value={cliente.id} />
              <div className="flex items-start gap-2">
                <input id="conferma-elimina-cliente" type="checkbox" required className="mt-1 h-4 w-4" />
                <label htmlFor="conferma-elimina-cliente" className="text-sm">
                  Confermo di voler eliminare {cliente.nome}
                </label>
              </div>
              <button type="submit" className="btn-danger">
                Elimina definitivamente
              </button>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}
