'use client';

import { useActionState } from 'react';
import { login, type FormState } from '../actions';
import { FormMessage, SubmitButton } from '@/components/forms';

export function LoginForm({ da }: { da: string }) {
  const [state, action] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action} className="card space-y-4">
      <input type="hidden" name="da" value={da} />
      <div>
        <label htmlFor="password" className="field-label">
          Password
        </label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input" autoFocus />
      </div>
      <SubmitButton pendingLabel="Verifica…">Accedi</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
