import { describe, expect, it } from 'vitest';
import { pagePenalty, pageScore, siteScore, penaltyToScore, NODE_CAP_PER_RULE } from '../src/score';

describe('punteggio', () => {
  it('pagina senza violazioni = 100', () => {
    expect(pageScore([])).toBe(100);
    expect(siteScore([[], []])).toBe(100);
  });

  it('pesi per impatto', () => {
    expect(pagePenalty([{ impatto: 'critical', nodi: 1 }])).toBe(10);
    expect(pagePenalty([{ impatto: 'serious', nodi: 1 }])).toBe(5);
    expect(pagePenalty([{ impatto: 'moderate', nodi: 1 }])).toBe(2);
    expect(pagePenalty([{ impatto: 'minor', nodi: 1 }])).toBe(1);
  });

  it('tetto di elementi per regola', () => {
    expect(pagePenalty([{ impatto: 'serious', nodi: 500 }])).toBe(5 * NODE_CAP_PER_RULE);
  });

  it('normalizza sul numero di pagine', () => {
    const bad = [{ impatto: 'critical' as const, nodi: 5 }]; // P = 50
    expect(siteScore([bad])).toBe(penaltyToScore(50));
    expect(siteScore([bad, []])).toBe(penaltyToScore(25));
  });

  it('nessuna pagina analizzata = null', () => {
    expect(siteScore([])).toBeNull();
  });

  it('curva con K=50', () => {
    expect(penaltyToScore(0)).toBe(100);
    expect(penaltyToScore(50)).toBe(37);
    expect(penaltyToScore(10)).toBe(82);
  });
});
