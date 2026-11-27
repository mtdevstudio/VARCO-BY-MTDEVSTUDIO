import { describe, expect, it } from 'vitest';
import { normalizeSnippet } from '../src/snippet';

describe('normalizeSnippet', () => {
  it('ignora spazi e ordine degli attributi', () => {
    const a = '<a  class="btn primary"   href="/contatti">\n  Scrivici </a>';
    const b = '<a href="/contatti" class="primary btn">Scrivici</a>';
    expect(normalizeSnippet(a)).toBe(normalizeSnippet(b));
  });

  it('ignora attributi e classi dinamiche', () => {
    const a = '<button class="css-1x2y3z btn" data-v-4f3a2b1c style="color:red" id="radix-123456" nonce="abc">Invia</button>';
    const b = '<button class="btn css-9q8w7e" data-v-77aa88bb id="radix-987654">Invia</button>';
    expect(normalizeSnippet(a)).toBe(normalizeSnippet(b));
  });

  it('ignora query string di src/href', () => {
    expect(normalizeSnippet('<img src="/logo.png?v=123">')).toBe(normalizeSnippet('<img src="/logo.png?v=456">'));
  });

  it('distingue elementi diversi', () => {
    expect(normalizeSnippet('<a href="/a">A</a>')).not.toBe(normalizeSnippet('<a href="/b">B</a>'));
    expect(normalizeSnippet('<img src="/a.png">')).not.toBe(normalizeSnippet('<img src="/b.png">'));
  });
});
