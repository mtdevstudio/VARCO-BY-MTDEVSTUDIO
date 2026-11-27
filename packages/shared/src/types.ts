/** Livelli di impatto restituiti da axe-core, dal più grave al meno grave. */
export const IMPACTS = ['critical', 'serious', 'moderate', 'minor'] as const;
export type Impact = (typeof IMPACTS)[number];

export type ImpactTotals = Record<Impact, number>;

export type ScanStato = 'in_coda' | 'in_corso' | 'completata' | 'errore';
export type ScanOrigine = 'manuale' | 'programmata' | 'cli';
export type IssueStato = 'aperto' | 'risolto' | 'ignorato';
export type PageStato = 'ok' | 'errore';

// I tipi delle righe del database sono in @varco/db (inferiti dallo schema Drizzle).

/** Un elemento della pagina che viola una regola. */
export interface ViolationNode {
  selettore: string;
  html: string;
  failure_summary: string;
  impatto: Impact;
  fingerprint: string;
  /** Percorso relativo a VARCO_DATA_DIR/screenshots, se catturato. */
  screenshot_path: string | null;
}

/** Una regola axe violata su una pagina, con i suoi elementi. */
export interface PageViolation {
  rule_id: string;
  impatto: Impact;
  descrizione: string;
  aiuto: string;
  help_url: string;
  tags: string[];
  nodi: ViolationNode[];
}

/** Configurazione del widget per sito (usata per generare lo snippet con i data-attributes). */
export interface WidgetConfig {
  posizione?: 'basso-destra' | 'basso-sinistra' | 'alto-destra' | 'alto-sinistra';
  colore?: string;
  funzioni?: string[];
  [k: string]: unknown;
}

/** Campi del modulo della dichiarazione di accessibilità (soggetti privati, EAA / D.Lgs. 82/2022). */
export interface DichiarazioneCampi {
  ragione_sociale: string;
  partita_iva: string;
  sede: string;
  sito: string;
  /** Tipo di servizio rientrante nell'EAA (e-commerce, bancario, trasporti…). */
  tipo_servizio: string;
  descrizione_servizio: string;
  stato: 'conforme' | 'parzialmente_conforme' | 'non_conforme';
  standard: string;
  metodo_automatico: boolean;
  metodo_manuale: boolean;
  data_valutazione: string;
  contenuti_non_accessibili: string;
  deroghe: string;
  alternative: string;
  email_contatto: string;
  telefono_contatto: string;
  tempi_risposta: string;
  autorita_vigilanza: string;
  data_redazione: string;
}

export interface Dichiarazione {
  campi: DichiarazioneCampi;
  /** Testo finale, modificabile a mano dopo la generazione. */
  testo: string;
  aggiornata_il: string;
}

export const emptyTotals = (): ImpactTotals => ({ critical: 0, serious: 0, moderate: 0, minor: 0 });
