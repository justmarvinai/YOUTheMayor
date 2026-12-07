// The tools of the build bar and what each does with the pointer: select, place a building, paint a road or
// path, bulldoze, move, buy land. The rules live in src/sim/actions.ts; this file turns gestures into actions
// and shows, before every click, what the click would do. Nothing here touches the DOM.
import type { Art } from '../art/registry';
import { CHUNK_TILES, TS } from '../core/units';
import { BUILDINGS, type BuildingDef, EVOLVES_TO } from '../data/buildings';
import { COVER_NONE, coverDef, coverJoins } from '../data/covers';
import { LAND } from '../data/land';
import { type StringKey, t } from '../data/strings';
import type { Lens } from '../render/lens';
import type { Overlay } from '../render/overlay';
import { pickBuilding } from '../render/pick';
import {
  buildProblem,
  bulldoze,
  bulldozeArea,
  buy,
  type Change,
  canDemolish,
  coverProblem,
  evolve,
  History,
  isProblem,
  lay,
  lStroke,
  move,
  type Problem,
  pickVariant,
  place,
  placeProblem,
} from '../sim/actions';
import type { City } from '../sim/city';
import type { Bill } from '../sim/economy';
import { plotOf, plotStart } from '../sim/land';
import { NATURE_NONE } from '../sim/world/terrain';
import { fmt, listOf, materialNamed, price } from './fmt';
import { lensOf, type OverlayKind, overlayNeeds, overlaysOpen } from './lenses';

export type Tool =
  | { kind: 'select' }
  | { kind: 'build'; def: number }
  | { kind: 'cover'; code: number }
  | { kind: 'bulldoze' }
  | { kind: 'move' }
  | { kind: 'land' };

/** How a status line reads: the hint for the tool in hand, news of something done, or why it could not be done. */
export type Tone = 'hint' | 'done' | 'problem';

export interface ToolHost {
  city(): City;
  readonly art: Art;
  /** A line for the status bar. */
  say(text: string, tone: Tone): void;
  /** The tool, the selection or the city changed: the interface shows them again. */
  changed(): void;
  /**
   * The citizens, who are not the tools' business. A click of the select tool at (wx, wy), where `building` (or -1)
   * was hit, goes to them first: true if a citizen was there and took it. `drop` stops talking to one: true if
   * there was one.
   */
  readonly citizens?: { tap(wx: number, wy: number, building: number): boolean; drop(): boolean };
}

/** The building the next click would put down, and where: what the plate beside the ghost speaks of. */
export interface GhostSpot {
  /** Its type, and the tile of its top-left corner. */
  readonly def: number;
  readonly tx: number;
  readonly ty: number;
  /** The building being moved, or -1 for a new one. */
  readonly moving: number;
  /** Why it cannot go there, or null. */
  readonly problem: Problem | null;
}

/** The part of the world on screen, in art pixels. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

// Colours of the prototype's overlays (docs/art/art-reference.js, drawOverlays), and palette colours for land.
const GOOD = '#a6f0c0';
const BAD = '#e0443f';
const GOOD_EDGE = '#eafff0';
const BAD_EDGE = '#ff8a78';
const INK = '#1c1830';
const LIGHT = '#fff8c9';
const INFO = '#7ccdec';
const GOLD = '#f9c846';
/** The Synergy overlay's lines: to what helps a building, in gold, and to what it helps, in green. */
const HELPED_BY = '#ffe680';
const HELPS = '#b3e8b8';
/** A rectangle drag of the bulldozer marks every thing it would take, up to this many tiles; beyond, only the box. */
const MARK_BUDGET = 16384;

const tileOf = (v: number): number => Math.floor(v / TS);

export class Tools {
  tool: Tool = { kind: 'select' };
  /** The selected building, or -1. */
  selected = -1;
  /** The look of the next building. */
  variant = 0;
  /** The player chose that look with R: every building of this tool gets it, instead of a new look each time. */
  private keepLook = false;
  readonly history = new History();
  private readonly host: ToolHost;
  private hover: [number, number] | null = null;
  /** First tile of a road stroke or of a bulldozer rectangle while the button is held. */
  private from: [number, number] | null = null;
  /** The building being moved, and the look it will have. */
  private lifted = -1;
  private liftedLook = 0;
  /** The last press came from a finger: a drag pans, so roads are laid with two taps. */
  private touch = false;
  /** The overlay that is on (docs/UI_UX.md section 5), or null, and the need the Needs overlay shows. */
  overlay: OverlayKind | null = null;
  overlayNeed = '';
  /** The lens of the overlay, made again when the overlay or what it shows changes. */
  private lensMade: Lens | null = null;
  private lensFor = '';

  constructor(host: ToolHost) {
    this.host = host;
  }

  private get city(): City {
    return this.host.city();
  }

  /** The building being moved, or -1. */
  get holding(): number {
    return this.lifted;
  }

  // ── overlays ────────────────────────────────────────────────────────────────────────────

  /** Turn an overlay on, or off if it is on. One is on at a time; none before the city shows them. */
  toggleOverlay(kind: OverlayKind): void {
    this.setOverlay(this.overlay === kind ? null : kind);
  }

  setOverlay(kind: OverlayKind | null): void {
    if (kind && !overlaysOpen(this.city)) return;
    this.overlay = kind;
    this.host.changed();
  }

  /** Which cover need the Needs overlay shows, by id. */
  setOverlayNeed(id: string): void {
    this.overlayNeed = id;
    this.host.changed();
  }

  /** The cover need the Needs overlay shows: the one chosen while it is open, else the first that is. */
  get shownNeed(): string {
    const open = overlayNeeds(this.city);
    return (open.find((n) => n.id === this.overlayNeed) ?? open[0])?.id ?? '';
  }

  /** The lens of the overlay that is on, for the renderer, or null. */
  lens(): Lens | null {
    const city = this.city;
    const kind = this.overlay;
    if (!kind || !overlaysOpen(city)) return null;
    const need = overlayNeeds(city).find((n) => n.id === this.shownNeed);
    if (kind === 'needs' && !need) return null;
    const eco = city.economy;
    const made = `${kind}:${need?.id}:${eco.revision}:${kind === 'power' ? eco.power().share < 1 : ''}`;
    if (made !== this.lensFor || !this.lensMade) {
      this.lensFor = made;
      this.lensMade = lensOf(city, kind, need);
    }
    return this.lensMade;
  }

  // ── choosing ────────────────────────────────────────────────────────────────────────────

  set(tool: Tool): void {
    this.from = null;
    this.lifted = -1;
    this.tool = tool;
    if (tool.kind === 'build') this.variant = pickVariant(this.city, BUILDINGS[tool.def] as BuildingDef);
    this.keepLook = false;
    if (tool.kind !== 'select' && tool.kind !== 'move') this.selected = -1;
    if (tool.kind !== 'select') this.host.citizens?.drop();
    this.hint();
    this.host.changed();
  }

  /** Switch a tool on, or off again if it is on. With a building selected, Move picks that building up. */
  toggle(tool: Tool): void {
    if (this.same(tool)) {
      this.set({ kind: 'select' });
      return;
    }
    const selected = this.selected;
    this.set(tool);
    if (tool.kind === 'move' && selected >= 0) this.lift(selected);
  }

  same(tool: Tool): boolean {
    const a = this.tool;
    if (a.kind !== tool.kind) return false;
    if (a.kind === 'build' && tool.kind === 'build') return a.def === tool.def;
    if (a.kind === 'cover' && tool.kind === 'cover') return a.code === tool.code;
    return true;
  }

  /** Forget everything that belongs to one city: a new city or a loaded one comes in. */
  reset(): void {
    this.history.clear();
    this.selected = -1;
    this.set({ kind: 'select' });
  }

  private hint(): void {
    const tool = this.tool;
    const say = (text: string): void => this.host.say(text, 'hint');
    if (tool.kind === 'build')
      say(t('hint.build', { name: t(`building.${(BUILDINGS[tool.def] as BuildingDef).id}` as StringKey) }));
    else if (tool.kind === 'cover') {
      const name = t(`cover.${coverDef(tool.code)?.id}` as StringKey);
      if (!this.touch) say(t('hint.cover', { name }));
      else say(t(this.from ? 'hint.cover.end' : 'hint.cover.touch', { name }));
    } else if (tool.kind === 'move' && this.lifted >= 0) say(t('hint.move.lifted', { name: this.nameOf(this.lifted) }));
    else if (this.selected >= 0 && tool.kind === 'select')
      say(t('hint.selected', { name: this.nameOf(this.selected) }));
    else if (tool.kind === 'land') {
      const city = this.city;
      say(t('hint.land', { price: price(city.economy.landPrice(city.land.bought)) }));
    } else say(t(`hint.${tool.kind}`));
  }

  /** Whether the pointer that just went down is a finger. */
  usingTouch(touch: boolean): void {
    if (touch === this.touch) return;
    this.touch = touch;
    this.hint();
  }

  private nameOf(id: number): string {
    const def = BUILDINGS[this.city.world.entities.def[id] as number] as BuildingDef;
    return t(`building.${def.id}` as StringKey);
  }

  // ── gestures ────────────────────────────────────────────────────────────────────────────

  /** The pointer is over the world at (wx, wy), in art pixels. */
  point(wx: number, wy: number): void {
    this.hover = [wx, wy];
  }

  leave(): void {
    this.hover = null;
  }

  /** Whether a drag with the main button belongs to the tool (a road stroke, a bulldozer rectangle). */
  grabs(): boolean {
    return this.tool.kind === 'cover' || this.tool.kind === 'bulldoze';
  }

  /** The main button went down on a tool that grabs. */
  press(wx: number, wy: number): void {
    this.hover = [wx, wy];
    this.from = [tileOf(wx), tileOf(wy)];
  }

  /** The main button came up after `press`. `moved` says whether it was a drag rather than a click. */
  release(wx: number, wy: number, moved: boolean): void {
    const from = this.from;
    this.from = null;
    if (!from) return;
    const tool = this.tool;
    const [tx, ty] = [tileOf(wx), tileOf(wy)];
    if (tool.kind === 'cover') this.record(lay(this.city, tool.code, lStroke(from[0], from[1], tx, ty)));
    else if (tool.kind === 'bulldoze') {
      if (moved) this.record(bulldozeArea(this.city, from[0], from[1], tx, ty));
      else {
        const id = pickBuilding(this.city.world, this.host.art, wx, wy);
        const e = this.city.world.entities;
        this.record(id >= 0 ? bulldoze(this.city, e.x[id] as number, e.y[id] as number) : bulldoze(this.city, tx, ty));
      }
    }
  }

  /** A drag of a grabbing tool was broken off (a second finger came down): nothing happens. */
  abort(): void {
    this.from = null;
  }

  /** A click or tap with the main button, for the tools that do not grab. */
  tap(wx: number, wy: number): void {
    this.hover = [wx, wy];
    const city = this.city;
    const tool = this.tool;
    if (tool.kind === 'select') {
      const id = pickBuilding(city.world, this.host.art, wx, wy);
      // A citizen in front of the building, or anywhere else, takes the click: one thing is shown at a time.
      if (this.host.citizens?.tap(wx, wy, id)) {
        if (this.selected >= 0) {
          this.selected = -1;
          this.hint();
          this.host.changed();
        }
        return;
      }
      // A ripe field is harvested by the click that would select it (docs/ECONOMY.md section 7).
      if (id >= 0 && city.economy.harvest(id)) {
        this.host.changed();
        return;
      }
      this.selected = id;
      this.hint();
      this.host.changed();
    } else if (tool.kind === 'cover') {
      // A finger cannot drag a line, because dragging pans: the first tap marks the start, the second lays it.
      if (this.from) this.release(wx, wy, true);
      else {
        this.press(wx, wy);
        this.hint();
      }
    } else if (tool.kind === 'bulldoze') {
      this.press(wx, wy);
      this.release(wx, wy, false);
    } else if (tool.kind === 'build') {
      const def = BUILDINGS[tool.def] as BuildingDef;
      const [tx, ty] = this.ghostTile(def, wx, wy);
      if (this.record(place(city, tool.def, tx, ty, this.variant)) && !this.keepLook)
        this.variant = pickVariant(city, def);
    } else if (tool.kind === 'move') {
      if (this.lifted < 0) {
        const id = pickBuilding(city.world, this.host.art, wx, wy);
        if (id >= 0) this.lift(id);
        return;
      }
      const def = BUILDINGS[city.world.entities.def[this.lifted] as number] as BuildingDef;
      const [tx, ty] = this.ghostTile(def, wx, wy);
      const done = this.record(move(city, this.lifted, tx, ty, this.liftedLook));
      if (done) {
        this.lifted = -1;
        this.selected = city.world.occupant(tx, ty);
        this.host.changed();
        this.hint();
      }
    } else if (tool.kind === 'land') {
      const r = buy(city, plotOf(tileOf(wx)), plotOf(tileOf(wy)));
      if (this.record(r)) this.host.say(t('done.bought'), 'done');
    }
  }

  /** Pick a building up to move it. */
  lift(id: number): void {
    if (!this.city.world.entities.alive(id)) return;
    if (this.tool.kind !== 'move') this.set({ kind: 'move' });
    this.lifted = id;
    this.selected = id;
    this.liftedLook = this.city.world.entities.variant[id] as number;
    this.hint();
    this.host.changed();
  }

  /** Esc or a right click: put down what is in hand, then leave the tool, then drop the selection. */
  cancel(): boolean {
    if (this.from) {
      this.from = null;
      this.hint();
      return true;
    }
    if (this.lifted >= 0) {
      this.lifted = -1;
      this.hint();
      return true;
    }
    if (this.tool.kind !== 'select') {
      this.set({ kind: 'select' });
      return true;
    }
    if (this.selected >= 0) {
      this.selected = -1;
      this.hint();
      this.host.changed();
      return true;
    }
    return this.host.citizens?.drop() ?? false;
  }

  /**
   * R: the next look for the building in hand, which then stays for the next ones too; for a selected building,
   * it changes in place (undoable).
   */
  rotate(): void {
    const city = this.city;
    const tool = this.tool;
    if (tool.kind === 'build') {
      const n = (BUILDINGS[tool.def] as BuildingDef).variants.length;
      this.variant = (this.variant + 1) % n;
      this.keepLook = true;
    } else if (this.lifted >= 0) {
      const n = (BUILDINGS[city.world.entities.def[this.lifted] as number] as BuildingDef).variants.length;
      this.liftedLook = (this.liftedLook + 1) % n;
    } else if (this.selected >= 0 && city.world.entities.alive(this.selected)) {
      const e = city.world.entities;
      const id = this.selected;
      const n = (BUILDINGS[e.def[id] as number] as BuildingDef).variants.length;
      if (n < 2) return;
      const [x, y] = [e.x[id] as number, e.y[id] as number];
      if (this.record(move(city, id, x, y, ((e.variant[id] as number) + 1) % n)))
        this.selected = city.world.occupant(x, y);
    }
  }

  /** Demolish the selected building. */
  demolishSelected(): void {
    const id = this.selected;
    if (id < 0) return;
    const e = this.city.world.entities;
    if (this.record(bulldoze(this.city, e.x[id] as number, e.y[id] as number))) {
      this.selected = -1;
      this.hint();
      this.host.changed();
    }
  }

  /**
   * Evolve a home into its next tier, from its card or its bubble in the city (undoable). A selected home stays
   * selected as what it became.
   */
  evolve(id: number): void {
    const city = this.city;
    const e = city.world.entities;
    if (!e.alive(id)) return;
    const [x, y] = [e.x[id] as number, e.y[id] as number];
    const to = EVOLVES_TO[e.def[id] as number] as number;
    const was = this.selected;
    if (this.record(evolve(city, id), to >= 0 ? city.economy.evolveBill(to) : undefined) && was === id)
      this.selected = city.world.occupant(x, y);
  }

  undo(): void {
    const city = this.city;
    const r = this.history.undo(city);
    // What was selected or in hand may be gone now.
    if (!city.world.entities.alive(this.selected)) this.selected = -1;
    if (!city.world.entities.alive(this.lifted)) this.lifted = -1;
    this.hint();
    this.host.changed();
    if (r === 'none') this.host.say(t('done.undo.none'), 'done');
    else if (r === null) this.host.say(t('done.undo'), 'done');
    else this.host.say(t(`done.undo.${r}`), 'problem');
  }

  /**
   * Keep an action for undo, or say why it could not be done. True if it was done. `bill` is what the action takes
   * from the stockpile, when that is not the price of the building in hand.
   */
  private record(r: Change | Problem, bill?: Bill): boolean {
    this.hint();
    if (isProblem(r)) {
      this.host.say(this.problemText(r, bill), 'problem');
      return false;
    }
    this.history.push(r);
    this.host.changed();
    return true;
  }

  /** Why an action could not be done, in words: for missing materials, which and how many it takes. */
  private problemText(r: Problem, bill?: Bill): string {
    const tool = this.tool;
    const eco = this.city.economy;
    const takes = bill ?? (tool.kind === 'build' ? eco.materialPrice(tool.def) : null);
    if (r === 'materials' && takes) {
      const short = takes.filter(([m, a]) => eco.stockpile.get(m).lt(a));
      if (short.length)
        return t('problem.materials.short', {
          list: listOf(
            short.map(([m, a]) => t('amount.material', { amount: fmt(a), material: materialNamed(m, fmt(a)) })),
          ),
        });
    }
    return t(`problem.${r}`);
  }

  /** Where a building goes with the pointer at (wx, wy): the pointer is in the middle of its footprint. */
  private ghostTile(def: BuildingDef, wx: number, wy: number): [number, number] {
    return [Math.floor(wx / TS - (def.fw - 1) / 2), Math.floor(wy / TS - (def.fh - 1) / 2)];
  }

  /** The building the next click would put down and where, as the ghost shows it; null when there is no ghost. */
  ghostSpot(): GhostSpot | null {
    const hover = this.hover;
    const tool = this.tool;
    if (!hover) return null;
    const e = this.city.world.entities;
    let d: number;
    let moving = -1;
    if (tool.kind === 'build') d = tool.def;
    else if (tool.kind === 'move' && this.lifted >= 0 && e.alive(this.lifted)) {
      moving = this.lifted;
      d = e.def[moving] as number;
    } else return null;
    const def = BUILDINGS[d] as BuildingDef;
    const [tx, ty] = this.ghostTile(def, hover[0], hover[1]);
    return { def: d, tx, ty, moving, problem: placeProblem(this.city, def, tx, ty, moving) };
  }

  // ── what the next click would do ────────────────────────────────────────────────────────

  /** Write the overlay for this frame. `time` drives the pulse of the selection brackets. */
  draw(o: Overlay, box: Box, time: number): void {
    o.clear();
    const city = this.city;
    const e = city.world.entities;
    const tool = this.tool;
    if (this.selected >= 0 && e.alive(this.selected) && this.selected !== this.lifted) {
      const pulse = Math.round(Math.sin(time * 5) * 0.5 + 0.5);
      const [x0, y0, x1, y1] = this.footprint(this.selected);
      o.brackets(x0 - 2 - pulse, y0 - 2 - pulse, x1 + 2 + pulse, y1 + 2 + pulse, INK);
      o.brackets(x0 - 1 - pulse, y0 - 1 - pulse, x1 + 1 + pulse, y1 + 1 + pulse, LIGHT);
    }
    if (this.overlay === 'synergy' && overlaysOpen(city)) this.drawLinks(o);
    if (tool.kind === 'land') {
      this.drawLand(o, box);
      return;
    }
    if (tool.kind === 'build' || tool.kind === 'cover' || (tool.kind === 'move' && this.lifted >= 0))
      this.shadeLand(o, box);
    const hover = this.hover;
    if (!hover) return;
    const [wx, wy] = hover;
    if (tool.kind === 'build') {
      const def = BUILDINGS[tool.def] as BuildingDef;
      const [tx, ty] = this.ghostTile(def, wx, wy);
      this.ghost(o, tool.def, this.variant, tx, ty, -1);
    } else if (tool.kind === 'move') {
      if (this.lifted >= 0 && e.alive(this.lifted)) {
        const [x0, y0, x1, y1] = this.footprint(this.lifted);
        o.fill(x0, y0, x1, y1, INFO, 0.25);
        o.brackets(x0 - 1, y0 - 1, x1 + 1, y1 + 1, INFO);
        const def = BUILDINGS[e.def[this.lifted] as number] as BuildingDef;
        const [tx, ty] = this.ghostTile(def, wx, wy);
        this.ghost(o, e.def[this.lifted] as number, this.liftedLook, tx, ty, this.lifted);
      } else {
        const id = pickBuilding(city.world, this.host.art, wx, wy);
        if (id >= 0) {
          const [x0, y0, x1, y1] = this.footprint(id);
          o.brackets(x0 - 1, y0 - 1, x1 + 1, y1 + 1, LIGHT);
        }
      }
    } else if (tool.kind === 'cover') this.drawStroke(o, tool.code, wx, wy);
    else if (tool.kind === 'bulldoze') this.drawDozer(o, wx, wy);
  }

  /**
   * The Synergy overlay's lines, from the building in hand or else the selected one: to each building it counts for
   * its synergies, in gold, and to each that counts it, in green; and a dashed line round the tiles it counts in.
   */
  private drawLinks(o: Overlay): void {
    const city = this.city;
    const e = city.world.entities;
    const spot = this.ghostSpot();
    let d: number;
    let x: number;
    let y: number;
    let except: number;
    if (spot) {
      ({ def: d, tx: x, ty: y, moving: except } = spot);
    } else if (this.selected >= 0 && e.alive(this.selected)) {
      except = this.selected;
      d = e.def[except] as number;
      x = e.x[except] as number;
      y = e.y[except] as number;
    } else return;
    const def = BUILDINGS[d] as BuildingDef;
    const links = city.economy.links(d, x, y, except);
    const mx = x * TS + (def.fw * TS) / 2;
    const my = y * TS + (def.fh * TS) / 2;
    for (const s of def.synergies ?? [])
      o.dashed(
        (x - s.radius) * TS,
        (y - s.radius) * TS,
        (x + def.fw + s.radius) * TS,
        (y + def.fh + s.radius) * TS,
        HELPED_BY,
      );
    const to = (id: number, colour: string): void => {
      const other = BUILDINGS[e.def[id] as number] as BuildingDef;
      const ox = (e.x[id] as number) * TS + (other.fw * TS) / 2;
      const oy = (e.y[id] as number) * TS + (other.fh * TS) / 2;
      o.path(Math.round(mx) + 1, Math.round(my) + 1, Math.round(ox) + 1, Math.round(oy) + 1, INK);
      o.path(Math.round(mx), Math.round(my), Math.round(ox), Math.round(oy), colour);
      o.line(Math.round(ox) - 1, Math.round(oy) - 1, Math.round(ox) + 2, Math.round(oy) + 2, colour);
    };
    for (const id of links.from) to(id, HELPED_BY);
    for (const id of links.to) to(id, HELPS);
  }

  private footprint(id: number): [number, number, number, number] {
    const e = this.city.world.entities;
    const def = BUILDINGS[e.def[id] as number] as BuildingDef;
    const x = (e.x[id] as number) * TS;
    const y = (e.y[id] as number) * TS;
    return [x, y, x + def.fw * TS, y + def.fh * TS];
  }

  private ghost(o: Overlay, defIndex: number, variant: number, tx: number, ty: number, moving: number): void {
    const city = this.city;
    const def = BUILDINGS[defIndex] as BuildingDef;
    const problem = placeProblem(city, def, tx, ty, moving);
    const ok = problem === null;
    // Each tile says whether it is free; a building that needs the water is wrong on every tile away from it.
    const site = problem === 'shore';
    for (let j = 0; j < def.fh; j++)
      for (let i = 0; i < def.fw; i++)
        o.fillTiles(tx + i, ty + j, 1, 1, site || buildProblem(city, tx + i, ty + j, moving) ? BAD : GOOD, 0.42);
    o.building(defIndex, variant, tx, ty, ok ? 0.8 : 0.4);
    o.brackets(tx * TS - 1, ty * TS - 1, (tx + def.fw) * TS + 1, (ty + def.fh) * TS + 1, ok ? GOOD_EDGE : BAD_EDGE);
  }

  private drawStroke(o: Overlay, code: number, wx: number, wy: number): void {
    const city = this.city;
    const end: [number, number] = [tileOf(wx), tileOf(wy)];
    const tiles = this.from ? lStroke(this.from[0], this.from[1], end[0], end[1]) : [end];
    const laid = new Set<string>();
    const ok = tiles.map(([x, y]) => coverProblem(city, x, y) === null);
    tiles.forEach(([x, y], i) => {
      if (ok[i]) laid.add(`${x},${y}`);
    });
    const joins = (x: number, y: number): boolean => laid.has(`${x},${y}`) || coverJoins(code, city.world.cover(x, y));
    tiles.forEach(([x, y], i) => {
      const fine = ok[i] as boolean;
      o.fillTiles(x, y, 1, 1, fine ? GOOD : BAD, 0.42);
      const mask =
        (joins(x, y - 1) ? 1 : 0) | (joins(x + 1, y) ? 2 : 0) | (joins(x, y + 1) ? 4 : 0) | (joins(x - 1, y) ? 8 : 0);
      o.cover(code, mask, x, y, fine ? 0.8 : 0.4);
    });
    const [ex, ey] = end;
    const fine = ok[ok.length - 1] as boolean;
    o.brackets(ex * TS - 1, ey * TS - 1, (ex + 1) * TS + 1, (ey + 1) * TS + 1, fine ? GOOD_EDGE : BAD_EDGE);
  }

  private drawDozer(o: Overlay, wx: number, wy: number): void {
    const city = this.city;
    const w = city.world;
    const [tx, ty] = [tileOf(wx), tileOf(wy)];
    if (this.from) {
      const x0 = Math.min(this.from[0], tx);
      const x1 = Math.max(this.from[0], tx);
      const y0 = Math.min(this.from[1], ty);
      const y1 = Math.max(this.from[1], ty);
      o.fillTiles(x0, y0, x1 - x0 + 1, y1 - y0 + 1, BAD, 0.15);
      o.brackets(x0 * TS - 1, y0 * TS - 1, (x1 + 1) * TS + 1, (y1 + 1) * TS + 1, BAD_EDGE);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > MARK_BUDGET) return;
      // The same choice as the action: buildings, roads and paths; trees only where nothing is built.
      const seen = new Set<number>();
      const wild: [number, number][] = [];
      let built = false;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          if (!city.land.owns(x, y) || !w.peek(Math.floor(x / CHUNK_TILES), Math.floor(y / CHUNK_TILES))) continue;
          const id = w.peekOccupant(x, y);
          if (id >= 0) {
            built = true;
            if (seen.has(id) || !canDemolish(city, id)) continue;
            seen.add(id);
            const [bx0, by0, bx1, by1] = this.footprint(id);
            o.fill(bx0, by0, bx1, by1, BAD, 0.4);
          } else if (w.cover(x, y) !== COVER_NONE) {
            built = true;
            o.fillTiles(x, y, 1, 1, BAD, 0.45);
          } else if (w.nature(x, y) !== NATURE_NONE) wild.push([x, y]);
        }
      if (!built) for (const [x, y] of wild) o.fillTiles(x, y, 1, 1, BAD, 0.45);
      return;
    }
    const id = pickBuilding(w, this.host.art, wx, wy);
    if (id >= 0 && canDemolish(city, id)) {
      const [x0, y0, x1, y1] = this.footprint(id);
      o.fill(x0, y0, x1, y1, BAD, 0.4);
      o.brackets(x0 - 1, y0 - 1, x1 + 1, y1 + 1, BAD_EDGE);
    } else if (id < 0 && city.land.owns(tx, ty)) {
      const something = w.cover(tx, ty) !== COVER_NONE || w.nature(tx, ty) !== NATURE_NONE;
      o.fillTiles(tx, ty, 1, 1, BAD, something ? 0.45 : 0.15);
    }
  }

  /** Land the city does not own, dimmed, and the edge of its own land, while a building tool is out. */
  private shadeLand(o: Overlay, box: Box): void {
    const land = this.city.land;
    if (land.everywhere) return;
    this.eachPlot(box, (px, py, x0, y0, x1, y1) => {
      if (!land.ownsPlot(px, py)) o.fill(x0, y0, x1, y1, INK, 0.22);
      else this.edge(o, px, py, x0, y0, x1, y1);
    });
  }

  /** A light line inside each side of an owned plot that faces land the city does not own. */
  private edge(o: Overlay, px: number, py: number, x0: number, y0: number, x1: number, y1: number): void {
    const land = this.city.land;
    if (!land.ownsPlot(px, py - 1)) o.fill(x0, y0, x1, y0 + 1, LIGHT, 0.7);
    if (!land.ownsPlot(px + 1, py)) o.fill(x1 - 1, y0, x1, y1, LIGHT, 0.7);
    if (!land.ownsPlot(px, py + 1)) o.fill(x0, y1 - 1, x1, y1, LIGHT, 0.7);
    if (!land.ownsPlot(px - 1, py)) o.fill(x0, y0, x0 + 1, y1, LIGHT, 0.7);
  }

  /** The land tool: plots for sale in gold, the one under the pointer brighter, the rest of the world dimmed. */
  private drawLand(o: Overlay, box: Box): void {
    const land = this.city.land;
    const hover = this.hover;
    const hx = hover ? plotOf(tileOf(hover[0])) : Number.NaN;
    const hy = hover ? plotOf(tileOf(hover[1])) : Number.NaN;
    this.eachPlot(box, (px, py, x0, y0, x1, y1) => {
      if (land.ownsPlot(px, py)) {
        this.edge(o, px, py, x0, y0, x1, y1);
        return;
      }
      if (!land.forSale(px, py)) o.fill(x0, y0, x1, y1, INK, 0.32);
      else if (px === hx && py === hy) {
        o.fill(x0, y0, x1, y1, GOLD, 0.34);
        o.brackets(x0 + 1, y0 + 1, x1 - 1, y1 - 1, LIGHT);
      } else o.fill(x0, y0, x1, y1, GOLD, 0.16);
    });
  }

  private eachPlot(
    box: Box,
    fn: (px: number, py: number, x0: number, y0: number, x1: number, y1: number) => void,
  ): void {
    const size = LAND.plotTiles * TS;
    for (let py = plotOf(tileOf(box.y0)); py <= plotOf(tileOf(box.y1)); py++)
      for (let px = plotOf(tileOf(box.x0)); px <= plotOf(tileOf(box.x1)); px++) {
        const x0 = plotStart(px) * TS;
        const y0 = plotStart(py) * TS;
        fn(px, py, x0, y0, x0 + size, y0 + size);
      }
  }
}
