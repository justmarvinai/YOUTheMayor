// The feel of play in a real browser, against the production build: bubbles that a click pops and whose coins fly
// to the counter, a ripe field harvested by its bubble, the upgrades panel, the celebration of a new rank,
// the City Ledger, power (its plate, a Wind Turbine from the Power tab, its card and its Ledger line), decorations
// (the Decor tab's sub-categories, a chosen look that stays, and Beauty on the card of a home nearby), the needs of
// a home on its card and a Well that brings one, a School at Borough that tells whom it reached, happiness and the evolution of homes (the plate with its face, the
// Evolve button and the arrow over a home that can evolve), the plate beside the ghost that says what a building
// would earn at a spot before the click, and a citizen who stops to tell the mayor their name and what they think.
import { expect, type Page, test } from '@playwright/test';
import { BUILDINGS, buildingIndex } from '../../src/data/buildings';
import { coverCode } from '../../src/data/covers';
import { t } from '../../src/data/strings';
import { small } from '../../src/ui/fmt';
import { grabScene, grant, openWorld, pick, type WorldHandle } from './helpers';

test.describe.configure({ timeout: 120_000 });

const COTTAGE = buildingIndex('home.cottage');
const STALL = buildingIndex('shop.market-stall');
const FARM = buildingIndex('industry.farm-field');
const HALL = buildingIndex('civic.town-hall');
const CAMP = buildingIndex('industry.lumber-camp');
const SAWMILL = buildingIndex('industry.sawmill');
const WORKSHOP = buildingIndex('industry.workshop');
const BAKERY = buildingIndex('shop.bakery');
const TOWNHOUSE = buildingIndex('home.townhouse');
const WELL = buildingIndex('civic.well');

/** What these tests reach besides the world handle: the effects and the economy's bubbles. */
interface PlayHandle extends WorldHandle {
  juice: {
    bubbles: readonly { x: number; y: number; w: number; h: number; bubble: number; field: number; home: number }[];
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

/**
 * The middle of a bubble on screen in CSS pixels: the first coin bubble, the first wheat bubble, or the arrow over
 * the home with the id given as a number.
 */
async function bubbleAt(page: Page, kind: 'coin' | 'wheat' | number): Promise<[number, number]> {
  await page.waitForFunction(
    (k) =>
      (window as unknown as { mm: PlayHandle }).mm.juice.bubbles.some((b) =>
        k === 'coin' ? b.bubble >= 0 : k === 'wheat' ? b.field >= 0 : b.home === k,
      ),
    kind,
  );
  return page.evaluate((k) => {
    const mm = (window as unknown as { mm: PlayHandle }).mm;
    const canvas = mm.renderer.gl.canvas as HTMLCanvasElement;
    const ratio = canvas.width / canvas.clientWidth;
    const b = mm.juice.bubbles.find((r) =>
      k === 'coin' ? r.bubble >= 0 : k === 'wheat' ? r.field >= 0 : r.home === k,
    ) as PlayHandle['juice']['bubbles'][number];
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
  const food = (): Promise<number> => handle(page, (mm) => mm.city.economy.stockpile.get('food').toNumber());
  const stored = await food();
  await page.mouse.click(...(await bubbleAt(page, 'wheat')));
  // The status line says how much came in; the number is the economy's business, the words are checked here.
  await expect(page.locator('.status')).toContainText(
    t('done.harvest', { amount: '|', material: '' }).split('|')[0] as string,
  );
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

test('the City Ledger: it opens at Village, amber lines say what to build, and they turn green when it is built', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&bubbles=0');
  await page.locator('.hud-toggle').click();
  const button = page.locator('.ledger-btn');
  const panel = page.locator('.panel.ledger');
  // A Hamlet has no stockpile and no Ledger: no button, and L does nothing.
  await expect(button).toBeHidden();
  await page.keyboard.press('l');
  await expect(panel).toBeHidden();

  // A Town with one camp for two sawmills: the sawmills get half the Wood they want, the workshop half its Planks.
  // No power plant yet either: the badge counts the Wood, the Planks and the power. None of the chain stands near
  // the link before it, so no synergy changes what they want.
  await grant(page, 1e6, 3);
  await build(page, [
    [CAMP, 2, 2],
    [SAWMILL, 9, 2],
    [SAWMILL, 13, 2],
    [WORKSHOP, 13, 8],
  ]);
  await expect(button.locator('.badge')).toHaveText('3');
  await page.keyboard.press('l');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.ledger-line')).toHaveCount(4);
  await expect(panel.locator('.ledger-line.is-power.is-short')).toContainText(
    t('ledger.hint.first', { count: 1, name: t('building.power.wind-turbine') }),
  );
  await expect(panel.locator('.ledger-line.is-wood.is-short')).toContainText(
    t('ledger.hint.build', { count: 1, name: t('building.industry.lumber-camp') }),
  );
  await expect(panel.locator('.ledger-line.is-planks.is-short')).toContainText(
    t('ledger.hint.input', { input: t('material.wood'), count: 1, name: t('building.industry.lumber-camp') }),
  );
  await expect(panel.locator('.ledger-line.is-goods')).toContainText(t('ledger.note.idle'));
  await expect(panel.locator('.ledger-line.is-goods')).not.toHaveClass(/is-short/);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  // The button and a material in the top bar open it too.
  await button.click();
  await expect(panel).toBeVisible();
  await button.click();
  await expect(panel).toBeHidden();
  await page.locator('.pill-material.is-wood .pill-open').click();
  await expect(panel).toBeVisible();

  // A second camp: the open Ledger follows, both lines turn green, and only the power is left on the badge.
  await build(page, [[CAMP, 2, 6]]);
  await expect(panel.locator('.ledger-line.is-short')).toHaveCount(1);
  await expect(panel.locator('.ledger-line.is-power')).toHaveClass(/is-short/);
  await expect(panel.locator('.ledger-line.is-wood')).toContainText(t('ledger.note.good'));
  await expect(button.locator('.badge')).toHaveText('1');

  // A sawmill costs Wood besides its coins: the price on its card in the build bar says so, in red while short.
  await page.locator('.buildbar .bar-tabs > .btn', { hasText: t('tab.industry') }).click();
  const price = page
    .locator('.slot-wrap', { has: page.getByRole('button', { name: t('building.industry.sawmill'), exact: true }) })
    .locator('.slot-material');
  await expect(price).toHaveText(/^\d+$/);
  const wood = await handle(page, (mm) => mm.city.economy.stockpile.get('wood').toNumber());
  const cost = Number(await price.textContent());
  expect(await price.evaluate((e) => e.classList.contains('bad'))).toBe(wood < cost);
  expect(errors).toEqual([]);
});

test('power: the plate comes with Town, a Wind Turbine from the Power tab covers the demand, and the cards say so', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=12&y=4&bubbles=0');
  await page.locator('.hud-toggle').click();
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 12) * 32, 450 + (ty + 0.5 - 4) * 32];
  const plate = page.locator('.pill-power');
  const count = plate.locator('.topbar-count');
  const card = page.locator('.card');
  // A Village has no grid yet.
  await grant(page, 1e6, 2);
  await expect(page.locator('.ledger-btn')).toBeVisible();
  await expect(plate).toBeHidden();
  await grant(page, 0, 3);
  await expect(count).toHaveText('0/0');

  // Two bakeries and a sawmill want 4, and nothing supplies any.
  await build(page, [
    [BAKERY, 2, 2],
    [BAKERY, 5, 2],
    [SAWMILL, 8, 2],
  ]);
  await expect(count).toHaveText('0/4');
  await expect(count).toHaveClass(/accent/);
  await page.mouse.click(...at(2, 2));
  await expect(card).toContainText(t('card.power'));
  await expect(card).toContainText(t('card.power.none'));
  await page.keyboard.press('Escape');

  // A Wind Turbine from the Power tab, on the city's own land below the bakeries: the pointer is in the middle of
  // its footprint, which is two tiles square.
  expect(await handle(page, (mm) => [mm.city.land.owns(2, 6), mm.city.land.owns(3, 7)])).toEqual([true, true]);
  await page.locator('.buildbar .bar-tabs > .btn', { hasText: t('tab.power') }).click();
  await page
    .locator('.buildbar')
    .getByRole('button', { name: t('building.power.wind-turbine'), exact: true })
    .click();
  await page.mouse.click(...at(2.5, 6.5));
  await expect(count).toHaveText('10/4');
  await expect(count).not.toHaveClass(/accent|bad/);
  await page.keyboard.press('Escape');

  // Its card says what it supplies; a bakery's says power doubles what it earns.
  await page.mouse.click(...at(2, 6));
  await expect(card.locator('.card-title .head-icon')).toHaveText(t('card.supplies', { value: '10' }));
  await page.keyboard.press('Escape');
  await page.mouse.click(...at(2, 2));
  await expect(card).toContainText(t('card.power.note', { value: '100' }));
  await page.keyboard.press('Escape');

  // The plate opens the Ledger, where the power has the first line.
  await plate.locator('.pill-open').click();
  await expect(page.locator('.panel.ledger .ledger-line').first()).toHaveClass(/is-power/);
  await expect(page.locator('.panel.ledger .ledger-line.is-power')).toContainText(t('ledger.power.good'));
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
  // The city's plate stays, with the next rank's goal already on it.
  await expect(page.locator('.rank')).toContainText(t('hud.rank.now', { rank: 'Village' }));
  // The camera glides to the Town Hall and stops there, the hall's middle in the middle of the screen's width.
  const x = ((hall[0] as number) + (BUILDINGS[HALL]?.fw ?? 0) / 2) * 16;
  await page.waitForFunction(
    (want) => Math.abs((window as unknown as { mm: WorldHandle }).mm.camera.x - want) < 0.01,
    x,
  );
  // The banner has come in under the plate: it covers no part of it, on this screen or a narrow one.
  const under = async (): Promise<void> => {
    const plate = await page.locator('.hud-plate').boundingBox();
    const box = await banner.boundingBox();
    expect(plate && box && box.y >= plate.y + plate.height).toBe(true);
  };
  await under();
  await page.setViewportSize({ width: 900, height: 640 });
  await page.waitForTimeout(100);
  await under();
  await banner.getByRole('button', { name: t('banner.ok') }).click();
  await expect(banner).toBeHidden();
  await expect(page.locator('.rank')).toBeVisible();
  expect(errors).toEqual([]);
});

test('decorations: the Decor tab sorts by kind, R chooses a look that stays, and a home nearby earns Beauty', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=12&y=4&bubbles=0');
  await page.locator('.hud-toggle').click();
  await grant(page, 5_000, 2);
  const [home] = await build(page, [[COTTAGE, 2, 2]]);
  // Screen position of a tile's middle at zoom 2 with the camera on tile (12, 4).
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 12) * 32, 450 + (ty + 0.5 - 4) * 32];
  const bar = page.locator('.buildbar');
  const item = (name: string) => bar.getByRole('button', { name, exact: true });
  const card = page.locator('.card');
  const [beauty] = t('card.spot.beauty', { value: '#' }).split('#');

  // Before any decoration, the cottage's card names no Beauty.
  await page.mouse.click(...at(2, 2));
  expect(await handle(page, (mm) => mm.tools.selected)).toBe(home);
  await expect(card).toBeVisible();
  await expect(card).not.toContainText(beauty as string);
  await page.keyboard.press('Escape');

  // At Village the Decor tab has something in every sub-category, so all four show, after All.
  await bar.locator('.bar-tabs > .btn', { hasText: t('tab.decor') }).click();
  const chips = bar.locator('.bar-groups > .btn');
  await expect(chips).toHaveText([
    t('decor.group.all'),
    t('decor.group.garden'),
    t('decor.group.park'),
    t('decor.group.street'),
    t('decor.group.farm'),
  ]);
  await expect(item(t('building.decor.flower-bed'))).toBeVisible();
  await chips.filter({ hasText: t('decor.group.park') }).click();
  await expect(bar.locator('.bar-slots .slot')).toHaveCount(6);
  await expect(item(t('building.decor.bench'))).toBeVisible();
  await expect(item(t('building.decor.flower-bed'))).toHaveCount(0);
  await chips.filter({ hasText: t('decor.group.garden') }).click();

  // R steps to the next look, and that look stays for every bed laid after it.
  await item(t('building.decor.flower-bed')).click();
  const first = await handle(page, (mm) => mm.tools.variant);
  await page.keyboard.press('r');
  const chosen = (first + 1) % (BUILDINGS[buildingIndex('decor.flower-bed')]?.variants.length ?? 1);
  expect(await handle(page, (mm) => mm.tools.variant)).toBe(chosen);
  // Three beds, so that a look drawn at random again could hardly pass for the chosen one.
  for (const [x, y] of [
    [5, 2],
    [5, 3],
    [6, 2],
  ] as const)
    await page.mouse.click(...at(x, y));
  const looks = await handle(page, (mm) => [
    ...[
      [5, 2],
      [5, 3],
      [6, 2],
    ].map(([x, y]) => mm.world.entities.variant[mm.world.occupant(x as number, y as number)]),
    mm.tools.variant,
  ]);
  expect(looks).toEqual([chosen, chosen, chosen, chosen]);

  // The cottage two tiles away now earns more, and its card says why.
  await page.keyboard.press('Escape');
  await page.mouse.click(...at(2, 2));
  expect(await handle(page, (mm) => mm.tools.selected)).toBe(home);
  await expect(card).toContainText(beauty as string);
  expect(errors).toEqual([]);
});

test("needs: from Village a home's card lists them, and a Well from the Civic tab brings Water to it", async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=12&y=4&bubbles=0');
  await page.locator('.hud-toggle').click();
  await grant(page, 1e6, 1);
  await build(page, [[COTTAGE, 2, 2]]);
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 12) * 32, 450 + (ty + 0.5 - 4) * 32];
  const card = page.locator('.card');
  const row = card.locator('.card-needs');
  const chips = row.locator('.need-chip');

  // A Hamlet's homes want nothing yet.
  await page.mouse.click(...at(2, 2));
  await expect(card).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.keyboard.press('Escape');

  // At Village they want Water, Leisure and Food, and nothing brings Water or Leisure yet.
  await grant(page, 0, 2);
  await page.mouse.click(...at(2, 2));
  await expect(chips).toHaveCount(3);
  await expect(chips.nth(0)).toHaveClass(/is-unmet/);
  await expect(chips.nth(1)).toHaveClass(/is-unmet/);
  await chips.nth(0).hover();
  await expect(chips.nth(0).locator('.tip')).toBeVisible();
  await expect(chips.nth(0).locator('.tip')).toHaveText(
    t('need.tip.cover', {
      need: t('need.water'),
      list: t('need.tip.server', { names: t('building.civic.well.many'), radius: 4 }),
    }),
  );
  await page.keyboard.press('Escape');

  // A Well from the Civic tab, three tiles to the right: the cottage has Water.
  await page.locator('.buildbar .bar-tabs > .btn', { hasText: t('tab.civic') }).click();
  await page
    .locator('.buildbar')
    .getByRole('button', { name: t('building.civic.well'), exact: true })
    .click();
  await page.mouse.click(...at(5, 2));
  await page.keyboard.press('Escape');
  await page.mouse.click(...at(2, 2));
  await expect(chips.nth(0)).toHaveClass(/is-met/);
  await expect(chips.nth(1)).toHaveClass(/is-unmet/);
  await page.keyboard.press('Escape');

  // The Well's own card says whom it reaches.
  await page.mouse.click(...at(5, 2));
  await expect(card.locator('.card-title .head-icon')).toHaveText(t('card.serves.one', { needs: t('need.water') }));
  await expect(card).toContainText(t('card.serves.reach', { radius: 4, citizens: 4 }));
  expect(errors).toEqual([]);
});

test('Borough: a School from the Civic tab brings Education to the homes around it, and the city shows it', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=12&y=4&bubbles=0');
  await page.locator('.hud-toggle').click();
  await grant(page, 1e6, 4);
  // Two cottages near where the School goes, one far from it, and Planks for the School's price.
  await build(page, [
    [COTTAGE, 2, 0],
    [COTTAGE, 6, 0],
    [COTTAGE, 24, 0],
  ]);
  await page.evaluate(() => {
    const st = (window as unknown as { mm: WorldHandle }).mm.city.economy.stockpile as unknown as {
      get(m: string): { plus(n: number): unknown };
      set(m: string, v: unknown): void;
    };
    st.set('planks', st.get('planks').plus(100));
  });
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 12) * 32, 450 + (ty + 0.5 - 4) * 32];
  const chips = page.locator('.card .card-needs .need-chip');
  const EDUCATION = 5;

  // At Borough homes want eight needs; nothing brings Education yet.
  await page.mouse.click(...at(2, 0));
  await expect(chips).toHaveCount(8);
  await expect(chips.nth(EDUCATION)).toHaveClass(/is-unmet/);
  await page.keyboard.press('Escape');

  // The School from the Civic tab, its footprint from (7, 5) to (9, 6): the status line says whom it reached.
  await pick(page, t('building.civic.school'));
  await page.mouse.click(...at(8, 5));
  await expect(page.locator('.status-text')).toHaveText(t('news.reached', { count: '2', need: t('need.education') }));
  await page.keyboard.press('Escape');
  await page.mouse.click(...at(2, 0));
  await expect(chips.nth(EDUCATION)).toHaveClass(/is-met/);
  await expect(chips.nth(EDUCATION + 1)).toHaveClass(/is-unmet/);
  await page.keyboard.press('Escape');
  await page.mouse.click(...at(24, 0));
  await expect(chips.nth(EDUCATION)).toHaveClass(/is-unmet/);
  expect(errors).toEqual([]);
});

test('happiness and evolution: a plate with a face from Village; a home with its needs met evolves by its card or its arrow', async ({
  page,
}) => {
  // Bubbles are on, so the economy knows which homes are on screen for the arrows; but no coin bubble comes, so
  // none can sit over a home in place of its arrow.
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=12&y=4');
  await page.locator('.hud-toggle').click();
  await page.evaluate(() => {
    (window as unknown as { mm: { city: { economy: { spawn(): null } } } }).mm.city.economy.spawn = () => null;
  });
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 12) * 32, 450 + (ty + 0.5 - 4) * 32];
  const kind = (tx: number, ty: number): Promise<number> =>
    page.evaluate(
      ([x, y]) => {
        const mm = (window as unknown as { mm: WorldHandle }).mm;
        return mm.world.entities.def[mm.world.occupant(x as number, y as number)] as number;
      },
      [tx, ty],
    );
  // The x of each home that carries an arrow, in order.
  const arrows = (): Promise<number[]> =>
    handle(page, (mm) =>
      mm.juice.bubbles
        .filter((b) => b.home >= 0)
        .map((b) => mm.world.entities.x[b.home] as number)
        .sort((a, b) => a - b),
    );
  const plate = page.locator('.pill-mood');
  const value = plate.locator('.topbar-mood');
  const card = page.locator('.card');
  const evolve = card.locator('.card-evolve');
  const button = card.locator('.evolve-btn');

  // Two cottages on either side of the place for a Well, and one far from it. A Hamlet's homes want nothing yet,
  // so there is no happiness to show.
  await grant(page, 1e6, 1);
  const [, second] = await build(page, [
    [COTTAGE, 2, 2],
    [COTTAGE, 6, 2],
    [COTTAGE, 16, 3],
  ]);
  await expect(page.locator('.topbar-count').first()).toBeVisible();
  await expect(plate).toHaveCount(0);
  await page.mouse.click(...at(2, 2));
  await expect(card).toBeVisible();
  await expect(evolve).toHaveCount(0);
  await page.keyboard.press('Escape');

  // At Village they want Water, Leisure and Food, and have none of them: hungry citizens frown.
  await grant(page, 0, 2);
  await expect(value).toHaveText('30');
  await expect(plate).toHaveClass(/is-unhappy/);
  await page.mouse.click(...at(2, 2));
  await expect(card).toContainText(t('card.mood'));
  await expect(card.locator('.card-face')).toBeVisible();
  await expect(evolve).toContainText(t('card.evolve.title', { name: t('building.home.townhouse') }));
  await expect(evolve).toContainText(t('card.evolve.needs', { met: 0, need: 2 }));
  await expect(button).toBeDisabled();
  await page.keyboard.press('Escape');

  // Food and Wood in the stockpile, and a Well between the first two: they have two of their three needs, the one
  // far away only Food, and the citizens smile.
  await page.evaluate(() => {
    const st = (window as unknown as { mm: WorldHandle }).mm.city.economy.stockpile as unknown as {
      get(m: string): { plus(n: number): unknown };
      set(m: string, v: unknown): void;
    };
    st.set('food', st.get('food').plus(200));
    st.set('wood', st.get('wood').plus(100));
  });
  await build(page, [[WELL, 5, 2]]);
  await expect(value).toHaveText('78');
  await expect(plate).toHaveClass(/is-happy/);
  // Both by the Well can evolve now, and each carries an arrow; the one far from it has none.
  await expect.poll(arrows).toEqual([2, 6]);

  // The first one's card says it can evolve, and its button does it: a Townhouse in its place, the news on the
  // status line, and the card of the Townhouse, whose own next tier comes with a later rank.
  await page.mouse.click(...at(2, 2));
  await expect(evolve).toContainText(t('card.evolve.needs', { met: 2, need: 2 }));
  await expect(button).toBeEnabled();
  await button.click();
  await expect.poll(() => kind(2, 2)).toBe(TOWNHOUSE);
  await expect(page.locator('.status-text')).toHaveText(
    t('done.evolve', { name: t('building.home.townhouse'), citizens: '8' }),
  );
  await expect(card.locator('.card-title')).toContainText(t('building.home.townhouse'));
  await expect(evolve).toHaveClass(/is-locked/);
  await expect(button).toHaveCount(0);
  await page.keyboard.press('Escape');

  // A click on the arrow of the second one evolves it too. Ctrl+Z takes that back, and its arrow comes again; the
  // Townhouse has none, as its next tier waits for a later rank.
  await page.mouse.click(...(await bubbleAt(page, second as number)));
  await expect.poll(() => kind(6, 2)).toBe(TOWNHOUSE);
  await page.keyboard.press('Control+z');
  await expect.poll(() => kind(6, 2)).toBe(COTTAGE);
  await expect.poll(arrows).toEqual([6]);
  expect(errors).toEqual([]);
});

/** What the citizen test reaches: the people about, and who is held. */
interface LifeHandle extends WorldHandle {
  life: {
    people: number;
    held: { seed: number } | null;
    each(fn: (a: { kind: number; x: number; y: number; ty: number; seed: number }) => void): void;
  };
}

test('the plate beside the ghost says what a building would earn there before the click, and gives way', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=12&y=4&bubbles=0');
  await page.locator('.hud-toggle').click();
  await grant(page, 1e6, 2);
  // Two fields and two cottages along a road on the city's own land.
  await build(page, [
    [FARM, 2, 5],
    [FARM, 2, 7],
    [COTTAGE, 6, 2],
    [COTTAGE, 9, 2],
  ]);
  // A bakery also takes Wood to build.
  await page.evaluate((road) => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    for (let tx = 0; tx <= 20; tx++) mm.world.setCover(tx, 4, road);
    const st = mm.city.economy.stockpile as unknown as {
      get(m: string): { plus(n: number): unknown };
      set(m: string, v: unknown): void;
    };
    st.set('wood', st.get('wood').plus(100));
  }, coverCode('road.asphalt'));
  expect(await handle(page, (mm) => [mm.city.land.owns(6, 5), mm.city.land.owns(15, 10)])).toEqual([true, true]);
  // The middle of the tile (tx, ty) on screen; a 2×2 ghost has the pointer on the corner its four tiles share.
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 12) * 32, 450 + (ty + 0.5 - 4) * 32];
  const plate = page.locator('.preview');
  const lines = plate.locator('.preview-line');

  // The Bakery's ghost below the road, beside the fields and near the cottages.
  await pick(page, t('building.shop.bakery'));
  await page.mouse.move(...at(6.5, 5.5));
  await expect(plate).toBeVisible();
  const coins = await page.evaluate(
    (d) =>
      (
        window as unknown as {
          mm: { city: { economy: { preview(d: number, x: number, y: number): { coins: { toNumber(): number } } } } };
        }
      ).mm.city.economy
        .preview(d, 6, 5)
        .coins.toNumber(),
    BAKERY,
  );
  await expect(plate.locator('.head-icon')).toHaveText(t('preview.earns', { value: small(coins) }));
  await expect(lines.nth(0)).toHaveText(
    t('card.spot.synergy', { things: t('tag.farm.count', { count: '2' }), value: '32' }),
  );
  await expect(lines.nth(0)).toHaveClass(/good/);
  await expect(lines.nth(1)).toHaveText(t('preview.road', { value: '25' }));
  await expect(lines.nth(2)).toContainText('Customers +');
  // Beside the ghost, never over it: the ghost is the tiles from x 6 to 7.
  const box = (await plate.boundingBox()) as { x: number; y: number; width: number; height: number };
  const left = at(6, 5)[0] - 16;
  const right = at(7, 5)[0] + 16;
  expect(box.x >= right || box.x + box.width <= left).toBe(true);
  await page.screenshot({ path: 'test-results/preview-plate.png' });

  // Placed, the spot is taken: the red ghost says so and the plate gives way.
  await page.mouse.click(...at(6.5, 5.5));
  await expect(plate).toBeHidden();
  // Away from everything, it says what the Bakery could have, dim.
  await page.mouse.move(...at(15.5, 9.5));
  await expect(lines.nth(0)).toHaveText(t('preview.hint.synergy', { things: t('tag.farm'), radius: 4, cap: '50' }));
  await expect(lines.nth(0)).toHaveClass(/dim/);
  // With the tool put away, there is no ghost and no plate.
  await page.keyboard.press('Escape');
  await expect(plate).toBeHidden();
  expect(errors).toEqual([]);
});

test('overlays: their buttons come with Town, one is on at a time with its legend, and Escape turns it off', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=8&y=4&bubbles=0');
  await page.locator('.hud-toggle').click();
  const buttons = page.locator('.hud-lenses .lens-btn');
  const button = (kind: string) => page.locator(`.lens-btn.is-${kind}`);
  const legend = page.locator('.panel.legend');
  const lines = legend.locator('.legend-line');
  const lens = () =>
    page.evaluate(
      () => (window as unknown as { mm: { renderer: { lens: { key: string } | null } } }).mm.renderer.lens?.key ?? null,
    );
  // How bright and how colourful the scene is on average: the overlay's veil takes both down, over the whole city.
  const measure = async (): Promise<{ mean: number; colour: number }> => {
    const { pixels } = await grabScene(page);
    let sum = 0;
    let colour = 0;
    for (let o = 0; o < pixels.length; o += 4) {
      const r = pixels[o] as number;
      const g = pixels[o + 1] as number;
      const b = pixels[o + 2] as number;
      sum += r + g + b;
      colour += Math.max(r, g, b) - Math.min(r, g, b);
    }
    const n = pixels.length / 4;
    return { mean: sum / n, colour: colour / n };
  };

  // A Village has none yet.
  await grant(page, 1e6, 2);
  await expect(page.locator('.ledger-btn')).toBeVisible();
  await expect(buttons).toHaveCount(0);
  await grant(page, 0, 3);
  await expect(buttons).toHaveCount(5);
  await expect(legend).toHaveCount(0);

  // A Well with a cottage in its reach and one out of it, and a bakery that wants power nobody makes.
  await build(page, [
    [WELL, 2, 2],
    [COTTAGE, 4, 2],
    [COTTAGE, 14, 2],
    [BAKERY, 8, 6],
  ]);
  const plain = await measure();

  // Needs, on Water first: one home has it and one has not.
  await button('needs').click();
  await expect(button('needs')).toHaveClass(/is-down/);
  await expect(button('needs')).toHaveAttribute('aria-pressed', 'true');
  await expect(legend).toHaveClass(/is-needs/);
  await expect(legend.locator('.head-icon')).toHaveText(t('overlay.needs'));
  await expect(lines.nth(0)).toContainText(t('legend.needs.with', { need: t('need.water') }));
  await expect(lines.nth(0).locator('.legend-count')).toHaveText('1');
  await expect(lines.nth(1).locator('.legend-count')).toHaveText('1');
  await expect(legend.locator('.legend-line .swatch').first()).toBeVisible();
  await expect.poll(lens).toMatch(/^needs:.*:water$/);
  const veiled = await measure();
  expect(veiled.mean).toBeLessThan(plain.mean * 0.85);
  expect(veiled.colour).toBeLessThan(plain.colour * 0.35);
  await page.screenshot({ path: 'test-results/overlay-needs.png' });

  // The legend chooses the need it shows.
  const needs = legend.locator('.legend-needs .btn');
  await expect(needs).toHaveCount(2);
  await expect(needs.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await legend.locator('.legend-needs .btn', { hasText: t('need.leisure') }).click();
  await expect(needs.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(lines.nth(0)).toContainText(t('legend.needs.with', { need: t('need.leisure') }));
  await expect(lines.nth(0).locator('.legend-count')).toHaveText('0');
  await expect.poll(lens).toMatch(/^needs:.*:leisure$/);

  // One overlay at a time: each button turns its own on and the one before off.
  const keys = new Set([await lens()]);
  for (const kind of ['synergy', 'beauty', 'power', 'productivity']) {
    await button(kind).click();
    await expect(button(kind)).toHaveClass(/is-down/);
    await expect(page.locator('.lens-btn.is-down')).toHaveCount(1);
    await expect(legend).toHaveClass(new RegExp(`is-${kind}`));
    await expect(legend.locator('.head-icon')).toHaveText(t(`overlay.${kind}` as Parameters<typeof t>[0]));
    await expect.poll(lens).toMatch(new RegExp(`^${kind}:`));
    keys.add(await lens());
  }
  expect(keys.size).toBe(5);
  // Nothing makes power, so the bakery is short of it.
  await button('power').click();
  await expect(lines.nth(0).locator('.legend-text')).toHaveText(t('legend.power.short'));
  await expect(lines.nth(0).locator('.legend-count')).toHaveText('1');
  await expect(legend.locator('.legend-note')).toHaveText(
    t('legend.power.note', { supply: '0', demand: '1', factor: small(1) }),
  );
  await expect.poll(lens).toMatch(/^power:.*:short$/);

  // Its own button again, Escape, or the legend's close button turns it off, and the city has its colours back.
  await button('power').click();
  await expect(legend).toHaveCount(0);
  await expect(page.locator('.lens-btn.is-down')).toHaveCount(0);
  await expect.poll(lens).toBeNull();
  await button('beauty').click();
  await expect(legend).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(legend).toHaveCount(0);
  await expect.poll(lens).toBeNull();
  await button('synergy').click();
  await legend.locator('.card-close').click();
  await expect(legend).toHaveCount(0);
  await expect.poll(lens).toBeNull();
  const back = await measure();
  expect(Math.abs(back.mean - plain.mean)).toBeLessThan(plain.mean * 0.02);

  // An overlay and a panel are not open together: the Ledger turns the overlay off, and an overlay closes the Ledger.
  // While it is open, the Ledger keeps to the left of the overlays' buttons, so none of them is under it.
  const ledger = page.locator('.panel.ledger');
  await button('needs').click();
  await expect(legend).toBeVisible();
  await page.locator('.ledger-btn').click();
  await expect(ledger).toBeVisible();
  await expect(legend).toHaveCount(0);
  await expect(page.locator('.lens-btn.is-down')).toHaveCount(0);
  await expect.poll(lens).toBeNull();
  const open = await ledger.boundingBox();
  const column = await page.locator('.lens-buttons').boundingBox();
  expect(open && column && open.x + open.width <= column.x).toBe(true);
  await button('power').click();
  await expect(ledger).toHaveCount(0);
  await expect(legend).toHaveClass(/is-power/);
  await button('power').click();
  await expect(legend).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a click on a citizen shows their name and a thought; Escape, or a click elsewhere, lets them walk on', async ({
  page,
}) => {
  await openWorld(page, 'life=1&bubbles=0&x=0&y=4&zoom=3');
  const ROAD = coverCode('road.asphalt');
  // A street of cottages north of a road, and nothing south of it, so everyone on the road is in plain sight.
  const homes = await page.evaluate(
    ([road, cottage]) => {
      const mm = (window as unknown as { mm: WorldHandle }).mm;
      for (let ty = 1; ty < 10; ty++) for (let tx = -20; tx < 20; tx++) mm.world.setNature(tx, ty, 0);
      for (let tx = -18; tx <= 18; tx++) mm.world.setCover(tx, 4, road as number);
      const out: number[] = [];
      for (let tx = -16; tx <= 14; tx += 3) out.push(mm.world.place(cottage as number, tx, 2));
      return out;
    },
    [ROAD, COTTAGE],
  );
  expect(homes.every((id) => id >= 0)).toBe(true);
  await page.waitForFunction(() => (window as unknown as { mm: LifeHandle }).mm.life.people >= 4);
  await page.waitForTimeout(2500);
  // Everyone stands where they are from here, so the click finds them.
  await page.evaluate(() => {
    (window as unknown as { mm: LifeHandle }).mm.state.animate = false;
  });
  /** Someone on the road who is on screen and clear of the HUD, as a point on them in CSS pixels. */
  const someone = (): Promise<{ x: number; y: number; seed: number } | null> =>
    page.evaluate(() => {
      const mm = (window as unknown as { mm: LifeHandle }).mm;
      const canvas = mm.renderer.gl.canvas as HTMLCanvasElement;
      const k = canvas.width / canvas.clientWidth;
      const cam = mm.camera;
      const ox = Math.round(canvas.width / 2 - cam.x * cam.zoom);
      const oy = Math.round(canvas.height / 2 - cam.y * cam.zoom);
      let found: { x: number; y: number; seed: number } | null = null;
      mm.life.each((a) => {
        if (found || a.kind !== 0 || a.ty !== 4) return;
        const x = (ox + (Math.round(a.x) + 0.5) * cam.zoom) / k;
        const y = (oy + (Math.round(a.y) - 5) * cam.zoom) / k;
        if (document.elementFromPoint(x, y)?.classList.contains('world-canvas')) found = { x, y, seed: a.seed };
      });
      return found;
    });
  const who = await someone();
  expect(who).not.toBeNull();
  const at = who as { x: number; y: number; seed: number };
  // The pointer says a citizen can be clicked.
  await page.mouse.move(at.x, at.y);
  await expect(page.locator('.world-stage')).toHaveClass(/is-citizen/);
  await page.mouse.click(at.x, at.y);
  const bubble = page.locator('.thought');
  await expect(bubble).toBeVisible();
  const name = ((await bubble.locator('h3').textContent()) ?? '').split(' ');
  expect(t('citizen.names.first').split(' ')).toContain(name[0]);
  expect(t('citizen.names.last').split(' ')).toContain(name[1]);
  const said = (await bubble.locator('div').textContent()) ?? '';
  expect(said.length).toBeGreaterThan(10);
  const held = await page.evaluate(() => (window as unknown as { mm: LifeHandle }).mm.life.held?.seed ?? null);
  expect(held).not.toBeNull();
  expect(await page.evaluate(() => (window as unknown as { mm: LifeHandle }).mm.tools.selected)).toBe(-1);
  // The bubble is over the citizen, clear of the top bar.
  const box = (await bubble.boundingBox()) as { x: number; y: number; width: number; height: number };
  expect(box.y + box.height).toBeLessThan(at.y);
  expect(box.x).toBeLessThan(at.x);
  expect(box.x + box.width).toBeGreaterThan(at.x);
  await page.screenshot({ path: 'test-results/citizen-thought.png' });

  // Escape lets them go.
  await page.keyboard.press('Escape');
  await expect(bubble).toBeHidden();
  expect(await page.evaluate(() => (window as unknown as { mm: LifeHandle }).mm.life.held)).toBeNull();

  // Talk to them again, then click a cottage: the cottage is selected and the citizen walks on.
  await page.mouse.click(at.x, at.y);
  await expect(bubble).toBeVisible();
  const cottage = await page.evaluate((id) => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    const canvas = mm.renderer.gl.canvas as HTMLCanvasElement;
    const k = canvas.width / canvas.clientWidth;
    const cam = mm.camera;
    const ox = Math.round(canvas.width / 2 - cam.x * cam.zoom);
    const oy = Math.round(canvas.height / 2 - cam.y * cam.zoom);
    const e = mm.world.entities;
    return [(ox + ((e.x[id] as number) + 1) * 16 * cam.zoom) / k, (oy + ((e.y[id] as number) + 1) * 16 * cam.zoom) / k];
  }, homes[5] as number);
  await page.mouse.click(cottage[0] as number, cottage[1] as number);
  await expect(bubble).toBeHidden();
  expect(await page.evaluate(() => (window as unknown as { mm: LifeHandle }).mm.tools.selected)).toBe(homes[5]);
  expect(await page.evaluate(() => (window as unknown as { mm: LifeHandle }).mm.life.held)).toBeNull();
});
