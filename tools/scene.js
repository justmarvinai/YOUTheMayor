// A scene for the art loop (appendix E of the art bible): chosen buildings in the world view, every look of each, in
// a row on cleared grass with a road along their front, at one zoom and time of day. A building that has to stand by
// the water gets a second picture, at the first stretch of shore near the town.
//
//   node tools/scene.js <out.png> <building ids> [zoom] [day] [width] [height]
//
//   node tools/scene.js shots/scene.png industry.quarry,civic.school 3 0.3
//   node tools/scene.js shots/night.png industry.quarry,civic.school 3 0.9       by night
//   node tools/scene.js shots/far.png civic.park 1 0.3 900 500                   at zoom 1
//
// Ids are those of src/data/buildings. With a shore building the second picture is written beside the first, with
// `-shore` before its extension. Then open the PNGs and look at them. Never judge a sprite from its code.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { openPage } from './lib/page.js';

const [, , out, list, zoom = '3', day = '0.3', w = '1000', h = '600'] = process.argv;
if (!out || !list) {
  console.error('usage: node tools/scene.js <out.png> <building ids> [zoom] [day] [width] [height]');
  process.exit(1);
}

const query = `test=1&title=0&life=0&hud=0&bubbles=0&sky=0&t=0.4&day=${day}&zoom=${zoom}&x=0&y=0`;
const { page, close } = await openPage(`index.html?${query}`, { width: +w, height: +h });
try {
  mkdirSync(dirname(out), { recursive: true });
  const shore = await page.evaluate(
    async ([ids]) => {
      const { BUILDINGS, buildingIndex } = await import('/src/data/buildings/index.ts');
      const { coverCode } = await import('/src/data/covers.ts');
      const mm = window.mm;
      const world = mm.world;
      const WATER = 0;
      const ROAD = coverCode('road.asphalt');
      const free = (x, y) => world.terr(x, y) !== WATER && world.occupant(x, y) < 0 && world.cover(x, y) === 0;
      const looks = ids.flatMap((id) => {
        const d = buildingIndex(id);
        return BUILDINGS[d].variants.map((_, v) => ({ d, v, def: BUILDINGS[d] }));
      });
      const row = looks.filter((l) => l.def.site !== 'shore');
      const coast = looks.filter((l) => l.def.site === 'shore');
      // The row: on the first free, dry stretch near the town, a tile between buildings, their lower edges lined up
      // on one row and the road on the row below it.
      const width = row.reduce((n, l) => n + l.def.fw + 1, 1);
      const tall = Math.max(1, ...row.map((l) => l.def.fh));
      const fits = (x0, y0, wt, ht) => {
        for (let y = y0; y < y0 + ht; y++) for (let x = x0; x < x0 + wt; x++) if (!free(x, y)) return false;
        return true;
      };
      let at = null;
      for (let r = 0; r < 120 && !at; r += 2)
        for (const [x, y] of [
          [r, 4],
          [-r, 4],
          [r, -r],
          [-r, r],
          [r, r],
          [-r, -r],
        ])
          if (!at && fits(x - 1, y - 2, width + 2, tall + 4)) at = [x, y];
      if (row.length && !at) throw new Error('No free stretch of land for the row');
      if (row.length) {
        const [x0, y0] = at;
        for (let y = y0 - 2; y < y0 + tall + 2; y++)
          for (let x = x0 - 1; x < x0 + width + 1; x++) world.setNature(x, y, 0);
        let x = x0 + 1;
        for (const l of row) {
          world.place(l.d, x, y0 + tall - l.def.fh, l.v);
          x += l.def.fw + 1;
        }
        for (let x = x0; x < x0 + width; x++) world.setCover(x, y0 + tall, ROAD);
        mm.camera.x = (x0 + width / 2) * 16;
        mm.camera.y = (y0 + tall / 2 + 0.5) * 16;
      }
      // The shore: dry, free ground with water beside a side of the footprint, the next one a tile further along.
      let spot = null;
      if (coast.length) {
        const byWater = (x, y, fw, fh) => {
          for (let i = 0; i < fw; i++)
            if (world.terr(x + i, y - 1) === WATER || world.terr(x + i, y + fh) === WATER) return true;
          for (let j = 0; j < fh; j++)
            if (world.terr(x - 1, y + j) === WATER || world.terr(x + fw, y + j) === WATER) return true;
          return false;
        };
        for (let r = 2; r < 200 && !spot; r++)
          for (let k = -r; k <= r && !spot; k++)
            for (const [x, y] of [
              [k, -r],
              [k, r],
              [-r, k],
              [r, k],
            ]) {
              const { fw, fh } = coast[0].def;
              if (!spot && fits(x, y, fw, fh) && byWater(x, y, fw, fh)) spot = [x, y];
            }
        if (!spot) throw new Error('No shore near the town');
        let placed = 0;
        for (let r = 0; r < 12 && placed < coast.length; r++)
          for (let k = -r; k <= r && placed < coast.length; k++)
            for (const [dx, dy] of [
              [k, -r],
              [k, r],
              [-r, k],
              [r, k],
            ]) {
              const l = coast[placed];
              if (!l) break;
              const x = spot[0] + dx * 3,
                y = spot[1] + dy * 3;
              if (
                fits(x - 1, y - 1, l.def.fw + 2, l.def.fh + 2) ||
                (fits(x, y, l.def.fw, l.def.fh) && byWater(x, y, l.def.fw, l.def.fh))
              ) {
                if (!byWater(x, y, l.def.fw, l.def.fh)) continue;
                for (let j = -1; j <= l.def.fh; j++)
                  for (let i = -1; i <= l.def.fw; i++) world.setNature(x + i, y + j, 0);
                world.place(l.d, x, y, l.v);
                placed++;
              }
            }
      }
      return spot && { x: spot[0], y: spot[1], alone: !row.length };
    },
    [list.split(',')],
  );
  const snap = async (file) => {
    await page.evaluate(() => window.mm.settled());
    await page.waitForTimeout(400);
    await page.screenshot({ path: file });
    console.log(`wrote ${file}`);
  };
  if (!shore || !shore.alone) await snap(out);
  if (shore) {
    await page.evaluate(
      ([x, y]) => {
        window.mm.camera.x = (x + 1) * 16;
        window.mm.camera.y = (y + 1) * 16;
      },
      [shore.x, shore.y],
    );
    await snap(shore.alone ? out : out.replace(/(\.png)?$/, '-shore.png'));
  }
} finally {
  await close();
}
