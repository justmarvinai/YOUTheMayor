// The screenshot script from appendix E of the art bible, adapted to this project: the art is TypeScript, so
// pages are served by the Vite dev server instead of being opened as files.
//
//   node tools/shot.js <page[?query][#zoom]> <out.png> [width] [height] [selector]
//
//   node tools/shot.js tools/sheet.html#8 shots/sheet.png                       every sprite at 8x
//   node tools/shot.js "tools/sheet.html?ids=home.*,shop.bank#6" shots/a.png    only some sprites
//   node tools/shot.js "tools/sheet.html?ids=home.*&night=1#6" shots/n.png      by night
//   node tools/shot.js "index.html?zoom=3" shots/page.png 1400 900              the development page
//   node tools/shot.js index.html shots/kit.png 1100 900 "#kit"                 one element of a page
//
// Then open the PNG and look at it. Never judge a sprite from its code.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { openPage } from './lib/page.js';

const [, , target, out, w = '1500', h = '900', selector] = process.argv;
if (!target || !out) {
  console.error('usage: node tools/shot.js <page[?query][#zoom]> <out.png> [width] [height] [selector]');
  process.exit(1);
}

const { page, errors, close } = await openPage(target, { width: +w, height: +h });
try {
  mkdirSync(dirname(out), { recursive: true });
  if (selector) await page.locator(selector).first().screenshot({ path: out });
  else await page.screenshot({ path: out, fullPage: true });
  console.log(`wrote ${out}`);
} finally {
  await close();
}
process.exit(errors.length ? 1 : 0);
