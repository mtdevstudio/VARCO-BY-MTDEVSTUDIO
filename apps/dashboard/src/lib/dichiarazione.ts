import { ruleInfo, type DichiarazioneCampi } from '@varco/shared';
import type { IssueGroup } from './groups';

/**
 * Bozza di dichiarazione di accessibilità per soggetti PRIVATI che rientrano nell'ambito
 * dell'European Accessibility Act (Direttiva UE 2019/882, recepita con D.Lgs. 27 maggio 2022, n. 82).
 * NON segue il modello AgID per le pubbliche amministrazioni.
 * È una bozza da far verificare: non costituisce consulenza legale.
 */

/** Servizi rientranti nell'ambito dell'EAA (art. 2, par. 2 della Direttiva 2019/882). */
export const TIPI_SERVIZIO = [
  'Servizi di commercio elettronico',
  'Servizi bancari per i consumatori',
  'Servizi di comunicazione elettronica',
  'Servizi di accesso a servizi di media audiovisivi',
  'Servizi di trasporto passeggeri (siti web, app, biglietti elettronici, informazioni)',
  'Libri elettronici e relativi software',
  'Altro / da verificare',
] as const;

export const STATI_DICHIARAZIONE: Record<DichiarazioneCampi['stato'], string> = {
  conforme: 'Conforme',
  parzialmente_conforme: 'Parzialmente conforme',
  non_conforme: 'Non conforme',
};

export function campiPredefiniti(opts: {
  ragioneSociale: string;
  email: string | null;
  sito: string;
  dataValutazione: string | null;
  gruppiAperti: IssueGroup[];
  oggi: string;
}): DichiarazioneCampi {
  return {
    ragione_sociale: opts.ragioneSociale,
    partita_iva: '',
    sede: '',
    sito: opts.sito,
    tipo_servizio: TIPI_SERVIZIO[0],
    descrizione_servizio: '',
    stato: 'parzialmente_conforme',
    standard: 'EN 301 549 (requisiti WCAG 2.1 livello AA)',
    metodo_automatico: true,
    metodo_manuale: false,
    data_valutazione: opts.dataValutazione ?? opts.oggi,
    contenuti_non_accessibili: elencoNonAccessibili(opts.gruppiAperti),
    deroghe: '',
    alternative: '',
    email_contatto: opts.email ?? '',
    telefono_contatto: '',
    tempi_risposta: '',
    autorita_vigilanza: '',
    data_redazione: opts.oggi,
  };
}

/** Elenco dei problemi aperti (uno per gruppo/regola) da inserire nella dichiarazione. */
export function elencoNonAccessibili(gruppi: IssueGroup[]): string {
  // Pagine DISTINTE per regola: più gruppi della stessa regola possono stare sulle stesse pagine.
  const perRegola = new Map<string, Set<string>>();
  for (const g of gruppi) {
    const set = perRegola.get(g.rule_id) ?? new Set<string>();
    for (const i of g.issues) set.add(i.url);
    perRegola.set(g.rule_id, set);
  }
  return [...perRegola]
    .map(([rule, urls]) => `- ${ruleInfo(rule).titolo} (${urls.size === 1 ? '1 pagina' : `${urls.size} pagine`})`)
    .join('\n');
}

const dataIt = (iso: string) => {
  if (!iso) return '[data]';
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeZone: 'Europe/Rome' }).format(d);
};

const v = (s: string, placeholder: string) => (s.trim() ? s.trim() : `[${placeholder}]`);

/** Genera il testo della dichiarazione (Markdown semplice) dai campi del modulo. */
export function generaDichiarazione(c: DichiarazioneCampi): string {
  const soggetto = v(c.ragione_sociale, 'ragione sociale');
  const sito = v(c.sito, 'indirizzo del sito');
  const stato = {
    conforme: `Sulla base della valutazione effettuata, il sito ${sito} risulta conforme ai requisiti di accessibilità applicabili, con riferimento allo standard ${v(c.standard, 'standard')}.`,
    parzialmente_conforme: `Sulla base della valutazione effettuata, il sito ${sito} risulta parzialmente conforme ai requisiti di accessibilità applicabili, con riferimento allo standard ${v(c.standard, 'standard')}, a causa dei casi di non conformità elencati di seguito.`,
    non_conforme: `Sulla base della valutazione effettuata, il sito ${sito} non risulta ancora conforme ai requisiti di accessibilità applicabili, con riferimento allo standard ${v(c.standard, 'standard')}. I principali problemi sono elencati di seguito.`,
  }[c.stato];

  const metodi = [
    c.metodo_automatico && '- verifica con strumenti di analisi automatica',
    c.metodo_manuale && '- verifica manuale (navigazione da tastiera, uso con lettore di schermo, controllo dei contenuti)',
  ].filter(Boolean);

  const contatti = [
    c.email_contatto.trim() && `- Email: ${c.email_contatto.trim()}`,
    c.telefono_contatto.trim() && `- Telefono: ${c.telefono_contatto.trim()}`,
  ].filter(Boolean);

  const parti: string[] = [
    `# Dichiarazione di accessibilità`,
    `${soggetto}${c.partita_iva.trim() ? ` (P. IVA ${c.partita_iva.trim()})` : ''}${c.sede.trim() ? `, con sede in ${c.sede.trim()}` : ''}, si impegna a rendere accessibile il proprio sito web ${sito}, in conformità ai requisiti previsti dal Decreto Legislativo 27 maggio 2022, n. 82, che recepisce la Direttiva (UE) 2019/882 sui requisiti di accessibilità dei prodotti e dei servizi (European Accessibility Act).`,
    `## Il servizio`,
    `Tipo di servizio: ${v(c.tipo_servizio, 'tipo di servizio')}.`,
    v(c.descrizione_servizio, 'descrizione generale del servizio offerto e di come funziona'),
    `## Stato di accessibilità`,
    stato,
  ];
  if (c.stato !== 'conforme') {
    parti.push(`## Contenuti non accessibili`, c.contenuti_non_accessibili.trim() || '[elenco dei contenuti non accessibili]', 'Stiamo lavorando per risolvere questi problemi.');
  }
  if (c.deroghe.trim()) parti.push(`## Eccezioni`, c.deroghe.trim());
  if (c.alternative.trim()) parti.push(`## Alternative accessibili`, c.alternative.trim());
  parti.push(
    `## Come è stata valutata l’accessibilità`,
    `La valutazione è stata effettuata il ${dataIt(c.data_valutazione)} mediante:`,
    metodi.length ? metodi.join('\n') : '[metodo di valutazione]',
    `## Segnalazioni e richieste`,
    `Per segnalare problemi di accessibilità o richiedere informazioni e contenuti in formato accessibile è possibile contattarci:`,
    contatti.length ? contatti.join('\n') : '[recapiti per le segnalazioni]',
    c.tempi_risposta.trim() ? `Risponderemo ${c.tempi_risposta.trim()}.` : '[tempi di risposta alle segnalazioni]',
    `## Reclami`,
    `Se la risposta non è soddisfacente o non arriva nei tempi indicati, è possibile rivolgersi all’autorità di vigilanza competente: ${v(c.autorita_vigilanza, 'autorità di vigilanza competente — da verificare')}.`,
    `---`,
    `Dichiarazione redatta il ${dataIt(c.data_redazione)}.`,
  );
  return parti.join('\n\n');
}
