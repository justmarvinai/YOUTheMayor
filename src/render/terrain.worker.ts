// The terrain worker: generates tiles and paints ground pictures off the main thread, so that moving the camera
// over new land never makes a frame late. It rebuilds the terrain from its seed; both sides compute the same land.
import { REGION_CHUNKS } from '../core/units';
import { CHUNK_AREA, generateTiles } from '../sim/world/chunk';
import { mainland, type Terrain } from '../sim/world/terrain';
import { paintGround } from './groundpaint';
import type { TerrainReply, TerrainRequest } from './terrainclient';

let land: Terrain | undefined;

self.onmessage = (e: MessageEvent<TerrainRequest>): void => {
  const m = e.data;
  if (m.kind === 'init') {
    land = mainland(m.seed);
    return;
  }
  if (!land) return;
  if (m.kind === 'tiles') {
    // The 16 chunks of a region, one after the other.
    const terr = new Uint8Array(CHUNK_AREA * REGION_CHUNKS * REGION_CHUNKS);
    const nature = new Uint8Array(terr.length);
    for (let j = 0; j < REGION_CHUNKS; j++)
      for (let i = 0; i < REGION_CHUNKS; i++) {
        const tiles = generateTiles(land, m.rx * REGION_CHUNKS + i, m.ry * REGION_CHUNKS + j);
        terr.set(tiles.terr, (j * REGION_CHUNKS + i) * CHUNK_AREA);
        nature.set(tiles.nature, (j * REGION_CHUNKS + i) * CHUNK_AREA);
      }
    const reply: TerrainReply = { kind: 'tiles', job: m.job, rx: m.rx, ry: m.ry, terr, nature };
    postMessage(reply, { transfer: [terr.buffer, nature.buffer] });
    return;
  }
  const pixels = new Uint8Array(paintGround(land, m.x0, m.y0, m.size, m.step).buffer);
  const reply: TerrainReply = { kind: 'ground', job: m.job, pixels };
  postMessage(reply, { transfer: [pixels.buffer] });
};
