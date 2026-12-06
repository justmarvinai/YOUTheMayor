// Shared by the art tools: serve the project with the Vite dev server (the art is TypeScript, so pages cannot be
// opened as files), open a page in headless Chromium and wait until it says it is ready.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

/**
 * @param {string} target  page path with optional query and hash, e.g. `tools/sheet.html?ids=home.*#8`
 * @param {{ width?: number, height?: number }} [viewport]
 */
export async function openPage(target, viewport = {}) {
  const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, strictPort: false } });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('The dev server did not start');

  const browser = await chromium.launch();
  const close = async () => {
    await browser.close();
    await server.close();
  };
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: viewport.width ?? 1500, height: viewport.height ?? 900 } });
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error('pageerror:', e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error('console:', m.text());
    });
    await page.goto(`http://127.0.0.1:${address.port}/${target.replace(/^\.?\//, '')}`);
    // Every tool page sets this flag once its art is drawn.
    await page.waitForFunction(() => document.documentElement.dataset.ready === '1', undefined, { timeout: 120000 });
    return { page, errors, close };
  } catch (e) {
    await close();
    throw e;
  }
}
