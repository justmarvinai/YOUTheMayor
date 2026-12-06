// The main thread's side of the terrain workers: a queue of wanted pictures and tile sets, nearest first.
// What is wanted is asked for again every frame it is still wanted; requests that stop being repeated are
// dropped, so flying across the map does not leave a backlog for land that is long out of view.

export type TerrainRequest =
  | { kind: 'init'; seed: number }
  | { kind: 'tiles'; job: number; rx: number; ry: number }
  | { kind: 'ground'; job: number; x0: number; y0: number; size: number; step: number };

export type TerrainReply =
  | { kind: 'tiles'; job: number; rx: number; ry: number; terr: Uint8Array; nature: Uint8Array }
  | { kind: 'ground'; job: number; pixels: Uint8Array };

interface Job {
  key: string;
  request: TerrainRequest;
  priority: number;
  wantedAt: number;
  running: boolean;
  done: (reply: TerrainReply) => void;
}

/** Requests not repeated for this many frames are forgotten. */
const STALE_FRAMES = 20;

export class TerrainClient {
  private readonly workers: Worker[] = [];
  private readonly idle: Worker[] = [];
  private readonly jobs = new Map<string, Job>();
  private readonly byId = new Map<number, Job>();
  private nextId = 1;
  private frame = 0;

  constructor(seed: number, count: number) {
    for (let i = 0; i < count; i++) {
      const worker = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<TerrainReply>) => {
        const job = this.byId.get(e.data.job);
        this.byId.delete(e.data.job);
        this.idle.push(worker);
        if (job) {
          this.jobs.delete(job.key);
          job.done(e.data);
        }
        this.pump();
      };
      worker.postMessage({ kind: 'init', seed } satisfies TerrainRequest);
      this.workers.push(worker);
      this.idle.push(worker);
    }
  }

  /** Jobs waiting or running. */
  get pending(): number {
    return this.jobs.size;
  }

  /**
   * Ask for something, or repeat the wish. `key` names the result; asking again with the same key only renews
   * it. Lower `priority` is served first (distance from the middle of the screen).
   */
  want(key: string, priority: number, request: () => TerrainRequest, done: (reply: TerrainReply) => void): void {
    let job = this.jobs.get(key);
    if (!job) {
      job = { key, request: request(), priority, wantedAt: this.frame, running: false, done };
      this.jobs.set(key, job);
    }
    job.priority = priority;
    job.wantedAt = this.frame;
  }

  /** Call once per frame after all wishes: drops stale requests and hands work to idle workers. */
  tick(): void {
    this.frame++;
    for (const [key, job] of this.jobs)
      if (!job.running && this.frame - job.wantedAt > STALE_FRAMES) this.jobs.delete(key);
    this.pump();
  }

  private pump(): void {
    while (this.idle.length) {
      let best: Job | undefined;
      for (const job of this.jobs.values()) if (!job.running && (!best || job.priority < best.priority)) best = job;
      if (!best) return;
      best.running = true;
      const id = this.nextId++;
      this.byId.set(id, best);
      (this.idle.pop() as Worker).postMessage({ ...best.request, job: id });
    }
  }

  dispose(): void {
    for (const w of this.workers) w.terminate();
  }
}
