import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SiteTabs } from '@/components/SiteTabs';
import { Breadcrumbs } from '@/components/ui';
import { getSite } from '@/lib/data';

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = getSite(id);
  if (!row) notFound();
  return (
    <>
      <Breadcrumbs items={[{ href: '/', label: 'Clienti' }, { href: `/clienti/${row.client.id}`, label: row.client.nome }, { label: row.site.dominio }]} />
      <p className="mb-1 text-sm text-grigio">{row.client.nome}</p>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{row.site.dominio}</h1>
      <SiteTabs siteId={id} />
      {children}
    </>
  );
}
