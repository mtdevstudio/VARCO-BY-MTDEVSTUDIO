import { describe, expect, it } from 'vitest';
import { discoverPages, parseSitemap, sitemapsFromRobots } from '../src/crawler';

const site: Record<string, string> = {
  'https://esempio.it/robots.txt': 'User-agent: *\nSitemap: https://esempio.it/indice.xml\n',
  'https://esempio.it/indice.xml':
    '<?xml version="1.0"?><sitemapindex><sitemap><loc>https://esempio.it/pagine.xml</loc></sitemap></sitemapindex>',
  'https://esempio.it/pagine.xml': `<?xml version="1.0"?><urlset>
    <url><loc>https://esempio.it/</loc></url>
    <url><loc>https://www.esempio.it/chi-siamo/</loc></url>
    <url><loc>https://esempio.it/listino.pdf</loc></url>
    <url><loc>https://altro.it/x</loc></url>
    <url><loc><![CDATA[https://esempio.it/servizi?utm_source=x]]></loc></url>
    <url><loc>https://esempio.it/servizi#top</loc></url>
    <url><loc>https://esempio.it/contatti</loc></url>
  </urlset>`,
};
const fetcher = async (u: string) => site[u] ?? null;

describe('sitemap', () => {
  it('parse urlset e index', () => {
    expect(parseSitemap(site['https://esempio.it/indice.xml']!).tipo).toBe('index');
    expect(parseSitemap(site['https://esempio.it/pagine.xml']!).locs).toHaveLength(7);
    expect(sitemapsFromRobots(site['https://esempio.it/robots.txt']!)).toEqual(['https://esempio.it/indice.xml']);
  });

  it('scopre, filtra e limita le pagine', async () => {
    const r = await discoverPages({ dominio: 'esempio.it', maxPages: 3, fetcher, pagineExtra: ['/landing'] });
    expect(r.fonte).toBe('sitemap');
    expect(r.urls).toEqual(['https://esempio.it/', 'https://esempio.it/landing', 'https://www.esempio.it/chi-siamo']);
    expect(r.esclusePerLimite).toBe(2); // servizi, contatti
  });

  it('senza sitemap segue i link', async () => {
    const links: Record<string, string[]> = {
      'https://esempio.it/': ['https://esempio.it/a', '/b', 'mailto:x@y.it', 'https://esempio.it/file.zip', 'https://fuori.it/'],
      'https://esempio.it/a': ['https://esempio.it/c#sez'],
    };
    const r = await discoverPages({ dominio: 'esempio.it', maxPages: 10, fetcher: async () => null, linkExtractor: async (u) => links[u] ?? [] });
    expect(r.fonte).toBe('link');
    expect(r.urls).toEqual(['https://esempio.it/', 'https://esempio.it/a', 'https://esempio.it/b', 'https://esempio.it/c']);
  });
});
