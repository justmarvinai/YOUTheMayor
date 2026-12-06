// Everything that stands on the map, as columns of numbers instead of objects: a city may hold millions of
// entities, and columns stay compact and fast. An entity is its row number. Rows of removed entities are reused.

/** Conditions of a building. The numbers are saved and must not change. Trouble (M7) adds the others. */
export const COND_NORMAL = 0;

export class EntityTable {
  /** Index into BUILDINGS. */
  def: Uint16Array;
  /** Top-left tile of the footprint. */
  x: Int32Array;
  y: Int32Array;
  /** Which of the definition's looks it uses. */
  variant: Uint8Array;
  /** World time in milliseconds when it was placed or last rebuilt. The renderer plays the pop-in from it. */
  born: Float64Array;
  /** A COND_ code: normal, or one of the passing troubles of later milestones. */
  cond: Uint8Array;
  /**
   * World time in milliseconds when a crop was planted: its growth stage follows from it, so a field grows
   * without anything touching it. NaN for buildings that do not grow.
   */
  planted: Float64Array;
  private live: Uint8Array;
  private free: number[] = [];
  private top = 0;
  /** Number of living entities. */
  count = 0;

  constructor(capacity = 256) {
    this.def = new Uint16Array(capacity);
    this.x = new Int32Array(capacity);
    this.y = new Int32Array(capacity);
    this.variant = new Uint8Array(capacity);
    this.born = new Float64Array(capacity);
    this.cond = new Uint8Array(capacity);
    this.planted = new Float64Array(capacity);
    this.live = new Uint8Array(capacity);
  }

  /** One more than the highest id ever used. Ids below it may be dead; check `alive`. */
  get span(): number {
    return this.top;
  }

  alive(id: number): boolean {
    return id >= 0 && id < this.top && this.live[id] === 1;
  }

  add(def: number, x: number, y: number, variant: number, born: number, cond = COND_NORMAL): number {
    let id = this.free.pop();
    if (id === undefined) {
      if (this.top === this.def.length) this.grow();
      id = this.top++;
    }
    this.def[id] = def;
    this.x[id] = x;
    this.y[id] = y;
    this.variant[id] = variant;
    this.born[id] = born;
    this.cond[id] = cond;
    this.planted[id] = Number.NaN;
    this.live[id] = 1;
    this.count++;
    return id;
  }

  remove(id: number): void {
    if (!this.alive(id)) return;
    this.live[id] = 0;
    this.free.push(id);
    this.count--;
  }

  private grow(): void {
    const n = this.def.length * 2;
    const bigger = <T extends Uint16Array | Int32Array | Uint8Array | Float64Array>(a: T): T => {
      const b = new (a.constructor as new (n: number) => T)(n);
      b.set(a);
      return b;
    };
    this.def = bigger(this.def);
    this.x = bigger(this.x);
    this.y = bigger(this.y);
    this.variant = bigger(this.variant);
    this.born = bigger(this.born);
    this.cond = bigger(this.cond);
    this.planted = bigger(this.planted);
    this.live = bigger(this.live);
  }
}
