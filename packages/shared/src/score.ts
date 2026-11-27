import { IMPACTS, type Impact } from './types';

/**
 * PUNTEGGIO DI ACCESSIBILITÀ (0–100)
 * ==================================
 * Il punteggio è un indicatore interno per seguire l'andamento nel tempo,
 * NON una misura di conformità.
 *
 * 1. Penalità di una pagina:
 *      P_pagina = Σ_regole  PESO[impatto] × min(elementi_coinvolti, TETTO_ELEMENTI)
 *    Il tetto evita che una sola regola ripetuta su centinaia di elementi
 *    (es. contrasto in un footer con 200 link) schiacci tutto il resto:
 *    oltre 5 elementi il problema è "sistemico" e pesa come tale, non di più.
 *
 * 2. Normalizzazione per numero di pagine:
 *      P_media = Σ P_pagina / pagine_analizzate_con_successo
 *
 * 3. Curva di decadimento esponenziale:
 *      punteggio = round(100 × e^(−P_media / K))
 *    - nessuna violazione → 100
 *    - la curva non arriva mai a 0 ma scende rapidamente con molti problemi
 *    - con K = 50: P_media ≈ 35 → 50 punti, P_media = 50 → 37 punti.
 *
 * Scelta di K = 50: una pagina "tipica" con 1 problema critico e 2–3 problemi
 * seri su pochi elementi (P ≈ 25–35) deve stare intorno a 50–60, cioè "da
 * migliorare"; una pagina con qualche problema minore/moderato (P ≈ 5–10) resta
 * sopra 80; un sito con problemi critici diffusi (P ≥ 100) scende sotto 15.
 */
export const IMPACT_WEIGHTS: Record<Impact, number> = {
  critical: 10,
  serious: 5,
  moderate: 2,
  minor: 1,
};

export const NODE_CAP_PER_RULE = 5;
export const SCORE_K = 50;

export interface ScoredRule {
  impatto: Impact;
  /** Numero di elementi coinvolti dalla regola sulla pagina. */
  nodi: number;
}

export function pagePenalty(rules: ScoredRule[]): number {
  return rules.reduce(
    (sum, r) => sum + IMPACT_WEIGHTS[r.impatto] * Math.min(Math.max(r.nodi, 0), NODE_CAP_PER_RULE),
    0,
  );
}

export function penaltyToScore(penalty: number, k = SCORE_K): number {
  return Math.round(100 * Math.exp(-Math.max(penalty, 0) / k));
}

export function pageScore(rules: ScoredRule[], k = SCORE_K): number {
  return penaltyToScore(pagePenalty(rules), k);
}

/** Punteggio complessivo di una scansione; null se nessuna pagina è stata analizzata. */
export function siteScore(pages: ScoredRule[][], k = SCORE_K): number | null {
  if (pages.length === 0) return null;
  const avg = pages.reduce((s, p) => s + pagePenalty(p), 0) / pages.length;
  return penaltyToScore(avg, k);
}

/** Etichetta qualitativa per l'interfaccia. */
export function scoreLabel(score: number): string {
  if (score >= 90) return 'Buono';
  if (score >= 70) return 'Discreto';
  if (score >= 50) return 'Da migliorare';
  return 'Critico';
}

export function isImpact(v: unknown): v is Impact {
  return typeof v === 'string' && (IMPACTS as readonly string[]).includes(v);
}
