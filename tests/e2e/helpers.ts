import type { Page } from '@playwright/test';

export interface Opened {
  /** Uncaught errors and console errors seen so far. */
  errors: string[];
  /** Every request the page made, as [resource type, URL]. */
  requests: [type: string, url: string][];
}

/** Open the art page (the sprite sheets and interface kit of milestone M1). */
export function openArt(page: Page, query = ''): Promise<Opened> {
  return openGame(page, `?view=art${query ? `&${query.replace(/^\?/, '')}` : ''}`);
}

/** Open the page and wait until the art is drawn and the first frame is on screen. */
export async function openGame(page: Page, query = ''): Promise<Opened> {
  const errors: string[] = [];
  const requests: Opened['requests'] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => requests.push([r.resourceType(), r.url()]));
  await page.goto(`/${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  return { errors, requests };
}

/** The RGBA bytes of a canvas on the page, as a plain array of numbers together with its size. */
export function canvasPixels(page: Page, selector: string): Promise<{ w: number; h: number; hash: number }> {
  return page.evaluate((sel) => {
    const c = document.querySelector(sel) as HTMLCanvasElement;
    const data = (c.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data;
    // FNV-1a over the bytes: enough to tell whether two canvases hold the same picture.
    let h = 0x811c9dc5;
    for (let i = 0; i < data.length; i++) h = Math.imul(h ^ (data[i] as number), 0x01000193);
    return { w: c.width, h: c.height, hash: h >>> 0 };
  }, selector);
}

/** The part of the world page's test handle (`window.mm`, with `?test=1`) that the tests use. */
export interface WorldHandle {
  world: {
    now: number;
    chunkCount: number;
    place(def: number, tx: number, ty: number, variant?: number, born?: number): number;
    setNature(tx: number, ty: number, nature: number): void;
    setCover(tx: number, ty: number, cover: number): boolean;
    cover(tx: number, ty: number): number;
    nature(tx: number, ty: number): number;
    occupant(tx: number, ty: number): number;
    entities: {
      count: number;
      span: number;
      alive(id: number): boolean;
      def: ArrayLike<number>;
      x: ArrayLike<number>;
      y: ArrayLike<number>;
      variant: ArrayLike<number>;
      planted: Float64Array;
    };
  };
  renderer: {
    gl: WebGL2RenderingContext;
    stats: Record<string, number | boolean>;
    render(input: { camera: unknown; day: number; time: number; particles?: boolean }): SceneInfo;
    readScene(): { width: number; height: number; pixels: Uint8Array };
  };
  camera: { x: number; y: number; zoom: number };
  state: { day: number; time: number; clock: boolean; animate: boolean };
  city: {
    name: string;
    test: boolean;
    land: { count: number; owns(tx: number, ty: number): boolean };
    economy: {
      coins: { plus(n: number): unknown };
      rank: number;
      setRank(rank: number): void;
      stockpile: { get(material: string): { toNumber(): number } };
    };
  };
  tools: { tool: { kind: string }; selected: number; variant: number; history: { size: number } };
  settled(): Promise<void>;
  timings(): { frame: number[]; cpu: number[] };
  stress(count: number): Promise<number>;
  saving: { slot: number; idle(): Promise<void> };
  playing: boolean;
}

export interface SceneInfo {
  originX: number;
  originY: number;
  width: number;
  height: number;
  level: number;
  step: number;
  scale: number;
  screenX: number;
  screenY: number;
  zoom: number;
}

/**
 * Give the city on screen coins and a City Rank, so a test can build what it needs without playing for it. The
 * economy's own tests cover earning; these test the interface.
 */
export function grant(page: Page, coins: number, rank = 1): Promise<void> {
  return page.evaluate(
    ([c, r]) => {
      const eco = (window as unknown as { mm: WorldHandle }).mm.city.economy;
      eco.coins = eco.coins.plus(c as number) as typeof eco.coins;
      eco.setRank(r as number);
    },
    [coins, rank],
  );
}

/**
 * Take an item of the build bar or one of its tools by its name. An item is on one tab of the bar, so the tabs are
 * tried in turn until it shows.
 */
export async function pick(page: Page, name: string, how: 'click' | 'tap' = 'click'): Promise<void> {
  const bar = page.locator('.buildbar');
  const item = bar.getByRole('button', { name, exact: true });
  if (!(await item.isVisible()))
    for (const tab of await bar.locator('.bar-tabs > .btn').all()) {
      await (how === 'tap' ? tab.tap() : tab.click());
      if (await item.isVisible()) break;
    }
  await (how === 'tap' ? item.tap() : item.click());
}

/**
 * Open the world view with the test handle and wait until the first view is complete. Play starts at once, without
 * the title screen, unless the query says `title=1`; citizens, traffic and smoke are off unless it says `life=1`.
 */
export function openWorld(page: Page, query = ''): Promise<Opened> {
  const title = /(^|&)title=/.test(query) ? '' : '&title=0';
  // Citizens, traffic and smoke move on their own, so they are off unless a test asks for them.
  const life = /(^|&)life=/.test(query) ? '' : '&life=0';
  return openGame(page, `?test=1${title}${life}${query ? `&${query}` : ''}`);
}

/** What the page drew, and the clock and planting times it drew the crops by. */
export interface Grabbed {
  view: SceneInfo;
  pixels: Uint8Array;
  /** The world's clock when the scene was drawn. */
  now: number;
  /** Every building's planting time, by id (NaN for those that do not grow). */
  planted: number[];
  /** Whether the scene was put together from the pictures of far zooms. */
  far: boolean;
}

/**
 * Wait until nothing is loading, draw one more frame and read the scene back from the GPU. Without smoke and
 * dust, which the reference painter does not draw.
 */
export async function grabScene(page: Page): Promise<Grabbed> {
  const r = await page.evaluate(async () => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    await mm.settled();
    const view = mm.renderer.render({ camera: mm.camera, day: mm.state.day, time: mm.state.time, particles: false });
    const scene = mm.renderer.readScene();
    let binary = '';
    for (let i = 0; i < scene.pixels.length; i += 0x8000)
      binary += String.fromCharCode(...scene.pixels.subarray(i, i + 0x8000));
    const e = mm.world.entities;
    // NaN does not survive the trip out of the page, so it travels as null.
    const planted = Array.from(e.planted.subarray(0, e.span), (p) => (Number.isFinite(p) ? p : null));
    return { view: { ...view }, data: btoa(binary), now: mm.world.now, planted, far: mm.renderer.stats.far === true };
  });
  return {
    view: r.view,
    pixels: new Uint8Array(Buffer.from(r.data, 'base64')),
    now: r.now,
    planted: r.planted.map((p) => p ?? Number.NaN),
    far: r.far,
  };
}
