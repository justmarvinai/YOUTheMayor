// The world view in a real browser, against the production build: it boots clean, the GPU paints exactly what a
// plain painter's algorithm paints, every whole zoom is the same scene enlarged, and the controls work.
import { expect, type Page, test } from '@playwright/test';
import { TS } from '../../src/core/units';
import { buildingIndex } from '../../src/data/buildings';
import { t } from '../../src/data/strings';
import { foundCity } from '../../src/sim/city';
import { buildStressCity } from '../../src/sim/world/stress';
import { mainland } from '../../src/sim/world/terrain';
import { World } from '../../src/sim/world/world';
import { grabScene, grant, openWorld, pick, type WorldHandle } from './helpers';
import { compose, difference, kit } from './reference';

const SEED = 4242;

// Without a graphics card everything here is drawn by a software renderer, and shared test machines are slow.
test.describe.configure({ timeout: 120_000 });

/** The same world as the page builds, made here: a new city, or a test city with the stress city in it. */
function sameWorld(stress = 0): World {
  if (!stress) return foundCity({ seed: SEED }).world;
  const world = new World(mainland(SEED));
  buildStressCity(world, stress);
  return world;
}

async function expectExact(page: Page, world: World): Promise<void> {
  const { view, pixels, now, planted, far } = await grabScene(page);
  // The crops grow by the page's clock from the page's planting times; the copy here takes both.
  world.now = now;
  planted.forEach((p, id) => {
    world.entities.planted[id] = p;
  });
  const want = compose(world, kit(), view, view.zoom >= 2, 0, far);
  expect(pixels.length).toBe(view.width * view.height * 4);
  const d = difference(pixels, want, view.width);
  expect(d.first, `${d.count} of ${view.width * view.height} texels differ at zoom ${view.zoom}`).toEqual([]);
}

test('boots without errors, makes no outside requests and loads no image files', async ({ page, baseURL }) => {
  const { errors, requests } = await openWorld(page);
  expect(errors).toEqual([]);
  const outside = requests.filter(([, url]) => !url.startsWith(baseURL as string) && !/^(data|blob):/.test(url));
  expect(outside).toEqual([]);
  expect(requests.filter(([type, url]) => type === 'image' && !url.startsWith('data:'))).toEqual([]);

  // One canvas pixel per screen pixel, and the overlay reports the frame.
  const canvas = page.locator('canvas.world-canvas');
  expect(await canvas.evaluate((c: HTMLCanvasElement) => [c.width, c.height])).toEqual([1280, 900]);
  await expect(page.locator('.hud-debug')).toContainText(/\d+ draw calls/);
  await expect(page.locator('.hud-debug')).toContainText(/Ground \d+ chunks, 0 missing/);
});

test.describe('pixel-exact against the reference painter', () => {
  // A town of 600 buildings around the centre: streets, lamps, towers, the town hall, fields, shadows that overlap.
  const TOWN = 600;

  for (const zoom of [2, 1]) {
    test(`a town at zoom ${zoom}`, async ({ page }) => {
      const { errors } = await openWorld(page, `stress=${TOWN}&zoom=${zoom}&day=0.3&t=0&sky=0&hud=0&x=4&y=4`);
      await expectExact(page, sameWorld(TOWN));
      expect(errors).toEqual([]);
    });
  }

  test('a town at half size', async ({ page }) => {
    await openWorld(page, `stress=${TOWN}&zoom=0.5&day=0.3&t=0&sky=0&hud=0&x=4&y=4`);
    await expectExact(page, sameWorld(TOWN));
  });

  test('coast, forest and water sparkle far out at negative coordinates', async ({ page }) => {
    await openWorld(page, 'zoom=2&day=0.3&t=0&sky=0&hud=0&x=-2539&y=-1600');
    const world = sameWorld();
    await expectExact(page, world);
    // The view really is out there, and it holds both land and water.
    const { view } = await grabScene(page);
    expect(view.originX).toBeLessThan(-2000 * TS);
    const classes = new Set<number>();
    for (let ty = -1607; ty < -1593; ty++) for (let tx = -2549; tx < -2529; tx++) classes.add(world.terr(tx, ty));
    expect(classes.size).toBe(3);
  });

  test('wilderness at 1/4: region pictures show the same as the painter', async ({ page }) => {
    await openWorld(page, 'zoom=0.25&day=0.3&t=0&sky=0&hud=0&x=900&y=-700');
    const stats = await page.evaluate(() => (window as unknown as { mm: WorldHandle }).mm.renderer.stats);
    expect(stats.far).toBe(true);
    expect(stats.picturesMissing).toBe(0);
    await expectExact(page, sameWorld());
  });
});

test('every whole zoom shows the scene enlarged by whole pixels, nothing else', async ({ page }) => {
  await openWorld(page, 'stress=300&zoom=2&day=0.3&t=0&hud=0&x=4&y=4');
  for (const zoom of [1, 2, 3, 4, 5, 8]) {
    const wrong = await page.evaluate(async (z) => {
      const mm = (window as unknown as { mm: WorldHandle }).mm;
      mm.camera.zoom = z;
      mm.camera.x += 3.7;
      mm.camera.y -= 11.2;
      await mm.settled();
      const view = mm.renderer.render({ camera: mm.camera, day: mm.state.day, time: mm.state.time, particles: false });
      // The canvas, read in the same task as it was drawn.
      const gl = mm.renderer.gl;
      const W = gl.drawingBufferWidth;
      const H = gl.drawingBufferHeight;
      const screen = new Uint8Array(W * H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, screen);
      const scene = mm.renderer.readScene();
      let bad = 0;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const sx = Math.floor((x - view.screenX) / view.scale);
          const sy = Math.floor((y - view.screenY) / view.scale);
          const a = ((H - 1 - y) * W + x) * 4;
          const b = (sy * scene.width + sx) * 4;
          if (
            screen[a] !== scene.pixels[b] ||
            screen[a + 1] !== scene.pixels[b + 1] ||
            screen[a + 2] !== scene.pixels[b + 2]
          )
            bad++;
        }
      return { bad, scale: view.scale, sceneWidth: scene.width };
    }, zoom);
    expect(wrong, `zoom ${zoom}`).toMatchObject({ bad: 0, scale: zoom });
    expect(wrong.sceneWidth).toBeLessThanOrEqual(Math.ceil(1280 / zoom) + 1);
  }
});

test('night dims the scene and lights the windows and lamps', async ({ page }) => {
  await openWorld(page, 'stress=600&zoom=2&day=0.3&t=0&sky=0&hud=0&x=4&y=4');
  const measure = async (): Promise<{ mean: number; bright: number }> => {
    const { pixels } = await grabScene(page);
    let sum = 0;
    let bright = 0;
    for (let o = 0; o < pixels.length; o += 4) {
      const v = (pixels[o] as number) + (pixels[o + 1] as number) + (pixels[o + 2] as number);
      sum += v;
      if (v > 560) bright++;
    }
    return { mean: sum / (pixels.length / 4), bright };
  };
  const day = await measure();
  await page.evaluate(() => {
    (window as unknown as { mm: WorldHandle }).mm.state.day = 0.85;
  });
  const night = await measure();
  expect(night.mean).toBeLessThan(day.mean * 0.75);
  // Lit windows and the cores of lamp glows are the only bright things left.
  expect(night.bright).toBeGreaterThan(200);
  expect(night.bright).toBeLessThan(day.bright);
});

test('a new building pops in from 55% of its height and settles on its exact pixels', async ({ page }) => {
  await openWorld(page, 'zoom=2&day=0.3&t=0&sky=0&hud=0&x=4&y=4');
  const tower = buildingIndex('home.glass-tower');
  const world = sameWorld();
  // Clear a lawn first, here and there, so only the building itself differs.
  const lawn = (w: { setNature(tx: number, ty: number, n: number): void }): void => {
    for (let ty = -4; ty < 10; ty++) for (let tx = -4; tx < 14; tx++) w.setNature(tx, ty, 0);
  };
  lawn(world);
  await page.evaluate(() => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    for (let ty = -4; ty < 10; ty++) for (let tx = -4; tx < 14; tx++) mm.world.setNature(tx, ty, 0);
  });
  const empty = await grabScene(page);
  expect(difference(empty.pixels, compose(world, kit(), empty.view, true), empty.view.width).count).toBe(0);

  // Place it and look at chosen moments of its first half second. The page's own clock keeps running between
  // frames, so each look sets the time and draws in one go.
  const look = async (age: number): Promise<Uint8Array> => {
    const data = await page.evaluate(
      ([def, ms]) => {
        const mm = (window as unknown as { mm: WorldHandle }).mm;
        const w = window as unknown as { placedAt?: number };
        // Without the dust it throws up: only the building's own pixels are compared.
        const frame = { camera: mm.camera, day: mm.state.day, time: mm.state.time, particles: false };
        if (w.placedAt === undefined) {
          mm.world.now = 5_000_000;
          w.placedAt = mm.world.now;
          mm.world.place(def as number, 4, 3);
          // The first frame after a change rebuilds the region's lists.
          mm.renderer.render(frame);
        }
        mm.world.now = w.placedAt + (ms as number);
        mm.renderer.render(frame);
        const pixels = mm.renderer.readScene().pixels;
        let binary = '';
        for (let i = 0; i < pixels.length; i += 0x8000)
          binary += String.fromCharCode(...pixels.subarray(i, i + 0x8000));
        return btoa(binary);
      },
      [tower, age],
    );
    return new Uint8Array(Buffer.from(data, 'base64'));
  };
  const view = empty.view;
  // The tower's sprite: where it stands in the scene, from the same data the renderer uses.
  const sprite = kit().art.sprites.get('home.glass-tower.v0');
  if (!sprite) throw new Error('tower sprite');
  const left = 4 * TS + (sprite.ax ?? 0) - view.originX;
  const top = 3 * TS + (sprite.ay ?? 0) - view.originY;
  /** First scene row inside the sprite's box that differs from the empty lawn, ignoring the shadow's side. */
  const firstRow = (pixels: Uint8Array): number => {
    for (let y = top; y < top + sprite.h; y++)
      for (let x = left; x < left + sprite.w; x++) {
        const o = (y * view.width + x) * 4;
        if (pixels[o] !== empty.pixels[o] || pixels[o + 1] !== empty.pixels[o + 1]) return y - top;
      }
    return sprite.h;
  };
  const start = firstRow(await look(0));
  const middle = firstRow(await look(120));
  const done = await look(400);
  // At birth the sprite is 55% tall, standing on its bottom edge; it overshoots a little on the way; then it rests.
  expect(start).toBe(sprite.h - Math.floor(sprite.h * 0.55 + 0.5));
  expect(middle).toBeLessThan(start);
  world.place(tower, 4, 3, 0, Number.NEGATIVE_INFINITY);
  const want = compose(world, kit(), view, true);
  expect(difference(done, want, view.width).first).toEqual([]);
});

test('the build bar builds, lays roads, bulldozes, undoes and buys land; wheel and drag move the view', async ({
  page,
}) => {
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=12&y=4&bubbles=0');
  const handle = <T>(fn: (mm: WorldHandle) => T): Promise<T> =>
    page.evaluate(`(${fn.toString()})(window.mm)`) as Promise<T>;
  const bar = (name: string): Promise<void> => pick(page, name);
  const status = page.locator('.status');
  // Screen position of a tile's middle at zoom 2 with the camera on tile (12, 4).
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 12) * 32, 450 + (ty + 0.5 - 4) * 32];
  await page.evaluate(() => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    for (let ty = -6; ty < 14; ty++) for (let tx = -8; tx < 34; tx++) mm.world.setNature(tx, ty, 0);
  });
  // A new city: the Town Hall on 3 by 3 plots of land. The development panel folds away, off the map. The city is
  // made a Village with coins to spare, so that the Land tool is open and nothing runs out.
  expect(await handle((mm) => [mm.world.entities.count, mm.city.land.count, mm.city.test])).toEqual([1, 9, false]);
  await page.locator('.hud-toggle').click();
  await expect(page.locator('.hud-controls')).toBeHidden();
  await grant(page, 100_000, 2);
  // Food in the stockpile: a Village's citizens eat, and news of their hunger on the tick after the first cottage
  // would take the status line from the answers this test reads.
  await page.evaluate(() => {
    const st = (window as unknown as { mm: WorldHandle }).mm.city.economy.stockpile as unknown as {
      get(m: string): { plus(n: number): unknown };
      set(m: string, v: unknown): void;
    };
    st.set('food', st.get('food').plus(200));
  });

  // A cottage with a click.
  await bar(t('building.home.cottage'));
  await page.mouse.click(...at(2, 2));
  expect(await handle((mm) => [mm.world.entities.count, mm.world.occupant(2, 2), mm.world.occupant(3, 3)])).toEqual([
    2, 1, 1,
  ]);
  // A second click on the same place builds nothing, and the status line says why.
  await page.mouse.click(...at(2, 2));
  expect(await handle((mm) => mm.world.entities.count)).toBe(2);
  await expect(status).toContainText(t('problem.blocked'));

  // A street with a drag.
  await bar(t('cover.road.asphalt'));
  await page.mouse.move(...at(0, 5));
  await page.mouse.down();
  await page.mouse.move(...at(3, 5), { steps: 6 });
  await page.mouse.move(...at(6, 5), { steps: 6 });
  await page.mouse.up();
  const street = (): Promise<number[]> => handle((mm) => [0, 1, 2, 3, 4, 5, 6, 7].map((tx) => mm.world.cover(tx, 5)));
  expect(await street()).toEqual([1, 1, 1, 1, 1, 1, 1, 0]);

  // The bulldozer: a click takes the cottage, a box takes part of the street.
  await bar(t('tool.bulldoze'));
  await page.mouse.click(...at(2, 2));
  expect(await handle((mm) => [mm.world.entities.count, mm.world.occupant(2, 2)])).toEqual([1, -1]);
  await page.mouse.move(...at(2, 4));
  await page.mouse.down();
  await page.mouse.move(...at(4, 6), { steps: 6 });
  await page.mouse.up();
  expect(await street()).toEqual([1, 1, 0, 0, 0, 1, 1, 0]);

  // Undo, with the keyboard and with the button: the street comes back, then the cottage.
  await page.keyboard.press('Control+z');
  expect(await street()).toEqual([1, 1, 1, 1, 1, 1, 1, 0]);
  await bar(t('tool.undo'));
  expect(await handle((mm) => [mm.world.entities.count, mm.world.occupant(2, 2)])).toEqual([2, 1]);

  // Beyond the starting land nothing can be built until the plot is bought with the Land tool.
  await bar(t('building.home.cottage'));
  await page.mouse.click(...at(26, 2));
  await expect(status).toContainText(t('problem.land'));
  expect(await handle((mm) => mm.world.occupant(26, 2))).toBe(-1);
  await bar(t('tool.land'));
  await page.mouse.click(...at(26, 2));
  await expect(status).toContainText(t('done.bought'));
  expect(await handle((mm) => [mm.city.land.count, mm.city.land.owns(24, -8), mm.city.land.owns(39, 7)])).toEqual([
    10,
    true,
    true,
  ]);
  await bar(t('building.home.cottage'));
  await page.mouse.click(...at(26, 2));
  expect(await handle((mm) => mm.world.occupant(26, 2))).toBeGreaterThan(0);

  // The Town Hall can be selected and moved, but its card offers no Demolish button.
  await page.keyboard.press('Escape');
  expect(await handle((mm) => mm.tools.tool.kind)).toBe('select');
  await page.mouse.click(...at(0, -1));
  expect(await handle((mm) => mm.tools.selected)).toBe(0);
  const card = page.locator('.card');
  await expect(card).toContainText(t('building.civic.town-hall'));
  await expect(card.getByRole('button', { name: t('select.move'), exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: /Demolish/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);

  // Looking around: the wheel zooms towards the pointer, dragging moves the map with it. F3 opens the
  // development panel again, which shows the zoom.
  await page.keyboard.press('F3');
  await expect(page.locator('.hud-controls')).toBeVisible();
  const tileUnder = (x: number, y: number): Promise<number[]> =>
    page.evaluate(
      ([sx, sy]) => {
        const mm = (window as unknown as { mm: WorldHandle }).mm;
        const z = mm.camera.zoom;
        return [
          Math.floor((mm.camera.x + ((sx as number) - 640) / z) / 16),
          Math.floor((mm.camera.y + ((sy as number) - 450) / z) / 16),
        ];
      },
      [x, y],
    );
  // A point of the map left of the middle, clear of the development panel on the right.
  const [px, py] = at(6, 1);
  const before = await tileUnder(px, py);
  await page.mouse.move(px, py);
  // One notch is one step, however large the notch: 2x, 3x, then back through 2x to 1x.
  for (const [delta, zoom] of [
    [-120, '3x'],
    [150, '2x'],
    [100, '1x'],
  ] as const) {
    await page.mouse.wheel(0, delta);
    await expect(page.locator('.hud-controls')).toContainText(t('world.zoom', { zoom }));
    expect(await tileUnder(px, py)).toEqual(before);
  }

  // A drag on the map moves it by the whole distance, the first few pixels included.
  const camera = await handle((mm) => [mm.camera.x, mm.camera.y]);
  await page.mouse.move(760, 420);
  await page.mouse.down();
  await page.mouse.move(820, 390, { steps: 4 });
  await page.mouse.up();
  expect(await handle((mm) => [mm.camera.x, mm.camera.y])).toEqual([
    (camera[0] as number) - 60,
    (camera[1] as number) + 30,
  ]);
  expect(await handle((mm) => mm.tools.selected)).toBe(-1);

  // The keyboard zooms about the middle of the screen.
  await page.keyboard.press('+');
  await expect(page.locator('.hud-controls')).toContainText(t('world.zoom', { zoom: '2x' }));
  expect(errors).toEqual([]);
});

test('touch: a tap builds, two taps lay a road, one finger pans and two fingers zoom one whole step', async ({
  browser,
}) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const { errors } = await openWorld(page, 'day=0.3&t=0&x=4&y=4&bubbles=0');
  const handle = <T>(fn: (mm: WorldHandle) => T): Promise<T> =>
    page.evaluate(`(${fn.toString()})(window.mm)`) as Promise<T>;
  const bar = (name: string): Promise<void> => pick(page, name, 'tap');
  const at = (tx: number, ty: number): [number, number] => [640 + (tx + 0.5 - 4) * 32, 450 + (ty + 0.5 - 4) * 32];
  await page.evaluate(() => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    for (let ty = -6; ty < 14; ty++) for (let tx = -10; tx < 18; tx++) mm.world.setNature(tx, ty, 0);
  });
  const cdp = await context.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: [number, number][]): Promise<unknown> =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    });

  await bar(t('building.home.cottage'));
  await page.touchscreen.tap(...at(6, 2));
  expect(await handle((mm) => [mm.world.entities.count, mm.world.occupant(6, 2)])).toEqual([2, 1]);

  await bar(t('cover.road.asphalt'));
  await page.touchscreen.tap(...at(2, 6));
  await expect(page.locator('.status')).toContainText(t('hint.cover.end'));
  await page.touchscreen.tap(...at(8, 6));
  expect(await handle((mm) => [1, 2, 3, 8, 9].map((tx) => mm.world.cover(tx, 6)))).toEqual([0, 1, 1, 1, 0]);

  // One finger dragging pans, and builds nothing.
  const camera = await handle((mm) => [mm.camera.x, mm.camera.y, mm.camera.zoom]);
  await touch('touchStart', [[600, 300]]);
  await touch('touchMove', [[620, 310]]);
  await touch('touchMove', [[640, 320]]);
  await touch('touchEnd', []);
  expect(await handle((mm) => [mm.camera.x, mm.camera.y, mm.world.cover(4, 6)])).toEqual([
    (camera[0] as number) - 40 / (camera[2] as number),
    (camera[1] as number) - 20 / (camera[2] as number),
    1,
  ]);

  // Two fingers spreading: one step in, from 2x to 3x, and nothing is built.
  await touch('touchStart', [
    [600, 450],
    [680, 450],
  ]);
  await touch('touchMove', [
    [560, 450],
    [720, 450],
  ]);
  await touch('touchEnd', []);
  expect(await handle((mm) => [mm.camera.zoom, mm.world.entities.count])).toEqual([3, 2]);
  await expect(page.locator('.hud-controls')).toContainText(t('world.zoom', { zoom: '3x' }));
  expect(errors).toEqual([]);
  await context.close();
});

test('on a 1920 x 947 screen, at 100% and at 150% scaling, the wheel visits every zoom step', async ({ browser }) => {
  for (const [scale, width, height] of [
    [1, 1920, 947],
    [1.5, 1280, 631],
  ] as const) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    await openWorld(page, 'day=0.3&t=0&sky=0');
    const look = (): Promise<{ zoom: number; canvas: number[]; scene: number[] }> =>
      page.evaluate(() => {
        const mm = (window as unknown as { mm: WorldHandle }).mm;
        const view = mm.renderer.render({ camera: mm.camera, day: 0.3, time: 0, particles: false });
        return {
          zoom: mm.camera.zoom,
          canvas: [mm.renderer.gl.drawingBufferWidth, mm.renderer.gl.drawingBufferHeight],
          scene: [view.width, view.height],
        };
      });
    const first = await look();
    // The canvas has one pixel per pixel of the screen, and the first view shows two CSS pixels per art pixel.
    expect(first.canvas, `canvas at ${scale}x`).toEqual([1920, 947]);
    expect(first.zoom, `first zoom at ${scale}x`).toBe(2 * scale);
    await page.evaluate(() => {
      (window as unknown as { mm: WorldHandle }).mm.camera.zoom = 3;
    });
    await page.mouse.move(700, 300);
    const visited: number[] = [];
    const scenes: number[] = [];
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 125);
      await page.waitForTimeout(200);
      const now = await look();
      visited.push(now.zoom);
      scenes.push(now.scene[0] as number);
    }
    expect(visited, `zoom steps at ${scale}x`).toEqual([2, 1, 0.5, 0.25]);
    // The step between 3x and 1x: a scene half as wide as the screen.
    expect(scenes[0]).toBeGreaterThanOrEqual(960);
    expect(scenes[0]).toBeLessThanOrEqual(961);
    await page.close();
  }
});

test('far zoom: a town of 3,000 reaches a complete picture with a handful of draw calls', async ({ page }) => {
  // A small window: far zoom fills a screen with pictures of regions, and each one is baked once.
  await page.setViewportSize({ width: 640, height: 450 });
  const { errors } = await openWorld(page, 'stress=3000&zoom=0.125&day=0.3&t=0&sky=0&hud=0&x=4&y=4');
  const { pixels } = await grabScene(page);
  const s = await page.evaluate(() => ({ ...(window as unknown as { mm: WorldHandle }).mm.renderer.stats }));
  expect(s.far).toBe(true);
  expect(s.picturesMissing).toBe(0);
  // A screen full of regions costs a handful of draw calls, however many buildings stand in them.
  expect(s.drawCalls as number).toBeLessThan(40);
  // The town is there. This view without the town shows about 35 colours of land and water; the roofs, walls and
  // windows of the town bring about 90 more.
  const colours = new Set<number>();
  for (let o = 0; o < pixels.length; o += 4)
    colours.add(((pixels[o] as number) << 16) | ((pixels[o + 1] as number) << 8) | (pixels[o + 2] as number));
  expect(colours.size).toBeGreaterThan(80);
  expect(errors).toEqual([]);
});

/** What the boats test reaches: the boats and the blimp, and the ground under them. */
interface WaterHandle extends WorldHandle {
  world: WorldHandle['world'] & { terr(tx: number, ty: number): number };
  boats: { boatCount: number; wanted: number; each(fn: (b: { x: number; y: number; kind: number }) => void): void };
  blimp: { up: boolean; due: number; x: number; y: number; face: number; slope: number };
}

test('boats come out on the water at every zoom, and the blimp crosses over everything with its shadow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 600 });
  // Still, so that the blimp is the only thing that changes the picture.
  const { errors } = await openWorld(page, 'life=1&x=-19&y=15&zoom=3&day=0.3&t=0&sky=0&hud=0');
  const water = (): Promise<{ count: number; wanted: number; dry: number }> =>
    page.evaluate(() => {
      const mm = (window as unknown as { mm: WaterHandle }).mm;
      let dry = 0;
      mm.boats.each((b) => {
        if (mm.world.terr(Math.floor(b.x / 16), Math.floor(b.y / 16)) !== 0) dry++;
      });
      return { count: mm.boats.boatCount, wanted: mm.boats.wanted, dry };
    });
  // The bay by the town: a boat or two.
  await page.waitForFunction(() => (window as unknown as { mm: WaterHandle }).mm.boats.boatCount >= 1);
  const bay = await water();
  expect(bay.wanted).toBeLessThanOrEqual(3);
  expect(bay.dry).toBe(0);

  // The picture of the last frame: how many texels are much brighter, and how many a little darker, than before.
  const changed = (): Promise<{ brighter: number; darker: number }> =>
    page.evaluate(async () => {
      const mm = (window as unknown as { mm: WaterHandle & { before?: Uint8Array } }).mm;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const { pixels } = mm.renderer.readScene();
      const before = mm.before ?? pixels;
      mm.before = pixels;
      let brighter = 0;
      let darker = 0;
      for (let o = 0; o < pixels.length; o += 4) {
        const d =
          (pixels[o] as number) +
          (pixels[o + 1] as number) +
          (pixels[o + 2] as number) -
          (before[o] as number) -
          (before[o + 1] as number) -
          (before[o + 2] as number);
        if (d > 120) brighter++;
        else if (d < -15 && d > -120) darker++;
      }
      return { brighter, darker };
    });
  expect(await changed()).toEqual({ brighter: 0, darker: 0 });
  // The blimp, called now and put over the middle of the bay: its white envelope, and its shadow on the water.
  await page.evaluate(() => {
    (window as unknown as { mm: WaterHandle }).mm.blimp.due = 0;
  });
  await page.waitForFunction(() => (window as unknown as { mm: WaterHandle }).mm.blimp.up);
  await page.evaluate(() => {
    const mm = (window as unknown as { mm: WaterHandle }).mm;
    mm.blimp.x = mm.camera.x;
    mm.blimp.y = mm.camera.y - 40;
  });
  // The scene is in art pixels: the envelope is some 500 of them, its shadow some 420; nothing else changed.
  const blimp = await changed();
  expect(blimp.brighter).toBeGreaterThan(300);
  expect(blimp.darker).toBeGreaterThan(250);

  // Far out over the sea there are many more, and still none on land. With play stopped only the first half come
  // out, those that water seen for the first time has at once.
  await page.evaluate(() => {
    const mm = (window as unknown as { mm: WaterHandle }).mm;
    mm.camera.x = 300 * 16;
    mm.camera.y = -30 * 16;
    mm.camera.zoom = 0.25;
  });
  await page.waitForFunction(() => {
    const mm = (window as unknown as { mm: WaterHandle }).mm;
    return mm.boats.wanted > 20 && mm.boats.boatCount >= mm.boats.wanted / 2;
  });
  const sea = await water();
  expect(sea.dry).toBe(0);
  expect(errors).toEqual([]);
});

/** What the performance setting test reaches: the setting, and the budgets it scales. */
interface QualityHandle extends WaterHandle {
  quality: { auto: boolean; share: number };
  life: { scale: number };
  boats: WaterHandle['boats'] & { scale: number };
  renderer: WorldHandle['renderer'] & { particles: { scale: number } };
}

test('the performance setting scales the people, traffic, boats and smoke; a test page keeps the full budgets', async ({
  page,
}) => {
  // Far out over the open sea the water calls for more boats than a third of their budget.
  const read = (): Promise<{ auto: boolean; shares: number[]; boats: number }> =>
    page.evaluate(() => {
      const mm = (window as unknown as { mm: QualityHandle }).mm;
      return {
        auto: mm.quality.auto,
        shares: [mm.quality.share, mm.life.scale, mm.boats.scale, mm.renderer.particles.scale],
        boats: mm.boats.wanted,
      };
    });
  const sea = 'life=1&x=300&y=-30&zoom=0.25&day=0.3';
  const debug = page.locator('.hud-debug');
  const first = await openWorld(page, sea);
  await page.waitForFunction(() => (window as unknown as { mm: QualityHandle }).mm.boats.wanted > 20);
  expect(await read()).toMatchObject({ auto: false, shares: [1, 1, 1, 1] });
  await expect(debug).toContainText('Detail 100% (fixed)');

  const fixed = await openWorld(page, `${sea}&quality=0.35`);
  await page.waitForFunction(() => (window as unknown as { mm: QualityHandle }).mm.boats.wanted > 0);
  // 40 boats at most, and a third of that.
  expect(await read()).toEqual({ auto: false, shares: [0.35, 0.35, 0.35, 0.35], boats: 14 });
  await expect(debug).toContainText('Detail 35% (fixed)');

  const auto = await openWorld(page, `${sea}&quality=auto`);
  expect((await read()).auto).toBe(true);
  await expect(debug).toContainText('(automatic)');
  expect([...first.errors, ...fixed.errors, ...auto.errors]).toEqual([]);
});
