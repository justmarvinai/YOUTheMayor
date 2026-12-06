// Review sheets of the world view for the owner: the same town in both far-zoom looks at 1/2, 1/4 and 1/8,
// once at true size and once enlarged, and the town up close by day and by night.
//
//   node tools/review-world.js [out folder] [buildings]
//
//   node tools/review-world.js                      writes docs/art/review/m2-*.png
//   node tools/review-world.js shots/review 8000    somewhere else, with a bigger town
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openPage } from './lib/page.js';

const [, , out = 'docs/art/review', buildings = '2500'] = process.argv;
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
  /** The same view in both looks at the three far zoom levels. */
  const looks = async (day) => {
    const rows = [];
    for (const [label, zoom] of zooms)
      rows.push({
        label,
        bold: await shot(`zoom=${zoom}&day=${day}&lod=bold`),
        clean: await shot(`zoom=${zoom}&day=${day}&lod=clean`),
      });
    return (enlarge) =>
      `<table><tr><th></th><th>A: Bold (keeps a dark outline at 1/2)</th><th>B: Clean (no outlines)</th></tr>${rows
        .map(
          (r) =>
            `<tr><td class="label">Zoom ${r.label}</td><td>${frame(r.bold, W, H, enlarge)}</td><td>${frame(r.clean, W, H, enlarge)}</td></tr>`,
        )
        .join('')}</table>`;
  };
  const count = Number(buildings).toLocaleString('en');
  const day = await looks('0.3');
  await sheet(
    'm2-far-zoom-true-size.png',
    'M2 far zoom: the two looks at true size',
    `The same town of ${count} test buildings by day, one screen pixel per picture pixel, as the game shows it.`,
    day(1),
  );
  await sheet(
    'm2-far-zoom-enlarged.png',
    'M2 far zoom: the two looks, middle of the picture enlarged 3×',
    'The middle of the same pictures, enlarged for a close look at single buildings. The game never shows them this large.',
    day(3),
  );
  const night = await looks('0.85');
  await sheet(
    'm2-far-zoom-night.png',
    'M2 far zoom by night: the two looks at true size',
    'Lit windows and street lights, and headlights on the roads from 1/4 outwards.',
    night(1),
  );

  const close2 = [];
  for (const [label, day] of [
    ['Day', '0.3'],
    ['Dusk', '0.7'],
    ['Night', '0.85'],
  ])
    close2.push({ label, src: await shot(`zoom=2&day=${day}`, 960, 600) });
  await sheet(
    'm2-close-zoom.png',
    'M2 close zoom: the renderer at 2×, by day, at dusk and by night',
    'Sprites, shadows in one layer, depth sorting, cloud shadows, gulls, street lamps, lit windows and glows, drawn by the new WebGL renderer.',
    `<table>${close2.map((r) => `<tr><td class="label">${r.label}</td><td>${frame(r.src, 960, 600)}</td></tr>`).join('')}</table>`,
  );
} finally {
  await close();
}
