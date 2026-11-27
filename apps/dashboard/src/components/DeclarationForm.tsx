'use client';

import type { DichiarazioneCampi } from '@varco/shared';
import { useActionState } from 'react';
import { saveDeclaration, type FormState } from '@/app/actions';
import { FormMessage, SubmitButton } from './forms';

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {children}
      {hint && (
        <span id={`${id}-h`} className="field-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

export function DeclarationForm({ siteId, campi, testo, tipiServizio, stati }: {
  siteId: string;
  campi: DichiarazioneCampi;
  testo: string;
  tipiServizio: readonly string[];
  stati: Record<string, string>;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveDeclaration, {});
  const input = (k: keyof DichiarazioneCampi, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input id={`d-${k}`} name={k} defaultValue={String(campi[k] ?? '')} className="input" {...extra} />
  );

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="site_id" value={siteId} />

      <fieldset className="card space-y-4">
        <legend className="px-1 text-lg font-bold">Soggetto</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="d-ragione_sociale" label="Ragione sociale dell’azienda">
            {input('ragione_sociale', { autoComplete: 'organization' })}
          </Field>
          <Field id="d-partita_iva" label="Partita IVA">
            {input('partita_iva')}
          </Field>
          <Field id="d-sede" label="Sede legale">
            {input('sede', { autoComplete: 'street-address' })}
          </Field>
          <Field id="d-sito" label="Indirizzo del sito">
            {input('sito', { type: 'url' })}
          </Field>
        </div>
      </fieldset>

      <fieldset className="card space-y-4">
        <legend className="px-1 text-lg font-bold">Servizio</legend>
        <Field id="d-tipo_servizio" label="Tipo di servizio (ambito European Accessibility Act)" hint="Verifica che il servizio rientri nell’ambito del D.Lgs. 82/2022. Le microimprese che forniscono servizi possono essere escluse.">
          <select id="d-tipo_servizio" name="tipo_servizio" defaultValue={campi.tipo_servizio} className="input" aria-describedby="d-tipo_servizio-h">
            {tipiServizio.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field id="d-descrizione_servizio" label="Descrizione generale del servizio e di come funziona">
          <textarea id="d-descrizione_servizio" name="descrizione_servizio" rows={3} defaultValue={campi.descrizione_servizio} className="input" />
        </Field>
      </fieldset>

      <fieldset className="card space-y-4">
        <legend className="px-1 text-lg font-bold">Stato e valutazione</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="d-stato" label="Stato di accessibilità dichiarato dall’azienda">
            <select id="d-stato" name="stato" defaultValue={campi.stato} className="input">
              {Object.entries(stati).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field id="d-standard" label="Standard di riferimento">
            {input('standard')}
          </Field>
          <Field id="d-data_valutazione" label="Data della valutazione">
            {input('data_valutazione', { type: 'date' })}
          </Field>
        </div>
        <fieldset>
          <legend className="field-label">Metodo di valutazione</legend>
          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-2">
              <input id="d-metodo_automatico" name="metodo_automatico" type="checkbox" defaultChecked={campi.metodo_automatico} className="h-4 w-4" />
              <label htmlFor="d-metodo_automatico" className="text-sm">
                Strumenti di analisi automatica
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input id="d-metodo_manuale" name="metodo_manuale" type="checkbox" defaultChecked={campi.metodo_manuale} className="h-4 w-4" />
              <label htmlFor="d-metodo_manuale" className="text-sm">
                Verifica manuale
              </label>
            </div>
          </div>
        </fieldset>
        <Field id="d-contenuti_non_accessibili" label="Contenuti non accessibili" hint="Precompilato con i problemi unici aperti. Una voce per riga, iniziando con “- ”.">
          <textarea id="d-contenuti_non_accessibili" name="contenuti_non_accessibili" rows={6} defaultValue={campi.contenuti_non_accessibili} className="input font-mono" aria-describedby="d-contenuti_non_accessibili-h" />
        </Field>
        <Field id="d-deroghe" label="Eccezioni (facoltativo)" hint="Ad esempio contenuti di terzi non sotto il controllo dell’azienda o casi di onere sproporzionato, con la motivazione.">
          <textarea id="d-deroghe" name="deroghe" rows={2} defaultValue={campi.deroghe} className="input" aria-describedby="d-deroghe-h" />
        </Field>
        <Field id="d-alternative" label="Alternative accessibili offerte (facoltativo)">
          <textarea id="d-alternative" name="alternative" rows={2} defaultValue={campi.alternative} className="input" />
        </Field>
      </fieldset>

      <fieldset className="card space-y-4">
        <legend className="px-1 text-lg font-bold">Segnalazioni e reclami</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="d-email_contatto" label="Email per le segnalazioni">
            {input('email_contatto', { type: 'email' })}
          </Field>
          <Field id="d-telefono_contatto" label="Telefono (facoltativo)">
            {input('telefono_contatto', { type: 'tel' })}
          </Field>
          <Field id="d-tempi_risposta" label="Tempi di risposta" hint="Es. “entro 30 giorni”.">
            {input('tempi_risposta', { 'aria-describedby': 'd-tempi_risposta-h' })}
          </Field>
          <Field id="d-autorita_vigilanza" label="Autorità di vigilanza competente" hint="Da verificare con il consulente legale dell’azienda.">
            {input('autorita_vigilanza', { 'aria-describedby': 'd-autorita_vigilanza-h' })}
          </Field>
          <Field id="d-data_redazione" label="Data di redazione">
            {input('data_redazione', { type: 'date' })}
          </Field>
        </div>
      </fieldset>

      <section className="card space-y-3" aria-labelledby="d-testo-titolo">
        <h2 id="d-testo-titolo" className="text-lg font-bold">
          Testo della dichiarazione
        </h2>
        <p className="text-sm text-grigio">
          Puoi modificarlo liberamente. “Rigenera dal modulo” sostituisce il testo con quello generato dai campi qui sopra.
        </p>
        <label htmlFor="d-testo" className="sr-only">
          Testo della dichiarazione
        </label>
        <textarea id="d-testo" name="testo" rows={22} defaultValue={testo} className="input font-mono text-xs leading-relaxed" />
        <div className="flex flex-wrap gap-3">
          <SubmitButton name="azione" value="salva" pendingLabel="Salvataggio…">
            Salva bozza
          </SubmitButton>
          <SubmitButton name="azione" value="rigenera" className="btn-secondary" pendingLabel="Generazione…">
            Rigenera dal modulo e salva
          </SubmitButton>
        </div>
        <FormMessage state={state} />
      </section>
    </form>
  );
}
