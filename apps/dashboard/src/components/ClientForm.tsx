'use client';

import { useActionState } from 'react';
import { saveClient, type FormState } from '@/app/actions';
import { FormMessage, SubmitButton } from './forms';

export function ClientForm({ client }: { client?: { id: string; nome: string; email: string | null; note: string | null } }) {
  const [state, action] = useActionState<FormState, FormData>(saveClient, {});
  const p = client ? `c-${client.id.slice(0, 6)}` : 'c-nuovo';
  return (
    <form action={action} className="space-y-4">
      {client && <input type="hidden" name="id" value={client.id} />}
      <div>
        <label htmlFor={`${p}-nome`} className="field-label">
          Nome <span aria-hidden="true">*</span>
        </label>
        <input id={`${p}-nome`} name="nome" required defaultValue={client?.nome} className="input" autoComplete="organization" />
      </div>
      <div>
        <label htmlFor={`${p}-email`} className="field-label">
          Email
        </label>
        <input id={`${p}-email`} name="email" type="email" defaultValue={client?.email ?? ''} className="input" autoComplete="email" />
      </div>
      <div>
        <label htmlFor={`${p}-note`} className="field-label">
          Note
        </label>
        <textarea id={`${p}-note`} name="note" rows={3} defaultValue={client?.note ?? ''} className="input" />
      </div>
      <SubmitButton pendingLabel="Salvataggio…">{client ? 'Salva modifiche' : 'Crea cliente'}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
