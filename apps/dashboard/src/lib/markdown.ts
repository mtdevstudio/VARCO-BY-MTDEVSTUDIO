/** Conversione minimale Markdown → HTML per la dichiarazione (titoli, elenchi, paragrafi, separatori). */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function markdownToHtml(md: string): string {
  const blocks = md.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return blocks
    .map((b) => {
      const t = b.trim();
      if (!t) return '';
      if (t === '---') return '<hr>';
      const h = /^(#{1,3})\s+(.*)$/.exec(t);
      if (h && !t.includes('\n')) return `<h${h[1]!.length}>${esc(h[2]!)}</h${h[1]!.length}>`;
      const lines = t.split('\n');
      if (lines.every((l) => /^\s*-\s+/.test(l))) return `<ul>\n${lines.map((l) => `  <li>${esc(l.replace(/^\s*-\s+/, ''))}</li>`).join('\n')}\n</ul>`;
      return `<p>${lines.map(esc).join('<br>')}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}
