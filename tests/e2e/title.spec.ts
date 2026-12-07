// The title screen and coming back, in a real browser against the production build: a first visit offers a new
// city, a later one Continue; New City takes the first empty slot, or a slot the player picks once all are full;
// and time away is paid as idle income with a "Welcome back" panel, after a reload and after a hidden tab.
import { expect, type Page, test } from '@playwright/test';
import { buildingIndex } from '../../src/data/buildings';
import { t } from '../../src/data/strings';
import { grant, openWorld, type WorldHandle } from './helpers';

test.describe.configure({ timeout: 120_000 });

const HOUR = 3_600_000;
const COTTAGE = buildingIndex('home.cottage');

interface TitleHandle extends WorldHandle {
  city: WorldHandle['city'] & { lastPlayed: number; economy: { coins: { toNumber(): number } } };
  saving: WorldHandle['saving'] & { savedAt: number; save(): Promise<void> };
}

/** Run a function on the page's test handle. */
const handle = <T>(page: Page, fn: (mm: TitleHandle) => T): Promise<T> =>
  page.evaluate(`(${fn.toString()})(window.mm)`) as Promise<T>;

const coins = (page: Page): Promise<number> => handle(page, (mm) => mm.city.economy.coins.toNumber());

/** Reload, and wait until the title screen's first view is complete. */
async function reload(page: Page): Promise<void> {
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
}

/** Put cottages beside the Town Hall, so that the city earns. */
function cottages(page: Page, n: number): Promise<void> {
  return page.evaluate(
    ([def, count]) => {
      const mm = (window as unknown as { mm: WorldHandle }).mm;
      for (let ty = 2; ty < 6; ty++) for (let tx = -12; tx < 12; tx++) mm.world.setNature(tx, ty, 0);
      for (let i = 0; i < (count as number); i++) mm.world.place(def as number, -10 + 2 * i, 3);
    },
    [COTTAGE, n],
  );
}

test('a first visit offers a new city, a reload offers Continue, and five hours away pay with a welcome', async ({
  page,
}) => {
  await page.clock.install();
  const { errors } = await openWorld(page, 'title=1&bubbles=0');
  const menu = page.locator('.title-menu');
  const continueButton = menu.getByRole('button', { name: t('title.continue') });
  // Nothing to continue yet, and the city behind the title waits: not played, not saved, no HUD.
  await expect(menu.getByRole('button', { name: t('title.new') })).toBeVisible();
  await expect(continueButton).toHaveCount(0);
  await expect(page.locator('.hud-top')).toBeHidden();
  expect(await handle(page, (mm) => [mm.playing, mm.saving.savedAt])).toEqual([false, 0]);
  await handle(page, (mm) => mm.saving.save());
  expect(await handle(page, (mm) => mm.saving.savedAt)).toBe(0);

  await menu.getByRole('button', { name: t('title.new') }).click();
  await expect(page.locator('.title-screen')).toHaveCount(0);
  await expect(page.locator('.hud-top')).toBeVisible();
  expect(await handle(page, (mm) => mm.playing)).toBe(true);
  await grant(page, 1000);
  await cottages(page, 6);
  await handle(page, (mm) => mm.saving.save());
  expect(await handle(page, (mm) => mm.saving.savedAt)).toBeGreaterThan(0);

  // Back later: the title again, with Continue for the city, which waits as it was left.
  await reload(page);
  await expect(continueButton).toBeVisible();
  await expect(menu).toContainText(t('hud.city', { city: 'Fernfield', rank: t('rank.hamlet') }));
  expect(await handle(page, (mm) => mm.playing)).toBe(false);
  const left = await handle(page, (mm) => mm.city.lastPlayed);
  expect(left).toBeGreaterThan(0);
  const before = await coins(page);

  // Five hours on, it is played again: two hours pay nothing, the other three pay the idle share.
  await page.clock.setSystemTime(left + 5 * HOUR);
  await continueButton.click();
  const welcome = page.locator('.welcome');
  await expect(welcome).toContainText(t('welcome.title'));
  await expect(welcome).toContainText(t('welcome.away', { time: t('time.hours', { n: 5 }) }));
  const after = await coins(page);
  expect(after).toBeGreaterThan(before);
  // 1% of three hours of the city's income: far less than three hours of play would bring.
  const income = await handle(page, (mm) =>
    (mm.city.economy as unknown as { income(): { toNumber(): number } }).income().toNumber(),
  );
  expect(after - before).toBeGreaterThan(income * 3 * 3600 * 0.01 * 0.9);
  expect(after - before).toBeLessThan(income * 3 * 3600 * 0.01 * 1.1 + income * 5);
  await welcome.getByRole('button', { name: t('welcome.ok') }).click();
  await expect(welcome).toBeHidden();
  await expect(page.locator('.rank')).toBeVisible();
  expect(errors).toEqual([]);
});

test('New City takes an empty slot; with every slot full the player picks one, and it asks once more', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'title=1&bubbles=0');
  const menu = page.locator('.title-menu');
  const newCity = menu.getByRole('button', { name: t('title.new') });
  const slot = (): Promise<number> => handle(page, (mm) => mm.saving.slot);
  const buildings = (): Promise<number> => handle(page, (mm) => mm.world.entities.count);

  await newCity.click();
  expect(await slot()).toBe(1);
  await cottages(page, 1);
  expect(await buildings()).toBe(2);

  // A tab left hidden for a while: under two hours nothing is paid and nothing is said; over, the welcome comes.
  const welcome = page.locator('.welcome');
  const leftAgo = (ms: number): Promise<void> =>
    page.evaluate((back) => {
      (window as unknown as { mm: TitleHandle }).mm.city.lastPlayed -= back;
    }, ms);
  await leftAgo(1.5 * HOUR);
  await page.waitForTimeout(300);
  await expect(welcome).toBeHidden();
  await leftAgo(3 * HOUR);
  await expect(welcome).toContainText(t('welcome.title'));
  await page.keyboard.press('Escape');
  await expect(welcome).toBeHidden();
  await handle(page, (mm) => mm.saving.save());

  // Two more cities, each in the next empty slot.
  for (const next of [2, 3]) {
    await reload(page);
    await newCity.click();
    await expect(page.locator('.status')).toContainText(t('save.founded', { city: 'Fernfield' }));
    expect(await slot()).toBe(next);
    await handle(page, (mm) => mm.saving.save());
  }

  // Every slot holds a city: New City asks which one makes way. Back goes back.
  await reload(page);
  await newCity.click();
  await expect(menu).toContainText(t('title.full', { count: 3 }));
  await menu.getByRole('button', { name: t('title.back') }).click();
  await expect(menu.getByRole('button', { name: t('title.continue') })).toBeVisible();
  await newCity.click();
  const first = menu.getByRole('button', {
    name: t('title.slot', { slot: 1, city: 'Fernfield', rank: t('rank.hamlet') }),
  });
  await first.click();
  // The first click only asks; the second replaces slot 1's city, which had a cottage, with a new one.
  await expect(menu.getByRole('button', { name: t('title.sure', { city: 'Fernfield' }) })).toBeVisible();
  expect(await handle(page, (mm) => mm.playing)).toBe(false);
  await menu.getByRole('button', { name: t('title.sure', { city: 'Fernfield' }) }).click();
  await expect(page.locator('.title-screen')).toHaveCount(0);
  expect([await slot(), await buildings()]).toEqual([1, 1]);
  expect(errors).toEqual([]);
});
