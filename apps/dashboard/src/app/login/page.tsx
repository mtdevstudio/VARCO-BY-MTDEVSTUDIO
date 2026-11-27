import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from './LoginForm';
import { authEnabled } from '@/lib/auth-core';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Accesso' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ da?: string }> }) {
  if (!authEnabled()) redirect('/');
  const { da } = await searchParams;
  return (
    <div className="mx-auto mt-8 max-w-sm">
      <h1 className="mb-6 text-2xl font-bold">Accedi a Varco</h1>
      <LoginForm da={da ?? '/'} />
    </div>
  );
}
