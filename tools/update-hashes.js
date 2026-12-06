// Accept changed sprite pixels on purpose: rewrites tests/unit/art/sprite-hashes.json from the current art.
// Run it only after looking at the changed sprites; the diff of the JSON file then shows exactly which ids moved.
import { spawnSync } from 'node:child_process';

const run = spawnSync('npx', ['vitest', 'run', 'tests/unit/art/hashes.test.ts'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, UPDATE_SPRITE_HASHES: '1' },
});
process.exit(run.status ?? 1);
