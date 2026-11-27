import { IMPACTS, type Impact } from '@varco/shared';

/** Issue minima necessaria per il raggruppamento (riga della tabella issues). */
export interface IssueRow {
  id: string;
  fingerprint: string;
  gruppo: string | null;
  rule_id: string;
  impatto: Impact;
  selettore: string;
  url: string;
  html_snippet: string;
  failure_summary: string | null;
  occorrenze: number;
  prima_vista: string;
  ultima_vista: string;
  stato: 'aperto' | 'risolto' | 'ignorato';
  nota: string | null;
  risolto_il: string | null;
}

export type GroupStato = IssueRow['stato'] | 'misto';

/**
 * Un "problema unico": stessa regola + stesso elemento (snippet normalizzato),
 * eventualmente presente su più pagine (es. footer o header del template).
 */
export interface IssueGroup {
  gruppo: string;
  rule_id: string;
  impatto: Impact;
  html_snippet: string;
  selettore: string;
  failure_summary: string | null;
  stato: GroupStato;
  prima_vista: string;
  ultima_vista: string;
  risolto_il: string | null;
  issues: IssueRow[];
  /** Numero di pagine distinte su cui compare. */
  pagine: number;
}

export interface RuleSection {
  rule_id: string;
  impatto: Impact;
  gruppi: IssueGroup[];
  pagine: number;
}

const impactRank = (i: Impact) => IMPACTS.indexOf(i);

function groupState(issues: IssueRow[]): GroupStato {
  const s = new Set(issues.map((i) => i.stato));
  return s.size === 1 ? issues[0]!.stato : 'misto';
}

/** Raggruppa le issue per gruppo di template; l'impatto del gruppo è il più grave tra le sue issue. */
export function groupIssues(rows: IssueRow[]): IssueGroup[] {
  const map = new Map<string, IssueRow[]>();
  for (const r of rows) {
    const key = r.gruppo ?? r.fingerprint;
    const list = map.get(key);
    if (list) list.push(r);
    else map.set(key, [r]);
  }
  const groups: IssueGroup[] = [];
  for (const [gruppo, list] of map) {
    list.sort((a, b) => a.url.localeCompare(b.url));
    const worst = list.reduce((w, i) => (impactRank(i.impatto) < impactRank(w.impatto) ? i : w), list[0]!);
    const risolti = list.map((i) => i.risolto_il).filter((x): x is string => !!x).sort();
    groups.push({
      gruppo,
      rule_id: worst.rule_id,
      impatto: worst.impatto,
      html_snippet: worst.html_snippet,
      selettore: worst.selettore,
      failure_summary: worst.failure_summary,
      stato: groupState(list),
      prima_vista: list.map((i) => i.prima_vista).sort()[0]!,
      ultima_vista: list.map((i) => i.ultima_vista).sort().at(-1)!,
      risolto_il: risolti.at(-1) ?? null,
      issues: list,
      pagine: new Set(list.map((i) => i.url)).size,
    });
  }
  return groups.sort((a, b) => impactRank(a.impatto) - impactRank(b.impatto) || b.pagine - a.pagine || a.rule_id.localeCompare(b.rule_id));
}

/** Sezioni per regola, ordinate per impatto e diffusione. */
export function sectionsByRule(groups: IssueGroup[]): RuleSection[] {
  const map = new Map<string, RuleSection>();
  for (const g of groups) {
    const s = map.get(g.rule_id) ?? { rule_id: g.rule_id, impatto: g.impatto, gruppi: [], pagine: 0 };
    s.gruppi.push(g);
    if (impactRank(g.impatto) < impactRank(s.impatto)) s.impatto = g.impatto;
    map.set(g.rule_id, s);
  }
  for (const s of map.values()) s.pagine = new Set(s.gruppi.flatMap((g) => g.issues.map((i) => i.url))).size;
  return [...map.values()].sort((a, b) => impactRank(a.impatto) - impactRank(b.impatto) || b.pagine - a.pagine);
}

/** Problemi unici per impatto. */
export function countByImpact(groups: IssueGroup[]): Record<Impact, number> {
  const out = { critical: 0, serious: 0, moderate: 0, minor: 0 } as Record<Impact, number>;
  for (const g of groups) out[g.impatto]++;
  return out;
}
