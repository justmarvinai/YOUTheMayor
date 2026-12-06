import type { Page } from '@playwright/test';

export interface Opened {
  /** Uncaught errors and console errors seen so far. */
  errors: string[];
  /** Every request the page made, as [resource type, URL]. */
  requests: [type: string, url: string][];
}

/** Open the art page (the sprite sheets and interface kit of milestone M1). */
export function openArt(page: Page, query = ''): Promise<Opened> {
  return openGame(page, `?view=art${query ? `&${query.replace(/^\?/, '')}` : ''}`);
}

/** Open the page and wait until the art is drawn and the first frame is on screen. */
export async function openGame(page: Page, query = ''): Promise<Opened> {
  const errors: string[] = [];
  const requests: Opened['requests'] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => requests.push([r.resourceType(), r.url()]));
  await page.goto(`/${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  return { errors, requests };
}

/** The RGBA bytes of a canvas on the page, as a plain array of numbers together with its size. */
export function canvasPixels(page: Page, selector: string): Promise<{ w: number; h: number; hash: number }> {
  return page.evaluate((sel) => {
    const c = document.querySelector(sel) as HTMLCanvasElement;
    const data = (c.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data;
    // FNV-1a over the bytes: enough to tell whether two canvases hold the same picture.
    let h = 0x811c9dc5;
    for (let i = 0; i < data.length; i++) h = Math.imul(h ^ (data[i] as number), 0x01000193);
    return { w: c.width, h: c.height, hash: h >>> 0 };
  }, selector);
}
