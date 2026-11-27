'use client';

import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';
import type { FormState } from '@/app/actions';

export function SubmitButton({ children, className = 'btn-primary', pendingLabel, name, value }: {
  children: ReactNode;
  className?: string;
  pendingLabel?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending} name={name} value={value}>
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/** Messaggio di esito di un form, annunciato dai lettori di schermo. */
export function FormMessage({ state }: { state: FormState | undefined }) {
  return (
    <div aria-live="polite" role="status" className="min-h-0">
      {state?.errore && <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">{state.errore}</p>}
      {state?.messaggio && <p className="mt-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900">{state.messaggio}</p>}
    </div>
  );
}
