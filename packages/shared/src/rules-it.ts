/**
 * Spiegazioni in italiano delle regole axe-core più comuni.
 * Per le regole non presenti si usa il testo originale di axe (`aiuto`/`descrizione`).
 */
export interface RuleIt {
  titolo: string;
  /** Cosa significa il problema e chi ne è colpito. */
  significato: string;
  /** Come si corregge. */
  correzione: string;
  /** Esempio di codice corretto (facoltativo). */
  esempio?: string;
  /** Criteri WCAG di riferimento. */
  wcag?: string;
}

export const RULES_IT: Record<string, RuleIt> = {
  'color-contrast': {
    titolo: 'Contrasto del testo insufficiente',
    significato:
      'Il colore del testo è troppo simile a quello dello sfondo. Chi ha una vista ridotta, daltonismo o legge da smartphone sotto il sole fatica a leggerlo.',
    correzione:
      'Aumenta il contrasto: almeno 4,5:1 per il testo normale e 3:1 per il testo grande (≥ 24 px, o ≥ 18,66 px in grassetto). Scurisci il testo o schiarisci lo sfondo. Se il testo è puramente decorativo, nascondilo alle tecnologie assistive o rendilo come immagine di sfondo.',
    esempio: '/* da #f7b828 su #f4f2ed (1,6:1) a #8a5a00 su #f4f2ed (≈ 5,3:1) */\n.accento { color: #8a5a00; }',
    wcag: '1.4.3 Contrasto (minimo) — AA',
  },
  'color-contrast-enhanced': {
    titolo: 'Contrasto del testo non ottimale (AAA)',
    significato: 'Il contrasto è sufficiente per il livello AA ma non per il livello avanzato AAA.',
    correzione: 'Facoltativo: porta il contrasto a 7:1 (testo normale) o 4,5:1 (testo grande).',
    wcag: '1.4.6 Contrasto (avanzato) — AAA',
  },
  'image-alt': {
    titolo: 'Immagine senza testo alternativo',
    significato:
      "Chi usa un lettore di schermo non sa cosa rappresenta l'immagine: sente il nome del file o nulla.",
    correzione:
      "Aggiungi un attributo alt che descriva il contenuto o la funzione dell'immagine. Se è decorativa usa alt vuoto (alt=\"\").",
    esempio: '<img src="team.jpg" alt="Il team di MTDevStudio in ufficio">\n<img src="decorazione.svg" alt="">',
    wcag: '1.1.1 Contenuti non testuali — A',
  },
  'link-name': {
    titolo: 'Link senza testo riconoscibile',
    significato: 'Il link non ha un nome leggibile (es. solo un’icona): chi usa un lettore di schermo sente solo "link".',
    correzione: "Inserisci un testo nel link, oppure un aria-label, oppure un alt sull'immagine contenuta.",
    esempio: '<a href="https://instagram.com/…" aria-label="Instagram di MTDevStudio"><svg aria-hidden="true">…</svg></a>',
    wcag: '2.4.4 Scopo del collegamento — A; 4.1.2 Nome, ruolo, valore — A',
  },
  'button-name': {
    titolo: 'Pulsante senza nome',
    significato: 'Il pulsante non ha un testo accessibile: non si capisce cosa fa (es. pulsanti con sola icona).',
    correzione: 'Aggiungi un testo visibile, un aria-label o un testo nascosto visivamente.',
    esempio: '<button type="button" aria-label="Apri menu"><svg aria-hidden="true">…</svg></button>',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  label: {
    titolo: 'Campo del modulo senza etichetta',
    significato: 'Il campo non ha un’etichetta associata: chi usa un lettore di schermo non sa cosa inserire. Il placeholder non basta.',
    correzione: 'Associa un <label for="…"> al campo, oppure usa aria-label / aria-labelledby.',
    esempio: '<label for="email">Email</label>\n<input id="email" type="email" autocomplete="email">',
    wcag: '1.3.1 Informazioni e correlazioni — A; 4.1.2 Nome, ruolo, valore — A',
  },
  'select-name': {
    titolo: 'Menu a tendina senza etichetta',
    significato: 'Il menu a tendina non ha un nome accessibile.',
    correzione: 'Associa un <label> al <select> o usa aria-label.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'html-has-lang': {
    titolo: 'Lingua della pagina non indicata',
    significato: 'Senza lingua dichiarata, il lettore di schermo può leggere il testo con la pronuncia sbagliata.',
    correzione: "Aggiungi l'attributo lang al tag <html>.",
    esempio: '<html lang="it">',
    wcag: '3.1.1 Lingua della pagina — A',
  },
  'html-lang-valid': {
    titolo: 'Lingua della pagina non valida',
    significato: "Il valore dell'attributo lang non è un codice di lingua valido.",
    correzione: 'Usa un codice BCP 47 valido, es. "it", "en", "it-IT".',
    wcag: '3.1.1 Lingua della pagina — A',
  },
  'valid-lang': {
    titolo: 'Codice lingua non valido su un elemento',
    significato: "Un elemento ha un attributo lang con un valore non riconosciuto.",
    correzione: 'Correggi il codice lingua (es. lang="en").',
    wcag: '3.1.2 Lingua di parti — AA',
  },
  'document-title': {
    titolo: 'Pagina senza titolo',
    significato: 'Il tag <title> manca o è vuoto: chi usa un lettore di schermo o molte schede non riconosce la pagina.',
    correzione: 'Aggiungi un <title> unico e descrittivo per ogni pagina.',
    esempio: '<title>Servizi — MTDevStudio</title>',
    wcag: '2.4.2 Titolo della pagina — A',
  },
  'heading-order': {
    titolo: 'Ordine dei titoli non corretto',
    significato:
      'I livelli dei titoli saltano (es. da h2 a h4). Chi naviga per titoli con un lettore di schermo perde la struttura della pagina.',
    correzione:
      'Usa i livelli in sequenza (h1 → h2 → h3). Se serve solo un aspetto grafico, usa il livello corretto e cambia lo stile con il CSS, o usa un elemento non-titolo.',
    esempio: '<!-- invece di <h4 class="footer-title">Studio</h4> -->\n<h2 class="footer-title">Studio</h2>',
    wcag: '1.3.1 Informazioni e correlazioni — A (best practice)',
  },
  'page-has-heading-one': {
    titolo: 'Pagina senza titolo principale (h1)',
    significato: 'Manca un titolo di primo livello che dica di cosa parla la pagina.',
    correzione: 'Aggiungi un unico <h1> con il titolo principale della pagina.',
    wcag: 'Best practice',
  },
  'empty-heading': {
    titolo: 'Titolo vuoto',
    significato: 'Un elemento titolo (h1–h6) non contiene testo: viene annunciato ma non dice nulla.',
    correzione: 'Inserisci un testo nel titolo o rimuovi il tag.',
    wcag: 'Best practice',
  },
  'landmark-one-main': {
    titolo: 'Manca l’area del contenuto principale',
    significato: 'Non c’è un elemento <main>: chi usa un lettore di schermo non può saltare direttamente al contenuto.',
    correzione: 'Racchiudi il contenuto principale in un unico <main>.',
    wcag: 'Best practice',
  },
  region: {
    titolo: 'Contenuto fuori dalle aree della pagina',
    significato: 'Parte del contenuto non è dentro header, nav, main o footer: è più difficile da raggiungere navigando per aree.',
    correzione: 'Inserisci tutto il contenuto all’interno di elementi semantici (<header>, <nav>, <main>, <footer>).',
    wcag: 'Best practice',
  },
  'landmark-unique': {
    titolo: 'Aree della pagina con lo stesso nome',
    significato: 'Due aree dello stesso tipo (es. due <nav>) non sono distinguibili.',
    correzione: 'Dai a ciascuna un aria-label diverso (es. "Menu principale", "Menu del footer").',
    wcag: 'Best practice',
  },
  'landmark-no-duplicate-banner': {
    titolo: 'Più di un header principale',
    significato: 'La pagina ha più aree "banner": la struttura è ambigua.',
    correzione: 'Lascia un solo <header> a livello di pagina.',
    wcag: 'Best practice',
  },
  'landmark-no-duplicate-contentinfo': {
    titolo: 'Più di un footer principale',
    significato: 'La pagina ha più aree "contentinfo".',
    correzione: 'Lascia un solo <footer> a livello di pagina.',
    wcag: 'Best practice',
  },
  bypass: {
    titolo: 'Manca un modo per saltare la navigazione',
    significato: 'Chi usa la tastiera deve attraversare tutto il menu a ogni pagina prima di arrivare al contenuto.',
    correzione: 'Aggiungi un link "Vai al contenuto" come primo elemento focalizzabile, oppure un <main> e titoli corretti.',
    esempio: '<a class="skip-link" href="#contenuto">Vai al contenuto</a>',
    wcag: '2.4.1 Salto di blocchi — A',
  },
  'duplicate-id': {
    titolo: 'ID duplicati',
    significato: 'Più elementi hanno lo stesso id: etichette e riferimenti ARIA possono puntare all’elemento sbagliato.',
    correzione: 'Rendi unici gli attributi id nella pagina.',
    wcag: '4.1.1 Parsing — A (WCAG 2.1)',
  },
  'duplicate-id-aria': {
    titolo: 'ID duplicati usati da ARIA o etichette',
    significato: 'Un id duplicato è usato come riferimento da un’etichetta o da un attributo ARIA.',
    correzione: 'Rendi unici gli id referenziati.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-allowed-attr': {
    titolo: 'Attributo ARIA non consentito',
    significato: 'Un attributo ARIA non è valido per il ruolo dell’elemento e può confondere le tecnologie assistive.',
    correzione: 'Rimuovi l’attributo o usa il ruolo corretto.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-required-attr': {
    titolo: 'Attributo ARIA obbligatorio mancante',
    significato: 'Il ruolo ARIA usato richiede attributi che mancano (es. role="slider" senza aria-valuenow).',
    correzione: 'Aggiungi gli attributi richiesti dal ruolo.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-valid-attr-value': {
    titolo: 'Valore ARIA non valido',
    significato: 'Un attributo ARIA ha un valore non ammesso o punta a un id inesistente.',
    correzione: 'Correggi il valore (es. aria-expanded="true"/"false", id esistenti).',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-valid-attr': {
    titolo: 'Attributo ARIA inesistente',
    significato: 'È usato un attributo aria-* che non esiste (spesso un errore di battitura).',
    correzione: 'Correggi il nome dell’attributo.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-roles': {
    titolo: 'Ruolo ARIA non valido',
    significato: 'Il valore dell’attributo role non è un ruolo ARIA valido.',
    correzione: 'Usa un ruolo valido o, meglio, l’elemento HTML nativo equivalente.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-hidden-focus': {
    titolo: 'Elemento nascosto ma raggiungibile con la tastiera',
    significato: 'Un elemento con aria-hidden="true" contiene elementi focalizzabili: la tastiera ci arriva ma il lettore di schermo non li annuncia.',
    correzione: 'Rimuovi aria-hidden oppure rendi non focalizzabili gli elementi interni (tabindex="-1", inert).',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-hidden-body': {
    titolo: 'Pagina intera nascosta alle tecnologie assistive',
    significato: 'Il <body> ha aria-hidden="true": la pagina è invisibile ai lettori di schermo.',
    correzione: 'Rimuovi aria-hidden dal <body>.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-command-name': {
    titolo: 'Comando ARIA senza nome',
    significato: 'Un elemento con ruolo button, link o menuitem non ha un nome accessibile.',
    correzione: 'Aggiungi testo, aria-label o aria-labelledby.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-input-field-name': {
    titolo: 'Campo ARIA senza nome',
    significato: 'Un campo personalizzato (combobox, textbox…) non ha un nome accessibile.',
    correzione: 'Aggiungi aria-label o aria-labelledby.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-toggle-field-name': {
    titolo: 'Interruttore ARIA senza nome',
    significato: 'Un checkbox/switch personalizzato non ha un nome accessibile.',
    correzione: 'Aggiungi aria-label o aria-labelledby.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'aria-dialog-name': {
    titolo: 'Finestra di dialogo senza nome',
    significato: 'Una finestra modale non ha un titolo accessibile.',
    correzione: 'Collega il titolo con aria-labelledby o usa aria-label.',
    wcag: 'Best practice',
  },
  'nested-interactive': {
    titolo: 'Elementi interattivi annidati',
    significato: 'Un elemento cliccabile ne contiene un altro (es. un pulsante dentro un link): il comportamento con tastiera e lettore di schermo è imprevedibile.',
    correzione: 'Separa gli elementi interattivi.',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  list: {
    titolo: 'Elenco non strutturato correttamente',
    significato: 'Un <ul> o <ol> contiene elementi diversi da <li>.',
    correzione: 'All’interno di <ul>/<ol> usa solo <li> (e <script>/<template>).',
    wcag: '1.3.1 Informazioni e correlazioni — A',
  },
  listitem: {
    titolo: 'Voce di elenco fuori da un elenco',
    significato: 'Un <li> non è contenuto in un <ul> o <ol>.',
    correzione: 'Racchiudi le voci in un <ul> o <ol>.',
    wcag: '1.3.1 Informazioni e correlazioni — A',
  },
  'definition-list': {
    titolo: 'Elenco di definizioni non valido',
    significato: 'Un <dl> contiene elementi non ammessi.',
    correzione: 'Usa solo gruppi <dt>/<dd> (eventualmente in <div>).',
    wcag: '1.3.1 Informazioni e correlazioni — A',
  },
  'meta-viewport': {
    titolo: 'Zoom disattivato',
    significato: 'Il meta viewport impedisce di ingrandire la pagina su smartphone (user-scalable=no o maximum-scale basso).',
    correzione: 'Rimuovi user-scalable=no e maximum-scale.',
    esempio: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    wcag: '1.4.4 Ridimensionamento del testo — AA',
  },
  'frame-title': {
    titolo: 'Iframe senza titolo',
    significato: 'Un iframe (mappa, video, modulo esterno) non ha un titolo: non si capisce cosa contiene.',
    correzione: 'Aggiungi un attributo title descrittivo.',
    esempio: '<iframe src="https://www.google.com/maps/…" title="Mappa della sede"></iframe>',
    wcag: '4.1.2 Nome, ruolo, valore — A',
  },
  'video-caption': {
    titolo: 'Video senza sottotitoli',
    significato: 'Le persone sorde o con ipoacusia non possono seguire il parlato del video.',
    correzione: 'Aggiungi una traccia di sottotitoli (<track kind="captions">).',
    wcag: '1.2.2 Sottotitoli (preregistrati) — A',
  },
  'input-image-alt': {
    titolo: 'Pulsante immagine senza testo alternativo',
    significato: 'Un <input type="image"> non ha alt: non si capisce cosa fa.',
    correzione: 'Aggiungi un alt che descriva l’azione.',
    wcag: '1.1.1 Contenuti non testuali — A',
  },
  'role-img-alt': {
    titolo: 'Immagine (role="img") senza nome',
    significato: 'Un elemento con role="img" (spesso un SVG) non ha un nome accessibile.',
    correzione: 'Aggiungi aria-label o aria-labelledby, oppure aria-hidden="true" se è decorativo.',
    wcag: '1.1.1 Contenuti non testuali — A',
  },
  'svg-img-alt': {
    titolo: 'SVG senza testo alternativo',
    significato: 'Un SVG con ruolo immagine non ha un nome accessibile.',
    correzione: 'Aggiungi <title> o aria-label, oppure aria-hidden="true" se decorativo.',
    wcag: '1.1.1 Contenuti non testuali — A',
  },
  'image-redundant-alt': {
    titolo: 'Testo alternativo ripetuto',
    significato: 'Il testo alternativo dell’immagine ripete il testo vicino: il lettore di schermo lo legge due volte.',
    correzione: 'Usa alt="" se il testo accanto descrive già l’immagine.',
    wcag: 'Best practice',
  },
  'link-in-text-block': {
    titolo: 'Link distinguibile solo dal colore',
    significato: 'Il link nel testo si distingue solo per il colore: chi non percepisce i colori non lo vede.',
    correzione: 'Sottolinea i link nel testo o usa un altro segno visivo oltre al colore.',
    wcag: '1.4.1 Uso del colore — A',
  },
  'scrollable-region-focusable': {
    titolo: 'Area scorrevole non raggiungibile da tastiera',
    significato: 'Un’area con scorrimento interno non può essere scrollata con la tastiera.',
    correzione: 'Aggiungi tabindex="0" all’area (con un nome accessibile) o rendi focalizzabile un elemento al suo interno.',
    wcag: '2.1.1 Tastiera — A',
  },
  tabindex: {
    titolo: 'Tabindex positivo',
    significato: 'Un tabindex maggiore di 0 altera l’ordine naturale di navigazione da tastiera.',
    correzione: 'Usa solo tabindex="0" o "-1" e ordina gli elementi nel codice.',
    wcag: 'Best practice',
  },
  'autocomplete-valid': {
    titolo: 'Valore di autocomplete non valido',
    significato: 'L’attributo autocomplete ha un valore non riconosciuto: il browser non può compilare il campo automaticamente.',
    correzione: 'Usa i valori standard (name, email, tel, street-address…).',
    wcag: '1.3.5 Identificare lo scopo degli input — AA',
  },
  'target-size': {
    titolo: 'Area cliccabile troppo piccola',
    significato: 'Il bersaglio da toccare è piccolo o troppo vicino ad altri: difficile da usare per chi ha difficoltà motorie.',
    correzione: 'Rendi l’area cliccabile di almeno 24×24 px o distanziala dagli altri bersagli.',
    wcag: '2.5.8 Dimensione del bersaglio (minima) — AA (WCAG 2.2)',
  },
  'td-headers-attr': {
    titolo: 'Celle di tabella con riferimenti errati',
    significato: 'L’attributo headers di una cella punta a intestazioni inesistenti.',
    correzione: 'Correggi gli id referenziati o usa scope sulle intestazioni.',
    wcag: '1.3.1 Informazioni e correlazioni — A',
  },
  'th-has-data-cells': {
    titolo: 'Intestazione di tabella senza dati',
    significato: 'Un’intestazione <th> non descrive alcuna cella.',
    correzione: 'Rivedi la struttura della tabella.',
    wcag: '1.3.1 Informazioni e correlazioni — A',
  },
  'empty-table-header': {
    titolo: 'Intestazione di tabella vuota',
    significato: 'Una cella <th> è vuota.',
    correzione: 'Inserisci un testo nell’intestazione o usa <td>.',
    wcag: 'Best practice',
  },
};

/** Spiegazione italiana di una regola, con ripiego sul testo originale di axe. */
export function ruleInfo(ruleId: string, fallback?: { aiuto?: string; descrizione?: string }): RuleIt & { tradotta: boolean } {
  const r = RULES_IT[ruleId];
  if (r) return { ...r, tradotta: true };
  return {
    titolo: fallback?.aiuto ?? ruleId,
    significato: fallback?.descrizione ?? 'Spiegazione non ancora disponibile in italiano.',
    correzione: 'Consulta la documentazione della regola (link a Deque University).',
    tradotta: false,
  };
}

/** Link alla documentazione Deque della regola (versione allineata a axe-core usato dal worker). */
export function ruleHelpUrl(ruleId: string): string {
  return `https://dequeuniversity.com/rules/axe/4.14/${encodeURIComponent(ruleId)}`;
}
