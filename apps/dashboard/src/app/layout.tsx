import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { logout } from './actions';
import { Logo } from '@/components/Logo';
import { authEnabled } from '@/lib/auth-core';
import { isAuthorized } from '@/lib/session';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Varco', template: '%s — Varco' },
  description: 'Monitoraggio e miglioramento dell’accessibilità web',
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const showNav = await isAuthorized();
  return (
    <html lang="it">
      <body className="min-h-screen font-sans antialiased">
        <a href="#contenuto" className="sr-only-focusable absolute left-2 top-2 z-50 rounded bg-oro px-3 py-2 font-semibold text-navy">
          Vai al contenuto
        </a>
        <header className="bg-navy text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="flex items-center gap-3 rounded focus-visible:outline-oro">
              <Logo />
              <span className="border-l border-white/30 pl-3 text-sm font-semibold tracking-wide">Varco</span>
            </Link>
            {showNav && (
              <nav aria-label="Principale" className="flex items-center gap-4 text-sm">
                <Link href="/" className="font-medium text-white underline-offset-4 hover:underline">
                  Clienti
                </Link>
                {authEnabled() && (
                  <form action={logout}>
                    <button type="submit" className="rounded border border-white/40 px-3 py-1 font-medium hover:bg-white/10">
                      Esci
                    </button>
                  </form>
                )}
              </nav>
            )}
          </div>
        </header>
        <main id="contenuto" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 focus:outline-none">
          {children}
        </main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-sm text-grigio">
          Varco · monitoraggio e miglioramento dell’accessibilità · MTDevStudio
        </footer>
      </body>
    </html>
  );
}
