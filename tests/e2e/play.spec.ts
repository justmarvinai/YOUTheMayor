// The feel of play in a real browser, against the production build: bubbles that a click pops and whose coins fly
// to the counter, a ripe field harvested by its bubble, the upgrades panel, and the celebration of a new rank.
import { expect, type Page, test } from '@playwright/test';
import { BUILDINGS, buildingIndex } from '../../src/data/buildings';
import { t } from '../../src/data/strings';
import { grant, openWorld, type WorldHandle } from './helpers';

test.describe.configure({ timeout: 120_000 });

const COTTAGE = buildingIndex('home.cottage');
const STALL = buildingIndex('shop.market-stall');
const FARM = buildingIndex('industry.farm-field');
const HALL = buildingIndex('civic.town-hall');

/** What these tests reach besides the world handle: the effects and the economy's bubbles. */
interface PlayHandle extends WorldHandle {
  juice: {
    bubbles: readonly { x: number; y: number; w: number; h: number; bubble: number; field: number }[];
    inFlight: number;
    held: { eq(n: number): boolean };
  };
}

/** Run a function on the page's test handle. */
const handle = <T>(page: Page, fn: (mm: PlayHandle) => T): Promise<T> =>
  page.evaluate(`(${fn.toString()})(window.mm)`) as Promise<T>;

/** Clear the land around the Town Hall and put buildings on it directly, as [definition, tile x, tile y]. */
async function build(page: Page, list: [number, number, number][]): Promise<number[]> {
  return page.evaluate((items) => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    for (let ty = -8; ty < 14; ty++) for (let tx = -16; tx < 24; tx++) mm.world.setNature(tx, ty, 0);
    return items.map(([def, x, y]) => mm.world.place(def, x, y));
  }, list);
}

/** The middle of a bubble on screen in CSS pixels: the first coin bubble, or the first wheat bubble. */
async function bubbleAt(page: Page, kind: 'coin' | 'wheat'): Promise<[number, number]> {
  await page.waitForFunction(
    (k) => (window as unknown as { mm: PlayHandle }).mm.juice.bubbles.some((b) => (k === 'coin') === b.bubble >= 0),
    kind,
  );
  return page.evaluate((k) => {
    const mm = (window as unknown as { mm: PlayHandle }).mm;
    const canvas = mm.renderer.gl.canvas as HTMLCanvasElement;
    const ratio = canvas.width / canvas.clientWidth;
    const b = mm.juice.bubbles.find((r) => (k === 'coin') === r.bubble >= 0) as PlayHandle['juice']['bubbles'][number];
    return [(b.x + b.w / 2) / ratio, (b.y + b.h / 2) / ratio] as [number, number];
  }, kind);
}

test('a click pops a bubble and its coins fly to the counter; a ripe field is harvested by its bubble', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&x=2&y=3');
  await page.locator('.hud-toggle').click();
  const ids = await build(page, [
    [COTTAGE, 2, 2],
    [COTTAGE, 4, 2],
    [COTTAGE, 6, 2],
    [FARM, 2, 6],
  ]);
  const field = ids[3] as number;
  // The player is here and a bubble comes, over one of the cottages: the Town Hall earns too, but its bubble
  // would float up under the rank plate.
  const value = await page.evaluate(
    (homes) => {
      const mm = (window as unknown as { mm: WorldHandle }).mm;
      const eco = mm.city.economy as unknown as {
        visible: readonly number[];
        attend(now: number): void;
        spawn(): { value: { toNumber(): number } } | null;
      };
      eco.attend(mm.world.now);
      eco.visible = homes;
      return eco.spawn()?.value.toNumber() ?? 0;
    },
    ids.slice(0, 3),
  );
  expect(value).toBeGreaterThan(0);
  const coins = (): Promise<number> =>
    handle(page, (mm) => (mm.city.economy.coins as unknown as { toNumber(): number }).toNumber());
  const before = await coins();
  await page.mouse.click(...(await bubbleAt(page, 'coin')));
  expect(
    await handle(page, (mm) => (mm.city.economy as unknown as { bubbles: Map<number, unknown> }).bubbles.size),
  ).toBe(0);
  expect(await coins()).toBeGreaterThanOrEqual(before + value);
  // The coins fly to the counter, which shows them as they land.
  await page.waitForFunction(() => (window as unknown as { mm: PlayHandle }).mm.juice.inFlight > 0);
  await page.waitForFunction(() => {
    const juice = (window as unknown as { mm: PlayHandle }).mm.juice;
    return juice.inFlight === 0 && juice.held.eq(0);
  });

  // A field in its last stage carries a wheat bubble; a click on it brings the harvest in.
  await page.evaluate((id) => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    mm.world.entities.planted[id] = mm.world.now - 3.2 * 15_000;
  }, field);
  const food = (): Promise<number> =>
    handle(page, (mm) => (mm.city.economy as unknown as { food: { toNumber(): number } }).food.toNumber());
  const stored = await food();
  await page.mouse.click(...(await bubbleAt(page, 'wheat')));
  // The status line says how much came in; the number is the economy's business, the words are checked here.
  await expect(page.locator('.status')).toContainText(t('done.harvest', { food: '|' }).split('|')[0] as string);
  expect(await food()).toBeGreaterThan(stored);
  expect(
    await page.evaluate(
      (id) => (window as unknown as { mm: PlayHandle }).mm.juice.bubbles.some((b) => b.field === id),
      field,
    ),
  ).toBe(false);
  expect(errors).toEqual([]);
});

test('the upgrades panel: its button comes with the first offer, U and Escape open and close it, Buy buys', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&bubbles=0');
  await page.locator('.hud-toggle').click();
  const button = page.locator('.panel-btn');
  await expect(button).toBeHidden();
  await grant(page, 1000);
  await build(page, [[COTTAGE, 2, 2]]);
  await expect(button).toContainText(t('panel.upgrades'));
  // One offer the city can pay for: the badge says so.
  await expect(button.locator('.badge')).toHaveText('1');

  await page.keyboard.press('u');
  const panel = page.locator('.upgrades');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(t('upgrade.home.cottage.1'));
  await panel.getByRole('button', { name: `${t('upgrades.buy')} ${t('upgrade.home.cottage.1')}` }).click();
  await expect(page.locator('.status')).toContainText(t('news.upgrade', { name: t('upgrade.home.cottage.1') }));
  expect(
    await handle(page, (mm) =>
      (mm.city.economy as unknown as { upgrades: Set<string> }).upgrades.has('home.cottage.1'),
    ),
  ).toBe(true);
  // Nothing left that the city can pay for: no badge, but the button stays.
  await expect(button.locator('.badge')).toBeHidden();
  await expect(panel).toContainText(t('upgrades.empty'));
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  // One panel at a time: the saves close the upgrades, and the upgrades close the saves.
  await button.click();
  await expect(panel).toBeVisible();
  await page
    .locator('.hud-city')
    .getByRole('button', { name: t('save.open') })
    .click();
  await expect(panel).toBeHidden();
  await expect(page.locator('.saves')).toBeVisible();
  await page.keyboard.press('u');
  await expect(panel).toBeVisible();
  await expect(page.locator('.saves')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a new rank: the claim brings the banner in place of the rank plate and the camera to the Town Hall', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&bubbles=0');
  await page.locator('.hud-toggle').click();
  await grant(page, 10_000);
  await build(page, [
    ...Array.from({ length: 13 }, (_, i): [number, number, number] => [
      COTTAGE,
      -14 + (i % 7) * 2,
      3 + 2 * Math.floor(i / 7),
    ]),
    [STALL, 6, 3],
  ]);
  const hall = await handle(page, (mm) => [mm.world.entities.x[0], mm.world.entities.y[0], mm.world.entities.def[0]]);
  expect(hall[2]).toBe(HALL);
  // Look away first, so that the camera has somewhere to go.
  await handle(page, (mm) => {
    mm.camera.x += 600;
    mm.camera.y += 200;
  });
  await page.locator('.rank-claim').click();
  const banner = page.locator('.banner');
  await expect(banner).toContainText(
    t('banner.rank', { city: await handle(page, (mm) => mm.city.name), rank: 'Village' }),
  );
  await expect(page.locator('.rank')).toBeHidden();
  // The camera glides to the Town Hall and stops there, the hall's middle in the middle of the screen's width.
  const x = ((hall[0] as number) + (BUILDINGS[HALL]?.fw ?? 0) / 2) * 16;
  await page.waitForFunction(
    (want) => Math.abs((window as unknown as { mm: WorldHandle }).mm.camera.x - want) < 0.01,
    x,
  );
  await banner.getByRole('button', { name: t('banner.ok') }).click();
  await expect(banner).toBeHidden();
  await expect(page.locator('.rank')).toBeVisible();
  expect(errors).toEqual([]);
});
