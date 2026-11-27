import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { E2E_PASSWORD } from '../playwright.config';

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Accedi' }).click();
  await expect(page.getByRole('heading', { name: 'Clienti', level: 1 })).toBeVisible();
}

async function openSite(page: Page, dominio = 'rossi.example') {
  await page.goto('/');
  await page.getByRole('link', { name: 'Rossi Arredamenti Srl' }).click();
  await page.getByRole('link', { name: dominio, exact: true }).click();
  await expect(page.getByRole('heading', { name: dominio, level: 1 })).toBeVisible();
  return page.url();
}

async function expectNoAxeViolations(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.describe.configure({ mode: 'serial' });

test('senza sessione: redirect al login e API protette', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  expect((await request.get('/api/screenshots/x/y.png')).status()).toBe(401);
  expect((await request.get('/api/report/qualsiasi')).status()).toBe(401);
});

test('login: password errata, poi corretta', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Password').fill('sbagliata');
  await page.getByRole('button', { name: 'Accedi' }).click();
  await expect(page.getByRole('status')).toContainText('Password non corretta');
  await login(page);
  const cookie = (await page.context().cookies()).find((c) => c.name === 'varco_sessione');
  expect(cookie?.httpOnly).toBe(true);
});

test('problemi di template raggruppati e cambio di stato', async ({ page }) => {
  await login(page);
  const base = await openSite(page);
  await expect(page.getByRole('heading', { name: /Problemi unici aperti: 2/ })).toBeVisible();
  await page.getByRole('link', { name: 'Problemi', exact: true }).click();
  await expect(page.getByRole('heading', { name: '2 problemi unici' })).toBeVisible();
  const gruppo = page.getByRole('listitem').filter({ hasText: 'Presente su 3 pagine' });
  await expect(gruppo).toHaveCount(1);
  await gruppo.getByText('Mostra le 3 pagine coinvolte').click();
  await expect(gruppo.getByRole('link', { name: /\/chi-siamo/ })).toBeVisible();

  // Ignorare senza nota non è permesso
  const form = gruppo.getByRole('form', { name: 'Cambia stato: problema su 3 pagine' });
  await form.getByLabel('Stato').selectOption('ignorato');
  await form.getByRole('button', { name: 'Applica' }).click();
  await expect(form.getByRole('status')).toContainText('scrivi una nota');
  await form.getByLabel(/Nota/).fill('Testo del copyright, deciso dal cliente');
  await form.getByRole('button', { name: 'Applica' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Problema ignorato su 3 pagine.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '1 problema unico' })).toBeVisible(); // il filtro "Aperti" è mantenuto

  await page.goto(`${base}/problemi?stato=ignorato`);
  await expect(page.getByText('Presente su 3 pagine')).toBeVisible();
  await page.goto(`${base}/problemi?stato=aperto`);
  await expect(page.getByRole('heading', { name: '1 problema unico' })).toBeVisible();
});

test('avvia scansione: non ne crea una seconda se è già in coda', async ({ page, context }) => {
  await login(page);
  const url = await openSite(page, 'shop.rossi.example');
  const altra = await context.newPage();
  await altra.goto(url);
  await page.getByRole('button', { name: 'Avvia scansione' }).click();
  await expect(page.getByText(/Scansione in coda dal/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Avvia scansione' })).toHaveCount(0);
  // La seconda scheda ha ancora il pulsante: il server deve rifiutare il duplicato e mostrare quella esistente.
  await altra.getByRole('button', { name: 'Avvia scansione' }).click();
  await expect(altra.getByText(/Scansione in coda dal/)).toBeVisible();
  await altra.reload();
  await expect(altra.getByRole('row').filter({ hasText: 'In coda' })).toHaveCount(1);
});

test('report: periodo, HTML e PDF', async ({ page }) => {
  await login(page);
  const base = await openSite(page);
  const siteId = new URL(base).pathname.split('/')[2];
  await page.getByRole('link', { name: 'Report', exact: true }).click();
  await expect(page).toHaveURL(/\/report$/);
  await expect(page.getByLabel('Dal', { exact: true })).toHaveValue(/\d{4}-\d{2}-\d{2}/);

  const html = await (await page.request.get(`/api/report/${siteId}?formato=html`)).text();
  expect(html).toMatch(/<div class="v">1<\/div>\s*<div class="l">problema unico aperto/);
  expect(html).toContain('Cosa è stato risolto');
  expect(html).toContain('Link senza testo riconoscibile'); // risolto 3 giorni fa, dentro l'ultimo mese
  expect(html).not.toMatch(/rende conforme|garantisce la conformità/i);

  // Periodo che esclude la risoluzione: nessun risolto
  const vecchio = await (await page.request.get(`/api/report/${siteId}?formato=html&da=2020-01-01&a=2020-01-31`)).text();
  expect(vecchio).toContain('Nessun problema risolto in questo periodo');

  const pdf = await page.request.get(`/api/report/${siteId}`);
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
});

test('dichiarazione: modulo per soggetti privati, salvataggio ed export', async ({ page }) => {
  await login(page);
  const base = await openSite(page);
  await page.getByRole('link', { name: 'Dichiarazione', exact: true }).click();
  await expect(page.getByText('Bozza, non costituisce consulenza legale.')).toBeVisible();
  await expect(page.getByLabel('Ragione sociale dell’azienda')).toHaveValue('Rossi Arredamenti Srl');
  await page.getByLabel('Partita IVA').fill('01234567890');
  await page.getByRole('button', { name: 'Rigenera dal modulo e salva' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'rigenerato' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Testo della dichiarazione' })).toHaveValue(/P\. IVA 01234567890/);
  const exp = await page.request.get(`${base}/dichiarazione/export?formato=html`);
  const body = await exp.text();
  expect(body).toContain('BOZZA — non costituisce consulenza legale');
  expect(body).toContain('<h1>Dichiarazione di accessibilità</h1>');
});

test('la dashboard stessa non ha violazioni axe', async ({ page }) => {
  await page.goto('/login');
  await expectNoAxeViolations(page);
  await login(page);
  await expectNoAxeViolations(page);
  const base = await openSite(page);
  for (const p of ['', '/problemi', '/report', '/dichiarazione', '/widget', '/impostazioni']) {
    await page.goto(base + p);
    await expectNoAxeViolations(page);
  }
  await page.getByRole('link', { name: 'Panoramica' }).click();
  await page.getByRole('row').nth(1).getByRole('link').click();
  await expect(page.getByRole('heading', { name: /Scansione del/ })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole('link', { name: 'Rossi Arredamenti Srl' }).first().click();
  await expectNoAxeViolations(page);
});

test('logout', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Esci' }).click();
  await expect(page).toHaveURL(/\/login/);
});
