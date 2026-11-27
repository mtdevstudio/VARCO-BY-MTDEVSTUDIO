import { fmtDateTime, fmtShortDate } from '@/lib/format';

export interface ScorePoint {
  data: string;
  punteggio: number;
}

/**
 * Andamento del punteggio in SVG puro (nessuna libreria).
 * Accessibile: role="img" con descrizione testuale + tabella dati equivalente.
 */
export function ScoreChart({ points, id, title = 'Andamento del punteggio', compact = false }: {
  points: ScorePoint[];
  id: string;
  title?: string;
  compact?: boolean;
}) {
  if (points.length === 0) return <p className="text-grigio">Nessuna scansione completata.</p>;
  const W = 640;
  const H = compact ? 160 : 220;
  const pad = { l: 36, r: 16, t: 14, b: 28 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length === 1 ? iw / 2 : (i * iw) / (points.length - 1));
  const y = (v: number) => pad.t + ih - (v / 100) * ih;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.punteggio).toFixed(1)}`).join(' ');
  const first = points[0]!;
  const last = points.at(-1)!;
  const desc =
    points.length === 1
      ? `Una scansione: punteggio ${last.punteggio} su 100.`
      : `${points.length} scansioni dal ${fmtShortDate(first.data)} al ${fmtShortDate(last.data)}: punteggio da ${first.punteggio} a ${last.punteggio} su 100.`;
  const labelEvery = Math.max(1, Math.ceil(points.length / 8));

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t ${id}-d`} className="h-auto w-full">
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>{desc}</desc>
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#d6d3cb" strokeDasharray={v % 50 ? '3 4' : undefined} />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#4a5263">
              {v}
            </text>
          </g>
        ))}
        <path d={path} fill="none" stroke="#0a0f1f" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.punteggio)} r="4" fill="#f7b828" stroke="#0a0f1f" strokeWidth="1.5" />
            {i % labelEvery === 0 || i === points.length - 1 ? (
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#4a5263">
                {fmtShortDate(p.data)}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-medium text-[#1d4ed8] underline">Dati del grafico in tabella</summary>
        <table className="table mt-2">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Punteggio</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p, i) => (
              <tr key={i}>
                <td>{fmtDateTime(p.data)}</td>
                <td>{p.punteggio}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
