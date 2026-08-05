import * as fs from 'fs';
import * as path from 'path';
import puppeteer, { Page, PaperFormat } from 'puppeteer';

const SYSTEM_CHROME_PATHS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

function launchOptions(): { headless: true; executablePath?: string } {
  try {
    const bundled = puppeteer.executablePath();
    if (bundled && fs.existsSync(bundled)) return { headless: true };
  } catch {
    // bundled browser not installed
  }
  const system = SYSTEM_CHROME_PATHS.find((p) => fs.existsSync(p));
  if (system) return { headless: true, executablePath: system };
  return { headless: true };
}

export interface ExportOptions {
  /** absolute path of the HTML file to load */
  htmlPath: string;
  /** absolute output path */
  outputPath: string;
  /** pdf page format */
  format?: string;
  /** png device scale factor */
  scale?: number;
  /** png capture the whole page or only viewport */
  fullPage?: boolean;
  /** max ms to wait for mermaid diagrams to render */
  diagramTimeoutMs?: number;
}

async function waitForDiagrams(page: Page, timeoutMs: number): Promise<void> {
  const hasMermaid = await page.evaluate(() => document.querySelectorAll('pre.mermaid').length > 0);
  if (!hasMermaid) return;
  try {
    await page.waitForFunction(
      () => {
        const pres = Array.from(document.querySelectorAll('pre.mermaid'));
        return pres.length > 0 && pres.every((el) => el.getAttribute('data-processed') === 'true');
      },
      { timeout: timeoutMs },
    );
    // give the svg layout one frame to settle
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
  } catch {
    // proceed with whatever rendered so far
  }
}

export async function exportPdf(opts: ExportOptions): Promise<void> {
  const browser = await puppeteer.launch(launchOptions());
  try {
    const page = await browser.newPage();
    await page.goto(`file://${opts.htmlPath}`, { waitUntil: 'networkidle0' });
    await waitForDiagrams(page, opts.diagramTimeoutMs ?? 15000);
    await page.pdf({
      path: opts.outputPath,
      format: (opts.format as PaperFormat) || 'A4',
      printBackground: true,
      margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
    });
  } finally {
    await browser.close();
  }
}

export async function exportPng(opts: ExportOptions): Promise<void> {
  const browser = await puppeteer.launch(launchOptions());
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: opts.scale ?? 2 });
    await page.goto(`file://${opts.htmlPath}`, { waitUntil: 'networkidle0' });
    await waitForDiagrams(page, opts.diagramTimeoutMs ?? 15000);
    await page.screenshot({
      path: opts.outputPath,
      fullPage: opts.fullPage ?? true,
      omitBackground: false,
    });
  } finally {
    await browser.close();
  }
}

export function replaceExt(filePath: string, ext: string): string {
  return path.join(path.dirname(filePath), path.basename(filePath, path.extname(filePath)) + ext);
}
