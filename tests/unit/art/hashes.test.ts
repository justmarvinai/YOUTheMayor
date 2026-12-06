// Accepted art is frozen. Every sprite's pixels are hashed and compared with tests/unit/art/sprite-hashes.json.
// If a sprite's pixels change, this fails until the change is accepted on purpose:
//   1. look at the sprite on the contact sheet (npm run sheet),
//   2. run `npm run hashes:update`, and commit the updated JSON with the art change.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildArt } from '../../../src/art/registry';
import { fingerprintAll } from '../../helpers/sprite-hash';

const file = fileURLToPath(new URL('./sprite-hashes.json', import.meta.url));
const update = process.env.UPDATE_SPRITE_HASHES === '1';

describe('sprite pixels', () => {
  it('match the accepted hashes', () => {
    const now = fingerprintAll(buildArt());
    if (update || !existsSync(file)) {
      writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
      if (update) return;
      throw new Error('sprite-hashes.json did not exist and was created. Check it and run the tests again.');
    }
    const accepted = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
    const changed = Object.keys(now).filter((id) => id in accepted && accepted[id] !== now[id]);
    const added = Object.keys(now).filter((id) => !(id in accepted));
    const removed = Object.keys(accepted).filter((id) => !(id in now));
    const report = [
      ...changed.map((id) => `changed  ${id}\n           was ${accepted[id]}\n           now ${now[id]}`),
      ...added.map((id) => `new      ${id}`),
      ...removed.map((id) => `removed  ${id}`),
    ];
    expect(
      report,
      'Sprite pixels differ from the accepted art. If this is intended, look at the sprites on the contact sheet, ' +
        'then run `npm run hashes:update`.',
    ).toEqual([]);
  });
});
