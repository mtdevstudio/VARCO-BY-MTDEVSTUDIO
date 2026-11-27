import { describe, expect, it } from 'vitest';
import { isFileUrl, isSameSite, normalizeUrl, siteRootUrl } from '../src/url';

describe('normalizeUrl', () => {
  it('rimuove hash, slash finale e tracking', () => {
    expect(normalizeUrl('https://WWW.Esempio.it:443/chi-siamo/?utm_source=x&b=2&a=1#top')).toBe(
      'https://www.esempio.it/chi-siamo?a=1&b=2',
    );
  });
  it('mantiene la radice', () => {
    expect(normalizeUrl('http://esempio.it')).toBe('http://esempio.it/');
  });
  it('risolve URL relativi', () => {
    expect(normalizeUrl('../contatti', 'https://esempio.it/servizi/web/')).toBe('https://esempio.it/servizi/contatti');
  });
  it('scarta schemi non http', () => {
    expect(normalizeUrl('mailto:a@b.it')).toBeNull();
    expect(normalizeUrl('javascript:void(0)')).toBeNull();
  });
});

describe('filtri', () => {
  it('stesso sito con o senza www', () => {
    expect(isSameSite('https://www.esempio.it/a', 'https://esempio.it/')).toBe(true);
    expect(isSameSite('https://altro.it/a', 'https://esempio.it/')).toBe(false);
  });
  it('riconosce i file', () => {
    expect(isFileUrl('https://esempio.it/listino.PDF')).toBe(true);
    expect(isFileUrl('https://esempio.it/blog/articolo')).toBe(false);
    expect(isFileUrl('https://esempio.it/v1.2/pagina')).toBe(false);
  });
  it('siteRootUrl', () => {
    expect(siteRootUrl('esempio.it')).toBe('https://esempio.it/');
    expect(siteRootUrl('https://www.esempio.it/x')).toBe('https://www.esempio.it/');
  });
});
