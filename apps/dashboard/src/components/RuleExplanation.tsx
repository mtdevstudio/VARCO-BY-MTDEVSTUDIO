import { ruleInfo } from '@varco/shared';

export function RuleExplanation({ ruleId, aiuto, descrizione, helpUrl }: { ruleId: string; aiuto?: string; descrizione?: string; helpUrl?: string }) {
  const r = ruleInfo(ruleId, { aiuto, descrizione });
  return (
    <div className="space-y-2 text-sm">
      <p>
        <strong>Cosa significa.</strong> {r.significato}
      </p>
      <p>
        <strong>Come si corregge.</strong> {r.correzione}
      </p>
      {r.esempio && (
        <div>
          <p className="mb-1 font-semibold">Esempio</p>
          <code className="snippet">{r.esempio}</code>
        </div>
      )}
      <p className="text-grigio">
        {r.wcag && <>Riferimento: {r.wcag}. </>}
        Regola axe: <code>{ruleId}</code>
        {helpUrl && (
          <>
            {' · '}
            <a href={helpUrl} className="link" target="_blank" rel="noreferrer">
              Documentazione (in inglese)<span className="sr-only">, si apre in una nuova scheda</span>
            </a>
          </>
        )}
      </p>
    </div>
  );
}
