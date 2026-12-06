// Saving in a real browser, against the production build: the acceptance check of milestone M3. A town built with
// the build bar is all there after a reload; exported, deleted and imported again, it comes back.
import { expect, type Page, test } from '@playwright/test';
import { t } from '../../src/data/strings';
import { grant, openWorld, pick, type WorldHandle } from './helpers';

test.describe.configure({ timeout: 120_000 });

/** Everything a save keeps that the player can see: buildings, ground, land and where the camera looks. */
function town(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    await mm.saving.idle();
    const e = mm.world.entities;
    const buildings: string[] = [];
    for (let id = 0; id < e.span; id++)
      if (e.alive(id)) buildings.push(`${e.def[id]} at ${e.x[id]},${e.y[id]} look ${e.variant[id]}`);
    // The starting land and a ring around it: covers and nature, tile by tile.
    let ground = '';
    for (let ty = -28; ty < 28; ty++)
      for (let tx = -28; tx < 28; tx++) ground += `${mm.world.cover(tx, ty)}.${mm.world.nature(tx, ty)} `;
    return {
      city: mm.city.name,
      rank: mm.city.economy.rank,
      plots: mm.city.land.count,
      buildings: buildings.sort(),
      ground,
      camera: [mm.camera.x, mm.camera.y, mm.camera.zoom],
      slot: mm.saving.slot,
    };
  });
}

test('a town is all there after a reload, and comes back from an exported file after its slot is deleted', async ({
  page,
}, info) => {
  // No bubbles: one could come between a click and the map.
  const { errors } = await openWorld(page, 'bubbles=0');
  const bar = (name: string): Promise<void> => pick(page, name);
  const status = page.locator('.status');
  const slot1 = page.locator('.save-slot').first();
  // A new city opens at the Town Hall at zoom 2, the screen's middle on tile (0, 1): a tile's middle on screen.
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5) * 32, 450 + (ty - 0.5) * 32];
  await page.locator('.hud-toggle').click();
  await page.evaluate(() => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    for (let ty = -4; ty < 12; ty++) for (let tx = -14; tx < 16; tx++) mm.world.setNature(tx, ty, 0);
  });
  // A Village, so that the gravel path is open.
  await grant(page, 10_000, 2);

  // A small town, built with the build bar: a home, a market stall, a field, a street and a path.
  await bar(t('building.home.cottage'));
  await page.mouse.click(...at(3, 3));
  await bar(t('building.shop.market-stall'));
  await page.mouse.click(...at(7, 3));
  await bar(t('building.industry.farm-field'));
  await page.mouse.click(...at(-9, 4));
  await bar(t('cover.road.asphalt'));
  await page.mouse.move(...at(-6, 6));
  await page.mouse.down();
  await page.mouse.move(...at(2, 6), { steps: 6 });
  await page.mouse.move(...at(10, 6), { steps: 6 });
  await page.mouse.up();
  await bar(t('cover.path.gravel'));
  await page.mouse.move(...at(4, 7));
  await page.mouse.down();
  await page.mouse.move(...at(4, 9), { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press('Escape');
  // Somewhere else to look from, zoomed out.
  await page.mouse.move(700, 300);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(640, 260, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await page.keyboard.press('-');
  const built = (await town(page)) as { buildings: string[]; camera: number[]; rank: number };
  expect(built.buildings.length).toBe(4);
  expect(built.rank).toBe(2);
  expect(built.camera[2]).toBe(1);

  // A reload saves on the way out and comes back to the same town, seen from the same place.
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  expect(await town(page)).toEqual(built);
  await expect(page.locator('.hud-city')).toContainText(/Saved at/);

  // Exported to a file.
  await page
    .locator('.hud-city')
    .getByRole('button', { name: t('save.open') })
    .click();
  await expect(slot1).toContainText(t('save.playing'));
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    slot1.getByRole('button', { name: t('save.export') }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^Fernfield \d{4}-\d\d-\d\d\.mayor$/);
  const file = info.outputPath('town.mayor');
  await download.saveAs(file);

  // Deleted: the slot asks once more, then a new city takes its place.
  await slot1.getByRole('button', { name: t('save.delete') }).click();
  await slot1.getByRole('button', { name: t('save.sure.delete') }).click();
  await expect(status).toContainText(t('save.deleted', { slot: 1 }));
  const fresh = (await town(page)) as { buildings: string[] };
  expect(fresh.buildings.length).toBe(1);

  // Imported into the slot again: the town is back, and stays after another reload.
  await slot1.getByRole('button', { name: t('save.import') }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    slot1.getByRole('button', { name: t('save.sure.replace') }).click(),
  ]);
  await chooser.setFiles(file);
  await expect(status).toContainText(t('save.imported', { city: 'Fernfield' }));
  expect(await town(page)).toEqual(built);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  expect(await town(page)).toEqual(built);
  expect(errors).toEqual([]);
});

test('a file that is not a save is refused, and the city in the slot stays', async ({ page }, info) => {
  const { errors } = await openWorld(page);
  await page.locator('.hud-toggle').click();
  const before = await town(page);
  await page
    .locator('.hud-city')
    .getByRole('button', { name: t('save.open') })
    .click();
  const slot2 = page.locator('.save-slot').nth(1);
  // An empty slot imports without asking.
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    slot2.getByRole('button', { name: t('save.import') }).click(),
  ]);
  const letter = info.outputPath('letter.mayor');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(letter, 'Dear mayor, this is a letter.');
  await chooser.setFiles(letter);
  await expect(page.locator('.status')).toContainText(t('save.error.import', { why: t('save.error.not-a-save') }));
  expect(await town(page)).toEqual(before);
  await expect(slot2).toContainText(t('save.empty'));
  expect(errors).toEqual([]);
});

test('a second tab plays without saving, and says so', async ({ context }) => {
  const first = await context.newPage();
  await openWorld(first);
  const second = await context.newPage();
  const { errors } = await openWorld(second);
  await expect(second.locator('.hud-city')).toContainText(t('save.off.tab'));
  // It shows the city of the first tab.
  expect(await second.evaluate(() => (window as unknown as { mm: WorldHandle }).mm.city.name)).toBe('Fernfield');
  expect(errors).toEqual([]);
});
