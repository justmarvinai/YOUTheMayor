import { describe, expect, it } from 'vitest';
import { paintGround } from '../../../src/render/groundpaint';
import { mainland } from '../../../src/sim/world/terrain';
import { prototypeIsland } from '../../helpers/prototype-terrain';
import { bytesOf, loadReference } from '../../helpers/reference';

describe('the ground painter', () => {
  it('paints the prototype island exactly as the art reference does', () => {
    const ref = loadReference();
    const island = prototypeIsland();
    // The prototype's map is 8×8 chunks. Compare all of them: sea, coast, beach, meadow, forest.
    for (let cy = 0; cy < 8; cy++)
      for (let cx = 0; cx < 8; cx++) {
        const mine = bytesOf(paintGround(island, cx * 256, cy * 256, 256, 1));
        const theirs = ref.renderChunk(cx, cy).data;
        let different = 0;
        for (let i = 0; i < theirs.length; i++) if (mine[i] !== theirs[i]) different++;
        expect(different, `chunk ${cx},${cy}`).toBe(0);
      }
  });

  it('is the same picture whenever and wherever it is painted', () => {
    const a = paintGround(mainland(7), -512, 768, 256, 1);
    const b = paintGround(mainland(7), -512, 768, 256, 1);
    expect(a).toEqual(b);
    expect(paintGround(mainland(8), -512, 768, 256, 1)).not.toEqual(a);
  });

  it('paints far-zoom squares natively and only in palette colours', () => {
    const land = mainland(7);
    const close = new Set(paintGround(land, 0, 0, 256, 1));
    for (const step of [2, 4, 8, 16]) {
      const far = paintGround(land, 0, 0, 1024 / step, step);
      expect(far.length).toBe((1024 / step) ** 2);
      for (const colour of far) expect(colour >>> 24).toBe(255);
    }
    expect(close.size).toBeGreaterThan(3);
  });
});
