// Renders the far-zoom versions of chosen sprites next to each other, to judge how a sprite survives reduction.
//
//   node tools/lod-sheet.js <out.png> [scale] [same]
//
// Each row is one sprite at full size and at 1/2, 1/4, 1/8 and 1/16.
// With 'same' as a third argument, small levels are enlarged to the size of the original, to compare pixel by pixel.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import { writePng } from './lib/png.js';

const [, , out, scaleArg = '2', same = ''] = process.argv;
if (!out) {
  console.error('usage: node tools/lod-sheet.js <out.png> [scale] [same]');
  process.exit(1);
}
const ROWS = [
  'home.cottage.v0',
  'home.cottage.v3',
  'home.townhouse.v1',
  'home.apartments.v0',
  'home.glass-tower.v0',
  'industry.farm-field.wheat.s3',
  'industry.workshop',
  'shop.market-stall',
  'shop.bank',
  'civic.town-hall',
  'civic.fountain.f0',
  'power.wind-turbine',
  'nature.tree.round.v0',
  'nature.tree.pine.v0',
  'nature.tree.blossom',
  'nature.bush.v1',
  'nature.rock',
  'decor.lamp-post',
  'road.asphalt.m05',
  'road.asphalt.m15',
  'vehicle.car.red.r',
  'people.citizen.v03.f0',
];

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { buildArt } = await server.ssrLoadModule('/src/art/registry.ts');
  const { buildAtlas, atlasRect, ATLAS_LEVELS } = await server.ssrLoadModule('/src/art/atlas.ts');
  const { worldAtlasInputs } = await server.ssrLoadModule('/src/render/worldatlas.ts');
  const { ci } = await server.ssrLoadModule('/src/core/color.ts');
  const inputs = worldAtlasInputs(buildArt());
  const scale = +scaleArg;
  const a = buildAtlas(inputs);
  console.log(`atlas ${a.width}×${a.height}, ${a.entries} entries, ${Math.round(a.fill * 100)}% used`);

  const cellW = 70;
  const W = (cellW * ATLAS_LEVELS + 6) * scale;
  const rowH = ROWS.map((id) => atlasRect(a, a.index.get(id), 0).h + 6);
  const H = rowH.reduce((a, b) => a + b, 0) * scale;
  const img = new Uint32Array(W * H).fill(ci('#58a34f'));
  let y0 = 0;
  ROWS.forEach((id, r) => {
    const src = new Uint32Array(a.colour.buffer);
    for (let level = 0; level < ATLAS_LEVELS; level++) {
      const rc = atlasRect(a, a.index.get(id), level);
      const k = same ? scale << level : scale;
      const x0 = (level * cellW + 3) * scale;
      for (let j = 0; j < rc.h * k; j++)
        for (let i = 0; i < rc.w * k; i++) {
          const c = src[(rc.y + ((j / k) | 0)) * a.width + rc.x + ((i / k) | 0)];
          const px = x0 + i;
          const py = (y0 + 3) * scale + j;
          if (c && px < W && py < H) img[py * W + px] = c;
        }
    }
    y0 += rowH[r];
  });
  mkdirSync(dirname(out), { recursive: true });
  writePng(out, new Uint8Array(img.buffer), W, H);
  console.log(`wrote ${out}: ${W}×${H}`);
} finally {
  await server.close();
}
