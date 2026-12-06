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
    };
  };
  renderer: {
    gl: WebGL2RenderingContext;
    stats: Record<string, number | boolean>;
    render(input: { camera: unknown; day: number; time: number }): SceneInfo;
    readScene(): { width: number; height: number; pixels: Uint8Array };
  };
  camera: { x: number; y: number; zoom: number };
  state: { day: number; time: number; clock: boolean; animate: boolean };
  city: { name: string; test: boolean; land: { count: number; owns(tx: number, ty: number): boolean } };
  tools: { tool: { kind: string }; selected: number; history: { size: number } };
  settled(): Promise<void>;
  timings(): { frame: number[]; cpu: number[] };
  stress(count: number): Promise<number>;
  saving: { slot: number; idle(): Promise<void> };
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

/** Open the world view with the test handle and wait until the first view is complete. */
export function openWorld(page: Page, query = ''): Promise<Opened> {
  return openGame(page, `?test=1${query ? `&${query}` : ''}`);
}

/** Wait until nothing is loading, draw one more frame and read the scene back from the GPU. */
export async function grabScene(page: Page): Promise<{ view: SceneInfo; pixels: Uint8Array }> {
  const r = await page.evaluate(async () => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    await mm.settled();
    const view = mm.renderer.render({ camera: mm.camera, day: mm.state.day, time: mm.state.time });
    const scene = mm.renderer.readScene();
    let binary = '';
    for (let i = 0; i < scene.pixels.length; i += 0x8000)
      binary += String.fromCharCode(...scene.pixels.subarray(i, i + 0x8000));
    return { view: { ...view }, data: btoa(binary) };
  });
  return { view: r.view, pixels: new Uint8Array(Buffer.from(r.data, 'base64')) };
}
