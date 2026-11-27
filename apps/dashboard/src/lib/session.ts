import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authEnabled, SESSION_COOKIE, verifySessionValue } from './auth-core';

/** Da chiamare all'inizio di ogni server action e route handler (difesa in profondità oltre al proxy). */
export async function requireAuth(): Promise<void> {
  if (!authEnabled()) return;
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await verifySessionValue(value))) redirect('/login');
}

export async function isAuthorized(): Promise<boolean> {
  if (!authEnabled()) return true;
  return verifySessionValue((await cookies()).get(SESSION_COOKIE)?.value);
}
