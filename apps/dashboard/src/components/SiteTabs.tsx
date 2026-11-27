'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function SiteTabs({ siteId }: { siteId: string }) {
  const path = usePathname();
  const base = `/siti/${siteId}`;
  const tabs = [
    { href: base, label: 'Panoramica' },
    { href: `${base}/problemi`, label: 'Problemi' },
    { href: `${base}/report`, label: 'Report' },
    { href: `${base}/dichiarazione`, label: 'Dichiarazione' },
    { href: `${base}/widget`, label: 'Widget' },
    { href: `${base}/impostazioni`, label: 'Impostazioni' },
  ];
  return (
    <nav aria-label="Sezioni del sito" className="mb-6 border-b border-bordo">
      <ul className="-mb-px flex flex-wrap gap-1">
        {tabs.map((t) => {
          const active = t.href === base ? path === base || path.startsWith(`${base}/scansioni`) : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-block rounded-t-lg border-b-4 px-4 py-2 text-sm font-semibold ${
                  active ? 'border-navy text-navy' : 'border-transparent text-grigio hover:border-bordo hover:text-inchiostro'
                }`}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
