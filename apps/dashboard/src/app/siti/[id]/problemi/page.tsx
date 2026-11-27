import { ruleHelpUrl, ruleInfo } from '@varco/shared';
import type { Metadata } from 'next';
import { IssueStatusForm } from '@/components/IssueStatusForm';
import { RuleExplanation } from '@/components/RuleExplanation';
import { EmptyState, ImpactBadge, ImpactCounts, StatusBadge } from '@/components/ui';
import { screenshotsByFingerprint, siteIssueGroups, type IssueFilter } from '@/lib/data';
import { countByImpact, sectionsByRule, type IssueGroup } from '@/lib/groups';
import { fmtDateTime, plural } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Problemi' };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ stato?: string; impatto?: string; esito?: string; n?: string }> };

const STATI = ['aperto', 'risolto', 'ignorato', 'tutti'] as const;
const IMPATTI = ['tutti', 'critical', 'serious', 'moderate', 'minor'] as const;

const path = (url: string) => {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
};

function GroupCard({ g, siteId, shots, filtri }: { g: IssueGroup; siteId: string; shots: Map<string, string>; filtri: string }) {
  const shot = g.issues.map((i) => shots.get(i.fingerprint)).find(Boolean);
  const multi = g.pagine > 1;
  return (
    <li className="rounded-lg border border-bordo bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ImpactBadge impatto={g.impatto} />
        <StatusBadge stato={g.stato} />
        <span className="text-sm font-semibold">{multi ? `Presente su ${g.pagine} pagine` : path(g.issues[0]!.url)}</span>
        {multi && <span className="text-xs text-grigio">(stesso elemento del template)</span>}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="min-w-0 space-y-2">
          <code className="snippet">{g.html_snippet}</code>
          <p className="text-xs text-grigio">
            Selettore: <code className="break-all">{g.selettore}</code>
          </p>
          {g.failure_summary && (
            <details className="text-sm">
              <summary className="cursor-pointer font-medium text-[#1d4ed8] underline">Dettagli tecnici di axe</summary>
              <pre className="mt-1 whitespace-pre-wrap text-xs">{g.failure_summary}</pre>
            </details>
          )}
          <p className="text-xs text-grigio">
            Rilevato la prima volta: {fmtDateTime(g.prima_vista)} · ultima: {fmtDateTime(g.ultima_vista)}
            {g.risolto_il && g.stato === 'risolto' && <> · risolto: {fmtDateTime(g.risolto_il)}</>}
          </p>
        </div>
        {shot && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/screenshots/${shot}`}
            alt={`Screenshot dell’elemento segnalato (${g.selettore})`}
            className="max-h-40 max-w-full rounded border border-bordo object-contain lg:max-w-xs"
            loading="lazy"
          />
        )}
      </div>

      <div className="mt-3 border-t border-bordo pt-3">
        <IssueStatusForm
          siteId={siteId}
          issueIds={g.issues.map((i) => i.id)}
          stato={g.stato}
          nota={g.issues.find((i) => i.nota)?.nota}
          scope={multi ? `problema su ${g.pagine} pagine` : 'problema'}
          filtri={filtri}
        />
      </div>

      {multi && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-medium text-[#1d4ed8] underline">Mostra le {g.pagine} pagine coinvolte</summary>
          <ul className="mt-2 divide-y divide-bordo">
            {g.issues.map((i) => (
              <li key={i.id} className="space-y-2 py-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <a href={i.url} className="link break-all" target="_blank" rel="noreferrer">
                    {path(i.url)}
                    <span className="sr-only">, si apre in una nuova scheda</span>
                  </a>
                  <StatusBadge stato={i.stato} />
                  {i.occorrenze > 1 && <span className="text-xs text-grigio">{i.occorrenze} elementi uguali</span>}
                  {i.nota && <span className="text-xs text-grigio">Nota: {i.nota}</span>}
                </div>
                <IssueStatusForm siteId={siteId} issueIds={[i.id]} stato={i.stato} nota={i.nota} scope={`pagina ${path(i.url)}`} filtri={filtri} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

export default async function ProblemiPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const stato = (STATI as readonly string[]).includes(sp.stato ?? '') ? (sp.stato as IssueFilter['stato']) : 'aperto';
  const impatto = (IMPATTI as readonly string[]).includes(sp.impatto ?? '') ? (sp.impatto as IssueFilter['impatto']) : 'tutti';
  const gruppi = siteIssueGroups(id, { stato, impatto });
  const sezioni = sectionsByRule(gruppi);
  const shots = screenshotsByFingerprint(id);
  const elementi = gruppi.reduce((s, g) => s + g.issues.length, 0);
  const filtri = new URLSearchParams({ stato: stato!, impatto: impatto! }).toString();
  const ESITI: Record<string, string> = { aperto: 'riaperto', risolto: 'segnato come risolto', ignorato: 'ignorato' };
  const n = Number.parseInt(sp.n ?? '1', 10) || 1;
  const esito = sp.esito && ESITI[sp.esito] ? `Problema ${ESITI[sp.esito]}${n > 1 ? ` su ${n} pagine` : ''}.` : null;

  return (
    <div className="space-y-6">
      <div role="status" aria-live="polite">
        {esito && <p className="rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm font-semibold text-green-900">{esito}</p>}
      </div>
      <form method="get" className="card flex flex-wrap items-end gap-4" aria-label="Filtra i problemi">
        <div>
          <label htmlFor="f-stato" className="field-label">
            Stato
          </label>
          <select id="f-stato" name="stato" defaultValue={stato} className="input">
            <option value="aperto">Aperti</option>
            <option value="risolto">Risolti</option>
            <option value="ignorato">Ignorati</option>
            <option value="tutti">Tutti</option>
          </select>
        </div>
        <div>
          <label htmlFor="f-impatto" className="field-label">
            Impatto
          </label>
          <select id="f-impatto" name="impatto" defaultValue={impatto} className="input">
            <option value="tutti">Tutti</option>
            <option value="critical">Critico</option>
            <option value="serious">Grave</option>
            <option value="moderate">Moderato</option>
            <option value="minor">Lieve</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">
          Filtra
        </button>
      </form>

      <section aria-labelledby="riepilogo-problemi">
        <h2 id="riepilogo-problemi" className="mb-2 text-lg font-bold">
          {plural(gruppi.length, 'problema unico', 'problemi unici')}
          <span className="ml-2 text-sm font-normal text-grigio">({plural(elementi, 'pagina/elemento', 'pagine/elementi')} in totale)</span>
        </h2>
        <ImpactCounts counts={countByImpact(gruppi)} label="Problemi unici per impatto" />
        <p className="mt-2 text-sm text-grigio">
          Lo stesso elemento ripetuto su più pagine (es. header o footer) conta come un solo problema. Il punteggio continua a considerare ogni pagina.
        </p>
      </section>

      {sezioni.length === 0 ? (
        <EmptyState>Nessun problema con questi filtri.</EmptyState>
      ) : (
        sezioni.map((s) => {
          const info = ruleInfo(s.rule_id);
          return (
            <section key={s.rule_id} aria-labelledby={`r-${s.rule_id}`} className="card">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <ImpactBadge impatto={s.impatto} />
                <h2 id={`r-${s.rule_id}`} className="text-lg font-bold">
                  {info.titolo}
                </h2>
                <span className="text-sm text-grigio">
                  {plural(s.gruppi.length, 'problema unico', 'problemi unici')} su {plural(s.pagine, 'pagina', 'pagine')}
                </span>
              </div>
              <details className="mb-4 rounded-lg bg-panna p-3">
                <summary className="cursor-pointer font-semibold">Cosa significa e come si corregge</summary>
                <div className="mt-2">
                  <RuleExplanation ruleId={s.rule_id} helpUrl={ruleHelpUrl(s.rule_id)} />
                </div>
              </details>
              <ul className="space-y-3">
                {s.gruppi.map((g) => (
                  <GroupCard key={g.gruppo} g={g} siteId={id} shots={shots} filtri={filtri} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
