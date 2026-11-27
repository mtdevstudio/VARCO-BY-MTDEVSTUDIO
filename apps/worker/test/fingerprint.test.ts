import { describe, expect, it } from 'vitest';
import { issueFingerprint } from '../src/fingerprint';

describe('issueFingerprint', () => {
  it('stabile rispetto a spazi, attributi dinamici e URL', () => {
    const a = issueFingerprint('image-alt', 'https://a.it/pagina/?utm_source=x', '<img class="css-1ab2c3 logo" src="/l.png?v=1" >');
    const b = issueFingerprint('image-alt', 'https://a.it/pagina', '<img src="/l.png?v=2" class="logo css-zz9y8x">');
    expect(a).toBe(b);
    expect(a).toHaveLength(32);
  });
  it('cambia con regola, pagina o elemento', () => {
    const base = issueFingerprint('image-alt', 'https://a.it/', '<img src="/a.png">');
    expect(issueFingerprint('link-name', 'https://a.it/', '<img src="/a.png">')).not.toBe(base);
    expect(issueFingerprint('image-alt', 'https://a.it/x', '<img src="/a.png">')).not.toBe(base);
    expect(issueFingerprint('image-alt', 'https://a.it/', '<img src="/b.png">')).not.toBe(base);
  });
});
