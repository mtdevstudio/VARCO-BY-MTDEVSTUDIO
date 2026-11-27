import { IMPACTS, scoreLabel, type Impact } from '@varco/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { IMPATTO_IT, STATO_ISSUE_IT, STATO_SCAN_IT } from '@/lib/format';

const IMPACT_STYLE: Record<Impact, string> = {
  critical: 'bg-[#fde2e1] text-[#8a1c13] border-[#f3b2ae]',
  serious: 'bg-[#ffe8cc] text-[#7a3f00] border-[#f5c58c]',
  moderate: 'bg-[#fff4bf] text-[#5c4700] border-[#e8d47a]',
  minor: 'bg-[#e3e8f0] text-[#2f3a52] border-[#c3ccdb]',
};

export function ImpactBadge({ impatto }: { impatto: Impact }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${IMPACT_STYLE[impatto]}`}>
      {IMPATTO_IT[impatto]}
    </span>
  );
}

const STATO_STYLE: Record<string, string> = {
  aperto: 'bg-[#fde2e1] text-[#8a1c13]',
  risolto: 'bg-[#dcf3e3] text-[#14532d]',
  ignorato: 'bg-[#e6e6e6] text-[#333]',
  misto: 'bg-[#fff4bf] text-[#5c4700]',
  in_coda: 'bg-[#e3e8f0] text-[#2f3a52]',
  in_corso: 'bg-[#dbe7ff] text-[#1e3a8a]',
  completata: 'bg-[#dcf3e3] text-[#14532d]',
  errore: 'bg-[#fde2e1] text-[#8a1c13]',
};

export function StatusBadge({ stato, tipo = 'issue' }: { stato: string; tipo?: 'issue' | 'scan' }) {
  const label = (tipo === 'scan' ? STATO_SCAN_IT : STATO_ISSUE_IT)[stato] ?? stato;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${STATO_STYLE[stato] ?? ''}`}>{label}</span>;
}

function scoreColor(score: number) {
  if (score >= 90) return 'bg-[#dcf3e3] text-[#14532d] border-[#9fd5b0]';
  if (score >= 70) return 'bg-[#fff4bf] text-[#5c4700] border-[#e8d47a]';
  if (score >= 50) return 'bg-[#ffe8cc] text-[#7a3f00] border-[#f5c58c]';
  return 'bg-[#fde2e1] text-[#8a1c13] border-[#f3b2ae]';
}

export function ScoreBadge({ score, size = 'md' }: { score: number | null; size?: 'md' | 'lg' }) {
  if (score === null || score === undefined) return <span className="text-grigio">n/d</span>;
  const big = size === 'lg';
  return (
    <span className={`inline-flex items-baseline gap-1 rounded-lg border font-bold ${scoreColor(score)} ${big ? 'px-4 py-2 text-4xl' : 'px-2 py-0.5 text-sm'}`}>
      {score}
      <span className={big ? 'text-base font-semibold' : 'sr-only'}>/ 100 · {scoreLabel(score)}</span>
      {!big && <span className="sr-only"> su 100, {scoreLabel(score)}</span>}
    </span>
  );
}

export function ImpactCounts({ counts, label }: { counts: Record<Impact, number>; label: string }) {
  return (
    <dl className="flex flex-wrap gap-2" aria-label={label}>
      {IMPACTS.map((i) => (
        <div key={i} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 ${IMPACT_STYLE[i]}`}>
          <dt className="text-xs font-semibold">{IMPATTO_IT[i]}</dt>
          <dd className="text-lg font-bold">{counts[i]}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface Crumb {
  href?: string;
  label: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Percorso" className="mb-4 text-sm">
      <ol className="flex flex-wrap items-center gap-1 text-grigio">
        {items.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden="true">/</span>}
            {c.href ? (
              <Link className="link" href={c.href}>
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-semibold text-inchiostro">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{children}</h1>
      {actions}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-bordo bg-white/60 p-6 text-center text-grigio">{children}</p>;
}
