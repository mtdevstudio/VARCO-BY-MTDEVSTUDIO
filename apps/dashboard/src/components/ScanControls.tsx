'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';
import { startScan, type FormState } from '@/app/actions';
import { FormMessage, SubmitButton } from './forms';

/** Pulsante "Avvia scansione". Il server non crea una seconda scansione se ce n'è già una attiva. */
export function StartScanButton({ siteId }: { siteId: string }) {
  const [state, action] = useActionState<FormState, FormData>(startScan, {});
  return (
    <form action={action}>
      <input type="hidden" name="site_id" value={siteId} />
      <SubmitButton className="btn-oro" pendingLabel="Invio…">
        Avvia scansione
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Aggiorna la pagina ogni pochi secondi finché una scansione è in coda o in corso. */
export function ScanAutoRefresh({ intervalMs = 4000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), intervalMs);
    return () => clearInterval(t);
  }, [router, intervalMs]);
  return null;
}
