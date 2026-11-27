import { NextResponse, type NextRequest } from 'next/server';
import { authEnabled, SESSION_COOKIE, verifySessionValue } from './lib/auth-core';

/** Se l'autenticazione è attiva, ogni pagina tranne /login richiede una sessione valida. */
export async function proxy(req: NextRequest) {
  if (!authEnabled()) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname === '/login') return NextResponse.next();
  if (await verifySessionValue(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith('/api/')) return new NextResponse('Non autorizzato', { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = pathname === '/' ? '' : `?da=${encodeURIComponent(pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|brand/).*)'],
};
