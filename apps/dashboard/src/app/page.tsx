import Link from 'next/link';
import { ClientForm } from '@/components/ClientForm';
import { EmptyState, PageTitle } from '@/components/ui';
import { listClients } from '@/lib/data';
import { plural } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default function ClientiPage() {
  const clienti = listClients();
  return (
    <>
      <PageTitle>Clienti</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="elenco-clienti">
          <h2 id="elenco-clienti" className="sr-only">
            Elenco clienti
          </h2>
          {clienti.length === 0 ? (
            <EmptyState>Nessun cliente. Crea il primo con il modulo qui accanto.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {clienti.map((c) => (
                <li key={c.id} className="card flex items-center justify-between gap-4">
                  <div>
                    <Link href={`/clienti/${c.id}`} className="link text-lg">
                      {c.nome}
                    </Link>
                    {c.email && <p className="text-sm text-grigio">{c.email}</p>}
                  </div>
                  <span className="text-sm text-grigio">{plural(c.siti, 'sito', 'siti')}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="nuovo-cliente" className="card h-fit">
          <h2 id="nuovo-cliente" className="mb-4 text-lg font-bold">
            Nuovo cliente
          </h2>
          <ClientForm />
        </section>
      </div>
    </>
  );
}
