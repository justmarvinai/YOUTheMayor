// Review sheets of the world view: the same town at the far zoom levels by day and by night, and up close by day,
// at dusk and by night. For the owner, copy them into docs/art/review/ with the prefix of the batch.
//
//   node tools/review-world.js [out folder] [buildings]
//
//   node tools/review-world.js                      writes shots/review/world-*.png
//   node tools/review-world.js shots/review 8000    with a bigger town
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openPage } from './lib/page.js';

const [, , out = 'shots/review', buildings = '2500'] = process.argv;
const W = 640;
const H = 400;
const town = `stress=${buildings}&x=4&y=4&t=5&hud=0`;

const { page, close } = await openPage(`index.html?${town}&zoom=2&day=0.3`, { width: W, height: H });
const origin = new URL(page.url()).origin;

/** A screenshot of the world page with these query parameters, as a data URL. */
async function shot(query, width = W, height = H) {
  await page.setViewportSize({ width, height });
  await page.goto(`${origin}/index.html?${town}&${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', undefined, { timeout: 120000 });
  return `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
}

const CSS = `
  body { margin: 0; padding: 16px; background: #1b192b; color: #f6ecd6; font: 16px/22px ui-monospace, monospace; }
  h1 { font-size: 22px; margin: 0 0 4px; color: #fff8c9; }
  p { margin: 0 0 12px; color: #a9a4c9; max-width: 1200px; }
  table { border-collapse: separate; border-spacing: 12px 10px; margin-left: -12px; }
  th { text-align: left; font-weight: normal; color: #f9c846; }
  td.label { color: #f9c846; vertical-align: top; white-space: nowrap; }
  .frame { border: 2px solid #14111f; overflow: hidden; }
  .frame img { display: block; image-rendering: pixelated; }
`;

/** One picture, or its middle enlarged by a whole factor. */
function frame(src, width, height, enlarge = 1) {
  const w = Math.floor(width / enlarge);
  const h = Math.floor(height / enlarge);
  const style =
    enlarge === 1
      ? ''
      : `width:${width * enlarge}px;margin:${-((height - h) >> 1) * enlarge}px 0 0 ${-((width - w) >> 1) * enlarge}px`;
  return `<div class="frame" style="width:${w * enlarge}px;height:${h * enlarge}px"><img src="${src}" style="${style}"></div>`;
}

async function sheet(file, title, text, body) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.setContent(`<style>${CSS}</style><h1>${title}</h1><p>${text}</p>${body}`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  // The sheet is as wide as its widest row.
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.body.offsetHeight]);
  await page.setViewportSize({ width: size[0], height: size[1] });
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, file), fullPage: true });
  console.log(`wrote ${join(out, file)}`);
}

try {
  const zooms = [
    ['1/2', '0.5'],
    ['1/4', '0.25'],
    ['1/8', '0.125'],
  ];
  const count = Number(buildings).toLocaleString('en');
  const rows = [];
  for (const [label, zoom] of zooms)
    rows.push({ label, day: await shot(`zoom=${zoom}&day=0.3`), night: await shot(`zoom=${zoom}&day=0.85`) });
  await sheet(
    'world-far.png',
    'Far zoom by day and by night',
    `A town of ${count} test buildings at 1/2, 1/4 and 1/8, one screen pixel per picture pixel, as the game shows it.`,
    `<table><tr><th></th><th>Day</th><th>Night</th></tr>${rows
      .map(
        (r) =>
          `<tr><td class="label">Zoom ${r.label}</td><td>${frame(r.day, W, H)}</td><td>${frame(r.night, W, H)}</td></tr>`,
      )
      .join('')}</table>`,
  );

  const close2 = [];
  for (const [label, day] of [
    ['Day', '0.3'],
    ['Dusk', '0.7'],
    ['Night', '0.85'],
  ])
    close2.push({ label, src: await shot(`zoom=2&day=${day}`, 960, 600) });
  await sheet(
    'world-close.png',
    'Close zoom: the town at 2×, by day, at dusk and by night',
    'Sprites, shadows in one layer, depth sorting, cloud shadows, gulls, street lamps, lit windows and glows, drawn by the new WebGL renderer.',
    `<table>${close2.map((r) => `<tr><td class="label">${r.label}</td><td>${frame(r.src, 960, 600)}</td></tr>`).join('')}</table>`,
  );
} finally {
  await close();
}
