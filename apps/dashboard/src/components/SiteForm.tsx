'use client';

import type { Site } from '@varco/db';
import { useActionState } from 'react';
import { saveSite, type FormState } from '@/app/actions';
import { FormMessage, SubmitButton } from './forms';

export function SiteForm({ clientId, site }: { clientId?: string; site?: Site }) {
  const [state, action] = useActionState<FormState, FormData>(saveSite, {});
  const p = site ? 's-modifica' : 's-nuovo';
  return (
    <form action={action} className="space-y-4">
      {site ? <input type="hidden" name="id" value={site.id} /> : <input type="hidden" name="client_id" value={clientId} />}
      <div>
        <label htmlFor={`${p}-dominio`} className="field-label">
          Dominio <span aria-hidden="true">*</span>
        </label>
        <input id={`${p}-dominio`} name="dominio" required defaultValue={site?.dominio} placeholder="esempio.it" className="input" aria-describedby={`${p}-dominio-h`} />
        <span id={`${p}-dominio-h`} className="field-hint">
          Senza percorso. Le pagine con o senza “www” sono considerate lo stesso sito.
        </span>
      </div>
      <div>
        <label htmlFor={`${p}-sitemap`} className="field-label">
          URL della sitemap
        </label>
        <input id={`${p}-sitemap`} name="sitemap_url" type="url" defaultValue={site?.sitemap_url ?? ''} className="input" aria-describedby={`${p}-sitemap-h`} />
        <span id={`${p}-sitemap-h`} className="field-hint">
          Facoltativo: se vuoto viene cercata automaticamente (robots.txt, /sitemap.xml…).
        </span>
      </div>
      <div>
        <label htmlFor={`${p}-max`} className="field-label">
          Numero massimo di pagine
        </label>
        <input id={`${p}-max`} name="max_pagine" type="number" min={1} max={500} defaultValue={site?.max_pagine ?? ''} className="input max-w-40" aria-describedby={`${p}-max-h`} />
        <span id={`${p}-max-h`} className="field-hint">
          Vuoto = valore predefinito del worker (25).
        </span>
      </div>
      <div>
        <label htmlFor={`${p}-extra`} className="field-label">
          Pagine extra da analizzare sempre
        </label>
        <textarea id={`${p}-extra`} name="pagine_extra" rows={3} defaultValue={site?.pagine_extra.join('\n')} className="input font-mono" aria-describedby={`${p}-extra-h`} />
        <span id={`${p}-extra-h`} className="field-hint">
          Una per riga: URL completi o percorsi (es. /checkout).
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input id={`${p}-attivo`} name="attivo" type="checkbox" defaultChecked={site?.attivo ?? true} className="h-4 w-4" />
        <label htmlFor={`${p}-attivo`} className="text-sm font-semibold">
          Attivo (incluso nella scansione programmata)
        </label>
      </div>
      <SubmitButton pendingLabel="Salvataggio…">{site ? 'Salva modifiche' : 'Aggiungi sito'}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
