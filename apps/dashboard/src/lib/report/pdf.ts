import 'server-only';
import { chromium } from 'playwright';

/** Converte l'HTML del report in PDF A4 con Chromium (Playwright page.pdf()). */
export async function htmlToPdf(html: string, footerLabel: string): Promise<Buffer> {
  const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.emulateMedia({ media: 'print' });
    const esc = footerLabel.replace(/[<>&]/g, '');
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="font-size:8px;color:#4a5263;width:100%;padding:0 14mm;display:flex;justify-content:space-between;font-family:Arial,sans-serif">
        <span>${esc}</span><span>Pagina <span class="pageNumber"></span> di <span class="totalPages"></span></span></div>`,
    });
  } finally {
    await browser.close();
  }
}
