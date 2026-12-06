// The world view of milestone M2: the renderer on a full-window canvas, camera controls, a debug overlay and a
// few development tools (time of day, placing things, the stress city). The game's interface replaces the tools
// later; the camera handling and the overlay stay.
import type { LodStyle } from '../art/lod';
import type { Art } from '../art/registry';
import { TS } from '../core/units';
import { BUILDINGS, type BuildingDef, buildingIndex } from '../data/buildings';
import { type StringKey, t } from '../data/strings';
import { type Camera, pan, screenToWorld, ZOOMS, zoomAt, zoomIndex } from '../render/camera';
import { Renderer } from '../render/renderer';
import { COVER_NONE, COVER_ROAD } from '../sim/world/chunk';
import { stressCity } from '../sim/world/stress';
import { mainland } from '../sim/world/terrain';
import { World } from '../sim/world/world';
import { el } from './dom';
import { WheelZoom } from './wheel';

/** Seconds of real time for one day while the clock runs. */
const DAY_SECONDS = 240;
const STRESS_COUNT = 100_000;
const TOOLS = ['none', 'road', 'house', 'tower', 'turbine', 'erase'] as const;
type Tool = (typeof TOOLS)[number];
const TOOL_BUILDING: Partial<Record<Tool, string>> = {
  house: 'home.cottage',
  tower: 'home.glass-tower',
  turbine: 'power.wind-turbine',
};

/** What tests and tools may reach when the page is opened with ?test=1. */
export interface TestHandle {
  world: World;
  renderer: Renderer;
  camera: Camera;
  state: { day: number; time: number; clock: boolean; tool: Tool };
  /** Resolves when nothing is being loaded, built or painted any more. */
  settled(): Promise<void>;
  /** Frame times of the last frames in milliseconds: time between frames, and main-thread time in the renderer. */
  timings(): { frame: number[]; cpu: number[] };
  stress(count: number): Promise<number>;
}

const num = (q: URLSearchParams, key: string): number | undefined => {
  const v = q.get(key);
  return v === null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v);
};

function button(label: string, onclick: () => void, cls = ''): HTMLButtonElement {
  return el('button', { class: `btn ${cls}`, type: 'button', onclick }, el('span', {}, label));
}

/**
 * Query parameters, all optional, for screenshots and tests:
 *   seed, x, y (tiles), zoom, day (0..1, stops the clock), t (seconds, stops animation), lod (bold|clean),
 *   sky=0, stress (number of buildings), hud=0, test=1
 */
export function mountWorldPage(root: HTMLElement, art: Art): void {
  const q = new URLSearchParams(location.search);
  const world = new World(mainland(num(q, 'seed') ?? 4242));
  const canvas = el('canvas', { class: 'world-canvas' });
  const page = el('div', { class: 'world' }, canvas);
  root.replaceChildren(page);

  let renderer: Renderer;
  try {
    renderer = new Renderer(canvas, world, art, {
      style: q.get('lod') === 'clean' ? 'clean' : 'bold',
      sky: q.get('sky') !== '0',
    });
  } catch {
    page.append(el('div', { class: 'panel world-message' }, t('world.no-webgl')));
    document.documentElement.dataset.ready = '1';
    return;
  }

  const camera: Camera = {
    x: (num(q, 'x') ?? 6.5) * TS,
    y: (num(q, 'y') ?? 3) * TS,
    // Two CSS pixels per art pixel, as the art bible shows it, rounded to the nearest whole zoom of the screen.
    zoom: ZOOMS[zoomIndex(num(q, 'zoom') ?? 2 * Math.max(1, window.devicePixelRatio || 1))] as number,
  };
  const state = {
    day: num(q, 'day') ?? 0.3,
    time: num(q, 't') ?? 0,
    clock: num(q, 'day') === undefined,
    animate: num(q, 't') === undefined,
    tool: 'none' as Tool,
  };

  // ── canvas size: exactly one canvas pixel per screen pixel ──
  const resize = (w: number, h: number): void => {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    const w = Math.round(entry.contentRect.width * devicePixelRatio);
    const h = Math.round(entry.contentRect.height * devicePixelRatio);
    // The device-pixel box is exact to the pixel where a browser has it. Some report the CSS size there instead
    // (emulated scaled screens do), which would make the browser stretch the picture unevenly: then the box is
    // ignored.
    const box = entry.devicePixelContentBoxSize?.[0];
    if (box && Math.abs(box.inlineSize - w) <= 1 && Math.abs(box.blockSize - h) <= 1)
      resize(box.inlineSize, box.blockSize);
    else resize(w, h);
  }).observe(canvas);
  resize(Math.round(canvas.clientWidth * devicePixelRatio), Math.round(canvas.clientHeight * devicePixelRatio));
  /** Screen pixels per CSS pixel, as the canvas actually has them. */
  const ratio = (): number => canvas.width / Math.max(1, canvas.clientWidth);

  // ── tools ──
  const tileAt = (e: PointerEvent, def?: BuildingDef): [number, number] => {
    const r = canvas.getBoundingClientRect();
    const [wx, wy] = screenToWorld(
      camera,
      canvas.width,
      canvas.height,
      (e.clientX - r.left) * ratio(),
      (e.clientY - r.top) * ratio(),
    );
    // A building is placed with the pointer in its middle, like the prototype's ghost.
    return [Math.floor(wx / TS - ((def?.fw ?? 1) - 1) / 2), Math.floor(wy / TS - ((def?.fh ?? 1) - 1) / 2)];
  };
  const apply = (e: PointerEvent): void => {
    const building = TOOL_BUILDING[state.tool];
    if (building) {
      const index = buildingIndex(building);
      const def = BUILDINGS[index] as BuildingDef;
      const [tx, ty] = tileAt(e, def);
      world.place(index, tx, ty, Math.floor(Math.random() * def.variants.length));
      return;
    }
    const [tx, ty] = tileAt(e);
    if (state.tool === 'road') world.setCover(tx, ty, COVER_ROAD);
    else if (state.tool === 'erase') {
      const id = world.occupant(tx, ty);
      if (id >= 0) world.remove(id);
      else world.setCover(tx, ty, COVER_NONE);
    }
  };

  // ── camera input ──
  let dragging = false;
  let painting = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    lastX = e.clientX;
    lastY = e.clientY;
    if (e.button === 0 && state.tool !== 'none') {
      painting = true;
      apply(e);
    } else dragging = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) pan(camera, (e.clientX - lastX) * ratio(), (e.clientY - lastY) * ratio());
    // Roads and the bulldozer work while the pointer is dragged; buildings need a click each.
    else if (painting && (state.tool === 'road' || state.tool === 'erase')) apply(e);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  const release = (): void => {
    dragging = false;
    painting = false;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const wheel = new WheelZoom();
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      // One notch is one step: never more, so no zoom level is ever skipped.
      const dir = wheel.feed({
        deltaY: e.deltaY,
        deltaMode: e.deltaMode,
        ctrlKey: e.ctrlKey,
        timeStamp: e.timeStamp,
        wheelDeltaY: (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY,
      });
      if (!dir) return;
      const r = canvas.getBoundingClientRect();
      zoomAt(camera, dir, canvas.width, canvas.height, (e.clientX - r.left) * ratio(), (e.clientY - r.top) * ratio());
      syncZoom();
    },
    { passive: false },
  );
  const keys = new Set<string>();
  const zoomCentre = (dir: number): void => {
    zoomAt(camera, dir, canvas.width, canvas.height, canvas.width / 2, canvas.height / 2);
    syncZoom();
  };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') zoomCentre(1);
    else if (e.key === '-' || e.key === '_') zoomCentre(-1);
    else keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  // ── overlay and controls ──
  const lines = Array.from({ length: 9 }, () => el('div', {}));
  const debug = el('div', { class: 'panel hud hud-debug' }, el('h3', {}, t('debug.title')), ...lines);
  const zoomLabel = el('span', { class: 'hud-label' });
  const syncZoom = (): void => {
    zoomLabel.textContent = t('world.zoom', {
      zoom: camera.zoom >= 1 ? `${camera.zoom}x` : `1/${Math.round(1 / camera.zoom)}`,
    });
  };
  const group = <K extends string>(
    keys: readonly K[],
    label: (k: K) => string,
    pick: (k: K) => void,
    current: () => K,
  ): HTMLElement[] => {
    const buttons = keys.map((k) =>
      button(label(k), () => {
        pick(k);
        sync();
      }),
    );
    const sync = (): void => {
      buttons.forEach((b, i) => {
        b.classList.toggle('is-down', keys[i] === current());
      });
    };
    sync();
    return buttons;
  };
  const times = ['run', 'noon', 'dusk', 'night'] as const;
  const DAY_AT = { noon: 0.3, dusk: 0.7, night: 0.85 } as const;
  let timeMode: (typeof times)[number] = state.clock ? 'run' : 'noon';
  const stressButton = button(
    t('world.stress.build', { count: STRESS_COUNT.toLocaleString('en') }),
    () => void stress(STRESS_COUNT),
  );
  const row = (label: StringKey, ...children: HTMLElement[]): HTMLElement =>
    el('div', { class: 'hud-row' }, el('span', { class: 'hud-label dim' }, t(label)), ...children);
  const controls = el(
    'div',
    { class: 'panel hud hud-controls' },
    el(
      'div',
      { class: 'hud-row' },
      zoomLabel,
      button(t('world.zoom.out'), () => zoomCentre(-1)),
      button(t('world.zoom.in'), () => zoomCentre(1)),
    ),
    row(
      'world.time',
      ...group(
        times,
        (k) => t(`world.time.${k}`),
        (k) => {
          timeMode = k;
          state.clock = k === 'run';
          if (k !== 'run') state.day = DAY_AT[k];
        },
        () => timeMode,
      ),
    ),
    row(
      'world.tool',
      ...group(
        TOOLS,
        (k) => t(`world.tool.${k}`),
        (k) => {
          state.tool = k;
          canvas.classList.toggle('is-tool', k !== 'none');
        },
        () => state.tool,
      ),
    ),
    row(
      'world.far',
      ...group(
        ['bold', 'clean'] as const,
        (k) => t(`world.far.${k}`),
        (k: LodStyle) => {
          renderer.lodStyle = k;
        },
        () => renderer.lodStyle,
      ),
    ),
    row('world.stress', stressButton),
    el('div', { class: 'hud-row dim' }, t('world.help')),
    el('div', { class: 'hud-row' }, el('a', { class: 'hud-link', href: '?view=art' }, t('world.art'))),
  );
  if (q.get('hud') !== '0') page.append(debug, controls);
  syncZoom();

  // ── the stress city, built a slice per frame ──
  let building: Generator<number, number> | undefined;
  let buildingDone: ((n: number) => void) | undefined;
  let buildingCount = 0;
  let buildingSlice = 10;
  /** Start building the test city. `slice` is the time it may take out of every frame, in milliseconds. */
  const stress = (count: number, slice = 10): Promise<number> => {
    if (building) return Promise.resolve(0);
    building = stressCity(world, count);
    buildingCount = count;
    buildingSlice = slice;
    stressButton.disabled = true;
    return new Promise((resolve) => {
      buildingDone = resolve;
    });
  };
  const stepStress = (): void => {
    if (!building) return;
    const until = performance.now() + buildingSlice;
    let step = building.next();
    while (!step.done && performance.now() < until) step = building.next();
    const label = stressButton.firstElementChild as HTMLElement;
    if (step.done) {
      building = undefined;
      label.textContent = t('world.stress.build', { count: STRESS_COUNT.toLocaleString('en') });
      buildingDone?.(step.value);
    } else
      label.textContent = t('world.stress.progress', {
        done: step.value.toLocaleString('en'),
        count: buildingCount.toLocaleString('en'),
      });
  };

  // ── the frame loop ──
  const frameMs: number[] = [];
  const cpuMs: number[] = [];
  let last = performance.now();
  let quiet = 0;
  let shownAt = 0;
  const waiting: (() => void)[] = [];
  const frame = (now: number): void => {
    const dt = Math.min(0.25, (now - last) / 1000);
    frameMs.push(now - last);
    if (frameMs.length > 240) frameMs.shift();
    last = now;
    if (state.animate) state.time += dt;
    if (state.clock) state.day = (state.day + dt / DAY_SECONDS) % 1;
    world.now += dt * 1000;
    const speed = (700 * dt * ratio()) / camera.zoom;
    if (keys.has('a') || keys.has('arrowleft')) camera.x -= speed;
    if (keys.has('d') || keys.has('arrowright')) camera.x += speed;
    if (keys.has('w') || keys.has('arrowup')) camera.y -= speed;
    if (keys.has('s') || keys.has('arrowdown')) camera.y += speed;
    stepStress();

    renderer.render({ camera, day: state.day, time: state.time });
    const s = renderer.stats;
    cpuMs.push(s.cpuMs);
    if (cpuMs.length > 240) cpuMs.shift();

    const busy =
      s.pending > 0 ||
      s.groundMissing > 0 ||
      s.picturesMissing > 0 ||
      s.regionsBuilt > 0 ||
      s.picturesBaked > 0 ||
      building !== undefined;
    quiet = busy ? 0 : quiet + 1;
    if (quiet >= 3) for (const done of waiting.splice(0)) done();

    if (now - shownAt > 250) {
      shownAt = now;
      const recent = frameMs.slice(-60);
      const mean = recent.reduce((a, b) => a + b, 0) / Math.max(1, recent.length);
      const cpu = cpuMs.slice(-60).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(60, cpuMs.length));
      const text = [
        t('debug.fps', { fps: Math.round(1000 / Math.max(1, mean)), worst: Math.round(Math.max(...recent)) }),
        t('debug.cpu', { cpu: cpu.toFixed(1) }),
        t('debug.draw', { calls: s.drawCalls, sprites: s.instances.toLocaleString('en') }),
        t('debug.scene', {
          w: s.sceneWidth,
          h: s.sceneHeight,
          mode: t(s.far ? 'debug.scene.far' : 'debug.scene.live'),
        }),
        s.far
          ? t('debug.pictures', { shown: s.pictures, missing: s.picturesMissing })
          : t('debug.ground', { shown: s.groundTiles, missing: s.groundMissing }),
        t('debug.regions', { shown: s.regions, held: s.regionsHeld }),
        t('debug.jobs', { pending: s.pending }),
        t('debug.world', {
          buildings: world.entities.count.toLocaleString('en'),
          chunks: world.chunkCount.toLocaleString('en'),
        }),
        t('debug.camera', { x: Math.floor(camera.x / TS), y: Math.floor(camera.y / TS) }),
      ];
      lines.forEach((line, i) => {
        line.textContent = text[i] ?? '';
      });
    }
    requestAnimationFrame(frame);
  };

  const settled = (): Promise<void> =>
    new Promise((resolve) => {
      quiet = 0;
      waiting.push(resolve);
    });
  if (q.get('test') === '1') {
    const handle: TestHandle = {
      world,
      renderer,
      camera,
      state,
      settled,
      timings: () => ({ frame: [...frameMs], cpu: [...cpuMs] }),
      stress,
    };
    (window as unknown as { mm: TestHandle }).mm = handle;
  }

  requestAnimationFrame(frame);
  const wanted = num(q, 'stress');
  // The page counts as ready when the first view is complete, so screenshots never catch it half drawn.
  // A city asked for in the address is built before anything is shown, so it may take most of each frame.
  void (wanted ? stress(wanted, 60) : Promise.resolve(0)).then(settled).then(() => {
    document.documentElement.dataset.ready = '1';
  });
}
