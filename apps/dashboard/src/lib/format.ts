/** Formattazione date e numeri in italiano, fuso Europe/Rome. */
const TZ = 'Europe/Rome';

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(iso));
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeZone: TZ }).format(new Date(iso));
}

export function fmtShortDate(iso: string): string {
  return new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit', timeZone: TZ }).format(new Date(iso));
}

/** Data YYYY-MM-DD nel fuso di Roma (per gli input type=date). */
export function isoDay(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
}

export function plural(n: number, uno: string, molti: string): string {
  return `${n} ${n === 1 ? uno : molti}`;
}

export const IMPATTO_IT: Record<string, string> = {
  critical: 'Critico',
  serious: 'Grave',
  moderate: 'Moderato',
  minor: 'Lieve',
};

export const STATO_SCAN_IT: Record<string, string> = {
  in_coda: 'In coda',
  in_corso: 'In corso',
  completata: 'Completata',
  errore: 'Errore',
};

export const STATO_ISSUE_IT: Record<string, string> = {
  aperto: 'Aperto',
  risolto: 'Risolto',
  ignorato: 'Ignorato',
  misto: 'Misto',
};

/** Inizio del giorno (00:00) a Roma, in ISO UTC. `day` è YYYY-MM-DD. */
export function romeDayStartIso(day: string): string {
  const guess = new Date(`${day}T00:00:00Z`);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).formatToParts(guess);
  const hourInRome = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  // A mezzanotte UTC Roma è avanti di 1 o 2 ore: sottraiamo lo scarto.
  return new Date(guess.getTime() - hourInRome * 3600_000).toISOString();
}

/** Fine del giorno (23:59:59.999) a Roma, in ISO UTC. */
export function romeDayEndIso(day: string): string {
  const next = new Date(`${day}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return new Date(Date.parse(romeDayStartIso(isoDay(next))) - 1).toISOString();
}

/** Periodo predefinito del report: l'ultimo mese fino a oggi. */
export function defaultPeriod(now = new Date()): { da: string; a: string } {
  const a = isoDay(now);
  const d = new Date(now);
  d.setMonth(d.getMonth() - 1);
  return { da: isoDay(d), a };
}

export function isValidDay(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export const ORIGINE_IT: Record<string, string> = {
  manuale: 'Dashboard',
  programmata: 'Programmata',
  cli: 'Riga di comando',
};
