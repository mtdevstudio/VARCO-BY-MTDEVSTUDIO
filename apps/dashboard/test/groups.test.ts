import { describe, expect, it } from 'vitest';
import { elencoNonAccessibili, generaDichiarazione, campiPredefiniti } from '../src/lib/dichiarazione';
import { countByImpact, groupIssues, sectionsByRule, type IssueRow } from '../src/lib/groups';
import { markdownToHtml } from '../src/lib/markdown';

let n = 0;
const row = (p: Partial<IssueRow>): IssueRow => ({
  id: `i${++n}`, fingerprint: `f${n}`, gruppo: 'g1', rule_id: 'color-contrast', impatto: 'serious', selettore: '.x',
  url: 'https://a.it/', html_snippet: '<div>x</div>', failure_summary: null, occorrenze: 1,
  prima_vista: '2026-11-01T00:00:00Z', ultima_vista: '2026-11-20T00:00:00Z', stato: 'aperto', nota: null, risolto_il: null, ...p,
});

describe('raggruppamento issue di template', () => {
  const rows = [
    row({ url: 'https://a.it/' }),
    row({ url: 'https://a.it/b' }),
    row({ url: 'https://a.it/c', stato: 'risolto' }),
    row({ gruppo: 'g2', url: 'https://a.it/b', html_snippet: '<span>y</span>' }),
    row({ gruppo: 'g3', rule_id: 'heading-order', impatto: 'moderate', url: 'https://a.it/' }),
    row({ gruppo: null, fingerprint: 'solo', rule_id: 'image-alt', impatto: 'critical' }),
  ];
  const groups = groupIssues(rows);

  it('un gruppo per elemento ripetuto, con il numero di pagine', () => {
    expect(groups).toHaveLength(4);
    const g1 = groups.find((g) => g.gruppo === 'g1')!;
    expect(g1.pagine).toBe(3);
    expect(g1.issues).toHaveLength(3);
    expect(g1.stato).toBe('misto');
  });

  it('ordina per impatto e poi per diffusione; senza gruppo usa il fingerprint', () => {
    expect(groups.map((g) => g.gruppo)).toEqual(['solo', 'g1', 'g2', 'g3']);
  });

  it('conteggi per impatto = problemi unici, non elementi', () => {
    expect(countByImpact(groups)).toEqual({ critical: 1, serious: 2, moderate: 1, minor: 0 });
  });

  it('sezioni per regola con pagine distinte', () => {
    const s = sectionsByRule(groups).find((x) => x.rule_id === 'color-contrast')!;
    expect(s.gruppi).toHaveLength(2);
    expect(s.pagine).toBe(3);
  });

  it('elenco per la dichiarazione con pagine distinte per regola', () => {
    expect(elencoNonAccessibili(groups)).toContain('- Contrasto del testo insufficiente (3 pagine)');
  });
});

describe('dichiarazione', () => {
  it('testo per soggetto privato con riferimento al D.Lgs. 82/2022, senza modello PA', () => {
    const c = campiPredefiniti({ ragioneSociale: 'Rossi Srl', email: 'info@rossi.it', sito: 'https://rossi.it', dataValutazione: '2026-11-20', gruppiAperti: [], oggi: '2026-11-27' });
    const t = generaDichiarazione(c);
    expect(t).toContain('Rossi Srl');
    expect(t).toContain('Decreto Legislativo 27 maggio 2022, n. 82');
    expect(t).toContain('European Accessibility Act');
    expect(t).not.toMatch(/\bente\b|AgID|pubblica amministrazione/i);
    expect(t).toContain('info@rossi.it');
  });
  it('markdown → HTML con escaping', () => {
    const h = markdownToHtml('# Titolo\n\n- a <b>\n- b\n\nTesto & altro');
    expect(h).toBe('<h1>Titolo</h1>\n<ul>\n  <li>a &lt;b&gt;</li>\n  <li>b</li>\n</ul>\n<p>Testo &amp; altro</p>');
  });
});
