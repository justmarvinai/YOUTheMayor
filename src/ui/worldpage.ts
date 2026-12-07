// The game page: a city on a full-window canvas with the HUD (top bar, rank, build bar, status line, the card of
// the selected building, upgrades), the effects over the city (bubbles, numbers, coins, celebrations), the save
// panel, and the development panel (debug lines, zoom, time of day, the stress city). A player's own city first
// waits behind the title screen; the time it spent unplayed is paid as idle income when play begins.
// One city is shown at a time. A renderer belongs to one world, so another city gets a canvas and a renderer of
// its own.
import { Blimp } from '../agents/blimp';
import { Boats } from '../agents/boats';
import { type Agent, Life } from '../agents/life';
import { STROLL } from '../agents/roadgraph';
import { citizenName, thought } from '../agents/thoughts';
import type { Art } from '../art/registry';
import { ZERO } from '../core/decimal';
import { randomSeed } from '../core/ids';
import { TS } from '../core/units';
import { BUILDINGS, type BuildingDef } from '../data/buildings';
import { START } from '../data/start';
import { type StringKey, t } from '../data/strings';
import { type Camera, pan, screenToWorld, viewOf, worldToScreen, ZOOMS, zoomAt, zoomIndex } from '../render/camera';
import { frontLine } from '../render/pick';
import { Renderer } from '../render/renderer';
import { City, foundCity } from '../sim/city';
import type { AwayEarnings } from '../sim/economy';
import { stressCity } from '../sim/world/stress';
import type { World } from '../sim/world/world';
import { el } from './dom';
import { Hud, type ScreenBox } from './hud/hud';
import { Juice } from './juice';
import { attachPointer } from './pointer';
import { type Quality, qualityFrom } from './quality';
import { SavePanel } from './savepanel';
import { Saving } from './saving';
import { UI_SCALE } from './theme';
import { ThoughtBubble } from './thought';
import { TitleScreen } from './title';
import { type GhostSpot, Tools } from './tools';
import { WheelZoom } from './wheel';

/** Seconds of real time for one day while the clock runs (docs/GDD.md: a day lasts 12 real minutes). */
const DAY_SECONDS = 720;
const STRESS_COUNT = 100_000;
/** Buildings on screen that are offered to the economy for bubbles: plenty for a random pick. */
const VISIBLE_MAX = 2000;
/** The seed of the city that tests and screenshots get when they name none. */
const TEST_SEED = 4242;
/** How often the HUD works out its numbers again, in milliseconds: ten times a second, like the simulation. */
const HUD_MS = 100;
/** How long the camera takes to glide to the Town Hall for a new rank, in milliseconds. */
const GLIDE_MS = 1200;
/** Behind the title screen the camera sways this far to each side, in art pixels, once in this many milliseconds. */
const DRIFT_PX = 24;
const DRIFT_MS = 56_000;
/** How far beside a citizen a click still reaches them, in CSS pixels: they are small. */
const CITIZEN_SLOP = 4;
/** Citizens and cars are about from this many art pixels per texel down: zoom 1/2 and closer. */
const LIFE_STEP = 2;

/** What tests and tools may reach when the page is opened with ?test=1. */
export interface TestHandle {
  readonly city: City;
  readonly world: World;
  readonly renderer: Renderer;
  readonly camera: Camera;
  readonly state: { day: number; time: number; clock: boolean; animate: boolean };
  readonly tools: Tools;
  readonly hud: Hud;
  readonly juice: Juice;
  /** The citizens and traffic of the city on screen, or null with ?life=0. */
  readonly life: Life | null;
  /** The boats on the water and the blimp, or null with ?life=0. */
  readonly boats: Boats | null;
  readonly blimp: Blimp | null;
  /** The performance setting: the share of the budgets of people, traffic, boats and smoke. */
  readonly quality: Quality;
  /** Resolves when nothing is being loaded, built or painted any more. */
  settled(): Promise<void>;
  /**
   * Frame times of the last frames in milliseconds: time between frames, main-thread time in the renderer, and
   * main-thread time moving the citizens and traffic.
   */
  timings(): { frame: number[]; cpu: number[]; life: number[] };
  /** Build the stress city, in a test city of its own unless the city shown is one already. */
  stress(count: number): Promise<number>;
  readonly saving: Saving;
  /** Whether the city is being played: false while the title screen is up. */
  readonly playing: boolean;
}

const num = (q: URLSearchParams, key: string): number | undefined => {
  const v = q.get(key);
  return v === null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v);
};

function button(label: string, onclick: () => void, cls = '', title?: string): HTMLButtonElement {
  return el('button', { class: `btn ${cls}`, type: 'button', title, onclick }, el('span', {}, label));
}

/** One of the interface's icons, at its pixel size. */
function iconImg(art: Art, name: string): HTMLImageElement {
  const s = art.sprites.get(`icon.${name}`);
  const img = el('img', { class: 'icon', alt: '', src: s?.p.url(UI_SCALE) ?? '' });
  img.width = (s?.p.w ?? 0) * UI_SCALE;
  img.height = (s?.p.h ?? 0) * UI_SCALE;
  return img;
}

/** A tall button with an icon and no label: its name is for the screen reader and its tip. */
function iconButton(
  art: Art,
  icon: string,
  label: string,
  onclick: () => void,
  cls = '',
  title = label,
): HTMLButtonElement {
  return el('button', { class: `btn tall tool ${cls}`, type: 'button', title, label, onclick }, iconImg(art, icon));
}

/**
 * Query parameters, all optional, for screenshots and tests:
 *   seed, x, y (tiles), zoom, day (0..1, stops the clock), t (seconds, stops animation), sky=0,
 *   stress (number of buildings, in a test city where all land is open), hud=0, test=1, debug=1,
 *   bubbles=0 (the economy is not told what is on screen, so no bubble ever comes between a click and the map),
 *   title=0 (no title screen: play starts at once), life=0 (no citizens, traffic or smoke: pixel tests),
 *   quality (auto, or a share of the budgets of what moves such as 0.5; a test page keeps the full budgets)
 * Without them the page shows the title screen over the city played last, or over a new one (with ?test=1 always
 * the same one). With `seed` or `stress` it shows the city asked for, plays it at once and does not touch the
 * saves.
 */
export async function mountWorldPage(root: HTMLElement, art: Art): Promise<void> {
  const q = new URLSearchParams(location.search);
  const testing = q.get('test') === '1';
  const stage = el('div', { class: 'world-stage' });
  const page = el('div', { class: 'world' }, stage);
  root.replaceChildren(page);

  // Two CSS pixels per art pixel, as the art bible shows it, rounded to the nearest whole zoom of the screen.
  const startZoom = ZOOMS[zoomIndex(2 * Math.max(1, window.devicePixelRatio || 1))] as number;
  const camera: Camera = {
    x: (num(q, 'x') ?? START.camera.x) * TS,
    y: (num(q, 'y') ?? START.camera.y) * TS,
    zoom: num(q, 'zoom') === undefined ? startZoom : (ZOOMS[zoomIndex(num(q, 'zoom') as number)] as number),
  };
  /** The address placed the camera: then the first city opens there, not where it was left. */
  const placed = ['x', 'y', 'zoom'].some((k) => num(q, k) !== undefined);
  const state = {
    day: num(q, 'day') ?? START.day,
    time: num(q, 't') ?? 0,
    clock: num(q, 'day') === undefined,
    animate: num(q, 't') === undefined,
  };

  // ── the city on screen, its canvas and its renderer ──
  let city: City | undefined;
  let renderer: Renderer | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let life: Life | null = null;
  let boats: Boats | null = null;
  let blimp: Blimp | null = null;
  const lively = q.get('life') !== '0';
  const quality = qualityFrom(q.get('quality'), testing);

  const sizeTo = (c: HTMLCanvasElement, w: number, h: number): void => {
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
  };
  // Exactly one canvas pixel per screen pixel.
  const observer = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry || !canvas) return;
    const w = Math.round(entry.contentRect.width * devicePixelRatio);
    const h = Math.round(entry.contentRect.height * devicePixelRatio);
    // The device-pixel box is exact to the pixel where a browser has it. Some report the CSS size there instead
    // (emulated scaled screens do), which would make the browser stretch the picture unevenly: then the box is
    // ignored.
    const box = entry.devicePixelContentBoxSize?.[0];
    if (box && Math.abs(box.inlineSize - w) <= 1 && Math.abs(box.blockSize - h) <= 1)
      sizeTo(canvas, box.inlineSize, box.blockSize);
    else sizeTo(canvas, w, h);
  });
  /** Screen pixels per CSS pixel, as the canvas actually has them. */
  const ratio = (): number => (canvas ? canvas.width / Math.max(1, canvas.clientWidth) : devicePixelRatio);

  let hud: Hud | undefined;
  let juice: Juice | undefined;
  /** Whether the city on screen is being played; false while the title screen is up. */
  let playing = true;
  /** Where the camera sways around behind the title screen, and comes back to when play begins. */
  let rest = { x: camera.x, y: camera.y };
  /** When the HUD last worked out its numbers; 0 makes the next frame do it. */
  let hudAt = 0;
  const tools = new Tools({
    city: () => city as City,
    art,
    say: (text, tone) => hud?.say(text, tone),
    changed: () => {
      if (city) hud?.refresh();
      stage.classList.toggle('is-tool', tools.tool.kind !== 'select');
    },
    citizens: { tap: (wx, wy, building) => talkTo(wx, wy, building), drop: () => letGo() },
  });

  // ── the citizen the mayor talks to ──
  const bubble = new ThoughtBubble(art);
  /** The person at a world point, while citizens are about (close zoom), or null. */
  const personAt = (wx: number, wy: number): Agent | null => {
    if (!life || !canvas || viewOf(camera, canvas.width, canvas.height).step > LIFE_STEP) return null;
    return life.personAt(wx, wy, (CITIZEN_SLOP * ratio()) / camera.zoom);
  };
  /**
   * A click of the select tool where `building` (or -1) was hit: a citizen there, unless the building stands in
   * front of them, stops and says what they think. True if one did.
   */
  const talkTo = (wx: number, wy: number, building: number): boolean => {
    const c = city;
    const who = c ? personAt(wx, wy) : null;
    if (!c || !life || !who || (building >= 0 && frontLine(c.world, building) > Math.round(who.y) + 1)) {
      letGo();
      return false;
    }
    life.hold(who);
    const mind = {
      seed: who.seed,
      asked: who.asked++,
      strolling: who.mode === STROLL,
      home: who.home,
      target: who.target,
    };
    bubble.show(citizenName(who.seed), thought(c, mind));
    return true;
  };
  /** Stop talking to the citizen, who walks on. True if there was one. */
  const letGo = (): boolean => {
    const was = bubble.open;
    life?.hold(null);
    bubble.hide();
    return was;
  };
  hud = new Hud({
    city: () => city as City,
    tools,
    art,
    held: () => juice?.held ?? ZERO,
    opening: () => savePanel.close(),
  });
  const effects = q.get('hud') !== '0';
  const bubbles = q.get('bubbles') !== '0';
  juice = new Juice({
    art,
    camera,
    city: () => city as City,
    ratio: () => ratio(),
    counter: () => hud?.counterAt() ?? null,
    landed: () => {
      hud?.bump();
      hudAt = 0;
    },
    evolve: (id) => {
      tools.evolve(id);
      hudAt = 0;
    },
  });

  /** Show a city: a fresh canvas and renderer for its world. False if this browser cannot draw it. */
  const show = (next: City): boolean => {
    const c = el('canvas', { class: 'world-canvas' });
    let r: Renderer;
    try {
      r = new Renderer(c, next.world, art, { sky: q.get('sky') !== '0' });
    } catch {
      return false;
    }
    renderer?.dispose();
    stopStress();
    juice?.reset();
    glide = null;
    if (effects && juice) stage.replaceChildren(c, juice.canvas);
    else stage.replaceChildren(c);
    if (canvas) observer.unobserve(canvas);
    sizeTo(c, Math.round(stage.clientWidth * devicePixelRatio), Math.round(stage.clientHeight * devicePixelRatio));
    observer.observe(c);
    const first = city === undefined;
    city = next;
    renderer = r;
    canvas = c;
    life = lively ? new Life(next.world, next.seed, (id) => r.entry(id)) : null;
    boats = lively ? new Boats(next.world, next.seed, (id) => r.entry(id)) : null;
    blimp = lively ? new Blimp(next.seed, (id) => r.entry(id)) : null;
    // A city opens where it was left; a new one at the Town Hall.
    const view = next.view;
    if (view && !(first && placed)) {
      camera.x = view.x;
      camera.y = view.y;
      camera.zoom = ZOOMS[zoomIndex(view.zoom)] as number;
    } else if (!first) {
      camera.x = START.camera.x * TS;
      camera.y = START.camera.y * TS;
      camera.zoom = startZoom;
    }
    syncZoom();
    rest = { x: camera.x, y: camera.y };
    if (!first || state.clock) state.day = next.day;
    tools.reset();
    showCity();
    return true;
  };
  /** Keep where the camera is in a city, for its save. */
  const storeView = (c: City): void => {
    c.view = { x: camera.x, y: camera.y, zoom: camera.zoom };
  };
  const saving = new Saving({
    show,
    shown: () => city,
    playing: () => playing,
    store: storeView,
    seed: () => (testing ? TEST_SEED : randomSeed()),
    say: (text, tone) => hud?.say(text, tone),
    changed: () => {
      savePanel.sync();
      showCity();
    },
  });
  const savePanel = new SavePanel(saving, () => city !== undefined && !city.test);

  // ── input ──
  const toWorld = (sx: number, sy: number): [number, number] =>
    canvas ? screenToWorld(camera, canvas.width, canvas.height, sx, sy) : [0, 0];
  const zoomTo = (dir: number, sx: number, sy: number): void => {
    if (canvas) zoomAt(camera, dir, canvas.width, canvas.height, sx, sy);
    syncZoom();
  };
  const zoomCentre = (dir: number): void => {
    if (canvas) zoomTo(dir, canvas.width / 2, canvas.height / 2);
  };
  const pointer = attachPointer(stage, {
    tools,
    world: toWorld,
    pan: (dx, dy) => pan(camera, dx, dy),
    zoom: zoomTo,
    ratio,
    claim: (sx, sy) => effects && city !== undefined && (juice as Juice).claim(sx, sy),
  });
  /** The camera's glide to the Town Hall for a new rank: from, to, and when it started. */
  let glide: { x0: number; y0: number; x1: number; y1: number; at: number } | null = null;
  // Any input means the player is at the game: income stays full and bubbles keep coming (docs/ECONOMY.md 9).
  // It also takes the camera back from a glide.
  const attend = (): void => {
    glide = null;
    city?.economy.attend(city.world.now);
  };
  page.addEventListener('pointerdown', attend, { capture: true });
  page.addEventListener('wheel', attend, { capture: true, passive: true });
  window.addEventListener('keydown', attend, { capture: true });
  const wheel = new WheelZoom();
  stage.addEventListener(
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
      const r = stage.getBoundingClientRect();
      zoomTo(dir, (e.clientX - r.left) * ratio(), (e.clientY - r.top) * ratio());
    },
    { passive: false },
  );
  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => {
    // The title screen's buttons take the keyboard themselves.
    if (!city || !playing) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey && key === 'z') {
      e.preventDefault();
      if (!e.repeat) tools.undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Held keys repeat: that moves the map, but must not switch a tool on and off again.
    if (e.repeat && !['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) return;
    if (key === 'f3') {
      e.preventDefault();
      openDev(debug.hidden === true);
    } else if (key === 'escape') {
      if (tools.cancel() || hud?.closePanel()) return;
      if (savePanel.isOpen) savePanel.close();
      else tools.setOverlay(null);
    } else if (key === 'u') hud?.togglePanel('upgrades');
    else if (key === 'l') hud?.togglePanel('ledger');
    else if (key === 'r') tools.rotate();
    else if (key === 'b') tools.toggle({ kind: 'bulldoze' });
    else if (key === 'v') tools.toggle({ kind: 'move' });
    else if (key === 'delete' || key === 'backspace') tools.demolishSelected();
    else if (key === '+' || key === '=') zoomCentre(1);
    else if (key === '-' || key === '_') zoomCentre(-1);
    else keys.add(key);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  // A hidden page draws no frames: coins in the air land at once, so the counter is never left short.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) juice?.finish();
  });
  window.addEventListener('blur', () => keys.clear());

  // ── panels ──
  const lines = Array.from({ length: 10 }, () => el('div', {}));
  const debug = el('div', { class: 'panel hud-debug' }, ...lines);
  const zoomLabel = el('span', { class: 'hud-label' });
  const syncZoom = (): void => {
    zoomLabel.textContent = t('world.zoom', {
      zoom: camera.zoom >= 1 ? `${camera.zoom}x` : `1/${Math.round(1 / camera.zoom)}`,
    });
  };
  const times = ['run', 'noon', 'dusk', 'night'] as const;
  const DAY_AT = { noon: 0.3, dusk: 0.7, night: 0.85 } as const;
  let timeMode: (typeof times)[number] = state.clock ? 'run' : 'noon';
  const timeButtons = times.map((k) =>
    button(t(`world.time.${k}`), () => {
      timeMode = k;
      state.clock = k === 'run';
      if (k !== 'run') state.day = DAY_AT[k];
      syncTime();
    }),
  );
  const syncTime = (): void => {
    timeButtons.forEach((b, i) => {
      b.classList.toggle('is-down', times[i] === timeMode);
    });
  };
  syncTime();
  const stressLabel = (): string => t('world.stress.build', { count: STRESS_COUNT.toLocaleString('en') });
  const stressButton = button(stressLabel(), () => void stress(STRESS_COUNT), '', t('world.stress.note'));
  const row = (label: StringKey, ...children: HTMLElement[]): HTMLElement =>
    el('div', { class: 'hud-row' }, el('span', { class: 'hud-label dim' }, t(label)), ...children);
  const controls = el(
    'div',
    { class: 'panel hud-controls' },
    el(
      'div',
      { class: 'hud-row' },
      zoomLabel,
      button(t('world.zoom.out'), () => zoomCentre(-1)),
      button(t('world.zoom.in'), () => zoomCentre(1)),
    ),
    row('world.time', ...timeButtons),
    row('world.stress', stressButton),
    el('div', { class: 'hud-row dim' }, t('world.help')),
    el('div', { class: 'hud-row' }, el('a', { class: 'hud-link', href: '?view=art' }, t('world.art'))),
  );
  // The development panel folds away behind one button, so that it does not cover the city. Tests open it.
  const devButton = iconButton(
    art,
    'gear',
    t('debug.title'),
    () => openDev(debug.hidden === true),
    'hud-toggle',
    t('tool.key', { name: t('debug.title'), key: t('key.debug') }),
  );
  const openDev = (open: boolean): void => {
    debug.hidden = !open;
    controls.hidden = !open;
    devButton.classList.toggle('is-down', open);
  };
  openDev(testing || q.get('debug') === '1');
  // The Saves button, with the city's land and when it was saved in its tip; a city that is not being saved says
  // so under it, where it can be seen.
  const cityLine = el('div', { class: 'dim' });
  const saveLine = el('div', { class: 'dim' });
  const warnLine = el('span', { class: 'bad' });
  const warn = el('div', { class: 'pill hud-warn' }, iconImg(art, 'alert'), warnLine);
  const cityPanel = el(
    'div',
    { class: 'hud-city has-tip' },
    iconButton(
      art,
      'disk',
      t('save.open'),
      () => {
        hud?.closePanel();
        savePanel.toggle();
      },
      'hud-saves',
    ),
    el('div', { class: 'panel tip' }, el('div', { class: 'title' }, t('save.open')), cityLine, saveLine),
  );
  const showCity = (): void => {
    if (!city) return;
    const line = city.test ? t('city.test') : t('city.plots', { count: city.land.count.toLocaleString('en') });
    if (cityLine.textContent !== line) cityLine.textContent = line;
    // A test city says it is not saved in the line above.
    const kept = city.test ? '' : saving.line();
    if (saveLine.textContent !== kept) saveLine.textContent = kept;
    saveLine.hidden = !kept;
    const warns = !city.test && saving.warns;
    if (warns && warnLine.textContent !== kept) warnLine.textContent = kept;
    warn.hidden = !warns;
  };
  if (q.get('hud') !== '0')
    // The column on the right comes last, so on a small screen the save panel lies over the build bar, not under it.
    page.append(
      bubble.element,
      hud.element,
      el(
        'div',
        { class: 'hud-right' },
        el('div', { class: 'hud-system' }, cityPanel, devButton),
        warn,
        debug,
        controls,
        savePanel.element,
      ),
      juice.top,
    );
  syncZoom();

  // ── the stress city, built a slice per frame ──
  let building: Generator<number, number> | undefined;
  let buildingDone: ((n: number) => void) | undefined;
  let buildingCount = 0;
  let buildingSlice = 10;
  function stopStress(): void {
    if (!building) return;
    building = undefined;
    (stressButton.firstElementChild as HTMLElement).textContent = stressLabel();
    buildingDone?.(0);
  }
  /** Start building the test city. `slice` is the time it may take out of every frame, in milliseconds. */
  const stress = (count: number, slice = 10): Promise<number> => {
    if (building || !city) return Promise.resolve(0);
    // A real city never gets the stress city: it is built in a test city of its own, which is never saved. The
    // real one is saved first, and the save panel's Play brings it back.
    if (!city.test) {
      storeView(city);
      void saving.save();
      if (!show(new City({ seed: city.seed, test: true }))) return Promise.resolve(0);
    }
    building = stressCity((city as City).world, count);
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
      label.textContent = stressLabel();
      buildingDone?.(step.value);
    } else
      label.textContent = t('world.stress.progress', {
        done: step.value.toLocaleString('en'),
        count: buildingCount.toLocaleString('en'),
      });
  };

  // ── the first city: the one played last, or one the address asks for ──
  const wanted = num(q, 'stress');
  const seed = num(q, 'seed');
  const given = wanted
    ? new City({ seed: seed ?? TEST_SEED, test: true })
    : seed !== undefined
      ? foundCity({ seed })
      : null;
  // A player's own city waits behind the title screen; one the address asks for is played at once.
  playing = given !== null || q.get('title') === '0';
  stage.append(el('div', { class: 'panel world-message' }, t('save.loading')));
  if (!show(await saving.start(given))) {
    stage.replaceChildren(el('div', { class: 'panel world-message' }, t('world.no-webgl')));
    document.documentElement.dataset.ready = '1';
    return;
  }
  let title: TitleScreen | null = null;
  /** Play begins: the title screen goes, the HUD comes, and the city is saved as it is. */
  const begin = (): void => {
    if (playing) return;
    title?.close();
    title = null;
    page.classList.remove('is-title');
    playing = true;
    const c = city as City;
    c.economy.attend(c.world.now);
    // Back from the sway to where the city was left, and saved once there: a new city is kept from now on.
    glide = { x0: camera.x, y0: camera.y, x1: rest.x, y1: rest.y, at: performance.now() };
    window.setTimeout(() => void saving.save(), GLIDE_MS);
    hudAt = 0;
    if (saving.notice) savePanel.open();
  };
  if (playing) {
    if (saving.notice) savePanel.open();
  } else {
    title = new TitleScreen({ saving, play: begin });
    page.classList.add('is-title');
    page.append(title.element);
  }

  // ── the frame loop ──
  const frameMs: number[] = [];
  const cpuMs: number[] = [];
  const lifeMs: number[] = [];
  let last = performance.now();
  let visibleAt = 0;
  const onScreen: number[] = [];
  let quiet = 0;
  let shownAt = 0;
  const cardBox: ScreenBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  const ghostAt: ScreenBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** Where the selected building's footprint is on screen, in CSS pixels, or null. */
  const selectedBox = (c: City, cv: HTMLCanvasElement): ScreenBox | null => {
    const id = tools.selected;
    const e = c.world.entities;
    if (id < 0 || tools.holding >= 0 || !e.alive(id)) return null;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    const k = ratio();
    const x = (e.x[id] as number) * TS;
    const y = (e.y[id] as number) * TS;
    const [x0, y0] = worldToScreen(camera, cv.width, cv.height, x, y);
    const [x1, y1] = worldToScreen(camera, cv.width, cv.height, x + def.fw * TS, y + def.fh * TS);
    cardBox.x0 = x0 / k;
    cardBox.y0 = y0 / k;
    cardBox.x1 = x1 / k;
    cardBox.y1 = y1 / k;
    return cardBox;
  };
  /** Where the ghost's footprint is on screen, in CSS pixels, for the plate beside it. */
  const ghostBox = (spot: GhostSpot, cv: HTMLCanvasElement): ScreenBox => {
    const def = BUILDINGS[spot.def] as BuildingDef;
    const k = ratio();
    const [x0, y0] = worldToScreen(camera, cv.width, cv.height, spot.tx * TS, spot.ty * TS);
    const [x1, y1] = worldToScreen(camera, cv.width, cv.height, (spot.tx + def.fw) * TS, (spot.ty + def.fh) * TS);
    ghostAt.x0 = x0 / k;
    ghostAt.y0 = y0 / k;
    ghostAt.x1 = x1 / k;
    ghostAt.y1 = y1 / k;
    return ghostAt;
  };
  /**
   * A new City Rank: the camera glides to the Town Hall, fireworks go up over it, confetti falls and the banner
   * comes. The Town Hall can stand anywhere, so it is looked for once, among all buildings.
   */
  const celebrate = (c: City, rank: number, now: number): void => {
    const e = c.world.entities;
    let hall = -1;
    for (let id = 0; id < e.span && hall < 0; id++)
      if (e.alive(id) && (BUILDINGS[e.def[id] as number] as BuildingDef).permanent) hall = id;
    (juice as Juice).celebrate(c, hall);
    hud?.celebrate(rank);
    if (hall < 0) return;
    const def = BUILDINGS[e.def[hall] as number] as BuildingDef;
    // The Town Hall's front comes to 62% of the screen's height: under the banner, with sky over it for the
    // fireworks.
    const x1 = ((e.x[hall] as number) + def.fw / 2) * TS;
    const y1 = ((e.y[hall] as number) + def.fh) * TS - (0.12 * (canvas?.height ?? 0)) / camera.zoom;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      camera.x = x1;
      camera.y = y1;
    } else glide = { x0: camera.x, y0: camera.y, x1, y1, at: now };
  };
  /** The city earned while nobody played it: the "Welcome back" panel, and its coins fly to the counter. */
  const welcome = (c: City, away: AwayEarnings): void => {
    hud?.welcomeBack(c, away);
    const at = hud?.counterAt();
    if (effects && at && away.coins.gt(0)) (juice as Juice).shower(at[0], at[1] + 150, away.coins);
  };
  const sway = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const waiting: (() => void)[] = [];
  const frame = (now: number): void => {
    const c = city as City;
    const r = renderer as Renderer;
    const cv = canvas as HTMLCanvasElement;
    const interval = now - last;
    const dt = Math.min(0.25, interval / 1000);
    frameMs.push(interval);
    if (frameMs.length > 240) frameMs.shift();
    last = now;
    if (state.animate) state.time += dt;
    if (state.clock) state.day = (state.day + dt / DAY_SECONDS) % 1;
    c.day = state.day;
    if (playing) {
      // Time since the city was last played that no frame covered is time away (docs/ECONOMY.md section 9).
      const away = c.resume(Date.now());
      if (away && away.countedMs > 0) welcome(c, away);
      c.advance(dt * 1000);
    } else if (sway) camera.x = rest.x + Math.sin((now / DRIFT_MS) * 2 * Math.PI) * DRIFT_PX;
    // Bubbles come over buildings the player can see. A second is soon enough to notice where the camera went.
    if (playing && bubbles && now - visibleAt > 1000) {
      visibleAt = now;
      const v = viewOf(camera, cv.width, cv.height);
      const x0 = Math.floor(v.originX / TS);
      const y0 = Math.floor(v.originY / TS);
      c.economy.visible = c.world.entitiesInRect(
        x0,
        y0,
        Math.floor((v.originX + v.width * v.step) / TS) - 1,
        Math.floor((v.originY + v.height * v.step) / TS) - 1,
        onScreen,
        VISIBLE_MAX,
      );
    }
    // What the economy did: news for the status line, and effects in the city.
    const events = c.economy.events;
    if (events.length)
      for (const e of events.splice(0)) {
        hud?.news(c, e);
        if (effects) (juice as Juice).event(c, e);
        if (e.kind === 'rank') celebrate(c, e.rank, now);
      }
    if (glide) {
      const q = Math.min(1, (now - glide.at) / GLIDE_MS);
      const u = q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2;
      camera.x = glide.x0 + (glide.x1 - glide.x0) * u;
      camera.y = glide.y0 + (glide.y1 - glide.y0) * u;
      if (q >= 1) glide = null;
    }
    const speed = (700 * dt * ratio()) / camera.zoom;
    if (keys.has('a') || keys.has('arrowleft')) camera.x -= speed;
    if (keys.has('d') || keys.has('arrowright')) camera.x += speed;
    if (keys.has('w') || keys.has('arrowup')) camera.y -= speed;
    if (keys.has('s') || keys.has('arrowdown')) camera.y += speed;
    stepStress();

    // What the next click would do, where the pointer is now: the map may have moved under a still mouse.
    const hover = pointer.hover;
    if (hover) tools.point(...toWorld(hover[0], hover[1]));
    const view = viewOf(camera, cv.width, cv.height);
    tools.draw(r.overlay, view, state.time);
    r.lens = tools.lens();
    // People and cars live at close zoom only; far out the traffic is dots. Boats and the blimp are seen at every zoom.
    const people = life && view.step <= LIFE_STEP ? life : null;
    // What moves keeps to the share of its budgets that the performance setting allows.
    const share = quality.share;
    if (life) life.scale = share;
    if (boats) boats.scale = share;
    r.particles.scale = share;
    const lifeAt = performance.now();
    const moving = state.animate ? dt : 0;
    people?.update(moving, view);
    boats?.update(moving, view);
    blimp?.update(moving, view);
    const lifeTook = performance.now() - lifeAt;
    lifeMs.push(lifeTook);
    if (lifeMs.length > 240) lifeMs.shift();
    const far = view.step > LIFE_STEP;
    r.render({
      camera,
      day: state.day,
      time: state.time,
      live:
        people || boats
          ? (sink) => {
              people?.draw(sink);
              boats?.draw(sink, far);
            }
          : undefined,
      aloft: blimp ? (sink) => blimp?.draw(sink) : undefined,
      particles: lively,
      brownout: city?.economy.power().brownout ?? 0,
    });
    // The citizen the mayor talks to: the thought stays by them while they are about.
    if (bubble.open) {
      const held = people?.held;
      if (!held) letGo();
      else {
        const k = ratio();
        const x = Math.round(held.x);
        const y = Math.round(held.y);
        const [sx, head] = worldToScreen(camera, cv.width, cv.height, x + 0.5, y - (people?.tallOf(held) ?? 10));
        const feet = worldToScreen(camera, cv.width, cv.height, x, y + 1)[1];
        const vh = cv.height / k;
        const band = hud?.free ?? { top: 0, bottom: vh };
        bubble.place({ x: sx / k, head: head / k, feet: feet / k }, cv.width / k, vh, band.top, band.bottom);
      }
    }
    if (effects) {
      (juice as Juice).frame(now, cv.width, cv.height);
      stage.classList.toggle('is-bubble', hover !== null && (juice as Juice).hits(hover[0], hover[1]));
    }
    stage.classList.toggle(
      'is-citizen',
      hover !== null && tools.tool.kind === 'select' && personAt(...toWorld(hover[0], hover[1])) !== null,
    );
    const s = r.stats;
    cpuMs.push(s.cpuMs);
    if (cpuMs.length > 240) cpuMs.shift();
    // Not while the stress city is being built: that takes most of every frame on purpose.
    if (!building) quality.count(interval, lifeTook + s.movingMs);

    const busy =
      s.pending > 0 ||
      s.groundMissing > 0 ||
      s.picturesMissing > 0 ||
      s.regionsBuilt > 0 ||
      s.lensesBuilt > 0 ||
      s.picturesBaked > 0 ||
      building !== undefined;
    quiet = busy ? 0 : quiet + 1;
    if (quiet >= 3) for (const done of waiting.splice(0)) done();

    if (now - hudAt >= HUD_MS) {
      hudAt = now;
      hud?.refresh();
    }
    hud?.placeCard(selectedBox(c, cv));
    const spot = tools.ghostSpot();
    hud?.placePreview(spot, spot ? ghostBox(spot, cv) : null);
    if (now - shownAt > 250) {
      shownAt = now;
      showCity();
      savePanel.sync();
    }
    if (shownAt === now && !debug.hidden) {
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
          buildings: c.world.entities.count.toLocaleString('en'),
          chunks: c.world.chunkCount.toLocaleString('en'),
        }),
        t('debug.camera', { x: Math.floor(camera.x / TS), y: Math.floor(camera.y / TS) }),
        t('debug.quality', {
          share: Math.round(quality.share * 100),
          mode: t(quality.auto ? 'debug.quality.auto' : 'debug.quality.fixed'),
          moving: quality.movingMs.toFixed(1),
        }),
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
  if (testing) {
    const handle: TestHandle = {
      get city() {
        return city as City;
      },
      get world() {
        return (city as City).world;
      },
      get renderer() {
        return renderer as Renderer;
      },
      camera,
      state,
      tools,
      hud: hud as Hud,
      juice: juice as Juice,
      get life() {
        return life;
      },
      get boats() {
        return boats;
      },
      get blimp() {
        return blimp;
      },
      quality,
      settled,
      timings: () => ({ frame: [...frameMs], cpu: [...cpuMs], life: [...lifeMs] }),
      stress,
      saving,
      get playing() {
        return playing;
      },
    };
    (window as unknown as { mm: TestHandle }).mm = handle;
  }

  requestAnimationFrame(frame);
  // The page counts as ready when the first view is complete, so screenshots never catch it half drawn.
  // A city asked for in the address is built before anything is shown, so it may take most of each frame.
  void (wanted ? stress(wanted, 60) : Promise.resolve(0)).then(settled).then(() => {
    document.documentElement.dataset.ready = '1';
  });
}
