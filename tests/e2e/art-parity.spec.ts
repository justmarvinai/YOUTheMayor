// The acceptance test of milestone M1: in a real browser, the TypeScript art paints exactly what the prototype's
// art code paints. tests/unit/art/reference-parity.test.ts compares sprite by sprite outside a browser; this one
// compares the finished sheet, through the real canvas path.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openGame } from './helpers';

const REFERENCE_JS = new URL('../../docs/art/art-reference.js', import.meta.url);
const REFERENCE_PNG = new URL('../../docs/art/reference-sheet.png', import.meta.url);

/** Parts 1 to 4 of the art reference. Parts 5 and 6 need the prototype's game state. */
function referenceArtCode(): string {
  const text = readFileSync(REFERENCE_JS, 'utf8');
  const cut = text.indexOf('Part 5: terrain', text.indexOf("'use strict'"));
  if (cut < 0) throw new Error('Could not find the start of part 5 in the art reference');
  return text.slice(0, text.lastIndexOf('\n', cut));
}

for (const zoom of [2, 3]) {
  test(`the prototype's own code paints the same sheet at ${zoom}x`, async ({ page }) => {
    const { errors } = await openGame(page, `?zoom=${zoom}`);
    // Run the untouched reference next to the game. Its top-level names become page globals; the game's own
    // code is in modules and cannot collide with them. The last line hands over the two functions needed here.
    await page.addScriptTag({ content: `${referenceArtCode()}\n;window.mmReference = { buildArt, spriteSheet };` });
    const result = await page.evaluate((z) => {
      type Reference = { buildArt(): void; spriteSheet(scale: number): { c: HTMLCanvasElement } };
      const { buildArt, spriteSheet } = (window as unknown as { mmReference: Reference }).mmReference;
      buildArt();
      const ref = spriteSheet(z).c;
      const mine = document.querySelector('#sheet-reference') as HTMLCanvasElement;
      const bytes = (c: HTMLCanvasElement): Uint8ClampedArray =>
        (c.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data;
      const a = bytes(ref);
      const b = bytes(mine);
      let different = 0;
      if (a.length === b.length) for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) different++;
      return { ref: [ref.width, ref.height], mine: [mine.width, mine.height], different };
    }, zoom);
    expect(errors).toEqual([]);
    expect(result.mine).toEqual(result.ref);
    expect(result.different).toBe(0);
  });
}

test('the sheet is identical to docs/art/reference-sheet.png', async ({ page }) => {
  // The stored image is the prototype's sheet at 4x (1680 x 2084) on a slightly larger grass-coloured page.
  await openGame(page, '?zoom=4');
  const png = readFileSync(REFERENCE_PNG).toString('base64');
  const result = await page.evaluate(async (b64) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const mine = document.querySelector('#sheet-reference') as HTMLCanvasElement;
    const stored = new OffscreenCanvas(image.width, image.height);
    const g = stored.getContext('2d') as OffscreenCanvasRenderingContext2D;
    g.drawImage(image, 0, 0);
    const a = g.getImageData(0, 0, mine.width, mine.height).data;
    const b = (mine.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, mine.width, mine.height).data;
    let different = 0;
    for (let i = 0; i < a.length; i += 4)
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) different++;
    return { stored: [image.width, image.height], mine: [mine.width, mine.height], different };
  }, png);
  expect(result.mine).toEqual([1680, 2084]);
  expect(result.stored[0]).toBeGreaterThanOrEqual(1680);
  expect(result.stored[1]).toBeGreaterThanOrEqual(2084);
  expect(result.different).toBe(0);
});
