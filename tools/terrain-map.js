// Paints a map of the generated land to a PNG, to judge the shape of the world: how much sea, how the rivers
// run, where the forests are. It uses the game's own ground painter at a far-zoom step.
//
//   node tools/terrain-map.js <out.png> [seed] [step] [tiles across] [centre x] [centre y]
//
//   node tools/terrain-map.js shots/map.png 4242 16 3072        one texel per tile, 3072 tiles across
//   node tools/terrain-map.js shots/near.png 4242 2 256         the town's surroundings at half size
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import { writePng } from './lib/png.js';

const [, , out, seed = '4242', stepArg = '16', acrossArg = '3072', cxArg = '0', cyArg = '0'] = process.argv;
if (!out) {
  console.error('usage: node tools/terrain-map.js <out.png> [seed] [step] [tiles across] [centre x] [centre y]');
  process.exit(1);
}

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { paintGround } = await server.ssrLoadModule('/src/render/groundpaint.ts');
  const { mainland } = await server.ssrLoadModule('/src/sim/world/terrain.ts');
  const step = +stepArg;
  const block = 1024 / step; // texels per 1024 px square
  const blocks = Math.ceil((+acrossArg * 16) / 1024);
  const size = blocks * block;
  const land = mainland(+seed);
  const img = new Uint32Array(size * size);
  const bx0 = Math.round((+cxArg * 16) / 1024 - blocks / 2);
  const by0 = Math.round((+cyArg * 16) / 1024 - blocks / 2);
  const started = performance.now();
  for (let by = 0; by < blocks; by++)
    for (let bx = 0; bx < blocks; bx++) {
      const px = paintGround(land, (bx0 + bx) * 1024, (by0 + by) * 1024, block, step);
      for (let y = 0; y < block; y++)
        img.set(px.subarray(y * block, (y + 1) * block), (by * block + y) * size + bx * block);
    }
  mkdirSync(dirname(out), { recursive: true });
  writePng(out, new Uint8Array(img.buffer), size, size);
  console.log(
    `wrote ${out}: ${size}×${size} px, ${blocks * 64} tiles across, ${Math.round(performance.now() - started)} ms`,
  );
} finally {
  await server.close();
}
