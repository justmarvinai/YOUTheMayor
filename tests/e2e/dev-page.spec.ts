// The development page in a real browser, against the production build.
import { expect, test } from '@playwright/test';
import { t } from '../../src/data/strings';
import { canvasPixels, openGame } from './helpers';

test('boots without errors and makes no outside requests', async ({ page, baseURL }) => {
  const { errors, requests } = await openGame(page);
  expect(errors).toEqual([]);
  await expect(page.locator('h1')).toHaveText(t('app.title'));
  await expect(page.locator('#stats')).toContainText(/\d+ sprites/);

  // No network at run time, no CDN: everything comes from our own origin or is generated in the page.
  const outside = requests.filter(([, url]) => !url.startsWith(baseURL as string) && !/^(data|blob):/.test(url));
  expect(outside).toEqual([]);
});

test('all art is drawn in code: no image files are requested', async ({ page }) => {
  const { requests } = await openGame(page);
  const imageFiles = requests.filter(([type, url]) => type === 'image' && !url.startsWith('data:'));
  expect(imageFiles).toEqual([]);
  expect(await page.locator('img, svg').count()).toBe(0);

  // Interface frames are generated pixels handed to CSS.
  const panel = await page.locator('#kit').evaluate((n) => getComputedStyle(n).borderImageSource);
  expect(panel).toMatch(/^url\("data:image\/png;base64,/);
});

test('the pixel font is self-hosted and loaded', async ({ page, baseURL }) => {
  const { requests } = await openGame(page);
  const fonts = requests.filter(([type]) => type === 'font').map(([, url]) => url);
  expect(fonts.length).toBeGreaterThan(0);
  for (const url of fonts) expect(url.startsWith(baseURL as string)).toBe(true);
  expect(await page.evaluate(() => document.fonts.check('18.667px "Jersey 10"'))).toBe(true);
  const family = await page.locator('h1').evaluate((n) => getComputedStyle(n).fontFamily);
  expect(family).toContain('Jersey 10');
});

test('zoom buttons redraw the sheets at whole multiples', async ({ page }) => {
  await openGame(page);
  const sheet = page.locator('#sheet-reference');
  await expect(sheet).toHaveJSProperty('width', 420 * 2);
  await page
    .getByRole('button', { name: t('dev.zoom.option', { n: 3 }) })
    .first()
    .click();
  await expect(sheet).toHaveJSProperty('width', 420 * 3);
  await page
    .getByRole('button', { name: t('dev.zoom.option', { n: 4 }) })
    .first()
    .click();
  await expect(sheet).toHaveJSProperty('width', 420 * 4);
  // A canvas pixel is always a whole number of screen pixels.
  expect(await sheet.evaluate((c: HTMLCanvasElement) => c.getBoundingClientRect().width)).toBe(420 * 4);
});

test('night lights the windows, and pointing at a sprite names it', async ({ page }) => {
  await openGame(page);
  const day = await canvasPixels(page, '#sheet-registry');
  await page.getByRole('button', { name: t('dev.night') }).click();
  await expect(page.locator('.sheet.is-night')).toHaveCount(1);
  const night = await canvasPixels(page, '#sheet-registry');
  expect(night.w).toBe(day.w);
  expect(night.hash).not.toBe(day.hash);

  // A lit window is brighter than anything the night grade leaves behind.
  const brightest = await page.locator('#sheet-registry').evaluate((c: HTMLCanvasElement) => {
    const d = (c.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data;
    let max = 0;
    for (let i = 0; i < d.length; i += 4)
      max = Math.max(max, (d[i] as number) + (d[i + 1] as number) + (d[i + 2] as number));
    return max;
  });
  expect(brightest).toBeGreaterThan(600);

  // The first sprite on the sheet is the first cottage: 6 px in, below the 12 px title line, at 2x.
  const box = (await page.locator('#sheet-registry').boundingBox()) as { x: number; y: number };
  await page.mouse.move(box.x + (6 + 16) * 2, box.y + (6 + 12 + 20) * 2);
  await expect(page.locator('#readout')).toContainText('home.cottage.v0');
  await expect(page.locator('#readout')).toContainText(t('registry.hover.night'));
});

test('buttons show their pressed art while held', async ({ page }) => {
  await openGame(page);
  const button = page.getByRole('button', { name: t('kit.button.primary') });
  const source = (): Promise<string> => button.evaluate((n) => getComputedStyle(n).borderImageSource);
  const up = await source();
  // The art is 13 px tall at 2x and is never stretched in height.
  expect(((await button.boundingBox()) as { height: number }).height).toBe(26);
  await button.hover();
  await page.mouse.down();
  const down = await source();
  await page.mouse.up();
  expect(down).not.toBe(up);
  expect(await source()).toBe(up);
});
