'use client';

import { useActionState, useId, useState } from 'react';
import { setIssueStatus, type FormState } from '@/app/actions';
import { FormMessage, SubmitButton } from './forms';

/** Cambio di stato per un gruppo (tutte le pagine) o per una singola issue. */
export function IssueStatusForm({ siteId, issueIds, stato, nota, scope, filtri = '' }: {
  siteId: string;
  /** Query string dei filtri correnti, per tornare alla stessa vista. */
  filtri?: string;
  issueIds: string[];
  stato: string;
  nota?: string | null;
  /** Testo che descrive a cosa si applica, per le etichette accessibili. */
  scope: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(setIssueStatus, {});
  const id = useId();
  // Campi controllati: React 19 azzera i form dopo l'azione e la scelta andrebbe persa in caso di errore.
  const [sel, setSel] = useState(stato === 'misto' ? 'aperto' : stato);
  const [testo, setTesto] = useState(nota ?? '');
  return (
    <form action={action} className="flex flex-wrap items-end gap-2" aria-label={`Cambia stato: ${scope}`}>
      <input type="hidden" name="site_id" value={siteId} />
      <input type="hidden" name="filtri" value={filtri} />
      {issueIds.map((i) => (
        <input key={i} type="hidden" name="issue_id" value={i} />
      ))}
      <div>
        <label htmlFor={`${id}-stato`} className="field-label text-xs">
          Stato
        </label>
        <select id={`${id}-stato`} name="stato" value={sel} onChange={(e) => setSel(e.target.value)} className="input !py-1.5">
          <option value="aperto">Aperto</option>
          <option value="risolto">Risolto</option>
          <option value="ignorato">Ignorato</option>
        </select>
      </div>
      <div className="min-w-48 flex-1">
        <label htmlFor={`${id}-nota`} className="field-label text-xs">
          Nota <span className="font-normal text-grigio">(obbligatoria per “Ignorato”)</span>
        </label>
        <input id={`${id}-nota`} name="nota" value={testo} onChange={(e) => setTesto(e.target.value)} className="input !py-1.5" />
      </div>
      <SubmitButton className="btn-secondary !py-1.5" pendingLabel="Salvataggio…">
        Applica
      </SubmitButton>
      <div className="basis-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
