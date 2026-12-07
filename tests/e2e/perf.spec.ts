// The performance scene of milestone M2: a city of 100,000 buildings, looked at up close and from far away.
//
// What is checked here is what the game controls: how long a frame keeps the main thread busy, how many draw
// calls it makes, and that neither grows with the size of the city. The frame rate itself depends on the
// graphics card. The test machines have none (Chromium draws with a software renderer there), so the 60 fps
// target is only enforced when a real GPU is present; otherwise the measured rate is reported, not judged.
import { expect, type Page, test } from '@playwright/test';
import { openWorld, type WorldHandle } from './helpers';

const BUILDINGS = 100_000;
/** A frame at 60 fps lasts 16.7 ms. The renderer may use this much of it on the main thread. */
const CPU_BUDGET_MS = 4;

interface Sample {
  frame: number;
  cpu: number;
  cpuWorst: number;
  drawCalls: number;
  sprites: number;
  /** Regions on screen. */
  regions: number;
  far: boolean;
}

const median = (v: number[]): number => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0;
const label = (zoom: number): string => (zoom >= 1 ? `${zoom}x` : `1/${1 / zoom}`);

/** The test handle with the overlay switch of the tools. */
interface OverlayHandle extends WorldHandle {
  tools: WorldHandle['tools'] & { setOverlay(kind: string | null): void };
}

/** Let the page run for a while and report its frames. */
async function measure(page: Page, frames = 90): Promise<Sample> {
  const r = await page.evaluate(async (n) => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    await mm.settled();
    const cpu: number[] = [];
    const frame: number[] = [];
    let last = performance.now();
    await new Promise<void>((done) => {
      const tick = (now: number): void => {
        frame.push(now - last);
        last = now;
        cpu.push(mm.renderer.stats.cpuMs as number);
        if (cpu.length < n) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    const s = mm.renderer.stats;
    return {
      cpu,
      frame: frame.slice(1),
      drawCalls: s.drawCalls as number,
      sprites: s.instances as number,
      regions: s.regions as number,
      far: s.far as boolean,
    };
  }, frames);
  return {
    frame: median(r.frame),
    cpu: median(r.cpu),
    cpuWorst: Math.max(...r.cpu),
    drawCalls: r.drawCalls,
    sprites: r.sprites,
    regions: r.regions,
    far: r.far,
  };
}

test('100,000 buildings: frame cost stays small and flat at every zoom', async ({ page }) => {
  test.setTimeout(600_000);
  const { errors } = await openWorld(page, `stress=${BUILDINGS}&zoom=2&x=4&y=4`);
  const info = await page.evaluate(() => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    const gl = mm.renderer.gl;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      buildings: mm.world.entities.count,
      chunks: mm.world.chunkCount,
      gpu: String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)),
    };
  });
  expect(info.buildings).toBe(BUILDINGS);
  const software = /swiftshader|llvmpipe|software/i.test(info.gpu);

  const report: string[] = [`${info.buildings} buildings in ${info.chunks} chunks; GPU: ${info.gpu}`];
  const results = new Map<number, Sample>();
  // A software renderer needs seconds to fill a far view. There the test keeps to the two zooms of the
  // milestone's acceptance and the step between them, and looks at fewer frames.
  const zooms = software ? [2, 0.5, 0.125] : [2, 1, 0.5, 0.25, 0.125, 0.0625];
  const frames = software ? 40 : 90;
  for (const zoom of zooms) {
    await page.evaluate((z) => {
      (window as unknown as { mm: WorldHandle }).mm.camera.zoom = z;
    }, zoom);
    const s = await measure(page, frames);
    results.set(zoom, s);
    report.push(
      `zoom ${label(zoom)}: ${s.cpu.toFixed(2)} ms main thread (worst ${s.cpuWorst.toFixed(1)}), ` +
        `${s.drawCalls} draw calls, ${s.sprites} sprites, ${(1000 / s.frame).toFixed(0)} fps here`,
    );
    expect(s.cpu, `main-thread time at zoom ${zoom}`).toBeLessThan(CPU_BUDGET_MS);
    expect(s.drawCalls, `draw calls at zoom ${zoom}`).toBeLessThan(120);
    if (!software) expect(s.frame, `frame time at zoom ${zoom} on ${info.gpu}`).toBeLessThan(17.5);
  }
  // Far zoom draws pictures of regions: the 100,000 buildings are not drawn one by one any more.
  expect(results.get(0.125)?.far).toBe(true);
  expect(results.get(0.125)?.sprites as number).toBeLessThan(20_000);

  // An overlay (milestone M6) adds a veil over the scene, then for each region on screen its tinted ground and its
  // buildings under their tints, from lists worked out within the frame budget: the main thread stays inside it, and
  // the overlay adds at most two draw calls for each region on screen, never more with more buildings. Needs and
  // Beauty have the most ground to tint.
  const overlays = software ? ['needs', 'beauty'] : ['needs', 'synergy', 'beauty', 'power', 'productivity'];
  for (const kind of overlays)
    for (const zoom of zooms) {
      await page.evaluate(
        ([k, z]) => {
          const mm = (window as unknown as { mm: OverlayHandle }).mm;
          mm.tools.setOverlay(k);
          mm.camera.zoom = z;
        },
        [kind, zoom] as const,
      );
      const s = await measure(page, frames);
      report.push(
        `${kind} overlay at ${label(zoom)}: ${s.cpu.toFixed(2)} ms main thread (worst ${s.cpuWorst.toFixed(1)}), ` +
          `${s.drawCalls} draw calls for ${s.regions} regions, ${s.sprites} sprites`,
      );
      expect(s.cpu, `main-thread time with the ${kind} overlay at zoom ${zoom}`).toBeLessThan(CPU_BUDGET_MS);
      const plain = (results.get(zoom) as Sample).drawCalls;
      expect(s.drawCalls, `draw calls with the ${kind} overlay at zoom ${zoom}`).toBeLessThanOrEqual(
        plain + 2 * s.regions + 4,
      );
    }
  await page.evaluate(() => (window as unknown as { mm: OverlayHandle }).mm.tools.setOverlay(null));

  // Flying across the city at zoom 2: new regions are built inside the frame budget, never all at once.
  await page.evaluate(() => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    mm.camera.zoom = 2;
  });
  await measure(page, 10);
  const flight = await page.evaluate(async (n) => {
    const mm = (window as unknown as { mm: WorldHandle }).mm;
    const cpu: number[] = [];
    await new Promise<void>((done) => {
      const tick = (): void => {
        mm.camera.x += 48;
        mm.camera.y += 20;
        cpu.push(mm.renderer.stats.cpuMs as number);
        if (cpu.length < n) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    return cpu;
  }, frames * 2);
  const sorted = [...flight].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] as number;
  report.push(
    `flight at 2x: median ${median(flight).toFixed(2)} ms, 95% under ${p95.toFixed(1)} ms, worst ${Math.max(...flight).toFixed(1)} ms`,
  );
  expect(median(flight)).toBeLessThan(CPU_BUDGET_MS);
  // Building a region's lists is budgeted at 4 ms a frame on top of drawing.
  expect(p95).toBeLessThan(12);

  if (software) report.push('No graphics card here: frame rates are from a software renderer and were not judged.');
  for (const line of report) test.info().annotations.push({ type: 'performance', description: line });
  console.log(`\n${report.join('\n')}\n`);
  expect(errors).toEqual([]);
});
