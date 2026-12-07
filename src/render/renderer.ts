// The world renderer. One frame, back to front (section 13 of the art bible):
//   ground, water sparkle, roads and paths, the shadow layer, standing objects sorted by depth, cloud shadows and
//   gulls, the day and night grade, night lights and glows, and last the interface's overlay.
// From zoom 1/2 upwards all of that is drawn live from per-region instance lists. Further out, every region is
// drawn once into a small picture with the reduced sprites and the frame is a few hundred of those pictures.
// Either way the scene is drawn at one texel per art pixel (or per 2, 4, 8, 16 art pixels) into an off-screen
// target and shown enlarged by a whole number, so no sprite pixel is ever resampled.
import { ATLAS_LEVELS, buildAtlas, TABLE_STRIDE } from '../art/atlas';
import { PAL } from '../art/palette';
import type { Art } from '../art/registry';
import { SHADOW_INK } from '../art/sprite';
import { hexRgb } from '../core/color';
import { cell, packXY } from '../core/grid';
import { CHUNK_PX, REGION_CHUNKS, REGION_PX, TS } from '../core/units';
import { BUILDINGS } from '../data/buildings';
import { CHUNK_AREA } from '../sim/world/chunk';
import type { World } from '../sim/world/world';
import { type Camera, type View, viewOf } from './camera';
import { createGl, type GL, nearestTexture, Program, Snapshot, Target } from './gl/gl';
import { LayerCache } from './gl/layers';
import {
  DOT_FS,
  DOT_VS,
  FILL_FS,
  FILL_VS,
  RECT_FS,
  RECT_VS,
  SPRITE_FS,
  SPRITE_VS,
  TILE_FS,
  TILE_VS,
  VEIL_FS,
} from './gl/shaders';
import { Batch, INSTANCE_BYTES, InstanceList, RectBatch, strength } from './instances';
import { LENS_TINTS, type Lens } from './lens';
import { LiveLayer, type LiveSink } from './live';
import { GHOST_STRIDE, Overlay, RECT_STRIDE } from './overlay';
import { BOX, Particles } from './particles';
import { buildLens, buildRegion, type LensLists, REACH, REACH_UP, type RegionLists } from './regionbuild';
import { nightAmount, skyTint } from './sky';
import { fillClouds, fillGulls, SKY_H, SKY_W } from './skylife';
import { buildSpriteMap, type SpriteMap } from './spritemap';
import { TerrainClient, type TerrainReply } from './terrainclient';
import { worldAtlasInputs } from './worldatlas';

export interface RenderOptions {
  /** Cloud shadows and gulls. Tests switch them off to compare pixels. */
  sky?: boolean;
  workers?: number;
  /** Memory for ground pictures and for far-zoom pictures, each, in megabytes. */
  cacheMb?: number;
}

/**
 * How bright the city's lights are at `time` seconds in a brownout of depth `level` (0 to 1): now and then they dip
 * for a moment, longer and deeper the deeper the brownout. 1 without one.
 */
export function cityFlicker(time: number, level: number): number {
  if (level <= 0) return 1;
  const k = (((time * 0.7) % 1) + 1) % 1;
  return k < 0.05 + 0.15 * level ? 1 - (0.25 + 0.3 * level) : 1;
}

export interface FrameInput {
  camera: Camera;
  /** Time of day, 0 to 1. */
  day: number;
  /** Animation clock in seconds. */
  time: number;
  /**
   * Puts this frame's moving things on the ground and the water (citizens, cars, boats) into the sink. Far out
   * (zoom below 1) only their sprites are drawn, in the order given, over the pictures of the regions.
   */
  live?: (sink: LiveSink) => void;
  /** Puts what flies high over everything (the blimp) into the sink: drawn with the sky, its shadow faint. */
  aloft?: (sink: LiveSink) => void;
  /** Smoke and dust; off for the pixel tests, which compare the picture with a drawing that has none. */
  particles?: boolean;
  /** How deep a brownout is, 0 to 1: the lights of the buildings flicker at night. */
  brownout?: number;
}

export interface RenderStats {
  /** Milliseconds of main-thread time spent in the last `render` call. */
  cpuMs: number;
  /**
   * The part of it spent on what moves: filling the moving layers (citizens, traffic, boats, the blimp) and the
   * particles. The performance setting weighs it (src/ui/quality.ts).
   */
  movingMs: number;
  drawCalls: number;
  /** Sprite instances and pictures submitted. */
  instances: number;
  /** Ground pictures on screen, and how many of them are still missing. */
  groundTiles: number;
  groundMissing: number;
  /** Regions on screen, regions whose lists were rebuilt this frame, and regions held in memory. */
  regions: number;
  regionsBuilt: number;
  regionsHeld: number;
  /** Regions whose lens lists were worked out again this frame. */
  lensesBuilt: number;
  /** Far zoom: region pictures on screen, still missing, and drawn this frame. */
  pictures: number;
  picturesMissing: number;
  picturesBaked: number;
  /** Jobs waiting for the terrain workers. */
  pending: number;
  sceneWidth: number;
  sceneHeight: number;
  far: boolean;
}

interface RegionSlot {
  rx: number;
  ry: number;
  /** World revision the lists were built from, or -1. */
  rev: number;
  usedAt: number;
  flat: Batch;
  shadows: Batch;
  objects: Batch;
  glows: Batch;
  /** Traffic dots as instance bytes. Far zoom draws the dots of the whole screen as one batch. */
  dots: Uint8Array;
  /** Particle emitters (particles.ts). */
  emitters: readonly number[];
  /** What the lens shows of the region, once a lens has looked at it. */
  lens: LensSlot | null;
}

interface LensSlot {
  /** The lens's key and the region's revision the lists were worked out for. */
  key: string;
  objects: Batch;
  boxes: RectBatch;
}

interface PictureCache {
  day: LayerCache;
  night: WebGLTexture;
  depth: WebGLRenderbuffer;
}

const rgb = (hex: string): [number, number, number] => hexRgb(hex).map((v) => v / 255) as [number, number, number];
const INK = rgb(SHADOW_INK);
/** What shows before the ground of a place has been painted. */
const BLANK = rgb(PAL.grass[3] as string);
/** Objects this far above the top of the view still sort correctly; nothing reaches further down than this. */
const SORT_MARGIN = 64;
/** Main-thread time per frame for building region lists and far-zoom pictures, in milliseconds. */
const BUILD_BUDGET_MS = 4;
const NO_DOTS = new Uint8Array(0);
/** Strength of the shadow of what flies high (the blimp): fainter than a ground shadow, stronger than a cloud's. */
const HIGH_SHADOW = 0.16;
const NO_EMITTERS: readonly number[] = [];
const DOT_PALETTE = new Float32Array(
  [PAL.red[3], PAL.blue[4], PAL.mustard[4], PAL.teal[4], PAL.white[3], PAL.purple[4], PAL.slate[5], '#fff3c4'].flatMap(
    (c) => rgb(c as string),
  ),
);

export class Renderer {
  readonly stats: RenderStats = {
    cpuMs: 0,
    movingMs: 0,
    drawCalls: 0,
    instances: 0,
    groundTiles: 0,
    groundMissing: 0,
    regions: 0,
    regionsBuilt: 0,
    regionsHeld: 0,
    lensesBuilt: 0,
    pictures: 0,
    picturesMissing: 0,
    picturesBaked: 0,
    pending: 0,
    sceneWidth: 0,
    sceneHeight: 0,
    far: false,
  };
  readonly gl: GL;
  /** The last view that was drawn. */
  view: View | undefined;

  private readonly canvas: HTMLCanvasElement;
  private readonly world: World;
  private readonly art: Art;
  private readonly sky: boolean;
  private readonly cacheBytes: number;
  private readonly client: TerrainClient;
  private readonly target: Target;
  /** The scene as it was before an overlay's veil, which greys it. */
  private readonly snapshot: Snapshot;
  private readonly sprite: Program;
  private readonly tile: Program;
  private readonly fill: Program;
  private readonly veil: Program;
  private readonly dot: Program;
  private readonly rect: Program;
  private readonly atlasTex: WebGLTexture;
  private readonly nightTex: WebGLTexture;
  private readonly tableTex: WebGLTexture;
  private readonly tileVao: WebGLVertexArrayObject;
  private readonly tileBuf: WebGLBuffer;
  private readonly emptyVao: WebGLVertexArrayObject;
  private readonly bakeFbo: WebGLFramebuffer;
  private tileData = new Int32Array(4 * 256);
  private sprites!: SpriteMap;

  private readonly regions = new Map<number, RegionSlot>();
  private readonly lists: RegionLists = {
    flat: new InstanceList(4096),
    shadows: new InstanceList(2048),
    objects: new InstanceList(2048),
    glows: new InstanceList(1024),
    dots: new InstanceList(256),
    emitters: [],
  };
  private readonly ground = new Map<number, LayerCache>();
  private readonly pictures = new Map<number, PictureCache>();
  /** Painted ground that waits to become part of a far-zoom picture, by level and region. */
  private readonly groundReady = new Map<string, { pixels: Uint8Array; at: number }>();
  private readonly cloudList = new InstanceList(32);
  private readonly gullList = new InstanceList(64);
  private readonly gullShadowList = new InstanceList(64);
  private readonly clouds: Batch;
  private readonly gulls: Batch;
  private readonly gullShadows: Batch;
  private readonly dots: Batch;
  private readonly live = new LiveLayer();
  private readonly liveObjects: Batch;
  private readonly liveShadows: Batch;
  private readonly liveGlows: Batch;
  private readonly high = new LiveLayer();
  private readonly highObjects: Batch;
  private readonly highShadows: Batch;
  private readonly highGlows: Batch;
  /** Smoke, dust and sparks on screen: worked out each frame from the emitters of the regions. */
  readonly particles = new Particles();
  private readonly particleBoxes: RectBatch;
  private entries: ReadonlyMap<string, number> = new Map();
  private dotData = new Uint8Array(4096 * INSTANCE_BYTES);
  /** What the interface draws over the world. Fill it; every frame shows what it holds. */
  readonly overlay = new Overlay();
  /** An overlay of the interface that looks at the whole city (docs/UI_UX.md section 5), or null. */
  lens: Lens | null = null;
  private readonly lensLists: LensLists = { objects: new InstanceList(1024), boxes: [] };
  private readonly lensTints = new Float32Array(LENS_TINTS * 4);
  private readonly lensStripes = new Float32Array(LENS_TINTS * 3);
  private readonly fills: RectBatch;
  private readonly lines: RectBatch;
  private readonly ghosts: Batch;
  private readonly ghostList = new InstanceList(64);
  private overlayVersion = -1;
  private overlayX = 0;
  private overlayY = 0;
  /** What the dot batch was put together from: a hash of the regions and their revisions, and its first region. */
  private dotKey = 0;
  private dotX = 0;
  private dotY = 0;
  private frame = 0;
  private started = 0;

  constructor(canvas: HTMLCanvasElement, world: World, art: Art, options: RenderOptions) {
    const gl = createGl(canvas);
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.canvas = canvas;
    this.world = world;
    this.art = art;
    this.sky = options.sky ?? true;
    this.cacheBytes = (options.cacheMb ?? 96) * 1024 * 1024;
    const cores = typeof navigator === 'undefined' ? 2 : navigator.hardwareConcurrency || 2;
    this.client = new TerrainClient(world.terrain.seed, options.workers ?? Math.max(1, Math.min(4, cores - 1)));

    this.target = new Target(gl);
    this.snapshot = new Snapshot(gl);
    this.sprite = new Program(gl, SPRITE_VS, SPRITE_FS);
    this.tile = new Program(gl, TILE_VS, TILE_FS);
    this.fill = new Program(gl, FILL_VS, FILL_FS);
    this.veil = new Program(gl, FILL_VS, VEIL_FS);
    this.dot = new Program(gl, DOT_VS, DOT_FS);
    this.rect = new Program(gl, RECT_VS, RECT_FS);
    this.atlasTex = nearestTexture(gl, gl.TEXTURE_2D);
    this.nightTex = nearestTexture(gl, gl.TEXTURE_2D_ARRAY);
    this.tableTex = nearestTexture(gl, gl.TEXTURE_2D);
    this.bakeFbo = gl.createFramebuffer() as WebGLFramebuffer;
    this.emptyVao = gl.createVertexArray() as WebGLVertexArrayObject;
    this.tileVao = gl.createVertexArray() as WebGLVertexArrayObject;
    this.tileBuf = gl.createBuffer() as WebGLBuffer;
    gl.bindVertexArray(this.tileVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tileBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribIPointer(0, 4, gl.INT, 16, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    this.clouds = new Batch(gl);
    this.gulls = new Batch(gl);
    this.gullShadows = new Batch(gl);
    this.dots = new Batch(gl);
    this.liveObjects = new Batch(gl);
    this.liveShadows = new Batch(gl);
    this.liveGlows = new Batch(gl);
    this.highObjects = new Batch(gl);
    this.highShadows = new Batch(gl);
    this.highGlows = new Batch(gl);
    this.fills = new RectBatch(gl);
    this.particleBoxes = new RectBatch(gl);
    this.lines = new RectBatch(gl);
    this.ghosts = new Batch(gl);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.loadAtlas();
  }

  // ── set-up ────────────────────────────────────────────────────────────────────────────

  private loadAtlas(): void {
    const gl = this.gl;
    const atlas = buildAtlas(worldAtlasInputs(this.art));
    this.sprites = buildSpriteMap(this.art, atlas);
    this.entries = atlas.index;
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, atlas.width, atlas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.colour);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.nightTex);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, atlas.width, atlas.height, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (let v = 0; v < 2; v++)
      gl.texSubImage3D(
        gl.TEXTURE_2D_ARRAY,
        0,
        0,
        0,
        v,
        atlas.width,
        atlas.height,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        atlas.night[v] as Uint8Array,
      );
    // The table as a texture: one column per entry, two rows per level (rectangle, then offset).
    const rows = ATLAS_LEVELS * 2;
    const data = new Int16Array(atlas.entries * rows * 4);
    for (let e = 0; e < atlas.entries; e++)
      for (let level = 0; level < ATLAS_LEVELS; level++)
        for (let part = 0; part < 2; part++)
          for (let k = 0; k < 4; k++)
            data[((level * 2 + part) * atlas.entries + e) * 4 + k] = atlas.table[
              (e * ATLAS_LEVELS + level) * TABLE_STRIDE + part * 4 + k
            ] as number;
    gl.bindTexture(gl.TEXTURE_2D, this.tableTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16I, atlas.entries, rows, 0, gl.RGBA_INTEGER, gl.SHORT, data);
  }

  /** The atlas entry of a sprite (or of a shadow, '<id>#shadow'), for whoever fills the live layer. */
  entry(id: string): number {
    const e = this.entries.get(id);
    if (e === undefined) throw new Error(`Sprite is not in the atlas: ${id}`);
    return e;
  }

  // ── the frame ─────────────────────────────────────────────────────────────────────────

  render(input: FrameInput): View {
    this.started = performance.now();
    const gl = this.gl;
    const s = this.stats;
    this.frame++;
    s.drawCalls = s.instances = s.groundTiles = s.groundMissing = 0;
    s.regions = s.regionsBuilt = s.lensesBuilt = s.pictures = s.picturesMissing = s.picturesBaked = 0;

    const view = viewOf(input.camera, gl.drawingBufferWidth, gl.drawingBufferHeight);
    this.view = view;
    const night = nightAmount(input.day);
    s.far = view.step > 2;
    s.sceneWidth = view.width;
    s.sceneHeight = view.height;

    const visible = s.far ? this.prepareFar(view) : this.prepareLive(view);
    const movingAt = performance.now();
    const live = this.live;
    live.begin(view);
    if (input.live) input.live(live);
    this.liveObjects.set(live.objects, true);
    this.liveShadows.set(live.shadows, true);
    this.liveGlows.set(live.glows, true);
    const high = this.high;
    high.begin(view);
    if (input.aloft) input.aloft(high);
    this.highObjects.set(high.objects, true);
    this.highShadows.set(high.shadows, true);
    this.highGlows.set(high.glows, true);
    s.movingMs = performance.now() - movingAt;

    this.target.resize(view.width, view.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target.fbo);
    gl.viewport(0, 0, view.width, view.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.stencilMask(0xff);
    gl.clearColor(BLANK[0], BLANK[1], BLANK[2], 1);
    gl.clearDepth(1);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    this.bindSprites(view.width, view.height, view.level, view.zoom >= 2 ? 1 : 0, input.time, this.world.now);
    if (s.far) this.drawFar(view, visible, input, night);
    else this.drawLive(view, visible, input, night);

    // Show the scene: enlarged by a whole number, nearest neighbour.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.target.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    const top = gl.drawingBufferHeight - view.screenY;
    gl.blitFramebuffer(
      0,
      0,
      view.width,
      view.height,
      view.screenX,
      top - view.height * view.scale,
      view.screenX + view.width * view.scale,
      top,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    );
    s.drawCalls++;

    this.client.tick();
    this.evict(visible.length);
    s.pending = this.client.pending;
    s.regionsHeld = this.regions.size;
    s.cpuMs = performance.now() - this.started;
    return view;
  }

  private overBudget(): boolean {
    return performance.now() - this.started > BUILD_BUDGET_MS;
  }

  // ── regions ───────────────────────────────────────────────────────────────────────────

  /**
   * The draw lists of a region if they exist and are current. Otherwise asks for what is missing (tiles from the
   * workers, or a rebuild in this frame's budget) and returns what there is: stale lists, or nothing.
   */
  private region(rx: number, ry: number, priority: number, queue: RegionSlot[]): RegionSlot | undefined {
    const key = packXY(rx, ry);
    let slot = this.regions.get(key);
    if (!this.world.regionLoaded(rx, ry)) {
      this.client.want(
        `t${key}`,
        priority,
        () => ({ kind: 'tiles', job: 0, rx, ry }),
        (reply) => this.adopt(reply),
      );
      return slot && slot.rev >= 0 ? slot : undefined;
    }
    if (!slot) {
      const gl = this.gl;
      slot = {
        rx,
        ry,
        rev: -1,
        usedAt: this.frame,
        flat: new Batch(gl),
        shadows: new Batch(gl),
        objects: new Batch(gl),
        glows: new Batch(gl),
        dots: NO_DOTS,
        emitters: NO_EMITTERS,
        lens: null,
      };
      this.regions.set(key, slot);
    }
    slot.usedAt = this.frame;
    if (slot.rev !== this.world.revision(rx, ry)) queue.push(slot);
    return slot.rev >= 0 ? slot : undefined;
  }

  private adopt(reply: TerrainReply): void {
    if (reply.kind !== 'tiles') return;
    for (let j = 0; j < REGION_CHUNKS; j++)
      for (let i = 0; i < REGION_CHUNKS; i++) {
        const o = (j * REGION_CHUNKS + i) * CHUNK_AREA;
        this.world.adopt(reply.rx * REGION_CHUNKS + i, reply.ry * REGION_CHUNKS + j, {
          terr: reply.terr.slice(o, o + CHUNK_AREA),
          nature: reply.nature.slice(o, o + CHUNK_AREA),
        });
      }
  }

  /** Rebuild queued regions, nearest first, until the frame's budget is used up. At least one is always built. */
  private build(queue: RegionSlot[], cx: number, cy: number): void {
    if (!queue.length) return;
    const far = (r: RegionSlot): number => (r.rx + 0.5 - cx) ** 2 + (r.ry + 0.5 - cy) ** 2;
    queue.sort((a, b) => far(a) - far(b));
    for (const slot of queue) {
      if (slot.rev === this.world.revision(slot.rx, slot.ry)) continue;
      if (this.stats.regionsBuilt > 0 && this.overBudget()) break;
      const rev = this.world.revision(slot.rx, slot.ry);
      buildRegion(this.world, slot.rx, slot.ry, this.sprites, this.lists);
      slot.flat.set(this.lists.flat);
      slot.shadows.set(this.lists.shadows);
      slot.objects.set(this.lists.objects);
      slot.glows.set(this.lists.glows);
      slot.dots = this.lists.dots.count ? this.lists.dots.bytes().slice() : NO_DOTS;
      slot.emitters = this.lists.emitters.length ? this.lists.emitters.slice() : NO_EMITTERS;
      slot.rev = rev;
      this.stats.regionsBuilt++;
    }
    this.gl.bindVertexArray(null);
  }

  /**
   * Work out again what the lens shows of the regions on screen whose lists are older than the lens or the region,
   * nearest first, in what is left of the frame's budget. Until then a region shows what the lens showed before.
   */
  private buildLenses(slots: RegionSlot[], cx: number, cy: number): void {
    const lens = this.lens;
    if (!lens) return;
    const keyOf = (slot: RegionSlot): string => `${lens.key}|${slot.rev}`;
    const stale = slots.filter((slot) => slot.rev >= 0 && slot.lens?.key !== keyOf(slot));
    if (!stale.length) return;
    const far = (r: RegionSlot): number => (r.rx + 0.5 - cx) ** 2 + (r.ry + 0.5 - cy) ** 2;
    stale.sort((a, b) => far(a) - far(b));
    const gl = this.gl;
    for (const slot of stale) {
      if (this.stats.lensesBuilt > 0 && this.overBudget()) break;
      buildLens(this.world, slot.rx, slot.ry, this.sprites, lens, this.lensLists);
      if (!slot.lens) slot.lens = { key: '', objects: new Batch(gl), boxes: new RectBatch(gl) };
      slot.lens.objects.set(this.lensLists.objects);
      slot.lens.boxes.set(this.lensLists.boxes, RECT_STRIDE, slot.rx * REGION_PX, slot.ry * REGION_PX);
      slot.lens.key = keyOf(slot);
      this.stats.lensesBuilt++;
    }
    gl.bindVertexArray(null);
  }

  private evict(visible: number): void {
    // Keep clearly more than one screenful, so panning back and forth does not rebuild.
    const cap = Math.max(256, visible * 3);
    if (this.regions.size <= cap) return;
    const old = [...this.regions.entries()].sort((a, b) => a[1].usedAt - b[1].usedAt).slice(0, this.regions.size - cap);
    for (const [key, slot] of old) {
      if (slot.usedAt === this.frame) break;
      for (const b of [slot.flat, slot.shadows, slot.objects, slot.glows]) b.dispose();
      slot.lens?.objects.dispose();
      slot.lens?.boxes.dispose();
      this.regions.delete(key);
    }
    for (const [key, g] of this.groundReady) if (this.frame - g.at > 600) this.groundReady.delete(key);
  }

  // ── close zoom: everything live ───────────────────────────────────────────────────────

  private prepareLive(view: View): RegionSlot[] {
    const queue: RegionSlot[] = [];
    const found: RegionSlot[] = [];
    // Things overhang: tall sprites reach up from below the view, shadows reach in from the left and top.
    const rx0 = cell(view.x0 - REACH, REGION_PX);
    const rx1 = cell(view.x1 + REACH, REGION_PX);
    const ry0 = cell(view.y0 - REACH, REGION_PX);
    const ry1 = cell(view.y1 + REACH_UP, REGION_PX);
    const cx = (view.x0 + view.x1) / 2 / REGION_PX;
    const cy = (view.y0 + view.y1) / 2 / REGION_PX;
    for (let ry = ry0; ry <= ry1; ry++)
      for (let rx = rx0; rx <= rx1; rx++) {
        const slot = this.region(rx, ry, (rx + 0.5 - cx) ** 2 + (ry + 0.5 - cy) ** 2, queue);
        if (slot) found.push(slot);
        this.stats.regions++;
      }
    this.build(queue, cx, cy);
    // Regions that were built just now can be drawn in this same frame.
    for (const slot of queue) if (slot.rev >= 0 && !found.includes(slot)) found.push(slot);
    this.buildLenses(found, cx, cy);
    return found;
  }

  private groundCache(step: number, needed: number): LayerCache {
    const size = CHUNK_PX / step;
    let cache = this.ground.get(step);
    // Room for what is on screen plus a border, or the memory limit if that is more.
    const want = Math.max(Math.ceil(needed * 1.5) + 8, Math.min(1024, Math.floor(this.cacheBytes / (size * size * 4))));
    if (!cache || cache.layers < needed + 8) {
      cache?.dispose();
      cache = new LayerCache(this.gl, size, Math.min(want, this.gl.getParameter(this.gl.MAX_ARRAY_TEXTURE_LAYERS)));
      this.ground.set(step, cache);
    }
    return cache;
  }

  private drawLive(view: View, visible: RegionSlot[], input: FrameInput, night: number): void {
    const gl = this.gl;
    const s = this.stats;
    const step = view.step;

    // Ground: one picture per chunk, painted by the workers.
    const cx0 = cell(view.x0, CHUNK_PX);
    const cx1 = cell(view.x1, CHUNK_PX);
    const cy0 = cell(view.y0, CHUNK_PX);
    const cy1 = cell(view.y1, CHUNK_PX);
    const cache = this.groundCache(step, (cx1 - cx0 + 1) * (cy1 - cy0 + 1));
    const mx = (view.x0 + view.x1) / 2 / CHUNK_PX - 0.5;
    const my = (view.y0 + view.y1) / 2 / CHUNK_PX - 0.5;
    let n = 0;
    for (let cy = cy0; cy <= cy1; cy++)
      for (let cx = cx0; cx <= cx1; cx++) {
        const key = packXY(cx, cy);
        const layer = cache.get(key, this.frame);
        s.groundTiles++;
        if (layer < 0) {
          s.groundMissing++;
          this.client.want(
            `g${step}:${key}`,
            (cx - mx) ** 2 + (cy - my) ** 2,
            () => ({ kind: 'ground', job: 0, x0: cx * CHUNK_PX, y0: cy * CHUNK_PX, size: CHUNK_PX / step, step }),
            (reply) => {
              if (reply.kind !== 'ground' || this.ground.get(step) !== cache) return;
              const at = cache.claim(key, this.frame);
              if (at >= 0) cache.upload(at, reply.pixels);
            },
          );
          continue;
        }
        n = this.pushTile(n, (cx * CHUNK_PX - view.originX) / step, (cy * CHUNK_PX - view.originY) / step, layer);
      }
    this.drawTiles(cache.texture, cache.size, n, view, 0, 0, 0, 0, 0);

    // Roads and water sparkle.
    const sp = this.sprite.use();
    gl.bindVertexArray(null);
    sp.i('u_mode', 0).f4('u_color', 1, 1, 1, 1);
    this.drawRegions(view, visible, 'flat');

    // Shadows: every shape marks the stencil, then one fill darkens the marked texels. Overlaps count once.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, 1, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.colorMask(false, false, false, false);
    sp.i('u_mode', 1);
    this.drawRegions(view, visible, 'shadows');
    this.drawMoving(view, this.liveShadows);
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.EQUAL, 1, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.fillScreen(INK[0], INK[1], INK[2], 0.27 * (1 - night * 0.45));
    gl.disable(gl.BLEND);
    gl.disable(gl.STENCIL_TEST);

    // Standing objects. The depth buffer sorts them.
    this.sprite.use().i('u_mode', 0).f4('u_color', 1, 1, 1, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    this.drawRegions(view, visible, 'objects');
    this.drawMoving(view, this.liveObjects);
    gl.disable(gl.DEPTH_TEST);

    if (input.particles !== false) this.drawParticles(view, visible, input.time);
    this.drawSky(view, input.time, night, step <= 2);
    this.grade(input.day);

    if (night > 0.02) {
      // Lit windows, hidden behind whatever stands in front of them, then their glows on top of everything.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      // In a brownout the buildings' lights flicker; what moves has lights of its own.
      const flicker = input.brownout ?? 0;
      this.sprite.use().i('u_mode', 2).f4('u_color', 1, 1, 1, night).f('u_brownout', flicker);
      this.drawRegions(view, visible, 'objects');
      this.sprite.f('u_brownout', 0);
      this.drawMoving(view, this.liveObjects);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(true);
      this.drawMoving(view, this.highObjects, this.high);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.sprite.i('u_mode', 3).f('u_brownout', flicker);
      this.drawRegions(view, visible, 'glows');
      this.sprite.f('u_brownout', 0);
      this.drawMoving(view, this.liveGlows);
      this.drawMoving(view, this.highGlows, this.high);
      gl.disable(gl.BLEND);
    }
    this.drawLens(view, visible, true);
    this.drawOverlay(view);
  }

  /** Smoke, dust and sparks over everything that stands, see-through, under the grade (art bible section 13). */
  private drawParticles(view: View, visible: readonly RegionSlot[], time: number): void {
    const at = performance.now();
    const p = this.particles;
    p.begin(view, view.step);
    for (const slot of visible) p.measure(slot.emitters, slot.rx * REGION_PX, slot.ry * REGION_PX);
    for (const slot of visible) p.emit(slot.emitters, slot.rx * REGION_PX, slot.ry * REGION_PX, time, this.world.now);
    const bx = this.live.x;
    const by = this.live.y;
    if (p.count) this.particleBoxes.set(p.boxes, BOX, bx, by);
    this.stats.movingMs += performance.now() - at;
    if (!p.count) return;
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.rect
      .use()
      .i2('u_offset', (bx - view.originX) / view.step, (by - view.originY) / view.step)
      .i('u_shift', view.level)
      .f2('u_view', view.width, view.height);
    gl.bindVertexArray(this.particleBoxes.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.particleBoxes.count);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    this.stats.drawCalls++;
    this.stats.instances += this.particleBoxes.count;
  }

  /** One list of a moving layer, with the sprite program as it is set up for the pass. */
  private drawMoving(view: View, batch: Batch, layer: LiveLayer = this.live): void {
    if (!batch.count) return;
    const gl = this.gl;
    const sp = this.sprite;
    sp.i2('u_offset', (layer.x - view.originX) / view.step, (layer.y - view.originY) / view.step);
    sp.i('u_sortBase', layer.y - view.originY + SORT_MARGIN);
    gl.bindVertexArray(batch.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, batch.count);
    gl.bindVertexArray(null);
    this.stats.drawCalls++;
    this.stats.instances += batch.count;
  }

  // ── far zoom: one picture per region ──────────────────────────────────────────────────

  private pictureCache(level: number, needed: number): PictureCache {
    const gl = this.gl;
    const size = REGION_PX >> level;
    let cache = this.pictures.get(level);
    const want = Math.max(Math.ceil(needed * 1.5) + 8, Math.min(1024, Math.floor(this.cacheBytes / (size * size * 8))));
    if (!cache || cache.day.layers < needed + 8) {
      if (cache) {
        cache.day.dispose();
        gl.deleteTexture(cache.night);
        gl.deleteRenderbuffer(cache.depth);
      }
      const day = new LayerCache(gl, size, Math.min(want, gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)));
      const night = nearestTexture(gl, gl.TEXTURE_2D_ARRAY);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, size, size, day.layers);
      const depth = gl.createRenderbuffer() as WebGLRenderbuffer;
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, size, size);
      cache = { day, night, depth };
      this.pictures.set(level, cache);
    }
    return cache;
  }

  /** A number that changes whenever anything changes in a region or one of its eight neighbours. */
  private signature(rx: number, ry: number): number {
    let sum = 1;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += this.world.revision(rx + i, ry + j);
    return sum;
  }

  private prepareFar(view: View): RegionSlot[] {
    const s = this.stats;
    const level = view.level;
    const rx0 = cell(view.x0, REGION_PX);
    const rx1 = cell(view.x1, REGION_PX);
    const ry0 = cell(view.y0, REGION_PX);
    const ry1 = cell(view.y1, REGION_PX);
    const cx = (view.x0 + view.x1) / 2 / REGION_PX;
    const cy = (view.y0 + view.y1) / 2 / REGION_PX;
    const cache = this.pictureCache(level, (rx1 - rx0 + 1) * (ry1 - ry0 + 1));
    const queue: RegionSlot[] = [];
    const found: RegionSlot[] = [];
    const wanted: { rx: number; ry: number; d: number }[] = [];
    for (let ry = ry0; ry <= ry1; ry++)
      for (let rx = rx0; rx <= rx1; rx++) {
        const d = (rx + 0.5 - cx) ** 2 + (ry + 0.5 - cy) ** 2;
        s.regions++;
        const layer = cache.day.get(packXY(rx, ry), this.frame);
        if (layer < 0 || cache.day.stamp[layer] !== this.signature(rx, ry)) {
          wanted.push({ rx, ry, d });
          if (layer < 0) s.picturesMissing++;
        }
        // The region's own lists are kept for the traffic dots.
        const slot = this.region(rx, ry, d, queue);
        if (slot) found.push(slot);
      }
    // A picture shows what overlaps the region from all sides, so it needs the lists of its neighbours too.
    wanted.sort((a, b) => a.d - b.d);
    const ready: typeof wanted = [];
    for (const w of wanted.slice(0, 48)) {
      let ok = true;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const slot = this.region(w.rx + i, w.ry + j, w.d, queue);
          if (!slot || slot.rev !== this.world.revision(w.rx + i, w.ry + j)) ok = false;
        }
      const key = `${level}:${packXY(w.rx, w.ry)}`;
      const ground = this.groundReady.get(key);
      if (!ground) {
        const size = REGION_PX >> level;
        this.client.want(
          `p${key}`,
          w.d,
          () => ({ kind: 'ground', job: 0, x0: w.rx * REGION_PX, y0: w.ry * REGION_PX, size, step: 1 << level }),
          (reply) => {
            if (reply.kind !== 'ground') return;
            // Stored upside down: pictures are rendered into, and rendering puts the top row last.
            const flipped = new Uint8Array(reply.pixels.length);
            const row = size * 4;
            for (let y = 0; y < size; y++)
              flipped.set(reply.pixels.subarray(y * row, (y + 1) * row), (size - 1 - y) * row);
            this.groundReady.set(key, { pixels: flipped, at: this.frame });
          },
        );
        ok = false;
      }
      if (ok) ready.push(w);
    }
    this.build(queue, cx, cy);
    for (const w of ready) {
      if (s.picturesBaked > 0 && this.overBudget()) break;
      this.bake(cache, level, w.rx, w.ry);
    }
    for (const slot of queue) if (slot.rev >= 0 && !found.includes(slot)) found.push(slot);
    this.buildLenses(found, cx, cy);
    return found;
  }

  /** Draw one region, with everything that overlaps it, into its far-zoom picture: by day and by night. */
  private bake(cache: PictureCache, level: number, rx: number, ry: number): void {
    const gl = this.gl;
    const key = packXY(rx, ry);
    const around: RegionSlot[] = [];
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const slot = this.regions.get(packXY(rx + i, ry + j));
        if (!slot || slot.rev !== this.world.revision(rx + i, ry + j)) return;
        around.push(slot);
      }
    const groundKey = `${level}:${key}`;
    const ground = this.groundReady.get(groundKey);
    const layer = cache.day.claim(key, this.frame);
    if (!ground || layer < 0) return;
    const size = cache.day.size;
    cache.day.upload(layer, ground.pixels);
    this.groundReady.delete(groundKey);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bakeFbo);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, cache.day.texture, 0, layer);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, cache.depth);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.stencilMask(0xff);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    // Far pictures are stills: no details, the first frame of every animation, ripe crops, nothing in mid pop-in.
    this.bindSprites(size, size, level, 0, 0, this.world.now + 1e6, 1);
    const sp = this.sprite;
    const origin = { originX: rx * REGION_PX, originY: ry * REGION_PX, step: 1 << level };
    const own = around[4] as RegionSlot;
    sp.i('u_mode', 0).f4('u_color', 1, 1, 1, 1);
    this.drawRegions(origin, [own], 'flat');

    // Shadows are not darkened here. They set alpha to 0, and the frame darkens them as much as the hour asks.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, 1, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.colorMask(false, false, false, false);
    sp.i('u_mode', 1);
    this.drawRegions(origin, around, 'shadows');
    gl.colorMask(false, false, false, true);
    gl.stencilFunc(gl.EQUAL, 1, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    this.fillScreen(0, 0, 0, 0);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.STENCIL_TEST);

    this.sprite.use().i('u_mode', 0).f4('u_color', 1, 1, 1, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    this.drawRegions(origin, around, 'objects');

    // The night picture: lit windows where nothing stands in front, then glows. Empty elsewhere.
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, cache.night, 0, layer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    // A picture is kept for many frames: it is baked without the flicker of a brownout.
    sp.i('u_mode', 2).f('u_brownout', 0);
    this.drawRegions(origin, around, 'objects');
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    sp.i('u_mode', 3);
    this.drawRegions(origin, around, 'glows');
    gl.disable(gl.BLEND);

    cache.day.stamp[layer] = this.signature(rx, ry);
    this.stats.picturesBaked++;
  }

  private drawFar(view: View, visible: RegionSlot[], input: FrameInput, night: number): void {
    const gl = this.gl;
    const s = this.stats;
    const level = view.level;
    const step = view.step;
    const cache = this.pictures.get(level) as PictureCache;
    const rx0 = cell(view.x0, REGION_PX);
    const rx1 = cell(view.x1, REGION_PX);
    const ry0 = cell(view.y0, REGION_PX);
    const ry1 = cell(view.y1, REGION_PX);
    let n = 0;
    for (let ry = ry0; ry <= ry1; ry++)
      for (let rx = rx0; rx <= rx1; rx++) {
        const layer = cache.day.peek(packXY(rx, ry));
        if (layer < 0 || cache.day.stamp[layer] === 0) continue;
        n = this.pushTile(n, (rx * REGION_PX - view.originX) / step, (ry * REGION_PX - view.originY) / step, layer);
        s.pictures++;
      }
    this.drawTiles(cache.day.texture, cache.day.size, n, view, 1, INK[0], INK[1], INK[2], 0.27 * (1 - night * 0.45));

    // Boats: nothing stands on the water to sort them against, so they are drawn as they come.
    this.sprite.use().i('u_mode', 0).f4('u_color', 1, 1, 1, 1);
    this.drawMoving(view, this.liveObjects);

    // Traffic: by day small coloured dots, by night headlights.
    const dots = this.dot.use();
    dots.i('u_shift', level).f2('u_view', view.width, view.height).f('u_time', input.time);
    dots
      .f('u_dot', level === 2 ? 2 : 1)
      .f3v('u_palette', DOT_PALETTE)
      .i('u_lights', 0)
      .f('u_alpha', 1 - night * 0.6);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.drawDots(view, visible);
    gl.disable(gl.BLEND);

    this.bindSprites(view.width, view.height, level, 0, input.time, this.world.now);
    this.drawSky(view, input.time, night, false);
    this.grade(input.day);

    if (night > 0.02) {
      // Far out a brownout shows as the lights of the whole city dipping now and then; headlights stay on.
      const lit = night * cityFlicker(input.time, input.brownout ?? 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.drawTiles(cache.night, cache.day.size, n, view, 2, 0, 0, 0, lit);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.dot.use().i('u_lights', 1).f('u_alpha', night);
      this.drawDots(view, visible);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.sprite.use().i('u_mode', 2).f4('u_color', 1, 1, 1, night).f('u_brownout', 0);
      this.drawMoving(view, this.liveObjects);
      this.drawMoving(view, this.highObjects, this.high);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.sprite.i('u_mode', 3);
      this.drawMoving(view, this.liveGlows);
      this.drawMoving(view, this.highGlows, this.high);
      gl.disable(gl.BLEND);
    }
    this.drawLens(view, visible, false);
    this.drawOverlay(view);
  }

  // ── the lens ──────────────────────────────────────────────────────────────────────────

  /**
   * The lens over the graded scene, so that it reads the same by day and by night: the veil, the tinted ground, then
   * the buildings it is about in their own colours and under their tints. At close zoom the depth test lets through
   * only what the scene shows of each, so whatever stands in front of a building stays in front of it; far out
   * nothing is sorted, and the lists come back to front.
   */
  private drawLens(view: View, visible: readonly RegionSlot[], sorted: boolean): void {
    const lens = this.lens;
    if (!lens) return;
    const gl = this.gl;
    const s = this.stats;
    if (lens.veil > 0 || lens.grey > 0) {
      // The veil reads the scene, so the scene is copied first: a target cannot be read while it is drawn on.
      this.snapshot.take(this.target, view.width, view.height);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, this.snapshot.colour);
      gl.activeTexture(gl.TEXTURE0);
      this.veil.use().i('u_scene', 4).f4('u_veil', INK[0], INK[1], INK[2], lens.veil).f('u_grey', lens.grey);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
      s.drawCalls += 2;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.rect.use().i('u_shift', view.level).f2('u_view', view.width, view.height);
    for (const slot of visible) {
      const boxes = slot.lens?.boxes;
      if (!boxes?.count) continue;
      this.rect.i2(
        'u_offset',
        (slot.rx * REGION_PX - view.originX) / view.step,
        (slot.ry * REGION_PX - view.originY) / view.step,
      );
      gl.bindVertexArray(boxes.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, boxes.count);
      s.drawCalls++;
      s.instances += boxes.count;
    }
    gl.bindVertexArray(null);

    const tints = this.lensTints;
    const stripes = this.lensStripes;
    tints.fill(0);
    stripes.fill(0);
    lens.tints.forEach((k, i) => {
      if (i >= LENS_TINTS) return;
      const [r, g, b] = rgb(k.colour);
      tints.set([r, g, b, Math.min(1, Math.max(0, k.alpha))], i * 4);
      stripes.set(k.stripe ? rgb(k.stripe) : [r, g, b], i * 3);
    });
    // Where the stripes start: the sum of the world's texel coordinates at the top-left of the scene, less one row,
    // as rows count upwards in the shader.
    const anchor = (((view.originX + view.originY) / view.step + view.height - 1) % 4) + 4;
    if (sorted) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
    }
    // Each building once, in its own colours under its tint: the shader mixes the two.
    const sp = this.sprite.use().i('u_mode', 4).f4('u_color', 1, 1, 1, 1);
    sp.f4v('u_tints', tints)
      .f3v('u_stripes', stripes)
      .i('u_anchor', anchor % 4);
    for (const slot of visible) {
      const batch = slot.lens?.objects;
      if (!batch?.count) continue;
      sp.i2(
        'u_offset',
        (slot.rx * REGION_PX - view.originX) / view.step,
        (slot.ry * REGION_PX - view.originY) / view.step,
      );
      sp.i('u_sortBase', slot.ry * REGION_PX - view.originY + SORT_MARGIN);
      gl.bindVertexArray(batch.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, batch.count);
      s.drawCalls++;
      s.instances += batch.count;
    }
    gl.bindVertexArray(null);
    if (sorted) {
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }
    gl.disable(gl.BLEND);
  }

  // ── the overlay ───────────────────────────────────────────────────────────────────────

  /** Send the overlay to the GPU. Positions become relative to a region corner near it, to stay small numbers. */
  private uploadOverlay(): void {
    const o = this.overlay;
    const first = o.fills.length ? o.fills : o.lines.length ? o.lines : null;
    const ghost = o.buildings.length ? o.buildings : o.covers.length ? o.covers : null;
    const x = first ? (first[0] as number) : ghost ? (ghost[2] as number) * TS : 0;
    const y = first ? (first[1] as number) : ghost ? (ghost[3] as number) * TS : 0;
    this.overlayX = Math.floor(x / REGION_PX) * REGION_PX;
    this.overlayY = Math.floor(y / REGION_PX) * REGION_PX;
    this.fills.set(o.fills, RECT_STRIDE, this.overlayX, this.overlayY);
    this.lines.set(o.lines, RECT_STRIDE, this.overlayX, this.overlayY);

    const list = this.ghostList;
    list.reset();
    // Instances hold 16-bit positions: a ghost further than that from the base is left out.
    const fits = (v: number): boolean => v > -32000 && v < 32000;
    const alphaOf = (a: number): number => strength(Math.max(1 / 255, a));
    for (let i = 0; i < o.covers.length; i += GHOST_STRIDE) {
      const tiles = this.sprites.cover[o.covers[i] as number];
      const px = (o.covers[i + 2] as number) * TS - this.overlayX;
      const py = (o.covers[i + 3] as number) * TS - this.overlayY;
      if (!tiles || !fits(px) || !fits(py)) continue;
      list.push(px, py, 0, 0, tiles[(o.covers[i + 1] as number) & 15] as number, alphaOf(o.covers[i + 4] as number));
    }
    for (let i = 0; i < o.buildings.length; i += GHOST_STRIDE) {
      const def = o.buildings[i] as number;
      const looks = this.sprites.buildings[def];
      const px = (o.buildings[i + 2] as number) * TS - this.overlayX;
      const py = (o.buildings[i + 3] as number) * TS - this.overlayY;
      if (!looks || !fits(px) || !fits(py)) continue;
      const look = looks[(o.buildings[i + 1] as number) % looks.length] as (typeof looks)[number];
      const flags = alphaOf(o.buildings[i + 4] as number);
      const anim = BUILDINGS[def]?.anim;
      const frames = anim?.frames ?? 0;
      list.push(px, py, 0, 0, look.sprite, flags, frames, frames, (anim?.fps ?? 0) * 10);
      for (const a of look.attach) list.push(px + a.x, py + a.y, 0, 0, a.sprite, flags, a.frames, a.frames, a.fps10);
    }
    this.ghosts.set(list, true);
    this.overlayVersion = o.version;
  }

  private drawOverlay(view: View): void {
    if (this.overlay.empty) return;
    if (this.overlay.version !== this.overlayVersion) this.uploadOverlay();
    const gl = this.gl;
    const s = this.stats;
    const ox = (this.overlayX - view.originX) / view.step;
    const oy = (this.overlayY - view.originY) / view.step;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const boxes = (batch: RectBatch): void => {
      if (!batch.count) return;
      this.rect.use().i2('u_offset', ox, oy).i('u_shift', view.level).f2('u_view', view.width, view.height);
      gl.bindVertexArray(batch.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, batch.count);
      s.drawCalls++;
      s.instances += batch.count;
    };
    boxes(this.fills);
    if (this.ghosts.count) {
      this.sprite.use().i('u_mode', 0).f4('u_color', 1, 1, 1, 1).i2('u_offset', ox, oy).i('u_detail', 1);
      gl.bindVertexArray(this.ghosts.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.ghosts.count);
      s.drawCalls++;
      s.instances += this.ghosts.count;
    }
    boxes(this.lines);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  // ── passes ────────────────────────────────────────────────────────────────────────────

  private bindSprites(
    width: number,
    height: number,
    level: number,
    detail: number,
    time: number,
    now: number,
    still = 0,
  ): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.nightTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.tableTex);
    gl.activeTexture(gl.TEXTURE0);
    const sp = this.sprite.use();
    sp.i('u_atlas', 0).i('u_night', 1).i('u_table', 2);
    sp.f2('u_view', width, height).i('u_shift', level).i('u_level', level).i('u_detail', detail).i('u_still', still);
    // The animation clock wraps after seven hours, where single precision would start to stutter.
    sp.f('u_time', time % 25200).ui('u_now', now >>> 0);
  }

  private drawRegions(
    view: { originX: number; originY: number; step: number },
    slots: readonly RegionSlot[],
    list: 'flat' | 'shadows' | 'objects' | 'glows',
  ): void {
    const gl = this.gl;
    const s = this.stats;
    const sp = this.sprite;
    for (const slot of slots) {
      const batch = slot[list];
      if (!batch.count) continue;
      sp.i2(
        'u_offset',
        (slot.rx * REGION_PX - view.originX) / view.step,
        (slot.ry * REGION_PX - view.originY) / view.step,
      );
      sp.i('u_sortBase', slot.ry * REGION_PX - view.originY + SORT_MARGIN);
      gl.bindVertexArray(batch.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, batch.count);
      s.drawCalls++;
      s.instances += batch.count;
    }
    gl.bindVertexArray(null);
  }

  /**
   * Traffic dots of every region on screen in one draw call. The batch is put together again only when the set
   * of regions or one of them changes, not while the camera moves inside it.
   */
  private drawDots(view: View, slots: readonly RegionSlot[]): void {
    const gl = this.gl;
    let key = 17;
    let total = 0;
    let rx0 = Number.POSITIVE_INFINITY;
    let ry0 = Number.POSITIVE_INFINITY;
    for (const slot of slots) {
      if (!slot.dots.length) continue;
      key = (Math.imul(key, 31) + (Math.imul(slot.rx, 73856093) ^ Math.imul(slot.ry, 19349663) ^ slot.rev)) | 0;
      total += slot.dots.length;
      rx0 = Math.min(rx0, slot.rx);
      ry0 = Math.min(ry0, slot.ry);
    }
    if (!total) return;
    key = (Math.imul(key, 31) + total) | 0;
    if (key !== this.dotKey || rx0 !== this.dotX || ry0 !== this.dotY || this.dots.count * INSTANCE_BYTES !== total) {
      if (this.dotData.length < total) this.dotData = new Uint8Array(total * 2);
      const words = new Uint16Array(this.dotData.buffer);
      let o = 0;
      for (const slot of slots) {
        if (!slot.dots.length) continue;
        this.dotData.set(slot.dots, o);
        // Positions are relative to their own region; the shader adds the region's place in the batch.
        for (let w = (o + 8) >> 1; w < (o + slot.dots.length) >> 1; w += INSTANCE_BYTES >> 1) {
          words[w] = slot.rx - rx0;
          words[w + 1] = slot.ry - ry0;
        }
        o += slot.dots.length;
      }
      this.dots.setBytes(this.dotData.subarray(0, total), true);
      this.dotKey = key;
      this.dotX = rx0;
      this.dotY = ry0;
    }
    this.dot
      .i2('u_offset', (rx0 * REGION_PX - view.originX) / view.step, (ry0 * REGION_PX - view.originY) / view.step)
      .i('u_region', REGION_PX / view.step);
    gl.bindVertexArray(this.dots.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.dots.count);
    gl.bindVertexArray(null);
    this.stats.drawCalls++;
    this.stats.instances += this.dots.count;
  }

  private pushTile(n: number, x: number, y: number, layer: number): number {
    if ((n + 1) * 4 > this.tileData.length) {
      const bigger = new Int32Array(this.tileData.length * 2);
      bigger.set(this.tileData);
      this.tileData = bigger;
    }
    this.tileData[n * 4] = x;
    this.tileData[n * 4 + 1] = y;
    this.tileData[n * 4 + 2] = layer;
    return n + 1;
  }

  private drawTiles(
    texture: WebGLTexture,
    size: number,
    n: number,
    view: View,
    mode: number,
    r: number,
    g: number,
    b: number,
    a: number,
  ): void {
    if (!n) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.activeTexture(gl.TEXTURE0);
    this.tile
      .use()
      .i('u_tiles', 3)
      .i('u_size', size)
      .f2('u_view', view.width, view.height)
      .i('u_mode', mode)
      .f4('u_color', r, g, b, a);
    gl.bindVertexArray(this.tileVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tileBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.tileData.subarray(0, n * 4), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindVertexArray(null);
    this.stats.drawCalls++;
    this.stats.instances += n;
  }

  private fillScreen(r: number, g: number, b: number, a: number): void {
    const gl = this.gl;
    this.fill.use().f4('u_color', r, g, b, a);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    this.stats.drawCalls++;
  }

  /** The time of day as one multiply over everything drawn so far. */
  private grade(day: number): void {
    const [r, g, b] = skyTint(day);
    if (r === 1 && g === 1 && b === 1) return;
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO);
    this.fillScreen(r, g, b, 1);
    gl.disable(gl.BLEND);
  }

  private drawSky(view: View, time: number, night: number, gulls: boolean): void {
    const gl = this.gl;
    const s = this.stats;
    const sp = this.sprite.use();
    const birds = this.sky && night < 0.9;
    if (birds) {
      fillClouds(this.cloudList, this.sprites, time);
      this.clouds.set(this.cloudList, true);
      if (gulls) {
        fillGulls(this.gullShadowList, this.gullList, this.sprites, time);
        this.gullShadows.set(this.gullShadowList, true);
        this.gulls.set(this.gullList, true);
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const pass = (batch: Batch, mode: number, left: number, top: number): void => {
      if (!batch.count) return;
      if (mode === 1) sp.i('u_mode', 1).f4('u_color', INK[0], INK[1], INK[2], 1 - night);
      else sp.i('u_mode', 0).f4('u_color', 1, 1, 1, 1 - night);
      gl.bindVertexArray(batch.vao);
      for (let cy = cell(view.y0 - top, SKY_H); cy <= cell(view.y1, SKY_H); cy++)
        for (let cx = cell(view.x0 - left, SKY_W); cx <= cell(view.x1, SKY_W); cx++) {
          sp.i2('u_offset', (cx * SKY_W - view.originX) / view.step, (cy * SKY_H - view.originY) / view.step);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, batch.count);
          s.drawCalls++;
          s.instances += batch.count;
        }
    };
    if (birds) pass(this.clouds, 1, 150, 84);
    // What flies high casts a faint shadow on whatever is below, gulls included; it flies over the gulls.
    sp.i('u_mode', 1).f4('u_color', INK[0], INK[1], INK[2], HIGH_SHADOW * (1 - night * 0.6));
    this.drawMoving(view, this.highShadows, this.high);
    if (birds && gulls) {
      pass(this.gullShadows, 1, 40, 40);
      pass(this.gulls, 0, 40, 40);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    sp.i('u_mode', 0).f4('u_color', 1, 1, 1, 1);
    this.drawMoving(view, this.highObjects, this.high);
  }

  /** The colour of one scene texel of the last frame, read back from the GPU. For tests. */
  readScene(): { width: number; height: number; pixels: Uint8Array } {
    const gl = this.gl;
    const view = this.view as View;
    const pixels = new Uint8Array(view.width * view.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target.fbo);
    gl.readPixels(0, 0, view.width, view.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    // Rows come bottom first; turn them the right way up.
    const row = view.width * 4;
    const out = new Uint8Array(pixels.length);
    for (let y = 0; y < view.height; y++) out.set(pixels.subarray(y * row, (y + 1) * row), (view.height - 1 - y) * row);
    return { width: view.width, height: view.height, pixels: out };
  }

  dispose(): void {
    this.client.dispose();
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  /** The canvas this renderer draws to. */
  get element(): HTMLCanvasElement {
    return this.canvas;
  }
}
